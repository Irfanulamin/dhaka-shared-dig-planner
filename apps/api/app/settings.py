"""Every setting comes from the environment. Secrets never leave this folder."""
import hashlib
import os
from pathlib import Path

from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parents[1]
if not os.getenv("VERCEL"):
    load_dotenv(ROOT.parents[1] / ".env.local")

ON_VERCEL = bool(os.getenv("VERCEL"))
TODAY = "2026-12-31"  # The sample stands still on this day, so the demo looks the same every time.
DEMO_PASSWORD = "close-once-2026"  # Printed on purpose in /docs. It opens invented accounts only.
# Everybody signs in with these, so nobody can switch them off for the others.
SHARED = ("wasa@example.com", "city@example.com", "admin@example.com")
SHARED_ORGS = ("wasa", "office-dhaka", "national")

DATABASE_URL = os.getenv("DATABASE_URL", "")
SUPABASE_URL = os.getenv("SUPABASE_URL", "").rstrip("/")
SUPABASE_KEY = os.getenv("SUPABASE_PUBLISHABLE_KEY", "")
SUPABASE_SECRET = os.getenv("SUPABASE_SECRET_KEY", "")
GEMINI_KEY = os.getenv("GEMINI_API_KEY", "")
GROQ_KEY = os.getenv("GROQ_API_KEY", "")
CLOUDFLARE_ACCOUNT = os.getenv("CLOUDFLARE_ACCOUNT_ID", "")
CLOUDFLARE_KEY = os.getenv("CLOUDFLARE_API_TOKEN", "") if CLOUDFLARE_ACCOUNT else ""
BARIKOI_KEY = os.getenv("BARIKOI_API_KEY", "")
CLOUD_NAME = os.getenv("CLOUDINARY_CLOUD_NAME", "")
CLOUD_KEY = os.getenv("CLOUDINARY_API_KEY", "")
CLOUD_SECRET = os.getenv("CLOUDINARY_API_SECRET", "")

# Without Supabase the server uses a small database in this folder. That is for localhost only.
LOCAL = not (DATABASE_URL and SUPABASE_URL)
if LOCAL and ON_VERCEL:
    raise RuntimeError("DATABASE_URL and SUPABASE_URL are missing on Vercel")
MASK = hashlib.sha256(f"mask:{SUPABASE_SECRET or 'local'}:{DATABASE_URL}".encode()).digest()
