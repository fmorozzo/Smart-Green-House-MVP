# Supabase setup

## 1. Create the Supabase project

1. Go to https://supabase.com and sign in.
2. Create a new project. Pick a region close to you (e.g. `eu-central` if you're in Europe).
3. Save the database password somewhere safe — you'll need it later if you ever connect with `psql`.

## 2. Apply the schema

1. In the Supabase dashboard, open **SQL Editor → New query**.
2. Paste the entire contents of [`schema.sql`](./schema.sql).
3. Click **Run**.

You should see four tables created in the **Table Editor**: `devices`, `measurements`, `watering_events`, `device_settings`. The `devices` table should already contain one row — `Greenhouse #1`.

## 3. Grab your project credentials

In **Project Settings → API**, copy:

- **Project URL** — looks like `https://<ref>.supabase.co`
- **anon public key** — for the dashboard frontend (read-only via RLS)
- **service_role key** — for the ESP32 only. Never put this in the frontend or commit it.

## 4. Where these go

| Key | Used by | Stored in |
|---|---|---|
| Project URL | both ESP32 and dashboard | ESP32 sketch + dashboard `.env` |
| `anon` key | dashboard | dashboard `.env` (e.g. `VITE_SUPABASE_ANON_KEY`) |
| `service_role` key | ESP32 | ESP32 sketch — kept on the device, never exposed |
| Device UUID | ESP32 | hardcoded in the sketch — `00000000-0000-0000-0000-000000000001` |

## 5. Quick smoke test

In **SQL Editor**, run:

```sql
select * from devices;
select * from device_settings;
```

You should see one device and one settings row. If yes, the schema is ready and we can move on to the ESP32 code.
