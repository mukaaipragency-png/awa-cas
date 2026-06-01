'use client'

import { useState } from 'react'
import { useQuery, useMutation } from '@tanstack/react-query'
import {
  CreditCard, Check, Zap, Building2, Crown, Star, ArrowRight,
  Receipt, BarChart3, Calendar, AlertTriangle, ChevronRight
} from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Separator } from '@/components/ui/separator'
import { api } from '@/lib/api'
import { useAuthStore } from '@/store/authStore'
import { toast } from 'sonner'

const PLANS = [
  {
    id: 'starter',
    name: 'Starter',
    icon: Zap,
    price_usd: 29,
    price_tzs: 75000,
    desc: 'Perfect for small businesses starting with AI',
    features: [
      '3 Team Members',
      '1 Email Account',
      '1 WhatsApp Account',
      '1 Knowledge Base',
      '1,000 AI Calls/month',
      '500 Emails/month',
      '500 WhatsApp Messages',
      '50 Documents',
      'Email & WhatsApp Automation',
      'Basic Analytics',
    ],
    popular: false,
    cta: 'Get Started',
  },
  {
    id: 'growth',
    name: 'Growth',
    icon: TrendingUpIcon,
    price_usd: 79,
    price_tzs: 200000,
    desc: 'For growing businesses scaling their automation',
    features: [
      '10 Team Members',
      '3 Email Accounts',
      '2 WhatsApp Accounts',
      '3 Knowledge Bases',
      '10,000 AI Calls/month',
      '5,000 Emails/month',
      '5,000 WhatsApp Messages',
      '500 Documents',
      'All Starter Features',
      'Full Analytics Dashboard',
      'Basic Integrations',
    ],
    popular: true,
    cta: 'Start Growth',
  },
  {
    id: 'business',
    name: 'Business',
    icon: Building2,
    price_usd: 199,
    price_tzs: 500000,
    desc: 'Enterprise features for established organizations',
    features: [
      '50 Team Members',
      '10 Email Accounts',
      '5 WhatsApp Accounts',
      '10 Knowledge Bases',
      '50,000 AI Calls/month',
      '25,000 Emails/month',
      '25,000 WhatsApp Messages',
      '5,000 Documents',
      'All Growth Features',
      'Multi-Agent System',
      'CRM Integration',
      'Advanced Analytics',
      'API Access',
    ],
    popular: false,
    cta: 'Go Business',
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    icon: Crown,
    price_usd: null,
    price_tzs: null,
    desc: 'Custom solutions for large organizations & NGOs',
    features: [
      'Unlimited Team Members',
      'Unlimited Accounts',
      'Unlimited AI Calls',
      'Unlimited Documents',
      'All Business Features',
      'White Label',
      'Custom AI Models',
      'Dedicated Support',
      'SLA Guarantee',
      'On-premise Option',
    ],
    popular: false,
    cta: 'Contact Sales',
  },
]

function TrendingUpIcon({ className }: { className?: string }) {
  return <BarChart3 className={className} />
}

export default function BillingPage() {
  const { tenant } = useAuthStore()
  const [billingInterval, setBillingInterval] = useState<'monthly' | 'annual'>('monthly')

  const { data: usage } = useQuery({
    queryKey: ['usage'],
    queryFn: () => api.get('/subscriptions/usage').then(r => r.data),
  })

  const { data: invoices = [] } = useQuery({
    queryKey: ['invoices'],
    queryFn: () => api.get('/subscriptions/invoices').then(r => r.data),
  })

  const upgrade = useMutation({
    mutationFn: (plan: string) => api.post('/subscriptions/upgrade', { plan }).then(r => r.data),
    onSuccess: (data) => {
      if (data.checkout_url) window.location.href = data.checkout_url
      else toast.success('Plan upgraded successfully!')
    },
    onError: () => toast.error('Failed to upgrade plan'),
  })

  const currentPlan = tenant?.plan || 'starter'

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Billing & Subscription</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Manage your plan and track AI usage
        </p>
      </div>

      {/* Current Plan Summary */}
      <Card className="border-primary/30 bg-primary/5">
        <CardContent className="p-6">
          <div className="flex items-start justify-between">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <Badge className="capitalize">{currentPlan} Plan</Badge>
                {tenant?.status === 'trial' && (
                  <Badge variant="warning">
                    14-Day Trial
                  </Badge>
                )}
              </div>
              <h3 className="text-lg font-semibold">{tenant?.name}</h3>
              <p className="text-sm text-muted-foreground">
                {currentPlan === 'enterprise' ? 'Custom pricing' : `TZS ${PLANS.find(p => p.id === currentPlan)?.price_tzs?.toLocaleString()}/month`}
              </p>
            </div>
            <Button variant="outline" size="sm" onClick={() => api.post('/subscriptions/portal').then(r => window.location.href = r.data.url)}>
              <CreditCard className="w-4 h-4 mr-1.5" />
              Manage Billing
            </Button>
          </div>

          {/* Usage meters */}
          {usage && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-6">
              {[
                { label: 'AI Calls', used: usage.ai_calls, limit: usage.limits?.ai_calls, unit: '' },
                { label: 'Emails', used: usage.emails_processed, limit: usage.limits?.emails, unit: '' },
                { label: 'WhatsApp', used: usage.whatsapp_messages, limit: usage.limits?.whatsapp, unit: '' },
                { label: 'Documents', used: usage.documents_indexed, limit: usage.limits?.documents, unit: '' },
              ].map(u => {
                const pct = u.limit > 0 ? Math.round((u.used / u.limit) * 100) : 0
                return (
                  <div key={u.label}>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="text-muted-foreground">{u.label}</span>
                      <span className={`font-medium ${pct > 80 ? 'text-red-600' : 'text-foreground'}`}>
                        {u.used.toLocaleString()} / {u.limit < 0 ? '∞' : u.limit.toLocaleString()}
                      </span>
                    </div>
                    <Progress value={u.limit < 0 ? 0 : Math.min(pct, 100)} className="h-2" />
                    {pct > 80 && u.limit > 0 && (
                      <p className="text-xs text-red-600 mt-0.5">{pct}% used</p>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Plan Toggle */}
      <div className="flex items-center justify-center gap-3">
        <span className={`text-sm ${billingInterval === 'monthly' ? 'font-medium' : 'text-muted-foreground'}`}>Monthly</span>
        <button
          onClick={() => setBillingInterval(p => p === 'monthly' ? 'annual' : 'monthly')}
          className="relative inline-flex h-6 w-11 items-center rounded-full bg-primary/20 transition-colors"
        >
          <span className={`inline-block h-4 w-4 transform rounded-full bg-primary transition-transform ${billingInterval === 'annual' ? 'translate-x-6' : 'translate-x-1'}`} />
        </button>
        <span className={`text-sm ${billingInterval === 'annual' ? 'font-medium' : 'text-muted-foreground'}`}>
          Annual
          <Badge variant="success" className="ml-2 text-xs">Save 20%</Badge>
        </span>
      </div>

      {/* Pricing Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {PLANS.map(plan => {
          const isCurrentPlan = currentPlan === plan.id
          const price = billingInterval === 'annual'
            ? plan.price_tzs ? Math.round(plan.price_tzs * 0.8) : null
            : plan.price_tzs

          return (
            <Card
              key={plan.id}
              className={`relative flex flex-col ${plan.popular ? 'border-primary shadow-lg' : ''} ${isCurrentPlan ? 'border-green-500' : ''}`}
            >
              {plan.popular && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                  <Badge className="text-xs px-3">Most Popular</Badge>
                </div>
              )}
              {isCurrentPlan && (
                <div className="absolute -top-3 right-4">
                  <Badge variant="success" className="text-xs">Current Plan</Badge>
                </div>
              )}
              <CardHeader className="pb-3">
                <div className="flex items-center gap-2 mb-2">
                  <div className="p-1.5 bg-primary/10 rounded-md">
                    <plan.icon className="w-4 h-4 text-primary" />
                  </div>
                  <CardTitle className="text-base">{plan.name}</CardTitle>
                </div>
                <div>
                  {plan.price_tzs ? (
                    <>
                      <p className="text-2xl font-bold">TZS {price?.toLocaleString()}</p>
                      <p className="text-xs text-muted-foreground">per month</p>
                    </>
                  ) : (
                    <p className="text-xl font-bold">Custom</p>
                  )}
                </div>
                <CardDescription className="text-xs">{plan.desc}</CardDescription>
              </CardHeader>
              <CardContent className="flex-1 flex flex-col">
                <ul className="space-y-2 flex-1">
                  {plan.features.map(f => (
                    <li key={f} className="flex items-center gap-2 text-xs">
                      <Check className="w-3.5 h-3.5 text-green-600 flex-shrink-0" />
                      {f}
                    </li>
                  ))}
                </ul>
                <Button
                  className="w-full mt-4"
                  variant={isCurrentPlan ? 'outline' : plan.popular ? 'default' : 'outline'}
                  disabled={isCurrentPlan || upgrade.isPending}
                  onClick={() => {
                    if (plan.id === 'enterprise') {
                      window.open('https://wa.me/255XXXXXXXXX?text=Nataka%20Enterprise%20Plan', '_blank')
                    } else if (!isCurrentPlan) {
                      upgrade.mutate(plan.id)
                    }
                  }}
                >
                  {isCurrentPlan ? 'Current Plan' : plan.cta}
                  {!isCurrentPlan && <ArrowRight className="w-3.5 h-3.5 ml-1.5" />}
                </Button>
              </CardContent>
            </Card>
          )
        })}
      </div>

      {/* Invoices */}
      {invoices.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Receipt className="w-4 h-4" />
              Invoice History
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {invoices.map((inv: any) => (
                <div key={inv.id} className="flex items-center justify-between py-3 border-b last:border-0">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 bg-muted rounded-lg flex items-center justify-center">
                      <Receipt className="w-4 h-4 text-muted-foreground" />
                    </div>
                    <div>
                      <p className="text-sm font-medium">{inv.stripe_invoice_id || 'INV-' + inv.id.slice(0, 8)}</p>
                      <p className="text-xs text-muted-foreground">{inv.due_date}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <p className="text-sm font-medium">${inv.amount_paid_usd}</p>
                      <p className="text-xs text-muted-foreground">{inv.currency}</p>
                    </div>
                    <Badge variant={inv.status === 'paid' ? 'success' : 'warning'}>
                      {inv.status}
                    </Badge>
                    {inv.invoice_pdf_url && (
                      <Button variant="ghost" size="sm" onClick={() => window.open(inv.invoice_pdf_url, '_blank')}>
                        PDF
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Payment Methods (Tanzania) */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Payment Methods — Tanzania</CardTitle>
          <CardDescription>Njia za malipo zinazopatikana</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              { name: 'Stripe', desc: 'Credit/Debit Card', logo: '💳', available: true },
              { name: 'M-Pesa', desc: 'Mobile Money', logo: '📱', available: true },
              { name: 'Tigo Pesa', desc: 'Mobile Money', logo: '📱', available: true },
              { name: 'Bank Transfer', desc: 'Direct Bank', logo: '🏦', available: true },
            ].map(pm => (
              <div key={pm.name} className={`p-3 rounded-lg border ${pm.available ? 'border-border' : 'border-dashed opacity-50'}`}>
                <div className="text-2xl mb-1">{pm.logo}</div>
                <p className="text-sm font-medium">{pm.name}</p>
                <p className="text-xs text-muted-foreground">{pm.desc}</p>
                {pm.available && <Badge variant="success" className="mt-1 text-xs">Available</Badge>}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
