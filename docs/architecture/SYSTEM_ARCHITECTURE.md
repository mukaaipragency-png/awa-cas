# AWA-CAS System Architecture
## Automate With AI Tanzania — Communication Automation System

---

## High-Level Architecture

```
                        ┌─────────────────────────────────────────────────┐
                        │           AWA-CAS PLATFORM                       │
                        │                                                   │
  ┌──────────────┐      │  ┌─────────────┐    ┌──────────────────────┐     │
  │  Gmail API   │ ───► │  │   FastAPI   │    │   Next.js Frontend   │     │
  │  WhatsApp    │ ───► │  │   Backend   │◄──►│   (Dashboard/UI)     │     │
  │  Meta API    │      │  │  Python 3.11│    └──────────────────────┘     │
  └──────────────┘      │  └──────┬──────┘                                 │
                        │         │                                         │
  ┌──────────────┐      │  ┌──────▼──────────────────────────────────┐     │
  │  Clients     │      │  │          AI LAYER                       │     │
  │  Web Browser │ ───► │  │  Claude API │ OpenAI │ Gemini           │     │
  │  WhatsApp    │      │  │  LangChain  │ LangGraph │ CrewAI        │     │
  │  Email       │      │  └──────┬──────────────────────────────────┘     │
  └──────────────┘      │         │                                         │
                        │  ┌──────▼─────────────────────────────────┐      │
                        │  │        DATA LAYER                       │      │
                        │  │  PostgreSQL │ Redis │ FAISS │ Elastic   │      │
                        │  └────────────────────────────────────────┘      │
                        │                                                   │
                        │  ┌──────────────────────────────────────────┐    │
                        │  │       AUTOMATION LAYER                   │    │
                        │  │   n8n │ Make.com │ Zapier │ Celery       │    │
                        │  └──────────────────────────────────────────┘    │
                        └─────────────────────────────────────────────────┘
```

---

## Module Architecture Map

| Module | Component | Technology | Purpose |
|--------|-----------|------------|---------|
| 1 | Email Automation | FastAPI + Claude + Gmail API | Intent detection, auto-reply, escalation |
| 2 | WhatsApp | FastAPI + Meta Cloud API | Bot flows, lead collection, booking |
| 3 | Knowledge Base | LangChain + FAISS + Elasticsearch | RAG document Q&A |
| 4 | Integrations | n8n + Zapier + Make.com | Workflow automation |
| 5 | Prompt Engine | PostgreSQL + Claude | Versioned prompt management |
| 6 | Reliability | Claude + guardrails | Hallucination prevention |
| 7 | Security | JWT + encryption + audit logs | GDPR, data governance |
| 8 | Analytics | PostgreSQL + Recharts | KPI dashboards |
| 9 | Multi-Agent | LangGraph + CrewAI | Specialized AI agents |
| 10 | SaaS | Stripe + multi-tenancy | Commercial platform |

---

## Database Schema Overview

### Core Tables
```sql
tenants           — Multi-tenant organization
users             — Users with roles (RBAC)
subscriptions     — SaaS billing state
usage_records     — Usage tracking per plan
audit_logs        — Immutable compliance trail
```

### Module Tables
```sql
email_accounts        — Gmail/Outlook connections
email_threads         — Conversation grouping
email_messages        — Individual emails + AI analysis

whatsapp_accounts     — Meta Business API accounts
whatsapp_conversations — Active bot sessions
whatsapp_messages     — Individual WA messages

knowledge_bases       — RAG document collections
documents             — Source files
document_chunks       — Embedded text chunks

agents                — AI agent configurations
agent_conversations   — Multi-agent sessions
agent_messages        — Message history

prompt_templates      — Prompt library
prompt_versions       — Version history
```

---

## API Endpoints Summary

```
POST /api/v1/auth/register        — Register org + admin
POST /api/v1/auth/login           — Email/password login
POST /api/v1/auth/google          — Google OAuth

GET  /api/v1/email/accounts       — List email accounts
POST /api/v1/email/accounts       — Connect Gmail
POST /api/v1/email/process/{id}   — Sync + AI process
GET  /api/v1/email/messages       — List messages
POST /api/v1/email/approve-reply  — Approve AI draft

GET  /api/v1/whatsapp/webhook     — Webhook verify (GET)
POST /api/v1/whatsapp/webhook     — Receive messages (POST)
POST /api/v1/whatsapp/accounts    — Connect WA account
POST /api/v1/whatsapp/send/{id}   — Send message

POST /api/v1/knowledge/bases      — Create knowledge base
POST /api/v1/knowledge/bases/{id}/documents/upload — Upload doc
POST /api/v1/knowledge/search     — Semantic search

POST /api/v1/agents/              — Create agent
POST /api/v1/agents/chat          — Chat with agent

GET  /api/v1/analytics/overview   — Dashboard KPIs
GET  /api/v1/analytics/email/trends — Email charts

GET  /api/v1/subscriptions/plans  — Plan list
POST /api/v1/subscriptions/checkout — Stripe checkout
```

---

## AI Pipeline Flow

### Email Processing Pipeline
```
Gmail Inbox
    ↓
[Fetch Unread Emails]
    ↓
[Input Safety Check] ← Reliability Engine
    ↓
[Language Detection] → en / sw / sw-mix
    ↓
[AI Analysis] → Intent + Sentiment + Priority + Lead Detection
    ↓
[RAG Retrieval] → Knowledge Base Search (FAISS + Elasticsearch)
    ↓
[Response Generation] → Claude API with context
    ↓
[Response Validation] → Hallucination check + confidence scoring
    ↓
[Routing Decision]:
  ├── confidence >= 0.85 → AUTO REPLY
  ├── 0.60-0.85 → AWAITING HUMAN APPROVAL
  ├── requires_human → ESCALATE
  └── is_spam → IGNORE
    ↓
[Send / Queue / Notify]
```

### WhatsApp Bot Pipeline
```
Incoming Message (Meta Webhook)
    ↓
[Signature Verification]
    ↓
[Parse Message]
    ↓
[Safety Check]
    ↓
[Conversation Lookup / Create]
    ↓
[Language Detection]
    ↓
[Bot Engine — Flow Router]:
  ├── START → Welcome + Main Menu
  ├── MAIN_MENU → Route selection
  ├── FAQ → RAG search + AI answer
  ├── LEAD_COLLECTION → Multi-step form
  ├── APPOINTMENT → Booking flow
  ├── AI_CHAT → Full Claude conversation
  └── ESCALATION_KEYWORDS → Human handoff
    ↓
[Send Response via Meta API]
    ↓
[Update Conversation State]
```

---

## Security Architecture

```
AUTHENTICATION:
  ├── JWT Access Tokens (30min TTL)
  ├── JWT Refresh Tokens (7 day TTL)
  ├── Google OAuth 2.0
  └── bcrypt password hashing

AUTHORIZATION:
  ├── Role-Based (SUPER_ADMIN, TENANT_ADMIN, MANAGER, AGENT, VIEWER)
  ├── Tenant isolation (row-level, every query includes tenant_id)
  └── Resource ownership checks

DATA SECURITY:
  ├── OAuth tokens encrypted at rest (AES-256)
  ├── HTTPS in transit (TLS 1.3)
  ├── PII detection and masking
  ├── GDPR-compliant audit logs
  └── Tanzania NIDA ID pattern detection

AI SECURITY:
  ├── Prompt injection detection (regex patterns)
  ├── Toxicity filtering
  ├── Hallucination validation (Claude self-review)
  ├── Confidence-based routing
  └── Human-in-the-loop for low confidence
```

---

## Tanzania Localization Implementation

```python
# Language detection supports:
LANGUAGES = {
    "en": "English",
    "sw": "Kiswahili",
    "sw-mix": "Swanglish (code-switching)"
}

# Swahili keywords for language detection
SWAHILI_MARKERS = [
    "habari", "karibu", "asante", "tafadhali", "ndio", "ndiyo",
    "samahani", "poa", "sawa", "nzuri", "sijui", "naomba"
]

# Tanzanian business context
TZ_CONTEXT = {
    "timezone": "Africa/Dar_es_Salaam (EAT UTC+3)",
    "currency": "TZS (Tanzanian Shilling)",
    "payment": "M-Pesa, Tigo Pesa, Airtel Money",
    "id_format": "NIDA (20-digit national ID)",
    "phone": "+255 7XX XXX XXX",
    "business_hours": "Mon-Fri 8am-6pm, Sat 8am-2pm EAT"
}
```

---

## Deployment Architecture (AWS)

```
                    Route 53 (DNS)
                         │
                    CloudFront CDN
                         │
                    ALB (Load Balancer)
                    ┌────┴────┐
                    │         │
               ECS Frontend  ECS Backend
               (Next.js)     (FastAPI × 2)
                              │
                    ┌─────────┼─────────┐
                    │         │         │
               RDS Postgres  ElastiCache  OpenSearch
               (Multi-AZ)   (Redis)      (Elasticsearch)
                    │
               S3 (FAISS indexes, uploads)
```

---

## Cost Estimates (Monthly, Tanzania Market)

| Component | Starter | Growth | Business |
|-----------|---------|--------|----------|
| AWS ECS (2 tasks) | $25 | $50 | $100 |
| RDS PostgreSQL | $15 | $30 | $60 |
| ElastiCache | $12 | $25 | $50 |
| OpenSearch | $15 | $30 | $60 |
| Claude API (tokens) | $10 | $40 | $150 |
| Bandwidth | $5 | $15 | $40 |
| **Total infra** | **$82** | **$190** | **$460** |
| **Revenue (plan price)** | **$29** | **$79** | **$199** |

*Note: At scale, AI API costs decrease with volume discounts.*

---

## Production Checklist

### Pre-Launch
- [ ] All .env variables set and secrets rotated
- [ ] SSL certificates configured (Let's Encrypt or ACM)
- [ ] Database backups automated (daily, 30-day retention)
- [ ] Alembic migrations run successfully
- [ ] Seed data loaded (default prompts, plan limits)
- [ ] Health endpoints returning 200
- [ ] CORS origins restricted to production domain
- [ ] Rate limiting configured and tested
- [ ] Sentry error tracking connected
- [ ] Prometheus/Grafana dashboards live

### WhatsApp Go-Live
- [ ] Meta Business Account verified
- [ ] WhatsApp Business API approved
- [ ] Phone number registered
- [ ] Webhook URL configured in Meta Developer Portal
- [ ] Verify token matches WHATSAPP_VERIFY_TOKEN
- [ ] Template messages pre-approved

### Email Go-Live
- [ ] Gmail OAuth app created in Google Cloud Console
- [ ] OAuth scopes approved
- [ ] Test email account connected
- [ ] Auto-reply threshold configured
- [ ] Human approval workflow tested

### Compliance
- [ ] Privacy policy published
- [ ] Terms of service published
- [ ] GDPR consent mechanism implemented
- [ ] Data retention policy configured
- [ ] Audit logs retention set (minimum 1 year)
