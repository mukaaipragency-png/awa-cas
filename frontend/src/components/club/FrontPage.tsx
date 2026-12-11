'use client'

/* eslint-disable @next/next/no-img-element */
import { useState } from 'react'
import Link from 'next/link'
import { Instagram, Youtube, Check } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { toast } from '@/hooks/use-toast'
import { cn } from '@/lib/utils'
import { useClubStore } from '@/store/clubStore'
import { INTERESTS, PAY_METHODS, type Application, type MemberKind } from '@/lib/club/types'
import { safeLink } from '@/lib/club/format'
import { CLUB_PROFILE } from '@/lib/club/profile'
import { Field, NativeSelect, StatusBadge, readForm, useHydrated } from '@/components/club/shared'

type Lang = 'en' | 'sw'

const T = {
  en: {
    tagline: 'Founder of Automate With AI. AI kwa biashara yako, kwa lugha yako.',
    clubLabel: "Members' club",
    clubTitle: 'Join the Automate With AI Club',
    clubText: 'A private community for people who want practical AI resources for their business, in English and Kiswahili.',
    request: 'Request to join',
    enter: 'Enter the club',
    signIn: 'Already a member? Sign in',
    formTitle: 'Request to join',
    yourRequest: 'Your request',
    name: 'Full name *',
    phone: 'WhatsApp number *',
    email: 'Email',
    joinAs: 'Join as',
    individual: 'Individual',
    corporate: 'Corporate (team)',
    org: 'Organisation',
    orgHint: 'If corporate',
    interest: 'What do you want from the club?',
    payMethod: 'Payment method',
    payRef: 'Payment reference',
    payRefHint: 'Add now or later',
    consent: 'I agree that the club team can contact me about my membership.',
    send: 'Send request',
    how: 'How joining works',
    steps: [
      'Send your request with this form.',
      'Pay the membership fee using the details below, then add your payment reference.',
      'The admin confirms the payment and approves you.',
      'You get access to the member space.',
    ],
    fee: 'Membership fee',
    howToPay: 'How to pay',
    preview: 'Preview only: no money is taken on this page. The admin confirms payments by hand.',
    sent: 'Request sent',
    sentText: 'The admin will confirm your payment and approve you.',
    payFirst: 'Pay the membership fee, then add your payment reference so the admin can confirm it.',
    saveRef: 'Save reference',
    checking: 'Thank you. The admin is checking your payment and will approve your membership.',
    approved: 'Karibu! Your membership is approved.',
    rejected: 'Your request was not approved. Contact the team on WhatsApp if you think this is a mistake.',
    restart: 'Start a new request',
    progress: ['Request sent', 'Payment', 'Approval', 'Club access'],
  },
  sw: {
    tagline: 'Mwanzilishi wa Automate With AI. AI kwa biashara yako, kwa lugha yako.',
    clubLabel: 'Klabu ya wanachama',
    clubTitle: 'Jiunge na Automate With AI Club',
    clubText: 'Jumuiya binafsi kwa wanaotaka rasilimali za AI zinazotumika moja kwa moja kwenye biashara zao, kwa Kiingereza na Kiswahili.',
    request: 'Omba kujiunga',
    enter: 'Ingia kwenye klabu',
    signIn: 'Tayari ni mwanachama? Ingia',
    formTitle: 'Omba kujiunga',
    yourRequest: 'Ombi lako',
    name: 'Jina kamili *',
    phone: 'Namba ya WhatsApp *',
    email: 'Barua pepe',
    joinAs: 'Unajiunga kama',
    individual: 'Mtu binafsi',
    corporate: 'Kampuni (timu)',
    org: 'Taasisi',
    orgHint: 'Kama ni kampuni',
    interest: 'Unataka nini kutoka kwenye klabu?',
    payMethod: 'Njia ya malipo',
    payRef: 'Namba ya muamala',
    payRefHint: 'Weka sasa au baadaye',
    consent: 'Nakubali timu ya klabu iwasiliane nami kuhusu uanachama wangu.',
    send: 'Tuma ombi',
    how: 'Jinsi ya kujiunga',
    steps: [
      'Tuma ombi lako kwa fomu hii.',
      'Lipa ada ya uanachama kwa maelezo yaliyo hapa chini, kisha weka namba ya muamala.',
      'Admin anathibitisha malipo na kukuidhinisha.',
      'Unapata nafasi ya kuingia kwenye eneo la wanachama.',
    ],
    fee: 'Ada ya uanachama',
    howToPay: 'Jinsi ya kulipa',
    preview: 'Hii ni sampuli tu: hakuna pesa inayochukuliwa kwenye ukurasa huu. Admin anathibitisha malipo mwenyewe.',
    sent: 'Ombi limetumwa',
    sentText: 'Admin atathibitisha malipo yako na kukuidhinisha.',
    payFirst: 'Lipa ada ya uanachama, kisha weka namba ya muamala ili admin aithibitishe.',
    saveRef: 'Hifadhi namba',
    checking: 'Asante. Admin anakagua malipo yako na atakuidhinisha.',
    approved: 'Karibu! Uanachama wako umeidhinishwa.',
    rejected: 'Ombi lako halikuidhinishwa. Wasiliana na timu kwa WhatsApp kama unaona ni kosa.',
    restart: 'Anza ombi jipya',
    progress: ['Ombi', 'Malipo', 'Idhini', 'Kuingia'],
  },
}
type Copy = (typeof T)['en']

function TikTokIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M16.6 5.82A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 0 1-2.59 2.5 2.6 2.6 0 0 1-2.6-2.6 2.6 2.6 0 0 1 3.37-2.48V9.66a5.68 5.68 0 0 0-.77-.05 5.69 5.69 0 0 0-5.69 5.69A5.69 5.69 0 0 0 9.86 21a5.69 5.69 0 0 0 5.69-5.69V9.01a7.35 7.35 0 0 0 4.3 1.38V7.3a4.3 4.3 0 0 1-3.25-1.48Z" />
    </svg>
  )
}

const SOCIALS = [
  { key: 'tiktok', label: 'TikTok', Icon: TikTokIcon },
  { key: 'instagram', label: 'Instagram', Icon: Instagram },
  { key: 'youtube', label: 'YouTube', Icon: Youtube },
] as const

export function FrontPage() {
  const hydrated = useHydrated()
  const club = useClubStore()
  const [lang, setLang] = useState<Lang>('en')
  const [showForm, setShowForm] = useState(false)
  const t = T[lang]
  const myApp = hydrated ? club.apps.find(a => a.id === club.myAppId) : undefined
  const p = CLUB_PROFILE

  function openForm() {
    setShowForm(true)
    requestAnimationFrame(() => document.getElementById('join')?.scrollIntoView({ behavior: 'smooth' }))
  }

  return (
    // The front page always uses the dark brand look, whatever the app theme is.
    <div className="dark min-h-screen bg-[#0a1428] text-foreground bg-[radial-gradient(ellipse_at_top,rgba(37,99,235,0.25),transparent_60%)]">
      <main className="mx-auto w-full max-w-md px-5 pb-16 pt-8 space-y-8">
        <div className="flex justify-center">
          <label className="sr-only" htmlFor="lang">Language / Lugha</label>
          <select
            id="lang"
            value={lang}
            onChange={e => setLang(e.target.value as Lang)}
            className="h-9 rounded-md border border-white/20 bg-[#0a1428] px-3 text-sm text-white"
          >
            <option value="en">English</option>
            <option value="sw">Kiswahili</option>
          </select>
        </div>

        {/* Banner, photo and bio */}
        <section className="text-center">
          <div className="relative">
            <div className="h-48 overflow-hidden rounded-2xl bg-gradient-to-br from-[#0b1f5c] via-[#1238a8] to-[#0b1f5c] shadow-[0_0_40px_rgba(37,99,235,0.35)]">
              {p.bannerUrl ? (
                <img src={p.bannerUrl} alt="Automate With AI" className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full flex-col items-center justify-center bg-[repeating-linear-gradient(90deg,rgba(56,189,248,0.08)_0_1px,transparent_1px_14px)]">
                  <div className="rounded-xl bg-[#0b1f5c] px-4 py-1 text-5xl font-black tracking-tight text-white ring-2 ring-white/20">AI</div>
                  <p className="mt-2 text-2xl font-black tracking-wide text-white">AUTOMATE</p>
                  <p className="text-xs tracking-[0.4em] text-white/80">WITH AI</p>
                </div>
              )}
            </div>
            <div className="absolute left-1/2 -bottom-14 -translate-x-1/2">
              <div className="h-28 w-28 overflow-hidden rounded-full border-4 border-[#0a1428] ring-2 ring-cyan-400 bg-[#13254d]">
                {p.photoUrl ? (
                  <img src={p.photoUrl} alt={p.name} className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-2xl font-bold text-white/80" aria-label="Profile photo placeholder">
                    {p.name.split(' ').map(w => w[0]).join('').slice(0, 2)}
                  </div>
                )}
              </div>
            </div>
          </div>

          <h1 className="mt-16 text-3xl font-extrabold tracking-tight text-white">{p.name}</h1>
          <p className="mt-2 text-xs font-bold uppercase tracking-[0.2em] text-cyan-400">{p.role}</p>
          <p className="mx-auto mt-4 max-w-xs text-sm leading-relaxed text-white/75">{t.tagline}</p>

          <div className="mt-6 flex justify-center gap-6">
            {SOCIALS.map(({ key, label, Icon }) => {
              const href = safeLink(p.social[key])
              return href ? (
                <a key={key} href={href} target="_blank" rel="noopener noreferrer" aria-label={label}
                  className="text-white transition-colors hover:text-cyan-400">
                  <Icon className="h-6 w-6" />
                </a>
              ) : (
                <span key={key} title={`${label} link not added yet`} className="text-white/40">
                  <Icon className="h-6 w-6" />
                  <span className="sr-only">{label} link not added yet</span>
                </span>
              )
            })}
          </div>
        </section>

        {/* Members' club card */}
        <section className="rounded-2xl bg-gradient-to-br from-[#1d4ed8] to-[#3b82f6] p-6 shadow-[0_0_40px_rgba(37,99,235,0.45)]">
          <span className="inline-block rounded-full bg-[#0b1f5c] px-3 py-1 text-[11px] font-bold uppercase tracking-[0.15em] text-white">
            {t.clubLabel}
          </span>
          <h2 className="mt-3 text-2xl font-extrabold leading-tight text-white">{t.clubTitle}</h2>
          <p className="mt-3 text-sm leading-relaxed text-white/90">{t.clubText}</p>
          {myApp?.status === 'approved' ? (
            <Link href="/dashboard" className="mt-5 block">
              <Button className="h-12 w-full rounded-full bg-[#1e40af] text-base font-bold text-white hover:bg-[#1e3a8a]">{t.enter}</Button>
            </Link>
          ) : (
            <Button
              onClick={openForm}
              aria-expanded={showForm || !!myApp}
              aria-controls="join"
              className="mt-5 h-12 w-full rounded-full bg-[#1e40af] text-base font-bold text-white hover:bg-[#1e3a8a]"
            >
              {myApp ? t.yourRequest : t.request}
            </Button>
          )}
        </section>

        {(showForm || myApp) && hydrated && (
          <section id="join" className="scroll-mt-6 space-y-6">
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-6">
              <h2 className="mb-4 text-lg font-bold text-white">{myApp ? t.yourRequest : t.formTitle}</h2>
              {myApp ? <RequestStatus app={myApp} t={t} /> : <JoinForm t={t} />}
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-6 space-y-4 text-sm">
              <h2 className="text-lg font-bold text-white">{t.how}</h2>
              <ol className="list-decimal list-inside space-y-1 text-white/80">
                {t.steps.map(s => <li key={s}>{s}</li>)}
              </ol>
              <div>
                <p className="font-medium text-white">{t.fee}</p>
                <p className="text-white/70">{club.settings.fee}</p>
              </div>
              <div>
                <p className="font-medium text-white">{t.howToPay}</p>
                <p className="whitespace-pre-line text-white/70">{club.settings.payInfo}</p>
              </div>
              <p className="text-xs italic text-white/50">{t.preview}</p>
            </div>
          </section>
        )}

        <p className="text-center text-sm">
          <Link href="/auth/login" className="text-white/60 hover:text-white">{t.signIn}</Link>
        </p>
      </main>
    </div>
  )
}

function JoinForm({ t }: { t: Copy }) {
  const requestToJoin = useClubStore(s => s.requestToJoin)

  function join(e: React.FormEvent<HTMLFormElement>) {
    const { data, get, reset } = readForm(e)
    if (!get('name') || !get('phone') || !data.get('consent')) return
    requestToJoin({
      name: get('name'), phone: get('phone'), email: get('email'),
      kind: get('kind') as MemberKind, org: get('org'), interest: get('interest'),
      payMethod: get('payMethod'), payRef: get('payRef'),
    })
    reset()
    toast({ title: t.sent, description: t.sentText })
  }

  return (
    <form onSubmit={join} className="space-y-4">
      <Field label={t.name} htmlFor="j-name"><Input id="j-name" name="name" required maxLength={80} autoComplete="name" /></Field>
      <Field label={t.phone} htmlFor="j-phone"><Input id="j-phone" name="phone" required maxLength={20} placeholder="+255 ..." autoComplete="tel" /></Field>
      <Field label={t.email} htmlFor="j-email"><Input id="j-email" name="email" type="email" maxLength={100} autoComplete="email" /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t.joinAs} htmlFor="j-kind">
          <NativeSelect id="j-kind" name="kind">
            <option value="individual">{t.individual}</option>
            <option value="corporate">{t.corporate}</option>
          </NativeSelect>
        </Field>
        <Field label={t.org} htmlFor="j-org"><Input id="j-org" name="org" maxLength={80} placeholder={t.orgHint} /></Field>
      </div>
      <Field label={t.interest} htmlFor="j-int">
        <NativeSelect id="j-int" name="interest">{INTERESTS.map(i => <option key={i}>{i}</option>)}</NativeSelect>
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t.payMethod} htmlFor="j-pm">
          <NativeSelect id="j-pm" name="payMethod">{PAY_METHODS.map(m => <option key={m}>{m}</option>)}</NativeSelect>
        </Field>
        <Field label={t.payRef} htmlFor="j-ref"><Input id="j-ref" name="payRef" maxLength={40} placeholder={t.payRefHint} /></Field>
      </div>
      <label className="flex items-start gap-2 text-sm text-white/80">
        <input type="checkbox" name="consent" required className="mt-1" />
        {t.consent}
      </label>
      <Button type="submit" className="w-full rounded-full">{t.send}</Button>
    </form>
  )
}

function RequestStatus({ app, t }: { app: Application; t: Copy }) {
  const club = useClubStore()
  const level = ({ pending: 1, paid: 2, approved: 4, rejected: 1 } as const)[app.status]

  return (
    <div className="space-y-4 text-sm text-white/85">
      <ol className="grid grid-cols-4 gap-2 text-[11px]">
        {t.progress.map((s, i) => (
          <li key={s} className={cn('flex flex-col items-center gap-1 text-center', i < level ? 'text-white' : 'text-white/40')}>
            <span className={cn('flex h-6 w-6 items-center justify-center rounded-full border text-[10px]',
              i < level ? 'border-cyan-400 bg-cyan-400 text-[#0a1428]' : 'border-white/30')}>
              {i < level ? <Check className="h-3 w-3" /> : i + 1}
            </span>
            {s}
          </li>
        ))}
      </ol>
      <StatusBadge status={app.status} />
      {app.status === 'pending' && (
        <form
          className="space-y-3"
          onSubmit={e => {
            const { get } = readForm(e)
            if (!get('payRef')) return
            club.addPaymentRef(app.id, get('payRef'))
          }}
        >
          <p>{t.payFirst}</p>
          <Field label={t.payRef} htmlFor="pr"><Input id="pr" name="payRef" maxLength={40} defaultValue={app.payRef} required /></Field>
          <Button type="submit" className="rounded-full">{t.saveRef}</Button>
        </form>
      )}
      {app.status === 'paid' && <p>{t.checking}</p>}
      {app.status === 'approved' && <p>{t.approved}</p>}
      {app.status === 'rejected' && <p>{t.rejected}</p>}
      <Button variant="ghost" size="sm" onClick={() => club.forgetMyRequest()}>{t.restart}</Button>
    </div>
  )
}
