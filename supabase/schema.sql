-- ============================================================================
-- Smart Greenhouse — Supabase schema (v1)
-- Apply this in Supabase: SQL Editor -> New query -> paste -> Run
-- ============================================================================

-- ---------- Tables ---------------------------------------------------------

-- devices: each greenhouse device (one for now)
create table if not exists devices (
  id           uuid        primary key default gen_random_uuid(),
  name         text        not null,
  location     text,
  status       text        default 'unknown',  -- ok | dry | watering | offline | unknown
  last_seen_at timestamptz,
  created_at   timestamptz not null default now()
);

-- measurements: each sensor reading sent by an ESP32
create table if not exists measurements (
  id             bigserial   primary key,
  device_id      uuid        not null references devices(id) on delete cascade,
  moisture_value int         not null,
  pump_state     boolean     not null default false,
  created_at     timestamptz not null default now()
);

-- Index for "give me the latest N readings for this device"
create index if not exists measurements_device_id_created_at_idx
  on measurements (device_id, created_at desc);

-- watering_events: each pump activation
create table if not exists watering_events (
  id              bigserial   primary key,
  device_id       uuid        not null references devices(id) on delete cascade,
  started_at      timestamptz not null default now(),
  duration_ms     int,
  trigger_type    text        not null check (trigger_type in ('automatic', 'manual', 'test')),
  moisture_before int
);

create index if not exists watering_events_device_id_started_at_idx
  on watering_events (device_id, started_at desc);

-- device_settings: configurable thresholds per device (one row per device)
create table if not exists device_settings (
  id                 uuid        primary key default gen_random_uuid(),
  device_id          uuid        not null unique references devices(id) on delete cascade,
  moisture_threshold int         not null default 3450,
  pump_duration_ms   int         not null default 3000,
  cooldown_ms        int         not null default 30000,
  updated_at         timestamptz not null default now()
);

-- ---------- Trigger: keep devices.last_seen_at fresh ----------------------

create or replace function update_device_last_seen()
returns trigger
language plpgsql
as $$
begin
  update devices
     set last_seen_at = now()
   where id = new.device_id;
  return new;
end;
$$;

drop trigger if exists measurements_update_last_seen on measurements;
create trigger measurements_update_last_seen
  after insert on measurements
  for each row execute function update_device_last_seen();

-- ---------- Row Level Security --------------------------------------------
-- Strategy:
--   - ESP32 uses the service_role key (bypasses RLS, never exposed to web)
--   - Dashboard uses the anon key (read-only access via these policies)

alter table devices         enable row level security;
alter table measurements    enable row level security;
alter table watering_events enable row level security;
alter table device_settings enable row level security;

-- Read-only policies for the public dashboard (anon role)
drop policy if exists "anon read devices"         on devices;
drop policy if exists "anon read measurements"    on measurements;
drop policy if exists "anon read watering_events" on watering_events;
drop policy if exists "anon read device_settings" on device_settings;

create policy "anon read devices"         on devices         for select to anon using (true);
create policy "anon read measurements"    on measurements    for select to anon using (true);
create policy "anon read watering_events" on watering_events for select to anon using (true);
create policy "anon read device_settings" on device_settings for select to anon using (true);

-- ---------- Seed: first device + default settings -------------------------

insert into devices (id, name, location)
values ('00000000-0000-0000-0000-000000000001', 'Greenhouse #1', 'Home')
on conflict (id) do nothing;

insert into device_settings (device_id)
values ('00000000-0000-0000-0000-000000000001')
on conflict (device_id) do nothing;
