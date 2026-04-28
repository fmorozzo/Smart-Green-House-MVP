import { supabase } from '@/lib/supabase'
import type { Device, DeviceOverview, Measurement, WateringEvent } from '@/lib/types'

export async function fetchDashboardData(): Promise<DeviceOverview[]> {
  const { data: devices, error: devicesError } = await supabase
    .from('devices')
    .select('*')
    .order('created_at', { ascending: true })

  if (devicesError) {
    throw devicesError
  }

  const typedDevices = (devices ?? []) as Device[]
  const deviceIds = typedDevices.map((device) => device.id)

  if (deviceIds.length === 0) {
    return []
  }

  const [measurementsRes, wateringRes] = await Promise.all([
    supabase
      .from('measurements')
      .select('*')
      .in('device_id', deviceIds)
      .order('created_at', { ascending: false }),
    supabase
      .from('watering_events')
      .select('*')
      .in('device_id', deviceIds)
      .order('started_at', { ascending: false }),
  ])

  if (measurementsRes.error) {
    throw measurementsRes.error
  }

  if (wateringRes.error) {
    throw wateringRes.error
  }

  const latestMeasurementByDevice = new Map<string, Measurement>()
  for (const measurement of (measurementsRes.data ?? []) as Measurement[]) {
    if (!latestMeasurementByDevice.has(measurement.device_id)) {
      latestMeasurementByDevice.set(measurement.device_id, measurement)
    }
  }

  const latestWateringByDevice = new Map<string, WateringEvent>()
  for (const event of (wateringRes.data ?? []) as WateringEvent[]) {
    if (!latestWateringByDevice.has(event.device_id)) {
      latestWateringByDevice.set(event.device_id, event)
    }
  }

  return typedDevices.map((device) => ({
    device,
    latestMeasurement: latestMeasurementByDevice.get(device.id) ?? null,
    latestWateringEvent: latestWateringByDevice.get(device.id) ?? null,
  }))
}

export async function fetchMoistureHistory(deviceId: string, limit = 120): Promise<Measurement[]> {
  const { data, error } = await supabase
    .from('measurements')
    .select('*')
    .eq('device_id', deviceId)
    .order('created_at', { ascending: true })
    .limit(limit)

  if (error) {
    throw error
  }

  return (data ?? []) as Measurement[]
}
