import json
import re

from app import auth, core, settings
from app.main import _sign, api

PUBLIC = core.PUBLIC
ROADWORK = {"title": "Test cable", "city": "dhaka", "road": "Test Road", "purpose": "power", "line": [[90.40, 23.78], [90.402, 23.782]], "start_date": "2027-02-01", "end_date": "2027-02-05", "earliest_start": "2027-01-20",
       "latest_end": "2027-03-01", "depth_m": 1, "width_m": 1, "lanes_closed": 1, "total_lanes": 4, "status": "in_review"}


def state(c):
    return c.get("/api/v1/state").json()


def waiting(c, city="dhaka"):
    s = state(c)
    return next(d for d in s["roadworks"] if d["status"] == "in_review" and d["city"] == city and not any(d["id"] in m["roadwork_ids"] for m in s["merges"]))


def chat(client, question, before=()):
    lines = [json.loads(line) for line in client.post("/api/v1/ask", json={"question": question, "before": list(before)}).text.splitlines()]
    assert "answer" in lines[-1] and all("step" in line for line in lines[:-1])
    return lines[-1]["answer"]



def test_public_sees_only_public_roadworks(user):
    s = state(user())
    assert s["roadworks"] and all(d["status"] in PUBLIC for d in s["roadworks"])
    assert not s["people"] and not s["audit"] and not s["pairs"] and not s["merges"]


def test_sign_in(user):
    assert user("wasa").first.status_code == 200
    assert user("wasa", "wrong").first.status_code == 401
    assert user("old").first.status_code == 403


def test_other_websites_are_refused(user):
    c = user("wasa")
    assert c.post("/api/v1/roadworks", json=ROADWORK, headers={"x-oligoli": ""}).status_code == 403


def test_agency_never_gets_a_hidden_plan(user):
    everything = {d["id"]: d for d in state(user("city"))["roadworks"]}
    for agency in ("wasa", "titas", "desco", "btcl", "summit"):
        c = user(agency)
        s = state(c)
        text = c.get("/api/v1/state").text
        seen = {d["id"] for d in s["roadworks"]}
        accepted = {i for m in s["merges"] if m["status"] in ("accepted", "approved") for i in m["roadwork_ids"]}
        for d in everything.values():
            if d["org_id"] != s["me"]["org_id"] and d["status"] not in PUBLIC and d["id"] not in accepted:
                assert d["id"] not in seen
                assert f'"{d["id"]}"' not in text


def test_only_the_right_city_decides(user):
    roadwork = waiting(user("city"))["id"]
    for who in ("wasa", "admin", "sylhet"):
        assert user(who).post(f"/api/v1/roadworks/{roadwork}/move", json={"to": "approved"}).status_code == 403
    c = user("city")
    assert c.post(f"/api/v1/roadworks/{roadwork}/move", json={"to": "rejected"}).status_code == 422
    assert c.post(f"/api/v1/roadworks/{roadwork}/move", json={"to": "approved"}).status_code == 200
    assert c.post(f"/api/v1/roadworks/{roadwork}/move", json={"to": "approved"}).status_code == 409
    assert next(d for d in state(c)["roadworks"] if d["id"] == roadwork)["status"] == "approved"


def test_new_roadwork(user):
    c = user("wasa")
    assert c.post("/api/v1/roadworks", json=ROADWORK).status_code == 201
    assert c.post("/api/v1/roadworks", json={**ROADWORK, "line": [[91, 22], [91.1, 22]]}).status_code == 422
    assert c.post("/api/v1/roadworks", json={**ROADWORK, "start_date": "2026-01-01", "earliest_start": "2026-01-01"}).status_code == 422
    assert c.post("/api/v1/roadworks", json={**ROADWORK, "city": "sylhet"}).status_code == 403
    assert user("city").post("/api/v1/roadworks", json=ROADWORK).status_code == 403


def test_agency_changes_only_its_own_roadworks(user):
    other = next(d for d in state(user("city"))["roadworks"] if d["org_id"] != "wasa" and d["status"] == "approved")["id"]
    assert user("wasa").post(f"/api/v1/roadworks/{other}/move", json={"to": "working"}).status_code == 403


def test_shared_roadwork_from_both_yes_to_approved(user):
    s = state(user("city"))
    merge = next(m for m in s["merges"] if m["status"] == "proposed")
    owner = {d["id"]: d["org_id"] for d in s["roadworks"]}
    city = user("city")
    assert city.post(f"/api/v1/merges/{merge['id']}/approve").status_code == 409
    # `user` starts the sample again, so everybody signs in first.
    crews = [user(owner[i]) for i in merge["roadwork_ids"]]
    for c in crews:
        assert c.post(f"/api/v1/merges/{merge['id']}/respond", json={"answer": "accepted"}).status_code in (200, 409)
    assert city.post(f"/api/v1/roadworks/{merge['roadwork_ids'][0]}/move", json={"to": "approved"}).status_code == 409
    assert city.post(f"/api/v1/merges/{merge['id']}/approve").status_code == 200
    now = {d["id"]: d["status"] for d in state(city)["roadworks"]}
    assert all(now[i] == "approved" for i in merge["roadwork_ids"])


def test_bad_repair_goes_back_to_the_crew(user):
    c = user("city")
    roadwork = next(d for d in state(c)["roadworks"] if d["status"] == "restored" and d["city"] == "dhaka")
    owner = user(roadwork["org_id"])
    c = user("city")
    path = f"/api/v1/roadworks/{roadwork['id']}/move"
    assert owner.post(path, json={"to": "working", "reason": "We open the road again"}).status_code == 403
    assert c.post(path, json={"to": "working"}).status_code == 422
    assert c.post(path, json={"to": "working", "reason": "The patch has sunk"}).status_code == 200
    assert next(d for d in state(c)["roadworks"] if d["id"] == roadwork["id"])["status"] == "working"


NOTE = {"type": "school", "note": "A school gate opens here at 8 AM."}
RULES = {"clash_distance_m": 25, "min_gap_days": 180, "min_shared_length_m": 50, "handover_days": 2, "repair_rate_bdt_per_m2": 5000}


def test_only_the_super_admin_manages(user):
    for who in ("wasa", "city", None):
        c = user(who)
        for method, path, body in (("put", "rules", RULES), ("put", "ai", {"on": False}), ("put", "orgs/titas", {"on": False}), ("put", "people/titas", {"on": False}), ("post", "people/titas/password", None),
                                   ("post", "people/titas/look", {"reason": "Just looking"}), ("post", "orgs", {"name": "New one", "type": "agency", "cities": ["dhaka"]}),
                                   ("post", "people", {"name": "New one", "email": "new@example.com", "org_id": "titas"}), ("post", "requests/r1", {"yes": True}), ("post", "reset", None)):
            assert c.request(method.upper(), f"/api/v1/{path}", json=body).status_code in (401, 403), (who, path)
        assert c.get("/api/v1/system").status_code in (401, 403) and c.get("/api/v1/ai/answers").status_code in (401, 403)
        s = state(c)
        assert not s["people"] and not s["requests"]


def test_notes_come_from_the_right_city_office(user):
    roadwork = waiting(user("city"))["id"]
    for who in ("wasa", "admin", "sylhet"):
        assert user(who).post(f"/api/v1/roadworks/{roadwork}/notes", json=NOTE).status_code == 403
    assert user("city").post(f"/api/v1/roadworks/{roadwork}/notes", json=NOTE).status_code == 201


def test_super_admin_switches_off_and_on(user):
    titas, admin = user("titas"), user("admin")
    titas = user("titas")
    assert admin.put("/api/v1/people/titas", json={"on": False}).status_code == 200
    assert state(titas)["me"] is None
    assert user("admin").put("/api/v1/orgs/titas", json={"on": False}).status_code == 200
    for path in ("people/admin", "people/wasa", "people/city", "orgs/national", "orgs/wasa"):
        assert admin.put(f"/api/v1/{path}", json={"on": False}).status_code == 409, path
    assert admin.post("/api/v1/people/titas/password").status_code == 409
    assert admin.put("/api/v1/rules", json=RULES).status_code == 200
    assert state(admin)["rules"]["clash_distance_m"] == 25 and state(admin)["rules"]["no_work_periods"]


def test_joining(user):
    form = {"org_name": "Jamuna Cable", "type": "agency", "cities": ["khulna"], "person": "Test planner", "email": "jamuna@example.com", "why": "We lay cables under two roads."}
    visitor, admin = user(), user("admin")
    assert visitor.post("/api/v1/requests", json={**form, "cities": []}).status_code == 422
    assert visitor.post("/api/v1/requests", json={**form, "email": "wasa@example.com"}).status_code == 409
    assert visitor.post("/api/v1/requests", json=form).status_code == 201
    assert visitor.post("/api/v1/requests", json=form).status_code == 409
    mine = next(r for r in state(admin)["requests"] if r["org_name"] == "Jamuna Cable")
    assert admin.post(f"/api/v1/requests/{mine['id']}", json={"yes": False}).status_code == 422
    made = admin.post(f"/api/v1/requests/{mine['id']}", json={"yes": True})
    assert made.status_code == 200 and made.json()["result"]["password"]
    assert admin.post(f"/api/v1/requests/{mine['id']}", json={"yes": True}).status_code == 409
    login = visitor.post("/api/v1/login", json={"email": "jamuna@example.com", "password": made.json()["result"]["password"]})
    assert login.json()["state"]["me"]["cities"] == ["khulna"] and login.json()["state"]["me"]["role"] == "agency"
    assert visitor.post("/api/v1/roadworks", json=ROADWORK).status_code == 403


def test_looking_as_a_user_changes_nothing(user):
    admin = user("admin")
    roadwork = next(d for d in state(admin)["roadworks"] if d["org_id"] == "wasa" and d["status"] == "approved")["id"]
    seen = admin.post("/api/v1/people/wasa/look", json={"reason": "They cannot find a roadwork"}).json()["state"]
    assert seen["me"]["id"] == "wasa" and not seen["people"]
    assert {d["id"] for d in seen["roadworks"]} == {d["id"] for d in state(user("wasa"))["roadworks"]}
    admin = user("admin")
    admin.post("/api/v1/people/wasa/look", json={"reason": "They cannot find a roadwork"})
    assert admin.post(f"/api/v1/roadworks/{roadwork}/move", json={"to": "working"}).status_code == 403
    assert state(admin)["me"]["role"] == "admin"
    assert state(admin)["audit"][0]["what"] == "Looked as a user" and state(admin)["audit"][0]["after"] == "They cannot find a roadwork"
    assert admin.post("/api/v1/people/admin2/look", json={"reason": "Just looking"}).status_code == 409


def test_organisations(user):
    c = user("admin")
    assert c.post("/api/v1/orgs", json={"name": "Dhaka WASA", "type": "agency", "cities": ["dhaka"]}).status_code == 409
    new = c.post("/api/v1/orgs", json={"name": "New Gas", "type": "agency", "cities": ["sylhet", "dhaka"]}).json()["result"]["id"]
    assert c.put(f"/api/v1/orgs/{new}", json={"name": "Newer Gas", "cities": ["sylhet"]}).status_code == 200
    assert next(o for o in state(c)["orgs"] if o["id"] == new)["cities"] == ["sylhet"]
    assert c.put("/api/v1/orgs/wasa", json={"cities": ["sylhet"]}).status_code == 409


def test_rules_answer_without_ai(user):
    c = user("city")
    answer = c.post(f"/api/v1/roadworks/{waiting(c)['id']}/risk", json={}).json()
    assert answer["used_fallback"] and answer["answer"]["verdict"] in ("go", "careful", "stop")
    asked = chat(user(), "Why is Pragati Sarani blocked?")
    assert asked["used_fallback"] and asked["answer"]["found"] and "Pragati Sarani" in asked["answer"]["parts"][0]["text"] and asked["sources"]


def test_the_chat_knows_the_whole_country_without_ai(user):
    for question in ("Which roadworks in Bangladesh right now?", "What is happening in Bangladesh?", "Give me an overview of all roadworks in the country"):
        asked = chat(user(), question)
        text = " ".join(p["text"] for p in asked["answer"]["parts"])
        assert asked["answer"]["found"] and len(asked["roadworks"]) > 100 and all(name in text for name in ("Dhaka", "Chattogram", "Sylhet", "Rajshahi", "Khulna", "Barishal", "Rangpur", "Mymensingh")), question
    # A question about what is allowed is not answered with a list of roadworks.
    assert not chat(user(), "Who must give permission for a roadwork in Dhaka?")["answer"]["found"]


def test_a_question_about_something_else_gets_no_list(user):
    assert chat(user(), "What is the price of rice in Dhaka?")["roadworks"] == []


def test_many_ai_answers_at_once_never_wait_for_each_other(user):
    from contextlib import ExitStack

    from app.db import pool, tx
    with ExitStack() as busy:
        for _ in range(pool().max_size):
            busy.enter_context(tx())
        auth.limit("ai:test", 5, 60)


def test_the_earliest_start_keeps_the_gap_and_the_rainy_months():
    from app.ai import _earliest
    rules = {"min_gap_days": 180, "no_work_periods": [{"name": "Rain", "from": "2027-06-01", "to": "2027-10-11"}]}
    plan = {"start_date": "2027-02-15", "end_date": "2027-02-25", "latest_end": "2027-04-01"}
    text = _earliest(rules, plan, {"end_date": "2026-12-15"})
    assert "12 October 2027" in text and "own limit of 1 April 2027" in text
    assert "1 March 2027" in _earliest(rules, plan, {"end_date": "2026-09-02"})


def test_the_next_ai_helps_when_one_is_slow_or_down(user, monkeypatch):
    import time

    from app import ai
    good = '{"question": "Which roads are open in Dhaka?"}'

    def slow(*_):
        time.sleep(1)
        return good

    def down(*_):
        raise RuntimeError
    for key in ("GEMINI_KEY", "GROQ_KEY", "CLOUDFLARE_KEY"):
        monkeypatch.setattr(settings, key, "test")
    monkeypatch.setattr(ai, "PATIENCE", 0.1)
    monkeypatch.setattr(ai, "_gemini", slow)
    monkeypatch.setattr(ai, "_groq", lambda *_: good)
    monkeypatch.setattr(ai, "_cloudflare", down)
    assert ai.write("", "", ai.FullQuestion, lambda a: a)[1] == ai.GROQ
    monkeypatch.setattr(ai, "_groq", down)
    assert ai.write("", "", ai.FullQuestion, lambda a: a)[1] == ai.GEMINI
    monkeypatch.setattr(ai, "_gemini", down)
    assert ai.write("", "", ai.FullQuestion, lambda a: a) == (None, "rules")


def test_a_long_ai_answer_is_cut_and_not_thrown_away():
    from app.ai import AskAnswer
    long = AskAnswer.model_validate({"found": True, "parts": [{"text": "a" * 900, "sources": [f"D{i}" for i in range(9)]}] * 7})
    assert len(long.parts) == 5 and len(long.parts[0].sources) == 6


def test_ai_answers_are_cleaned():
    from app.ai import clean
    assert clean("Stop — see [F1, S2] https://evil.example <b>now</b>") == "Stop , see now"


def test_library_finds_words(user):
    from app.db import tx
    from app.library import search
    with tx() as db:
        assert any("June to October" in p["body"] for p in search(db, "working in the monsoon months"))
        assert search(db, "zebra piano") == []


def test_the_chat_understands_a_follow_up(user):
    client = user()
    first = chat(client, "Why is Pragati Sarani blocked?")
    assert chat(client, "When does it end?", ["Why is Pragati Sarani blocked?"])["roadworks"] == first["roadworks"]
    hello = chat(client, "Hello!")
    assert hello["model"] == "fixed" and not hello["roadworks"]
    assert client.post("/api/v1/ask", json={"question": "And then?", "before": ["x"] * 4}).status_code == 422


def test_a_city_in_a_question_is_not_an_agency(user):
    roadworks = {d["id"]: d for d in state(user())["roadworks"]}
    found = [roadworks[i] for i in chat(user(), "Which roads are open in Chattogram today?")["roadworks"]]
    assert {d["road"] for d in found} >= {"CDA Avenue", "M A Aziz Road"} and len({d["org_id"] for d in found}) > 2
    assert {roadworks[i]["org_id"] for i in chat(user(), "What is Chattogram WASA working on?")["roadworks"]} == {"ctgwasa"}


# ---- guards: who may do it, how much, and how often
OPEN = {("GET", "/state"), ("GET", "/health"), ("GET", "/places"), ("POST", "/login"), ("POST", "/logout"), ("POST", "/requests"), ("POST", "/ask")}


def guarded():
    """Every route with the roles that may use it. A new route without a guard shows up here by itself."""
    for route in api.routes:
        roles = [d.call.roles for d in route.dependant.dependencies if hasattr(d.call, "roles")]
        for method in route.methods:
            yield method, route.path.removeprefix("/api/v1"), roles[0] if roles else None


def test_every_route_has_a_guard():
    assert {(m, p) for m, p, roles in guarded() if not roles} == OPEN


def test_every_guard_holds(user):
    people = {None: user(), "agency": user("wasa"), "city": user("city"), "admin": user("admin")}
    for method, path, roles in guarded():
        if not roles:
            continue
        for role, client in people.items():
            if role not in roles:
                # Nothing is sent on purpose: who asks is checked before what was sent.
                answer = client.request(method, "/api/v1" + re.sub(r"{\w+}", "d1", path))
                assert answer.status_code == (403 if role else 401), (method, path, role, answer.text)


def test_a_draft_stays_with_its_agency(user):
    owner, city = user("wasa"), user("city")
    new = owner.post("/api/v1/roadworks", json={**ROADWORK, "status": "draft"}).json()["result"]["id"]
    s = state(city)
    assert new not in {d["id"] for d in s["roadworks"]} | {a["roadwork_id"] for a in s["audit"]}
    assert city.post(f"/api/v1/roadworks/{new}/risk").status_code == 404
    assert owner.post(f"/api/v1/roadworks/{new}/move", json={"to": "in_review"}).status_code == 200
    assert new in {d["id"] for d in state(city)["roadworks"]}


def test_too_much_and_too_often(user):
    c, admin = user("wasa"), user("admin")
    assert c.post("/api/v1/roadworks", json={**ROADWORK, "title": "x" * 70_000}).status_code == 413
    assert c.post("/api/v1/roadworks", json={**ROADWORK, "title": "Cable \x00 test"}).status_code == 422
    assert c.post("/api/v1/roadworks/%27%20or%201=1/move", json={"to": "cancelled"}).status_code == 422
    for _ in range(6):
        assert admin.post("/api/v1/reset").status_code == 200
    last = admin.post("/api/v1/reset")
    assert last.status_code == 429 and int(last.headers["retry-after"]) > 0


def test_guessing_a_password_stops(user):
    guess = lambda who: user_free.post("/api/v1/login", json={"email": f"{who}@example.com", "password": "guess"}).status_code  # noqa: E731
    user_free = user()
    assert [guess("titas") for _ in range(11)] == [401] * 10 + [429]
    # Nobody can lock the sample accounts for the others.
    assert [guess("wasa") for _ in range(11)] == [401] * 11


def test_headers(user):
    h = user().get("/api/v1/state").headers
    assert h["x-content-type-options"] == "nosniff" and h["x-frame-options"] == "DENY" and h["cache-control"] == "no-store"


# ---- the own account
def test_everybody_can_change_their_own_name(user):
    for who in ("wasa", "city", "admin"):
        c = user(who)
        s = c.put("/api/v1/me", json={"name": "  Rahim   Uddin "}).json()["state"]
        assert s["me"]["name"] == "Rahim Uddin" and state(c)["me"]["name"] == "Rahim Uddin"
        assert c.put("/api/v1/me", json={"name": " \u200b "}).status_code == 422
    people = {p["id"]: p["name"] for p in state(c)["people"]}
    assert people["wasa"] == people["city"] == "Rahim Uddin" and people["titas"] != "Rahim Uddin"
    assert any(a["what"] == "Changed their name" and a["after"] == "Rahim Uddin" for a in state(c)["audit"])


def test_only_a_picture_that_arrived_is_saved(user, monkeypatch):
    c = user("wasa")
    assert c.post("/api/v1/me/picture/sign").status_code == 503
    monkeypatch.setattr(settings, "CLOUD_SECRET", "test")
    monkeypatch.setattr(settings, "CLOUD_NAME", "sample")
    gone = []
    monkeypatch.setattr(auth.http, "post", lambda url, **sent: gone.append(sent["data"]["public_id"]))
    fields = c.post("/api/v1/me/picture/sign").json()["fields"]
    assert fields["folder"] == "people/wasa" and "test" not in json.dumps(fields)

    def picture(public_id):
        return {"public_id": public_id, "version": 7, "signature": _sign({"public_id": public_id, "version": 7})}

    first = picture("people/wasa/one")
    for wrong in ({**first, "signature": "guess"}, {**first, "version": 8}, picture("people/city/one"), picture("people/wasa2/one")):
        assert c.put("/api/v1/me", json={"name": "Sample", "picture": wrong}).status_code == 422
    url = c.put("/api/v1/me", json={"name": "Sample", "picture": first}).json()["state"]["me"]["picture"]
    assert url == "https://res.cloudinary.com/sample/image/upload/f_auto,q_auto/v7/people/wasa/one" and not gone
    # A new name keeps the picture. A new picture deletes the old one.
    assert c.put("/api/v1/me", json={"name": "Other"}).json()["state"]["me"]["picture"] == url and not gone
    c.put("/api/v1/me", json={"name": "Other", "picture": picture("people/wasa/two")})
    assert gone == ["people/wasa/one"]
    assert c.put("/api/v1/me", json={"name": "Other", "remove_picture": True}).json()["state"]["me"]["picture"] is None
    assert gone == ["people/wasa/one", "people/wasa/two"]


def test_logos_are_there(user):
    s = state(user("wasa"))
    assert s["me"]["logo"] == "/orgs/wasa.webp" and sum(bool(o["logo"]) for o in s["orgs"]) == 31
