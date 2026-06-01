'use client'

import { useQuery } from '@tanstack/react-query'
import {
  Mail, MessageSquare, Bot, TrendingUp, Users, Zap,
  ArrowUp, ArrowDown, Clock, CheckCircle, AlertTriangle
} from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { api } from '@/lib/api'
import { OverviewChart } from '@/components/dashboard/OverviewChart'
import { RecentEmails } from '@/components/dashboard/RecentEmails'
import { WhatsAppStats } from '@/components/dashboard/WhatsAppStats'
import { AIUsageCard } from '@/components/dashboard/AIUsageCard'

export default function DashboardPage() {
  const { data: overview, isLoading } = useQuery({
    queryKey: ['analytics-overview'],
    queryFn: () => api.get('/analytics/overview?days=30').then(r => r.data),
    refetchInterval: 60000,
  })

  const stats = [
    {
      title: 'Emails Processed',
      value: overview?.email?.total_received ?? 0,
      change: '+12%',
      trend: 'up',
      icon: Mail,
      color: 'text-blue-600',
      bg: 'bg-blue-50 dark:bg-blue-950',
      sub: `${overview?.email?.auto_reply_rate ?? 0}% auto-replied`,
    },
    {
      title: 'WhatsApp Chats',
      value: overview?.whatsapp?.total_conversations ?? 0,
      change: '+28%',
      trend: 'up',
      icon: MessageSquare,
      color: 'text-green-600',
      bg: 'bg-green-50 dark:bg-green-950',
      sub: `${overview?.whatsapp?.total_messages_inbound ?? 0} messages`,
    },
    {
      title: 'Leads Detected',
      value: overview?.email?.leads_detected ?? 0,
      change: '+8%',
      trend: 'up',
      icon: TrendingUp,
      color: 'text-purple-600',
      bg: 'bg-purple-50 dark:bg-purple-950',
      sub: 'Across all channels',
    },
    {
      title: 'AI Conversations',
      value: overview?.agents?.total_conversations ?? 0,
      change: '+35%',
      trend: 'up',
      icon: Bot,
      color: 'text-orange-600',
      bg: 'bg-orange-50 dark:bg-orange-950',
      sub: 'Multi-agent system',
    },
  ]

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-muted-foreground text-sm mt-1">
            AI Communication Automation Overview • Tanzania 🇹🇿
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="gap-1">
            <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
            All Systems Active
          </Badge>
          <Button size="sm">
            <Zap className="w-4 h-4 mr-2" />
            Quick Action
          </Button>
        </div>
      </div>

      {/* KPI Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat) => (
          <Card key={stat.title} className="awa-card-hover">
            <CardContent className="p-5">
              <div className="flex items-start justify-between">
                <div className={`p-2 rounded-lg ${stat.bg}`}>
                  <stat.icon className={`w-5 h-5 ${stat.color}`} />
                </div>
                <div className={`flex items-center gap-1 text-xs font-medium ${
                  stat.trend === 'up' ? 'text-green-600' : 'text-red-500'
                }`}>
                  {stat.trend === 'up' ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />}
                  {stat.change}
                </div>
              </div>
              <div className="mt-3">
                <p className="text-2xl font-bold">{stat.value.toLocaleString()}</p>
                <p className="text-sm font-medium text-foreground mt-0.5">{stat.title}</p>
                <p className="text-xs text-muted-foreground mt-0.5">{stat.sub}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Activity Overview</CardTitle>
              <CardDescription>Email & WhatsApp activity (last 30 days)</CardDescription>
            </CardHeader>
            <CardContent>
              <OverviewChart />
            </CardContent>
          </Card>
        </div>
        <Card>
          <CardHeader>
            <CardTitle>Language Distribution</CardTitle>
            <CardDescription>Tanzania market insights</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {[
                { lang: 'English', pct: 45, cls: 'lang-en', color: 'bg-blue-500' },
                { lang: 'Swahili', pct: 38, cls: 'lang-sw', color: 'bg-green-500' },
                { lang: 'Swanglish', pct: 17, cls: 'lang-mix', color: 'bg-purple-500' },
              ].map((l) => (
                <div key={l.lang} className="space-y-1">
                  <div className="flex items-center justify-between text-sm">
                    <span className={l.cls}>{l.lang}</span>
                    <span className="font-medium">{l.pct}%</span>
                  </div>
                  <div className="w-full bg-secondary rounded-full h-2">
                    <div className={`${l.color} h-2 rounded-full`} style={{ width: `${l.pct}%` }} />
                  </div>
                </div>
              ))}
              <p className="text-xs text-muted-foreground pt-2">
                Based on {overview?.whatsapp?.total_conversations ?? 0} conversations
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Bottom Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <RecentEmails />
        </div>
        <div className="space-y-4">
          <WhatsAppStats />
          <AIUsageCard />
        </div>
      </div>

      {/* Quick Actions */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Quick Actions</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              { label: 'Sync Emails', icon: Mail, href: '/dashboard/email' },
              { label: 'View WhatsApp', icon: MessageSquare, href: '/dashboard/whatsapp' },
              { label: 'Upload Document', icon: Bot, href: '/dashboard/knowledge' },
              { label: 'View Analytics', icon: TrendingUp, href: '/dashboard/analytics' },
            ].map((action) => (
              <Button key={action.label} variant="outline" className="h-auto py-4 flex-col gap-2" asChild>
                <a href={action.href}>
                  <action.icon className="w-5 h-5" />
                  <span className="text-xs">{action.label}</span>
                </a>
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
