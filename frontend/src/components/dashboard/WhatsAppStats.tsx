'use client'
import { useQuery } from '@tanstack/react-query'
import { MessageSquare } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { api } from '@/lib/api'

export function WhatsAppStats() {
  const { data } = useQuery({
    queryKey: ['analytics-overview-wa'],
    queryFn: () => api.get('/analytics/overview?days=7').then(r => r.data),
  })
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-green-500" />WhatsApp (7d)
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {[
          { label: 'Conversations', value: data?.whatsapp?.total_conversations ?? 0 },
          { label: 'Messages In', value: data?.whatsapp?.total_messages_inbound ?? 0 },
        ].map((s) => (
          <div key={s.label} className="flex justify-between text-sm">
            <span className="text-muted-foreground">{s.label}</span>
            <span className="font-semibold">{s.value}</span>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}
