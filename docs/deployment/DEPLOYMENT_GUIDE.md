# AWA-CAS Deployment Guide
## From Zero to Production

---

## Local Development Setup

### Prerequisites
- Docker Desktop 4.x
- Node.js 20+
- Python 3.11+
- Git

### 1. Clone and Configure
```bash
git clone https://github.com/automatewithai-tz/awa-cas.git
cd awa-cas

# Copy and fill environment variables
cp .env.example .env
nano .env  # Fill in your API keys
```

### 2. Start Full Stack with Docker
```bash
# Start all services
docker-compose up -d

# Check all services are healthy
docker-compose ps

# View logs
docker-compose logs -f backend
```

### 3. Run Database Migrations
```bash
docker-compose exec backend alembic upgrade head
```

### 4. Seed Default Data
```bash
docker-compose exec backend python scripts/seed_prompts.py
```

### 5. Access Services
| Service | URL | Credentials |
|---------|-----|-------------|
| Frontend | http://localhost:3000 | Register first |
| API Docs | http://localhost:8000/docs | No auth |
| n8n | http://localhost:5678 | admin / awa_n8n_pass |
| Grafana | http://localhost:3001 | admin / awa_grafana_pass |
| Prometheus | http://localhost:9090 | No auth |

---

## WhatsApp Setup Guide

### Method 1: Meta Cloud API (Recommended for Production)

**Step 1: Create Meta Developer Account**
1. Go to https://developers.facebook.com
2. Create a new app → Business type
3. Add "WhatsApp" product

**Step 2: Business Verification**
1. Go to Meta Business Suite
2. Complete Business Verification (takes 1-3 days for Tanzania businesses)
3. Required: Business registration certificate (CAC/BRELA for Tanzania)

**Step 3: Get Credentials**
```bash
# In Meta Developer Portal:
# 1. Go to WhatsApp > API Setup
# 2. Get Phone Number ID
# 3. Generate Permanent Access Token (System User)
# 4. Note your WABA ID (WhatsApp Business Account ID)
```

**Step 4: Configure Webhook**
```bash
# Webhook URL: https://your-domain.com/api/v1/whatsapp/webhook
# Verify Token: (set in your .env as WHATSAPP_VERIFY_TOKEN)
# Subscribe to: messages, message_deliveries, message_reads
```

**Step 5: Register Phone Number**
```bash
curl -X POST \
  "https://graph.facebook.com/v19.0/{PHONE_NUMBER_ID}/register" \
  -H "Authorization: Bearer {ACCESS_TOKEN}" \
  -d '{"messaging_product": "whatsapp", "pin": "YOUR_2FA_PIN"}'
```

### Method 2: Twilio WhatsApp (Faster Setup)
```bash
# .env
TWILIO_ACCOUNT_SID=AC...
TWILIO_AUTH_TOKEN=...
TWILIO_WHATSAPP_NUMBER=whatsapp:+255XXXXXXXXX

# Webhook URL in Twilio Console:
# https://your-domain.com/api/v1/whatsapp/webhook
```

### Method 3: n8n Workflow (No-Code)
1. Access n8n at http://localhost:5678
2. Import the AWA-CAS WhatsApp workflow
3. Configure WhatsApp credentials
4. Activate the workflow

---

## Gmail Setup Guide

### Step 1: Create Google Cloud Project
1. Go to https://console.cloud.google.com
2. Create new project: "AWA-CAS"
3. Enable Gmail API

### Step 2: OAuth Credentials
1. Credentials → Create Credentials → OAuth Client ID
2. Application type: Web Application
3. Authorized redirect URIs: `http://localhost:8000/api/v1/email/oauth/callback`
4. Download credentials JSON

### Step 3: Configure .env
```bash
GMAIL_CLIENT_ID=your-client-id.apps.googleusercontent.com
GMAIL_CLIENT_SECRET=GOCSPX-...
GMAIL_REDIRECT_URI=http://localhost:8000/api/v1/email/oauth/callback
```

---

## AWS Production Deployment

### Infrastructure (Terraform)
```bash
cd infrastructure/terraform
terraform init
terraform plan -var-file=production.tfvars
terraform apply
```

### ECS Deployment
```bash
# Build and push Docker images
aws ecr get-login-password | docker login --username AWS --password-stdin $ECR_URI
docker build -t awa-backend ./backend
docker tag awa-backend:latest $ECR_URI/awa-backend:latest
docker push $ECR_URI/awa-backend:latest

# Deploy to ECS
aws ecs update-service --cluster awa-cluster --service awa-backend --force-new-deployment
```

### SSL Certificate (ACM)
```bash
# Request certificate for your domain
aws acm request-certificate \
  --domain-name app.automatewithai.co.tz \
  --validation-method DNS \
  --region af-south-1
```

---

## n8n Workflow Setup

### Import AWA-CAS Workflows

AWA-CAS comes with pre-built n8n workflows for:

1. **Email Lead → HubSpot/Salesforce**
   - Trigger: AWA-CAS webhook (email.lead_detected)
   - Action: Create/update CRM contact

2. **WhatsApp Booking → Google Calendar**
   - Trigger: AWA-CAS webhook (appointment.booked)
   - Action: Create calendar event + send confirmation

3. **Escalated Email → Slack Notification**
   - Trigger: email.escalated
   - Action: Post to #customer-support Slack channel

4. **Weekly AI Performance Report**
   - Trigger: Every Monday 9am EAT
   - Action: Pull analytics + send email report

### Import Workflow
1. Open n8n → Workflows → Import
2. Paste the workflow JSON from `docs/n8n_workflows/`
3. Configure credentials
4. Activate

---

## Monitoring & Alerts

### Prometheus Metrics
AWA-CAS exposes metrics at `/metrics`:
- `awa_email_processed_total` — Email processing count
- `awa_whatsapp_messages_total` — WA message count
- `awa_ai_api_calls_total` — AI API usage
- `awa_ai_latency_seconds` — AI response time
- `awa_confidence_score` — Average confidence histogram

### Grafana Dashboards
Import from `infrastructure/grafana/`:
- `awa-overview.json` — Platform overview
- `awa-email.json` — Email automation metrics
- `awa-whatsapp.json` — WhatsApp metrics
- `awa-ai.json` — AI performance & cost

### Recommended Alerts
```yaml
# Prometheus alerting rules
groups:
  - name: awa-cas
    rules:
      - alert: HighEscalationRate
        expr: rate(awa_escalations_total[5m]) > 0.3
        for: 5m
        annotations:
          summary: "High escalation rate detected"

      - alert: AIAPIError
        expr: rate(awa_ai_errors_total[5m]) > 0.1
        for: 2m
        annotations:
          summary: "AI API errors spiking"

      - alert: LowConfidenceScore
        expr: avg(awa_confidence_score) < 0.6
        for: 10m
        annotations:
          summary: "AI confidence scores dropping"
```

---

## Scaling Strategy

### Horizontal Scaling
```yaml
# ECS Service Auto-scaling
min: 2
max: 20
target_cpu: 70%
scale_in_cooldown: 300s
scale_out_cooldown: 60s
```

### Database Scaling
- Read replicas for analytics queries
- Connection pooling via PgBouncer
- Table partitioning on email_messages by tenant_id

### AI Cost Optimization
- Implement prompt caching (Claude cache_control)
- Use Claude Haiku for classification, Sonnet for generation
- Batch embedding jobs off peak hours
- Cache RAG results in Redis (5 min TTL)

### Tanzania-Specific Scaling
- Primary region: af-south-1 (Cape Town, South Africa)
- CDN: CloudFront with edge location in Nairobi
- Fallback: eu-west-1 for disaster recovery
