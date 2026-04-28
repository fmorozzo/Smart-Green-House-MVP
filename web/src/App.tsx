import { Activity, Droplets, Gauge, Sprout } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Select } from '@/components/ui/select'
import { fetchDashboardData } from '@/lib/dashboard'
import { supabase } from '@/lib/supabase'
import type { DeviceOverview, DeviceStatus } from '@/lib/types'

function formatRelativeTimestamp(value: string | null) {
  if (!value) return 'N/A'

  const date = new Date(value)
  const now = Date.now()
  const diffMs = now - date.getTime()
  const diffMinutes = Math.floor(diffMs / 60000)

  if (diffMinutes < 1) return 'just now'
  if (diffMinutes < 60) return `${diffMinutes} min ago`

  const diffHours = Math.floor(diffMinutes / 60)
  if (diffHours < 24) return `${diffHours} h ago`

  return date.toLocaleString()
}

function statusVariant(status: DeviceStatus) {
  if (status === 'ok') return 'default'
  if (status === 'watering') return 'secondary'
  if (status === 'dry') return 'destructive'
  return 'outline'
}

function App() {
  const [items, setItems] = useState<DeviceOverview[]>([])
  const [selectedDevice, setSelectedDevice] = useState('all')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    try {
      setError(null)
      const data = await fetchDashboardData()
      setItems(data)
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Failed to load dashboard data.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()

    const channel = supabase
      .channel('dashboard-updates')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'measurements' }, () => {
        void load()
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'watering_events' }, () => {
        void load()
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'devices' }, () => {
        void load()
      })
      .subscribe()

    return () => {
      void supabase.removeChannel(channel)
    }
  }, [load])

  const filteredItems = useMemo(() => {
    if (selectedDevice === 'all') return items
    return items.filter((item) => item.device.id === selectedDevice)
  }, [items, selectedDevice])

  const total = items.length
  const dryCount = items.filter((item) => item.device.status === 'dry').length
  const wateringCount = items.filter((item) => item.device.status === 'watering').length
  const onlineCount = items.filter((item) => item.device.last_seen_at !== null).length

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 md:px-8">
      <header className="space-y-2">
        <p className="text-sm font-medium uppercase tracking-widest text-muted-foreground">Smart Greenhouse</p>
        <h1 className="text-3xl font-bold tracking-tight">Plant & Device Dashboard</h1>
        <p className="text-muted-foreground">Live monitoring for one or many greenhouse devices.</p>
      </header>

      <section className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Devices</CardDescription>
            <CardTitle className="text-3xl">{total}</CardTitle>
          </CardHeader>
          <CardContent className="flex items-center gap-2 text-sm text-muted-foreground">
            <Sprout className="h-4 w-4" />
            Monitored plants
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Dry Alert</CardDescription>
            <CardTitle className="text-3xl">{dryCount}</CardTitle>
          </CardHeader>
          <CardContent className="flex items-center gap-2 text-sm text-muted-foreground">
            <Droplets className="h-4 w-4" />
            Needs watering
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Currently Watering</CardDescription>
            <CardTitle className="text-3xl">{wateringCount}</CardTitle>
          </CardHeader>
          <CardContent className="flex items-center gap-2 text-sm text-muted-foreground">
            <Activity className="h-4 w-4" />
            Active pump cycles
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Seen Online</CardDescription>
            <CardTitle className="text-3xl">{onlineCount}</CardTitle>
          </CardHeader>
          <CardContent className="flex items-center gap-2 text-sm text-muted-foreground">
            <Gauge className="h-4 w-4" />
            Devices with last check-in
          </CardContent>
        </Card>
      </section>

      <section className="flex items-center justify-between gap-3">
        <div className="text-sm text-muted-foreground">
          {loading ? 'Loading dashboard data...' : `Showing ${filteredItems.length} device(s)`}
        </div>
        <div className="w-64">
          <Select value={selectedDevice} onChange={(event) => setSelectedDevice(event.target.value)}>
            <option value="all">All devices</option>
            {items.map((item) => (
              <option key={item.device.id} value={item.device.id}>
                {item.device.name}
              </option>
            ))}
          </Select>
        </div>
      </section>

      {error ? (
        <Card>
          <CardHeader>
            <CardTitle>Dashboard Error</CardTitle>
            <CardDescription>{error}</CardDescription>
          </CardHeader>
        </Card>
      ) : null}

      <section className="grid gap-4 md:grid-cols-2">
        {filteredItems.map(({ device, latestMeasurement, latestWateringEvent }) => (
          <Card key={device.id}>
            <CardHeader>
              <div className="flex items-center justify-between gap-3">
                <div>
                  <CardTitle>{device.name}</CardTitle>
                  <CardDescription>{device.location ?? 'Location not set'}</CardDescription>
                </div>
                <Badge variant={statusVariant(device.status)}>{device.status.toUpperCase()}</Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Latest moisture</span>
                <span className="font-semibold">{latestMeasurement?.moisture_value ?? 'N/A'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Pump state</span>
                <span className="font-semibold">{latestMeasurement?.pump_state ? 'ON' : 'OFF'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Last watering</span>
                <span className="font-semibold">{formatRelativeTimestamp(latestWateringEvent?.started_at ?? null)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Last seen</span>
                <span className="font-semibold">{formatRelativeTimestamp(device.last_seen_at)}</span>
              </div>
            </CardContent>
          </Card>
        ))}
      </section>
    </main>
  )
}

export default App
