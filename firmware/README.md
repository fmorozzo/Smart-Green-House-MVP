# Smart Greenhouse — ESP32 firmware

PlatformIO project for the ESP32-S3 that:

- reads a capacitive moisture sensor on GPIO9
- runs a water pump (via MOSFET on GPIO10) when soil is too dry
- posts every measurement to Supabase
- logs each watering event to Supabase

## 1. Install PlatformIO in Cursor

Cursor is a VS Code fork, so VS Code extensions work directly:

1. Open Cursor.
2. Open the **Extensions** panel (sidebar, or `Cmd+Shift+X`).
3. Search for **PlatformIO IDE** (publisher: PlatformIO).
4. Click **Install**. First-time install will download the toolchain — give it a few minutes.

## 2. Open this folder as a PlatformIO project

1. In Cursor, **File → Open Folder…** and pick this `firmware/` folder.
2. PlatformIO should auto-detect `platformio.ini`. You'll see the PlatformIO icon (alien head) appear in the sidebar.

## 3. Create your `secrets.h`

Copy the example and fill in real values:

```bash
cp src/secrets.h.example src/secrets.h
```

Then open `src/secrets.h` and set:

- `WIFI_SSID` and `WIFI_PASSWORD` — your home Wi-Fi
- `SUPABASE_URL` — `https://<your-ref>.supabase.co`
- `SUPABASE_SERVICE_KEY` — the **service_role** key from Supabase Settings → API

`secrets.h` is gitignored, so your real credentials stay local.

## 4. Build and upload

With your ESP32-S3 plugged in via USB:

- **Build**: PlatformIO sidebar → **Build** (or `Cmd+Alt+B`)
- **Upload**: PlatformIO sidebar → **Upload** (or `Cmd+Alt+U`)
- **Serial Monitor**: PlatformIO sidebar → **Monitor** (or `Cmd+Alt+S`)

Or from the bottom status bar: ✓ build, → upload, 🔌 monitor.

## 5. What you should see

Once it's running, the serial monitor will print one line per minute:

```
Moisture=3120  tooDry=no   canWater=yes  willWater=no
POST /measurements -> 201
```

When the soil dries below threshold:

```
Moisture=3502  tooDry=yes  canWater=yes  willWater=yes
Watering...
Watering done.
POST /watering_events -> 201
POST /measurements -> 201
```

In Supabase **Table Editor → measurements**, you should see new rows appearing every minute. **devices.last_seen_at** updates automatically (via the trigger we set up in the schema).

## Tuning

Constants you'll likely want to tweak (in `src/main.cpp`):

| Constant | Default | What it does |
|---|---|---|
| `MOISTURE_THRESHOLD` | 3450 | Above this value, soil is "too dry" |
| `PUMP_DURATION_MS`   | 3000 | How long the pump runs each watering |
| `COOLDOWN_MS`        | 30000 | Minimum time between waterings |
| `LOOP_INTERVAL_MS`   | 60000 | One measurement per minute |

Eventually these should be read from `device_settings` in Supabase so you can change them from the dashboard. That's a follow-up.

## Troubleshooting

- **Wi-Fi never connects**: double-check SSID/password in `secrets.h`. ESP32 only supports 2.4 GHz networks.
- **`POST -> -1`**: usually no internet or DNS failure. Check Wi-Fi.
- **`POST -> 401`**: bad service_role key, or you accidentally pasted the anon key.
- **`POST -> 404`**: `SUPABASE_URL` is wrong, or the table doesn't exist (re-check the schema ran).
- **Sensor reads always 0 or 4095**: wiring issue. Confirm SIG → GPIO9, VCC → 3.3V, GND → GND.
