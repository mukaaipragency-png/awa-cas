'use client'
import { useState } from 'react'
import { X, Send, User, Sparkles, CheckCircle, AlertTriangle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Textarea } from '@/components/ui/textarea'

interface EmailDetailModalProps {
  message: any
  onClose: () => void
  onApprove: (draft: string) => void
  isApproving: boolean
}

export function EmailDetailModal({ message, onClose, onApprove, isApproving }: EmailDetailModalProps) {
  const [draft, setDraft] = useState(message.ai_draft || '')

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="bg-background rounded-xl shadow-2xl w-full max-w-2xl max-h-[85vh] overflow-hidden flex flex-col mx-4">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b">
          <div>
            <h2 className="font-semibold">Email Details</h2>
            <p className="text-xs text-muted-foreground mt-0.5">{message.sender}</p>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="w-4 h-4" />
          </Button>
        </div>

        <div className="flex-1 overflow-auto p-6 space-y-4">
          {/* AI Analysis Badges */}
          <div className="flex flex-wrap gap-2">
            {message.intent && <Badge variant="outline">{message.intent}</Badge>}
            {message.sentiment && <Badge variant="outline">{message.sentiment}</Badge>}
            {message.detected_language && (
              <span className={`lang-${message.detected_language === 'sw' ? 'sw' : message.detected_language === 'sw-mix' ? 'mix' : 'en'}`}>
                {message.detected_language}
              </span>
            )}
            {message.is_lead && <Badge className="bg-yellow-100 text-yellow-800">Lead Detected</Badge>}
            <Badge variant="outline">
              Confidence: {Math.round((message.confidence_score || 0) * 100)}%
            </Badge>
          </div>

          {/* Subject */}
          <div>
            <p className="text-xs text-muted-foreground">Subject</p>
            <p className="font-medium">{message.subject}</p>
          </div>

          {/* AI Draft */}
          {draft && (
            <div>
              <div className="flex items-center gap-2 mb-2">
                <Sparkles className="w-4 h-4 text-primary" />
                <p className="text-sm font-medium">AI Draft Reply</p>
                <Badge variant="secondary" className="text-xs">Edit before sending</Badge>
              </div>
              <Textarea
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                rows={8}
                className="font-mono text-sm resize-none"
                placeholder="AI draft will appear here..."
              />
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-4 border-t bg-muted/30">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <div className="flex gap-2">
            {draft && (
              <Button
                onClick={() => onApprove(draft)}
                disabled={isApproving}
                className="gap-2"
              >
                {isApproving ? null : <Send className="w-4 h-4" />}
                {isApproving ? 'Sending...' : 'Approve & Send'}
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
