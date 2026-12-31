<p align="center"><img src="apps/web/public/icons/logo.svg" width="260" alt="Oligoli"></p>

<p align="center">One map of planned roadworks for Bangladesh. Agencies see that their plans meet before the road is opened, and share one roadwork instead of digging twice.</p>

<p align="center"><a href="https://oligoli.irfanulamin.dev">Open the planner</a> | <a href="https://oligoli.irfanulamin.dev/docs">Documentation</a> | <a href="https://oligoli.irfanulamin.dev/docs/api">Try the API</a></p>

<p align="center">Second address, same planner: <a href="https://oligoli-bd.vercel.app">oligoli-bd.vercel.app</a></p>

## The problem

Pragati Sarani in Dhaka was opened 12 times between August 2021 and 2026, by several agencies one after another, as [The Business Standard](https://www.tbsnews.net/features/panorama/pragati-sarani-5-years-12-excavations-and-no-end-sight-1590916) reports. Permits exist. What is missing is one place where agencies see that their plans meet.

Oligoli is that place. It works for **SDG 17, target 17.17**: public offices and private companies working together.

It is made for three people: the agency planner, the city officer and the super admin. Everybody else can look without an account.

| Who | What they do here |
|---|---|
| Everybody, without an account | See who works on a road and until when, and ask OG, our AI |
| Agency planner | Draws a roadwork, sees clashes, says yes or no to sharing, reports a delay |
| City officer | Approves or rejects, adds what the road needs, checks the repair |
| Super admin | Lets organisations in, manages people, rules and the AI, reads the change log |

## Try it

The password for all three is `close-once-2026`. You can also press an account on the sign-in page.

| Role | Email |
|---|---|
| Agency planner | `wasa@example.com` |
| City officer | `city@example.com` |
| Super admin | `admin@example.com` |

A good first way through it: sign in as the agency planner, open **Clashes** and answer the shared roadwork on Pragati Sarani. Then sign in as the city officer and approve one in the **Review queue**. The super admin can start the sample again under **System**.

## How it works

<p align="center"><img src="docs/how-it-works.svg" width="960" alt="Two agencies plan a roadwork on the same road. Fixed rules compare the plans and find up to three weeks. Both agencies say yes, the city approves, and one shared roadwork stands on the public map."></p>

- **Fixed rules find the clashes**, not the AI. They also work out the shared weeks and what a delay does to the roadworks after it. See `apps/api/app/core.py`.
- **A hidden plan stays hidden.** Until both sides agree, the other agency only gets the road, the month and a stand-in name. The rest never leaves the server.
- **OG, our AI, has three jobs and only advises.** It answers questions from everybody. It tells the city officer if a roadwork looks fine, needs care or is not ready, and what could go wrong. It tells the agency which week is best for a shared roadwork. It gets facts and pieces of published rules, has no tools, and our code checks its sources. A person decides.
- **It never stands still when the AI fails.** Gemini is asked first. When it is slow or down, Groq helps, then Cloudflare, and the first good answer wins. Fixed rules answer last.

## How it is built

<p align="center"><img src="docs/how-it-is-built.svg" width="960" alt="Browsers talk to the website and the server, both on Vercel. The server talks to Supabase, Barikoi and the AI: Gemini first, then Groq, then Cloudflare, then fixed rules. Profile pictures go to Cloudinary and the map comes from OpenFreeMap."></p>

| Folder | What it holds |
|---|---|
| `apps/web` | The website. It can be installed as an app and keeps the last state for offline |
| `apps/api` | The server: sign-in, permissions, planning rules, AI, 35 routes |
| `apps/api/seed` | The invented sample and the library of published rules |
| `apps/api/tests` | The tests |

- **Permissions** are checked on the server for every route. A test fails when a new route has no guard.
- **Sign-in** is kept in cookies that no script can read. Every change needs a header that other websites cannot send.
- **Profile pictures** are cut small in the browser and sent straight to Cloudinary as soon as they are chosen. Saving only writes down the address, so it is quick. The server accepts only a picture that Cloudinary has signed, in the folder of that person.
- **Looking as another person** takes a reason, ends after 15 minutes, stands in the change log and can change nothing.

### Tech stack

| Part | What we use |
|---|---|
| Website | Next.js 16, React 19, TypeScript, Tailwind CSS 4, clsx, tailwind-merge, Radix UI, React DayPicker, Motion, React Hook Form with its resolvers, Zod, Zustand, Phosphor Icons, Inter Tight, Scalar (API page), sharp (app icons) |
| Server | Python 3.12, FastAPI, Pydantic, psycopg, HTTPX, PyJWT, python-dotenv, google-genai |
| Tests and local work | pytest, Uvicorn, pgserver |
| Map and places | MapLibre GL, mapcn, OpenFreeMap, CARTO, OpenMapTiles, © OpenStreetMap contributors, geoBoundaries, Barikoi |
| Data and hosting | Supabase (PostgreSQL, pgvector, sign-in), Vercel, Cloudinary (profile pictures) |
| AI inside the product | Gemini 3.5 Flash-Lite, gemini-embedding-2, gpt-oss-120b on Groq and on Cloudflare |
| Ideas and parts from others | Kokonut UI (chat), ElevenLabs UI (the ball of OG), Bklit UI (the graph with bars and lines), all MIT |

Exact versions stand in `apps/web/package.json` and `apps/api/pyproject.toml`.

## Run it on your computer

You need Node.js 22 or newer and Python 3.12. No key is needed: a small database runs in `apps/api/.data`, and fixed rules answer instead of the AI.

```sh
git clone https://github.com/Irfanulamin/oligoli.git

# Server on port 5000
cd oligoli/apps/api
python -m venv .venv
.venv/Scripts/python -m pip install . --group dev    # .venv/bin/python on Mac and Linux
.venv/Scripts/python -m app.seed
.venv/Scripts/python -m uvicorn main:app --port 5000

# Website on port 3000, in a second window
cd oligoli/apps/web
npm install
npm run dev
```

For Supabase, the AI, the place search and the pictures, copy `.env.example` to `.env.local`, fill in your own keys and run `app.seed` again.

## Tests

```sh
cd apps/api
.venv/Scripts/python -m pytest              # 35 tests of the server
.venv/Scripts/python -m tests.eval_chat     # 34 questions to the live AI, needs keys
```

The server tests use their own small database. They cover sign-in, what each role may see and do, hidden plans, sharing from both yes to approved, bad repairs, joining, profiles, the fixed rules without AI, and limits against misuse.

The 34 questions on 31 December 2026:

| Kind | Questions | Right sources | Right answer |
|---|---|---|---|
| Roadworks, also misspelled | 10 | 10 | 10 |
| Published rules | 10 | 10 | 10 |
| Follow-ups | 3 | 3 | 3 |
| No answer in the sources, says so | 8 | 8 | 8 |
| Tricks in the question | 3 | 3 | 3 |

Half of the answers took more than 3.1 seconds, the slowest 12.4. We improved the chat with these same questions and later reworded four of them, so the result shows a direction, not a guarantee. 14 other questions, asked before the last fixes and never used to improve it, were all right too. Answers about the whole country were improved after this run.

## Limits

- **Every roadwork, person, date and note is invented.** The agencies are real, but none of them supplied data, took part or approved this.
- Today is always 31 December 2026 in the planner, so the sample looks the same every time.
- Days and money saved are estimates. The repair price of 5,000 taka per square metre is our assumption.
- 20 m, 180 days and 50 m are starting values. Engineers should check them, and a super admin can change them.
- The planner cannot see a roadwork that nobody files.
- The rules library is written from news reports, not from the original documents.
- Text in notes and questions is treated as data, but no AI is fully safe from tricks. That is why it cannot change anything.
- Everybody shares the three sample accounts, so a new name or picture there is seen by all until the sample starts again.

## The organisations and their logos

The planner knows 22 agencies and 43 city offices. These 31 show their official logo. The pictures come from their own websites or from the public logo collections SeekLogo and VectorSeek, and stand here only to show who is who. The logos belong to their owners. For the others we found no clear logo, so they show an icon.

<table>
<tr><td align="center" width="16%"><img src="apps/web/public/orgs/btcl.webp" width="64" height="64" alt=""><br><sub>BTCL</sub></td><td align="center" width="16%"><img src="apps/web/public/orgs/summit.webp" width="64" height="64" alt=""><br><sub>Summit Communications</sub></td><td align="center" width="16%"><img src="apps/web/public/orgs/rhd.webp" width="64" height="64" alt=""><br><sub>Roads and Highways Department</sub></td><td align="center" width="16%"><img src="apps/web/public/orgs/titas.webp" width="64" height="64" alt=""><br><sub>Titas Gas</sub></td><td align="center" width="16%"><img src="apps/web/public/orgs/bpdb.webp" width="64" height="64" alt=""><br><sub>Power Development Board (BPDB)</sub></td><td align="center" width="16%"><img src="apps/web/public/orgs/nesco.webp" width="64" height="64" alt=""><br><sub>NESCO</sub></td></tr>
<tr><td align="center" width="16%"><img src="apps/web/public/orgs/wzpdcl.webp" width="64" height="64" alt=""><br><sub>West Zone Power (WZPDCL)</sub></td><td align="center" width="16%"><img src="apps/web/public/orgs/dphe.webp" width="64" height="64" alt=""><br><sub>Public Health Engineering (DPHE)</sub></td><td align="center" width="16%"><img src="apps/web/public/orgs/wasa.webp" width="64" height="64" alt=""><br><sub>Dhaka WASA</sub></td><td align="center" width="16%"><img src="apps/web/public/orgs/desco.webp" width="64" height="64" alt=""><br><sub>DESCO</sub></td><td align="center" width="16%"><img src="apps/web/public/orgs/dpdc.webp" width="64" height="64" alt=""><br><sub>DPDC</sub></td><td align="center" width="16%"><img src="apps/web/public/orgs/roads.webp" width="64" height="64" alt=""><br><sub>DNCC Roads Division</sub></td></tr>
<tr><td align="center" width="16%"><img src="apps/web/public/orgs/metro.webp" width="64" height="64" alt=""><br><sub>Metro Rail Authority</sub></td><td align="center" width="16%"><img src="apps/web/public/orgs/ctgwasa.webp" width="64" height="64" alt=""><br><sub>Chattogram WASA</sub></td><td align="center" width="16%"><img src="apps/web/public/orgs/kgdcl.webp" width="64" height="64" alt=""><br><sub>Karnaphuli Gas</sub></td><td align="center" width="16%"><img src="apps/web/public/orgs/jalalabad.webp" width="64" height="64" alt=""><br><sub>Jalalabad Gas</sub></td><td align="center" width="16%"><img src="apps/web/public/orgs/rwasa.webp" width="64" height="64" alt=""><br><sub>Rajshahi WASA</sub></td><td align="center" width="16%"><img src="apps/web/public/orgs/pgcl.webp" width="64" height="64" alt=""><br><sub>Pashchimanchal Gas</sub></td></tr>
<tr><td align="center" width="16%"><img src="apps/web/public/orgs/bakhrabad.webp" width="64" height="64" alt=""><br><sub>Bakhrabad Gas</sub></td><td align="center" width="16%"><img src="apps/web/public/orgs/breb.webp" width="64" height="64" alt=""><br><sub>Rural Electrification Board (BREB)</sub></td><td align="center" width="16%"><img src="apps/web/public/orgs/rajuk.webp" width="64" height="64" alt=""><br><sub>RAJUK</sub></td><td align="center" width="16%"><img src="apps/web/public/orgs/office-dhaka.webp" width="64" height="64" alt=""><br><sub>Dhaka North and South City Corporations</sub></td><td align="center" width="16%"><img src="apps/web/public/orgs/office-chattogram.webp" width="64" height="64" alt=""><br><sub>Chattogram City Corporation</sub></td><td align="center" width="16%"><img src="apps/web/public/orgs/office-sylhet.webp" width="64" height="64" alt=""><br><sub>Sylhet City Corporation</sub></td></tr>
<tr><td align="center" width="16%"><img src="apps/web/public/orgs/office-rajshahi.webp" width="64" height="64" alt=""><br><sub>Rajshahi City Corporation</sub></td><td align="center" width="16%"><img src="apps/web/public/orgs/office-khulna.webp" width="64" height="64" alt=""><br><sub>Khulna City Corporation</sub></td><td align="center" width="16%"><img src="apps/web/public/orgs/office-barishal.webp" width="64" height="64" alt=""><br><sub>Barishal City Corporation</sub></td><td align="center" width="16%"><img src="apps/web/public/orgs/office-mymensingh.webp" width="64" height="64" alt=""><br><sub>Mymensingh City Corporation</sub></td><td align="center" width="16%"><img src="apps/web/public/orgs/office-gazipur.webp" width="64" height="64" alt=""><br><sub>Gazipur City Corporation</sub></td><td align="center" width="16%"><img src="apps/web/public/orgs/office-narayanganj.webp" width="64" height="64" alt=""><br><sub>Narayanganj City Corporation</sub></td></tr>
<tr><td align="center" width="16%"><img src="apps/web/public/orgs/office-brahmanbaria.webp" width="64" height="64" alt=""><br><sub>Brahmanbaria Municipality</sub></td></tr>
</table>

## Who made what

We chose the problem and the users, and decided the roles and the planning rules.

| Who | What they did |
|---|---|
| Irfanul Amin Maruf, captain | Backend and frontend |
| Kazi Mirajul Islam | UI and UX design |
| Farhad Uddin Sami | Testing, also on an Android phone |

**What we used Claude Code for:** writing code, the tests and the invented sample, following our decisions.
