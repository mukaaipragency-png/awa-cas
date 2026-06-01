'use client'

import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Mail, RefreshCw, CheckCircle, AlertTriangle, Clock, User,
  Sparkles, Eye, Send, ArrowRight, Filter, Search
} from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { api } from '@/lib/api'
import { cn } from '@/lib/utils'
import { EmailDetailModal } from '@/components/email/EmailDetailModal'
import { ConnectEmailModal } from '@/components/email/ConnectEmailModal'

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: any }> = {
  auto_replied: { label: 'Auto Replied', color: 'status-auto-replied', icon: CheckCircle },
  escalated: { label: 'Escalated', color: 'status-escalated', icon: AlertTriangle },
  awaiting_approval: { label: 'Awaiting Approval', color: 'status-awaiting', icon: Clock },
  pending: { label: 'Pending', color: 'status-pending', icon: Clock },
  sent: { label: 'Sent', color: 'status-auto-replied', icon: Send },
}

const INTENT_LABELS: Record<string, string> = {
  support: '🎧 Support',
  sales_inquiry: '💼 Sales',
  complaint: '😤 Complaint',
  booking: '📅 Booking',
  information: 'ℹ️ Info',
  follow_up: '🔁 Follow-up',
  spam: '🚫 Spam',
  other: '📧 Other',
}

export default function EmailAutomationPage() {
  const [selectedMessage, setSelectedMessage] = useState<any>(null)
  const [showConnectModal, setShowConnectModal] = useState(false)
  const [activeTab, setActiveTab] = useState('all')
  const [searchQuery, setSearchQuery] = useState('')
  const queryClient = useQueryClient()

  const { data: accounts = [], isLoading: loadingAccounts } = useQuery({
    queryKey: ['email-accounts'],
    queryFn: () => api.get('/email/accounts').then(r => r.data),
  })

  const { data: messages = [], isLoading } = useQuery({
    queryKey: ['email-messages', activeTab],
    queryFn: () => api.get(`/email/messages${activeTab !== 'all' ? `?status=${activeTab}` : ''}`).then(r => r.data),
    refetchInterval: 30000,
  })

  const { data: stats } = useQuery({
    queryKey: ['email-stats'],
    queryFn: () => api.get('/email/stats').then(r => r.data),
  })

  const syncMutation = useMutation({
    mutationFn: (accountId: string) => api.post(`/email/process/${accountId}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['email-messages'] }),
  })

  const approveMutation = useMutation({
    mutationFn: ({ messageId, draft }: { messageId: string; draft: string }) =>
      api.post('/email/approve-reply', { message_id: messageId, approved_draft: draft, send_immediately: true }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['email-messages'] })
      setSelectedMessage(null)
    },
  })

  const filtered = messages.filter((m: any) =>
    !searchQuery ||
    m.sender?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    m.subject?.toLowerCase().includes(searchQuery.toLowerCase())
  )

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Email Automation</h1>
          <p className="text-muted-foreground text-sm mt-1">
            AI-powered email processing • {accounts.length} account{accounts.length !== 1 ? 's' : ''} connected
          </p>
        </div>
        <div className="flex gap-2">
          {accounts.map((acct: any) => (
            <Button
              key={acct.id}
              variant="outline"
              size="sm"
              onClick={() => syncMutation.mutate(acct.id)}
              disabled={syncMutation.isPending}
            >
              <RefreshCw className={cn("w-4 h-4 mr-2", syncMutation.isPending && "animate-spin")} />
              Sync {acct.email}
            </Button>
          ))}
          <Button size="sm" onClick={() => setShowConnectModal(true)}>
            <Mail className="w-4 h-4 mr-2" />
            Connect Gmail
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Total Received', value: stats?.total_messages ?? 0, icon: Mail },
          { label: 'Auto Replied', value: stats?.auto_replied ?? 0, icon: CheckCircle },
          { label: 'Leads Detected', value: stats?.leads_detected ?? 0, icon: Sparkles },
          { label: 'Auto Reply Rate', value: `${stats?.auto_reply_rate ?? 0}%`, icon: ArrowRight },
        ].map((s) => (
          <Card key={s.label}>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <s.icon className="w-5 h-5 text-primary" />
                <div>
                  <p className="text-xl font-bold">{s.value}</p>
                  <p className="text-xs text-muted-foreground">{s.label}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Messages Table */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle>Messages</CardTitle>
            <div className="relative w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search emails..."
                className="pl-9 h-8"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <div className="px-4">
              <TabsList className="h-9">
                <TabsTrigger value="all" className="text-xs">All</TabsTrigger>
                <TabsTrigger value="awaiting_approval" className="text-xs">Needs Review</TabsTrigger>
                <TabsTrigger value="auto_replied" className="text-xs">Auto Replied</TabsTrigger>
                <TabsTrigger value="escalated" className="text-xs">Escalated</TabsTrigger>
              </TabsList>
            </div>

            <TabsContent value={activeTab} className="mt-0">
              {isLoading ? (
                <div className="flex items-center justify-center h-32 text-muted-foreground text-sm">
                  Loading emails...
                </div>
              ) : filtered.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-32 text-muted-foreground">
                  <Mail className="w-8 h-8 mb-2 opacity-40" />
                  <p className="text-sm">No emails found</p>
                </div>
              ) : (
                <div className="divide-y">
                  {filtered.map((msg: any) => {
                    const status = STATUS_CONFIG[msg.status] || STATUS_CONFIG.pending
                    const StatusIcon = status.icon
                    return (
                      <div
                        key={msg.id}
                        className="flex items-center gap-4 px-4 py-3 hover:bg-accent/50 cursor-pointer"
                        onClick={() => setSelectedMessage(msg)}
                      >
                        {/* Sender avatar */}
                        <div className="w-8 h-8 bg-primary/10 rounded-full flex items-center justify-center flex-shrink-0">
                          <User className="w-4 h-4 text-primary" />
                        </div>

                        {/* Content */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-medium truncate">{msg.sender}</p>
                            {msg.is_lead && (
                              <Badge variant="outline" className="text-xs bg-yellow-50 text-yellow-700 border-yellow-200">
                                Lead
                              </Badge>
                            )}
                          </div>
                          <p className="text-sm text-muted-foreground truncate">{msg.subject}</p>
                        </div>

                        {/* Meta */}
                        <div className="flex items-center gap-3 flex-shrink-0">
                          {msg.intent && (
                            <span className="text-xs text-muted-foreground">
                              {INTENT_LABELS[msg.intent] || msg.intent}
                            </span>
                          )}
                          {msg.detected_language && (
                            <span className={`lang-${msg.detected_language === 'sw' ? 'sw' : msg.detected_language === 'sw-mix' ? 'mix' : 'en'}`}>
                              {msg.detected_language}
                            </span>
                          )}
                          <div className={cn("flex items-center gap-1 text-xs px-2 py-0.5 rounded-full", status.color)}>
                            <StatusIcon className="w-3 h-3" />
                            {status.label}
                          </div>
                          <span className="text-xs text-muted-foreground">
                            {new Date(msg.created_at).toLocaleDateString()}
                          </span>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {/* Modals */}
      {selectedMessage && (
        <EmailDetailModal
          message={selectedMessage}
          onClose={() => setSelectedMessage(null)}
          onApprove={(draft) => approveMutation.mutate({ messageId: selectedMessage.id, draft })}
          isApproving={approveMutation.isPending}
        />
      )}
      {showConnectModal && (
        <ConnectEmailModal onClose={() => setShowConnectModal(false)} />
      )}
    </div>
  )
}
