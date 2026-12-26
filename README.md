# attendex.

A production-ready smart attendance companion for college students — track subjects, log classes, watch your percentage, and know exactly how many classes you can miss before dropping below your target.

Built with **React 19 + Vite + Tailwind CSS v4** and **Supabase** (Auth + Postgres), with a zero-setup **demo mode** that works offline in `localStorage`.

## Features

### Core
- **Dashboard** — overall attendance ring, present/late/absent counts, "classes you can miss" and "must attend" indicators, attention alerts
- **Quick mark** — log Present / Late / Absent for one subject or all subjects in one atomic batch
- **Subjects** — add subjects with code, teacher, room, and color; per-subject percentages, progress bars, and one-tap today marking with delete confirmation
- **Timetable** — weekly schedule with room and teacher info, current-day highlight, "Up next" card with one-tap check-in
- **Analytics** — subject breakdown with target marker, daily trend chart, interactive what-if threshold calculator
- **Settings** — configurable attendance target (default 75%), demo data reset, JSON backup/restore, cache control, session management
- **PWA** — installable to your home screen with WebP icons

### Student-friendly extras
- **Up next** — shows your next class today from the timetable with a one-tap "Mark present" button
- **Leave planner** — simulate upcoming classes you plan to skip and see your projected percentage before taking leave
- **Clean streak** — consecutive days with no absence
- **Subject search & history search** — debounced filtering by name, code, status, or date
- **CSV export** — export attendance logs (filtered or complete) for college submissions
- **JSON backup & restore** — portable backup of local/demo data with validation
- **Offline indicator**, **skeleton loaders**, **empty states**, and **optimistic updates with rollback**

## Run locally

```bash
npm install
npm run dev
```

Open the URL Vite prints. If Supabase keys are not set, the app starts directly in demo mode with seeded sample data saved in `localStorage`.

### Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Vite dev server |
| `npm run build` | Production build + Brotli/gzip pre-compression of assets |
| `npm run preview` | Serve the production build locally |
| `npm test -- --run` | Run unit + integration test suite (Vitest + Testing Library) |
| `DATABASE_URL=... node scripts/backup.mjs [dir]` | Dump Postgres with `pg_dump` and keep 14 backups |

## Connect Supabase (real login + cloud sync)

1. Create a free project at [supabase.com](https://supabase.com).
2. In **SQL Editor → New query**, paste and run [`supabase/schema.sql`](supabase/schema.sql). It creates `subjects`, `attendance_entries`, `timetable`, indexes, `updated_at` triggers, an aggregation RPC (`attendex_summary`), and strict row-level security policies.
   - Re-running the SQL is safe (idempotent).
   - Composite foreign keys `(subject_id, user_id) → subjects(id, user_id)` stop a user from attaching entries/class slots to another user's subject.
   - `unique (user_id, subject_id, date)` makes attendance writes idempotent.
3. In **Project Settings → API**, copy the Project URL and **anon public** key. Never use the `service_role` key in the frontend.
4. Copy `.env.example` to `.env` and fill in:

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
```

5. Restart `npm run dev` and create an account. Enable Email auth in **Authentication → Providers** if needed (enabled by default). To allow sign-up without email confirmation, disable **Confirm email** in Authentication → Providers → Email.

## Build & deploy

```bash
npm run build
```

Deploy `dist/` to **Vercel** (`vercel.json`) or **Netlify** (`netlify.toml`). Both configs set security headers (CSP, HSTS, X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Permissions-Policy) and immutable caching for `/assets/*`. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` as environment variables on your host.

`public/health.txt` (`ok`) can be used as a health-check endpoint. The build plugin emits `.br` and `.gz` pre-compressed copies of static assets; configure your CDN/edge to serve them with `Content-Encoding: br` / `gzip` when `Accept-Encoding` matches (Vercel and Netlify also compress responses automatically).

### CI/CD

- `.github/workflows/ci.yml` runs on pushes and PRs to `main`: `npm ci`, `node --check scripts/backup.mjs`, `npm test -- --run`, `npm run build`, and a secret scan.
- `.github/workflows/backup.yml` runs weekly (Sunday 03:00 UTC) or via manual dispatch. Add a `DATABASE_URL` repository secret to enable it; artifacts are retained 30 days.

## Maintenance & operations

- **Backups:** Supabase automatically backs up hosted databases (point-in-time recovery on paid plans). For self-hosted Postgres or portable dumps, run `scripts/backup.mjs` with `DATABASE_URL` (requires `pg_dump`). Restore with `pg_restore --clean --no-owner --no-acl -d "$DATABASE_URL" attendex-<timestamp>.dump`. Demo-mode users can export/restore JSON from Settings.
- **Monitoring:** Structured JSON logs (`ts`, `level`, `service`, `rid`, `msg`) are emitted by `src/lib/logger.js` with secret redaction. `src/lib/metrics.js` emits W3C Trace Context spans and tracks rolling P50/P95/P99 query latency (visible in Settings → Performance); slow queries above 4000 ms emit warnings. Wire `setLogSink()` to your observability collector for centralized logging.
- **Reliability:** Requests have 12 s timeouts, bounded retries for transient failures only, and a circuit breaker that fails fast during outages. Failed mutations roll back optimistic UI state.
- **Security:** Only the anon key is bundled (never `service_role`); RLS enforces per-user ownership on every table; inputs are length-validated client-side and via SQL `CHECK` constraints; `detectSessionInUrl` is disabled. Password hashing (bcrypt via Supabase Auth GoTrue) and rate limiting are handled server-side by Supabase; add an edge WAF/CDN rate limit for production abuse protection.

## Project structure

```
src/
├── App.jsx                     # auth gate, data loading, optimistic mutations, toasts
├── components/
│   ├── Analytics.jsx           # breakdown, trend, what-if calculator
│   ├── AttendancePlanner.jsx   # leave simulator
│   ├── AuthScreen.jsx          # sign in/up + demo entry + input validation
│   ├── ConfirmDialog.jsx       # accessible confirmation modal
│   ├── Dashboard.jsx           # hero, quick mark, subject overview
│   ├── EmptyState.jsx          # contextual empty states
│   ├── ErrorBoundary.jsx       # crash fallback
│   ├── HistoryPanel.jsx        # debounced search, pagination, CSV export
│   ├── Layout.jsx              # responsive nav
│   ├── NextClassCard.jsx       # up-next timetable widget
│   ├── ProgressRing.jsx
│   ├── Settings.jsx            # target, backups, cache, latency, PWA
│   ├── Skeleton.jsx            # layout-matched loading skeletons
│   └── Subjects.jsx / Timetable.jsx
├── lib/
│   ├── attendance.js           # pure attendance math, streak, CSV
│   ├── cache.js                # bounded TTL cache + persisted snapshot
│   ├── hooks.js                # useDebounce, useOnlineStatus
│   ├── http.js                 # timeouts, circuit breaker, retry
│   ├── logger.js               # structured redacted logging
│   ├── metrics.js              # W3C trace spans, P50/P95/P99 latency
│   ├── safeStorage.js          # throw-safe localStorage + redaction
│   ├── store.js                # Supabase + demo data layer
│   └── supabase.js             # client + resilient query runner
├── data/demo.js                # seeded demo data
└── test/                       # unit + integration tests
supabase/schema.sql             # tables, indexes, triggers, RLS, RPC
scripts/backup.mjs              # automated Postgres dump with retention
public/                         # favicon.svg, WebP icons, manifest, health.txt
```
