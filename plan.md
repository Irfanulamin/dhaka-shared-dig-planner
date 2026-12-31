# Oligoli, the shared roadwork planner

> Working title. SDG 17, target 17.17.

Agencies put their planned roadworks on one map. The app finds roadworks that clash, suggests one shared roadwork, and the city corporation approves it. Anyone can open a phone and see why a road is blocked, who is working there and until when.


> **Decided on 30 December 2026, and stronger than the text below:** English only. Three roles instead of four signed-in ones: agency, community group and city. The city takes over everything the super admin did, so `/admin/*` is now `/city/*`. The community group also checks the road after the repair, before the city closes the roadwork. The app can be installed as a PWA. Next.js alone, without FastAPI.
>
> **Decided on 31 December 2026, and stronger than both:** The three roles are agency planner, city officer and super admin. The community group is gone. City officers write the notes about schools and hospitals and check the repair. `/admin/*` is back and holds users, organisations, requests to join, rules, AI, change log and system. The server is FastAPI with Supabase.
>
> **Changed again on 30 December 2026:** there is a server now. FastAPI in Python (`apps/api`) and Next.js (`apps/web`) live in one repository, with Supabase for data and sign-in, Gemini with Groq as backup, and a small library of published rules that the AI may quote. The old page for each road is gone, and the live map shows everything.
>
> **Also decided on 30 December 2026:** the planner is national, not only for Dhaka. It starts with nine cities. Each roadwork belongs to one city, each organisation lists the cities it works in, and only the office of that city may decide about its roadworks.

---

## 1. Problem

- Different agencies open the same Dhaka road separately, often soon after it was repaired.
- Pragati Sarani was dug up 12 times in about five years by five different bodies: DESCO (5), Power Grid (2), Dhaka WASA (2), metro rail (2), DPDC (1). [1]
- A one-stop cell for roadworks has existed since 2003, so permission is not the gap. [2] The gap is that agencies have no shared live view of each other's plans.
- In September 2026, a home ministry meeting told agencies to coordinate their schedules. The report describes submitted schedules and a meeting every 15 days. It mentions no digital system. [3]

**Why coordination fails, according to officials and experts [4]**

| Cause | Our answer |
|---|---|
| One agency overruns and holds up the next | Delay ripple |
| Agencies withhold future plans | Private clash check |
| Separate budgets and responsibilities | Merge plan with each agency's share shown |

**Do not claim:** "Dhaka has no coordination" (the cell exists) or "23 agencies" (no source found).

---

## 2. Users and permissions

| Role | Login | Purpose |
|---|---|---|
| Citizen | No | See what is happening on a road and why |
| Agency planner | Yes | Add roadworks, settle clashes, report delays |
| NGO | Yes | Flag community needs on upcoming roadworks |
| City admin | Yes | Review, merge, approve, reject |
| Super admin | Yes | Manage organisations, users, rules, logs, AI |

| Action | Citizen | Agency | NGO | City admin | Super admin |
|---|---|---|---|---|---|
| View approved and active roadworks | Yes | Yes | Yes | Yes | Yes |
| View unapproved roadworks | No | Own only | Shared for NGO review | All | All |
| Create or edit a roadwork | No | Own drafts | No | No | No |
| Accept or decline a merge | No | Own roadworks | No | No | No |
| Add a community note | No | No | Yes | No | No |
| Approve or reject | No | No | No | Yes | No |
| Report a delay | No | Own roadworks | No | Yes | No |
| Change rules, users, AI settings | No | No | No | No | Yes |
| View audit and AI logs | No | No | No | Yes (read) | Yes |

Every permission is checked on the server. Hiding a button is not enough.

---

## 3. Scope

**Must have**
- Public map with road cards
- Draw and submit a roadwork
- Clash detection
- Merge suggestion with AI explanation
- City admin review and approval
- Delay ripple
- NGO notes
- Super admin: organisations, users, rules, audit log, AI log
- `/docs` page

**Nice to have**
- Roadwork reader (work order text to form)
- Calendar view
- Agency scorecard
- Month planner

**Out of scope**
- Citizen complaints (DNCC's Shobar Dhaka app already takes them)
- Payments, chat, native mobile app
- Live traffic

---

## 4. Pages

### Public (phone first)
| Route | Content |
|---|---|
| `/` | Map with colours for work going on now, planned, late and finished. Search by road. Filter by agency and purpose. |
| `/road/[id]` | Agency, purpose, start and end dates, days late, estimated slowdown, community notes |
| `/ask` | "Why is this road blocked?" in Bangla or English |
| `/docs` | Overview, setup, demo logins, AI and third-party disclosure, simulated data, limitations |
| `/login` | One login page; the role decides where the user lands |

Purpose values: water, sewer, drainage, gas, power, internet, metro, road repair, road safety.

### Agency panel
| Route | Content |
|---|---|
| `/agency` | Own roadworks by status, open clashes, upcoming deadlines |
| `/agency/roadworks/new` | Draw the line; add dates, depth, width, lanes closed, purpose. Clash check runs before submitting. |
| `/agency/clashes` | Clash inbox. Other agency hidden until both accept. |
| `/agency/merges/[id]` | Merge options, schedule, savings, accept or decline |
| `/agency/roadworks/[id]` | Status history, report a delay, mark as restored |

### NGO panel
| Route | Content |
|---|---|
| `/ngo` | Roadworks open for community review |
| `/ngo/roadworks/[id]` | Add a note: school, hospital, market, wheelchair access, event date |

### City admin panel
| Route | Content |
|---|---|
| `/city` | Active roadworks, open clashes, late roadworks, estimated closure days and money saved |
| `/city/queue` | Review queue: Ready, Should merge, Needs fixing |
| `/city/review/[id]` | Roadwork, clashes, NGO notes, AI recommendation; approve, reject or request a merge |
| `/city/map` | All roadworks with a time slider |
| `/city/calendar` | Roadworks by road and week (nice to have) |
| `/city/agencies` | On-time rate, merges accepted (nice to have) |

### Super admin panel
| Route | Content |
|---|---|
| `/admin/orgs` | Agencies, NGOs, city corporations |
| `/admin/users` | Create users, set role, disable access |
| `/admin/rules` | All numbers in section 6 |
| `/admin/audit` | Who changed what, when, before and after |
| `/admin/ai` | Every AI suggestion, the human decision, override reason, usage, on/off switch |

---

## 5. Roadwork lifecycle

`Draft` → `In review` → `Approved` → `Working` → `Restored` → `Closed`

- Other end states: `Rejected`, `Cancelled`
- `Late` is a flag, not a status. It is on when today is past the end date and the roadwork is not restored.
- An approved roadwork returns to `In review` if a delay pushes it past its latest end date or into a time without roadworks.
- Only `Approved`, `Working`, `Restored` and `Closed` roadworks are public.

---

## 6. Core logic (plain code, no AI)

### Rules
All values are starting assumptions. The super admin can edit them.

| Rule | Default |
|---|---|
| `clash_distance_m` | 20 |
| `min_gap_days` | 180 |
| `min_shared_length_m` | 50 |
| `handover_days` | 2 |
| `repair_rate_bdt_per_m2` | Must be set. Use the September 2022 compensation fee notification if you can get it [2]; otherwise label it a placeholder. |
| `no_work_periods` | Monsoon, major holidays |
| `ngo_review_hours` | 72 |

### Clash detection
Two roadworks clash when all of these are true:
1. Neither is a draft, rejected, cancelled or closed.
2. They are not already in the same accepted merge plan.
3. Their lines are within `clash_distance_m` (`ST_DWithin` on geography).
4. `gap_days < min_gap_days`, where `gap_days = max(0, later.start - earlier.end)`.

Severity:
- **High:** shared length is at least `min_shared_length_m`
- **Low:** shorter than that, such as two lines crossing at a junction

For a draft, run the same check against submitted roadworks without saving a clash.

### Merge options
1. Take the clashing roadworks and their `earliest_start` and `latest_end`.
2. Try each possible start week in that range.
3. Drop any schedule that breaks a limit or enters a time without roadworks.
4. Score the rest: closure days saved and money saved, minus days each agency must move and conflicts with NGO notes.
5. Keep the best three. If none are valid, say so and show which date blocks it.

**Work order inside a merge:** deepest line first, shallower lines next, road surface last.

### Savings (always labelled "estimated")
- `separate_days` = sum of each roadwork's duration
- `shared_days` = longest duration + `handover_days` × (number of roadworks - 1)
- `days_saved` = `separate_days` - `shared_days`, never below 0
- `money_saved` = shared length × smallest width × (number of roadworks - 1) × `repair_rate`

### Delay ripple
When a roadwork slips:
1. Move its end date.
2. Go through the later roadworks in the same merge, or on the same stretch, in start-date order.
3. If a roadwork now starts before the previous one ends, move it to the next day and keep its duration.
4. Continue down the chain.
5. If a moved roadwork breaks `latest_end` or enters a time without roadworks, send it back to review.
6. Notify every affected agency and write to the audit log.

### Private clash check
- Before both agencies accept, the API returns only: "Another agency plans work here", the month, and the shared length.
- The server removes the agency name, purpose and exact dates. Never send them and hide them in the browser.
- After both accept, both see the full details. The city admin always sees everything.

### Estimated slowdown
`score = lanes_closed / total_lanes × time_factor`

- `time_factor`: 1.5 at peak hours, 1.0 otherwise (assumption)
- Low below 0.25, Medium 0.25 to 0.5, High above 0.5
- Always show "Estimated from lanes closed". TomTom lists no real-time traffic for Bangladesh [5], so this is not live data.

---

## 7. AI

**Principle: code finds the facts, AI recommends, a human approves.**

| Feature | Input | Output | If AI fails |
|---|---|---|---|
| Queue triage | Roadwork, clashes, missing fields | Ready, Should merge or Needs fixing, with a reason | Rule-based label |
| Merge planner | Three valid options from code | Chosen option, reason, trade-off | Highest-scoring option and a template reason |
| Delay notice | Affected roadworks with old and new dates | Notice in Bangla and English | Template notice |
| Ask box | Question and matching public roadworks | Short answer with roadwork links | Show the matching road cards |
| Roadwork reader (nice to have) | Pasted work order | Form fields to confirm | Manual form |
| Month planner (nice to have) | All movable roadworks in a month | Explanation of the best schedule | Code's schedule without text |

### Merge planner response
```json
{
  "option_id": "B",
  "reason": "string, max 60 words",
  "trade_off": "string, max 30 words",
  "roadwork_ids": ["uuid", "uuid"],
  "confidence": "low | medium | high"
}
```

### Guardrails
- Check every response against a schema. Reject unknown option or roadwork IDs.
- AI never changes a status, date or permission.
- AI never calculates distances, dates or money.
- The ask box only receives public roadworks. If nothing matches, it says so.
- Treat pasted work orders and questions as data, never as instructions.
- Call AI from the server only. The key never reaches the browser.
- Send synthetic data only, since free-tier prompts may be used by the provider.

### Rate limits
Free Gemini limits are low, and published figures disagree.
- Save each answer with a hash of its input, and reuse it.
- Preload answers for the demo data.
- Time out after 10 seconds and use the fallback.
- Limit ask-box requests per visitor.

---

## 8. Stack

| Layer | Choice |
|---|---|
| Front end | Next.js, TypeScript, Tailwind, shadcn/ui |
| Map | MapLibre GL JS, Terra Draw, OpenStreetMap-based tiles |
| Back end | FastAPI, Pydantic |
| Database | PostgreSQL with PostGIS, hosted on Supabase |
| Login | Supabase Auth; FastAPI verifies the token and role |
| AI | Gemini 3.8 Flash, with Flash-Lite as backup |
| Hosting | Vercel |
| Tests | Pytest, Playwright |

**Flow:** browser → Next.js → FastAPI → PostgreSQL. Only FastAPI talks to the database and Gemini.

---

## 9. Database

**organisations:** `id`, `name`, `type` (agency, ngo, city), `is_private`, `active`

**users:** `id`, `auth_id`, `org_id`, `name`, `role`, `active`

**roadworks:** `id`, `org_id`, `title`, `road_name`, `line` (LineString, 4326), `purpose`, `depth_m`, `width_m`, `lanes_closed`, `total_lanes`, `start_date`, `end_date`, `earliest_start`, `latest_end`, `status`, `is_simulated`, `created_by`, `created_at`, `updated_at`

**clashes:** `id`, `roadwork_a_id`, `roadwork_b_id`, `shared_length_m`, `gap_days`, `severity`, `status` (open, merged, dismissed), `created_at`

**merge_plans:** `id`, `options` (JSON), `chosen_option`, `start_date`, `end_date`, `days_saved`, `money_saved`, `status` (proposed, accepted, declined, approved), `created_at`

**merge_members:** `merge_id`, `roadwork_id`, `work_order`, `new_start`, `new_end`, `response` (pending, accepted, declined)

**approvals:** `id`, `roadwork_id`, `merge_id`, `decided_by`, `decision`, `reason`, `created_at`

**delays:** `id`, `roadwork_id`, `reported_by`, `old_end`, `new_end`, `reason`, `created_at`

**ngo_notes:** `id`, `roadwork_id`, `org_id`, `type`, `note`, `avoid_from`, `avoid_to`, `created_at`

**rules:** `key`, `value` (JSON), `updated_by`, `updated_at`

**ai_decisions:** `id`, `feature`, `input_hash`, `model`, `output` (JSON), `used_fallback`, `human_decision`, `override_reason`, `created_at`

**audit_logs:** `id`, `user_id`, `action`, `entity`, `entity_id`, `before` (JSON), `after` (JSON), `created_at`

**notifications:** `id`, `org_id`, `roadwork_id`, `message_en`, `message_bn`, `read_at`, `created_at`

**Indexes:** GiST on `roadworks.line`; B-tree on `roadworks.status`, `roadworks.start_date`, `roadworks.end_date`; unique on the ordered pair (`roadwork_a_id`, `roadwork_b_id`) and on (`feature`, `input_hash`).

---

## 10. API

| Method | Route | Role |
|---|---|---|
| GET | `/api/public/roadworks` | Anyone |
| GET | `/api/public/roadworks/{id}` | Anyone |
| POST | `/api/public/ask` | Anyone, rate limited |
| GET | `/api/roadworks` | Signed in, limited by role |
| POST | `/api/roadworks` | Agency |
| PATCH | `/api/roadworks/{id}` | Agency, own draft |
| POST | `/api/roadworks/check` | Agency |
| POST | `/api/roadworks/{id}/submit` | Agency |
| POST | `/api/roadworks/{id}/status` | Agency, own roadwork: start, restore, cancel |
| POST | `/api/roadworks/{id}/delay` | Agency or city admin |
| POST | `/api/roadworks/{id}/notes` | NGO |
| GET | `/api/clashes` | Agency (hidden details) or city admin |
| POST | `/api/merges` | City admin, or agency from its clash |
| POST | `/api/merges/{id}/respond` | Agency |
| GET | `/api/city/queue` | City admin |
| POST | `/api/city/decisions` | City admin |
| GET | `/api/city/stats` | City admin |
| CRUD | `/api/admin/orgs`, `/users`, `/rules` | Super admin |
| GET | `/api/admin/audit`, `/api/admin/ai` | City admin (read), super admin |

---

## 11. Demo data

- About 30 roadworks across Pragati Sarani, Mirpur, Dhanmondi and Gulshan
- Agencies: Dhaka WASA, Titas, DESCO, DPDC, BTCL, Summit (private fibre, shows the public-private side of 17.17)
- One sample NGO with an invented name, and DNCC as the approver
- Must include: one high clash, one low clash, one accepted merge, one late roadwork, one three-roadwork delay chain, one NGO note
- Every record has `is_simulated = true`, with a visible "Simulated data" label
- No real phone numbers, NIDs or personal records

**Demo logins:** one each for agency (WASA), second agency (Titas), NGO, city admin and super admin. List them in `/docs` and the submission form. Use throwaway passwords.

---

## 12. Design

- Minimal and engineered: neutral background, one accent colour, thin borders, no decoration
- Status colours: working (orange), planned (blue), late (red), finished (green). Always pair colour with a text label or icon.
- Public pages designed at 390 px wide first; panels designed for desktop and usable on a phone
- Every list has loading, empty and error states
- Bangla and English on public pages

---

## 13. Tests

- Clash found at 19 m, not at 21 m
- Clash found at a 179-day gap, not at 180
- Roadworks in the same accepted merge do not clash
- Merge options never enter a time without roadworks
- Savings are never negative
- A delay moves a three-roadwork chain correctly
- A delay past `latest_end` returns the roadwork to review
- An unaccepted clash response contains no agency name, purpose or exact date
- An agency cannot edit another agency's roadwork
- An agency cannot approve anything
- Public routes never return unapproved roadworks
- Invalid AI output triggers the fallback
- End to end: submit → clash → merge → approve → visible on the public map

---

## 14. Security

- Server-side role check on every route
- Validate all input, including line length and that it falls inside Dhaka
- Parameterised queries only
- Rate limit login and the ask box
- Secrets in environment variables; commit only `.env.example`
- Allow requests only from the site's own domain

```
DATABASE_URL=
SUPABASE_URL=
SUPABASE_ANON_KEY=
SUPABASE_JWT_SECRET=
GEMINI_API_KEY=
ALLOWED_ORIGIN=
```

---

## 15. Adoption

- **Why agencies would use it:** filing a plan becomes part of getting the roadwork permit the city corporation already issues.
- **Who runs it:** the city corporation's one-stop cell.
- **Who could fund it:** a small share of the road-cutting fees agencies already pay.
- **How to start:** one zone, a few agencies, then expand.

---

## 16. Rules that affect the product

- New repository, with no code from earlier projects or existing products
- Public HTTPS link that needs no sign-up, plus working logins for every role
- `/docs` page live on the site
- All libraries, APIs, datasets and AI tools listed in both `/docs` and `README.md`, separating what the tools did from what the team built
- Simulated data and features labelled in the demo video and the docs
- No text anywhere that tries to influence the automated evaluation
- No commits after 31 December 2026, 6:00 PM

---

## 17. Known limitations

- All roadwork plans are simulated; no agency has supplied data
- Slowdown is an estimate, not live traffic
- Savings depend on an assumed repair rate and handover time
- Clash distance and gap are assumptions that need checking with engineers
- The app cannot detect roadworks that nobody files

---

## Sources

1. [The Business Standard: Pragati Sarani, 12 excavations](https://www.tbsnews.net/features/panorama/pragati-sarani-5-years-12-excavations-and-no-end-sight-1590916) (credits another outlet's investigation)
2. [Dhaka Tribune: Why Dhaka keeps digging up the same roads](https://www.dhakatribune.com/opinion/op-ed/426754/why-dhaka-keeps-digging-up-the-same-roads)
3. [The Daily Star: No more road digging in Dhaka during monsoon](https://www.thedailystar.net/news/bangladesh/news/no-more-road-digging-dhaka-during-monsoon-4275921)
4. [Dhaka Tribune: Poor planning, lack of coordination](https://www.dhakatribune.com/bangladesh/dhaka/425293/poor-planning-lack-of-coordination-behind-dhaka%E2%80%99s)
5. [TomTom: Market coverage](https://docs.tomtom.com/routing-api/documentation/tomtom-orbis-maps/v3/product-information/market-coverage)
