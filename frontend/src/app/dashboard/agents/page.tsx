'use client'

import { useState } from 'react'
import { useQuery, useMutation } from '@tanstack/react-query'
import {
  Bot, Send, RefreshCw, Users, TrendingUp, ShoppingCart, Calendar,
  BookOpen, Megaphone, Settings2, Zap, Brain, CircleUser, ChevronRight,
  BarChart3, Clock, CheckCircle2, AlertTriangle
} from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { api } from '@/lib/api'
import { toast } from 'sonner'

const AGENTS = [
  { id: 'sales',               name: 'Juma',   role: 'Sales Agent',              icon: ShoppingCart, color: 'text-orange-600', bg: 'bg-orange-50 dark:bg-orange-900/20', desc: 'Handles sales inquiries, product demos, and deal closing' },
  { id: 'support',             name: 'Amara',  role: 'Support Agent',            icon: Users,        color: 'text-blue-600',   bg: 'bg-blue-50 dark:bg-blue-900/20',   desc: 'Resolves customer issues and provides technical support' },
  { id: 'lead_qualification',  name: 'Zara',   role: 'Lead Qualification',       icon: TrendingUp,   color: 'text-purple-600', bg: 'bg-purple-50 dark:bg-purple-900/20', desc: 'Qualifies leads using BANT framework for Tanzanian market' },
  { id: 'appointment_booking', name: 'Baraka', role: 'Appointment Booking',      icon: Calendar,     color: 'text-green-600',  bg: 'bg-green-50 dark:bg-green-900/20',  desc: 'Books appointments in Tanzania business hours (EAT)' },
  { id: 'knowledge',           name: 'Elimu',  role: 'Knowledge Agent',          icon: BookOpen,     color: 'text-cyan-600',   bg: 'bg-cyan-50 dark:bg-cyan-900/20',    desc: 'Answers questions from the knowledge base with citations' },
  { id: 'marketing',           name: 'Nuru',   role: 'Marketing Agent',          icon: Megaphone,    color: 'text-pink-600',   bg: 'bg-pink-50 dark:bg-pink-900/20',    desc: 'Creates marketing content for email and WhatsApp campaigns' },
  { id: 'admin',               name: 'Admin',  role: 'Admin Agent',              icon: Settings2,    color: 'text-gray-600',   bg: 'bg-gray-50 dark:bg-gray-900/20',    desc: 'Internal admin tasks, reports, and coordination' },
]

interface Message { role: 'user' | 'assistant'; content: string; agent?: string }

export default function AgentsPage() {
  const [selectedAgent, setSelectedAgent] = useState<string>('support')
  const [language, setLanguage] = useState('en')
  const [message, setMessage] = useState('')
  const [messages, setMessages] = useState<Message[]>([])
  const [loading, setLoading] = useState(false)

  const { data: stats } = useQuery({
    queryKey: ['agent-stats'],
    queryFn: () => api.get('/agents/stats').then(r => r.data),
  })

  const sendMessage = async () => {
    if (!message.trim()) return
    const userMsg: Message = { role: 'user', content: message }
    setMessages(prev => [...prev, userMsg])
    setMessage('')
    setLoading(true)
    try {
      const res = await api.post('/agents/chat', {
        message: userMsg.content,
        agent_type: selectedAgent,
        language,
        context: {},
      })
      const aiMsg: Message = {
        role: 'assistant',
        content: res.data.response,
        agent: res.data.agent_used,
      }
      setMessages(prev => [...prev, aiMsg])
      if (res.data.escalated) {
        toast.warning('Conversation escalated to human agent')
      }
    } catch {
      toast.error('Failed to get AI response')
      setMessages(prev => prev.slice(0, -1))
      setMessage(userMsg.content)
    } finally {
      setLoading(false)
    }
  }

  const agent = AGENTS.find(a => a.id === selectedAgent) || AGENTS[0]

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">AI Multi-Agent System</h1>
          <p className="text-muted-foreground text-sm mt-1">
            LangGraph-powered specialized agents • Tanzania market ready
          </p>
        </div>
        <Badge variant="outline" className="gap-1.5">
          <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
          {AGENTS.length} Agents Active
        </Badge>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Total Conversations', value: stats?.total_conversations || 0, icon: Bot, color: 'text-blue-600', bg: 'bg-blue-50' },
          { label: 'Avg Response Time', value: `${stats?.avg_response_time_ms || 800}ms`, icon: Clock, color: 'text-green-600', bg: 'bg-green-50' },
          { label: 'Auto-Resolved', value: `${stats?.auto_resolved_pct || 78}%`, icon: CheckCircle2, color: 'text-purple-600', bg: 'bg-purple-50' },
          { label: 'Escalations', value: stats?.total_escalations || 0, icon: AlertTriangle, color: 'text-orange-500', bg: 'bg-orange-50' },
        ].map(s => (
          <Card key={s.label} className="awa-card-hover">
            <CardContent className="p-4">
              <div className={`inline-flex p-2 rounded-lg ${s.bg} mb-2`}>
                <s.icon className={`w-4 h-4 ${s.color}`} />
              </div>
              <p className="text-xl font-bold">{s.value}</p>
              <p className="text-xs text-muted-foreground">{s.label}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Agent Selector */}
        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">
            Select Agent
          </h3>
          {AGENTS.map(a => (
            <button
              key={a.id}
              onClick={() => { setSelectedAgent(a.id); setMessages([]) }}
              className={`w-full text-left p-3 rounded-lg border transition-all ${
                selectedAgent === a.id
                  ? 'border-primary bg-primary/5'
                  : 'hover:bg-accent/50 hover:border-primary/30'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <div className={`p-1.5 rounded-md ${a.bg}`}>
                  <a.icon className={`w-3.5 h-3.5 ${a.color}`} />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-medium leading-none">{a.name}</p>
                  <p className="text-xs text-muted-foreground mt-0.5 truncate">{a.role}</p>
                </div>
                {selectedAgent === a.id && <ChevronRight className="w-3.5 h-3.5 text-primary ml-auto" />}
              </div>
            </button>
          ))}
        </div>

        {/* Chat Interface */}
        <div className="lg:col-span-3">
          <Card className="flex flex-col h-[600px]">
            {/* Chat Header */}
            <CardHeader className="pb-3 border-b flex-shrink-0">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className={`p-2 rounded-lg ${agent.bg}`}>
                    <agent.icon className={`w-5 h-5 ${agent.color}`} />
                  </div>
                  <div>
                    <CardTitle className="text-base">{agent.name} — {agent.role}</CardTitle>
                    <CardDescription className="text-xs">{agent.desc}</CardDescription>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Select value={language} onValueChange={setLanguage}>
                    <SelectTrigger className="h-8 w-32 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="en">English</SelectItem>
                      <SelectItem value="sw">Kiswahili</SelectItem>
                      <SelectItem value="sw-mix">Swanglish</SelectItem>
                    </SelectContent>
                  </Select>
                  <Button variant="ghost" size="sm" onClick={() => setMessages([])}>
                    <RefreshCw className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </div>
            </CardHeader>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scroll">
              {messages.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-center space-y-3">
                  <div className={`p-4 rounded-2xl ${agent.bg}`}>
                    <agent.icon className={`w-8 h-8 ${agent.color}`} />
                  </div>
                  <div>
                    <p className="font-medium">Chat with {agent.name}</p>
                    <p className="text-sm text-muted-foreground mt-1">{agent.desc}</p>
                  </div>
                  <div className="flex flex-wrap gap-2 justify-center">
                    {getAgentSuggestions(selectedAgent, language).map(s => (
                      <button
                        key={s}
                        onClick={() => { setMessage(s) }}
                        className="text-xs px-3 py-1.5 rounded-full border hover:bg-accent transition-colors"
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                messages.map((msg, i) => (
                  <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                    {msg.role === 'assistant' && (
                      <div className={`w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 mr-2 ${agent.bg}`}>
                        <agent.icon className={`w-3.5 h-3.5 ${agent.color}`} />
                      </div>
                    )}
                    <div className={`max-w-sm lg:max-w-md px-4 py-2.5 rounded-2xl text-sm ${
                      msg.role === 'user'
                        ? 'bg-primary text-primary-foreground rounded-br-sm'
                        : 'bg-muted rounded-bl-sm'
                    }`}>
                      <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                      {msg.agent && msg.role === 'assistant' && (
                        <p className="text-xs opacity-60 mt-1 flex items-center gap-1">
                          <Bot className="w-3 h-3" /> {msg.agent}
                        </p>
                      )}
                    </div>
                  </div>
                ))
              )}
              {loading && (
                <div className="flex justify-start">
                  <div className={`w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 mr-2 ${agent.bg}`}>
                    <agent.icon className={`w-3.5 h-3.5 ${agent.color}`} />
                  </div>
                  <div className="bg-muted px-4 py-3 rounded-2xl rounded-bl-sm">
                    <div className="flex gap-1.5">
                      <div className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" />
                      <div className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce [animation-delay:0.1s]" />
                      <div className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce [animation-delay:0.2s]" />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Input */}
            <div className="border-t p-4 flex-shrink-0">
              <div className="flex gap-2">
                <Input
                  placeholder={language === 'sw' ? 'Andika ujumbe...' : 'Type a message...'}
                  value={message}
                  onChange={e => setMessage(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage() } }}
                  className="flex-1"
                />
                <Button onClick={sendMessage} disabled={loading || !message.trim()}>
                  <Send className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </Card>
        </div>
      </div>

      {/* Agent Architecture Diagram */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Multi-Agent Architecture</CardTitle>
          <CardDescription>LangGraph workflow — message routing and agent collaboration</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between overflow-x-auto pb-2">
            <div className="flex items-center gap-2 min-w-max">
              <div className="flex flex-col items-center gap-1">
                <div className="w-12 h-12 rounded-xl bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
                  <Brain className="w-6 h-6 text-blue-600" />
                </div>
                <span className="text-xs font-medium">Router</span>
              </div>
              <ChevronRight className="w-4 h-4 text-muted-foreground" />
              <div className="grid grid-cols-4 gap-2">
                {AGENTS.slice(0, 4).map(a => (
                  <div key={a.id} className="flex flex-col items-center gap-1">
                    <div className={`w-10 h-10 rounded-xl ${a.bg} flex items-center justify-center`}>
                      <a.icon className={`w-5 h-5 ${a.color}`} />
                    </div>
                    <span className="text-xs text-center leading-none">{a.name}</span>
                  </div>
                ))}
              </div>
              <ChevronRight className="w-4 h-4 text-muted-foreground" />
              <div className="flex flex-col items-center gap-1">
                <div className="w-12 h-12 rounded-xl bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
                  <CheckCircle2 className="w-6 h-6 text-green-600" />
                </div>
                <span className="text-xs font-medium">Validator</span>
              </div>
              <ChevronRight className="w-4 h-4 text-muted-foreground" />
              <div className="flex flex-col items-center gap-1">
                <div className="w-12 h-12 rounded-xl bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center">
                  <Zap className="w-6 h-6 text-purple-600" />
                </div>
                <span className="text-xs font-medium">Response</span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

function getAgentSuggestions(agentId: string, lang: string): string[] {
  const suggestions: Record<string, Record<string, string[]>> = {
    sales: {
      en: ['Tell me about your pricing plans', 'Can I schedule a demo?', 'What features do you offer?'],
      sw: ['Niambie kuhusu bei zenu', 'Ninaweza kupata demo?', 'Mnatoa nini?'],
    },
    support: {
      en: ['I have a technical issue', 'How do I reset my password?', 'The system is slow'],
      sw: ['Nina tatizo la kiufundi', 'Ninawezaje kubadilisha nywila?', 'Mfumo ni polepole'],
    },
    lead_qualification: {
      en: ['I am interested in your product', 'We are a school with 500 students'],
      sw: ['Mimi ni mganga wa biashara', 'Kampuni yetu ina wafanyakazi 50'],
    },
    appointment_booking: {
      en: ['Book me a meeting for tomorrow', 'Schedule a demo for next week'],
      sw: ['Nipange mkutano kesho', 'Panga demo wiki ijayo'],
    },
    knowledge: {
      en: ['What is AWA-CAS?', 'How does the WhatsApp bot work?'],
      sw: ['AWA-CAS ni nini?', 'Bot ya WhatsApp inafanyaje kazi?'],
    },
    marketing: {
      en: ['Write a WhatsApp promo message', 'Create an email campaign'],
      sw: ['Andika ujumbe wa WhatsApp', 'Tengeneza kampeni ya barua pepe'],
    },
    admin: {
      en: ['Show monthly report', 'List all active users'],
      sw: ['Onyesha ripoti ya mwezi', 'Orodhesha watumiaji wote'],
    },
  }
  return (suggestions[agentId]?.[lang] || suggestions[agentId]?.['en']) ?? ['How can you help me?']
}
