"""Everything that changes something. Each one checks who asks, changes it, and writes it in the change log."""
import secrets
from datetime import datetime
from typing import Literal
from zoneinfo import ZoneInfo

from psycopg.types.json import Jsonb
from pydantic import BaseModel, Field, field_validator

from . import auth, core, settings
from .errors import Problem, not_allowed
from .places import CITIES, inside
from .world import real_id, seen_by_agency

WHO = {"agency": "Agency planner", "ngo": "Community member", "city": "City officer"}
DONE = {"in_review": "Sent for review", "approved": "Approved", "digging": "Digging started", "restored": "Road restored", "closed": "Closed", "rejected": "Rejected", "cancelled": "Cancelled"}
Purpose = Literal["water", "sewer", "drainage", "gas", "power", "internet", "metro", "road_repair", "road_safety"]
NoteType = Literal["school", "hospital", "market", "wheelchair", "event"]
ISO = Field(pattern=r"^\d{4}-\d{2}-\d{2}$")


def new_id(letter: str) -> str:
    return f"{letter}-{secrets.token_hex(5)}"


def now() -> str:
    return f"{settings.TODAY} {datetime.now(ZoneInfo('Asia/Dhaka')):%H:%M}"


def log(db, me: dict, what: str, entity: str, before: str = "", after: str = "", dig_id: str | None = None) -> None:
    db.execute("insert into audit (id, at, role, who, what, entity, before, after, dig_id) values (%s,%s,%s,%s,%s,%s,%s,%s,%s)",
               (new_id("a"), now(), me["role"], me["name"], what, entity, before, after, dig_id))


def step(db, dig_id: str, what: str, by: str) -> None:
    db.execute("insert into dig_steps (dig_id, at, what, by) values (%s,%s,%s,%s)", (dig_id, settings.TODAY, what, by))


def need(me: dict | None, *roles: str) -> dict:
    if not me:
        raise Problem(401, "sign_in", "Sign in first.")
    if me["role"] not in roles:
        raise not_allowed(f"Only {' or '.join({'agency': 'an agency', 'ngo': 'a community group', 'city': 'a city office'}[r] for r in roles)} can do this.")
    return me


def find(world: dict, dig_id: str) -> dict:
    dig = next((d for d in world["digs"] if d["id"] == dig_id), None)
    if not dig:
        raise Problem(404, "no_dig", "This dig does not exist any more. Load the page again.")
    return dig


def own(world: dict, me: dict, dig_id: str) -> dict:
    dig = find(world, dig_id)
    if dig["org_id"] != me["org_id"]:
        raise not_allowed("This dig belongs to another agency.")
    return dig


def decides(world: dict, me: dict, dig_id: str) -> dict:
    dig = find(world, dig_id)
    if dig["city"] not in me["cities"]:
        raise not_allowed(f"Only the city office of {CITIES[dig['city']]['name']} can decide about this road.")
    return dig


# ---- digs
class DigIn(BaseModel):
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


def add_dig(db, world: dict, me: dict, dig: DigIn) -> dict:
    need(me, "agency")
    _dates(dig.start_date, dig.end_date, dig.earliest_start, dig.latest_end)
    if dig.city not in CITIES or dig.city not in me["cities"]:
        raise Problem(403, "wrong_city", "Your agency does not work in this city.", "city")
    if not inside(dig.line, dig.city):
        raise Problem(422, "outside", f"Keep the line inside {CITIES[dig.city]['name']}.", "line")
    if not 1 <= core.length_m(dig.line) <= 5000:
        raise Problem(422, "length", "Draw a line between 1 m and 5 km long.", "line")
    if dig.start_date < settings.TODAY:
        raise Problem(422, "past", "Choose a day from today on.", "start_date")
    if dig.end_date < dig.start_date:
        raise Problem(422, "order", "Choose a day after the first day.", "end_date")
    if dig.earliest_start > dig.start_date:
        raise Problem(422, "order", "This must not be after the first day.", "earliest_start")
    if dig.latest_end < dig.end_date:
        raise Problem(422, "order", "This must not be before the last day.", "latest_end")
    if dig.lanes_closed > dig.total_lanes:
        raise Problem(422, "lanes", "The road has fewer lanes than this.", "lanes_closed")
    new = new_id("d")
    v = dig.model_dump()
    db.execute("""insert into digs (id, org_id, city, title, road, line, purpose, depth_m, width_m, lanes_closed, total_lanes, start_date, end_date, earliest_start, latest_end, status)
      values (%(id)s,%(org)s,%(city)s,%(title)s,%(road)s,%(line)s,%(purpose)s,%(depth_m)s,%(width_m)s,%(lanes_closed)s,%(total_lanes)s,%(start_date)s,%(end_date)s,%(earliest_start)s,%(latest_end)s,%(status)s)""",
               {**v, "id": new, "org": me["org_id"], "line": Jsonb(v["line"])})
    what = "Draft saved" if dig.status == "draft" else "Sent for review"
    step(db, new, what, WHO["agency"])
    log(db, me, "Saved a draft" if dig.status == "draft" else "Sent it for review", dig.title, "", "Draft" if dig.status == "draft" else "In review", new)
    return {"id": new}


def check_line(world: dict, me: dict, dig: CheckIn) -> list[dict]:
    """The private clash check: the other agency's name, purpose and exact dates never leave the server."""
    need(me, "agency")
    _dates(dig.start_date, dig.end_date)
    draft = {"id": "new", "status": "draft", "line": dig.line, "start_date": dig.start_date, "end_date": dig.end_date}
    found = []
    for d in world["digs"]:
        if d["city"] == dig.city and (clash := core.find_clash(draft, d, world["rules"], "new")):
            past = clash["kind"] == "repaired_recently"
            found.append({"kind": clash["kind"], "severity": clash["severity"], "shared_length_m": clash["shared_length_m"], "yours": d["org_id"] == me["org_id"],
                          "month": d["start_date"][:7] + "-01", **({"start_date": d["start_date"], "end_date": d["end_date"]} if past or d["org_id"] == me["org_id"] else {})})
    return found


class MoveIn(BaseModel):
    to: Literal["in_review", "approved", "digging", "restored", "closed", "rejected", "cancelled"]
    reason: str = Field(default="", max_length=400)


def _open_merge(world: dict, dig_id: str) -> dict | None:
    return next((m for m in world["merges"] if dig_id in m["dig_ids"] and m["status"] in ("proposed", "accepted")), None)


def _end_merge(db, merge_id: str) -> None:
    db.execute("update merges set status = 'declined' where id = %s", (merge_id,))
    db.execute("update digs set merge_id = null where merge_id = %s", (merge_id,))


def move(db, world: dict, me: dict, dig_id: str, body: MoveIn) -> dict:
    need(me, "agency", "city")
    by_city = body.to in ("approved", "rejected", "closed")
    if by_city != (me["role"] == "city"):
        raise not_allowed("The city office decides this step." if by_city else "Only the agency that digs can do this step.")
    dig = decides(world, me, dig_id) if by_city else own(world, me, dig_id)
    if not core.can_move(dig["status"], body.to):
        raise Problem(409, "changed", "Somebody has already moved this dig on. You see the newest state now.")
    reason = " ".join(body.reason.split())
    if body.to == "rejected" and len(reason) < 5:
        raise Problem(422, "reason", "Say in a few words why it is rejected.", "reason")
    merge = _open_merge(world, dig_id)
    if body.to == "approved" and merge and merge["status"] == "accepted":
        raise Problem(409, "shared", "Both agencies agreed on one shared dig. Approve the shared dig instead.")
    if merge and body.to in ("approved", "rejected", "cancelled"):
        _end_merge(db, merge["id"])
    db.execute("update digs set status = %s, reason = coalesce(nullif(%s, ''), reason) where id = %s", (body.to, reason, dig_id))
    step(db, dig_id, DONE[body.to], WHO[me["role"]])
    log(db, me, DONE[body.to], dig["title"], DONE.get(dig["status"], "Draft"), DONE[body.to], dig_id)
    if by_city:
        db.execute("update ai_answers set human_decision = %s where dig_id = %s and feature = 'risk' and human_decision is null", (DONE[body.to] + (f": {reason}" if reason else ""), dig_id))
    return {}


class DelayIn(BaseModel):
    new_end: str = ISO
    reason: str = Field(min_length=5, max_length=400)


def delay(db, world: dict, me: dict, dig_id: str, body: DelayIn) -> dict:
    need(me, "agency")
    dig = own(world, me, dig_id)
    _dates(body.new_end)
    if dig["status"] not in ("approved", "digging"):
        raise Problem(409, "changed", "Only an approved or open dig can be late.")
    if not dig["end_date"] < body.new_end <= core.add_days(dig["end_date"], 365):
        raise Problem(422, "order", "Choose a day after the old end date, within one year.", "new_end")
    chain = [d for d in world["digs"] if d["id"] != dig_id and d["city"] == dig["city"]
             and ((dig["merge_id"] and d["merge_id"] == dig["merge_id"]) or core.find_clash(dig, d, world["rules"]))]
    moves = core.delay_ripple(dig, body.new_end, chain, world["rules"])
    seen = seen_by_agency(world, me["org_id"])
    others = []
    for m in moves:
        d = find(world, m["dig_id"])
        first = d["id"] == dig_id
        db.execute("update digs set start_date = %s, end_date = %s, status = case when %s then 'in_review' else status end where id = %s", (m["new_start"], m["new_end"], m["back_to_review"], d["id"]))
        step(db, d["id"], f"Delayed: {body.reason}" if first else "Moved because an earlier dig is late", WHO["agency"])
        log(db, me, "Reported a delay" if first else "Moved by a delay before it", d["title"], d["end_date"], m["new_end"], d["id"])
        if not first:
            others.append({"title": d["title"] if d["id"] in seen else "another agency's dig", "back_to_review": m["back_to_review"]})
    db.execute("insert into delays (dig_id, old_end, new_end, reason) values (%s,%s,%s,%s)", (dig_id, dig["end_date"], body.new_end, body.reason))
    return {"others": others, "back_to_review": moves[0]["back_to_review"]}


# ---- the community
class NoteIn(BaseModel):
    type: NoteType
    note: str = Field(min_length=10, max_length=400)
    avoid_from: str | None = Field(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$")
    avoid_to: str | None = Field(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$")


def _reviews(world: dict, me: dict, dig_id: str, *statuses: str) -> dict:
    need(me, "ngo")
    dig = find(world, dig_id)
    if dig["city"] not in me["cities"] or dig["status"] == "draft":
        raise not_allowed("Your group does not work on this dig.")
    if dig["status"] not in statuses:
        raise Problem(409, "changed", "This dig is not open for the community any more.")
    return dig


def add_note(db, world: dict, me: dict, dig_id: str, body: NoteIn) -> dict:
    dig = _reviews(world, me, dig_id, "in_review", "approved", "digging", "restored")
    if bool(body.avoid_from) != bool(body.avoid_to) or (body.avoid_from and body.avoid_from > body.avoid_to):
        raise Problem(422, "order", "Fill both dates, the last one after the first.", "avoid_to")
    if body.avoid_from:
        _dates(body.avoid_from, body.avoid_to)
    text = " ".join("".join(c for c in body.note if c.isprintable() or c.isspace()).split())
    db.execute("insert into notes (id, dig_id, org_id, type, note, avoid_from, avoid_to) values (%s,%s,%s,%s,%s,%s,%s)", (new_id("n"), dig_id, me["org_id"], body.type, text, body.avoid_from, body.avoid_to))
    log(db, me, "Added a note", dig["title"], "", text[:80], dig_id)
    return {}


class AnswerIn(BaseModel):
    answer: Literal["fine", "problem"]


def check(db, world: dict, me: dict, dig_id: str, body: AnswerIn) -> dict:
    dig = _reviews(world, me, dig_id, "in_review", "restored")
    what = ("Said the repair is good" if body.answer == "fine" else "Said the repair is bad") if dig["status"] == "restored" else "Had no concerns"
    db.execute("insert into checks values (%s,%s,%s) on conflict (dig_id, status) do update set answer = excluded.answer", (dig_id, dig["status"], body.answer))
    step(db, dig_id, what, WHO["ngo"])
    log(db, me, what, dig["title"], "", "Checked", dig_id)
    return {}


# ---- shared digs
class PairIn(BaseModel):
    a: str
    b: str


class ChooseIn(BaseModel):
    option: Literal["A", "B", "C"]


class RespondIn(BaseModel):
    answer: Literal["accepted", "declined"]


def suggest_merge(db, world: dict, me: dict, body: PairIn) -> dict:
    need(me, "agency", "city")
    a, b = find(world, real_id(world, body.a)), find(world, real_id(world, body.b))
    if me["role"] == "agency" and me["org_id"] not in (a["org_id"], b["org_id"]):
        raise not_allowed("One of the two digs must be yours.")
    if me["role"] == "city":
        decides(world, me, a["id"])
    ids = {a["id"], b["id"]}
    if known := next((m for m in world["merges"] if ids == set(m["dig_ids"]) and m["status"] != "declined"), None):
        return {"id": known["id"]}
    pair = next((p for p in world["pairs"] if ids == {p["a"]["id"], p["b"]["id"]}), None)
    if not pair or pair["kind"] != "plans" or pair["severity"] != "high" or {a["status"], b["status"]} != {"in_review"}:
        raise Problem(409, "no_clash", "Only two plans that still wait for approval on the same stretch can share one dig.")
    if _open_merge(world, a["id"]) or _open_merge(world, b["id"]):
        raise Problem(409, "busy", "One of these digs already has another shared plan. Answer that one first.")
    digs = sorted((a, b), key=lambda d: (d["start_date"], d["id"]))
    plan, new = core.plan_merge(digs, world["notes"], world["rules"], settings.TODAY), new_id("m")
    db.execute("insert into merges (id, options, blocked_by, chosen, shared_length_m, status) values (%s,%s,%s,%s,%s,'proposed')", (new, Jsonb(plan["options"]), Jsonb(plan["blocked_by"]), plan["chosen"], plan["shared_length_m"]))
    for i, d in enumerate(digs):
        db.execute("insert into merge_members (merge_id, dig_id, position) values (%s,%s,%s)", (new, d["id"], i))
        log(db, me, "Suggested a shared dig", d["title"], "", "Waiting for both", d["id"])
    return {"id": new}


def _my_merge(world: dict, me: dict, merge_id: str) -> tuple[dict, dict]:
    need(me, "agency")
    merge = next((m for m in world["merges"] if m["id"] == merge_id), None)
    mine = next((d for d in world["digs"] if merge and d["id"] in merge["dig_ids"] and d["org_id"] == me["org_id"]), None)
    if not mine:
        raise Problem(404, "no_merge", "This shared dig is not yours.")
    if merge["status"] != "proposed":
        raise Problem(409, "changed", "This shared dig has already been answered.")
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
        raise Problem(409, "no_week", "No week works for both digs, so there is nothing to accept.")
    db.execute("update merge_members set response = %s where merge_id = %s and dig_id = %s", (body.answer, merge_id, mine["id"]))
    answers = {**merge["responses"], mine["id"]: body.answer}
    if body.answer == "declined":
        _end_merge(db, merge_id)
    elif set(answers.values()) == {"accepted"}:
        db.execute("update merges set status = 'accepted' where id = %s", (merge_id,))
        db.execute("update digs set merge_id = %s where id = any(%s)", (merge_id, merge["dig_ids"]))
    yes = body.answer == "accepted"
    log(db, me, "Said yes to a shared dig" if yes else "Said no to a shared dig", mine["title"], "Waiting", "Yes" if yes else "No", mine["id"])
    return {}


def approve_merge(db, world: dict, me: dict, merge_id: str) -> dict:
    need(me, "city")
    merge = next((m for m in world["merges"] if m["id"] == merge_id), None)
    if not merge:
        raise Problem(404, "no_merge", "This shared dig does not exist any more.")
    digs = [decides(world, me, i) for i in merge["dig_ids"]]
    option = next((o for o in merge["options"] if o["id"] == merge["chosen"]), None)
    if merge["status"] != "accepted" or not option or any(d["status"] != "in_review" for d in digs):
        raise Problem(409, "changed", "Both agencies have to say yes first.")
    db.execute("update merges set status = 'approved' where id = %s", (merge_id,))
    for slot in option["slots"]:
        dig = find(world, slot["dig_id"])
        db.execute("update digs set status = 'approved', start_date = %s, end_date = %s where id = %s", (slot["new_start"], slot["new_end"], dig["id"]))
        step(db, dig["id"], "Approved as a shared dig", WHO["city"])
        log(db, me, "Approved the shared dig", dig["title"], "In review", "Approved", dig["id"])
        db.execute("update ai_answers set human_decision = 'Approved as a shared dig' where dig_id = %s and feature = 'risk' and human_decision is null", (dig["id"],))
    return {}


# ---- what a city office manages
class RulesIn(BaseModel):
    clash_distance_m: int = Field(ge=1, le=500)
    min_gap_days: int = Field(ge=1, le=3650)
    min_shared_length_m: int = Field(ge=1, le=5000)
    handover_days: int = Field(ge=0, le=60)
    repair_rate_bdt_per_m2: int = Field(ge=0, le=1_000_000)
    ngo_review_hours: int = Field(ge=1, le=2000)


def set_rules(db, world: dict, me: dict, body: RulesIn) -> dict:
    need(me, "city")
    for key, value in body.model_dump().items():
        if world["rules"][key] != value:
            log(db, me, "Changed a rule", key.replace("_", " ").capitalize(), str(world["rules"][key]), str(value))
    db.execute("update settings set value = %s where key = 'rules'", (Jsonb({**world["rules"], **body.model_dump()}),))
    return {}


class OnIn(BaseModel):
    on: bool


def set_ai(db, world: dict, me: dict, body: OnIn) -> dict:
    need(me, "city")
    db.execute("update settings set value = %s where key = 'ai_on'", (Jsonb(body.on),))
    log(db, me, "Switched the AI", "AI suggestions", "On" if world["ai_on"] else "Off", "On" if body.on else "Off")
    return {}


def _manages(world: dict, me: dict, org_id: str) -> dict:
    need(me, "city")
    org = next((o for o in world["orgs"] if o["id"] == org_id), None)
    if not org or not set(org["cities"]) & set(me["cities"]):
        raise not_allowed("This organisation does not work in your city.")
    return org


def set_org(db, world: dict, me: dict, org_id: str, body: OnIn) -> dict:
    org = _manages(world, me, org_id)
    if org_id == me["org_id"]:
        raise Problem(409, "yourself", "You cannot switch off your own office.")
    db.execute("update organisations set active = %s where id = %s", (body.on, org_id))
    log(db, me, "Allowed signing in" if body.on else "Stopped signing in", org["name"], "On" if org["active"] else "Off", "On" if body.on else "Off")
    return {}


def set_person(db, world: dict, me: dict, person_id: str, body: OnIn) -> dict:
    need(me, "city")
    person = next((p for p in world["people"] if p["id"] == person_id), None)
    if not person:
        raise Problem(404, "no_person", "This person does not exist any more.")
    _manages(world, me, person["org_id"])
    if person_id == me["id"]:
        raise Problem(409, "yourself", "You cannot switch off your own account.")
    db.execute("update people set active = %s where id = %s", (body.on, person_id))
    log(db, me, "Allowed signing in" if body.on else "Stopped signing in", person["name"], "On" if person["active"] else "Off", "On" if body.on else "Off")
    return {}


class PersonIn(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    email: str = Field(pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$", max_length=120)
    org_id: str


def add_person(db, world: dict, me: dict, body: PersonIn) -> dict:
    org, email = _manages(world, me, body.org_id), body.email.lower()
    if any(p["email"] == email for p in world["people"]):
        raise Problem(409, "known", "This email already has an account.", "email")
    password = settings.DEMO_PASSWORD if settings.LOCAL else secrets.token_urlsafe(9)
    auth.make_login(db, email, password)
    db.execute("insert into people (id, name, email, org_id, role) values (%s,%s,%s,%s,%s)", (new_id("p"), " ".join(body.name.split()), email, org["id"], org["type"]))
    log(db, me, "Added a user", body.name, "", org["name"])
    return {"password": password}
