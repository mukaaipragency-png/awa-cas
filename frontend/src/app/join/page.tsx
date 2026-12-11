'use client'

import Link from 'next/link'
import { CalendarCheck, MessagesSquare, BookOpen, Sparkles, ShoppingBag, Zap, Check } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { toast } from '@/hooks/use-toast'
import { cn } from '@/lib/utils'
import { useClubStore } from '@/store/clubStore'
import { INTERESTS, PAY_METHODS, type Application, type MemberKind } from '@/lib/club/types'
import { day } from '@/lib/club/format'
import { Field, NativeSelect, SampleNote, StatusBadge, readForm, useHydrated } from '@/components/club/shared'

const FEATURES = [
  { icon: CalendarCheck, title: 'Consultation', text: 'Book individual or corporate sessions and get a quotation from the team.' },
  { icon: MessagesSquare, title: 'Community', text: 'Ask questions and get answers from the team and other members.' },
  { icon: BookOpen, title: 'Free resources', text: 'Guides, templates, prompt packs and session recordings.' },
  { icon: Sparkles, title: 'Showcase', text: 'Share the work you make with AI and see what others build.' },
  { icon: ShoppingBag, title: 'Marketplace', text: 'Digital products from the team and from club creators.' },
]

const STEPS = ['Request sent', 'Payment', 'Admin approval', 'Club access']

export default function JoinPage() {
  const hydrated = useHydrated()
  const club = useClubStore()
  const myApp = hydrated ? club.apps.find(a => a.id === club.myAppId) : undefined

  function join(e: React.FormEvent<HTMLFormElement>) {
    const { data, get, reset } = readForm(e)
    if (!get('name') || !get('phone') || !data.get('consent')) return
    club.requestToJoin({
      name: get('name'), phone: get('phone'), email: get('email'),
      kind: get('kind') as MemberKind, org: get('org'), interest: get('interest'),
      payMethod: get('payMethod'), payRef: get('payRef'),
    })
    reset()
    toast({ title: 'Request sent', description: 'The admin will confirm your payment and approve you.' })
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="max-w-6xl mx-auto flex items-center justify-between px-6 h-16">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 awa-gradient rounded-lg flex items-center justify-center"><Zap className="w-4 h-4 text-white" /></div>
            <p className="font-bold text-sm">Automate With AI Club</p>
          </div>
          <Link href="/auth/login"><Button variant="outline" size="sm">Member sign in</Button></Link>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-10 space-y-10">
        <section className="grid gap-8 lg:grid-cols-[1.3fr_1fr] items-center">
          <div className="space-y-4">
            <h1 className="text-3xl md:text-4xl font-bold tracking-tight">Jiunge na club ya watu wanaojenga na AI</h1>
            <p className="text-muted-foreground">
              A members' club for entrepreneurs, students and professionals in Tanzania and East Africa.
              Learn, ask the team, share your work and grow together.
            </p>
            <div className="flex gap-2">
              <a href="#join"><Button>Request to join</Button></a>
              {myApp?.status === 'approved' && <Link href="/dashboard"><Button variant="outline">Enter the club</Button></Link>}
            </div>
          </div>
          <MemberPass app={myApp} />
        </section>

        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {FEATURES.map(f => (
            <Card key={f.title}>
              <CardContent className="p-4 space-y-2">
                <f.icon className="w-5 h-5 text-primary" />
                <p className="font-medium text-sm">{f.title}</p>
                <p className="text-xs text-muted-foreground">{f.text}</p>
              </CardContent>
            </Card>
          ))}
        </section>

        <section id="join" className="grid gap-6 lg:grid-cols-2 scroll-mt-6">
          <Card>
            <CardHeader><CardTitle className="text-lg">{myApp ? 'Your request' : 'Request to join'}</CardTitle></CardHeader>
            <CardContent>
              {!hydrated ? null : myApp ? <RequestStatus app={myApp} /> : (
                <form onSubmit={join} className="space-y-4">
                  <Field label="Full name *" htmlFor="j-name"><Input id="j-name" name="name" required maxLength={80} /></Field>
                  <Field label="WhatsApp number *" htmlFor="j-phone"><Input id="j-phone" name="phone" required maxLength={20} placeholder="+255 ..." /></Field>
                  <Field label="Email" htmlFor="j-email"><Input id="j-email" name="email" type="email" maxLength={100} /></Field>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Join as" htmlFor="j-kind">
                      <NativeSelect id="j-kind" name="kind">
                        <option value="individual">Individual</option>
                        <option value="corporate">Corporate (team)</option>
                      </NativeSelect>
                    </Field>
                    <Field label="Organisation" htmlFor="j-org"><Input id="j-org" name="org" maxLength={80} placeholder="If corporate" /></Field>
                  </div>
                  <Field label="What do you want from the club?" htmlFor="j-int">
                    <NativeSelect id="j-int" name="interest">{INTERESTS.map(i => <option key={i}>{i}</option>)}</NativeSelect>
                  </Field>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Payment method" htmlFor="j-pm">
                      <NativeSelect id="j-pm" name="payMethod">{PAY_METHODS.map(m => <option key={m}>{m}</option>)}</NativeSelect>
                    </Field>
                    <Field label="Payment reference" htmlFor="j-ref"><Input id="j-ref" name="payRef" maxLength={40} placeholder="Add now or later" /></Field>
                  </div>
                  <label className="flex items-start gap-2 text-sm">
                    <input type="checkbox" name="consent" required className="mt-1" />
                    I agree that the club team can contact me about my membership.
                  </label>
                  <Button type="submit">Send request</Button>
                </form>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-lg">How joining works</CardTitle></CardHeader>
            <CardContent className="space-y-4 text-sm">
              <ol className="space-y-1 list-decimal list-inside">
                <li>Send your request with this form.</li>
                <li>Pay the membership fee using the details below, then add your payment reference.</li>
                <li>The admin confirms the payment and approves you.</li>
                <li>You get access to the member space.</li>
              </ol>
              <div>
                <p className="font-medium">Membership fee</p>
                <p className="text-muted-foreground">{hydrated ? club.settings.fee : ''}</p>
              </div>
              <div>
                <p className="font-medium">How to pay</p>
                <p className="text-muted-foreground whitespace-pre-line">{hydrated ? club.settings.payInfo : ''}</p>
              </div>
              <SampleNote>Preview only: no money is taken on this page. The admin confirms payments by hand.</SampleNote>
            </CardContent>
          </Card>
        </section>
      </main>
    </div>
  )
}

function MemberPass({ app }: { app?: Application }) {
  const level = app ? ({ pending: 1, paid: 2, approved: 4, rejected: 1 } as const)[app.status] : 0
  return (
    <div className="space-y-3">
      <div className="awa-gradient rounded-2xl p-6 text-white shadow-lg space-y-6">
        <div className="flex items-center justify-between">
          <div className="w-10 h-7 rounded bg-white/30" />
          <span className="text-xs font-medium rounded-full bg-white/20 px-3 py-1">
            {app ? (app.status === 'approved' ? 'Member' : 'In progress') : 'Not a member yet'}
          </span>
        </div>
        <p className="text-xl font-semibold">{app ? app.name : 'Your name here'}</p>
        <div className="flex justify-between text-xs text-white/80">
          <span>{app ? (app.kind === 'corporate' ? `Corporate member${app.org ? ` · ${app.org}` : ''}` : 'Individual member') : 'Automate With AI Club'}</span>
          <span>{app ? `Requested ${day(app.created)}` : 'Member pass'}</span>
        </div>
      </div>
      {app && (
        <ol className="grid grid-cols-4 gap-2 text-xs">
          {STEPS.map((s, i) => (
            <li key={s} className={cn('flex items-center gap-1.5', i < level ? 'text-foreground font-medium' : 'text-muted-foreground')}>
              <span className={cn('w-5 h-5 rounded-full flex items-center justify-center border text-[10px]', i < level && 'bg-primary text-primary-foreground border-primary')}>
                {i < level ? <Check className="w-3 h-3" /> : i + 1}
              </span>
              {s}
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}

function RequestStatus({ app }: { app: Application }) {
  const club = useClubStore()
  return (
    <div className="space-y-4 text-sm">
      <StatusBadge status={app.status} />
      {app.status === 'pending' && (
        <form
          className="space-y-3"
          onSubmit={e => {
            const { get } = readForm(e)
            if (!get('payRef')) return
            club.addPaymentRef(app.id, get('payRef'))
            toast({ title: 'Reference saved', description: 'The admin will check your payment.' })
          }}
        >
          <p>Pay the membership fee, then add your payment reference so the admin can confirm it.</p>
          <Field label="Payment reference" htmlFor="pr"><Input id="pr" name="payRef" maxLength={40} defaultValue={app.payRef} required /></Field>
          <Button type="submit">Save reference</Button>
        </form>
      )}
      {app.status === 'paid' && <p>Thank you. The admin is checking your payment and will approve your membership.</p>}
      {app.status === 'approved' && (
        <div className="space-y-2">
          <p>Karibu! Your membership is approved.</p>
          <Link href="/dashboard"><Button>Enter the club</Button></Link>
        </div>
      )}
      {app.status === 'rejected' && <p>Your request was not approved. Contact the team on WhatsApp if you think this is a mistake.</p>}
      <SampleNote>Preview tip: open the dashboard, switch to Admin and approve this request.</SampleNote>
      <Button variant="ghost" size="sm" onClick={() => club.forgetMyRequest()}>Start a new request</Button>
    </div>
  )
}
