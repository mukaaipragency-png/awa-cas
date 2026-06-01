'use client'

import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  MessageSquare, Phone, Users, Send, Settings, Bot, Globe, Plus,
  Circle, CheckCircle2, AlertCircle, ArrowRight, Filter, Search,
  Wifi, Clock, Star
} from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Progress } from '@/components/ui/progress'
import { api } from '@/lib/api'
import { toast } from 'sonner'

const STATUS_COLORS: Record<string, string> = {
  active:    'text-green-600',
  waiting_ai:'text-yellow-600',
  escalated: 'text-red-600',
  closed:    'text-gray-400',
}

const LANG_BADGE: Record<string, string> = {
  sw:     'bg-green-100 text-green-800',
  en:     'bg-blue-100 text-blue-800',
  'sw-mix': 'bg-purple-100 text-purple-800',
}

export default function WhatsAppPage() {
  const [selectedConv, setSelectedConv] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const qc = useQueryClient()

  const { data: accounts = [] } = useQuery({
    queryKey: ['wa-accounts'],
    queryFn: () => api.get('/whatsapp/accounts').then(r => r.data),
  })

  const { data: conversations = [], isLoading } = useQuery({
    queryKey: ['wa-conversations'],
    queryFn: () => api.get('/whatsapp/conversations?limit=100').then(r => r.data),
    refetchInterval: 10000,
  })

  const { data: stats } = useQuery({
    queryKey: ['wa-stats'],
    queryFn: () => api.get('/whatsapp/stats').then(r => r.data),
  })

  const filtered = conversations.filter((c: any) =>
    !searchQuery ||
    c.contact_phone?.includes(searchQuery) ||
    c.contact_name?.toLowerCase().includes(searchQuery.toLowerCase())
  )

  const statusCounts = conversations.reduce((acc: any, c: any) => {
    acc[c.status] = (acc[c.status] || 0) + 1
    return acc
  }, {})

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">WhatsApp Automation</h1>
          <p className="text-muted-foreground text-sm mt-1">
            AI-powered WhatsApp Business conversations • Tanzania 🇹🇿
          </p>
        </div>
        <Button className="gap-2">
          <Plus className="w-4 h-4" />
          Connect Account
        </Button>
      </div>

      {/* Account Status */}
      {accounts.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-12 space-y-4">
            <div className="w-16 h-16 bg-green-50 dark:bg-green-900/20 rounded-full flex items-center justify-center">
              <MessageSquare className="w-8 h-8 text-green-600" />
            </div>
            <div className="text-center">
              <h3 className="font-semibold text-lg">Connect WhatsApp Business</h3>
              <p className="text-muted-foreground text-sm mt-1 max-w-sm">
                Unganisha akaunti yako ya WhatsApp Business na AI itajibu ujumbe kwa Kiswahili au Kingereza.
              </p>
            </div>
            <div className="flex gap-3">
              <Button variant="default" className="gap-2">
                <Wifi className="w-4 h-4" />
                Meta WhatsApp API
              </Button>
              <Button variant="outline" className="gap-2">
                <Phone className="w-4 h-4" />
                Twilio (Sandbox)
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {[
            { label: 'Total Conversations', value: conversations.length, icon: MessageSquare, color: 'text-green-600', bg: 'bg-green-50' },
            { label: 'Active Now', value: statusCounts['active'] || 0, icon: Circle, color: 'text-blue-600', bg: 'bg-blue-50' },
            { label: 'Leads Collected', value: stats?.total_leads || 0, icon: Star, color: 'text-purple-600', bg: 'bg-purple-50' },
            { label: 'Escalated', value: statusCounts['escalated'] || 0, icon: AlertCircle, color: 'text-red-500', bg: 'bg-red-50' },
          ].map(s => (
            <Card key={s.label} className="awa-card-hover">
              <CardContent className="p-5">
                <div className={`inline-flex p-2 rounded-lg ${s.bg} mb-3`}>
                  <s.icon className={`w-5 h-5 ${s.color}`} />
                </div>
                <p className="text-2xl font-bold">{s.value}</p>
                <p className="text-sm text-muted-foreground">{s.label}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Conversations List */}
        <div className="lg:col-span-1">
          <Card className="h-full">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">Conversations</CardTitle>
                <Badge variant="secondary">{conversations.length}</Badge>
              </div>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                <Input
                  placeholder="Tafuta... / Search..."
                  className="pl-8 h-8 text-sm"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                />
              </div>
            </CardHeader>
            <CardContent className="p-0 overflow-y-auto max-h-[500px] custom-scroll">
              {isLoading ? (
                <div className="p-4 text-center text-muted-foreground text-sm">Loading...</div>
              ) : filtered.length === 0 ? (
                <div className="p-6 text-center text-muted-foreground text-sm">
                  Hakuna mazungumzo / No conversations yet
                </div>
              ) : (
                filtered.map((conv: any) => (
                  <button
                    key={conv.id}
                    onClick={() => setSelectedConv(conv.id)}
                    className={`w-full text-left px-4 py-3 border-b hover:bg-accent/50 transition-colors ${selectedConv === conv.id ? 'bg-accent' : ''}`}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="w-8 h-8 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center flex-shrink-0">
                          <span className="text-xs font-medium text-green-700">
                            {(conv.contact_name || conv.contact_phone || '?').charAt(0).toUpperCase()}
                          </span>
                        </div>
                        <div className="min-w-0">
                          <p className="font-medium text-sm truncate">
                            {conv.contact_name || conv.contact_phone}
                          </p>
                          <p className="text-xs text-muted-foreground">{conv.contact_phone}</p>
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-1 flex-shrink-0">
                        <span className={`text-xs ${STATUS_COLORS[conv.status] || 'text-muted-foreground'}`}>
                          {conv.status === 'active' ? '● Active' : conv.status}
                        </span>
                        {conv.detected_language && (
                          <span className={`text-xs px-1.5 py-0.5 rounded font-medium ${LANG_BADGE[conv.detected_language] || 'bg-gray-100'}`}>
                            {conv.detected_language}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center justify-between mt-1.5">
                      <span className="text-xs text-muted-foreground">{conv.total_messages} msgs</span>
                      {conv.lead_stage && (
                        <Badge variant="outline" className="text-xs h-4">
                          {conv.lead_stage}
                        </Badge>
                      )}
                    </div>
                  </button>
                ))
              )}
            </CardContent>
          </Card>
        </div>

        {/* Conversation Detail + Bot Config */}
        <div className="lg:col-span-2 space-y-4">
          {selectedConv ? (
            <ConversationDetail conversationId={selectedConv} />
          ) : (
            <BotConfiguration accounts={accounts} />
          )}
        </div>
      </div>

      {/* Language Analytics */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Tanzania Language Analytics</CardTitle>
          <CardDescription>Mazungumzo kwa lugha / Conversations by language</CardDescription>
        </CardHeader>
        <CardContent>
          <LanguageBreakdown />
        </CardContent>
      </Card>
    </div>
  )
}

function ConversationDetail({ conversationId }: { conversationId: string }) {
  const [reply, setReply] = useState('')
  const { data: messages = [] } = useQuery({
    queryKey: ['wa-messages', conversationId],
    queryFn: () => api.get(`/whatsapp/conversations/${conversationId}/messages`).then(r => r.data),
    refetchInterval: 5000,
  })

  return (
    <Card className="h-full">
      <CardHeader className="pb-3 border-b">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base">Mazungumzo / Conversation</CardTitle>
          <div className="flex gap-2">
            <Button variant="outline" size="sm">
              <Bot className="w-3.5 h-3.5 mr-1.5" />
              AI On
            </Button>
            <Button variant="outline" size="sm">
              <Users className="w-3.5 h-3.5 mr-1.5" />
              Take Over
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        <div className="h-80 overflow-y-auto custom-scroll p-4 space-y-3">
          {messages.length === 0 ? (
            <div className="text-center text-muted-foreground text-sm py-8">
              Hakuna ujumbe / No messages loaded
            </div>
          ) : (
            messages.map((msg: any) => (
              <div
                key={msg.id}
                className={`flex ${msg.direction === 'inbound' ? 'justify-start' : 'justify-end'}`}
              >
                <div className={`max-w-xs px-3 py-2 rounded-2xl text-sm ${
                  msg.direction === 'inbound'
                    ? 'bg-white dark:bg-slate-800 border shadow-sm'
                    : 'bg-green-600 text-white'
                }`}>
                  {msg.text_body}
                  {msg.is_ai_generated && (
                    <p className="text-xs opacity-70 mt-1 flex items-center gap-1">
                      <Bot className="w-3 h-3" /> AI
                    </p>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
        <div className="border-t p-3 flex gap-2">
          <Input
            placeholder="Andika ujumbe / Type message..."
            value={reply}
            onChange={e => setReply(e.target.value)}
            className="flex-1"
          />
          <Button size="sm" disabled={!reply.trim()}>
            <Send className="w-4 h-4" />
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

function BotConfiguration({ accounts }: { accounts: any[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <Bot className="w-4 h-4" />
          Bot Configuration
        </CardTitle>
        <CardDescription>Configure your WhatsApp AI bot behavior</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          {[
            { label: 'Welcome Message', desc: 'Automated greeting for new contacts', icon: MessageSquare, color: 'text-blue-600', bg: 'bg-blue-50' },
            { label: 'FAQ System', desc: 'Auto-answer common questions', icon: Bot, color: 'text-purple-600', bg: 'bg-purple-50' },
            { label: 'Lead Collection', desc: 'Capture contact details', icon: Users, color: 'text-green-600', bg: 'bg-green-50' },
            { label: 'Appointment Booking', desc: 'Schedule meetings via chat', icon: Clock, color: 'text-orange-600', bg: 'bg-orange-50' },
          ].map(item => (
            <button
              key={item.label}
              className="flex flex-col items-start p-4 rounded-lg border hover:bg-accent/50 transition-colors text-left"
            >
              <div className={`p-2 rounded-lg ${item.bg} mb-3`}>
                <item.icon className={`w-4 h-4 ${item.color}`} />
              </div>
              <p className="text-sm font-medium">{item.label}</p>
              <p className="text-xs text-muted-foreground mt-1">{item.desc}</p>
            </button>
          ))}
        </div>

        <div className="bg-green-50 dark:bg-green-900/20 rounded-lg p-4">
          <h4 className="text-sm font-medium text-green-800 dark:text-green-400 mb-2">
            Tanzania Localization Active
          </h4>
          <div className="space-y-1">
            {[
              '✓ Swahili language support enabled',
              '✓ Swanglish (code-switching) detection',
              '✓ Tanzania timezone (EAT UTC+3)',
              '✓ M-Pesa payment flow ready',
              '✓ Local business hours (Mon-Fri 8am-6pm)',
            ].map(item => (
              <p key={item} className="text-xs text-green-700 dark:text-green-300">{item}</p>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

function LanguageBreakdown() {
  const { data } = useQuery({
    queryKey: ['wa-language'],
    queryFn: () => api.get('/analytics/whatsapp/language-breakdown').then(r => r.data),
  })

  const languages = data?.languages || [
    { language: 'en', count: 45, percentage: 45 },
    { language: 'sw', count: 38, percentage: 38 },
    { language: 'sw-mix', count: 17, percentage: 17 },
  ]

  const LANG_LABELS: Record<string, string> = {
    en: 'English', sw: 'Kiswahili', 'sw-mix': 'Swanglish'
  }
  const LANG_COLORS: Record<string, string> = {
    en: 'bg-blue-500', sw: 'bg-green-500', 'sw-mix': 'bg-purple-500'
  }

  return (
    <div className="space-y-3">
      {languages.map((l: any) => (
        <div key={l.language} className="space-y-1">
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium">{LANG_LABELS[l.language] || l.language}</span>
            <div className="flex items-center gap-3">
              <span className="text-muted-foreground">{l.count} conversations</span>
              <span className="font-bold">{l.percentage}%</span>
            </div>
          </div>
          <div className="h-2 bg-secondary rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full ${LANG_COLORS[l.language] || 'bg-gray-400'}`}
              style={{ width: `${l.percentage}%` }}
            />
          </div>
        </div>
      ))}
      <p className="text-xs text-muted-foreground mt-2">
        Total: {data?.total_conversations || 0} conversations analyzed
      </p>
    </div>
  )
}

// Missing import for Clock
function Clock({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <circle cx="12" cy="12" r="10"/>
      <polyline points="12 6 12 12 16 14"/>
    </svg>
  )
}
