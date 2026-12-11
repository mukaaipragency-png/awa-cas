'use client'

import Link from 'next/link'
import { CalendarCheck, MessagesSquare, ShoppingBag, ArrowRight } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { useClubStore } from '@/store/clubStore'
import { byNew } from '@/lib/club/format'
import { Empty, PageHeader, StatusBadge, useHydrated } from '@/components/club/shared'

export default function ClubHomePage() {
  const hydrated = useHydrated()
  const club = useClubStore()
  if (!hydrated) return null

  const me = club.me()
  const myApp = club.apps.find(a => a.id === club.myAppId)
  const myQuotes = club.quotes.filter(q => q.memberId === me.id)
  const myQuestions = club.questions.filter(q => q.memberId === me.id)
  const myOrders = club.orders.filter(o => o.memberId === me.id)
  const shown = byNew(club.posts.filter(p => !p.hidden))

  const stats = [
    {
      title: 'Quote requests', value: myQuotes.length, href: '/dashboard/consultations', icon: CalendarCheck,
      sub: `${myQuotes.filter(q => q.status === 'quoted').length} waiting for your reply`,
    },
    {
      title: 'My questions', value: myQuestions.length, href: '/dashboard/community', icon: MessagesSquare,
      sub: `${myQuestions.filter(q => q.answers.some(a => a.team)).length} answered by the team`,
    },
    {
      title: 'My orders', value: myOrders.length, href: '/dashboard/marketplace', icon: ShoppingBag,
      sub: `${myOrders.filter(o => o.status !== 'delivered').length} in progress`,
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader title={`Karibu, ${me.name}`} description="Your space in the Automate With AI Club" />

      {myApp && myApp.status !== 'approved' && (
        <Card>
          <CardContent className="p-4 text-sm flex flex-wrap items-center gap-2">
            Your own membership request is <StatusBadge status={myApp.status} />
            Members get in after the admin approves. You are previewing the club as another member.
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 md:grid-cols-3">
        {stats.map(s => (
          <Link key={s.title} href={s.href}>
            <Card className="awa-card-hover h-full">
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <s.icon className="w-5 h-5 text-primary" />
                  <ArrowRight className="w-4 h-4 text-muted-foreground" />
                </div>
                <p className="text-3xl font-bold mt-3">{s.value}</p>
                <p className="text-sm font-medium">{s.title}</p>
                <p className="text-xs text-muted-foreground mt-1">{s.sub}</p>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-base">New free resources</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {byNew(club.resources).slice(0, 3).map(r => (
              <div key={r.id} className="flex items-center justify-between gap-3 text-sm">
                <span className="font-medium">{r.title}</span>
                <Badge variant="outline">{r.kind}</Badge>
              </div>
            ))}
            {club.resources.length === 0 && <Empty>No resources yet.</Empty>}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-base">Latest from the showcase</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {shown.slice(0, 3).map(p => (
              <div key={p.id} className="text-sm">
                <p className="font-medium">{p.title}</p>
                <p className="text-xs text-muted-foreground">{p.memberName}{p.tool ? ` · ${p.tool}` : ''}</p>
              </div>
            ))}
            {shown.length === 0 && <Empty>Nothing posted yet.</Empty>}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
