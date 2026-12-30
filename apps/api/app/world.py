"""Reads the whole planner in one trip, and cuts it down to what one person may see."""
import copy
import hashlib
import hmac

from . import core, settings

LOAD = """
select json_build_object(
  'digs', (select coalesce(json_agg(x order by x.created_at, x.id), '[]') from (
     select d.*, coalesce((select json_agg(json_build_object('at', s.at, 'what', s.what, 'by', s.by) order by s.id) from dig_steps s where s.dig_id = d.id), '[]') history from digs d) x),
  'notes', (select coalesce(json_agg(json_strip_nulls(json_build_object('id', id, 'dig_id', dig_id, 'type', type, 'note', note, 'avoid_from', avoid_from, 'avoid_to', avoid_to)) order by created_at, id), '[]') from notes),
  'merges', (select coalesce(json_agg(x order by x.created_at, x.id), '[]') from (
     select m.*, (select json_agg(dig_id order by position) from merge_members where merge_id = m.id) dig_ids,
       (select json_object_agg(dig_id, response) from merge_members where merge_id = m.id) responses from merges m) x),
  'orgs', (select json_agg(o order by o.type, o.name) from organisations o),
  'people', (select json_agg(p order by p.name) from people p),
  'checked', (select coalesce(json_object_agg(dig_id || ':' || status, answer), '{}') from checks),
  'photos', (select coalesce(json_agg(json_build_object('id', id, 'dig_id', dig_id, 'stage', stage, 'url', url) order by created_at), '[]') from photos),
  'settings', (select json_object_agg(key, value) from settings),
  'audit', (select coalesce(json_agg(a order by a.n desc), '[]') from (select * from audit order by n desc limit 400) a)
) as world
"""


def load(db) -> dict:
    world = db.execute(LOAD).fetchone()["world"]
    for d in world["digs"]:
        d.pop("created_at", None)
        d["depth_m"], d["width_m"] = float(d["depth_m"]), float(d["width_m"])
    for m in world["merges"]:
        m.pop("created_at", None)
    for a in world["audit"]:
        a.pop("n", None)
    world["rules"], world["ai_on"] = world["settings"]["rules"], world["settings"]["ai_on"]
    world["pairs"] = core.clashes(world["digs"], world["rules"])
    return world


def hidden_id(dig_id: str) -> str:
    """A stand-in name, so an agency can answer a clash without learning whose dig it is."""
    return "x" + hmac.new(settings.MASK, dig_id.encode(), hashlib.sha256).hexdigest()[:14]


def real_id(world: dict, dig_id: str) -> str:
    return next((d["id"] for d in world["digs"] if d["id"] == dig_id or hidden_id(d["id"]) == dig_id), dig_id)


def _mask(dig: dict) -> dict:
    """Only what the plan allows before both agree: somebody works here, and the month."""
    month = dig["start_date"][:7] + "-01"
    return {"id": hidden_id(dig["id"]), "hidden": True, "org_id": "hidden", "city": dig["city"], "road": dig["road"], "title": "Another agency's dig",
            "status": "in_review", "line": [], "start_date": month, "end_date": month}


def seen_by_agency(world: dict, org: str) -> set[str]:
    mine = {d["id"] for d in world["digs"] if d["org_id"] == org}
    seen = mine | {d["id"] for d in world["digs"] if d["status"] in core.PUBLIC}
    for m in world["merges"]:
        if m["status"] in ("accepted", "approved") and mine & set(m["dig_ids"]):
            seen |= set(m["dig_ids"])
    return seen


def view(world: dict, me: dict | None) -> dict:
    role = me["role"] if me else None
    digs, pairs, merges, audit = world["digs"], [], [], []
    people: list = []
    if role == "agency":
        seen = seen_by_agency(world, me["org_id"])
        own = {d["id"] for d in digs if d["org_id"] == me["org_id"]}

        def side(dig):
            return dig if dig["id"] in seen else _mask(dig)

        for p in world["pairs"]:
            if p["a"]["id"] in own or p["b"]["id"] in own:
                a, b = side(p["a"]), side(p["b"])
                # The exact gap would give the hidden dates away.
                gap = {} if a.get("hidden") or b.get("hidden") else {"gap_days": p["gap_days"]}
                pairs.append({"kind": p["kind"], "severity": p["severity"], "shared_length_m": p["shared_length_m"], **gap, "key": f"{a['id']}-{b['id']}", "a": a, "b": b})
        for m in world["merges"]:
            if own & set(m["dig_ids"]):
                m = copy.deepcopy(m)
                name = {i: i if i in seen else hidden_id(i) for i in m["dig_ids"]}
                m["dig_ids"] = [name[i] for i in m["dig_ids"]]
                m["responses"] = {name[i]: r for i, r in m["responses"].items()}
                for o in m["options"]:
                    for s in o["slots"]:
                        hide = name[s["dig_id"]] != s["dig_id"]
                        s["dig_id"] = name[s["dig_id"]]
                        if hide:
                            s["days_moved"] = 0
                    if len(own & set(name)) < len(name) and any(i not in seen for i in name):
                        o["days_moved"] = 0
                # Which limit blocks it is fine to know, but the date may be the other agency's.
                if any(i not in seen for i in name):
                    m["blocked_by"] = [b if b.startswith("no_dig") else b.split(":")[0] for b in m["blocked_by"]]
                merges.append(m)
        digs = [d for d in digs if d["id"] in seen]
        audit = [a for a in world["audit"] if a["dig_id"] in own]
    elif role == "ngo":
        digs = [d for d in digs if d["status"] != "draft" and d["city"] in me["cities"]]
        ids = {d["id"] for d in digs}
        pairs = [p for p in world["pairs"] if p["a"]["id"] in ids]
        merges = [m for m in world["merges"] if m["dig_ids"][0] in ids]
        audit = [a for a in world["audit"] if a["dig_id"] in ids]
    elif role == "city":
        pairs, merges, audit, people = world["pairs"], world["merges"], world["audit"], world["people"]
    else:
        digs = [d for d in digs if d["status"] in core.PUBLIC]
    ids = {d["id"] for d in digs}
    return {
        "me": me, "today": settings.TODAY, "digs": digs, "pairs": pairs, "merges": merges, "audit": audit, "people": people, "orgs": world["orgs"], "rules": world["rules"], "aiOn": world["ai_on"],
        "notes": [n for n in world["notes"] if n["dig_id"] in ids], "photos": [p for p in world["photos"] if p["dig_id"] in ids],
        "checked": {k: v for k, v in world["checked"].items() if k.split(":")[0] in ids},
        "features": {"ai": bool(settings.GEMINI_KEY or settings.GROQ_KEY or settings.CLOUDFLARE_KEY), "places": bool(settings.BARIKOI_KEY), "photos": bool(settings.CLOUD_SECRET)},
    }
