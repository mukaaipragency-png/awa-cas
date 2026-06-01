'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Zap, User, Mail, Lock, Building2, Globe } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useAuthStore } from '@/store/authStore'
import { api } from '@/lib/api'
import { toast } from 'sonner'

const registerSchema = z.object({
  full_name: z.string().min(2, 'Jina lazima liwe na herufi 2+'),
  email: z.string().email('Barua pepe sahihi inahitajika'),
  password: z.string().min(8, 'Nywila lazima iwe na herufi 8+'),
  organization_name: z.string().min(2, 'Jina la shirika linahitajika'),
  language: z.string().default('en'),
})
type RegisterForm = z.infer<typeof registerSchema>

export default function RegisterPage() {
  const [loading, setLoading] = useState(false)
  const router = useRouter()
  const { setAuth } = useAuthStore()

  const { register, handleSubmit, setValue, formState: { errors } } = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
    defaultValues: { language: 'en' },
  })

  const onSubmit = async (data: RegisterForm) => {
    setLoading(true)
    try {
      const res = await api.post('/auth/register', data)
      const { access_token, refresh_token, user, tenant } = res.data
      setAuth({ user, tenant, token: access_token, refreshToken: refresh_token })
      toast.success(`Karibu AWA-CAS, ${user.full_name}! 🎉 Trial ya bure imeanza.`)
      router.push('/dashboard')
    } catch (err: any) {
      const msg = err?.response?.data?.detail || 'Registration failed. Please try again.'
      toast.error(msg)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 to-blue-50 dark:from-slate-950 dark:to-blue-950 p-4">
      <div className="w-full max-w-md space-y-6">
        {/* Logo */}
        <div className="text-center">
          <div className="inline-flex items-center justify-center w-14 h-14 awa-gradient rounded-2xl shadow-lg mb-4">
            <Zap className="w-7 h-7 text-white" />
          </div>
          <h1 className="text-2xl font-bold awa-gradient-text">AUTOMATE WITH AI</h1>
          <p className="text-muted-foreground text-sm mt-1">Anza safari yako ya AI Tanzania 🇹🇿</p>
        </div>

        <Card className="shadow-xl border-0">
          <CardHeader className="pb-4">
            <CardTitle className="text-xl">Jisajili Bure / Free Trial</CardTitle>
            <CardDescription>14-day free trial — Starter plan. Hakuna kadi ya benki.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div className="space-y-2">
                <Label>Jina Kamili / Full Name</Label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input placeholder="Juma Mwangi" className="pl-9" {...register('full_name')} />
                </div>
                {errors.full_name && <p className="text-xs text-destructive">{errors.full_name.message}</p>}
              </div>

              <div className="space-y-2">
                <Label>Jina la Shirika / Organization</Label>
                <div className="relative">
                  <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input placeholder="Kampuni Yangu Tanzania" className="pl-9" {...register('organization_name')} />
                </div>
                {errors.organization_name && <p className="text-xs text-destructive">{errors.organization_name.message}</p>}
              </div>

              <div className="space-y-2">
                <Label>Barua Pepe / Email</Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input type="email" placeholder="juma@kampuni.co.tz" className="pl-9" {...register('email')} />
                </div>
                {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
              </div>

              <div className="space-y-2">
                <Label>Nywila / Password</Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input type="password" placeholder="Angalau herufi 8" className="pl-9" {...register('password')} />
                </div>
                {errors.password && <p className="text-xs text-destructive">{errors.password.message}</p>}
              </div>

              <div className="space-y-2">
                <Label>Lugha ya Msingi / Default Language</Label>
                <Select onValueChange={(v) => setValue('language', v)} defaultValue="en">
                  <SelectTrigger>
                    <Globe className="w-4 h-4 mr-2" />
                    <SelectValue placeholder="Chagua lugha" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="en">English</SelectItem>
                    <SelectItem value="sw">Kiswahili</SelectItem>
                    <SelectItem value="sw-mix">Swanglish (Mix)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? (
                  <div className="flex items-center gap-2">
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    Inasajili...
                  </div>
                ) : (
                  'Anza Bure / Start Free Trial'
                )}
              </Button>
            </form>

            <p className="text-center text-sm text-muted-foreground mt-4">
              Una akaunti tayari?{' '}
              <Link href="/auth/login" className="text-primary font-medium hover:underline">
                Ingia hapa / Sign In
              </Link>
            </p>
          </CardContent>
        </Card>

        <p className="text-center text-xs text-muted-foreground">
          Kwa kusajili, unakubaliana na{' '}
          <Link href="/terms" className="underline hover:text-foreground">Masharti ya Huduma</Link>
          {' '}na{' '}
          <Link href="/privacy" className="underline hover:text-foreground">Sera ya Faragha</Link>.
        </p>
      </div>
    </div>
  )
}
