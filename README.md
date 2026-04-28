# Smart GreenHouse

A small smart greenhouse prototype using an ESP32, a capacitive moisture sensor, a MOSFET-controlled water pump, Supabase, and a React dashboard.

## Goal

Build an autonomous watering system that can:

- measure soil moisture
- decide when watering is needed
- activate a pump through a MOSFET
- send measurements to Supabase
- display the system state in a web dashboard
- later support configuration, history, and remote control

## Current hardware

- ESP32-S3
- Crowtail Capacitive Moisture Sensor v2.0 by Elecrow
- MOSFET module
- 5V water pump
- USB power for the ESP32
- External battery pack for the pump

## Current wiring

### Moisture sensor

```
Sensor GND  -> ESP32 GND
Sensor VCC  -> ESP32 3.3V
Sensor SIG  -> ESP32 GPIO9
Sensor NC   -> not connected
```

### Pump through MOSFET

```
ESP32 GPIO10 -> MOSFET SIG
ESP32 GND    -> MOSFET GND
ESP32 3.3V   -> MOSFET VCC

Battery +    -> MOSFET VIN
Battery -    -> MOSFET GND

Pump +       -> MOSFET V+
Pump -       -> MOSFET V-
```

Important — all grounds must be common:

```
ESP32 GND = MOSFET GND = Battery GND
```

## Sensor calibration

Current observed values:

```
Water:      ~1940
Wet soil:   ~3380
Dry air:    ~3550
```

Interpretation: lower value = wetter, higher value = drier.

Recommended first threshold: if moisture > 3450, soil is probably too dry.

## Planned stack

### Device

- ESP32-S3 with Arduino
- Wi-Fi connection
- HTTP requests to Supabase

### Backend

- Supabase
- PostgreSQL database
- Auto-generated REST API
- Optional Supabase Auth later

### Frontend

- React
- Vite
- TypeScript
- Tailwind CSS
- shadcn/ui
- Hosted on Vercel (Hostinger reserved for n8n, not web hosting)

## Application features

### MVP

- show latest moisture value
- show pump status
- show last watering time
- show simple system status: OK / Dry / Watering
- store measurements in Supabase

### Next steps

- chart moisture history
- show watering events
- allow changing moisture threshold from the dashboard
- manual "Water now" button
- device status / last seen
- multiple plants or sensors
- solar/battery monitoring later

## Architecture

```
ESP32
  -> reads moisture sensor
  -> controls pump via MOSFET
  -> sends data to Supabase

Supabase
  -> stores measurements
  -> stores watering events
  -> stores device configuration

React Dashboard
  -> reads data from Supabase
  -> displays status and history
  -> later sends configuration updates
```

## Monorepo structure

- `firmware/` — ESP32 PlatformIO firmware
- `supabase/` — schema and setup instructions
- `web/` — React dashboard (Vite + TypeScript + Tailwind)

## Run the dashboard

```bash
cd web
cp .env.example .env
# fill VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
npm install
npm run dev
```

Build for production:

```bash
cd web
npm run build
```

## Delivery flow (Local -> GitHub -> Vercel)

Use this as the standard process each time you ship dashboard changes.

### 1) Work locally

```bash
cd web
npm run dev
```

Make and test your changes in the browser (`http://localhost:5173`).

### 2) Validate before push

```bash
cd web
npm run lint
npm run build
```

- `npm run lint` checks code quality
- `npm run build` creates the production bundle in `web/dist`

### 3) Push to GitHub

From repo root:

```bash
git add .
git commit -m "Describe your change"
git push
```

GitHub is your source of truth and release history.

### 4) Auto-deploy on Vercel

If Vercel is connected to the repo:

- every push to `main` triggers a Production deploy
- every push to other branches can create a Preview deploy

Vercel should be configured with:

- Root Directory: `web`
- Build Command: `npm run build`
- Output Directory: `dist`
- Env vars:
  - `VITE_SUPABASE_URL`
  - `VITE_SUPABASE_ANON_KEY`

### 5) Verify after deploy

- open the Vercel URL
- confirm dashboard loads device cards
- confirm new ESP32 measurements appear in the UI

If the app deploys but shows no data, first check Vercel environment variables.

## Roadmap

- [x] Read capacitive moisture sensor
- [x] Calibrate moisture sensor
- [x] Control pump with MOSFET
- [x] Run pump from external battery
- [x] Connect ESP32 to Wi-Fi
- [x] Send moisture data to Supabase
- [x] Create Supabase database schema
- [x] Build React dashboard
- [x] Add shadcn/ui components
- [ ] Deploy dashboard
- [ ] Add manual watering control
- [ ] Add configurable threshold
- [ ] Add history charts
- [ ] Add solar power later
