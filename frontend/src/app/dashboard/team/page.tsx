'use client'

import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Users, Plus, Mail, Crown, Shield, Eye, Pencil, Trash2,
  UserCheck, Clock, Check, X, ChevronDown
} from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { api } from '@/lib/api'
import { useAuthStore } from '@/store/authStore'
import { toast } from 'sonner'

const ROLE_CONFIG: Record<string, { label: string; icon: any; color: string; desc: string }> = {
  tenant_admin: { label: 'Admin', icon: Crown, color: 'text-purple-600', desc: 'Full access to all features' },
  manager: { label: 'Manager', icon: Shield, color: 'text-blue-600', desc: 'Can manage team and settings' },
  agent: { label: 'Agent', icon: UserCheck, color: 'text-green-600', desc: 'Can handle conversations' },
  viewer: { label: 'Viewer', icon: Eye, color: 'text-gray-500', desc: 'Read-only access' },
}

export default function TeamPage() {
  const [showInvite, setShowInvite] = useState(false)
  const { user } = useAuthStore()
  const qc = useQueryClient()

  const { data: members = [], isLoading } = useQuery({
    queryKey: ['team-members'],
    queryFn: () => api.get('/users').then(r => r.data),
  })

  const invite = useMutation({
    mutationFn: (data: any) => api.post('/users/invite', data).then(r => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['team-members'] })
      setShowInvite(false)
      toast.success('Invitation sent!')
    },
    onError: () => toast.error('Failed to send invitation'),
  })

  const updateRole = useMutation({
    mutationFn: ({ userId, role }: any) => api.put(`/users/${userId}/role`, { role }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['team-members'] })
      toast.success('Role updated!')
    },
  })

  const removeUser = useMutation({
    mutationFn: (userId: string) => api.delete(`/users/${userId}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['team-members'] })
      toast.success('Team member removed')
    },
  })

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Team Management</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Manage your team members and their access
          </p>
        </div>
        <Button onClick={() => setShowInvite(true)} className="gap-2">
          <Plus className="w-4 h-4" />
          Invite Member
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-4">
        {Object.entries(ROLE_CONFIG).map(([role, config]) => {
          const count = members.filter((m: any) => m.role === role).length
          return (
            <Card key={role}>
              <CardContent className="p-4">
                <div className="flex items-center gap-2 mb-1">
                  <config.icon className={`w-4 h-4 ${config.color}`} />
                  <span className="text-sm font-medium">{config.label}s</span>
                </div>
                <p className="text-2xl font-bold">{count}</p>
                <p className="text-xs text-muted-foreground">{config.desc}</p>
              </CardContent>
            </Card>
          )
        })}
      </div>

      {/* Team Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Team Members ({members.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="text-center py-8 text-muted-foreground">Loading team...</div>
          ) : members.length === 0 ? (
            <div className="text-center py-8 space-y-3">
              <Users className="w-12 h-12 text-muted-foreground mx-auto" />
              <p className="text-muted-foreground">No team members yet</p>
              <Button onClick={() => setShowInvite(true)} variant="outline" className="gap-2">
                <Plus className="w-4 h-4" />
                Invite your first team member
              </Button>
            </div>
          ) : (
            <div className="space-y-2">
              {members.map((member: any) => {
                const roleConfig = ROLE_CONFIG[member.role] || ROLE_CONFIG.viewer
                const isMe = member.id === user?.id
                return (
                  <div
                    key={member.id}
                    className="flex items-center justify-between p-3 rounded-lg border hover:bg-accent/30 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <Avatar className="w-9 h-9">
                        <AvatarImage src={member.avatar_url} />
                        <AvatarFallback className="text-xs bg-primary/10 text-primary font-medium">
                          {member.full_name?.charAt(0).toUpperCase() || 'U'}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-medium">{member.full_name}</p>
                          {isMe && <Badge variant="secondary" className="text-xs">You</Badge>}
                        </div>
                        <p className="text-xs text-muted-foreground">{member.email}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className={`flex items-center gap-1.5 text-xs font-medium ${roleConfig.color}`}>
                        <roleConfig.icon className="w-3.5 h-3.5" />
                        {roleConfig.label}
                      </div>

                      <Badge variant={member.is_active ? 'success' : 'secondary'} className="text-xs">
                        {member.is_active ? 'Active' : 'Inactive'}
                      </Badge>

                      {!isMe && (
                        <div className="flex items-center gap-1">
                          <Select
                            value={member.role}
                            onValueChange={(role) => updateRole.mutate({ userId: member.id, role })}
                          >
                            <SelectTrigger className="h-7 w-28 text-xs border-0 bg-muted">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {Object.entries(ROLE_CONFIG).map(([r, rc]) => (
                                <SelectItem key={r} value={r} className="text-xs">{rc.label}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 w-7 p-0 text-destructive hover:text-destructive"
                            onClick={() => {
                              if (confirm(`Remove ${member.full_name}?`)) {
                                removeUser.mutate(member.id)
                              }
                            }}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Role Descriptions */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Role Permissions</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {Object.entries(ROLE_CONFIG).map(([role, config]) => (
              <div key={role} className="p-3 rounded-lg border">
                <div className="flex items-center gap-2 mb-2">
                  <config.icon className={`w-4 h-4 ${config.color}`} />
                  <span className="font-medium text-sm">{config.label}</span>
                </div>
                <p className="text-xs text-muted-foreground">{config.desc}</p>
                <div className="mt-2 space-y-1">
                  {getPermissions(role).map(p => (
                    <p key={p} className="text-xs flex items-center gap-1">
                      <Check className="w-3 h-3 text-green-600" />
                      {p}
                    </p>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Invite Dialog */}
      <InviteDialog open={showInvite} onClose={() => setShowInvite(false)} onInvite={invite.mutate} loading={invite.isPending} />
    </div>
  )
}

function InviteDialog({ open, onClose, onInvite, loading }: any) {
  const [form, setForm] = useState({ email: '', full_name: '', role: 'agent' })

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Invite Team Member</DialogTitle>
          <DialogDescription>Send an invitation to join your AWA-CAS workspace</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label>Full Name</Label>
            <Input
              placeholder="Juma Mwangi"
              value={form.full_name}
              onChange={e => setForm(p => ({ ...p, full_name: e.target.value }))}
            />
          </div>
          <div className="space-y-2">
            <Label>Email Address</Label>
            <Input
              type="email"
              placeholder="juma@kampuni.co.tz"
              value={form.email}
              onChange={e => setForm(p => ({ ...p, email: e.target.value }))}
            />
          </div>
          <div className="space-y-2">
            <Label>Role</Label>
            <Select value={form.role} onValueChange={v => setForm(p => ({ ...p, role: v }))}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {Object.entries(ROLE_CONFIG).map(([r, rc]) => (
                  <SelectItem key={r} value={r}>
                    <div className="flex items-center gap-2">
                      <rc.icon className={`w-3.5 h-3.5 ${rc.color}`} />
                      {rc.label} — {rc.desc}
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button
            onClick={() => onInvite(form)}
            disabled={loading || !form.email || !form.full_name}
          >
            {loading ? 'Sending...' : (
              <><Mail className="w-4 h-4 mr-1.5" />Send Invitation</>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function getPermissions(role: string): string[] {
  const perms: Record<string, string[]> = {
    tenant_admin: ['All permissions', 'Billing access', 'Team management', 'API keys'],
    manager: ['View all data', 'Configure agents', 'Manage integrations'],
    agent: ['Handle conversations', 'View assigned emails', 'Use knowledge base'],
    viewer: ['View dashboards', 'View reports'],
  }
  return perms[role] || []
}
