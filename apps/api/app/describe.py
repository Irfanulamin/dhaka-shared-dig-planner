"""Fills the API description that /docs/api shows. Roles and limits are read from the guards, so they always match the code."""
from fastapi import FastAPI
from fastapi.openapi.utils import get_openapi

ROLE = {"agency": "Agency planner", "city": "City officer", "admin": "Super admin"}
ABOUT = """Everything the website does goes through these routes. **The data is invented**, and everybody shares it.

**Try it here:** open `POST /login` first and send one of the sample accounts. The sign-in is kept in a cookie that no script can read, so the next requests are signed in too.

| Role | Email | Password |
|---|---|---|
| Agency planner | `wasa@example.com` | `close-once-2026` |
| City officer | `city@example.com` | `close-once-2026` |
| Super admin | `admin@example.com` | `close-once-2026` |

Every request that changes something needs the header `x-oligoli: 1`. Another website cannot add it, so it cannot act for a signed-in person.

A mistake always has the same shape: `{"error": {"code", "message", "field"}}`. The message says what to do next.
"""
GROUPS = [
    ("Start", "Sign in, and everything one person may see."),
    ("Roadworks", "Plan a roadwork and move it from draft to closed."),
    ("Shared roadworks", "Two agencies agree on one roadwork, and the city approves it."),
    ("AI", "Answers and advice. The AI changes nothing."),
    ("Joining", "An organisation asks to join, and a super admin answers."),
    ("Super admin", "Organisations, people, rules and the system."),
    ("Places and photos", "Place search, and pictures of the road."),
]
# Group, and the short title of each route.
TITLES = {
    "GET /state": ("Start", "Everything you may see"), "POST /login": ("Start", "Sign in"), "POST /logout": ("Start", "Sign out"), "POST /me/picture/sign": ("Start", "Prepare a profile picture"), "PUT /me": ("Start", "Change your name and picture"), "GET /health": ("Start", "Is the server running?"),
    "POST /roadworks": ("Roadworks", "Add a roadwork"), "POST /roadworks/check": ("Roadworks", "Check a line for clashes"), "POST /roadworks/{roadwork_id}/move": ("Roadworks", "Move a roadwork to its next step"),
    "POST /roadworks/{roadwork_id}/delay": ("Roadworks", "Report a delay"), "POST /roadworks/{roadwork_id}/notes": ("Roadworks", "Add what the road needs"),
    "POST /merges": ("Shared roadworks", "Suggest a shared roadwork"), "POST /merges/{merge_id}/choose": ("Shared roadworks", "Choose other weeks"),
    "POST /merges/{merge_id}/respond": ("Shared roadworks", "Say yes or no"), "POST /merges/{merge_id}/approve": ("Shared roadworks", "Approve the shared roadwork"),
    "POST /ask": ("AI", "Ask OG a question"), "POST /roadworks/{roadwork_id}/risk": ("AI", "What could go wrong?"), "POST /merges/{merge_id}/advice": ("AI", "Compare the weeks"), "GET /ai/answers": ("AI", "Every answer of the AI"),
    "POST /requests": ("Joining", "Ask to join"), "POST /requests/{request_id}": ("Joining", "Answer a request"),
    "PUT /rules": ("Super admin", "Change the rules"), "PUT /ai": ("Super admin", "Switch the AI on or off"), "POST /orgs": ("Super admin", "Add an organisation"), "PUT /orgs/{org_id}": ("Super admin", "Change an organisation"),
    "POST /people": ("Super admin", "Make an account"), "PUT /people/{person_id}": ("Super admin", "Switch an account on or off"), "POST /people/{person_id}/password": ("Super admin", "Give a new password"),
    "POST /people/{person_id}/look": ("Super admin", "Look as another person"), "POST /people/{person_id}/look/stop": ("Super admin", "Stop looking as another person"),
    "GET /system": ("Super admin", "State of the system"), "POST /reset": ("Super admin", "Start the sample again"),
    "GET /places": ("Places and photos", "Search a place"), "POST /roadworks/{roadwork_id}/photos/sign": ("Places and photos", "Prepare a photo upload"), "POST /roadworks/{roadwork_id}/photos": ("Places and photos", "Save a photo"),
}
HEADER = {"name": "x-oligoli", "in": "header", "required": True, "description": "Always 1. It shows that the request comes from the planner.", "schema": {"type": "string", "default": "1"}, "example": "1"}


def _often(most: int, seconds: int) -> str:
    return f"{most} in {'a minute' if seconds == 60 else 'an hour' if seconds == 3600 else f'{seconds // 60} minutes'}"


def describe(app: FastAPI, api) -> None:
    def make() -> dict:
        if app.openapi_schema:
            return app.openapi_schema
        doc = get_openapi(title=app.title, version=app.version, description=ABOUT, routes=app.routes)
        doc["tags"] = [{"name": name, "description": line} for name, line in GROUPS]
        for route in api.routes:
            guards = [d.call for d in route.dependant.dependencies]
            roles = next((g.roles for g in guards if hasattr(g, "roles")), None)
            most = next((g.limit for g in guards if hasattr(g, "limit")), None)
            for method in route.methods:
                one = doc["paths"].get(route.path, {}).get(method.lower())
                if not one:
                    continue
                group, title = TITLES.get(f"{method} {route.path.removeprefix(api.prefix)}", ("Start", one.get("summary", route.path)))
                who = " or ".join(ROLE[r] for r in roles) if roles else "Everybody, without signing in"
                lines = [f"**Who:** {who}", *([f"**At most:** {_often(*most)} for each person"] if most else []), *([one["description"]] if one.get("description") else [])]
                one.update(tags=[group], summary=title, description="\n\n".join(lines))
                if method != "GET":
                    one["parameters"] = [*one.get("parameters", []), HEADER]
        app.openapi_schema = doc
        return doc

    app.openapi = make
