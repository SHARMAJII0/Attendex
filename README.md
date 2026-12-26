# attendex.

A smart attendance companion for college students — track subjects, log classes, watch your percentage, and know exactly how many classes you can miss before dropping below your target.

Built with **React + Vite + Tailwind CSS v4** and **Supabase** (Auth + Postgres), with a ready-to-use **demo mode** that works with zero setup.

## Features

- **Dashboard** — overall attendance ring, present/late/absent counts, and a "how many classes can I miss?" indicator
- **Quick mark** — log Present / Late / Absent for one subject or all subjects in one tap
- **Subjects** — add subjects with code, teacher, room, and color; per-subject percentages, progress bars, and one-tap today marking
- **Timetable** — weekly schedule with room and teacher info, highlighted current day
- **Analytics** — subject breakdown with a target marker, daily trend chart, and an interactive what-if threshold calculator
- **Settings** — configurable attendance target (default 75%), demo data reset, session management
- **PWA** — installable to your home screen
- **Dark UI** with orange accent, responsive layout (sidebar on desktop, bottom nav on mobile)

## Run locally

```bash
npm install
npm run dev
```

Open the URL Vite prints. Click **Explore demo mode** to try it with seeded sample data (saved in `localStorage`).

## Connect Supabase (real login + cloud sync)

1. Create a free project at [supabase.com](https://supabase.com).
2. In **SQL Editor → New query**, paste and run [`supabase/schema.sql`](supabase/schema.sql). This creates `subjects`, `attendance_entries`, `timetable`, and row-level security policies so each user only sees their own data.
3. In **Project Settings → API**, copy the Project URL and anon public key.
4. Copy `.env.example` to `.env` and fill in:

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
```

5. Restart `npm run dev` and create an account. Enable Email auth in **Authentication → Providers** if needed (enabled by default).

## Build & deploy

```bash
npm run build
```

Deploy the `dist/` folder to Vercel, Netlify, or GitHub Pages. Remember to set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` as environment variables on your host.

## Project structure

```
src/
├── App.jsx                 # auth gate, routing, data loading, toasts
├── components/             # AuthScreen, Layout, Dashboard, Subjects, Timetable, Analytics, Settings
├── lib/
│   ├── attendance.js       # percentage, canMiss, mustAttend calculations
│   ├── store.js            # Supabase + demo/localStorage data layer
│   └── supabase.js         # Supabase client
├── data/demo.js            # seeded demo subjects, logs, timetable
└── index.css               # Tailwind + theme
supabase/schema.sql         # tables + RLS policies
```
