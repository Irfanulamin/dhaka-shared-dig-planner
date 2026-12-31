"""Everything that changes something. Each one checks who asks, changes it, and writes it in the change log."""
import secrets
from datetime import datetime
from typing import Literal
from zoneinfo import ZoneInfo

from psycopg.types.json import Jsonb
from pydantic import BaseModel, Field, field_validator

from . import auth, core, settings
from .errors import Problem, not_allowed
from .places import CITIES, areas, inside
from .world import real_id, seen_by_agency

RULE_NAMES = {"max_length_m": "Longest roadwork", "clash_distance_m": "Clash distance", "min_gap_days": "Smallest gap", "min_shared_length_m": "Shared length for a high clash", "handover_days": "Handover", "repair_rate_bdt_per_m2": "Repair cost"}
WHO = {"agency": "Agency planner", "city": "City officer", "admin": "Super admin"}
DONE = {"in_review": "Sent for review", "approved": "Approved", "working": "Work started", "restored": "Road restored", "closed": "Closed", "rejected": "Rejected", "cancelled": "Cancelled"}
Purpose = Literal["water", "sewer", "drainage", "gas", "power", "internet", "metro", "road_repair", "road_safety"]
NoteType = Literal["school", "hospital", "market", "wheelchair", "event"]
ISO_DAY = r"^\d{4}-\d{2}-\d{2}$"
ISO = Field(pattern=ISO_DAY)


def new_id(letter: str) -> str:
    return f"{letter}-{secrets.token_hex(5)}"


def now() -> str:
    return f"{settings.TODAY} {datetime.now(ZoneInfo('Asia/Dhaka')):%H:%M}"


def log(db, me: dict, what: str, entity: str, before: str = "", after: str = "", roadwork_id: str | None = None) -> None:
    db.execute("insert into audit (id, at, role, who, what, entity, before, after, roadwork_id) values (%s,%s,%s,%s,%s,%s,%s,%s,%s)",
               (new_id("a"), now(), me["role"], me["name"], what, entity, before, after, roadwork_id))


def tidy(text: str) -> str:
    """One line of plain letters, without hidden characters."""
    return " ".join("".join(c for c in text if c.isprintable() or c.isspace()).split())


def step(db, roadwork_id: str, what: str, by: str) -> None:
    db.execute("insert into roadwork_steps (roadwork_id, at, what, by) values (%s,%s,%s,%s)", (roadwork_id, settings.TODAY, what, by))


def need(me: dict | None, *roles: str) -> dict:
    if not me:
        raise Problem(401, "sign_in", "Sign in first.")
    if me["role"] not in roles:
        raise not_allowed(f"Only {' or '.join({'agency': 'an agency', 'city': 'a city office', 'admin': 'a super admin'}[r] for r in roles)} can do this.")
    return me


def find(world: dict, roadwork_id: str) -> dict:
    roadwork = next((d for d in world["roadworks"] if d["id"] == roadwork_id), None)
    if not roadwork:
        raise Problem(404, "no_roadwork", "This roadwork does not exist any more. Load the page again.")
    return roadwork


def own(world: dict, me: dict, roadwork_id: str) -> dict:
    roadwork = find(world, roadwork_id)
    if roadwork["org_id"] != me["org_id"]:
        raise not_allowed("This roadwork belongs to another agency.")
    return roadwork


def decides(world: dict, me: dict, roadwork_id: str) -> dict:
    roadwork = find(world, roadwork_id)
    if roadwork["status"] == "draft":
        raise Problem(404, "no_roadwork", "This roadwork does not exist any more. Load the page again.")
    if roadwork["city"] not in me["cities"]:
        raise not_allowed(f"Only the city office of {CITIES[roadwork['city']]['name']} can decide about this road.")
    return roadwork


# ---- roadworks
class RoadworkIn(BaseModel):
    title: str = Field(min_length=4, max_length=80)
    city: str
    road: str = Field(min_length=3, max_length=80)
    purpose: Purpose
    line: list[tuple[float, float]] = Field(min_length=2, max_length=60)
    start_date: str = ISO
    end_date: str = ISO
    earliest_start: str = ISO
    latest_end: str = ISO
    depth_m: float = Field(ge=0.1, le=30)
    width_m: float = Field(ge=0.1, le=30)
    lanes_closed: int = Field(ge=0, le=12)
    total_lanes: int = Field(ge=1, le=12)
    status: Literal["draft", "in_review"] = "in_review"

    @field_validator("title", "road")
    @classmethod
    def tidy(cls, v: str) -> str:
        return " ".join(v.split())


class CheckIn(BaseModel):
    city: str
    line: list[tuple[float, float]] = Field(min_length=2, max_length=60)
    start_date: str = ISO
    end_date: str = ISO


def _dates(*days: str) -> None:
    try:
        for d in days:
            core.add_days(d, 0)
    except ValueError:
        raise Problem(422, "wrong_date", "One of the dates does not exist.", "start_date") from None


def add_roadwork(db, world: dict, me: dict, roadwork: RoadworkIn) -> dict:
    need(me, "agency")
    _dates(roadwork.start_date, roadwork.end_date, roadwork.earliest_start, roadwork.latest_end)
    if roadwork.city not in CITIES or roadwork.city not in me["cities"]:
        raise Problem(403, "wrong_city", "Your agency does not work in this district.", "city")
    if not inside(roadwork.line, roadwork.city):
        raise Problem(422, "outside", f"Keep the line inside {CITIES[roadwork.city]['name']}.", "line")
    most = world["rules"]["max_length_m"]
    if not 1 <= core.length_m(roadwork.line) <= most:
        raise Problem(422, "length", f"Draw a line between 1 m and {most / 1000:g} km long.", "line")
    if roadwork.start_date < settings.TODAY:
        raise Problem(422, "past", "Choose a day from today on.", "start_date")
    if roadwork.end_date < roadwork.start_date:
        raise Problem(422, "order", "Choose a day after the first day.", "end_date")
    if roadwork.earliest_start > roadwork.start_date:
        raise Problem(422, "order", "This must not be after the first day.", "earliest_start")
    if roadwork.latest_end < roadwork.end_date:
        raise Problem(422, "order", "This must not be before the last day.", "latest_end")
    if roadwork.lanes_closed > roadwork.total_lanes:
        raise Problem(422, "lanes", "The road has fewer lanes than this.", "lanes_closed")
    new = new_id("d")
    v = roadwork.model_dump()
    db.execute("""insert into roadworks (id, org_id, city, title, road, line, purpose, depth_m, width_m, lanes_closed, total_lanes, start_date, end_date, earliest_start, latest_end, status)
      values (%(id)s,%(org)s,%(city)s,%(title)s,%(road)s,%(line)s,%(purpose)s,%(depth_m)s,%(width_m)s,%(lanes_closed)s,%(total_lanes)s,%(start_date)s,%(end_date)s,%(earliest_start)s,%(latest_end)s,%(status)s)""",
               {**v, "id": new, "org": me["org_id"], "line": Jsonb(v["line"])})
    what = "Draft saved" if roadwork.status == "draft" else "Sent for review"
    step(db, new, what, WHO["agency"])
    log(db, me, "Saved a draft" if roadwork.status == "draft" else "Sent it for review", roadwork.title, "", "Draft" if roadwork.status == "draft" else "In review", new)
    return {"id": new}


def check_line(world: dict, me: dict, roadwork: CheckIn) -> list[dict]:
    """The private clash check: the other agency's name, purpose and exact dates never leave the server."""
    need(me, "agency")
    _dates(roadwork.start_date, roadwork.end_date)
    draft = {"id": "new", "status": "draft", "line": roadwork.line, "start_date": roadwork.start_date, "end_date": roadwork.end_date}
    found = []
    for d in world["roadworks"]:
        if d["city"] == roadwork.city and (clash := core.find_clash(draft, d, world["rules"], "new")):
            past = clash["kind"] == "repaired_recently"
            found.append({"kind": clash["kind"], "severity": clash["severity"], "shared_length_m": clash["shared_length_m"], "yours": d["org_id"] == me["org_id"],
                          "month": d["start_date"][:7] + "-01", **({"start_date": d["start_date"], "end_date": d["end_date"]} if past or d["org_id"] == me["org_id"] else {})})
    return found


class MoveIn(BaseModel):
    to: Literal["in_review", "approved", "working", "restored", "closed", "rejected", "cancelled"]
    reason: str = Field(default="", max_length=400)


def _open_merge(world: dict, roadwork_id: str) -> dict | None:
    return next((m for m in world["merges"] if roadwork_id in m["roadwork_ids"] and m["status"] in ("proposed", "accepted")), None)


def _end_merge(db, merge_id: str) -> None:
    db.execute("update merges set status = 'declined' where id = %s", (merge_id,))
    db.execute("update roadworks set merge_id = null where merge_id = %s", (merge_id,))


def move(db, world: dict, me: dict, roadwork_id: str, body: MoveIn) -> dict:
    need(me, "agency", "city")
    # A bad repair sends the crew back to the road.
    again = body.to == "working" and find(world, roadwork_id)["status"] == "restored"
    by_city = again or body.to in ("approved", "rejected", "closed")
    if by_city != (me["role"] == "city"):
        raise not_allowed("The city office decides this step." if by_city else "Only the agency that does the work can do this step.")
    roadwork = decides(world, me, roadwork_id) if by_city else own(world, me, roadwork_id)
    if not core.can_move(roadwork["status"], body.to):
        raise Problem(409, "changed", "Somebody has already moved this roadwork on. You see the newest state now.")
    reason = " ".join(body.reason.split())
    if (again or body.to == "rejected") and len(reason) < 5:
        raise Problem(422, "reason", "Say in a few words what is wrong with the repair." if again else "Say in a few words why it is rejected.", "reason")
    done = "Repair sent back" if again else DONE[body.to]
    merge = _open_merge(world, roadwork_id)
    if body.to == "approved" and merge and merge["status"] == "accepted":
        raise Problem(409, "shared", "Both agencies agreed on one shared roadwork. Approve the shared roadwork instead.")
    if merge and body.to in ("approved", "rejected", "cancelled"):
        _end_merge(db, merge["id"])
    db.execute("update roadworks set status = %s, reason = coalesce(nullif(%s, ''), reason) where id = %s", (body.to, reason if body.to == "rejected" else "", roadwork_id))
    step(db, roadwork_id, f"{done}: {reason}" if again else done, WHO[me["role"]])
    log(db, me, done, roadwork["title"], DONE.get(roadwork["status"], "Draft"), reason if again else done, roadwork_id)
    if by_city and not again:
        db.execute("update ai_answers set human_decision = %s where roadwork_id = %s and feature = 'risk' and human_decision is null", (DONE[body.to] + (f": {reason}" if reason else ""), roadwork_id))
    return {}


class DelayIn(BaseModel):
    new_end: str = ISO
    reason: str = Field(min_length=5, max_length=400)


def delay(db, world: dict, me: dict, roadwork_id: str, body: DelayIn) -> dict:
    need(me, "agency")
    roadwork = own(world, me, roadwork_id)
    _dates(body.new_end)
    if roadwork["status"] not in ("approved", "working"):
        raise Problem(409, "changed", "Only an approved or open roadwork can be late.")
    if not roadwork["end_date"] < body.new_end <= core.add_days(roadwork["end_date"], 365):
        raise Problem(422, "order", "Choose a day after the old end date, within one year.", "new_end")
    chain = [d for d in world["roadworks"] if d["id"] != roadwork_id and d["city"] == roadwork["city"]
             and ((roadwork["merge_id"] and d["merge_id"] == roadwork["merge_id"]) or core.find_clash(roadwork, d, world["rules"]))]
    moves = core.delay_ripple(roadwork, body.new_end, chain, world["rules"])
    seen = seen_by_agency(world, me["org_id"])
    others = []
    for m in moves:
        d = find(world, m["roadwork_id"])
        first = d["id"] == roadwork_id
        db.execute("update roadworks set start_date = %s, end_date = %s, status = case when %s then 'in_review' else status end where id = %s", (m["new_start"], m["new_end"], m["back_to_review"], d["id"]))
        step(db, d["id"], f"Delayed: {body.reason}" if first else "Moved because an earlier roadwork is late", WHO["agency"])
        log(db, me, "Reported a delay" if first else "Moved by a delay before it", d["title"], d["end_date"], m["new_end"], d["id"])
        if not first:
            others.append({"title": d["title"] if d["id"] in seen else "another agency's roadwork", "back_to_review": m["back_to_review"]})
    db.execute("insert into delays (roadwork_id, old_end, new_end, reason) values (%s,%s,%s,%s)", (roadwork_id, roadwork["end_date"], body.new_end, body.reason))
    return {"others": others, "back_to_review": moves[0]["back_to_review"]}


# ---- what the road needs
class NoteIn(BaseModel):
    type: NoteType
    note: str = Field(min_length=10, max_length=400)
    avoid_from: str | None = Field(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$")
    avoid_to: str | None = Field(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$")


def add_note(db, world: dict, me: dict, roadwork_id: str, body: NoteIn) -> dict:
    need(me, "city")
    roadwork = decides(world, me, roadwork_id)
    if roadwork["status"] not in ("in_review", "approved", "working"):
        raise Problem(409, "changed", "This roadwork is finished or not sent yet, so a note would not reach the crew.")
    if bool(body.avoid_from) != bool(body.avoid_to) or (body.avoid_from and body.avoid_from > body.avoid_to):
        raise Problem(422, "order", "Fill both dates, the last one after the first.", "avoid_to")
    if body.avoid_from:
        _dates(body.avoid_from, body.avoid_to)
    text = tidy(body.note)
    db.execute("insert into notes (id, roadwork_id, org_id, type, note, avoid_from, avoid_to) values (%s,%s,%s,%s,%s,%s,%s)", (new_id("n"), roadwork_id, me["org_id"], body.type, text, body.avoid_from, body.avoid_to))
    log(db, me, "Added a note", roadwork["title"], "", text[:80], roadwork_id)
    return {}


# ---- shared roadworks
class PairIn(BaseModel):
    a: str = Field(max_length=40)
    b: str = Field(max_length=40)


class ChooseIn(BaseModel):
    option: Literal["A", "B", "C"]


class RespondIn(BaseModel):
    answer: Literal["accepted", "declined"]


def suggest_merge(db, world: dict, me: dict, body: PairIn) -> dict:
    need(me, "agency", "city")
    a, b = find(world, real_id(world, body.a)), find(world, real_id(world, body.b))
    if me["role"] == "agency" and me["org_id"] not in (a["org_id"], b["org_id"]):
        raise not_allowed("One of the two roadworks must be yours.")
    if me["role"] == "city":
        decides(world, me, a["id"])
    ids = {a["id"], b["id"]}
    if known := next((m for m in world["merges"] if ids == set(m["roadwork_ids"]) and m["status"] != "declined"), None):
        return {"id": known["id"]}
    pair = next((p for p in world["pairs"] if ids == {p["a"]["id"], p["b"]["id"]}), None)
    if not pair or pair["kind"] != "plans" or pair["severity"] != "high" or {a["status"], b["status"]} != {"in_review"}:
        raise Problem(409, "no_clash", "Only two plans that still wait for approval on the same stretch can share one roadwork.")
    if _open_merge(world, a["id"]) or _open_merge(world, b["id"]):
        raise Problem(409, "busy", "One of these roadworks already has another shared plan. Answer that one first.")
    roadworks = sorted((a, b), key=lambda d: (d["start_date"], d["id"]))
    plan, new = core.plan_merge(roadworks, world["notes"], world["rules"], settings.TODAY), new_id("m")
    db.execute("insert into merges (id, options, blocked_by, chosen, shared_length_m, status) values (%s,%s,%s,%s,%s,'proposed')", (new, Jsonb(plan["options"]), Jsonb(plan["blocked_by"]), plan["chosen"], plan["shared_length_m"]))
    for i, d in enumerate(roadworks):
        db.execute("insert into merge_members (merge_id, roadwork_id, position) values (%s,%s,%s)", (new, d["id"], i))
        log(db, me, "Suggested a shared roadwork", d["title"], "", "Waiting for both", d["id"])
    return {"id": new}


def _my_merge(world: dict, me: dict, merge_id: str) -> tuple[dict, dict]:
    need(me, "agency")
    merge = next((m for m in world["merges"] if m["id"] == merge_id), None)
    mine = next((d for d in world["roadworks"] if merge and d["id"] in merge["roadwork_ids"] and d["org_id"] == me["org_id"]), None)
    if not mine:
        raise Problem(404, "no_merge", "This shared roadwork is not yours.")
    if merge["status"] != "proposed":
        raise Problem(409, "changed", "This shared roadwork has already been answered.")
    return merge, mine


def choose(db, world: dict, me: dict, merge_id: str, body: ChooseIn) -> dict:
    merge, _ = _my_merge(world, me, merge_id)
    if body.option not in [o["id"] for o in merge["options"]]:
        raise Problem(422, "option", "Choose one of the weeks in the list.")
    if merge["chosen"] != body.option:
        # Other weeks need a new yes from everybody.
        db.execute("update merges set chosen = %s where id = %s", (body.option, merge_id))
        db.execute("update merge_members set response = 'pending' where merge_id = %s", (merge_id,))
    return {}


def respond(db, world: dict, me: dict, merge_id: str, body: RespondIn) -> dict:
    merge, mine = _my_merge(world, me, merge_id)
    if body.answer == "accepted" and not merge["options"]:
        raise Problem(409, "no_week", "No week works for both roadworks, so there is nothing to accept.")
    db.execute("update merge_members set response = %s where merge_id = %s and roadwork_id = %s", (body.answer, merge_id, mine["id"]))
    answers = {**merge["responses"], mine["id"]: body.answer}
    if body.answer == "declined":
        _end_merge(db, merge_id)
    elif set(answers.values()) == {"accepted"}:
        db.execute("update merges set status = 'accepted' where id = %s", (merge_id,))
        db.execute("update roadworks set merge_id = %s where id = any(%s)", (merge_id, merge["roadwork_ids"]))
    yes = body.answer == "accepted"
    log(db, me, "Said yes to a shared roadwork" if yes else "Said no to a shared roadwork", mine["title"], "Waiting", "Yes" if yes else "No", mine["id"])
    return {}


def approve_merge(db, world: dict, me: dict, merge_id: str) -> dict:
    need(me, "city")
    merge = next((m for m in world["merges"] if m["id"] == merge_id), None)
    if not merge:
        raise Problem(404, "no_merge", "This shared roadwork does not exist any more.")
    roadworks = [decides(world, me, i) for i in merge["roadwork_ids"]]
    option = next((o for o in merge["options"] if o["id"] == merge["chosen"]), None)
    if merge["status"] != "accepted" or not option or any(d["status"] != "in_review" for d in roadworks):
        raise Problem(409, "changed", "Both agencies have to say yes first.")
    db.execute("update merges set status = 'approved' where id = %s", (merge_id,))
    for slot in option["slots"]:
        roadwork = find(world, slot["roadwork_id"])
        db.execute("update roadworks set status = 'approved', start_date = %s, end_date = %s where id = %s", (slot["new_start"], slot["new_end"], roadwork["id"]))
        step(db, roadwork["id"], "Approved as a shared roadwork", WHO["city"])
        log(db, me, "Approved the shared roadwork", roadwork["title"], "In review", "Approved", roadwork["id"])
        db.execute("update ai_answers set human_decision = 'Approved as a shared roadwork' where roadwork_id = %s and feature = 'risk' and human_decision is null", (roadwork["id"],))
    return {}


# ---- what the super admin manages
class PeriodIn(BaseModel):
    name: str = Field(min_length=2, max_length=40)
    start: str = Field(alias="from", pattern=ISO_DAY)
    to: str = Field(pattern=ISO_DAY)


class RulesIn(BaseModel):
    # An older page does not send these two, and then they stay as they are.
    max_length_m: int | None = Field(default=None, ge=50, le=50_000)
    no_work_periods: list[PeriodIn] | None = Field(default=None, max_length=30)
    clash_distance_m: int = Field(ge=1, le=500)
    min_gap_days: int = Field(ge=1, le=3650)
    min_shared_length_m: int = Field(ge=1, le=5000)
    handover_days: int = Field(ge=0, le=60)
    repair_rate_bdt_per_m2: int = Field(ge=0, le=1_000_000)


def set_rules(db, world: dict, me: dict, body: RulesIn) -> dict:
    need(me, "admin")
    new = body.model_dump(exclude_none=True, exclude={"no_work_periods"})
    for key, value in new.items():
        if world["rules"][key] != value:
            log(db, me, "Changed a rule", RULE_NAMES[key], str(world["rules"][key]), str(value))
    if body.no_work_periods is not None:
        old = {p["name"]: p for p in world["rules"]["no_work_periods"]}
        times = {p.name.strip(): {"name": p.name.strip(), "from": p.start, "to": p.to} for p in body.no_work_periods}
        if len(times) != len(body.no_work_periods):
            raise Problem(422, "twice", "Two of these times have the same name.", "name")
        for p in times.values():
            _dates(p["from"], p["to"])
            if p["to"] < p["from"]:
                raise Problem(422, "order", "The last day must not be before the first day.", "to")
        said = lambda p: f"{p['from']} to {p['to']}" if p else ""  # noqa: E731
        for name in {**old, **times}:
            if old.get(name) != times.get(name):
                log(db, me, "Changed the times without roadworks", name, said(old.get(name)), said(times.get(name)) or "Removed")
        new["no_work_periods"] = sorted(times.values(), key=lambda p: p["from"])
    db.execute("update settings set value = %s where key = 'rules'", (Jsonb({**world["rules"], **new}),))
    return {}


class OnIn(BaseModel):
    on: bool


def set_ai(db, world: dict, me: dict, body: OnIn) -> dict:
    need(me, "admin")
    db.execute("update settings set value = %s where key = 'ai_on'", (Jsonb(body.on),))
    log(db, me, "Switched the AI", "AI suggestions", "On" if world["ai_on"] else "Off", "On" if body.on else "Off")
    return {}


def _org(world: dict, me: dict, org_id: str) -> dict:
    need(me, "admin")
    org = next((o for o in world["orgs"] if o["id"] == org_id), None)
    if not org:
        raise Problem(404, "no_org", "This organisation does not exist any more.")
    return org


def _person(world: dict, me: dict, person_id: str) -> dict:
    need(me, "admin")
    person = next((p for p in world["people"] if p["id"] == person_id), None)
    if not person:
        raise Problem(404, "no_person", "This person does not exist any more.")
    return person


def _cities(cities: list[str]) -> list[str]:
    if not cities or any(c not in CITIES for c in cities):
        raise Problem(422, "cities", "Choose at least one district.", "cities")
    return [c for c in CITIES if c in cities]


def _new_name(world: dict, name: str, but: str = "") -> str:
    name = tidy(name)
    if len(name) < 2:
        raise Problem(422, "name", "Type the name of the organisation.", "name")
    if any(o["name"].lower() == name.lower() and o["id"] != but for o in world["orgs"]):
        raise Problem(409, "known", "This organisation is already here.", "name")
    return name


class OrgIn(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    type: Literal["agency", "city"]
    is_private: bool = False
    cities: list[str] = Field(max_length=64)


def _make_org(db, world: dict, me: dict, name: str, kind: str, is_private: bool, cities: list[str]) -> str:
    name, cities, new = _new_name(world, name), _cities(cities), new_id("o")
    if kind == "city" and len(cities) != 1:
        raise Problem(422, "cities", "A city office works in exactly one district.", "cities")
    db.execute("insert into organisations (id, name, type, is_private, cities) values (%s,%s,%s,%s,%s)", (new, name, kind, is_private and kind == "agency", cities))
    log(db, me, "Added an organisation", name, "", areas(cities))
    return new


def add_org(db, world: dict, me: dict, body: OrgIn) -> dict:
    need(me, "admin")
    return {"id": _make_org(db, world, me, body.name, body.type, body.is_private, body.cities)}


class OrgChange(BaseModel):
    on: bool | None = None
    name: str | None = Field(default=None, min_length=2, max_length=80)
    cities: list[str] | None = Field(default=None, max_length=64)


def set_org(db, world: dict, me: dict, org_id: str, body: OrgChange) -> dict:
    org = _org(world, me, org_id)
    if body.on is False:
        if org_id == me["org_id"]:
            raise Problem(409, "yourself", "You cannot switch off your own organisation.")
        if org_id in settings.SHARED_ORGS:
            raise Problem(409, "shared", "The sample accounts on the sign-in page belong here, so it stays on.")
    if body.name is not None and (name := _new_name(world, body.name, org_id)) != org["name"]:
        db.execute("update organisations set name = %s where id = %s", (name, org_id))
        log(db, me, "Renamed an organisation", name, org["name"], name)
    if body.cities is not None and (cities := _cities(body.cities)) != _cities(org["cities"]):
        if org["type"] != "agency":
            raise Problem(409, "cities", "Only an agency can work in other districts.", "cities")
        busy = {d["city"] for d in world["roadworks"] if d["org_id"] == org_id and d["status"] not in (*core.FINISHED, "rejected", "cancelled")} - set(cities)
        if busy:
            raise Problem(409, "cities", f"It still has open roadworks in {CITIES[min(busy)]['name']}.", "cities")
        db.execute("update organisations set cities = %s where id = %s", (cities, org_id))
        log(db, me, "Changed the districts", org["name"], areas(org["cities"]), areas(cities))
    if body.on is not None and body.on != org["active"]:
        db.execute("update organisations set active = %s where id = %s", (body.on, org_id))
        log(db, me, "Allowed signing in" if body.on else "Stopped signing in", org["name"], "On" if org["active"] else "Off", "On" if body.on else "Off")
    return {}


def set_person(db, world: dict, me: dict, person_id: str, body: OnIn) -> dict:
    person = _person(world, me, person_id)
    if not body.on:
        if person_id == me["id"]:
            raise Problem(409, "yourself", "You cannot switch off your own account.")
        if person["email"] in settings.SHARED:
            raise Problem(409, "shared", "This account is on the sign-in page for everybody, so it stays on.")
    db.execute("update people set active = %s where id = %s", (body.on, person_id))
    log(db, me, "Allowed signing in" if body.on else "Stopped signing in", person["name"], "On" if person["active"] else "Off", "On" if body.on else "Off")
    return {}


class PersonIn(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    email: str = Field(pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$", max_length=120)
    org_id: str = Field(max_length=40)


def _make_person(db, world: dict, me: dict, name: str, email: str, org_id: str, org_name: str, role: str) -> str:
    email = email.lower()
    if any(p["email"] == email for p in world["people"]):
        raise Problem(409, "known", "This email already has an account.", "email")
    auth.limit("people:day", 60, 86_400)
    password = settings.DEMO_PASSWORD if settings.LOCAL else secrets.token_urlsafe(9)
    auth.make_login(db, email, password)
    db.execute("insert into people (id, name, email, org_id, role) values (%s,%s,%s,%s,%s)", (new_id("p"), tidy(name), email, org_id, role))
    log(db, me, "Added a user", tidy(name), "", org_name)
    return password


def add_person(db, world: dict, me: dict, body: PersonIn) -> dict:
    org = _org(world, me, body.org_id)
    return {"password": _make_person(db, world, me, body.name, body.email, org["id"], org["name"], org["type"])}


def new_password(db, world: dict, me: dict, person_id: str) -> dict:
    person = _person(world, me, person_id)
    if not person_id.startswith("p-"):
        raise Problem(409, "shared", "The sample accounts share one password, so it stays the same.")
    auth.limit("people:day", 60, 86_400)
    password = settings.DEMO_PASSWORD if settings.LOCAL else secrets.token_urlsafe(9)
    auth.make_login(db, person["email"], password)
    log(db, me, "Made a new password", person["name"])
    return {"password": password}


class LookIn(BaseModel):
    reason: str = Field(min_length=5, max_length=200)


def look_as(db, world: dict, me: dict, person_id: str, body: LookIn) -> dict:
    """Shows what this person sees. It is one picture of the data: the server never acts as somebody else."""
    person = _person(world, me, person_id)
    org = next(o for o in world["orgs"] if o["id"] == person["org_id"])
    if person["role"] == "admin":
        raise Problem(409, "yourself", "A super admin sees the same as you.")
    log(db, me, "Looked as a user", person["name"], "", tidy(body.reason))
    return {**{k: person[k] for k in ("id", "name", "email", "role", "org_id", "picture")}, "org": org["name"], "logo": org["logo"], "cities": org["cities"]}


def stop_look(db, world: dict, me: dict, person_id: str) -> dict:
    log(db, me, "Stopped looking as a user", _person(world, me, person_id)["name"])
    return {}


# ---- organisations that want to join
class JoinIn(BaseModel):
    org_name: str = Field(min_length=2, max_length=80)
    type: Literal["agency", "city"]
    is_private: bool = False
    cities: list[str] = Field(max_length=64)
    person: str = Field(min_length=2, max_length=80)
    email: str = Field(pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$", max_length=120)
    why: str = Field(default="", max_length=400)


def ask_to_join(db, body: JoinIn) -> dict:
    cities, email = _cities(body.cities), body.email.lower()
    if body.type == "city" and len(cities) != 1:
        raise Problem(422, "cities", "A city office works in exactly one district.", "cities")
    if db.execute("select 1 from people where email = %s", (email,)).fetchone():
        raise Problem(409, "known", "This email already has an account. Sign in instead.", "email")
    if db.execute("select 1 from requests where status = 'waiting' and (email = %s or lower(org_name) = lower(%s))", (email, tidy(body.org_name))).fetchone():
        raise Problem(409, "waiting", "This organisation has already asked. A super admin answers soon.", "org_name")
    if db.execute("select count(*) n from requests where status = 'waiting'").fetchone()["n"] >= 100:
        raise Problem(429, "too_many", "Too many requests are waiting. Try again tomorrow.")
    db.execute("insert into requests (id, org_name, type, is_private, cities, person, email, why, at) values (%s,%s,%s,%s,%s,%s,%s,%s,%s)",
               (new_id("r"), tidy(body.org_name), body.type, body.is_private and body.type == "agency", cities, tidy(body.person), email, tidy(body.why), now()))
    return {}


class AnswerIn(BaseModel):
    yes: bool
    reason: str = Field(default="", max_length=300)


def answer_request(db, world: dict, me: dict, request_id: str, body: AnswerIn) -> dict:
    """A yes makes the organisation and its first account together, or neither of them."""
    need(me, "admin")
    r = next((r for r in world["requests"] if r["id"] == request_id), None)
    if not r:
        raise Problem(404, "no_request", "This request does not exist any more.")
    if r["status"] != "waiting":
        raise Problem(409, "changed", "This request already has an answer.")
    reason, made = tidy(body.reason), {}
    if body.yes:
        org = _make_org(db, world, me, r["org_name"], r["type"], r["is_private"], r["cities"])
        made = {"password": _make_person(db, world, me, r["person"], r["email"], org, r["org_name"], r["type"]), "person": r["person"], "email": r["email"]}
    elif len(reason) < 5:
        raise Problem(422, "reason", "Say in a few words why not.", "reason")
    db.execute("update requests set status = %s, answer = %s where id = %s", ("approved" if body.yes else "rejected", reason, request_id))
    log(db, me, "Let an organisation join" if body.yes else "Turned a request down", r["org_name"], "Waiting", "Joined" if body.yes else reason)
    return made
