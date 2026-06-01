'use client'
import { useQuery } from '@tanstack/react-query'
import { Mail, CheckCircle, Clock, AlertTriangle } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { api } from '@/lib/api'
import { cn } from '@/lib/utils'

const STATUS_ICON: Record<string, any> = {
  auto_replied: CheckCircle,
  awaiting_approval: Clock,
  escalated: AlertTriangle,
  pending: Clock,
}
const STATUS_COLOR: Record<string, string> = {
  auto_replied: 'text-green-500',
  awaiting_approval: 'text-blue-500',
  escalated: 'text-red-500',
  pending: 'text-yellow-500',
}

export function RecentEmails() {
  const { data: messages = [] } = useQuery({
    queryKey: ['recent-emails'],
    queryFn: () => api.get('/email/messages?limit=8').then(r => r.data),
    refetchInterval: 30000,
  })

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <Mail className="w-4 h-4" />Recent Emails
        </CardTitle>
        <CardDescription>Latest AI-processed emails</CardDescription>
      </CardHeader>
      <CardContent className="p-0">
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-24 text-muted-foreground text-sm">
            No emails yet. Connect your Gmail account.
          </div>
        ) : (
          <div className="divide-y">
            {messages.slice(0, 6).map((msg: any) => {
              const Icon = STATUS_ICON[msg.status] || Clock
              return (
                <div key={msg.id} className="flex items-center gap-3 px-4 py-2.5 hover:bg-accent/30">
                  <Icon className={cn("w-4 h-4 flex-shrink-0", STATUS_COLOR[msg.status] || 'text-gray-400')} />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{msg.sender}</p>
                    <p className="text-xs text-muted-foreground truncate">{msg.subject}</p>
                  </div>
                  {msg.is_lead && <Badge variant="outline" className="text-xs shrink-0">Lead</Badge>}
                  {msg.detected_language && (
                    <span className={`lang-${msg.detected_language === 'sw' ? 'sw' : msg.detected_language === 'sw-mix' ? 'mix' : 'en'} shrink-0 text-xs`}>
                      {msg.detected_language}
                    </span>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
