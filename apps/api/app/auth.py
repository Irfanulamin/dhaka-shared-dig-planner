"""Sign in through Supabase Auth. The browser only holds two cookies that no script can read."""
import hashlib
import secrets
import time
from datetime import datetime, timedelta, timezone
from functools import lru_cache

import httpx
import jwt
from fastapi import Request, Response

from . import settings
from .db import tx
from .errors import Problem

ACCESS, REFRESH = "oli_at", "oli_rt"
_LOCAL_SECRET = secrets.token_hex(32)
http = httpx.Client(timeout=10)


def _headers(key: str) -> dict:
    # The new keys go in `apikey` only. The older ones are tokens and are also sent as Bearer.
    return {"apikey": key} if key.startswith("sb_") else {"apikey": key, "Authorization": f"Bearer {key}"}


@lru_cache(maxsize=1)
def _keys() -> jwt.PyJWKClient:
    return jwt.PyJWKClient(f"{settings.SUPABASE_URL}/auth/v1/.well-known/jwks.json", cache_keys=True, lifespan=600)


_known: dict[str, tuple[str, float]] = {}


def _who(token: str) -> str | None:
    """The account id in a valid token. An expired or changed token gives None."""
    if settings.LOCAL:
        try:
            return jwt.decode(token, _LOCAL_SECRET, algorithms=["HS256"], audience="authenticated")["sub"]
        except jwt.PyJWTError:
            return None
    try:
        if jwt.get_unverified_header(token).get("alg") in ("ES256", "RS256"):
            key = _keys().get_signing_key_from_jwt(token).key
            return jwt.decode(token, key, algorithms=["ES256", "RS256"], audience="authenticated", issuer=f"{settings.SUPABASE_URL}/auth/v1", leeway=5)["sub"]
    except jwt.PyJWTError:
        return None
    # Older projects sign with a shared secret, so Supabase itself has to check the token.
    digest = hashlib.sha256(token.encode()).hexdigest()
    if (hit := _known.get(digest)) and hit[1] > time.time():
        return hit[0]
    answer = http.get(f"{settings.SUPABASE_URL}/auth/v1/user", headers={"apikey": settings.SUPABASE_KEY, "Authorization": f"Bearer {token}"})
    if answer.status_code != 200:
        return None
    if len(_known) > 500:
        _known.clear()
    _known[digest] = (answer.json()["id"], time.time() + 60)
    return answer.json()["id"]


def _set(response: Response, access: str, refresh: str) -> None:
    for name, value, age in ((ACCESS, access, 3600), (REFRESH, refresh, 7 * 86_400)):
        response.set_cookie(name, value, max_age=age, httponly=True, secure=settings.ON_VERCEL, samesite="lax", path="/")


def clear(response: Response) -> None:
    for name in (ACCESS, REFRESH):
        response.delete_cookie(name, path="/")


def _local_token(auth_id: str) -> str:
    return jwt.encode({"sub": auth_id, "aud": "authenticated", "exp": datetime.now(timezone.utc) + timedelta(hours=8)}, _LOCAL_SECRET, algorithm="HS256")


PERSON = """select p.id, p.name, p.email, p.role, p.org_id, p.picture, o.name org, o.logo, o.cities from people p join organisations o on o.id = p.org_id
  join logins l on l.email = p.email where p.active and o.active and """


def _guarded(email: str) -> str | None:
    """Wrong passwords count for each account, wherever they come from. The sample accounts are open to everybody, so nobody can lock them."""
    return None if email in settings.SHARED else "wrong:" + hashlib.sha256(settings.MASK + email.encode()).hexdigest()[:16]


def sign_in(email: str, password: str, response: Response) -> dict:
    counter = _guarded(email)
    if counter:
        with tx() as db:
            row = db.execute("select ceil(extract(epoch from until - now()))::int left_s from limits where key = %s and until > now() and n >= 10", (counter,)).fetchone()
        if row:
            raise _slow(row["left_s"])
    try:
        return _sign_in(email, password, response)
    except Problem as p:
        if counter and p.code == "wrong_login":
            limit(counter, 1_000_000, 900)
        raise


def _sign_in(email: str, password: str, response: Response) -> dict:
    with tx() as db:
        person = db.execute(PERSON + "p.email = %s", (email,)).fetchone()
        login = db.execute("select auth_id from logins where email = %s", (email,)).fetchone()
    wrong = Problem(401, "wrong_login", "The email or the password is not right. Check both, or press one of the sample accounts.", "password")
    if settings.LOCAL:
        if not login or not secrets.compare_digest(password.encode(), settings.DEMO_PASSWORD.encode()):
            raise wrong
        access, refresh = _local_token(login["auth_id"]), ""
    else:
        answer = http.post(f"{settings.SUPABASE_URL}/auth/v1/token", params={"grant_type": "password"}, headers={"apikey": settings.SUPABASE_KEY}, json={"email": email, "password": password})
        if answer.status_code == 429:
            raise Problem(429, "too_many", "Too many sign-ins right now. Wait a minute and try again.", "password")
        if answer.status_code >= 500:
            raise Problem(503, "login_down", "Signing in does not work right now. Try again in a minute.", "password")
        if answer.status_code != 200:
            raise wrong
        access, refresh = answer.json()["access_token"], answer.json()["refresh_token"]
    if not person:
        raise Problem(403, "switched_off", "This account is switched off. Ask a super admin to switch it on.", "email")
    with tx() as db:
        db.execute("update people set last_sign_in = now() where id = %s", (person["id"],))
    _set(response, access, refresh)
    return person


def viewer(request: Request, response: Response) -> dict | None:
    """Who is asking. The database is asked every time, so switching an account off works at once."""
    access, refresh = request.cookies.get(ACCESS), request.cookies.get(REFRESH)
    auth_id = _who(access) if access else None
    if not auth_id and refresh and not settings.LOCAL:
        answer = http.post(f"{settings.SUPABASE_URL}/auth/v1/token", params={"grant_type": "refresh_token"}, headers={"apikey": settings.SUPABASE_KEY}, json={"refresh_token": refresh})
        if answer.status_code == 200:
            body = answer.json()
            auth_id = body["user"]["id"]
            _set(response, body["access_token"], body["refresh_token"])
    if not auth_id:
        return None
    with tx() as db:
        return db.execute(PERSON + "l.auth_id = %s", (auth_id,)).fetchone()


def make_login(db, email: str, password: str) -> None:
    """Makes the account, or gives a known one the new password."""
    known = db.execute("select auth_id from logins where email = %s", (email,)).fetchone()
    if settings.LOCAL:
        if not known:
            db.execute("insert into logins values (%s, %s)", (email, secrets.token_hex(12)))
        return
    url, headers = f"{settings.SUPABASE_URL}/auth/v1/admin/users", _headers(settings.SUPABASE_SECRET)
    if known:
        answer = http.put(f"{url}/{known['auth_id']}", headers=headers, json={"password": password})
    else:
        answer = http.post(url, headers=headers, json={"email": email, "password": password, "email_confirm": True})
    if answer.status_code >= 300:
        raise Problem(503, "login_down", "The account could not be made. Try again in a minute.", "email")
    if not known:
        db.execute("insert into logins values (%s, %s)", (email, answer.json()["id"]))


def _slow(left: int) -> Problem:
    left = max(1, left)
    wait = f"{left} seconds" if left < 90 else f"{-(-left // 60)} minutes"
    return Problem(429, "too_many", f"That was a lot in a short time. Try again in {wait}.", wait=left)


_seen: dict[str, tuple[int, float]] = {}


def brake(key: str, most: int, seconds: int) -> None:
    """A light counter in memory for reading. It costs no trip to the database, and each server counts on its own."""
    n, end = _seen.get(key, (0, 0.0))
    if end < time.time():
        n, end = 0, time.time() + seconds
    if len(_seen) > 5000:
        _seen.clear()
    _seen[key] = (n + 1, end)
    if n >= most:
        raise _slow(round(end - time.time()))


def limit(key: str, most: int, seconds: int) -> None:
    """A counter in the database, because the server itself remembers nothing."""
    with tx(name="count") as db:
        row = db.execute("""insert into limits values (%(k)s, 1, now() + %(s)s * interval '1 second')
          on conflict (key) do update set n = case when limits.until < now() then 1 else limits.n + 1 end,
            until = case when limits.until < now() then excluded.until else limits.until end returning n, ceil(extract(epoch from limits.until - now()))::int left_s""", {"k": key, "s": seconds}).fetchone()
        if secrets.randbelow(200) == 0:
            db.execute("delete from limits where until < now() - interval '1 day'")
    if row["n"] > most:
        raise _slow(row["left_s"])


def used(db, key: str) -> int:
    row = db.execute("select n from limits where key = %s and until > now()", (key,)).fetchone()
    return row["n"] if row else 0


def until(db, key: str):
    """When this counter starts again, or nothing when it has not started."""
    row = db.execute("select until from limits where key = %s and until > now()", (key,)).fetchone()
    return row["until"] if row else None


def visitor(request: Request) -> str:
    """A visitor without the address itself, only a short hash of it."""
    address = request.headers.get("x-real-ip") or (request.client.host if request.client else "?")
    return hashlib.sha256(settings.MASK + address.encode()).hexdigest()[:16]
