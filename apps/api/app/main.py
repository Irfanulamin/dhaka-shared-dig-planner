"""The routes. They read the request, check who asks, and leave the work to the other files."""
import hashlib
import json
import queue
import secrets
import threading
import time
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, FastAPI, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse, StreamingResponse
from pydantic import BaseModel, Field

from . import actions as act
from . import ai, auth, seed, settings
from .db import tx
from .errors import Problem
from .places import CITIES
from .world import load, real_id, view

app = FastAPI(title="Oligoli, the shared roadwork planner of Bangladesh", version="1.0", docs_url="/api/v1/docs", openapi_url="/api/v1/openapi.json", redoc_url=None)
api = APIRouter(prefix="/api/v1")


def problem(status: int, code: str, message: str, field: str | None = None) -> JSONResponse:
    return JSONResponse({"error": {"code": code, "message": message, "field": field}}, status_code=status)


@app.exception_handler(Problem)
def on_problem(_: Request, p: Problem):
    return problem(p.status, p.code, p.message, p.field)


@app.exception_handler(RequestValidationError)
def on_wrong(_: Request, e: RequestValidationError):
    where = [str(x) for x in e.errors()[0]["loc"] if x != "body"]
    return problem(422, "wrong_input", f"Check the field “{(where[0] if where else 'form').replace('_', ' ')}”.", where[0] if where else None)


@app.exception_handler(Exception)
def on_crash(_: Request, e: Exception):
    print(f"error: {type(e).__name__}: {e}")
    return problem(503, "server", "The server could not do this. Nothing was changed. Try again in a moment.")


@app.middleware("http")
async def guard(request: Request, call_next):
    # Another website cannot add this header without asking first, so it cannot act for a signed-in person.
    if request.method != "GET" and request.headers.get("x-oligoli") != "1":
        return problem(403, "origin", "This request did not come from the planner.")
    response = await call_next(request)
    response.headers["Cache-Control"] = "no-store"
    return response


def me(request: Request, response: Response) -> dict | None:
    return auth.viewer(request, response)


Me = Depends(me)


@api.get("/state")
def state(who=Me):
    with tx() as db:
        return view(load(db), who)


def change(who: dict | None, work) -> dict:
    """Runs one change in one transaction and answers with the newest state for this person."""
    if not who:
        raise Problem(401, "sign_in", "You are signed out. Sign in again, then repeat the last step.")
    with tx(write=True) as db:
        world = load(db)
        # Somebody may have switched this person off a moment ago.
        if not any(p["id"] == who["id"] and p["active"] for p in world["people"]):
            raise Problem(401, "sign_in", "Your account was switched off.")
        result = work(db, world)
        return {"result": result, "state": view(load(db), who)}


class LoginIn(BaseModel):
    email: str = Field(max_length=120)
    password: str = Field(max_length=200)


@api.post("/login")
def login(body: LoginIn, request: Request, response: Response):
    email = body.email.strip().lower()
    auth.limit(f"login:{auth.visitor(request)}", 60, 600)
    person = auth.sign_in(email, body.password, response)
    with tx() as db:
        return {"state": view(load(db), person)}


@api.post("/logout")
def logout(response: Response):
    auth.clear(response)
    with tx() as db:
        return {"state": view(load(db), None)}


@api.post("/reset")
def reset(who=Me):
    act.need(who, "admin")
    with tx(write=True) as db:
        seed.fill(db)
        return {"result": {}, "state": view(load(db), who)}


# ---- roadworks
@api.post("/roadworks", status_code=201)
def add_roadwork(body: act.RoadworkIn, who=Me):
    return change(who, lambda db, w: act.add_roadwork(db, w, who, body))


@api.post("/roadworks/check")
def check_roadwork(body: act.CheckIn, who=Me):
    with tx() as db:
        return {"clashes": act.check_line(load(db), who, body)}


@api.post("/roadworks/{roadwork_id}/move")
def move(roadwork_id: str, body: act.MoveIn, who=Me):
    return change(who, lambda db, w: act.move(db, w, who, roadwork_id, body))


@api.post("/roadworks/{roadwork_id}/delay")
def delay(roadwork_id: str, body: act.DelayIn, who=Me):
    return change(who, lambda db, w: act.delay(db, w, who, roadwork_id, body))


@api.post("/roadworks/{roadwork_id}/notes", status_code=201)
def note(roadwork_id: str, body: act.NoteIn, who=Me):
    return change(who, lambda db, w: act.add_note(db, w, who, roadwork_id, body))


# ---- shared roadworks
@api.post("/merges", status_code=201)
def suggest(body: act.PairIn, who=Me):
    return change(who, lambda db, w: act.suggest_merge(db, w, who, body))


@api.post("/merges/{merge_id}/choose")
def choose(merge_id: str, body: act.ChooseIn, who=Me):
    return change(who, lambda db, w: act.choose(db, w, who, merge_id, body))


@api.post("/merges/{merge_id}/respond")
def respond(merge_id: str, body: act.RespondIn, who=Me):
    return change(who, lambda db, w: act.respond(db, w, who, merge_id, body))


@api.post("/merges/{merge_id}/approve")
def approve(merge_id: str, who=Me):
    return change(who, lambda db, w: act.approve_merge(db, w, who, merge_id))


# ---- the super admin
@api.put("/rules")
def rules(body: act.RulesIn, who=Me):
    return change(who, lambda db, w: act.set_rules(db, w, who, body))


@api.put("/ai")
def ai_switch(body: act.OnIn, who=Me):
    return change(who, lambda db, w: act.set_ai(db, w, who, body))


@api.post("/orgs", status_code=201)
def add_org(body: act.OrgIn, who=Me):
    return change(who, lambda db, w: act.add_org(db, w, who, body))


@api.put("/orgs/{org_id}")
def org(org_id: str, body: act.OrgChange, who=Me):
    return change(who, lambda db, w: act.set_org(db, w, who, org_id, body))


@api.put("/people/{person_id}")
def person(person_id: str, body: act.OnIn, who=Me):
    return change(who, lambda db, w: act.set_person(db, w, who, person_id, body))


@api.post("/people", status_code=201)
def add_person(body: act.PersonIn, who=Me):
    return change(who, lambda db, w: act.add_person(db, w, who, body))


@api.post("/people/{person_id}/password")
def new_password(person_id: str, who=Me):
    return change(who, lambda db, w: act.new_password(db, w, who, person_id))


@api.post("/people/{person_id}/look")
def look(person_id: str, body: act.LookIn, who=Me):
    """The answer is the state of the other person. Every later change still asks who is signed in."""
    act.need(who, "admin")
    with tx(write=True) as db:
        world = load(db)
        return {"result": {}, "state": view(world, act.look_as(db, world, who, person_id, body))}


@api.post("/people/{person_id}/look/stop")
def stop_look(person_id: str, who=Me):
    return change(who, lambda db, w: act.stop_look(db, w, who, person_id))


@api.post("/requests", status_code=201)
def ask_to_join(body: act.JoinIn, request: Request):
    auth.limit(f"join:{auth.visitor(request)}", 5, 3600)
    with tx(write=True) as db:
        return {"result": act.ask_to_join(db, body)}


@api.post("/requests/{request_id}")
def answer_request(request_id: str, body: act.AnswerIn, who=Me):
    return change(who, lambda db, w: act.answer_request(db, w, who, request_id, body))


@api.get("/system")
def system(who=Me):
    act.need(who, "admin")
    started = time.time()
    with tx() as db:
        db.execute("select 1")
        ms = round((time.time() - started) * 1000)
        return {"database": {"where": "On this computer" if settings.LOCAL else "Supabase, Singapore", "ms": ms}, "ai": ai.usage(db),
                "library": db.execute("select count(*) pieces, count(embedding) vectors, count(distinct document_id) documents from pieces").fetchone(),
                "places": {"on": bool(settings.BARIKOI_KEY), "used": auth.used(db, "places:day"), "most": PLACES_A_DAY, "resets": auth.until(db, "places:day")}, "photos": bool(settings.CLOUD_SECRET)}


# ---- AI
class AskIn(BaseModel):
    question: str = Field(min_length=2, max_length=300)
    # Only the earlier questions. Answers are never taken from the browser, because anybody could write them.
    before: list[Annotated[str, Field(max_length=300)]] = Field(default=[], max_length=3)
    # How often this person has asked the same thing already, also in an earlier chat.
    again: int = Field(default=0, ge=0, le=9)


@api.post("/ask")
def ask(body: AskIn, request: Request):
    """Sends one line for each step while it works, then one line with the answer."""
    auth.limit(f"ask:{auth.visitor(request)}", 30, 600)
    lines: queue.Queue = queue.Queue()

    def work():
        try:
            with tx() as db:
                answer = ai.ask(db, load(db), body.question, body.before, lambda step: lines.put({"step": step}), body.again)
            lines.put({"answer": answer})
        except Exception as e:  # noqa: BLE001 - the page has to hear about every failure
            print(f"ask failed: {type(e).__name__}: {e}")
            lines.put({"error": {"code": "server", "message": "The answer did not work out. Your question is still here, so try again."}})
        finally:
            lines.put(None)

    def send():
        while (line := lines.get()) is not None:
            yield json.dumps(line, default=str) + "\n"

    threading.Thread(target=work, daemon=True).start()
    return StreamingResponse(send(), media_type="application/x-ndjson", headers={"X-Accel-Buffering": "no"})


@api.post("/roadworks/{roadwork_id}/risk")
def risk(roadwork_id: str, who=Me):
    act.need(who, "city")
    with tx() as db:
        world = load(db)
        return ai.risk(db, world, act.decides(world, who, roadwork_id))


@api.post("/merges/{merge_id}/advice")
def advice(merge_id: str, who=Me):
    act.need(who, "agency")
    with tx() as db:
        world = load(db)
        merge = next((m for m in world["merges"] if m["id"] == merge_id and m["options"]), None)
        if not merge or not any(d["id"] in merge["roadwork_ids"] and d["org_id"] == who["org_id"] for d in world["roadworks"]):
            raise Problem(404, "no_merge", "This shared roadwork is not yours.")
        return ai.week(db, world, who, merge)


@api.get("/ai/answers")
def ai_answers(who=Me):
    act.need(who, "admin")
    with tx() as db:
        return {"answers": ai.answers(db)}


# ---- places, from Barikoi
PLACES_A_DAY = 900  # Keeps a free plan of 30,000 calls a month alive.
_places: dict[str, tuple[float, list]] = {}


@api.get("/places")
def places(q: str, request: Request, city: str | None = None):
    q = " ".join(q.split())[:80]
    if not settings.BARIKOI_KEY:
        raise Problem(503, "places_off", "Searching for a house or shop is not connected.")
    if len(q) < 3:
        return {"places": []}
    key = f"{city}:{q.lower()}"
    if (hit := _places.get(key)) and hit[0] > time.time():
        return {"places": hit[1]}
    auth.limit(f"places:{auth.visitor(request)}", 60, 600)
    auth.limit("places:day", PLACES_A_DAY, 86_400)
    params = {"api_key": settings.BARIKOI_KEY, "q": q}
    if city in CITIES:
        params |= {"longitude": CITIES[city]["center"][0], "latitude": CITIES[city]["center"][1]}
    try:
        answer = auth.http.get("https://barikoi.xyz/v2/api/search/autocomplete/place", params=params, timeout=6)
        found = answer.json().get("places") or []
    except Exception:  # noqa: BLE001 - the address of the call holds the key, so it is never printed
        raise Problem(503, "places_down", "The place search does not answer right now. You can still move the map by hand.") from None
    if answer.status_code != 200 and answer.status_code != 404:
        raise Problem(503, "places_limit", "The place search has reached its limit for now. You can still move the map by hand.")
    result = [{"name": p.get("address") or "", "area": ", ".join(x for x in (p.get("area"), p.get("city")) if x), "lng": float(p["longitude"]), "lat": float(p["latitude"])} for p in found if p.get("longitude") and p.get("latitude")][:8]
    if len(_places) > 500:
        _places.clear()
    _places[key] = (time.time() + 3600, result)
    return {"places": result}


# ---- photos, straight from the browser to Cloudinary
class PhotoIn(BaseModel):
    stage: Literal["before", "after"]
    public_id: str = Field(max_length=200)
    version: int
    signature: str = Field(max_length=80)


def _sign(params: dict) -> str:
    return hashlib.sha1(("&".join(f"{k}={params[k]}" for k in sorted(params)) + settings.CLOUD_SECRET).encode()).hexdigest()


def _may_photo(world: dict, who: dict | None, roadwork_id: str) -> dict:
    act.need(who, "agency")
    if not settings.CLOUD_SECRET:
        raise Problem(503, "photos_off", "Photos are not connected.")
    roadwork = act.own(world, who, roadwork_id)
    if sum(p["roadwork_id"] == roadwork_id for p in world["photos"]) >= 6:
        raise Problem(409, "full", "A roadwork can have six photos.")
    return roadwork


@api.post("/roadworks/{roadwork_id}/photos/sign")
def sign_photo(roadwork_id: str, who=Me):
    with tx() as db:
        _may_photo(load(db), who, roadwork_id)
    auth.limit(f"photo:{who['id']}", 30, 3600)
    params = {"allowed_formats": "jpg,png,webp", "folder": f"roadworks/{roadwork_id}", "public_id": secrets.token_hex(8), "timestamp": int(time.time()), "transformation": "c_limit,w_1600,h_1600,q_auto"}
    return {"url": f"https://api.cloudinary.com/v1_1/{settings.CLOUD_NAME}/image/upload", "fields": {**params, "api_key": settings.CLOUD_KEY, "signature": _sign(params)}}


@api.post("/roadworks/{roadwork_id}/photos", status_code=201)
def add_photo(roadwork_id: str, body: PhotoIn, who=Me):
    def work(db, world):
        roadwork = _may_photo(world, who, roadwork_id)
        # Only a photo that Cloudinary itself says it took, and only in this roadwork's folder.
        if not secrets.compare_digest(body.signature, _sign({"public_id": body.public_id, "version": body.version})) or not body.public_id.startswith(f"roadworks/{roadwork_id}/"):
            raise Problem(422, "photo", "This photo did not arrive. Try it again.")
        url = f"https://res.cloudinary.com/{settings.CLOUD_NAME}/image/upload/f_auto,q_auto,w_900/v{body.version}/{body.public_id}"
        db.execute("insert into photos (id, roadwork_id, stage, url, by_role) values (%s,%s,%s,%s,%s)", (act.new_id("ph"), roadwork_id, body.stage, url, who["role"]))
        act.log(db, who, "Added a photo", roadwork["title"], "", "Before the roadwork" if body.stage == "before" else "After the repair", roadwork_id)
        return {}
    return change(who, work)


@api.get("/health")
def health():
    with tx() as db:
        db.execute("select 1")
    return {"ok": True}


app.include_router(api)
