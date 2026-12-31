"""The planning rules in plain code. No AI, no database. Dates are YYYY-MM-DD and both ends count."""
from datetime import date, timedelta
from functools import lru_cache
from math import ceil, cos, hypot, inf, radians

PUBLIC = ("approved", "working", "restored", "closed")
FINISHED = ("restored", "closed")
NEVER = ("draft", "rejected", "cancelled")
STEPS = {
    "draft": ("in_review", "cancelled"),
    "in_review": ("approved", "rejected", "cancelled"),
    "approved": ("working", "in_review", "cancelled"),
    "working": ("restored",),
    "restored": ("closed", "working"),
}


def can_move(a: str, b: str) -> bool:
    return b in STEPS.get(a, ())


def is_late(roadwork: dict, today: str) -> bool:
    return roadwork["end_date"] < today and roadwork["status"] in ("approved", "working")


# ---- dates
def add_days(iso: str, days: int) -> str:
    return (date.fromisoformat(iso) + timedelta(days=days)).isoformat()


def days_between(a: str, b: str) -> int:
    return (date.fromisoformat(b) - date.fromisoformat(a)).days


def duration(start: str, end: str) -> int:
    return days_between(start, end) + 1


def overlaps(a1: str, a2: str, b1: str, b2: str) -> bool:
    return a1 <= b2 and b1 <= a2


# ---- distances on a flat plane around the lines. Over a few kilometres the error is far below 1 m.
LAT_M = 110_574


def _project(line, lat0):
    k = 111_320 * cos(radians(lat0))
    return [(x * k, y * LAT_M) for x, y in line]


def _segments(line):
    return list(zip(line, line[1:]))


def _point_segment(p, a, b):
    dx, dy = b[0] - a[0], b[1] - a[1]
    size = dx * dx + dy * dy
    t = 0 if size == 0 else max(0, min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / size))
    return hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy)


def _point_line(p, segments):
    return min((_point_segment(p, a, b) for a, b in segments), default=inf)


def _cross(o, a, b):
    return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])


def _meet(a, b, c, d):
    return _cross(a, b, c) * _cross(a, b, d) < 0 and _cross(c, d, a) * _cross(c, d, b) < 0


def length_m(line) -> float:
    return sum(hypot(b[0] - a[0], b[1] - a[1]) for a, b in _segments(_project(line, line[0][1])))


@lru_cache(maxsize=20_000)
def meeting(a: tuple, b: tuple, within: float) -> tuple[float, int]:
    """How far apart two lines are, and how many metres of the shorter one run beside the other."""
    lat0 = a[0][1]
    pa, pb = _project(a, lat0), _project(b, lat0)
    # Far apart: no need to measure exactly.
    for axis in (0, 1):
        if min(p[axis] for p in pa) - max(p[axis] for p in pb) > within or min(p[axis] for p in pb) - max(p[axis] for p in pa) > within:
            return inf, 0
    sa, sb = _segments(pa), _segments(pb)
    if any(_meet(p, q, r, s) for p, q in sa for r, s in sb):
        distance = 0.0
    else:
        distance = min(min(_point_line(p, sb) for p in pa), min(_point_line(p, sa) for p in pb))
    if distance > within:
        return distance, 0
    short, other = (sa, sb) if length_m(a) <= length_m(b) else (sb, sa)
    shared = 0.0
    for p, q in short:
        size = hypot(q[0] - p[0], q[1] - p[1])
        steps = max(1, ceil(size / 2))
        for i in range(steps):
            t = (i + 0.5) / steps
            if _point_line((p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t), other) <= within:
                shared += size / steps
    return distance, round(shared)


def _key(line):
    return tuple(tuple(p) for p in line)


# ---- clashes
def gap_days(a: dict, b: dict) -> int:
    first, second = (a, b) if a["start_date"] <= b["start_date"] else (b, a)
    return max(0, days_between(first["end_date"], second["start_date"]))


def find_clash(a: dict, b: dict, rules: dict, draft: str | None = None) -> dict | None:
    """`draft` lets a draft be checked before it is sent."""
    if a["id"] == b["id"] or any(d["status"] in NEVER and d["id"] != draft for d in (a, b)):
        return None
    if a["status"] in FINISHED and b["status"] in FINISHED:
        return None
    if a.get("merge_id") and a["merge_id"] == b.get("merge_id"):
        return None
    gap = gap_days(a, b)
    if gap >= rules["min_gap_days"]:
        return None
    distance, shared = meeting(_key(a["line"]), _key(b["line"]), rules["clash_distance_m"])
    if distance > rules["clash_distance_m"]:
        return None
    return {
        "kind": "repaired_recently" if a["status"] in FINISHED or b["status"] in FINISHED else "plans",
        "shared_length_m": shared, "gap_days": gap,
        "severity": "high" if shared >= rules["min_shared_length_m"] else "low",
    }


def clashes(roadworks: list[dict], rules: dict) -> list[dict]:
    pairs = []
    for i, a in enumerate(roadworks):
        for b in roadworks[i + 1:]:
            if a["city"] == b["city"] and (clash := find_clash(a, b, rules)):
                pairs.append({**clash, "key": f"{a['id']}-{b['id']}", "a": a, "b": b})
    return pairs


def label(roadwork: dict, pairs: list[dict], rules: dict) -> tuple[str, str]:
    mine = [p for p in pairs if roadwork["id"] in (p["a"]["id"], p["b"]["id"])]
    if any(p["kind"] == "repaired_recently" for p in mine):
        return "fix", "This road was repaired less than the allowed gap ago."
    if roadwork["end_date"] > roadwork["latest_end"]:
        return "fix", "The end date is later than the agency's own limit."
    if period := no_work_hit(roadwork["start_date"], roadwork["end_date"], rules["no_work_periods"]):
        return "fix", f"The dates fall into “{period['name']}”, when roadworks are not allowed."
    if any(p["severity"] == "high" for p in mine):
        return "merge", "Another agency plans to open the same stretch."
    return "ready", "Another roadwork only crosses this one." if mine else "Nothing clashes and nothing is missing."


# ---- shared roadworks
def no_work_hit(start: str, end: str, periods: list[dict]) -> dict | None:
    return next((p for p in periods if overlaps(start, end, p["from"], p["to"])), None)


def merge_options(roadworks: list[dict], shared_m: float, rules: dict, avoid: list[dict], not_before: str) -> dict:
    """Tries every start week. Each crew starts `handover_days` after the one before it, and nobody
    finishes before the crew that has to leave the trench first. Deepest line first, the surface last."""
    ordered = sorted(roadworks, key=lambda d: (d["purpose"] == "road_repair", -d["depth_m"]))
    handover = rules["handover_days"]
    separate = sum(duration(d["start_date"], d["end_date"]) for d in roadworks)
    money = max(0, round(shared_m * min(d["width_m"] for d in roadworks) * (len(roadworks) - 1) * rules["repair_rate_bdt_per_m2"]))
    start, last = max(min(d["earliest_start"] for d in roadworks), not_before), max(d["latest_end"] for d in roadworks)
    blocked: dict[str, None] = {}
    found = []
    while start <= last:
        slots, before = [], ""
        for i, roadwork in enumerate(ordered):
            begin = add_days(start, i * handover)
            end = add_days(begin, duration(roadwork["start_date"], roadwork["end_date"]) - 1)
            if before:
                end = max(end, add_days(before, handover))
            before = end
            slots.append({"roadwork_id": roadwork["id"], "work_order": i + 1, "new_start": begin, "new_end": end, "days_moved": abs(days_between(roadwork["start_date"], begin))})
        finish = max(s["new_end"] for s in slots)
        early = next((d for d, s in zip(ordered, slots) if s["new_start"] < d["earliest_start"]), None)
        late = next((d for d, s in zip(ordered, slots) if s["new_end"] > d["latest_end"]), None)
        closed = no_work_hit(start, finish, rules["no_work_periods"])
        if early:
            blocked[f"earliest_start:{early['earliest_start']}"] = None
        if late:
            blocked[f"latest_end:{late['latest_end']}"] = None
        if closed:
            blocked[f"no_work:{closed['name']}"] = None
        if not (early or late or closed):
            moved = sum(s["days_moved"] for s in slots)
            conflicts = sum(overlaps(start, finish, a["from"], a["to"]) for a in avoid)
            # The true length of the plan, because a short crew may wait for the one before it.
            saved = max(0, separate - duration(start, finish))
            found.append({"start_date": start, "end_date": finish, "slots": slots, "days_saved": saved, "money_saved": money, "days_moved": moved,
                          "note_conflicts": conflicts, "score": saved * 2 + money / 100_000 - moved * 0.5 - conflicts * 20})
        start = add_days(start, 7)
    best = sorted(found, key=lambda o: (-o["score"], o["start_date"]))[:3]
    options = [{"id": "ABC"[i], **o} for i, o in enumerate(best)]
    return {"options": options, "blocked_by": [] if options else list(blocked)}


def plan_merge(roadworks: list[dict], notes: list[dict], rules: dict, today: str) -> dict:
    _, shared = meeting(_key(roadworks[0]["line"]), _key(roadworks[1]["line"]), rules["clash_distance_m"])
    ids = {d["id"] for d in roadworks}
    avoid = [{"from": n["avoid_from"], "to": n["avoid_to"]} for n in notes if n["roadwork_id"] in ids and n.get("avoid_from") and n.get("avoid_to")]
    result = merge_options(roadworks, shared, rules, avoid, today)
    return {**result, "chosen": result["options"][0]["id"] if result["options"] else "", "shared_length_m": shared}


# ---- delays
def delay_ripple(late: dict, new_end: str, chain: list[dict], rules: dict) -> list[dict]:
    """`chain` holds the roadworks on the same stretch or in the same shared roadwork."""
    def judge(roadwork, start, end):
        why = "latest_end" if end > roadwork["latest_end"] else "no_work" if no_work_hit(start, end, rules["no_work_periods"]) else None
        # Work that has already begun cannot go back to being a plan.
        return {"roadwork_id": roadwork["id"], "new_start": start, "new_end": end, "why": why, "back_to_review": bool(why) and roadwork["status"] == "approved"}

    moves, previous = [judge(late, late["start_date"], new_end)], new_end
    later = [d for d in chain if d["id"] != late["id"] and d["start_date"] >= late["start_date"] and d["status"] in ("approved", "in_review")]
    for roadwork in sorted(later, key=lambda d: (d["start_date"], d["id"])):
        if roadwork["start_date"] > previous:
            previous = roadwork["end_date"]
            continue
        start = add_days(previous, 1)
        end = add_days(start, duration(roadwork["start_date"], roadwork["end_date"]) - 1)
        moves.append(judge(roadwork, start, end))
        previous = end
    return moves
