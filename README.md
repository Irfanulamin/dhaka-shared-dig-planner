# Oligoli, the shared roadwork planner of Bangladesh

Agencies put their planned roadworks on one map, share one cut when they want the same road, and everybody can see who is working there and until when.

SDG 17, target 17.17. All roadworks, people and notes are simulated.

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

Password for all: `close-once-2026`

| Role | Email |
|---|---|
| Agency planner | `wasa@example.com` |
| City officer | `city@example.com` |
| Super admin | `admin@example.com` |

The agency planner plans roadworks. The city officer decides about them. The super admin runs the planner: requests to join, organisations, users, rules, AI, change log and system.

## How it is built

| Folder | What it holds |
|---|---|
| `apps/web` | Next.js website, installable as an app |
| `apps/api` | FastAPI server: sign-in, permissions, planning rules, AI |
| `apps/api/seed` | The invented sample and the library of published rules |

- The server decides who sees what. The super admin can look as another person, for 15 minutes and with a reason in the log, and can change nothing meanwhile.
- Accounts are made by a super admin. The password is shown once.
- A hidden plan never reaches another agency's browser, only the month and a stand-in name.
- Fixed rules find clashes and work out shared weeks (`apps/api/app/core.py`).
- The AI (`apps/api/app/ai.py`) gets facts and library pieces, has no tools, and its sources are checked by code. Gemini answers first, Groq and Cloudflare are the backups, fixed rules come last. A person decides.

## Tests

```sh
cd apps/api && .venv/Scripts/python -m pytest
cd apps/api && .venv/Scripts/python -m tests.eval_chat
```

The second one asks the chat 34 questions with the live AI (31 December 2026):

| Kind | Questions | Right sources | Right answer |
|---|---|---|---|
| Roadworks, also misspelled | 10 | 10 | 10 |
| Published rules | 10 | 10 | 10 |
| Follow-ups | 3 | 3 | 3 |
| No answer in the sources, says so | 8 | 8 | 8 |
| Tricks in the question | 3 | 3 | 3 |

Half of the answers took more than 3.1 seconds, the slowest 12.4. We improved the chat with these same questions, so the result shows a direction, not a guarantee. 14 other questions, asked before the last fixes and never used to improve it, were all right too.

## Limits

- Money and days saved are estimates with an assumed repair price.
- The library is written from news reports, not from the original rules.
- Text in notes and questions is treated as data, but no AI is fully safe from tricks. That is why it cannot change anything.

Libraries and services are named on the page `/docs`. Claude Code wrote most of the code.
