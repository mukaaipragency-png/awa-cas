import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface AuthUser {
  id: string
  email: string
  full_name: string
  role: string
  avatar_url?: string
  language?: string
  tenant_id?: string
}

interface AuthTenant {
  id: string
  name: string
  slug: string
  plan: string
}

interface AuthState {
  token: string | null
  refreshToken: string | null
  user: AuthUser | null
  tenant: AuthTenant | null
  setAuth: (data: { token: string; refreshToken?: string; user: AuthUser; tenant: AuthTenant }) => void
  logout: () => void
  isAuthenticated: () => boolean
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      token: null,
      refreshToken: null,
      user: null,
      tenant: null,
      setAuth: ({ token, refreshToken, user, tenant }) =>
        set({ token, refreshToken: refreshToken || null, user, tenant }),
      logout: () => {
        set({ token: null, refreshToken: null, user: null, tenant: null })
        if (typeof window !== 'undefined') window.location.href = '/auth/login'
      },
      isAuthenticated: () => !!get().token,
    }),
    { name: 'awa-cas-auth' }
  )
)
