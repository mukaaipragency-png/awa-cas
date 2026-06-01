'use client'
import { useQuery } from '@tanstack/react-query'
import { Zap } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { api } from '@/lib/api'

export function AIUsageCard() {
  const { data } = useQuery({
    queryKey: ['ai-cost-overview'],
    queryFn: () => api.get('/analytics/ai/cost-tracking?days=30').then(r => r.data),
  })
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base flex items-center gap-2">
          <Zap className="w-4 h-4 text-yellow-500" />AI Usage (30d)
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {[
          { label: 'Tokens Used', value: (data?.total_tokens_used ?? 0).toLocaleString() },
          { label: 'Cost (USD)', value: `$${data?.estimated_cost_usd ?? 0}` },
          { label: 'Cost (TZS)', value: `TZS ${(data?.estimated_cost_tzs ?? 0).toLocaleString()}` },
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
