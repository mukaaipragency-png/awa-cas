'use client'

import { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { toast } from '@/hooks/use-toast'
import { useClubStore } from '@/store/clubStore'
import { PRODUCT_KINDS } from '@/lib/club/types'
import { byNew, day, toAmount, tzs } from '@/lib/club/format'
import {
  ChipFilter, Empty, Field, NativeSelect, PageHeader, SampleNote, StatusBadge, readForm, useHydrated,
} from '@/components/club/shared'

const SOURCES = ['All', 'From the team', 'From creators']

export default function MarketplacePage() {
  const hydrated = useHydrated()
  const club = useClubStore()
  const [source, setSource] = useState('All')
  if (!hydrated) return null
  const me = club.me()

  const live = byNew(club.products.filter(p =>
    p.status === 'live' &&
    (source === 'All' || (source === 'From the team' ? p.by === 'team' : p.by === 'creator'))))
  const myOrders = byNew(club.orders.filter(o => o.memberId === me.id))
  const myListings = byNew(club.products.filter(p => p.creatorId === me.id))

  function list(e: React.FormEvent<HTMLFormElement>) {
    const { data, get, reset } = readForm(e)
    if (!get('title') || !get('desc')) return
    club.listProduct({ title: get('title'), kind: get('kind'), price: toAmount(data.get('price')), desc: get('desc') })
    reset()
    toast({ title: 'Sent for review', description: 'Your listing goes live after the admin approves it.' })
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Marketplace" description="Digital products from the Automate With AI team and from club creators." />
      <ChipFilter options={SOURCES} value={source} onChange={setSource} />

      <div className="grid gap-4 md:grid-cols-2">
        {live.map(p => {
          const ordered = club.orders.some(o => o.productId === p.id && o.memberId === me.id)
          return (
            <Card key={p.id}>
              <CardContent className="p-5 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-medium">{p.title}</p>
                  <Badge variant={p.by === 'team' ? 'info' : 'outline'}>{p.kind}</Badge>
                </div>
                <p className="text-sm text-muted-foreground">{p.desc}</p>
                <p className="text-xs text-muted-foreground">By {p.creatorName}</p>
                <div className="flex items-center justify-between pt-1">
                  <span className="font-semibold text-sm">{tzs(p.price)}</span>
                  <Button
                    size="sm"
                    disabled={ordered || p.creatorId === me.id}
                    onClick={() => { club.orderProduct(p.id); toast({ title: 'Order requested', description: 'The team will send payment details.' }) }}
                  >
                    {ordered ? 'Requested' : 'Request to buy'}
                  </Button>
                </div>
              </CardContent>
            </Card>
          )
        })}
      </div>
      {live.length === 0 && <Empty>No products here yet.</Empty>}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="text-base">My orders</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {myOrders.map(o => (
              <div key={o.id} className="flex items-center justify-between gap-2 rounded-lg border p-3 text-sm">
                <div>
                  <p className="font-medium">{o.productTitle}</p>
                  <p className="text-xs text-muted-foreground">{tzs(o.price)} · {day(o.created)}</p>
                </div>
                <StatusBadge status={o.status} />
              </div>
            ))}
            {myOrders.length === 0 && <Empty>No orders yet.</Empty>}
            {myListings.length > 0 && (
              <div className="pt-2 space-y-2">
                <p className="text-sm font-medium">My listings</p>
                {myListings.map(p => (
                  <div key={p.id} className="flex items-center justify-between gap-2 text-sm">
                    <span>{p.title}</span>
                    <StatusBadge status={p.status} />
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Sell your digital product</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={list} className="space-y-4">
              <Field label="Product name *" htmlFor="s-t"><Input id="s-t" name="title" required maxLength={100} /></Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Type" htmlFor="s-k">
                  <NativeSelect id="s-k" name="kind">{PRODUCT_KINDS.map(k => <option key={k}>{k}</option>)}</NativeSelect>
                </Field>
                <Field label="Price (TZS)" htmlFor="s-p"><Input id="s-p" name="price" inputMode="numeric" maxLength={9} /></Field>
              </div>
              <Field label="Description *" htmlFor="s-d"><Textarea id="s-d" name="desc" required maxLength={600} /></Field>
              <Button type="submit">Send for review</Button>
              <SampleNote>Listings go live after the admin approves them.</SampleNote>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
