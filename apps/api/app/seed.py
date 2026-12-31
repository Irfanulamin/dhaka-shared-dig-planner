"""Makes the tables and puts the invented sample in. Run: python -m app.seed"""
import json

from psycopg.types.json import Jsonb

from . import auth, library, settings
from .db import tx


def read(name: str):
    return json.loads((settings.ROOT / "seed" / name).read_text(encoding="utf8"))


def fill(db) -> None:
    """Forgets every change and starts the sample again. Accounts and AI answers without a roadwork stay."""
    s = read("sample.json")
    db.execute("truncate roadworks, roadwork_steps, merges, merge_members, notes, delays, photos, audit, requests, people, organisations, settings restart identity cascade")
    db.execute("delete from ai_answers where roadwork_id is not null")
    with db.cursor() as c:
        c.executemany("insert into organisations (id, name, type, is_private, active, cities, logo) values (%(id)s,%(name)s,%(type)s,%(is_private)s,%(active)s,%(cities)s,%(logo)s)", [{"logo": None, **o} for o in s["orgs"]])
        c.executemany("insert into people (id, name, email, org_id, role, active) values (%(id)s,%(name)s,%(email)s,%(org_id)s,%(role)s,%(active)s)", s["people"])
        c.executemany("insert into merges (id, options, blocked_by, chosen, shared_length_m, status) values (%s,%s,%s,%s,%s,%s)", [(m["id"], Jsonb(m["options"]), Jsonb(m["blocked_by"]), m["chosen"], m["shared_length_m"], m["status"]) for m in s["merges"]])
        known = {m["id"] for m in s["merges"]}
        # m2 was approved before the sample begins, so only its name is there.
        gone = {d["merge_id"] for d in s["roadworks"] if d["merge_id"]} - known
        c.executemany("insert into merges (id, options, blocked_by, chosen, shared_length_m, status) values (%s,'[]','[]','',0,'approved')", [(m,) for m in gone])
        c.executemany("""insert into roadworks (id, org_id, city, title, road, line, purpose, depth_m, width_m, lanes_closed, total_lanes, start_date, end_date, earliest_start, latest_end, status, merge_id, reason, created_at)
          values (%(id)s,%(org_id)s,%(city)s,%(title)s,%(road)s,%(line)s,%(purpose)s,%(depth_m)s,%(width_m)s,%(lanes_closed)s,%(total_lanes)s,%(start_date)s,%(end_date)s,%(earliest_start)s,%(latest_end)s,%(status)s,%(merge_id)s,%(reason)s, now() + %(n)s * interval '1 millisecond')""",
                      [{"reason": None, **d, "line": Jsonb(d["line"]), "n": n} for n, d in enumerate(s["roadworks"])])
        c.executemany("insert into roadwork_steps (roadwork_id, at, what, by) values (%s,%s,%s,%s)", [(d["id"], h["at"], h["what"], h["by"]) for d in s["roadworks"] for h in d["history"]])
        members = [(m["id"], i, n, m["responses"][i]) for m in s["merges"] for n, i in enumerate(m["roadwork_ids"])]
        members += [(d["merge_id"], d["id"], n, "accepted") for n, d in enumerate(s["roadworks"]) if d["merge_id"] in gone]
        c.executemany("insert into merge_members (merge_id, roadwork_id, position, response) values (%s,%s,%s,%s)", members)
        c.executemany("insert into notes (id, roadwork_id, type, note, avoid_from, avoid_to, created_at) values (%s,%s,%s,%s,%s,%s, now() + %s * interval '1 millisecond')", [(n["id"], n["roadwork_id"], n["type"], n["note"], n.get("avoid_from"), n.get("avoid_to"), i) for i, n in enumerate(s["notes"])])
        c.executemany("insert into requests (id, org_name, type, is_private, cities, person, email, why, status, answer, at) values (%(id)s,%(org_name)s,%(type)s,%(is_private)s,%(cities)s,%(person)s,%(email)s,%(why)s,%(status)s,%(answer)s,%(at)s)", s["requests"])
        c.executemany("insert into settings values (%s,%s)", [("rules", Jsonb(s["rules"])), ("ai_on", Jsonb(True))])
        c.executemany("insert into audit (id, at, role, who, what, entity, before, after, roadwork_id) values (%(id)s,%(at)s,%(role)s,%(who)s,%(what)s,%(entity)s,%(before)s,%(after)s,%(roadwork_id)s)", sorted(s["audit"], key=lambda a: a["at"]))


def fill_library(db) -> None:
    with db.cursor() as c:
        for d in read("library.json"):
            c.execute("""insert into documents (id, title, publisher, url, published, kind, is_simulated) values (%s,%s,%s,%s,%s,%s,%s)
              on conflict (id) do update set title = excluded.title, publisher = excluded.publisher, url = excluded.url, published = excluded.published""",
                      (d["id"], d["title"], d["publisher"], d.get("url"), d.get("published"), d["kind"], d["kind"] == "case"))
            for i, (heading, body) in enumerate(d["pieces"]):
                c.execute("""insert into pieces (id, document_id, heading, body) values (%s,%s,%s,%s) on conflict (id) do update set heading = excluded.heading, body = excluded.body,
                  embedding = case when pieces.body = excluded.body and pieces.heading = excluded.heading then pieces.embedding end""", (f"{d['id']}-{i}", d["id"], heading, body))


def run() -> None:
    with tx(write=True) as db:
        db.execute((settings.ROOT / "app" / "schema.sql").read_text(encoding="utf8"))
        empty = not db.execute("select 1 from organisations limit 1").fetchone()
        if empty:
            fill(db)
        # A database that is older than an organisation or a logo of the sample gets it here.
        with db.cursor() as c:
            c.executemany("insert into organisations (id, name, type, is_private, active, cities) values (%(id)s,%(name)s,%(type)s,%(is_private)s,%(active)s,%(cities)s) on conflict do nothing", read("sample.json")["orgs"])
            c.executemany("update organisations set logo = %(logo)s where id = %(id)s and logo is distinct from %(logo)s", [o for o in read("sample.json")["orgs"] if o.get("logo")])
        fill_library(db)
    people = read("sample.json")["people"]
    for p in people:
        with tx() as db:
            if not db.execute("select 1 from logins where email = %s", (p["email"],)).fetchone():
                auth.make_login(db, p["email"], settings.DEMO_PASSWORD)
    with tx() as db:
        made = library.fill_vectors(db)
    print(f"{'Local' if settings.LOCAL else 'Supabase'} database ready. Sample {'added' if empty else 'kept'}, {len(people)} accounts, {made} new vectors.")


if __name__ == "__main__":
    run()
