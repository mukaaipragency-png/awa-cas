-- ============================================================
-- AWA-CAS Database Initialization
-- Automate With AI — Communication Automation System
-- Tanzania Edition
-- ============================================================

-- Create n8n database
CREATE DATABASE n8n_db;

-- Enable UUID extension in main DB
\c awacas_db;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";      -- Fuzzy text search
CREATE EXTENSION IF NOT EXISTS "unaccent";      -- Swahili text normalization
CREATE EXTENSION IF NOT EXISTS "btree_gin";     -- GIN indexes

GRANT ALL PRIVILEGES ON DATABASE awacas_db TO awacas;

-- ============================================================
-- ENUMS
-- ============================================================
CREATE TYPE user_role AS ENUM ('super_admin','tenant_admin','manager','agent','viewer');
CREATE TYPE oauth_provider AS ENUM ('email','google','microsoft');
CREATE TYPE tenant_plan AS ENUM ('starter','growth','business','enterprise');
CREATE TYPE tenant_status AS ENUM ('active','suspended','trial','cancelled');
CREATE TYPE subscription_status AS ENUM ('active','past_due','cancelled','trialing','unpaid','paused');
CREATE TYPE billing_interval AS ENUM ('monthly','annual');
CREATE TYPE email_provider AS ENUM ('gmail','outlook','other');
CREATE TYPE email_status AS ENUM ('pending','processing','auto_replied','awaiting_approval','escalated','sent','ignored','spam');
CREATE TYPE email_intent AS ENUM ('support','sales_inquiry','complaint','booking','information','follow_up','spam','other');
CREATE TYPE email_sentiment AS ENUM ('positive','neutral','negative','urgent');
CREATE TYPE wa_provider AS ENUM ('meta_cloud','twilio','other');
CREATE TYPE conversation_status AS ENUM ('active','waiting_ai','escalated','closed');
CREATE TYPE message_direction AS ENUM ('inbound','outbound');
CREATE TYPE message_type AS ENUM ('text','image','audio','video','document','interactive','template','location','sticker');
CREATE TYPE lead_stage AS ENUM ('new','engaged','qualified','hot','closed','lost');
CREATE TYPE document_source AS ENUM ('pdf','docx','txt','url','notion','google_drive','manual');
CREATE TYPE document_status AS ENUM ('pending','processing','indexed','failed');
CREATE TYPE prompt_category AS ENUM ('customer_support','sales','lead_qualification','appointment','knowledge','marketing','admin','custom');
CREATE TYPE prompt_type AS ENUM ('system','user','few_shot','chain_of_thought','react');
CREATE TYPE agent_type AS ENUM ('sales','support','lead_qualification','appointment_booking','knowledge','marketing','admin','custom');
CREATE TYPE agent_status AS ENUM ('active','paused','draft','archived');
CREATE TYPE conversation_channel AS ENUM ('email','whatsapp','web_chat','api');

-- ============================================================
-- TENANTS (Multi-tenant SaaS)
-- ============================================================
CREATE TABLE tenants (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    slug VARCHAR(100) UNIQUE NOT NULL,
    domain VARCHAR(255) UNIQUE,
    plan tenant_plan DEFAULT 'starter' NOT NULL,
    status tenant_status DEFAULT 'trial' NOT NULL,
    trial_ends_at TIMESTAMPTZ,
    max_users INTEGER DEFAULT 3,
    max_email_accounts INTEGER DEFAULT 1,
    max_whatsapp_accounts INTEGER DEFAULT 1,
    max_knowledge_bases INTEGER DEFAULT 1,
    max_monthly_ai_calls INTEGER DEFAULT 1000,
    max_monthly_emails INTEGER DEFAULT 500,
    max_monthly_whatsapp INTEGER DEFAULT 500,
    stripe_customer_id VARCHAR(255),
    stripe_subscription_id VARCHAR(255),
    default_language VARCHAR(10) DEFAULT 'en',
    timezone VARCHAR(50) DEFAULT 'Africa/Dar_es_Salaam',
    currency VARCHAR(10) DEFAULT 'TZS',
    country VARCHAR(10) DEFAULT 'TZ',
    settings JSONB DEFAULT '{}',
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);
CREATE INDEX idx_tenants_slug ON tenants(slug);
CREATE INDEX idx_tenants_plan ON tenants(plan);
CREATE INDEX idx_tenants_status ON tenants(status);

-- ============================================================
-- USERS
-- ============================================================
CREATE TABLE users (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
    email VARCHAR(255) UNIQUE NOT NULL,
    hashed_password VARCHAR(255),
    full_name VARCHAR(255) NOT NULL,
    avatar_url VARCHAR(500),
    phone VARCHAR(20),
    role user_role DEFAULT 'agent' NOT NULL,
    oauth_provider oauth_provider DEFAULT 'email',
    oauth_sub VARCHAR(255),
    is_active BOOLEAN DEFAULT TRUE,
    is_verified BOOLEAN DEFAULT FALSE,
    email_verified_at TIMESTAMPTZ,
    last_login_at TIMESTAMPTZ,
    language VARCHAR(10) DEFAULT 'en',
    timezone VARCHAR(50) DEFAULT 'Africa/Dar_es_Salaam',
    preferences JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);
CREATE INDEX idx_users_tenant_id ON users(tenant_id);
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_role ON users(role);

-- ============================================================
-- SUBSCRIPTIONS & BILLING
-- ============================================================
CREATE TABLE subscriptions (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE NOT NULL,
    plan VARCHAR(50) NOT NULL,
    status subscription_status DEFAULT 'trialing',
    billing_interval billing_interval DEFAULT 'monthly',
    stripe_subscription_id VARCHAR(255) UNIQUE,
    stripe_price_id VARCHAR(255),
    current_period_start TIMESTAMPTZ,
    current_period_end TIMESTAMPTZ,
    amount_tzs INTEGER,
    amount_usd NUMERIC(10,2),
    trial_start TIMESTAMPTZ,
    trial_end TIMESTAMPTZ,
    cancelled_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);
CREATE INDEX idx_subscriptions_tenant ON subscriptions(tenant_id);

CREATE TABLE usage_records (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    tenant_id UUID REFERENCES tenants(id) NOT NULL,
    subscription_id UUID REFERENCES subscriptions(id),
    period_start DATE NOT NULL,
    period_end DATE NOT NULL,
    ai_calls INTEGER DEFAULT 0,
    ai_tokens INTEGER DEFAULT 0,
    emails_processed INTEGER DEFAULT 0,
    whatsapp_messages INTEGER DEFAULT 0,
    documents_indexed INTEGER DEFAULT 0,
    active_users INTEGER DEFAULT 0,
    estimated_cost_usd NUMERIC(10,4) DEFAULT 0,
    overage_cost_usd NUMERIC(10,4) DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);
CREATE INDEX idx_usage_tenant_period ON usage_records(tenant_id, period_start);

CREATE TABLE billing_invoices (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    tenant_id UUID REFERENCES tenants(id) NOT NULL,
    stripe_invoice_id VARCHAR(255) UNIQUE,
    amount_due_usd NUMERIC(10,2) DEFAULT 0,
    amount_paid_usd NUMERIC(10,2) DEFAULT 0,
    currency VARCHAR(10) DEFAULT 'USD',
    status VARCHAR(50) DEFAULT 'draft',
    invoice_pdf_url VARCHAR(500),
    due_date DATE,
    paid_at TIMESTAMPTZ,
    line_items JSONB DEFAULT '[]',
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- ============================================================
-- EMAIL AUTOMATION (Module 1)
-- ============================================================
CREATE TABLE email_accounts (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE NOT NULL,
    user_id UUID REFERENCES users(id),
    email_address VARCHAR(255) NOT NULL,
    display_name VARCHAR(255),
    provider email_provider DEFAULT 'gmail',
    access_token_encrypted TEXT,
    refresh_token_encrypted TEXT,
    token_expires_at TIMESTAMPTZ,
    auto_reply_enabled BOOLEAN DEFAULT TRUE,
    auto_reply_threshold NUMERIC(3,2) DEFAULT 0.85,
    knowledge_base_id UUID,
    daily_send_limit INTEGER DEFAULT 500,
    total_processed INTEGER DEFAULT 0,
    total_auto_replied INTEGER DEFAULT 0,
    last_sync_at TIMESTAMPTZ,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);
CREATE INDEX idx_email_accounts_tenant ON email_accounts(tenant_id);

CREATE TABLE email_messages (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE NOT NULL,
    account_id UUID REFERENCES email_accounts(id),
    gmail_message_id VARCHAR(255),
    gmail_thread_id VARCHAR(255),
    sender_email VARCHAR(255),
    sender_name VARCHAR(255),
    subject TEXT,
    body_text TEXT,
    body_html TEXT,
    is_inbound BOOLEAN DEFAULT TRUE,
    intent email_intent,
    sentiment email_sentiment,
    priority_score NUMERIC(3,2),
    confidence_score NUMERIC(3,2),
    detected_language VARCHAR(10),
    is_spam BOOLEAN DEFAULT FALSE,
    is_lead BOOLEAN DEFAULT FALSE,
    extracted_entities JSONB DEFAULT '{}',
    status email_status DEFAULT 'pending',
    ai_draft TEXT,
    ai_draft_approved BOOLEAN DEFAULT FALSE,
    approved_by_id UUID REFERENCES users(id),
    sent_response TEXT,
    knowledge_sources JSONB DEFAULT '[]',
    ai_model_used VARCHAR(100),
    ai_tokens_used INTEGER DEFAULT 0,
    requires_human BOOLEAN DEFAULT FALSE,
    thread_id UUID,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);
CREATE INDEX idx_email_messages_tenant ON email_messages(tenant_id);
CREATE INDEX idx_email_messages_account ON email_messages(account_id);
CREATE INDEX idx_email_messages_status ON email_messages(status);
CREATE INDEX idx_email_messages_is_lead ON email_messages(is_lead);
CREATE INDEX idx_email_messages_created ON email_messages(created_at DESC);

CREATE TABLE email_threads (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    tenant_id UUID REFERENCES tenants(id) NOT NULL,
    account_id UUID REFERENCES email_accounts(id),
    gmail_thread_id VARCHAR(255),
    subject TEXT,
    participants JSONB DEFAULT '[]',
    message_count INTEGER DEFAULT 0,
    last_message_at TIMESTAMPTZ,
    is_resolved BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- ============================================================
-- WHATSAPP AUTOMATION (Module 2)
-- ============================================================
CREATE TABLE whatsapp_accounts (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE NOT NULL,
    provider wa_provider DEFAULT 'meta_cloud',
    phone_number VARCHAR(20),
    phone_number_id VARCHAR(100),
    waba_id VARCHAR(100),
    access_token_encrypted TEXT,
    display_name VARCHAR(255),
    welcome_message TEXT,
    bot_enabled BOOLEAN DEFAULT TRUE,
    human_handoff_enabled BOOLEAN DEFAULT TRUE,
    knowledge_base_id UUID,
    default_language VARCHAR(10) DEFAULT 'sw',
    business_hours JSONB DEFAULT '{}',
    total_conversations INTEGER DEFAULT 0,
    total_messages INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);
CREATE INDEX idx_wa_accounts_tenant ON whatsapp_accounts(tenant_id);
CREATE INDEX idx_wa_accounts_phone_id ON whatsapp_accounts(phone_number_id);

CREATE TABLE whatsapp_conversations (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE NOT NULL,
    account_id UUID REFERENCES whatsapp_accounts(id),
    contact_phone VARCHAR(30),
    contact_name VARCHAR(255),
    contact_profile_pic VARCHAR(500),
    status conversation_status DEFAULT 'active',
    assigned_agent_id UUID REFERENCES users(id),
    current_flow VARCHAR(100),
    flow_state JSONB DEFAULT '{}',
    context JSONB DEFAULT '{}',
    detected_language VARCHAR(10) DEFAULT 'en',
    lead_score INTEGER DEFAULT 0,
    lead_stage lead_stage DEFAULT 'new',
    total_messages INTEGER DEFAULT 0,
    last_message_at TIMESTAMPTZ,
    resolved_at TIMESTAMPTZ,
    escalated_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);
CREATE INDEX idx_wa_conversations_tenant ON whatsapp_conversations(tenant_id);
CREATE INDEX idx_wa_conversations_account ON whatsapp_conversations(account_id);
CREATE INDEX idx_wa_conversations_contact ON whatsapp_conversations(contact_phone);
CREATE INDEX idx_wa_conversations_status ON whatsapp_conversations(status);

CREATE TABLE whatsapp_messages (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE NOT NULL,
    conversation_id UUID REFERENCES whatsapp_conversations(id),
    wa_message_id VARCHAR(255),
    direction message_direction DEFAULT 'inbound',
    message_type message_type DEFAULT 'text',
    text_body TEXT,
    media_url VARCHAR(500),
    media_type VARCHAR(50),
    interactive_payload JSONB,
    template_name VARCHAR(100),
    is_ai_generated BOOLEAN DEFAULT FALSE,
    ai_model_used VARCHAR(100),
    confidence_score NUMERIC(3,2),
    sent_at TIMESTAMPTZ,
    delivered_at TIMESTAMPTZ,
    read_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);
CREATE INDEX idx_wa_messages_conversation ON whatsapp_messages(conversation_id);
CREATE INDEX idx_wa_messages_tenant ON whatsapp_messages(tenant_id);

-- ============================================================
-- KNOWLEDGE BASE (Module 3)
-- ============================================================
CREATE TABLE knowledge_bases (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE NOT NULL,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    chunk_size INTEGER DEFAULT 512,
    chunk_overlap INTEGER DEFAULT 64,
    embedding_model VARCHAR(100) DEFAULT 'paraphrase-multilingual-mpnet-base-v2',
    languages JSONB DEFAULT '["en","sw"]',
    total_documents INTEGER DEFAULT 0,
    total_chunks INTEGER DEFAULT 0,
    last_indexed_at TIMESTAMPTZ,
    faiss_index_path VARCHAR(500),
    es_index_name VARCHAR(100),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);
CREATE INDEX idx_kb_tenant ON knowledge_bases(tenant_id);

CREATE TABLE documents (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    tenant_id UUID REFERENCES tenants(id) NOT NULL,
    knowledge_base_id UUID REFERENCES knowledge_bases(id) ON DELETE CASCADE NOT NULL,
    filename VARCHAR(255),
    original_filename VARCHAR(255),
    source_type document_source DEFAULT 'pdf',
    source_url VARCHAR(500),
    file_size_bytes INTEGER DEFAULT 0,
    mime_type VARCHAR(100),
    language VARCHAR(10) DEFAULT 'en',
    status document_status DEFAULT 'pending',
    total_chunks INTEGER DEFAULT 0,
    total_tokens INTEGER DEFAULT 0,
    processing_error TEXT,
    processed_at TIMESTAMPTZ,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);
CREATE INDEX idx_documents_kb ON documents(knowledge_base_id);
CREATE INDEX idx_documents_status ON documents(status);

-- ============================================================
-- PROMPT ENGINEERING (Module 5)
-- ============================================================
CREATE TABLE prompt_templates (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    tenant_id UUID REFERENCES tenants(id),
    name VARCHAR(255) NOT NULL,
    slug VARCHAR(100),
    description TEXT,
    category prompt_category DEFAULT 'custom',
    prompt_type prompt_type DEFAULT 'system',
    language VARCHAR(10) DEFAULT 'en',
    is_global BOOLEAN DEFAULT FALSE,
    is_active BOOLEAN DEFAULT TRUE,
    active_version_id UUID,
    total_uses INTEGER DEFAULT 0,
    avg_quality_score NUMERIC(3,2),
    tags JSONB DEFAULT '[]',
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);
CREATE INDEX idx_prompt_templates_tenant ON prompt_templates(tenant_id);
CREATE INDEX idx_prompt_templates_category ON prompt_templates(category);
CREATE INDEX idx_prompt_templates_global ON prompt_templates(is_global) WHERE is_global = TRUE;

CREATE TABLE prompt_versions (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    template_id UUID REFERENCES prompt_templates(id) ON DELETE CASCADE NOT NULL,
    version_number INTEGER NOT NULL,
    content TEXT NOT NULL,
    variables JSONB DEFAULT '[]',
    examples JSONB DEFAULT '[]',
    cot_enabled BOOLEAN DEFAULT FALSE,
    cot_instructions TEXT,
    react_enabled BOOLEAN DEFAULT FALSE,
    notes TEXT,
    quality_score NUMERIC(3,2),
    use_count INTEGER DEFAULT 0,
    created_by_id UUID REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    UNIQUE(template_id, version_number)
);

CREATE TABLE prompt_usage_logs (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    tenant_id UUID REFERENCES tenants(id),
    template_id UUID REFERENCES prompt_templates(id),
    version_id UUID REFERENCES prompt_versions(id),
    channel VARCHAR(50),
    language VARCHAR(10),
    tokens_used INTEGER DEFAULT 0,
    latency_ms INTEGER,
    quality_score NUMERIC(3,2),
    routing_decision VARCHAR(50),
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);
CREATE INDEX idx_prompt_logs_tenant ON prompt_usage_logs(tenant_id);
CREATE INDEX idx_prompt_logs_template ON prompt_usage_logs(template_id);

-- ============================================================
-- AI AGENTS (Module 9)
-- ============================================================
CREATE TABLE agents (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE NOT NULL,
    name VARCHAR(255) NOT NULL,
    agent_type agent_type NOT NULL,
    description TEXT,
    status agent_status DEFAULT 'draft',
    ai_provider VARCHAR(50) DEFAULT 'anthropic',
    ai_model VARCHAR(100) DEFAULT 'claude-sonnet-4-6',
    system_prompt TEXT,
    temperature NUMERIC(3,2) DEFAULT 0.3,
    max_tokens INTEGER DEFAULT 1024,
    knowledge_base_ids JSONB DEFAULT '[]',
    tools_enabled JSONB DEFAULT '[]',
    channels JSONB DEFAULT '[]',
    escalation_enabled BOOLEAN DEFAULT TRUE,
    escalation_threshold NUMERIC(3,2) DEFAULT 0.3,
    escalation_keywords JSONB DEFAULT '[]',
    persona_name VARCHAR(100) DEFAULT 'Amara',
    persona_language VARCHAR(10) DEFAULT 'en',
    persona_tone VARCHAR(50) DEFAULT 'professional_friendly',
    total_conversations INTEGER DEFAULT 0,
    total_messages INTEGER DEFAULT 0,
    avg_satisfaction_score NUMERIC(3,2),
    resolution_rate NUMERIC(3,2),
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);
CREATE INDEX idx_agents_tenant ON agents(tenant_id);

CREATE TABLE agent_conversations (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    tenant_id UUID REFERENCES tenants(id) NOT NULL,
    agent_id UUID REFERENCES agents(id),
    user_id UUID REFERENCES users(id),
    channel conversation_channel,
    agent_type VARCHAR(50),
    language VARCHAR(10) DEFAULT 'en',
    status VARCHAR(50) DEFAULT 'active',
    escalated BOOLEAN DEFAULT FALSE,
    message_count INTEGER DEFAULT 0,
    context JSONB DEFAULT '{}',
    email_thread_id UUID,
    whatsapp_conversation_id UUID,
    external_user_id VARCHAR(255),
    is_active BOOLEAN DEFAULT TRUE,
    is_escalated BOOLEAN DEFAULT FALSE,
    escalated_to_id UUID REFERENCES users(id),
    resolved_at TIMESTAMPTZ,
    satisfaction_score INTEGER,
    total_tokens INTEGER DEFAULT 0,
    estimated_cost_usd NUMERIC(10,4) DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);
CREATE INDEX idx_agent_convs_tenant ON agent_conversations(tenant_id);
CREATE INDEX idx_agent_convs_agent ON agent_conversations(agent_id);

CREATE TABLE agent_messages (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    tenant_id UUID REFERENCES tenants(id) NOT NULL,
    conversation_id UUID REFERENCES agent_conversations(id) NOT NULL,
    role VARCHAR(20) NOT NULL,
    content TEXT NOT NULL,
    agent_type VARCHAR(50),
    confidence_score NUMERIC(3,2),
    tool_calls JSONB,
    tool_results JSONB,
    model_used VARCHAR(100),
    tokens_used INTEGER DEFAULT 0,
    latency_ms INTEGER,
    confidence NUMERIC(3,2),
    sources_cited JSONB DEFAULT '[]',
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);
CREATE INDEX idx_agent_messages_conversation ON agent_messages(conversation_id);

-- ============================================================
-- AUDIT LOGS (Module 7)
-- ============================================================
CREATE TABLE audit_logs (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    tenant_id UUID REFERENCES tenants(id),
    user_id UUID REFERENCES users(id),
    action VARCHAR(100) NOT NULL,
    resource_type VARCHAR(100),
    resource_id VARCHAR(255),
    old_values JSONB,
    new_values JSONB,
    ip_address VARCHAR(45),
    user_agent TEXT,
    status VARCHAR(20) DEFAULT 'success',
    error_message TEXT,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);
CREATE INDEX idx_audit_tenant ON audit_logs(tenant_id);
CREATE INDEX idx_audit_user ON audit_logs(user_id);
CREATE INDEX idx_audit_action ON audit_logs(action);
CREATE INDEX idx_audit_created ON audit_logs(created_at DESC);

-- ============================================================
-- ANALYTICS (Module 8)
-- ============================================================
CREATE TABLE analytics_events (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    tenant_id UUID REFERENCES tenants(id),
    event_type VARCHAR(100) NOT NULL,
    channel VARCHAR(50),
    language VARCHAR(10),
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);
CREATE INDEX idx_analytics_tenant ON analytics_events(tenant_id);
CREATE INDEX idx_analytics_event_type ON analytics_events(event_type);
CREATE INDEX idx_analytics_created ON analytics_events(created_at DESC);

-- ============================================================
-- APPOINTMENTS
-- ============================================================
CREATE TABLE appointments (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    tenant_id UUID REFERENCES tenants(id) NOT NULL,
    contact_name VARCHAR(255),
    contact_phone VARCHAR(30),
    contact_email VARCHAR(255),
    service_type VARCHAR(255),
    scheduled_at TIMESTAMPTZ NOT NULL,
    duration_minutes INTEGER DEFAULT 60,
    location VARCHAR(500),
    status VARCHAR(50) DEFAULT 'confirmed',
    notes TEXT,
    meeting_link VARCHAR(500),
    agent_id UUID REFERENCES agents(id),
    booked_via VARCHAR(50) DEFAULT 'whatsapp',
    reminder_sent BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);
CREATE INDEX idx_appointments_tenant ON appointments(tenant_id);
CREATE INDEX idx_appointments_scheduled ON appointments(scheduled_at);

-- ============================================================
-- UPDATED_AT TRIGGER
-- ============================================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Apply to all tables
DO $$
DECLARE
    t text;
BEGIN
    FOR t IN SELECT table_name FROM information_schema.tables
             WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
    LOOP
        EXECUTE 'CREATE TRIGGER update_' || t || '_updated_at
                 BEFORE UPDATE ON ' || t || '
                 FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();';
    END LOOP;
END;
$$;

-- ============================================================
-- SEED DATA: Global Prompt Templates
-- ============================================================
INSERT INTO prompt_templates (name, slug, description, category, prompt_type, language, is_global)
VALUES
    ('Email Support - English', 'email_support_en', 'Professional email support replies in English', 'customer_support', 'system', 'en', TRUE),
    ('Email Support - Swahili', 'email_support_sw', 'Msaada wa barua pepe kwa Kiswahili', 'customer_support', 'system', 'sw', TRUE),
    ('Lead Qualification - EN', 'lead_qual_en', 'BANT lead qualification for Tanzanian businesses', 'lead_qualification', 'system', 'en', TRUE),
    ('Lead Qualification - SW', 'lead_qual_sw', 'Ukusanyaji wa maelezo ya mteja kwa Kiswahili', 'lead_qualification', 'system', 'sw', TRUE),
    ('WhatsApp Welcome - Swahili', 'wa_welcome_sw', 'Ujumbe wa kukaribishwa kwa WhatsApp', 'customer_support', 'user', 'sw', TRUE),
    ('Appointment Booking - EN', 'appointment_en', 'Book appointments in Tanzania business hours', 'appointment', 'system', 'en', TRUE),
    ('Sales Agent - Swanglish', 'sales_swanglish', 'Sales agent for Tanzanian code-switching customers', 'sales', 'system', 'sw-mix', TRUE);

-- ============================================================
-- SEED DATA: Super Admin Tenant
-- ============================================================
INSERT INTO tenants (id, name, slug, plan, status, default_language, timezone, currency)
VALUES (
    '00000000-0000-0000-0000-000000000001',
    'Automate With AI Tanzania',
    'automate-with-ai-tz',
    'enterprise',
    'active',
    'en',
    'Africa/Dar_es_Salaam',
    'TZS'
);

COMMIT;
