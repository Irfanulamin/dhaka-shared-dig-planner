"""Reads the whole planner in one trip, and cuts it down to what one person may see."""
import copy
import hashlib
import hmac

from . import core, settings

LOAD = """
select json_build_object(
  'roadworks', (select coalesce(json_agg(x order by x.created_at, x.id), '[]') from (
     select d.*, coalesce((select json_agg(json_build_object('at', s.at, 'what', s.what, 'by', s.by) order by s.id) from roadwork_steps s where s.roadwork_id = d.id), '[]') history from roadworks d) x),
  'notes', (select coalesce(json_agg(json_strip_nulls(json_build_object('id', id, 'roadwork_id', roadwork_id, 'type', type, 'note', note, 'avoid_from', avoid_from, 'avoid_to', avoid_to)) order by created_at, id), '[]') from notes),
  'merges', (select coalesce(json_agg(x order by x.created_at, x.id), '[]') from (
     select m.*, (select json_agg(roadwork_id order by position) from merge_members where merge_id = m.id) roadwork_ids,
       (select json_object_agg(roadwork_id, response) from merge_members where merge_id = m.id) responses from merges m) x),
  'orgs', (select json_agg(o order by o.type, o.name) from organisations o),
  'people', (select json_agg(p order by p.name) from people p),
  'photos', (select coalesce(json_agg(json_build_object('id', id, 'roadwork_id', roadwork_id, 'stage', stage, 'url', url) order by created_at), '[]') from photos),
  'requests', (select coalesce(json_agg(r order by r.status = 'waiting' desc, r.at desc), '[]') from requests r),
  'settings', (select json_object_agg(key, value) from settings),
  'audit', (select coalesce(json_agg(a order by a.n desc), '[]') from (select * from audit order by n desc limit 400) a)
) as world
"""


def load(db) -> dict:
    world = db.execute(LOAD).fetchone()["world"]
    for d in world["roadworks"]:
        d.pop("created_at", None)
        d["depth_m"], d["width_m"] = float(d["depth_m"]), float(d["width_m"])
    for m in world["merges"]:
        m.pop("created_at", None)
    for a in world["audit"]:
        a.pop("n", None)
    # A rule that is newer than the saved ones starts with its default.
    world["rules"], world["ai_on"] = {"max_length_m": 5000, **world["settings"]["rules"]}, world["settings"]["ai_on"]
    world["pairs"] = core.clashes(world["roadworks"], world["rules"])
    return world


def hidden_id(roadwork_id: str) -> str:
    """A stand-in name, so an agency can answer a clash without learning whose roadwork it is."""
    return "x" + hmac.new(settings.MASK, roadwork_id.encode(), hashlib.sha256).hexdigest()[:14]


def real_id(world: dict, roadwork_id: str) -> str:
    return next((d["id"] for d in world["roadworks"] if d["id"] == roadwork_id or hidden_id(d["id"]) == roadwork_id), roadwork_id)


def _mask(roadwork: dict) -> dict:
    """Only what the plan allows before both agree: somebody works here, and the month."""
    month = roadwork["start_date"][:7] + "-01"
    return {"id": hidden_id(roadwork["id"]), "hidden": True, "org_id": "hidden", "city": roadwork["city"], "road": roadwork["road"], "title": "Another agency's roadwork",
            "status": "in_review", "line": [], "start_date": month, "end_date": month}


def seen_by_agency(world: dict, org: str) -> set[str]:
    mine = {d["id"] for d in world["roadworks"] if d["org_id"] == org}
    seen = mine | {d["id"] for d in world["roadworks"] if d["status"] in core.PUBLIC}
    for m in world["merges"]:
        if m["status"] in ("accepted", "approved") and mine & set(m["roadwork_ids"]):
            seen |= set(m["roadwork_ids"])
    return seen


def view(world: dict, me: dict | None) -> dict:
    role = me["role"] if me else None
    roadworks, pairs, merges, audit = world["roadworks"], [], [], []
    people, requests = [], []
    if role == "agency":
        seen = seen_by_agency(world, me["org_id"])
        own = {d["id"] for d in roadworks if d["org_id"] == me["org_id"]}

        def side(roadwork):
            return roadwork if roadwork["id"] in seen else _mask(roadwork)

        for p in world["pairs"]:
            if p["a"]["id"] in own or p["b"]["id"] in own:
                a, b = side(p["a"]), side(p["b"])
                # The exact gap would give the hidden dates away.
                gap = {} if a.get("hidden") or b.get("hidden") else {"gap_days": p["gap_days"]}
                pairs.append({"kind": p["kind"], "severity": p["severity"], "shared_length_m": p["shared_length_m"], **gap, "key": f"{a['id']}-{b['id']}", "a": a, "b": b})
        for m in world["merges"]:
            if own & set(m["roadwork_ids"]):
                m = copy.deepcopy(m)
                name = {i: i if i in seen else hidden_id(i) for i in m["roadwork_ids"]}
                m["roadwork_ids"] = [name[i] for i in m["roadwork_ids"]]
                m["responses"] = {name[i]: r for i, r in m["responses"].items()}
                for o in m["options"]:
                    for s in o["slots"]:
                        hide = name[s["roadwork_id"]] != s["roadwork_id"]
                        s["roadwork_id"] = name[s["roadwork_id"]]
                        if hide:
                            s["days_moved"] = 0
                    if len(own & set(name)) < len(name) and any(i not in seen for i in name):
                        o["days_moved"] = 0
                # Which limit blocks it is fine to know, but the date may be the other agency's.
                if any(i not in seen for i in name):
                    m["blocked_by"] = [b if b.startswith("no_work") else b.split(":")[0] for b in m["blocked_by"]]
                merges.append(m)
        roadworks = [d for d in roadworks if d["id"] in seen]
        audit = [a for a in world["audit"] if a["roadwork_id"] in own]
    elif role == "city":
        # Other cities stay visible, so two offices can plan a road that crosses the border. Accounts and settings do not.
        # A draft belongs to its agency alone until it is sent.
        roadworks = [d for d in roadworks if d["status"] != "draft"]
        sent = {d["id"] for d in roadworks}
        pairs, merges, audit = world["pairs"], world["merges"], [a for a in world["audit"] if a["roadwork_id"] in sent]
    elif role == "admin":
        pairs, merges, audit, people, requests = world["pairs"], world["merges"], world["audit"], world["people"], world["requests"]
    else:
        roadworks = [d for d in roadworks if d["status"] in core.PUBLIC]
    ids = {d["id"] for d in roadworks}
    return {
        "me": me, "today": settings.TODAY, "roadworks": roadworks, "pairs": pairs, "merges": merges, "audit": audit, "people": people, "requests": requests, "orgs": world["orgs"], "rules": world["rules"], "aiOn": world["ai_on"],
        "notes": [n for n in world["notes"] if n["roadwork_id"] in ids], "photos": [p for p in world["photos"] if p["roadwork_id"] in ids],
        "features": {"ai": bool(settings.GEMINI_KEY or settings.GROQ_KEY or settings.CLOUDFLARE_KEY), "places": bool(settings.BARIKOI_KEY), "photos": bool(settings.CLOUD_SECRET)},
    }
