'use client'

import { useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  LayoutDashboard, CalendarCheck, MessagesSquare, BookOpen, Sparkles, ShoppingBag,
  ShieldCheck, Zap, ChevronLeft, ChevronRight, LogOut, User, UserPlus, Eye
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Badge } from '@/components/ui/badge'
import { useAuthStore } from '@/store/authStore'
import { useClubStore } from '@/store/clubStore'
import { useHydrated } from '@/components/club/shared'

const memberNav = [
  { name: 'Home', href: '/dashboard', icon: LayoutDashboard },
  { name: 'Consultation', href: '/dashboard/consultations', icon: CalendarCheck },
  { name: 'Community', href: '/dashboard/community', icon: MessagesSquare },
  { name: 'Free resources', href: '/dashboard/resources', icon: BookOpen },
  { name: 'Showcase', href: '/dashboard/showcase', icon: Sparkles },
  { name: 'Marketplace', href: '/dashboard/marketplace', icon: ShoppingBag },
]

const adminNav = [
  { name: 'Club admin', href: '/dashboard/admin', icon: ShieldCheck },
]

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false)
  const pathname = usePathname()
  const { user, logout } = useAuthStore()
  const hydrated = useHydrated()
  const club = useClubStore()
  const role = hydrated ? club.role : 'member'
  const me = hydrated ? club.me() : { id: 'demo', name: 'Demo Member' }
  const navigation = role === 'admin' ? [...adminNav, ...memberNav] : memberNav
  const pendingApps = hydrated ? club.apps.filter(a => a.status === 'pending' || a.status === 'paid').length : 0

  return (
    <div className="flex h-screen bg-background overflow-hidden">
      {/* Sidebar */}
      <aside className={cn(
        "flex flex-col border-r bg-card transition-all duration-300",
        collapsed ? "w-16" : "w-64"
      )}>
        {/* Logo */}
        <div className="flex items-center gap-3 p-4 border-b h-16">
          <div className="w-8 h-8 awa-gradient rounded-lg flex items-center justify-center flex-shrink-0">
            <Zap className="w-4 h-4 text-white" />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <p className="font-bold text-sm leading-tight truncate">AUTOMATE WITH AI</p>
              <p className="text-xs text-muted-foreground truncate">Membership Club</p>
            </div>
          )}
        </div>

        {/* Navigation */}
        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navigation.map((item) => {
            const isActive = item.href === '/dashboard'
              ? pathname === '/dashboard'
              : pathname === item.href || pathname.startsWith(item.href + '/')
            const badge = item.href === '/dashboard/admin' && pendingApps ? pendingApps : null
            return (
              <Link key={item.name} href={item.href} title={collapsed ? item.name : undefined}>
                <div className={cn(
                  "sidebar-item",
                  isActive ? "sidebar-item-active" : "sidebar-item-inactive"
                )}>
                  <item.icon className="w-4 h-4 flex-shrink-0" />
                  {!collapsed && (
                    <span className="flex-1 truncate">{item.name}</span>
                  )}
                  {!collapsed && badge && (
                    <Badge variant="secondary" className="text-xs">{badge}</Badge>
                  )}
                </div>
              </Link>
            )
          })}
        </nav>

        {/* Public join page */}
        {!collapsed && (
          <div className="p-3 border-t">
            <Link href="/join">
              <div className="bg-primary/10 rounded-lg p-3 hover:bg-primary/15 transition-colors">
                <p className="text-xs font-medium text-primary flex items-center gap-1.5">
                  <UserPlus className="w-3.5 h-3.5" />Public join page
                </p>
                <p className="text-xs text-muted-foreground mt-1">Where visitors request to join</p>
              </div>
            </Link>
          </div>
        )}

        {/* Collapse Toggle */}
        <div className="p-2 border-t">
          <Button
            variant="ghost"
            size="sm"
            className="w-full"
            onClick={() => setCollapsed(!collapsed)}
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
            {!collapsed && <span className="ml-2 text-xs">Collapse</span>}
          </Button>
        </div>
      </aside>

      {/* Main content area */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top navbar */}
        <header className="h-16 border-b flex items-center justify-between px-6 bg-card">
          {/* Preview switcher: stands in for real logins until the club API exists */}
          <div className="flex items-center gap-3 text-sm">
            <Eye className="w-4 h-4 text-muted-foreground" />
            <span className="text-muted-foreground hidden md:inline">Preview as</span>
            <div className="flex rounded-lg border p-0.5" role="group" aria-label="Preview view">
              {(['member', 'admin'] as const).map(r => (
                <button
                  key={r}
                  type="button"
                  aria-pressed={role === r}
                  onClick={() => club.setRole(r)}
                  className={cn(
                    'px-3 py-1 rounded-md text-xs font-medium capitalize transition-colors',
                    role === r ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-accent'
                  )}
                >
                  {r}
                </button>
              ))}
            </div>
            {role === 'member' && hydrated && (
              <select
                aria-label="Member to preview as"
                value={me.id}
                onChange={e => club.setActingAs(e.target.value)}
                className="h-8 rounded-md border bg-background px-2 text-xs"
              >
                {club.members().map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
            )}
          </div>

          <div className="flex items-center gap-3">
            {/* User menu */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="gap-2 h-9 px-2">
                  <Avatar className="w-7 h-7">
                    <AvatarImage src={user?.avatar_url} />
                    <AvatarFallback className="text-xs bg-primary text-primary-foreground">
                      {(user?.full_name || me.name).charAt(0)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="hidden md:block text-left">
                    <p className="text-xs font-medium leading-none">{user?.full_name || me.name}</p>
                    <p className="text-xs text-muted-foreground mt-0.5 capitalize">{user?.role || role}</p>
                  </div>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel>My Account</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem>
                  <User className="mr-2 h-4 w-4" />Profile
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={logout} className="text-destructive">
                  <LogOut className="mr-2 h-4 w-4" />Sign Out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-auto p-6">
          {children}
        </main>
      </div>
    </div>
  )
}
