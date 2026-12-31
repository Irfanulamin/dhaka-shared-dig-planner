# Oligoli, the plan

What we set out to build, and what stands now. This file was the first plan. On 31 December 2026 it was brought in line with the finished planner. How to run it stands in `README.md`, the pictures in `/docs`.

Goal: SDG 17, target 17.17, public offices and private companies working together.

## 1. Problem

- Agencies open the same road one after another, often soon after it was repaired. Pragati Sarani was opened 12 times in about five years by DESCO (5), Power Grid (2), Dhaka WASA (2), metro rail (2) and DPDC (1). [1]
- A one-stop cell for roadworks has existed since 2003, so permission is not the gap. [2] Agencies have no shared live view of each other's plans.
- In September 2026 a home ministry meeting told agencies to coordinate their schedules. The report describes submitted schedules and a meeting every 15 days, and no digital system. [3]

| Why it fails, say officials and experts [4] | Our answer |
|---|---|
| One agency overruns and holds up the next | A delay moves the roadworks after it, and everybody concerned sees it |
| Agencies keep future plans to themselves | A clash check that hides the other side until both agree |
| Separate budgets and responsibilities | One shared roadwork with its own dates for each crew |

We never claim that Dhaka has no coordination, because the cell exists.

## 2. What changed on the way

| First plan | Now | Why |
|---|---|---|
| Dhaka only | All 64 districts, with 43 city offices | The problem is the same everywhere |
| Five kinds of users, one of them an NGO | Visitor, agency planner, city officer, super admin | The city knows the schools and hospitals on its roads, so it writes the notes |
| Bangla and English | English only | Time |
| Own page for each road | One live map with a card for each roadwork | One place to look |
| PostGIS | Distances in our own code | Small enough, and easy to test |
| Playwright tests | Tests of the server and 34 questions to the AI | The rules and permissions matter most |
| Notices written by the AI | A list of what changed for each role | Nobody has to trust a text |

## 3. Who may do what

| Action | Visitor | Agency | City | Super admin |
|---|---|---|---|---|
| See approved, open and finished roadworks, ask OG | Yes | Yes | Yes | Yes |
| See plans that wait for approval | No | Own | All | All |
| Plan a roadwork, start it, report a delay | No | Own | No | No |
| Say yes or no to sharing | No | Own | No | No |
| Approve, reject, check the repair, add what the road needs | No | No | Own area | No |
| Change the own name and picture | No | Yes | Yes | Yes |
| Read the change log | No | Own | Roadworks | All |
| Organisations, people, rules, AI | No | No | No | Yes |

The server checks every request. Hiding a button is not enough.

## 4. Pages

| For | Pages |
|---|---|
| Everybody | `/`, `/map`, `/ask`, `/join`, `/docs`, `/docs/api`, `/login` |
| Agency | `/agency`, `/agency/roadworks`, `/agency/roadworks/new`, `/agency/clashes`, `/agency/merges/[id]`, `/agency/profile` |
| City | `/city`, `/city/queue`, `/city/map`, `/city/profile` |
| Super admin | `/admin`, `/admin/roadworks`, `/admin/map`, `/admin/requests`, `/admin/users`, `/admin/orgs`, `/admin/rules`, `/admin/ai`, `/admin/log`, `/admin/system`, `/admin/profile` |

## 5. The life of a roadwork

`draft` → `in_review` → `approved` → `working` → `restored` → `closed`, or `rejected` or `cancelled`.

- Late is a mark, not a status: today is past the end and the road is not restored.
- A restored road goes back to `working` when the city finds the repair bad.
- An approved roadwork goes back to `in_review` when a delay pushes it past its last possible day or into a time without roadworks.
- Everybody sees only `approved`, `working`, `restored` and `closed`.

## 6. The fixed rules, without AI

A super admin can change them. They are starting values, and engineers should check them.

| Rule | Value |
|---|---|
| `clash_distance_m` | 20 |
| `min_gap_days` | 180 |
| `min_shared_length_m` | 50 |
| `handover_days` | 2 |
| `max_length_m` | 5,000 |
| `repair_rate_bdt_per_m2` | 5,000, our assumption |
| `no_work_periods` | Both Eids, monsoon, Durga Puja |

**Clash:** two roadworks in one district, at most 20 m apart, with fewer than 180 days between them, and not in the same shared roadwork. With 50 m or more in common it is high, below that low.

**Shared weeks:** try every start week, drop what breaks a limit, score the rest by days and money saved minus days moved and conflicts with notes, and keep the best three. The deepest line goes first, the road surface last.

**Savings, always called estimates:** days are the sum of the single roadworks minus the shared one. Money is shared length × smallest width × (number of roadworks - 1) × repair price.

**Delay:** a later roadwork that would start too early moves to the next day and keeps its length, and so on down the line.

**Hidden plans:** before both agree, the server sends only the road, the month, the shared length and a stand-in name.

## 7. AI

Code finds the facts, the AI advises, a person decides.

| Part | What it does | When no AI answers |
|---|---|---|
| Ask OG | Answers from public roadworks and published rules, with sources | Writes the answer from its own numbers and shows the matching roadworks |
| What could go wrong | Risks of one roadwork for the city officer | The fixed rules name them |
| Compare the weeks | Advice on the weeks of a shared roadwork | The best score, with its reasons |

- It has no tools and changes nothing. It never works out a distance, a date or money.
- Every answer is checked: its form, its numbers and its sources.
- Notes and questions are data, never orders.
- Order: Gemini, Groq, Cloudflare, fixed rules. Answers are saved and used again.

## 8. Stack

Next.js and FastAPI in one repository and one Vercel project, Supabase for data and sign-in, Cloudinary for profile pictures, MapLibre with OpenFreeMap for the map, Barikoi for places. The browser talks to our server, never to the database.

## 9. Sample

363 invented roadworks and 56 notes, for 22 agencies and 43 city offices. The agencies are real and 31 organisations show their official logo, but none of them took part. No phone number, identity number or private record of anybody.

## 10. How it could start

- **Why agencies would use it:** filing a plan becomes part of the permit that the city already gives.
- **Who runs it:** the one-stop cell of the city corporation.
- **Who could pay:** a small share of the road-cutting fees. This is our proposal.
- **First step:** one zone and a few agencies, then more.

## 11. What comes next

1. Talk to one city office and two agencies, and correct the rules with their engineers.
2. Bangla on every page.
3. Photos of the road before and after a roadwork. The server has it, the pages do not yet.
4. Original permit rules in the library instead of news reports.
5. Messages by email or SMS when a plan meets another one.

## Sources

1. [The Business Standard: Pragati Sarani, 12 excavations](https://www.tbsnews.net/features/panorama/pragati-sarani-5-years-12-excavations-and-no-end-sight-1590916)
2. [Dhaka Tribune: Why Dhaka keeps digging up the same roads](https://www.dhakatribune.com/opinion/op-ed/426754/why-dhaka-keeps-digging-up-the-same-roads)
3. [The Daily Star: No more road digging in Dhaka during monsoon](https://www.thedailystar.net/news/bangladesh/news/no-more-road-digging-dhaka-during-monsoon-4275921)
4. [Dhaka Tribune: Poor planning, lack of coordination](https://www.dhakatribune.com/bangladesh/dhaka/425293/poor-planning-lack-of-coordination-behind-dhaka%E2%80%99s)
