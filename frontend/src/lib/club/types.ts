/**
 * Automate With AI Club: shared types.
 * These mirror what the backend club API should store once it exists.
 */
export type MemberKind = 'individual' | 'corporate'

export type ApplicationStatus = 'pending' | 'paid' | 'approved' | 'rejected'
export type QuoteStatus = 'requested' | 'quoted' | 'accepted' | 'declined' | 'done'
export type ProductStatus = 'pending' | 'live' | 'rejected'
export type OrderStatus = 'ordered' | 'confirmed' | 'delivered'
export type AnyStatus = ApplicationStatus | QuoteStatus | ProductStatus | OrderStatus

export interface ClubSettings {
  fee: string
  payInfo: string
}

export interface Application {
  id: string
  name: string
  phone: string
  email: string
  kind: MemberKind
  org: string
  interest: string
  payMethod: string
  payRef: string
  status: ApplicationStatus
  created: number
}

export interface QuoteRequest {
  id: string
  memberId: string
  memberName: string
  kind: MemberKind
  topic: string
  details: string
  teamSize: string
  date: string
  status: QuoteStatus
  amount: number | null
  adminNote: string
  created: number
}

export interface Answer {
  by: string
  team: boolean
  text: string
  at: number
}

export interface Question {
  id: string
  memberId: string
  memberName: string
  title: string
  body: string
  answers: Answer[]
  created: number
}

export interface ShowcasePost {
  id: string
  memberId: string
  memberName: string
  title: string
  tool: string
  desc: string
  link: string
  likes: string[]
  hidden: boolean
  created: number
}

export interface Resource {
  id: string
  title: string
  kind: string
  desc: string
  link: string
  created: number
}

export interface Product {
  id: string
  title: string
  by: 'team' | 'creator'
  creatorName: string
  creatorId: string
  kind: string
  price: number | null
  desc: string
  status: ProductStatus
  created: number
}

export interface Order {
  id: string
  productId: string
  productTitle: string
  memberId: string
  memberName: string
  price: number | null
  status: OrderStatus
  created: number
}

export interface ClubMember {
  id: string
  name: string
}

export type ClubRole = 'member' | 'admin'

export const STATUS_LABELS: Record<AnyStatus, { label: string; variant: 'warning' | 'info' | 'success' | 'destructive' }> = {
  pending: { label: 'Awaiting payment', variant: 'warning' },
  paid: { label: 'Paid, awaiting approval', variant: 'info' },
  approved: { label: 'Approved', variant: 'success' },
  rejected: { label: 'Not approved', variant: 'destructive' },
  requested: { label: 'Requested', variant: 'warning' },
  quoted: { label: 'Quote sent', variant: 'info' },
  accepted: { label: 'Accepted', variant: 'success' },
  declined: { label: 'Declined', variant: 'destructive' },
  done: { label: 'Completed', variant: 'success' },
  live: { label: 'Live', variant: 'success' },
  ordered: { label: 'Order requested', variant: 'warning' },
  confirmed: { label: 'Payment confirmed', variant: 'info' },
  delivered: { label: 'Delivered', variant: 'success' },
}

export const INTERESTS = [
  'AI basics',
  'Automation with n8n',
  'Content creation with AI',
  'AI for business',
  'Selling digital products',
]
export const PAY_METHODS = ['M-Pesa', 'ClickPesa', 'Selcom', 'Bank transfer']
export const QUOTE_TOPICS = ['AI training', 'Automation build', 'AI audit of my business', 'Content system with AI', 'Other']
export const RESOURCE_KINDS = ['Guide', 'Template', 'Prompt pack', 'Video']
export const PRODUCT_KINDS = ['E-book', 'Templates', 'Prompt pack', 'Course', 'Other']
