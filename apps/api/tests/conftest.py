"""The tests use their own small database, never the one of the website and never Supabase."""
import os

os.environ.update(LOCAL_DATA=".data/tests", DATABASE_URL="", SUPABASE_URL="", GEMINI_API_KEY="", GROQ_API_KEY="", CLOUDFLARE_API_TOKEN="", BARIKOI_API_KEY="", CLOUDINARY_API_SECRET="")

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app import seed, settings  # noqa: E402
from app.db import tx  # noqa: E402
from app.main import app  # noqa: E402


@pytest.fixture(scope="session")
def ready():
    (settings.ROOT / ".data").mkdir(exist_ok=True)
    seed.run()


@pytest.fixture
def user(ready):
    with tx(write=True) as db:
        seed.fill(db)
        db.execute("delete from limits")

    def sign_in(email: str | None = None, password: str = settings.DEMO_PASSWORD):
        client = TestClient(app, headers={"x-dig-planner": "1"})
        if email:
            client.first = client.post("/api/v1/login", json={"email": f"{email}@example.com", "password": password})
        return client

    return sign_in
