# Smart GreenHouse — Context

> This file is the source of truth for AI assistants (Cursor, ChatGPT, Claude) to understand the project. Keep it up to date as decisions evolve.

## Project summary

A smart greenhouse / automatic watering prototype. The goal is a small autonomous system that measures soil moisture, decides when watering is needed, activates a pump, and sends useful data to a web dashboard. Simple at first, designed to evolve into a more complete product (with mobile app, AI features, multi-plant support).

## User goal and learning path

Build progressively:

1. Make the hardware work (done)
2. Automate watering locally (done)
3. Store measurements online (next)
4. Build a modern dashboard
5. Later: solar power, full autonomy, mobile app, AI plant identification

## Hardware status — confirmed working

- ESP32-S3 — works
- Moisture sensor — works
- MOSFET module — works
- Pump — works
- Pump can be controlled from ESP32 GPIO10
- Sensor reads on GPIO9

## Hardware details

### ESP32

Board: ESP32-S3

### Moisture sensor

Model: Crowtail Capacitive Moisture Sensor v2.0 by Elecrow

Pins: GND, VCC, NC, SIG

Connection:

```
GND -> ESP32 GND
VCC -> ESP32 3.3V
SIG -> ESP32 GPIO9
NC  -> not connected
```

### Sensor calibration

Observed values:

```
Water:      ~1940
Wet soil:   ~3380
Dry air:    ~3550
```

Interpretation: lower value = wetter, higher value = drier.

Initial watering threshold: **3450** — above this, soil is considered too dry. This threshold should remain configurable from the dashboard later.

### Pump and MOSFET

Pump is controlled through a MOSFET module.

Logic side:

```
ESP32 GPIO10 -> MOSFET SIG
ESP32 GND    -> MOSFET GND
ESP32 3.3V   -> MOSFET VCC
```

Power side:

```
Battery + -> MOSFET VIN
Battery - -> MOSFET GND

Pump + -> MOSFET V+
Pump - -> MOSFET V-
```

Critical — all grounds must be common:

```
ESP32 GND = MOSFET GND = Battery GND
```

## Current Arduino logic

```
Read moisture value.
If value is above threshold, activate pump.
Keep pump on for a short duration.
Stop pump.
Wait for a cooldown before checking again.
```

Initial values:

```
threshold:     3450
pumpDuration:  3000 ms
cooldown:      30000 ms
```

## Software architecture

```
ESP32 -> Supabase -> React Dashboard
```

### Why Supabase

- Modern, simple to configure
- Real PostgreSQL
- Auto-generated REST API
- Real-time subscriptions (great for live dashboard)
- Row Level Security for clean access control
- Free tier is generous
- Optional Supabase Auth available later

### Why React + Vite + TypeScript + Tailwind + shadcn/ui

- Mainstream, well-documented stack
- shadcn/ui gives ownership of beautiful components without locking us into a library
- TypeScript catches bugs early
- Vite gives a fast dev loop
- React skills transfer to many other projects

### Hosting

**Decision: Vercel** for the dashboard. Free tier, GitHub-connected auto-deploys, global CDN, zero config for Vite/React.

Hostinger is reserved for n8n and is not used for web hosting in this project.

Vercel only hosts the static frontend. Supabase acts as backend and database.

### n8n integration (deferred but planned)

Federico runs n8n on his Hostinger. n8n is a strong complement to this IoT project but should NOT be in the data path for the MVP (keep ESP32 → Supabase direct). Good early uses for n8n:

- **Notifications**: Supabase trigger / cron query → n8n → Telegram, email, or push notification when soil is dry too long, pump fails, or device goes offline.
- **Scheduled reports**: weekly watering / moisture summary delivered by email.
- **Weather-aware watering**: pull forecast from a weather API → write to a Supabase table the ESP32 reads → skip watering if rain is expected.
- **Future data routing**: if more sensors / different formats are added, n8n can become a buffer between devices and Supabase.

### Security model

- Frontend uses the public Supabase `anon` key
- RLS policies enforce: front-end is read-only, ESP32 has controlled write access
- Supabase Auth can be added later if multi-user / private dashboards are needed

## Frontend design direction

Clean, modern, simple. Use shadcn/ui components: Card, Button, Badge, Tabs, Table, Input, Switch, Alert, and chart components when needed.

Dashboard sections:

1. Current status
2. Latest moisture value
3. Pump status
4. Last watering event
5. Moisture history chart
6. Device settings
7. Manual watering control

## Current web implementation status

MVP monitoring dashboard is now implemented in `web/` (React + Vite + TypeScript + Tailwind).

Current shipped behavior:

- reads `devices`, `measurements`, and `watering_events` from Supabase using anon key
- shows global status cards (total, dry, watering, online)
- shows per-device status cards (latest moisture, pump state, last watering, last seen)
- supports one-to-many devices with a device filter
- subscribes to realtime updates for `devices`, `measurements`, and `watering_events`

Deployment target remains Vercel with `web/` as root directory.

## Database schema (planned)

### `devices`

Each greenhouse device.

```
id
name
location
created_at
last_seen_at
status
```

### `measurements`

Each sensor reading.

```
id
device_id
moisture_value
pump_state
created_at
```

### `watering_events`

Each pump activation.

```
id
device_id
started_at
duration_ms
trigger_type   -- automatic | manual | test
moisture_before
```

### `device_settings`

Configurable values per device.

```
id
device_id
moisture_threshold
pump_duration_ms
cooldown_ms
updated_at
```

## MVP scope

The first version should ONLY do this:

- receive measurements from ESP32
- store them in Supabase
- show the latest value in React
- show whether the system is OK or dry
- show pump ON/OFF status
- show last watering time

Do NOT overcomplicate the first version. Charts, manual controls, multi-device, configurable thresholds all come after.

## Future features (deferred, do not build yet)

- manual watering from dashboard
- configurable threshold from UI
- multiple devices / multiple plants
- moisture history graph
- watering history view
- alerts (push, email)
- solar / battery monitoring
- temperature sensor
- light sensor
- plant database
- automatic plant-specific watering rules
- mobile app
- AI plant identification

## Development workflow

- **ChatGPT / Claude** — product thinking, architecture, brainstorming, debugging strategy, documentation, code explanation.
- **Cursor** — actual code editing in the repo, generating React components, writing Supabase queries, refactoring.

Important: Cursor does not see ChatGPT/Claude conversations. **This file is the bridge.** Update it whenever decisions change so Cursor stays in sync.
