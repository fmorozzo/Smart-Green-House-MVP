export type DeviceStatus = 'ok' | 'dry' | 'watering' | 'offline' | 'unknown'

export interface Device {
  id: string
  name: string
  location: string | null
  status: DeviceStatus
  last_seen_at: string | null
  created_at: string
}

export interface Measurement {
  id: number
  device_id: string
  moisture_value: number
  pump_state: boolean
  created_at: string
}

export interface WateringEvent {
  id: number
  device_id: string
  started_at: string
  duration_ms: number | null
  trigger_type: 'automatic' | 'manual' | 'test'
  moisture_before: number | null
}

export interface DeviceOverview {
  device: Device
  latestMeasurement: Measurement | null
  latestWateringEvent: WateringEvent | null
}
