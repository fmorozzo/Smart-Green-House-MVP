# Smart Greenhouse Web Dashboard

React + Vite + TypeScript dashboard for monitoring one or many greenhouse devices from Supabase.

## MVP features

- global status cards (total devices, dry alerts, active watering, online devices)
- per-device cards (latest moisture, pump state, last watering, last seen)
- simple device filter (all devices or one selected)
- realtime refresh when new measurements/watering events arrive

## Local development

1. Copy env file:

```bash
cp .env.example .env
```

2. Fill `.env` with:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

3. Install and run:

```bash
npm install
npm run dev
```

The app runs on `http://localhost:5173`.

## Build and lint

```bash
npm run lint
npm run build
```

## Deploy on Vercel

1. Import this repository in Vercel.
2. Set **Root Directory** to `web`.
3. Add environment variables:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
4. Deploy.

Vercel will use:

- Build command: `npm run build`
- Output directory: `dist`

## Data sources

The dashboard reads these Supabase tables:

- `devices`
- `measurements`
- `watering_events`

RLS is expected to allow `anon` read-only access, as defined in `supabase/schema.sql`.
