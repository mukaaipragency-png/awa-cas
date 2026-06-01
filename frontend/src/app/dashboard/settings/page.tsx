'use client'

import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import {
  Settings, Bell, Shield, Globe, Palette, Key, Bot, Sliders,
  Save, Eye, EyeOff, Copy, RefreshCw, AlertTriangle
} from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { Textarea } from '@/components/ui/textarea'
import { useAuthStore } from '@/store/authStore'
import { api } from '@/lib/api'
import { toast } from 'sonner'

export default function SettingsPage() {
  const { user, tenant } = useAuthStore()

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Manage your account, organization, and AI preferences
        </p>
      </div>

      <Tabs defaultValue="profile" className="space-y-6">
        <TabsList className="grid grid-cols-5 w-full">
          <TabsTrigger value="profile" className="text-xs">Profile</TabsTrigger>
          <TabsTrigger value="organization" className="text-xs">Organization</TabsTrigger>
          <TabsTrigger value="ai" className="text-xs">AI Settings</TabsTrigger>
          <TabsTrigger value="notifications" className="text-xs">Notifications</TabsTrigger>
          <TabsTrigger value="security" className="text-xs">Security</TabsTrigger>
        </TabsList>

        {/* Profile */}
        <TabsContent value="profile">
          <ProfileSettings user={user} />
        </TabsContent>

        {/* Organization */}
        <TabsContent value="organization">
          <OrganizationSettings tenant={tenant} />
        </TabsContent>

        {/* AI Settings */}
        <TabsContent value="ai">
          <AISettings />
        </TabsContent>

        {/* Notifications */}
        <TabsContent value="notifications">
          <NotificationSettings />
        </TabsContent>

        {/* Security */}
        <TabsContent value="security">
          <SecuritySettings />
        </TabsContent>
      </Tabs>
    </div>
  )
}

function ProfileSettings({ user }: { user: any }) {
  const [saving, setSaving] = useState(false)
  const { setAuth } = useAuthStore()

  const handleSave = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setSaving(true)
    try {
      await api.put('/users/me', { full_name: (e.target as any).full_name.value, language: (e.target as any).language?.value })
      toast.success('Profile updated successfully!')
    } catch {
      toast.error('Failed to update profile')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <Settings className="w-4 h-4" />
          Profile Settings
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSave} className="space-y-4 max-w-md">
          <div className="space-y-2">
            <Label>Full Name</Label>
            <Input name="full_name" defaultValue={user?.full_name} placeholder="Your full name" />
          </div>
          <div className="space-y-2">
            <Label>Email Address</Label>
            <Input type="email" value={user?.email || ''} disabled className="bg-muted" />
            <p className="text-xs text-muted-foreground">Email cannot be changed</p>
          </div>
          <div className="space-y-2">
            <Label>Phone (Tanzania)</Label>
            <Input placeholder="+255 XXX XXX XXX" />
          </div>
          <div className="space-y-2">
            <Label>Default Language</Label>
            <Select defaultValue={user?.language || 'en'} name="language">
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="en">English</SelectItem>
                <SelectItem value="sw">Kiswahili</SelectItem>
                <SelectItem value="sw-mix">Swanglish</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Timezone</Label>
            <Select defaultValue="Africa/Dar_es_Salaam">
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="Africa/Dar_es_Salaam">EAT (UTC+3) — Tanzania</SelectItem>
                <SelectItem value="Africa/Nairobi">EAT (UTC+3) — Kenya</SelectItem>
                <SelectItem value="UTC">UTC</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Button type="submit" disabled={saving}>
            <Save className="w-4 h-4 mr-2" />
            {saving ? 'Saving...' : 'Save Changes'}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}

function OrganizationSettings({ tenant }: { tenant: any }) {
  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Organization Details</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 max-w-md">
          <div className="space-y-2">
            <Label>Organization Name</Label>
            <Input defaultValue={tenant?.name} />
          </div>
          <div className="space-y-2">
            <Label>Slug</Label>
            <Input defaultValue={tenant?.slug} disabled className="bg-muted font-mono text-sm" />
          </div>
          <div className="space-y-2">
            <Label>Custom Domain</Label>
            <Input placeholder="app.yourcompany.co.tz" defaultValue={tenant?.domain || ''} />
          </div>
          <div className="space-y-2">
            <Label>Default Language for AI</Label>
            <Select defaultValue={tenant?.default_language || 'en'}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="en">English</SelectItem>
                <SelectItem value="sw">Kiswahili</SelectItem>
                <SelectItem value="sw-mix">Swanglish (Mix)</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Currency</Label>
            <Select defaultValue={tenant?.currency || 'TZS'}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="TZS">TZS — Tanzania Shilling</SelectItem>
                <SelectItem value="USD">USD — US Dollar</SelectItem>
                <SelectItem value="KES">KES — Kenya Shilling</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Button>
            <Save className="w-4 h-4 mr-2" />
            Save Organization
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">AI Business Context</CardTitle>
          <CardDescription>Teach AI about your specific business</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Business Description (for AI context)</Label>
            <Textarea
              rows={4}
              placeholder="Eleza biashara yako kwa AI / Describe your business for AI..."
              className="text-sm"
            />
            <p className="text-xs text-muted-foreground">This is prepended to all AI prompts for your organization.</p>
          </div>
          <div className="space-y-2">
            <Label>AI Agent Name</Label>
            <Input defaultValue="Amara" placeholder="Name for your AI assistant" />
          </div>
          <Button>
            <Save className="w-4 h-4 mr-2" />
            Save Context
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}

function AISettings() {
  const [showKeys, setShowKeys] = useState<Record<string, boolean>>({})

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Bot className="w-4 h-4" />
            AI Provider Configuration
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 max-w-lg">
          {[
            { key: 'anthropic', label: 'Anthropic (Claude)', placeholder: 'sk-ant-...', recommended: true },
            { key: 'openai', label: 'OpenAI (GPT-4)', placeholder: 'sk-proj-...' },
            { key: 'google', label: 'Google (Gemini)', placeholder: 'AIza...' },
          ].map(provider => (
            <div key={provider.key} className="space-y-1.5">
              <div className="flex items-center gap-2">
                <Label>{provider.label}</Label>
                {provider.recommended && (
                  <span className="text-xs bg-green-100 text-green-800 px-1.5 py-0.5 rounded">Recommended</span>
                )}
              </div>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Input
                    type={showKeys[provider.key] ? 'text' : 'password'}
                    placeholder={provider.placeholder}
                    className="pr-9 font-mono text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowKeys(p => ({ ...p, [provider.key]: !p[provider.key] }))}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                  >
                    {showKeys[provider.key] ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <Button variant="outline" size="icon" className="h-10 w-10">
                  <Save className="w-4 h-4" />
                </Button>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Sliders className="w-4 h-4" />
            AI Behavior Settings
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {[
            { key: 'auto_reply', label: 'Auto Reply Emails', desc: 'Automatically send AI-generated email replies above confidence threshold', default: true },
            { key: 'cot', label: 'Chain of Thought (CoT)', desc: 'Enable step-by-step reasoning for complex queries (slower but more accurate)', default: true },
            { key: 'rag', label: 'RAG Knowledge Retrieval', desc: 'Use knowledge base for context-aware responses', default: true },
            { key: 'multilingual', label: 'Automatic Language Detection', desc: 'Auto-detect Swahili/English/Swanglish in messages', default: true },
            { key: 'pii_masking', label: 'PII Masking', desc: 'Automatically mask phone numbers and emails in logs', default: true },
            { key: 'hallucination_check', label: 'Hallucination Detection', desc: 'Validate AI responses against source documents', default: true },
          ].map(setting => (
            <div key={setting.key} className="flex items-center justify-between py-3 border-b last:border-0">
              <div className="space-y-0.5">
                <p className="text-sm font-medium">{setting.label}</p>
                <p className="text-xs text-muted-foreground">{setting.desc}</p>
              </div>
              <Switch defaultChecked={setting.default} />
            </div>
          ))}

          <div className="space-y-2">
            <Label>Auto-Reply Confidence Threshold</Label>
            <div className="flex items-center gap-3">
              <input type="range" min="50" max="99" defaultValue="85" className="flex-1 accent-primary" />
              <span className="text-sm font-medium w-12">85%</span>
            </div>
            <p className="text-xs text-muted-foreground">Replies below this threshold require human approval</p>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

function NotificationSettings() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <Bell className="w-4 h-4" />
          Notification Preferences
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {[
          { key: 'email_new', label: 'New Email Received', desc: 'Notify when a new email arrives', channels: ['email', 'whatsapp'] },
          { key: 'wa_escalation', label: 'WhatsApp Escalation', desc: 'Customer requests human agent', channels: ['email', 'whatsapp', 'sms'] },
          { key: 'lead_qualified', label: 'Lead Qualified', desc: 'A lead reaches "hot" stage', channels: ['email', 'whatsapp'] },
          { key: 'ai_low_confidence', label: 'AI Low Confidence', desc: 'AI response needs review (< threshold)', channels: ['email'] },
          { key: 'usage_limit', label: 'Usage Limit Warning', desc: 'Monthly limits at 80%', channels: ['email'] },
          { key: 'booking', label: 'Appointment Booked', desc: 'New appointment booking created', channels: ['email', 'whatsapp', 'sms'] },
        ].map(n => (
          <div key={n.key} className="flex items-start justify-between py-3 border-b last:border-0 gap-4">
            <div>
              <p className="text-sm font-medium">{n.label}</p>
              <p className="text-xs text-muted-foreground mt-0.5">{n.desc}</p>
              <div className="flex gap-1.5 mt-1.5">
                {n.channels.map(c => (
                  <span key={c} className="text-xs bg-muted px-1.5 py-0.5 rounded capitalize">{c}</span>
                ))}
              </div>
            </div>
            <Switch defaultChecked />
          </div>
        ))}
        <Button>
          <Save className="w-4 h-4 mr-2" />
          Save Notifications
        </Button>
      </CardContent>
    </Card>
  )
}

function SecuritySettings() {
  const [showApiKey, setShowApiKey] = useState(false)
  const apiKey = 'awa_live_xxxxxxxxxxxxxxxxxxxx'

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Key className="w-4 h-4" />
            API Keys
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Production API Key</Label>
            <div className="flex gap-2">
              <Input
                type={showApiKey ? 'text' : 'password'}
                value={apiKey}
                readOnly
                className="font-mono text-sm bg-muted"
              />
              <Button variant="outline" size="icon" onClick={() => setShowApiKey(p => !p)}>
                {showApiKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </Button>
              <Button variant="outline" size="icon" onClick={() => { navigator.clipboard.writeText(apiKey); toast.success('Copied!') }}>
                <Copy className="w-4 h-4" />
              </Button>
              <Button variant="outline" size="icon">
                <RefreshCw className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Shield className="w-4 h-4" />
            Security & Compliance
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {[
            { key: 'two_factor', label: 'Two-Factor Authentication', desc: 'Require 2FA for all team members', enabled: false },
            { key: 'audit_log', label: 'Audit Logging', desc: 'Log all user actions for compliance', enabled: true },
            { key: 'gdpr', label: 'GDPR Compliance Mode', desc: 'Enable data anonymization and consent tracking', enabled: true },
            { key: 'data_masking', label: 'PII Data Masking', desc: 'Mask sensitive data in logs and exports', enabled: true },
          ].map(s => (
            <div key={s.key} className="flex items-center justify-between py-3 border-b last:border-0">
              <div>
                <p className="text-sm font-medium">{s.label}</p>
                <p className="text-xs text-muted-foreground">{s.desc}</p>
              </div>
              <Switch defaultChecked={s.enabled} />
            </div>
          ))}
        </CardContent>
      </Card>

      <Card className="border-destructive/30">
        <CardHeader>
          <CardTitle className="text-base text-destructive flex items-center gap-2">
            <AlertTriangle className="w-4 h-4" />
            Danger Zone
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium">Delete All Data</p>
              <p className="text-xs text-muted-foreground">Permanently delete all conversations, emails, and knowledge bases</p>
            </div>
            <Button variant="destructive" size="sm">Delete All Data</Button>
          </div>
          <Separator />
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium">Cancel Subscription</p>
              <p className="text-xs text-muted-foreground">Cancel and lose access at period end</p>
            </div>
            <Button variant="outline" size="sm" className="text-destructive border-destructive/30 hover:bg-destructive/10">
              Cancel Subscription
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
