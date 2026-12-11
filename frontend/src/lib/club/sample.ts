/**
 * Sample data for the club preview. Every item is marked "Sample" so it is
 * never mistaken for real members, payments or products.
 */
import type {
  Application, ClubSettings, Order, Product, Question, QuoteRequest, Resource, ShowcasePost,
} from './types'

const now = Date.now()
const d = (n: number) => now - n * 864e5

export const SAMPLE_SETTINGS: ClubSettings = {
  fee: 'Set by admin (placeholder)',
  payInfo:
    'Payment instructions go here: ClickPesa or Selcom link, M-Pesa till or bank details. (Placeholder, no real details.)',
}

export const SAMPLE_APPS: Application[] = [
  { id: 's-app1', name: 'Sample Applicant 1', phone: '+255 7XX XXX XXX', email: '', kind: 'individual', org: '', interest: 'AI basics', payMethod: 'M-Pesa', payRef: '', status: 'pending', created: d(1) },
  { id: 's-app2', name: 'Sample Applicant 2', phone: '+255 7XX XXX XXX', email: '', kind: 'corporate', org: 'Sample Company Ltd', interest: 'AI for business', payMethod: 'ClickPesa', payRef: 'REF-SAMPLE-002', status: 'paid', created: d(2) },
  { id: 's-mem1', name: 'Sample Member 1', phone: '+255 7XX XXX XXX', email: '', kind: 'individual', org: '', interest: 'Automation with n8n', payMethod: 'Selcom', payRef: 'REF-SAMPLE-003', status: 'approved', created: d(9) },
]

export const SAMPLE_QUOTES: QuoteRequest[] = [
  { id: 's-q1', memberId: 's-mem1', memberName: 'Sample Member 1', kind: 'individual', topic: 'Automation build', details: 'Sample: I want WhatsApp leads to go into Google Sheets automatically.', teamSize: '', date: '', status: 'requested', amount: null, adminNote: '', created: d(1) },
]

export const SAMPLE_QUESTIONS: Question[] = [
  { id: 's-qa1', memberId: 's-mem1', memberName: 'Sample Member 1', title: 'Sample: Which free tool should I start with for automation?', body: 'I am new and I want to automate replies to customers.', answers: [{ by: 'Team', team: true, text: 'Sample answer: start with one small task, like saving form replies to a sheet, then move it to n8n.', at: d(2) }], created: d(3) },
  { id: 's-qa2', memberId: 'demo', memberName: 'Demo Member', title: 'Sample: Can Claude read my Excel sales file?', body: 'I have monthly sales in Excel.', answers: [], created: d(0.4) },
]

export const SAMPLE_POSTS: ShowcasePost[] = [
  { id: 's-p1', memberId: 's-mem1', memberName: 'Sample Member 1', title: 'Sample: Product photos made with AI', tool: 'Canva AI', desc: 'Sample post: cleaned up product photos for an online shop.', link: '', likes: [], hidden: false, created: d(4) },
  { id: 's-p2', memberId: 'demo', memberName: 'Demo Member', title: 'Sample: Weekly report written by Claude', tool: 'Claude', desc: 'Sample post: a sales summary drafted from a spreadsheet.', link: '', likes: ['s-mem1'], hidden: false, created: d(2) },
]

export const SAMPLE_RESOURCES: Resource[] = [
  { id: 's-r1', title: 'Sample: AI Bila Stress starter chapter', kind: 'Guide', desc: 'First steps with everyday AI tools, in simple Swanglish.', link: '', created: d(10) },
  { id: 's-r2', title: 'Sample: Prompt pack for business captions', kind: 'Prompt pack', desc: 'Ready prompts for Instagram and TikTok captions.', link: '', created: d(6) },
  { id: 's-r3', title: 'Sample: n8n starter workflow', kind: 'Template', desc: 'Form replies into Google Sheets with an email alert.', link: '', created: d(3) },
  { id: 's-r4', title: 'Sample: Claude for daily work (recording)', kind: 'Video', desc: 'Replay of a members-only session.', link: '', created: d(1) },
]

export const SAMPLE_PRODUCTS: Product[] = [
  { id: 's-pr1', title: 'Sample: AI Bila Stress full guide', by: 'team', creatorName: 'Automate With AI', creatorId: '', kind: 'E-book', price: null, desc: 'The full training guide for members.', status: 'live', created: d(8) },
  { id: 's-pr2', title: 'Sample: n8n workflow template pack', by: 'team', creatorName: 'Automate With AI', creatorId: '', kind: 'Templates', price: null, desc: 'Ready workflows to import and adapt.', status: 'live', created: d(5) },
  { id: 's-pr3', title: 'Sample: Canva AI social media templates', by: 'creator', creatorName: 'Sample Member 1', creatorId: 's-mem1', kind: 'Templates', price: null, desc: 'Creator listing: 30 editable post designs.', status: 'live', created: d(4) },
  { id: 's-pr4', title: 'Sample: ChatGPT prompts for accountants', by: 'creator', creatorName: 'Demo Member', creatorId: 'demo', kind: 'Prompt pack', price: null, desc: 'Creator listing waiting for admin review.', status: 'pending', created: d(0.5) },
]

export const SAMPLE_ORDERS: Order[] = []
