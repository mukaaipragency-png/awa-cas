'use client'
import { useState } from 'react'
import { X, Mail } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'

export function ConnectEmailModal({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient()
  const [email, setEmail] = useState('')
  const [accessToken, setAccessToken] = useState('')
  const [refreshToken, setRefreshToken] = useState('')

  const connectMutation = useMutation({
    mutationFn: () => api.post('/email/accounts', {
      email_address: email, access_token: accessToken, refresh_token: refreshToken, provider: 'gmail',
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['email-accounts'] })
      onClose()
    },
  })

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="bg-background rounded-xl shadow-2xl w-full max-w-md mx-4">
        <div className="flex items-center justify-between px-6 py-4 border-b">
          <div className="flex items-center gap-2">
            <Mail className="w-5 h-5 text-primary" />
            <h2 className="font-semibold">Connect Gmail Account</h2>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose}><X className="w-4 h-4" /></Button>
        </div>
        <div className="p-6 space-y-4">
          <div className="space-y-2">
            <Label>Gmail Address</Label>
            <Input value={email} onChange={e => setEmail(e.target.value)} placeholder="your@gmail.com" />
          </div>
          <div className="space-y-2">
            <Label>Access Token (OAuth)</Label>
            <Input value={accessToken} onChange={e => setAccessToken(e.target.value)} placeholder="ya29..." />
          </div>
          <div className="space-y-2">
            <Label>Refresh Token (OAuth)</Label>
            <Input value={refreshToken} onChange={e => setRefreshToken(e.target.value)} placeholder="1//04..." />
          </div>
          <p className="text-xs text-muted-foreground">
            Get tokens from Google Cloud Console → OAuth 2.0. In production, use the OAuth flow button.
          </p>
        </div>
        <div className="flex justify-end gap-2 px-6 py-4 border-t">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button onClick={() => connectMutation.mutate()} disabled={connectMutation.isPending}>
            {connectMutation.isPending ? 'Connecting...' : 'Connect Account'}
          </Button>
        </div>
      </div>
    </div>
  )
}
