'use client'

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { toast } from '@/hooks/use-toast'
import { useClubStore } from '@/store/clubStore'
import { byNew } from '@/lib/club/format'
import { Empty, Field, PageHeader, readForm, useHydrated } from '@/components/club/shared'
import { QuestionThread } from '@/components/club/QuestionThread'

export default function CommunityPage() {
  const hydrated = useHydrated()
  const club = useClubStore()
  if (!hydrated) return null

  function ask(e: React.FormEvent<HTMLFormElement>) {
    const { get, reset } = readForm(e)
    if (!get('title')) return
    club.askQuestion(get('title'), get('body'))
    reset()
    toast({ title: 'Question posted' })
  }

  const questions = byNew(club.questions)

  return (
    <div className="space-y-6">
      <PageHeader title="Community" description="Ask the team and other members. Open to members only." />
      <Card>
        <CardHeader><CardTitle className="text-base">Ask the team</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={ask} className="space-y-4">
            <Field label="Your question *" htmlFor="a-t">
              <Input id="a-t" name="title" required maxLength={140} />
            </Field>
            <Field label="Details" htmlFor="a-b">
              <Textarea id="a-b" name="body" maxLength={1200} />
            </Field>
            <Button type="submit">Post question</Button>
          </form>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle className="text-base">Community questions</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {questions.map(q => <QuestionThread key={q.id} question={q} asTeam={false} />)}
          {questions.length === 0 && <Empty>No questions yet. Be the first to ask.</Empty>}
        </CardContent>
      </Card>
    </div>
  )
}
