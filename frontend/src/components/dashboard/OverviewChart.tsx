'use client'
import { useQuery } from '@tanstack/react-query'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts'
import { api } from '@/lib/api'

export function OverviewChart() {
  const { data } = useQuery({
    queryKey: ['email-trends-overview'],
    queryFn: () => api.get('/analytics/email/trends?days=30').then(r => r.data),
  })
  const chartData = (data?.labels || []).map((date: string, i: number) => ({
    date: date.slice(5),
    emails: data?.total[i] || 0,
    auto: data?.auto_replied[i] || 0,
    leads: data?.leads[i] || 0,
  }))

  if (!chartData.length) return (
    <div className="h-48 flex items-center justify-center text-muted-foreground text-sm">
      No data yet. Sync your email to start seeing trends.
    </div>
  )

  return (
    <ResponsiveContainer width="100%" height={220}>
      <LineChart data={chartData}>
        <CartesianGrid strokeDasharray="3 3" className="opacity-20" />
        <XAxis dataKey="date" tick={{ fontSize: 10 }} />
        <YAxis tick={{ fontSize: 10 }} />
        <Tooltip />
        <Legend iconSize={10} wrapperStyle={{ fontSize: 11 }} />
        <Line type="monotone" dataKey="emails" stroke="#3b82f6" name="Emails" strokeWidth={2} dot={false} />
        <Line type="monotone" dataKey="auto" stroke="#22c55e" name="Auto-replied" strokeWidth={2} dot={false} />
        <Line type="monotone" dataKey="leads" stroke="#a855f7" name="Leads" strokeWidth={2} dot={false} />
      </LineChart>
    </ResponsiveContainer>
  )
}
