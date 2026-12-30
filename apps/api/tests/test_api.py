from app import core

PUBLIC = core.PUBLIC
DIG = {"title": "Test cable", "city": "dhaka", "road": "Test Road", "purpose": "power", "line": [[90.40, 23.78], [90.402, 23.782]], "start_date": "2027-02-01", "end_date": "2027-02-05", "earliest_start": "2027-01-20",
       "latest_end": "2027-03-01", "depth_m": 1, "width_m": 1, "lanes_closed": 1, "total_lanes": 4, "status": "in_review"}


def state(c):
    return c.get("/api/v1/state").json()


def waiting(c, city="dhaka"):
    s = state(c)
    return next(d for d in s["digs"] if d["status"] == "in_review" and d["city"] == city and not any(d["id"] in m["dig_ids"] for m in s["merges"]))


def test_public_sees_only_public_digs(user):
    s = state(user())
    assert s["digs"] and all(d["status"] in PUBLIC for d in s["digs"])
    assert not s["people"] and not s["audit"] and not s["pairs"] and not s["merges"]


def test_sign_in(user):
    assert user("wasa").first.status_code == 200
    assert user("wasa", "wrong").first.status_code == 401
    assert user("old").first.status_code == 403


def test_other_websites_are_refused(user):
    c = user("wasa")
    assert c.post("/api/v1/digs", json=DIG, headers={"x-dig-planner": ""}).status_code == 403


def test_agency_never_gets_a_hidden_plan(user):
    everything = {d["id"]: d for d in state(user("city"))["digs"]}
    for agency in ("wasa", "titas", "desco", "btcl", "summit"):
        c = user(agency)
        s = state(c)
        text = c.get("/api/v1/state").text
        seen = {d["id"] for d in s["digs"]}
        accepted = {i for m in s["merges"] if m["status"] in ("accepted", "approved") for i in m["dig_ids"]}
        for d in everything.values():
            if d["org_id"] != s["me"]["org_id"] and d["status"] not in PUBLIC and d["id"] not in accepted:
                assert d["id"] not in seen
                assert f'"{d["id"]}"' not in text


def test_only_the_right_city_decides(user):
    dig = waiting(user("city"))["id"]
    for who in ("wasa", "community", "sylhet"):
        assert user(who).post(f"/api/v1/digs/{dig}/move", json={"to": "approved"}).status_code == 403
    c = user("city")
    assert c.post(f"/api/v1/digs/{dig}/move", json={"to": "rejected"}).status_code == 422
    assert c.post(f"/api/v1/digs/{dig}/move", json={"to": "approved"}).status_code == 200
    assert c.post(f"/api/v1/digs/{dig}/move", json={"to": "approved"}).status_code == 409
    assert next(d for d in state(c)["digs"] if d["id"] == dig)["status"] == "approved"


def test_new_dig(user):
    c = user("wasa")
    assert c.post("/api/v1/digs", json=DIG).status_code == 201
    assert c.post("/api/v1/digs", json={**DIG, "line": [[91, 22], [91.1, 22]]}).status_code == 422
    assert c.post("/api/v1/digs", json={**DIG, "start_date": "2026-01-01", "earliest_start": "2026-01-01"}).status_code == 422
    assert c.post("/api/v1/digs", json={**DIG, "city": "sylhet"}).status_code == 403
    assert user("city").post("/api/v1/digs", json=DIG).status_code == 403


def test_agency_changes_only_its_own_digs(user):
    other = next(d for d in state(user("city"))["digs"] if d["org_id"] != "wasa" and d["status"] == "approved")["id"]
    assert user("wasa").post(f"/api/v1/digs/{other}/move", json={"to": "digging"}).status_code == 403


def test_shared_dig_from_both_yes_to_approved(user):
    s = state(user("city"))
    merge = next(m for m in s["merges"] if m["status"] == "proposed")
    owner = {d["id"]: d["org_id"] for d in s["digs"]}
    city = user("city")
    assert city.post(f"/api/v1/merges/{merge['id']}/approve").status_code == 409
    # `user` starts the sample again, so everybody signs in first.
    crews = [user(owner[i]) for i in merge["dig_ids"]]
    for c in crews:
        assert c.post(f"/api/v1/merges/{merge['id']}/respond", json={"answer": "accepted"}).status_code in (200, 409)
    assert city.post(f"/api/v1/digs/{merge['dig_ids'][0]}/move", json={"to": "approved"}).status_code == 409
    assert city.post(f"/api/v1/merges/{merge['id']}/approve").status_code == 200
    now = {d["id"]: d["status"] for d in state(city)["digs"]}
    assert all(now[i] == "approved" for i in merge["dig_ids"])


def test_rules_answer_without_ai(user):
    c = user("city")
    answer = c.post(f"/api/v1/digs/{waiting(c)['id']}/risk", json={}).json()
    assert answer["used_fallback"] and answer["answer"]["verdict"] in ("go", "careful", "stop")
    asked = user().post("/api/v1/ask", json={"question": "Why is Pragati Sarani blocked?"}).json()
    assert asked["digs"] and not asked["answer"]["found"]


def test_ai_answers_are_cleaned():
    from app.ai import clean
    assert clean("Stop — see [F1, S2] https://evil.example <b>now</b>") == "Stop , see now"


def test_library_finds_words(user):
    from app.db import tx
    from app.library import search
    with tx() as db:
        assert any("June to October" in p["body"] for p in search(db, "digging in the monsoon months"))
        assert search(db, "zebra piano") == []
