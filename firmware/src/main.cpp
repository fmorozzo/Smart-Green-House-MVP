// ============================================================================
// Smart Greenhouse — ESP32-S3 firmware (v1)
//
// Reads a capacitive moisture sensor on GPIO9.
// Activates a water pump (via MOSFET on GPIO10) when soil is too dry,
//   respecting a cooldown so we don't drown the plant.
// Posts each measurement to Supabase, plus a watering_events row whenever
//   the pump runs.
// ============================================================================

#include <Arduino.h>
#include <WiFi.h>
#include <HTTPClient.h>
#include <WiFiClientSecure.h>

#include "secrets.h"  // WIFI_SSID, WIFI_PASSWORD, SUPABASE_URL, SUPABASE_SERVICE_KEY

// ---------- Hardware pins ---------------------------------------------------

constexpr int MOISTURE_PIN = 9;   // capacitive sensor SIG
constexpr int PUMP_PIN     = 10;  // MOSFET SIG

// ---------- Watering parameters --------------------------------------------
// These will eventually come from `device_settings` in Supabase. For now,
// hard-coded to match the calibration we did on the bench.

constexpr int  MOISTURE_THRESHOLD = 3450;   // > this means "too dry"
constexpr int  PUMP_DURATION_MS   = 3000;   // how long to run the pump
constexpr long COOLDOWN_MS        = 30000;  // min time between waterings
constexpr long LOOP_INTERVAL_MS   = 60000;  // one measurement per minute

// ---------- Device identity -------------------------------------------------

constexpr const char* DEVICE_ID = "00000000-0000-0000-0000-000000000001";

// ---------- Internal state --------------------------------------------------

unsigned long lastWateringMs = 0;
bool          everWatered    = false;

// ---------- Wi-Fi -----------------------------------------------------------

void connectWiFi() {
  Serial.printf("Connecting to Wi-Fi: %s\n", WIFI_SSID);
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

  unsigned long start = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - start < 30000) {
    delay(500);
    Serial.print('.');
  }

  if (WiFi.status() == WL_CONNECTED) {
    Serial.printf("\nConnected. IP: %s\n", WiFi.localIP().toString().c_str());
  } else {
    Serial.println("\nWi-Fi connect failed. Will retry next loop.");
  }
}

// ---------- Supabase HTTP helper -------------------------------------------

bool postJSON(const String& path, const String& body) {
  if (WiFi.status() != WL_CONNECTED) connectWiFi();
  if (WiFi.status() != WL_CONNECTED) return false;

  WiFiClientSecure client;
  client.setInsecure();  // MVP: skip cert validation. Pin the Supabase CA later.

  HTTPClient http;
  String url = String(SUPABASE_URL) + "/rest/v1" + path;
  http.begin(client, url);

  http.addHeader("Content-Type",  "application/json");
  http.addHeader("apikey",        SUPABASE_SERVICE_KEY);
  http.addHeader("Authorization", String("Bearer ") + SUPABASE_SERVICE_KEY);
  http.addHeader("Prefer",        "return=minimal");

  int code = http.POST(body);
  Serial.printf("POST %s -> %d\n", path.c_str(), code);
  if (code < 200 || code >= 300) {
    Serial.println(http.getString());  // print error body for debugging
  }

  http.end();
  return code >= 200 && code < 300;
}

void logMeasurement(int moisture, bool pumpOn) {
  String body = String("{")
    + "\"device_id\":\""    + DEVICE_ID + "\","
    + "\"moisture_value\":" + moisture + ","
    + "\"pump_state\":"     + (pumpOn ? "true" : "false")
    + "}";
  postJSON("/measurements", body);
}

void logWateringEvent(int moistureBefore) {
  String body = String("{")
    + "\"device_id\":\""     + DEVICE_ID + "\","
    + "\"duration_ms\":"     + PUMP_DURATION_MS + ","
    + "\"trigger_type\":\"automatic\","
    + "\"moisture_before\":" + moistureBefore
    + "}";
  postJSON("/watering_events", body);
}

// ---------- Pump ------------------------------------------------------------

void runPump() {
  Serial.println("Watering...");
  digitalWrite(PUMP_PIN, HIGH);
  delay(PUMP_DURATION_MS);
  digitalWrite(PUMP_PIN, LOW);
  Serial.println("Watering done.");
}

// ---------- Arduino lifecycle ----------------------------------------------

void setup() {
  Serial.begin(115200);
  delay(500);  // give the serial monitor a moment to attach

  pinMode(PUMP_PIN, OUTPUT);
  digitalWrite(PUMP_PIN, LOW);

  analogReadResolution(12);  // 0..4095

  connectWiFi();
}

void loop() {
  int  moisture = analogRead(MOISTURE_PIN);
  bool tooDry   = moisture > MOISTURE_THRESHOLD;
  bool canWater = !everWatered || (millis() - lastWateringMs) > COOLDOWN_MS;
  bool willWater = tooDry && canWater;

  Serial.printf("Moisture=%d  tooDry=%s  canWater=%s  willWater=%s\n",
    moisture,
    tooDry    ? "yes" : "no",
    canWater  ? "yes" : "no",
    willWater ? "yes" : "no");

  if (willWater) {
    runPump();
    lastWateringMs = millis();
    everWatered    = true;
    logWateringEvent(moisture);
  }

  logMeasurement(moisture, willWater);

  delay(LOOP_INTERVAL_MS);
}