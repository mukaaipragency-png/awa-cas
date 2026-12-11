/**
 * Automate With AI Club store.
 *
 * Preview mode: everything is kept in the browser (localStorage) and starts
 * from sample data, so the club can be clicked through before the backend
 * exists. When the club API is built, swap each action for an API call
 * (see lib/api.ts) and keep the same names so the pages do not change.
 */
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type {
  Application, ClubMember, ClubRole, ClubSettings, Order, Product, Question,
  QuoteRequest, Resource, ShowcasePost,
} from '@/lib/club/types'
import {
  SAMPLE_APPS, SAMPLE_ORDERS, SAMPLE_POSTS, SAMPLE_PRODUCTS, SAMPLE_QUESTIONS,
  SAMPLE_QUOTES, SAMPLE_RESOURCES, SAMPLE_SETTINGS,
} from '@/lib/club/sample'
import { uid } from '@/lib/club/format'

const DEMO: ClubMember = { id: 'demo', name: 'Demo Member' }

interface ClubState {
  settings: ClubSettings
  apps: Application[]
  quotes: QuoteRequest[]
  questions: Question[]
  posts: ShowcasePost[]
  resources: Resource[]
  products: Product[]
  orders: Order[]

  /** Preview only: which view and which member is shown. Real logins replace this. */
  role: ClubRole
  actingAs: string
  myAppId: string | null

  setRole: (role: ClubRole) => void
  setActingAs: (id: string) => void
  members: () => ClubMember[]
  me: () => ClubMember

  // Visitors
  requestToJoin: (a: Omit<Application, 'id' | 'status' | 'created'>) => void
  addPaymentRef: (id: string, payRef: string) => void
  forgetMyRequest: () => void

  // Members
  requestQuote: (q: Pick<QuoteRequest, 'kind' | 'topic' | 'details' | 'teamSize' | 'date'>) => void
  respondToQuote: (id: string, accept: boolean) => void
  askQuestion: (title: string, body: string) => void
  answerQuestion: (id: string, text: string, team: boolean) => void
  sharePost: (p: Pick<ShowcasePost, 'title' | 'tool' | 'desc' | 'link'>) => void
  toggleLike: (id: string) => void
  orderProduct: (productId: string) => void
  listProduct: (p: Pick<Product, 'title' | 'kind' | 'price' | 'desc'>) => void

  // Admin
  setAppStatus: (id: string, status: Application['status']) => void
  sendQuote: (id: string, amount: number | null, adminNote: string) => void
  setQuoteStatus: (id: string, status: QuoteRequest['status']) => void
  addResource: (r: Pick<Resource, 'title' | 'kind' | 'desc' | 'link'>) => void
  removeResource: (id: string) => void
  addTeamProduct: (p: Pick<Product, 'title' | 'kind' | 'price' | 'desc'>) => void
  setProductStatus: (id: string, status: Product['status']) => void
  removeProduct: (id: string) => void
  setOrderStatus: (id: string, status: Order['status']) => void
  setPostHidden: (id: string, hidden: boolean) => void
  saveSettings: (s: ClubSettings) => void
  resetSampleData: () => void
}

const sampleState = () => ({
  settings: { ...SAMPLE_SETTINGS },
  apps: structuredClone(SAMPLE_APPS),
  quotes: structuredClone(SAMPLE_QUOTES),
  questions: structuredClone(SAMPLE_QUESTIONS),
  posts: structuredClone(SAMPLE_POSTS),
  resources: structuredClone(SAMPLE_RESOURCES),
  products: structuredClone(SAMPLE_PRODUCTS),
  orders: structuredClone(SAMPLE_ORDERS),
})

export const useClubStore = create<ClubState>()(
  persist(
    (set, get) => ({
      ...sampleState(),
      role: 'member',
      actingAs: DEMO.id,
      myAppId: null,

      setRole: (role) => set({ role }),
      setActingAs: (id) => set({ actingAs: id }),
      members: () => [
        DEMO,
        ...get().apps.filter((a) => a.status === 'approved').map((a) => ({ id: a.id, name: a.name })),
      ],
      me: () => get().members().find((m) => m.id === get().actingAs) || DEMO,

      requestToJoin: (a) => {
        const id = uid()
        set((s) => ({
          apps: [...s.apps, { ...a, id, status: a.payRef ? 'paid' : 'pending', created: Date.now() }],
          myAppId: id,
        }))
      },
      addPaymentRef: (id, payRef) =>
        set((s) => ({ apps: s.apps.map((a) => (a.id === id ? { ...a, payRef, status: 'paid' } : a)) })),
      forgetMyRequest: () => set({ myAppId: null }),

      requestQuote: (q) => {
        const m = get().me()
        set((s) => ({
          quotes: [...s.quotes, {
            ...q, id: uid(), memberId: m.id, memberName: m.name, status: 'requested',
            amount: null, adminNote: '', created: Date.now(),
          }],
        }))
      },
      respondToQuote: (id, accept) =>
        set((s) => ({ quotes: s.quotes.map((q) => (q.id === id ? { ...q, status: accept ? 'accepted' : 'declined' } : q)) })),
      askQuestion: (title, body) => {
        const m = get().me()
        set((s) => ({
          questions: [...s.questions, { id: uid(), memberId: m.id, memberName: m.name, title, body, answers: [], created: Date.now() }],
        }))
      },
      answerQuestion: (id, text, team) => {
        const by = team ? 'Team' : get().me().name
        set((s) => ({
          questions: s.questions.map((q) =>
            q.id === id ? { ...q, answers: [...q.answers, { by, team, text, at: Date.now() }] } : q),
        }))
      },
      sharePost: (p) => {
        const m = get().me()
        set((s) => ({
          posts: [...s.posts, { ...p, id: uid(), memberId: m.id, memberName: m.name, likes: [], hidden: false, created: Date.now() }],
        }))
      },
      toggleLike: (id) => {
        const me = get().me().id
        set((s) => ({
          posts: s.posts.map((p) =>
            p.id !== id ? p : { ...p, likes: p.likes.includes(me) ? p.likes.filter((x) => x !== me) : [...p.likes, me] }),
        }))
      },
      orderProduct: (productId) => {
        const m = get().me()
        const p = get().products.find((x) => x.id === productId)
        if (!p) return
        set((s) => ({
          orders: [...s.orders, {
            id: uid(), productId, productTitle: p.title, memberId: m.id, memberName: m.name,
            price: p.price, status: 'ordered', created: Date.now(),
          }],
        }))
      },
      listProduct: (p) => {
        const m = get().me()
        set((s) => ({
          products: [...s.products, { ...p, id: uid(), by: 'creator', creatorName: m.name, creatorId: m.id, status: 'pending', created: Date.now() }],
        }))
      },

      setAppStatus: (id, status) => set((s) => ({ apps: s.apps.map((a) => (a.id === id ? { ...a, status } : a)) })),
      sendQuote: (id, amount, adminNote) =>
        set((s) => ({ quotes: s.quotes.map((q) => (q.id === id ? { ...q, amount, adminNote, status: 'quoted' } : q)) })),
      setQuoteStatus: (id, status) => set((s) => ({ quotes: s.quotes.map((q) => (q.id === id ? { ...q, status } : q)) })),
      addResource: (r) => set((s) => ({ resources: [...s.resources, { ...r, id: uid(), created: Date.now() }] })),
      removeResource: (id) => set((s) => ({ resources: s.resources.filter((r) => r.id !== id) })),
      addTeamProduct: (p) =>
        set((s) => ({
          products: [...s.products, { ...p, id: uid(), by: 'team', creatorName: 'Automate With AI', creatorId: '', status: 'live', created: Date.now() }],
        })),
      setProductStatus: (id, status) => set((s) => ({ products: s.products.map((p) => (p.id === id ? { ...p, status } : p)) })),
      removeProduct: (id) => set((s) => ({ products: s.products.filter((p) => p.id !== id) })),
      setOrderStatus: (id, status) => set((s) => ({ orders: s.orders.map((o) => (o.id === id ? { ...o, status } : o)) })),
      setPostHidden: (id, hidden) => set((s) => ({ posts: s.posts.map((p) => (p.id === id ? { ...p, hidden } : p)) })),
      saveSettings: (settings) => set({ settings }),
      resetSampleData: () => set({ ...sampleState(), myAppId: null, actingAs: DEMO.id }),
    }),
    { name: 'awai-club' }
  )
)
