'use client'

import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Puzzle, Check, Plus, Settings, ExternalLink, Zap, RefreshCw,
  Globe, Mail, MessageSquare, Database, Calendar, DollarSign, Users
} from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Switch } from '@/components/ui/switch'
import { api } from '@/lib/api'
import { toast } from 'sonner'

const INTEGRATIONS = [
  // CRM
  { id: 'hubspot',     category: 'crm',    name: 'HubSpot',        icon: '🟠', desc: 'Sync leads, contacts, and deals automatically', status: 'available' },
  { id: 'salesforce',  category: 'crm',    name: 'Salesforce',     icon: '☁️',  desc: 'Enterprise CRM with full pipeline sync', status: 'available' },
  { id: 'zoho',        category: 'crm',    name: 'Zoho CRM',       icon: '🔵', desc: 'Affordable CRM for growing teams', status: 'available' },
  // Communication
  { id: 'gmail',       category: 'email',  name: 'Gmail',          icon: '📧', desc: 'AI-powered Gmail automation', status: 'connected' },
  { id: 'outlook',     category: 'email',  name: 'Outlook 365',    icon: '📨', desc: 'Microsoft 365 email automation', status: 'available' },
  // Productivity
  { id: 'google_sheets', category: 'data', name: 'Google Sheets',  icon: '📊', desc: 'Export leads and analytics to sheets', status: 'available' },
  { id: 'airtable',    category: 'data',   name: 'Airtable',       icon: '📋', desc: 'Flexible database for leads and contacts', status: 'available' },
  { id: 'notion',      category: 'data',   name: 'Notion',         icon: '📝', desc: 'Sync knowledge base with Notion pages', status: 'available' },
  // Scheduling
  { id: 'calendly',    category: 'calendar', name: 'Calendly',     icon: '📅', desc: 'AI books appointments automatically', status: 'available' },
  { id: 'google_cal',  category: 'calendar', name: 'Google Calendar', icon: '📆', desc: 'Sync meetings and appointments', status: 'available' },
  // Payments
  { id: 'stripe',      category: 'payment', name: 'Stripe',        icon: '💳', desc: 'Payment processing and subscriptions', status: 'connected' },
  { id: 'mpesa',       category: 'payment', name: 'M-Pesa',        icon: '📱', desc: 'Tanzania mobile money integration', status: 'available' },
  // Automation
  { id: 'zapier',      category: 'automation', name: 'Zapier',     icon: '⚡', desc: 'Connect to 9,000+ apps via Zapier', status: 'available' },
  { id: 'make',        category: 'automation', name: 'Make.com',   icon: '🔧', desc: 'Visual automation with advanced logic', status: 'available' },
  { id: 'n8n',         category: 'automation', name: 'n8n',        icon: '🔄', desc: 'Self-hosted automation engine (included)', status: 'active' },
  // Video
  { id: 'zoom',        category: 'video',  name: 'Zoom',           icon: '📹', desc: 'AI-scheduled Zoom meetings', status: 'available' },
  { id: 'google_meet', category: 'video',  name: 'Google Meet',    icon: '🎥', desc: 'Schedule Google Meet calls', status: 'available' },
]

const CATEGORIES = [
  { id: 'all', label: 'All Integrations' },
  { id: 'crm', label: 'CRM' },
  { id: 'email', label: 'Email' },
  { id: 'data', label: 'Data & Sheets' },
  { id: 'calendar', label: 'Calendar' },
  { id: 'payment', label: 'Payments' },
  { id: 'automation', label: 'Automation' },
  { id: 'video', label: 'Video' },
]

const STATUS_CONFIG: Record<string, { label: string; variant: any; className: string }> = {
  connected: { label: 'Connected', variant: 'success', className: 'border-green-500' },
  active:    { label: 'Active',    variant: 'success', className: 'border-green-500' },
  available: { label: 'Available', variant: 'secondary', className: '' },
  coming:    { label: 'Soon',      variant: 'outline',  className: 'opacity-60' },
}

export default function IntegrationsPage() {
  const [activeCategory, setActiveCategory] = useState('all')
  const [search, setSearch] = useState('')
  const qc = useQueryClient()

  const { data: connectedIntegrations = [] } = useQuery({
    queryKey: ['integrations'],
    queryFn: () => api.get('/integrations').then(r => r.data),
  })

  const connect = useMutation({
    mutationFn: (id: string) => api.post(`/integrations/${id}/connect`).then(r => r.data),
    onSuccess: (data, id) => {
      qc.invalidateQueries({ queryKey: ['integrations'] })
      if (data.auth_url) window.open(data.auth_url, '_blank')
      else toast.success(`${id} connected successfully!`)
    },
    onError: (_: any, id: string) => toast.error(`Failed to connect ${id}`),
  })

  const filtered = INTEGRATIONS.filter(int => {
    const matchesCategory = activeCategory === 'all' || int.category === activeCategory
    const matchesSearch = !search || int.name.toLowerCase().includes(search.toLowerCase())
    return matchesCategory && matchesSearch
  })

  const connectedIds = new Set(connectedIntegrations.map((i: any) => i.integration_type))

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Integrations</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Connect AWA-CAS with your favorite tools
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="gap-1.5">
            <div className="w-2 h-2 bg-green-500 rounded-full" />
            {connectedIntegrations.length} Active
          </Badge>
          <Button variant="outline" size="sm" className="gap-1.5">
            <ExternalLink className="w-3.5 h-3.5" />
            n8n Workflows
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-4">
        {[
          { label: 'Available', value: INTEGRATIONS.length, icon: Puzzle },
          { label: 'Connected', value: connectedIntegrations.length, icon: Check },
          { label: 'Automation Runs', value: '1,247', icon: Zap },
          { label: 'Data Synced', value: '45K', icon: RefreshCw },
        ].map(s => (
          <Card key={s.label}>
            <CardContent className="p-4">
              <s.icon className="w-4 h-4 text-muted-foreground mb-2" />
              <p className="text-xl font-bold">{s.value}</p>
              <p className="text-xs text-muted-foreground">{s.label}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Category filter + Search */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex gap-2 overflow-x-auto">
          {CATEGORIES.map(cat => (
            <button
              key={cat.id}
              onClick={() => setActiveCategory(cat.id)}
              className={`px-3 py-1.5 rounded-full text-sm font-medium transition-all whitespace-nowrap ${
                activeCategory === cat.id
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-muted text-muted-foreground hover:text-foreground'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
        <input
          type="search"
          placeholder="Search integrations..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="ml-auto h-9 px-3 text-sm bg-background border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20 w-48"
        />
      </div>

      {/* Integration Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map(int => {
          const isConnected = connectedIds.has(int.id) || int.status === 'connected' || int.status === 'active'
          const sc = STATUS_CONFIG[isConnected ? 'connected' : int.status] || STATUS_CONFIG.available

          return (
            <Card
              key={int.id}
              className={`awa-card-hover ${sc.className}`}
            >
              <CardContent className="p-5">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-muted flex items-center justify-center text-xl">
                      {int.icon}
                    </div>
                    <div>
                      <p className="font-medium text-sm">{int.name}</p>
                      <Badge variant={sc.variant} className="text-xs mt-0.5">{sc.label}</Badge>
                    </div>
                  </div>
                  {isConnected && (
                    <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse mt-1" />
                  )}
                </div>
                <p className="text-xs text-muted-foreground mb-4 leading-relaxed">{int.desc}</p>
                <div className="flex items-center gap-2">
                  {isConnected ? (
                    <>
                      <Button variant="outline" size="sm" className="flex-1 text-xs h-8">
                        <Settings className="w-3 h-3 mr-1.5" />
                        Configure
                      </Button>
                      <Button variant="ghost" size="sm" className="h-8 text-xs text-muted-foreground">
                        Disconnect
                      </Button>
                    </>
                  ) : (
                    <Button
                      size="sm"
                      className="flex-1 text-xs h-8"
                      variant="outline"
                      disabled={connect.isPending}
                      onClick={() => connect.mutate(int.id)}
                    >
                      <Plus className="w-3 h-3 mr-1.5" />
                      Connect
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          )
        })}
      </div>

      {/* n8n Feature */}
      <Card className="border-primary/30 bg-gradient-to-r from-blue-50 to-purple-50 dark:from-blue-900/20 dark:to-purple-900/20">
        <CardContent className="p-6">
          <div className="flex items-start justify-between">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 bg-white dark:bg-slate-800 rounded-xl shadow-sm flex items-center justify-center text-2xl">
                🔄
              </div>
              <div>
                <h3 className="font-semibold text-lg">n8n Automation Engine (Included)</h3>
                <p className="text-muted-foreground text-sm mt-1 max-w-lg">
                  AWA-CAS includes a full n8n instance for visual workflow automation.
                  Create complex multi-step automations connecting any of your apps.
                </p>
                <div className="flex flex-wrap gap-2 mt-3">
                  {['Email → WhatsApp', 'Lead → CRM', 'WhatsApp → Google Sheets', 'Calendly → Zoom', 'Stripe → Notification'].map(flow => (
                    <Badge key={flow} variant="outline" className="text-xs">{flow}</Badge>
                  ))}
                </div>
              </div>
            </div>
            <Button className="gap-2 flex-shrink-0" onClick={() => window.open('http://localhost:5678', '_blank')}>
              <ExternalLink className="w-4 h-4" />
              Open n8n
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
