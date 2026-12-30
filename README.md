# Bangladesh Shared Dig Planner

Agencies put their planned road digs on one map, share one cut when they want the same road, and everybody can see who digs and until when.

SDG 17, target 17.17. All digs, people and notes are simulated.

## Start it

Needs Node.js 22 or newer and Python 3.12.

```sh
# Server on port 5000
cd apps/api
python -m venv .venv
.venv/Scripts/python -m pip install . --group dev    # .venv/bin/python on Mac and Linux
.venv/Scripts/python -m app.seed
.venv/Scripts/python -m uvicorn main:app --port 5000

# Website on port 3000, in a second window
cd apps/web
npm install
npm run dev
```

It works without any key: a small database runs in `apps/api/.data`, and fixed rules answer instead of the AI. For the rest, copy `.env.example` to `.env.local` and run the seed again.

## Sample accounts

Password for all: `dig-once-2026`

| Side | Email |
|---|---|
| Agency | `wasa@example.com` |
| Community group | `community@example.com` |
| City office | `city@example.com` |

## How it is built

| Folder | What it holds |
|---|---|
| `apps/web` | Next.js website, installable as an app |
| `apps/api` | FastAPI server: sign-in, permissions, planning rules, AI |
| `apps/api/seed` | The invented sample and the library of published rules |

- The server decides who sees what. A hidden plan never reaches another agency's browser, only the month and a stand-in name.
- Fixed rules find clashes and work out shared weeks (`apps/api/app/core.py`).
- The AI (`apps/api/app/ai.py`) gets facts and library pieces, has no tools, and its sources are checked by code. Gemini answers first, Groq and Cloudflare are the backups, fixed rules come last. A person decides.

## Tests

```sh
cd apps/api && .venv/Scripts/python -m pytest
```

## Limits

- Money and days saved are estimates with an assumed repair price.
- The library is written from news reports, not from the original rules.
- Text in notes and questions is treated as data, but no AI is fully safe from tricks. That is why it cannot change anything.

Libraries and services are named on the page `/docs`. Claude Code wrote most of the code.
