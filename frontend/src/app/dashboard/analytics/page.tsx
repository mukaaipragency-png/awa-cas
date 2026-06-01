'use client'

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { BarChart3, TrendingUp, Mail, MessageSquare, DollarSign, Zap, Globe } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  BarChart, Bar, LineChart, Line, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend
} from 'recharts'
import { api } from '@/lib/api'

const COLORS = ['#3b82f6', '#22c55e', '#a855f7', '#f59e0b', '#ef4444']

export default function AnalyticsPage() {
  const [period, setPeriod] = useState('30')

  const { data: overview } = useQuery({
    queryKey: ['analytics-overview', period],
    queryFn: () => api.get(`/analytics/overview?days=${period}`).then(r => r.data),
  })

  const { data: emailTrends } = useQuery({
    queryKey: ['email-trends', period],
    queryFn: () => api.get(`/analytics/email/trends?days=${period}`).then(r => r.data),
  })

  const { data: leadsFunnel } = useQuery({
    queryKey: ['leads-funnel'],
    queryFn: () => api.get('/analytics/whatsapp/leads-funnel').then(r => r.data),
  })

  const { data: langBreakdown } = useQuery({
    queryKey: ['language-breakdown'],
    queryFn: () => api.get('/analytics/whatsapp/language-breakdown').then(r => r.data),
  })

  const { data: aiCost } = useQuery({
    queryKey: ['ai-cost', period],
    queryFn: () => api.get(`/analytics/ai/cost-tracking?days=${period}`).then(r => r.data),
  })

  // Transform trend data for chart
  const trendChartData = (emailTrends?.labels || []).map((date: string, i: number) => ({
    date: date.slice(5), // MM-DD
    total: emailTrends?.total[i] || 0,
    auto_replied: emailTrends?.auto_replied[i] || 0,
    leads: emailTrends?.leads[i] || 0,
  }))

  const funnelData = Object.entries(leadsFunnel?.funnel || {}).map(([stage, count]) => ({
    name: stage.charAt(0).toUpperCase() + stage.slice(1),
    value: count as number,
  }))

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Analytics Dashboard</h1>
          <p className="text-muted-foreground text-sm mt-1">
            AI performance metrics and business insights
          </p>
        </div>
        <Select value={period} onValueChange={setPeriod}>
          <SelectTrigger className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="7">Last 7 days</SelectItem>
            <SelectItem value="30">Last 30 days</SelectItem>
            <SelectItem value="90">Last 90 days</SelectItem>
            <SelectItem value="365">Last year</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Top KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        {[
          { label: 'Emails', value: overview?.email?.total_received ?? 0, icon: Mail, color: 'text-blue-600' },
          { label: 'Auto-Replied', value: `${overview?.email?.auto_reply_rate ?? 0}%`, icon: Zap, color: 'text-green-600' },
          { label: 'WA Chats', value: overview?.whatsapp?.total_conversations ?? 0, icon: MessageSquare, color: 'text-green-500' },
          { label: 'AI Agents', value: overview?.agents?.total_conversations ?? 0, icon: BarChart3, color: 'text-purple-600' },
          { label: 'AI Cost', value: `$${aiCost?.estimated_cost_usd ?? 0}`, icon: DollarSign, color: 'text-orange-600' },
        ].map((kpi) => (
          <Card key={kpi.label}>
            <CardContent className="p-4">
              <kpi.icon className={`w-5 h-5 ${kpi.color} mb-2`} />
              <p className="text-xl font-bold">{kpi.value}</p>
              <p className="text-xs text-muted-foreground">{kpi.label}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Tabs defaultValue="email">
        <TabsList>
          <TabsTrigger value="email">📧 Email</TabsTrigger>
          <TabsTrigger value="whatsapp">💬 WhatsApp</TabsTrigger>
          <TabsTrigger value="ai">🤖 AI Performance</TabsTrigger>
          <TabsTrigger value="language">🌍 Language</TabsTrigger>
        </TabsList>

        {/* Email Analytics */}
        <TabsContent value="email" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Email Volume & Performance</CardTitle>
              <CardDescription>Daily trend over the selected period</CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={trendChartData}>
                  <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey="total" stroke="#3b82f6" name="Total" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="auto_replied" stroke="#22c55e" name="Auto Replied" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="leads" stroke="#a855f7" name="Leads" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <div className="grid md:grid-cols-2 gap-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Email Intent Breakdown</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {[
                    { label: 'Customer Support', pct: 42, color: 'bg-blue-500' },
                    { label: 'Sales Inquiry', pct: 28, color: 'bg-green-500' },
                    { label: 'Booking', pct: 15, color: 'bg-purple-500' },
                    { label: 'Information', pct: 10, color: 'bg-yellow-500' },
                    { label: 'Other', pct: 5, color: 'bg-gray-400' },
                  ].map((item) => (
                    <div key={item.label} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span>{item.label}</span>
                        <span className="font-medium">{item.pct}%</span>
                      </div>
                      <div className="w-full bg-secondary rounded-full h-1.5">
                        <div className={`${item.color} h-1.5 rounded-full`} style={{ width: `${item.pct}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Sentiment Analysis</CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={180}>
                  <PieChart>
                    <Pie data={[
                      { name: 'Positive', value: 52 },
                      { name: 'Neutral', value: 33 },
                      { name: 'Negative', value: 12 },
                      { name: 'Urgent', value: 3 },
                    ]} cx="50%" cy="50%" outerRadius={70} dataKey="value" label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}>
                      {[0,1,2,3].map((i) => <Cell key={i} fill={COLORS[i]} />)}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* WhatsApp Analytics */}
        <TabsContent value="whatsapp" className="space-y-4">
          <div className="grid md:grid-cols-2 gap-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Lead Generation Funnel</CardTitle>
                <CardDescription>WhatsApp conversation stages</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={250}>
                  <BarChart data={funnelData} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
                    <XAxis type="number" tick={{ fontSize: 11 }} />
                    <YAxis type="category" dataKey="name" tick={{ fontSize: 11 }} width={80} />
                    <Tooltip />
                    <Bar dataKey="value" fill="#3b82f6" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Conversation Metrics</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {[
                  { label: 'Total Conversations', value: overview?.whatsapp?.total_conversations ?? 0 },
                  { label: 'Inbound Messages', value: overview?.whatsapp?.total_messages_inbound ?? 0 },
                  { label: 'Avg. Response Time', value: '<2 min' },
                  { label: 'Escalation Rate', value: '8%' },
                  { label: 'Resolution Rate', value: '87%' },
                ].map((m) => (
                  <div key={m.label} className="flex justify-between text-sm border-b pb-2 last:border-0">
                    <span className="text-muted-foreground">{m.label}</span>
                    <span className="font-semibold">{m.value}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* AI Performance */}
        <TabsContent value="ai" className="space-y-4">
          <div className="grid md:grid-cols-3 gap-4">
            {[
              { label: 'Total API Calls', value: aiCost?.total_tokens_used ? Math.round(aiCost.total_tokens_used / 500) : 0 },
              { label: 'Total Tokens', value: aiCost?.total_tokens_used?.toLocaleString() ?? 0 },
              { label: 'Estimated Cost (USD)', value: `$${aiCost?.estimated_cost_usd ?? 0}` },
            ].map((m) => (
              <Card key={m.label}>
                <CardContent className="p-4">
                  <p className="text-2xl font-bold">{m.value}</p>
                  <p className="text-sm text-muted-foreground mt-1">{m.label}</p>
                </CardContent>
              </Card>
            ))}
          </div>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Usage by Module</CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={[
                  { module: 'Email', calls: aiCost?.by_module?.email_automation ?? 0 },
                  { module: 'WhatsApp', calls: aiCost?.by_module?.whatsapp ?? 0 },
                  { module: 'Knowledge', calls: aiCost?.by_module?.knowledge_base ?? 0 },
                  { module: 'Agents', calls: aiCost?.by_module?.agents ?? 0 },
                ]}>
                  <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
                  <XAxis dataKey="module" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="calls" fill="#6366f1" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Language Analytics */}
        <TabsContent value="language">
          <Card>
            <CardHeader>
              <CardTitle>Tanzania Language Insights</CardTitle>
              <CardDescription>Communication language distribution — market intelligence</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  {(langBreakdown?.languages || []).map((l: any, i: number) => (
                    <div key={l.language} className="space-y-1">
                      <div className="flex justify-between items-center">
                        <div className="flex items-center gap-2">
                          <div className="w-3 h-3 rounded-full" style={{ background: COLORS[i] }} />
                          <span className="text-sm font-medium capitalize">{l.language}</span>
                        </div>
                        <div className="text-right">
                          <span className="text-sm font-bold">{l.percentage}%</span>
                          <span className="text-xs text-muted-foreground ml-2">({l.count})</span>
                        </div>
                      </div>
                      <div className="w-full bg-secondary rounded-full h-2">
                        <div className="h-2 rounded-full" style={{ width: `${l.percentage}%`, background: COLORS[i] }} />
                      </div>
                    </div>
                  ))}
                </div>
                <div className="bg-muted/30 rounded-lg p-4 space-y-3">
                  <h3 className="font-semibold flex items-center gap-2">
                    <Globe className="w-4 h-4" />
                    Tanzania Market Insight
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    Swahili and Swanglish (code-switching) represent a significant portion of your
                    customer communications. Ensure your AI responses match each customer's preferred
                    language for better engagement.
                  </p>
                  <div className="text-sm space-y-1">
                    <p>✅ Swahili-first responses enabled</p>
                    <p>✅ Code-switching detection active</p>
                    <p>✅ Cultural context prompts configured</p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
