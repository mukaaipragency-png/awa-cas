'use client'

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { toast } from '@/hooks/use-toast'
import { useClubStore } from '@/store/clubStore'
import { QUOTE_TOPICS, type MemberKind } from '@/lib/club/types'
import { byNew, day, tzs } from '@/lib/club/format'
import { Empty, Field, NativeSelect, PageHeader, StatusBadge, readForm, useHydrated } from '@/components/club/shared'

export default function ConsultationsPage() {
  const hydrated = useHydrated()
  const club = useClubStore()
  if (!hydrated) return null
  const me = club.me()
  const mine = byNew(club.quotes.filter(q => q.memberId === me.id))

  function submit(e: React.FormEvent<HTMLFormElement>) {
    const { get, reset } = readForm(e)
    if (!get('details')) return
    club.requestQuote({
      kind: get('kind') as MemberKind,
      topic: get('topic'),
      details: get('details'),
      teamSize: get('teamSize'),
      date: get('date'),
    })
    reset()
    toast({ title: 'Request sent', description: 'The team will reply with a quotation.' })
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Consultation"
        description="Book an individual or corporate session. The team replies with a quotation."
      />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="text-base">Request a quotation</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={submit} className="space-y-4">
              <Field label="Type" htmlFor="q-kind">
                <NativeSelect id="q-kind" name="kind">
                  <option value="individual">Individual session</option>
                  <option value="corporate">Corporate (team or company)</option>
                </NativeSelect>
              </Field>
              <Field label="What do you need?" htmlFor="q-topic">
                <NativeSelect id="q-topic" name="topic">
                  {QUOTE_TOPICS.map(t => <option key={t}>{t}</option>)}
                </NativeSelect>
              </Field>
              <Field label="Tell us more *" htmlFor="q-det">
                <Textarea id="q-det" name="details" required maxLength={800} />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Team size" htmlFor="q-size" hint="Corporate only">
                  <Input id="q-size" name="teamSize" inputMode="numeric" maxLength={6} />
                </Field>
                <Field label="Preferred date" htmlFor="q-date">
                  <Input id="q-date" name="date" type="date" />
                </Field>
              </div>
              <Button type="submit">Send request</Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">My requests</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {mine.map(q => (
              <div key={q.id} className="rounded-lg border p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-medium text-sm">{q.topic}</p>
                  <StatusBadge status={q.status} />
                </div>
                <p className="text-xs text-muted-foreground">
                  {q.kind === 'corporate' ? 'Corporate' : 'Individual'}
                  {q.teamSize ? ` · ${q.teamSize} people` : ''}
                  {q.date ? ` · preferred ${day(q.date)}` : ''}
                  {` · sent ${day(q.created)}`}
                </p>
                {q.status === 'quoted' && (
                  <div className="rounded-md bg-muted p-3 text-sm space-y-2">
                    <p><span className="font-medium">Quotation:</span> {tzs(q.amount)}</p>
                    {q.adminNote && <p className="text-muted-foreground">{q.adminNote}</p>}
                    <div className="flex gap-2">
                      <Button size="sm" onClick={() => { club.respondToQuote(q.id, true); toast({ title: 'Quotation accepted' }) }}>Accept</Button>
                      <Button size="sm" variant="outline" onClick={() => club.respondToQuote(q.id, false)}>Decline</Button>
                    </div>
                  </div>
                )}
              </div>
            ))}
            {mine.length === 0 && <Empty>No requests yet.</Empty>}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
