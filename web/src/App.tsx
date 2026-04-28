import { Activity, Droplets, Gauge, Sprout } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { CartesianGrid, Dot, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Select } from '@/components/ui/select'
import { fetchDashboardData, fetchMoistureHistory } from '@/lib/dashboard'
import { supabase } from '@/lib/supabase'
import type { DeviceOverview, DeviceStatus, Measurement } from '@/lib/types'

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

function formatTimeLabel(value: string) {
  return new Date(value).toLocaleString([], {
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function App() {
  const [items, setItems] = useState<DeviceOverview[]>([])
  const [selectedDevice, setSelectedDevice] = useState('all')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [history, setHistory] = useState<Measurement[]>([])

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

  const chartDeviceId = useMemo(() => {
    if (selectedDevice !== 'all') return selectedDevice
    return items[0]?.device.id ?? null
  }, [items, selectedDevice])

  const chartDeviceName = useMemo(() => {
    if (!chartDeviceId) return null
    return items.find((item) => item.device.id === chartDeviceId)?.device.name ?? null
  }, [items, chartDeviceId])

  useEffect(() => {
    if (!chartDeviceId) {
      setHistory([])
      return
    }

    const loadHistory = async () => {
      try {
        const data = await fetchMoistureHistory(chartDeviceId, 180)
        setHistory(data)
      } catch {
        setHistory([])
      }
    }

    void loadHistory()
  }, [chartDeviceId, items])

  const total = items.length
  const dryCount = items.filter((item) => item.device.status === 'dry').length
  const wateringCount = items.filter((item) => item.device.status === 'watering').length
  const onlineCount = items.filter((item) => item.device.last_seen_at !== null).length
  const sortedHistory = useMemo(
    () =>
      [...history].sort(
        (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
      ),
    [history],
  )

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

      <Card>
        <CardHeader>
          <CardTitle>Moisture History</CardTitle>
          <CardDescription>
            {chartDeviceName
              ? `${chartDeviceName} - sensor value over time (higher value = drier)`
              : 'Select a device to view moisture history.'}
          </CardDescription>
          <div className="text-xs text-muted-foreground">Orange dots indicate moments when pump was ON.</div>
        </CardHeader>
        <CardContent className="h-80">
          {history.length === 0 ? (
            <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
              No measurement history yet.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={sortedHistory}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="created_at" tickFormatter={formatTimeLabel} minTickGap={32} />
                <YAxis dataKey="moisture_value" width={54} />
                <Tooltip
                  labelFormatter={(label) => new Date(String(label)).toLocaleString()}
                  formatter={(value, name, item) => {
                    if (name === 'moisture_value') {
                      return [`${value ?? 'N/A'}`, 'Moisture value (higher=drier)']
                    }
                    if (name === 'threshold') {
                      return [`${value ?? '3450'}`, 'Dry threshold']
                    }
                    return [`${value ?? 'N/A'}`, item.payload?.pump_state ? 'Pump ON' : 'Pump OFF']
                  }}
                />
                <ReferenceLine y={3450} stroke="#ef4444" strokeDasharray="6 6" />
                <Line
                  type="monotone"
                  dataKey="moisture_value"
                  stroke="#16a34a"
                  strokeWidth={2}
                  dot={(props) => {
                    const { cx, cy, payload } = props
                    if (!payload?.pump_state || cx === undefined || cy === undefined) {
                      return null
                    }
                    return <Dot cx={cx} cy={cy} r={4} fill="#f97316" stroke="#f97316" />
                  }}
                />
              </LineChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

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
