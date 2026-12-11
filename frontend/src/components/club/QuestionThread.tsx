'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Textarea } from '@/components/ui/textarea'
import { useClubStore } from '@/store/clubStore'
import { day } from '@/lib/club/format'
import type { Question } from '@/lib/club/types'

/** One community question with its answers and a reply box. Admins answer as "Team". */
export function QuestionThread({ question: q, asTeam }: { question: Question; asTeam: boolean }) {
  const answerQuestion = useClubStore(s => s.answerQuestion)
  const [text, setText] = useState('')
  const answered = q.answers.some(a => a.team)

  return (
    <div className="rounded-lg border p-4 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-medium text-sm">{q.title}</p>
          <p className="text-xs text-muted-foreground">{q.memberName} · {day(q.created)}</p>
        </div>
        <Badge variant={answered ? 'success' : 'warning'}>{answered ? 'Team answered' : 'Waiting for the team'}</Badge>
      </div>
      {q.body && <p className="text-sm text-muted-foreground whitespace-pre-line">{q.body}</p>}
      {q.answers.length > 0 && (
        <div className="space-y-2 border-l-2 pl-3">
          {q.answers.map((a, i) => (
            <div key={i} className="text-sm">
              <p className="text-xs font-medium">
                {a.by}{a.team && <span className="text-primary"> · Team</span>}
                <span className="text-muted-foreground font-normal"> · {day(a.at)}</span>
              </p>
              <p className="whitespace-pre-line">{a.text}</p>
            </div>
          ))}
        </div>
      )}
      <form
        className="flex gap-2 items-end"
        onSubmit={e => {
          e.preventDefault()
          if (!text.trim()) return
          answerQuestion(q.id, text.trim(), asTeam)
          setText('')
        }}
      >
        <Textarea
          aria-label={asTeam ? 'Answer as the team' : 'Write a reply'}
          placeholder={asTeam ? 'Answer as the team' : 'Write a reply'}
          value={text}
          onChange={e => setText(e.target.value)}
          maxLength={1200}
          className="min-h-[40px]"
        />
        <Button type="submit" size="sm" variant={asTeam ? 'default' : 'outline'}>Reply</Button>
      </form>
    </div>
  )
}
