# 🚆 RailPulse

**When will my train *really* reach my station, and who says so?**

Indian Railways passengers rarely know when a delayed train will actually arrive: a delay at one station ripples down the route, and trains also win time back where the timetable has slack. The person who knows best is the crew on the train. RailPulse gives the **train operator** a one-tap app to record arrivals and departures and to correct upcoming times. A **cascade engine** instantly recalculates every later station, and **passengers** see it live. **Nothing is ever overwritten**: every change is kept with who, what, when and why.

> Where Is My Train tells you where the train is. RailPulse tells you when it will reach *your* station, why, and who said so. And every update teaches the system the real running times.

## Elevator pitch
Every day, millions of Indian Railways passengers wait without knowing when their train will really reach their station: a delay at Agra may ripple to Nagpur, or be won back where the timetable has spare time. The person who knows best is the crew on the train. **RailPulse gives the train manager a one-tap app** to record arrivals and departures and correct upcoming times. A **cascade engine** recalculates every later station instantly, including time the train can make up, and **passengers see it live, no account needed**. Every change is kept forever with who made it and why, which builds trust today and a dataset for predicting delays tomorrow.

| | |
|---|---|
| **Problem** | Arrival times can't be trusted; delays cascade or recover unpredictably; crew knowledge ("this section always runs faster") is never captured. |
| **Personas** | Train manager (writes, on a moving train, needs speed) · passenger (reads, wants "when at *my* station?"). |
| **Solution** | Crew-reported milestones + slack-aware cascade engine + next-station check + live passenger view + append-only trail. |
| **Why now** | The crew is the most trusted source and already knows; every update becomes training data for real prediction. |
| **Metrics** | ETA error 60 min before arrival · time from tap to passenger screen (< 10 s) · operator taps per station (≤ 2). |

## Live demo
- App: **https://rail-pulse-lilac.vercel.app** (Vercel, Singapore region · Neon Postgres, Singapore)
- Demo password for all accounts: `railpulse123`

| Role | Email | Can do |
|---|---|---|
| Passenger | `passenger@railpulse.demo` | Read-only (reading also works **without any account**: "Continue without an account") |
| Train manager, 12722 Dakshin Express | `op.dakshin@railpulse.demo` | Update **only** 12722 |
| Train manager, 12951 Mumbai Rajdhani | `op.rajdhani@railpulse.demo` | Update **only** 12951 |
| Train manager, 12105 Vidarbha Express | `op.vidarbha@railpulse.demo` | Update **only** 12105 |
| Admin | `admin@railpulse.demo` | Update any train, reset demo |

**Best demo:** open two windows side by side (or one normal and one private window). Log in as `op.dakshin` on the left and as `passenger` on the right (open 12722). Tap **Arrived at Agra** (you get 5 seconds to **Undo**), then **Departed from Agra**. A **next station check** appears ("Expected arrival at Jhansi 00:54 · Looks right / Change"). Press **Change**, or tap any upcoming time ("Arrives" / "Leaves" tiles) and choose **Change this time** for the Jhansi arrival with a reason and watch the impact preview:
- **+20 min**: Jhansi and Itarsi change; Nagpur stays on time. The timetable has spare time before Nagpur, so the train makes it up (the preview says so).
- **+60 min**: the delay cascades: Nagpur is **likely about 33 min late, best case 11**. The likely time uses how late trains really ran on each section before; the best case assumes every spare minute is won back. By Ballarshah it is almost gone (Chandrapur → Ballarshah is scheduled 33 min but late trains need about 15).

Within ~5 seconds the passenger screen shows the new times, the reason, and the history of every change (tap a station: timeline plus a plan-vs-actual chart). Passengers are asked for their station first. The **Route** panel shows every station in one look: scheduled vs expected/actual arrival and departure (green on time, amber/red late), the track filled up to the train, the train drawn at its station or between two, and how many minutes of spare time each section has (e.g. Chandrapur → Ballarshah: 20 min).

> Journeys are created relative to the time of the last reset. If nobody has recorded anything for 60 minutes, the next visit starts fresh journeys automatically (old journeys are archived, never deleted, and become read-only). You can also press **Reset demo journeys** as an operator or admin at any time.

**Design.** Built to look like the railway it serves: Indian Railways navy, yellow station nameboards with Hindi and English names, a platform-style display board for each station, and signal-lamp colours for lateness everywhere (green on time, yellow up to 15 min late, red beyond). Big condensed numerals for times, one big button for the crew, and a route strip on every train card showing where the train is.

## How it works (one minute)
- **Map:** each train's timetable stores, per section, the *scheduled* and *fastest possible* run, and per station the *scheduled* and *shortest possible* halt. The difference is **slack**: time a late train can win back.
- **Memory:** from earlier journeys of the same train, RailPulse learns the **typical** time each section and halt really takes when the train is running late (median of the latest late runs; on-time runs are ignored because an on-time train has no reason to hurry). Every "Arrived"/"Departed" tap adds to it.
- **Sensor:** the operator records `Arrived` / `Departed` (one tap), or estimates a future time with a reason.
- **Calculator:** after every input, one forward pass recalculates every later station:
  - late → lateness shrinks by the slack while running and at stations (never below on-time). The time shown is the **likely** one (typical figures); the **best case** (fastest figures, every spare minute won back) is shown next to it when it is earlier. Crew estimates are still checked against the fastest figure.
  - early → stays early, but **never leaves a passenger station before its scheduled time**
  - precedence: **actual > crew estimate > calculated > timetable**
  - an estimate that becomes impossible is **flagged for review**, never silently replaced
  - an event that should have happened but wasn't reported is pushed to "now" (**the clock is an input**)
- **Diary:** `run_events` (what people did) and `eta_revisions` (how every expected time changed, and which event caused it) are **append-only, enforced by database triggers**. Corrections are new rows that point to the old one.

Full rules and every edge case: [SPEC.md](SPEC.md).

## Stack
| Part | Tech |
|---|---|
| Backend | Python 3.13, **FastAPI**, SQLAlchemy 2, Pydantic, PyJWT, bcrypt |
| Engine | Pure Python function `recompute(plan, facts, now)`, no I/O, fully unit-tested |
| Database | **PostgreSQL** (Neon) in production, SQLite locally; append-only triggers on history tables |
| Frontend | React 18, Vite, Tailwind CSS 4, React Router 7, lucide icons; polls every 5 s |
| Hosting | **Vercel** (static frontend + FastAPI as a Python serverless function) + **Neon** Postgres |

## What is mocked
- **Timetables** for 3 trains (12722 Dakshin Express, 12951 Mumbai Rajdhani, 12105 Vidarbha Express): realistic, not official.
- **Fastest run / shortest halt** per section: estimates (~90–95% of scheduled, plus known slack such as Chandrapur → Ballarshah: 33 min scheduled, ~10–13 min actual). An actual run faster than our "fastest" is flagged as a learning signal.
- **Past journeys** (10 per train) are **simulated** so the typical section times have something to learn from. They are stored exactly like reported journeys (archived runs with actual times), so in production the history is simply what crews reported.
- **Demo journeys** are created relative to the current time so the demo works at any hour. *Reset demo journeys* archives old runs (never deletes them) and starts new ones. After `DEMO_AUTO_RESET_MINUTES` (default 60, `0` = off) without any recorded activity, the next visit to a train list or station board does this automatically. A unique row in `demo_refreshes` makes sure only one request refreshes, even with several serverless instances.
- **Users** are seeded. Passengers can self-register; operators are created by the railway.
- **Connectivity:** operators are assumed online; an offline queue is future work.

## Run locally
```bash
# backend (SQLite, demo data created automatically)
cd backend
python3.13 -m venv .venv && source .venv/bin/activate
pip install -r requirements-dev.txt
pytest -q                                  # engine, validation and API tests
DATABASE_URL= uvicorn app.main:app --reload --port 8000   # empty DATABASE_URL = local SQLite even if .env points at Neon

# frontend (new terminal)
cd frontend
npm install
npm run dev                                # http://localhost:5173
```

## Deploy (Vercel + Neon)
1. Create a Neon project; copy the **pooled** and **direct** connection strings.
2. Put them in `.env` as `DATABASE_URL` (pooled) and `DATABASE_URL_UNPOOLED` (direct), plus a `JWT_SECRET`.
3. `cd backend && python -m scripts.init_db` creates tables, append-only triggers and demo data in Neon.
4. Import the GitHub repo in Vercel (or run `vercel --prod` from the repo root). Set env vars `DATABASE_URL` (pooled), `JWT_SECRET`, `ENVIRONMENT=production` (optional: `DEMO_AUTO_RESET_MINUTES`). Deploy.
   - After a schema change, run `python -m scripts.init_db` again. It only adds missing tables and never drops data.
   - `vercel.json` builds the frontend, routes `/api/*` to `api/index.py` (FastAPI), and pins the function to `sin1` (Singapore) next to the Neon database (`ap-southeast-1`). Change both together.
   - `.vercelignore` keeps `.env` and local files out of CLI uploads.
   - `"framework": null` in `vercel.json` forces the **Other** preset. Vercel otherwise auto-detects FastAPI and routes every request (including the frontend) to the Python app with the rewritten path, so everything returns 404.

## API (all under `/api`, JWT bearer auth)
| Method | Path | Who |
|---|---|---|
| POST | `/auth/login`, `/auth/register`; GET `/auth/me` | anyone |
| GET | `/runs`, `/runs/{id}`, `/runs/{id}/trail`, `/runs/{id}/stops/{seq}/history?kind=arr` | anyone (no account needed) |
| GET | `/stations?q=`, `/stations/{code}/board` | anyone (no account needed) |
| GET | `/operator/runs` | operator (own) / admin (all) |
| POST | `/operator/runs/{id}/preview` (no write), `/operator/runs/{id}/events` | assigned operator / admin |
| POST | `/admin/demo/reset` | operator / admin |

## Product metrics we would track
- ETA error at 60 minutes before arrival (forecast vs actual)
- Time from operator tap to passenger screen (< 10 s)
- Operator effort: taps per station (target ≤ 2)
- Share of stations with a crew update; share of estimates that needed review

## Roadmap
Offline queue for operators · passenger notifications ("your train is now 40 min late") · learn by time of day and season, and let typical times also predict delays that grow · station-master persona · cross-train conflicts (platform/track capacity) · GPS/RTIS feed as an extra sensor.
