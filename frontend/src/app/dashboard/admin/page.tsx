'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { toast } from '@/hooks/use-toast'
import { useClubStore } from '@/store/clubStore'
import { PRODUCT_KINDS, RESOURCE_KINDS, type ApplicationStatus, type QuoteRequest } from '@/lib/club/types'
import { byNew, day, safeLink, toAmount, tzs } from '@/lib/club/format'
import {
  ChipFilter, Empty, Field, NativeSelect, PageHeader, SampleNote, StatusBadge, readForm, useHydrated,
} from '@/components/club/shared'
import { QuestionThread } from '@/components/club/QuestionThread'

const APP_FILTERS: { label: string; value: 'all' | ApplicationStatus }[] = [
  { label: 'All', value: 'all' },
  { label: 'Awaiting payment', value: 'pending' },
  { label: 'Paid', value: 'paid' },
  { label: 'Approved', value: 'approved' },
  { label: 'Not approved', value: 'rejected' },
]

export default function ClubAdminPage() {
  const hydrated = useHydrated()
  const club = useClubStore()
  const [appFilter, setAppFilter] = useState('All')
  if (!hydrated) return null

  if (club.role !== 'admin') {
    return (
      <Card className="max-w-lg">
        <CardContent className="p-6 space-y-3 text-sm">
          <p className="font-medium">This page is for the club admin.</p>
          <p className="text-muted-foreground">Switch the preview to Admin at the top to see it.</p>
          <Button size="sm" onClick={() => club.setRole('admin')}>Preview as admin</Button>
        </CardContent>
      </Card>
    )
  }

  const counts = {
    apps: club.apps.filter(a => a.status === 'pending' || a.status === 'paid').length,
    quotes: club.quotes.filter(q => q.status === 'requested' || q.status === 'accepted').length,
    community: club.questions.filter(q => !q.answers.some(a => a.team)).length,
    market: club.products.filter(p => p.status === 'pending').length + club.orders.filter(o => o.status !== 'delivered').length,
  }
  const members = club.apps.filter(a => a.status === 'approved').length
  const filterValue = APP_FILTERS.find(f => f.label === appFilter)?.value ?? 'all'
  const apps = byNew(club.apps.filter(a => filterValue === 'all' || a.status === filterValue))

  const tab = (value: string, label: string, n?: number) => (
    <TabsTrigger value={value} className="gap-1.5">
      {label}{n ? <Badge variant="secondary" className="h-5 px-1.5 text-[10px]">{n}</Badge> : null}
    </TabsTrigger>
  )

  return (
    <div className="space-y-6">
      <PageHeader title="Club admin" description="Approve members, send quotations, answer questions and run the marketplace.">
        <Button
          variant="outline" size="sm"
          onClick={() => { club.resetSampleData(); toast({ title: 'Sample data restored' }) }}
        >
          Reset sample data
        </Button>
      </PageHeader>

      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList className="flex flex-wrap h-auto">
          {tab('overview', 'Overview')}
          {tab('apps', 'Membership requests', counts.apps)}
          {tab('quotes', 'Quotations', counts.quotes)}
          {tab('community', 'Community', counts.community)}
          {tab('resources', 'Resources')}
          {tab('market', 'Marketplace', counts.market)}
          {tab('showcase', 'Showcase')}
          {tab('settings', 'Settings')}
        </TabsList>

        {/* Overview */}
        <TabsContent value="overview" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-4">
            {[
              ['Members', members, 'Approved'],
              ['Requests to review', counts.apps, 'Awaiting payment or approval'],
              ['Quotations open', counts.quotes, 'To quote or to schedule'],
              ['Unanswered questions', counts.community, 'In the community'],
            ].map(([t, n, s]) => (
              <Card key={t as string}>
                <CardContent className="p-5">
                  <p className="text-3xl font-bold">{n}</p>
                  <p className="text-sm font-medium">{t}</p>
                  <p className="text-xs text-muted-foreground mt-1">{s}</p>
                </CardContent>
              </Card>
            ))}
          </div>
          <Card>
            <CardHeader><CardTitle className="text-base">Newest membership requests</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {byNew(club.apps).slice(0, 5).map(a => (
                <div key={a.id} className="flex items-center justify-between text-sm">
                  <span>{a.name}{a.org ? ` · ${a.org}` : ''}</span>
                  <StatusBadge status={a.status} />
                </div>
              ))}
              {club.apps.length === 0 && <Empty>No requests yet.</Empty>}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Membership requests */}
        <TabsContent value="apps" className="space-y-4">
          <ChipFilter options={APP_FILTERS.map(f => f.label)} value={appFilter} onChange={setAppFilter} />
          <Card>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b text-left text-xs text-muted-foreground">
                  <tr>
                    <th className="p-3 font-medium">Name</th>
                    <th className="p-3 font-medium">Contact</th>
                    <th className="p-3 font-medium">Joining as</th>
                    <th className="p-3 font-medium">Payment</th>
                    <th className="p-3 font-medium">Status</th>
                    <th className="p-3 font-medium">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {apps.map(a => (
                    <tr key={a.id} className="border-b last:border-0 align-top">
                      <td className="p-3">
                        <p className="font-medium">{a.name}</p>
                        <p className="text-xs text-muted-foreground">{a.interest} · {day(a.created)}</p>
                      </td>
                      <td className="p-3 text-xs">{a.phone}{a.email && <><br />{a.email}</>}</td>
                      <td className="p-3 text-xs">{a.kind === 'corporate' ? `Corporate${a.org ? ` · ${a.org}` : ''}` : 'Individual'}</td>
                      <td className="p-3 text-xs">{a.payMethod}<br />{a.payRef || <span className="text-muted-foreground">No reference yet</span>}</td>
                      <td className="p-3"><StatusBadge status={a.status} /></td>
                      <td className="p-3">
                        <div className="flex flex-wrap gap-1.5">
                          {a.status === 'pending' && (
                            <Button size="sm" variant="outline" onClick={() => club.setAppStatus(a.id, 'paid')}>Mark paid</Button>
                          )}
                          {(a.status === 'pending' || a.status === 'paid' || a.status === 'rejected') && (
                            <Button size="sm" onClick={() => { club.setAppStatus(a.id, 'approved'); toast({ title: `${a.name} approved` }) }}>Approve</Button>
                          )}
                          {a.status !== 'rejected' && a.status !== 'approved' && (
                            <Button size="sm" variant="ghost" onClick={() => club.setAppStatus(a.id, 'rejected')}>Decline</Button>
                          )}
                          {a.status === 'approved' && (
                            <Button size="sm" variant="ghost" onClick={() => club.setAppStatus(a.id, 'rejected')}>Remove</Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {apps.length === 0 && <Empty>No requests in this list.</Empty>}
            </CardContent>
          </Card>
          <SampleNote>Approve only after you have confirmed the payment in M-Pesa, ClickPesa, Selcom or the bank.</SampleNote>
        </TabsContent>

        {/* Quotations */}
        <TabsContent value="quotes">
          <Card>
            <CardContent className="p-4 space-y-3">
              {byNew(club.quotes).map(q => <QuoteRow key={q.id} q={q} />)}
              {club.quotes.length === 0 && <Empty>No quotation requests yet.</Empty>}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Community */}
        <TabsContent value="community">
          <Card>
            <CardContent className="p-4 space-y-3">
              {byNew(club.questions)
                .sort((x, y) => Number(x.answers.some(a => a.team)) - Number(y.answers.some(a => a.team)))
                .map(q => <QuestionThread key={q.id} question={q} asTeam />)}
              {club.questions.length === 0 && <Empty>No questions yet.</Empty>}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Resources */}
        <TabsContent value="resources">
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader><CardTitle className="text-base">Add a resource</CardTitle></CardHeader>
              <CardContent>
                <form
                  className="space-y-4"
                  onSubmit={e => {
                    const { get, reset } = readForm(e)
                    if (!get('title')) return
                    if (get('link') && !safeLink(get('link'))) { toast({ title: 'Use a link that starts with https://' }); return }
                    club.addResource({ title: get('title'), kind: get('kind'), desc: get('desc'), link: get('link') })
                    reset()
                    toast({ title: 'Resource added' })
                  }}
                >
                  <Field label="Title *" htmlFor="r-t"><Input id="r-t" name="title" required maxLength={100} /></Field>
                  <Field label="Type" htmlFor="r-k">
                    <NativeSelect id="r-k" name="kind">{RESOURCE_KINDS.map(k => <option key={k}>{k}</option>)}</NativeSelect>
                  </Field>
                  <Field label="Description" htmlFor="r-d"><Textarea id="r-d" name="desc" maxLength={400} /></Field>
                  <Field label="Link (https, for example Google Drive)" htmlFor="r-l"><Input id="r-l" name="link" type="url" maxLength={300} /></Field>
                  <Button type="submit">Add resource</Button>
                </form>
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="text-base">Published</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                {byNew(club.resources).map(r => (
                  <div key={r.id} className="flex items-center justify-between gap-2 text-sm rounded-lg border p-3">
                    <div><p className="font-medium">{r.title}</p><p className="text-xs text-muted-foreground">{r.kind}</p></div>
                    <Button size="sm" variant="ghost" onClick={() => club.removeResource(r.id)}>Remove</Button>
                  </div>
                ))}
                {club.resources.length === 0 && <Empty>No resources yet.</Empty>}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Marketplace */}
        <TabsContent value="market" className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader><CardTitle className="text-base">Creator listings to review</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                {byNew(club.products.filter(p => p.status === 'pending')).map(p => (
                  <div key={p.id} className="rounded-lg border p-3 space-y-2 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-medium">{p.title}</p><span className="text-xs">{tzs(p.price)}</span>
                    </div>
                    <p className="text-xs text-muted-foreground">{p.creatorName} · {p.kind}</p>
                    <p className="text-muted-foreground">{p.desc}</p>
                    <div className="flex gap-2">
                      <Button size="sm" onClick={() => club.setProductStatus(p.id, 'live')}>Approve</Button>
                      <Button size="sm" variant="ghost" onClick={() => club.setProductStatus(p.id, 'rejected')}>Decline</Button>
                    </div>
                  </div>
                ))}
                {club.products.every(p => p.status !== 'pending') && <Empty>Nothing to review.</Empty>}
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="text-base">Order requests</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                {byNew(club.orders).map(o => (
                  <div key={o.id} className="flex items-center justify-between gap-2 rounded-lg border p-3 text-sm">
                    <div>
                      <p className="font-medium">{o.productTitle}</p>
                      <p className="text-xs text-muted-foreground">{o.memberName} · {tzs(o.price)} · {day(o.created)}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={o.status} />
                      {o.status === 'ordered' && <Button size="sm" variant="outline" onClick={() => club.setOrderStatus(o.id, 'confirmed')}>Confirm payment</Button>}
                      {o.status === 'confirmed' && <Button size="sm" onClick={() => club.setOrderStatus(o.id, 'delivered')}>Mark delivered</Button>}
                    </div>
                  </div>
                ))}
                {club.orders.length === 0 && <Empty>No orders yet.</Empty>}
              </CardContent>
            </Card>
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader><CardTitle className="text-base">Add a team product</CardTitle></CardHeader>
              <CardContent>
                <form
                  className="space-y-4"
                  onSubmit={e => {
                    const { data, get, reset } = readForm(e)
                    if (!get('title')) return
                    club.addTeamProduct({ title: get('title'), kind: get('kind'), price: toAmount(data.get('price')), desc: get('desc') })
                    reset()
                    toast({ title: 'Product published' })
                  }}
                >
                  <Field label="Product name *" htmlFor="tp-t"><Input id="tp-t" name="title" required maxLength={100} /></Field>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Type" htmlFor="tp-k">
                      <NativeSelect id="tp-k" name="kind">{PRODUCT_KINDS.map(k => <option key={k}>{k}</option>)}</NativeSelect>
                    </Field>
                    <Field label="Price (TZS)" htmlFor="tp-p"><Input id="tp-p" name="price" inputMode="numeric" maxLength={9} /></Field>
                  </div>
                  <Field label="Description" htmlFor="tp-d"><Textarea id="tp-d" name="desc" maxLength={600} /></Field>
                  <Button type="submit">Publish product</Button>
                </form>
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="text-base">Live products</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                {byNew(club.products.filter(p => p.status === 'live')).map(p => (
                  <div key={p.id} className="flex items-center justify-between gap-2 rounded-lg border p-3 text-sm">
                    <div><p className="font-medium">{p.title}</p><p className="text-xs text-muted-foreground">{p.creatorName} · {tzs(p.price)}</p></div>
                    <Button size="sm" variant="ghost" onClick={() => club.removeProduct(p.id)}>Remove</Button>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Showcase */}
        <TabsContent value="showcase">
          <Card>
            <CardContent className="p-4 space-y-2">
              {byNew(club.posts).map(p => (
                <div key={p.id} className="flex items-center justify-between gap-2 rounded-lg border p-3 text-sm">
                  <div>
                    <p className="font-medium">{p.title}</p>
                    <p className="text-xs text-muted-foreground">{p.memberName} · {day(p.created)}{p.hidden ? ' · hidden' : ''}</p>
                  </div>
                  <Button size="sm" variant="outline" onClick={() => club.setPostHidden(p.id, !p.hidden)}>
                    {p.hidden ? 'Show' : 'Hide'}
                  </Button>
                </div>
              ))}
              {club.posts.length === 0 && <Empty>No posts yet.</Empty>}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Settings */}
        <TabsContent value="settings">
          <Card className="max-w-2xl">
            <CardContent className="p-6">
              <form
                className="space-y-4"
                onSubmit={e => {
                  const { get } = readForm(e)
                  club.saveSettings({ fee: get('fee'), payInfo: get('payInfo') })
                  toast({ title: 'Settings saved' })
                }}
              >
                <Field label="Membership fee (shown to visitors)" htmlFor="st-fee">
                  <Input id="st-fee" name="fee" maxLength={80} defaultValue={club.settings.fee} />
                </Field>
                <Field label="How to pay" htmlFor="st-pay">
                  <Textarea id="st-pay" name="payInfo" maxLength={800} defaultValue={club.settings.payInfo} />
                </Field>
                <div className="flex items-center gap-3">
                  <Button type="submit">Save settings</Button>
                  <Link href="/join" className="text-sm text-primary">See the join page</Link>
                </div>
              </form>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}

function QuoteRow({ q }: { q: QuoteRequest }) {
  const club = useClubStore()
  return (
    <div className="rounded-lg border p-4 space-y-2 text-sm">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-medium">{q.topic} · {q.memberName}</p>
          <p className="text-xs text-muted-foreground">
            {q.kind === 'corporate' ? 'Corporate' : 'Individual'}
            {q.teamSize ? ` · ${q.teamSize} people` : ''}
            {q.date ? ` · preferred ${day(q.date)}` : ''}
            {` · sent ${day(q.created)}`}
          </p>
        </div>
        <StatusBadge status={q.status} />
      </div>
      <p className="text-muted-foreground whitespace-pre-line">{q.details}</p>
      {q.status === 'quoted' && <p>Quotation sent: {tzs(q.amount)}{q.adminNote ? ` · ${q.adminNote}` : ''}</p>}
      {(q.status === 'requested' || q.status === 'declined') && (
        <form
          className="grid gap-2 sm:grid-cols-[160px_1fr_auto] items-end"
          onSubmit={e => {
            const { data, get } = readForm(e)
            club.sendQuote(q.id, toAmount(data.get('amount')), get('note'))
            toast({ title: 'Quotation sent' })
          }}
        >
          <Field label="Amount (TZS)" htmlFor={`amt-${q.id}`}>
            <Input id={`amt-${q.id}`} name="amount" inputMode="numeric" maxLength={10} required />
          </Field>
          <Field label="Note to the member" htmlFor={`note-${q.id}`}>
            <Input id={`note-${q.id}`} name="note" maxLength={300} placeholder="What is included, dates, how to pay" />
          </Field>
          <Button type="submit" size="sm">Send quotation</Button>
        </form>
      )}
      {q.status === 'accepted' && (
        <Button size="sm" onClick={() => club.setQuoteStatus(q.id, 'done')}>Mark completed</Button>
      )}
    </div>
  )
}
