-- PostgreSQL schema for Affiliate Video Platform v2
-- Source of truth for production data modeling.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TYPE review_mode AS ENUM ('light', 'standard', 'strict');
CREATE TYPE project_status AS ENUM (
  'draft',
  'strategy_ready',
  'planned',
  'generating',
  'generated',
  'in_review',
  'needs_revision',
  'approved',
  'published',
  'archived'
);
CREATE TYPE asset_kind AS ENUM (
  'product_image',
  'persona_image',
  'storyboard_frame',
  'scene_clip',
  'voice_track',
  'subtitle_file',
  'thumbnail',
  'final_video',
  'proof_asset',
  'brand_asset',
  'other'
);
CREATE TYPE render_job_kind AS ENUM (
  'strategy_resolve',
  'scene_plan_generate',
  'storyboard_render',
  'scene_clip_render',
  'voice_render',
  'subtitle_render',
  'final_assembly'
);
CREATE TYPE job_status AS ENUM (
  'queued',
  'running',
  'succeeded',
  'failed',
  'cancelled'
);
CREATE TYPE review_type AS ENUM (
  'brand_review',
  'compliance_review',
  'creative_review',
  'final_approval'
);
CREATE TYPE review_decision AS ENUM (
  'pending',
  'approved',
  'rejected',
  'needs_changes'
);
CREATE TYPE export_platform AS ENUM (
  'tiktok',
  'instagram_reels',
  'youtube_shorts',
  'youtube',
  'shopee_video',
  'facebook_reels',
  'other'
);

CREATE TABLE brands (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  default_locale TEXT NOT NULL DEFAULT 'en-US',
  default_currency TEXT NOT NULL DEFAULT 'USD',
  brand_positioning TEXT,
  brand_guidelines JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE product_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_category_id UUID REFERENCES product_categories(id) ON DELETE SET NULL,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  review_mode review_mode NOT NULL DEFAULT 'standard',
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE compliance_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  review_mode review_mode NOT NULL,
  allowed_claim_types JSONB NOT NULL DEFAULT '[]'::jsonb,
  blocked_terms JSONB NOT NULL DEFAULT '[]'::jsonb,
  required_disclaimers JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE compliance_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  compliance_profile_id UUID NOT NULL REFERENCES compliance_profiles(id) ON DELETE CASCADE,
  rule_code TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  severity TEXT NOT NULL DEFAULT 'medium',
  rule_config JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (compliance_profile_id, rule_code)
);

CREATE TABLE products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  brand_id UUID NOT NULL REFERENCES brands(id) ON DELETE CASCADE,
  category_id UUID NOT NULL REFERENCES product_categories(id) ON DELETE RESTRICT,
  compliance_profile_id UUID REFERENCES compliance_profiles(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  slug TEXT NOT NULL,
  description TEXT,
  brand_positioning TEXT,
  price_tier TEXT,
  key_benefits JSONB NOT NULL DEFAULT '[]'::jsonb,
  key_features JSONB NOT NULL DEFAULT '[]'::jsonb,
  objections JSONB NOT NULL DEFAULT '[]'::jsonb,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (brand_id, slug)
);

CREATE TABLE product_skus (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  sku_code TEXT NOT NULL,
  name TEXT NOT NULL,
  colorway TEXT,
  size_label TEXT,
  list_price NUMERIC(12, 2),
  sale_price NUMERIC(12, 2),
  currency TEXT,
  availability_status TEXT,
  attributes JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (product_id, sku_code)
);

CREATE TABLE product_claims (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  claim_type TEXT NOT NULL,
  claim_text TEXT NOT NULL,
  evidence_level TEXT,
  is_sensitive BOOLEAN NOT NULL DEFAULT FALSE,
  approved_for_use BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE product_proof_points (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  proof_type TEXT NOT NULL,
  title TEXT NOT NULL,
  detail TEXT,
  source_url TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE audience_segments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  brand_id UUID REFERENCES brands(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  age_range TEXT,
  region TEXT,
  platform_preferences JSONB NOT NULL DEFAULT '[]'::jsonb,
  motivations JSONB NOT NULL DEFAULT '[]'::jsonb,
  objections JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (brand_id, code)
);

CREATE TABLE campaigns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  brand_id UUID NOT NULL REFERENCES brands(id) ON DELETE CASCADE,
  product_id UUID REFERENCES products(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  objective TEXT NOT NULL,
  target_platform TEXT,
  market TEXT,
  locale TEXT NOT NULL DEFAULT 'en-US',
  budget NUMERIC(12, 2),
  currency TEXT,
  start_at TIMESTAMPTZ,
  end_at TIMESTAMPTZ,
  offer_summary TEXT,
  cta_type TEXT,
  status TEXT NOT NULL DEFAULT 'draft',
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE campaign_audiences (
  campaign_id UUID NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  audience_segment_id UUID NOT NULL REFERENCES audience_segments(id) ON DELETE CASCADE,
  priority SMALLINT NOT NULL DEFAULT 1,
  PRIMARY KEY (campaign_id, audience_segment_id)
);

CREATE TABLE voice_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  provider TEXT,
  provider_voice_id TEXT,
  language_code TEXT,
  accent TEXT,
  tone TEXT,
  modulation TEXT,
  emotional_range TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE creator_personas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  brand_id UUID REFERENCES brands(id) ON DELETE SET NULL,
  default_voice_profile_id UUID REFERENCES voice_profiles(id) ON DELETE SET NULL,
  code TEXT NOT NULL,
  display_name TEXT NOT NULL,
  trust_role TEXT NOT NULL,
  persona_type TEXT NOT NULL,
  biography TEXT,
  mood TEXT,
  tone_of_voice TEXT,
  age_band TEXT,
  gender_presentation TEXT,
  locale TEXT,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (code)
);

CREATE TABLE persona_category_fit (
  persona_id UUID NOT NULL REFERENCES creator_personas(id) ON DELETE CASCADE,
  category_id UUID NOT NULL REFERENCES product_categories(id) ON DELETE CASCADE,
  fit_score NUMERIC(5, 2) NOT NULL DEFAULT 0,
  fit_reason TEXT,
  PRIMARY KEY (persona_id, category_id)
);

CREATE TABLE vertical_playbooks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  category_id UUID REFERENCES product_categories(id) ON DELETE SET NULL,
  objective TEXT,
  description TEXT,
  default_review_mode review_mode NOT NULL DEFAULT 'standard',
  strategy_config JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE format_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  playbook_id UUID NOT NULL REFERENCES vertical_playbooks(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  content_format TEXT NOT NULL,
  recommended_duration_seconds INTEGER,
  hook_pattern TEXT,
  cta_framework TEXT,
  tone_of_voice TEXT,
  template_config JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (playbook_id, code)
);

CREATE TABLE template_steps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  template_id UUID NOT NULL REFERENCES format_templates(id) ON DELETE CASCADE,
  step_order INTEGER NOT NULL,
  step_key TEXT NOT NULL,
  objective TEXT NOT NULL,
  prompt_instruction TEXT,
  target_duration_seconds INTEGER,
  required_proof_types JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (template_id, step_order),
  UNIQUE (template_id, step_key)
);

CREATE TABLE template_category_bindings (
  template_id UUID NOT NULL REFERENCES format_templates(id) ON DELETE CASCADE,
  category_id UUID NOT NULL REFERENCES product_categories(id) ON DELETE CASCADE,
  priority SMALLINT NOT NULL DEFAULT 1,
  PRIMARY KEY (template_id, category_id)
);

CREATE TABLE assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  brand_id UUID REFERENCES brands(id) ON DELETE CASCADE,
  product_id UUID REFERENCES products(id) ON DELETE SET NULL,
  sku_id UUID REFERENCES product_skus(id) ON DELETE SET NULL,
  creator_persona_id UUID REFERENCES creator_personas(id) ON DELETE SET NULL,
  kind asset_kind NOT NULL,
  title TEXT NOT NULL,
  storage_key TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  file_size_bytes BIGINT,
  width INTEGER,
  height INTEGER,
  duration_ms INTEGER,
  locale TEXT,
  market TEXT,
  source_type TEXT,
  source_provider TEXT,
  rights_status TEXT,
  scene_role TEXT,
  proof_type TEXT,
  risk_status TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE asset_collections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  brand_id UUID REFERENCES brands(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  collection_type TEXT NOT NULL,
  description TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE asset_collection_items (
  collection_id UUID NOT NULL REFERENCES asset_collections(id) ON DELETE CASCADE,
  asset_id UUID NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (collection_id, asset_id)
);

CREATE TABLE creative_projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  brand_id UUID NOT NULL REFERENCES brands(id) ON DELETE CASCADE,
  campaign_id UUID REFERENCES campaigns(id) ON DELETE SET NULL,
  status project_status NOT NULL DEFAULT 'draft',
  name TEXT NOT NULL,
  target_platform export_platform,
  aspect_ratio TEXT,
  locale TEXT NOT NULL DEFAULT 'en-US',
  market TEXT,
  selected_playbook_id UUID REFERENCES vertical_playbooks(id) ON DELETE SET NULL,
  selected_template_id UUID REFERENCES format_templates(id) ON DELETE SET NULL,
  compliance_profile_id UUID REFERENCES compliance_profiles(id) ON DELETE SET NULL,
  approved_at TIMESTAMPTZ,
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE creative_briefs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  creative_project_id UUID NOT NULL UNIQUE REFERENCES creative_projects(id) ON DELETE CASCADE,
  product_category_id UUID REFERENCES product_categories(id) ON DELETE SET NULL,
  objective TEXT NOT NULL,
  target_audience_summary TEXT,
  offer_summary TEXT,
  price_tier TEXT,
  positioning TEXT,
  tone_of_voice TEXT,
  trust_angle TEXT,
  proof_angle TEXT,
  cta_type TEXT,
  must_say JSONB NOT NULL DEFAULT '[]'::jsonb,
  must_avoid JSONB NOT NULL DEFAULT '[]'::jsonb,
  source_brief JSONB NOT NULL DEFAULT '{}'::jsonb,
  strategy_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE project_products (
  creative_project_id UUID NOT NULL REFERENCES creative_projects(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  sku_id UUID REFERENCES product_skus(id) ON DELETE SET NULL,
  role TEXT NOT NULL DEFAULT 'primary',
  PRIMARY KEY (creative_project_id, product_id, role)
);

CREATE TABLE project_personas (
  creative_project_id UUID NOT NULL REFERENCES creative_projects(id) ON DELETE CASCADE,
  creator_persona_id UUID NOT NULL REFERENCES creator_personas(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'primary',
  PRIMARY KEY (creative_project_id, creator_persona_id, role)
);

CREATE TABLE project_assets (
  creative_project_id UUID NOT NULL REFERENCES creative_projects(id) ON DELETE CASCADE,
  asset_id UUID NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
  usage_role TEXT NOT NULL,
  PRIMARY KEY (creative_project_id, asset_id, usage_role)
);

CREATE TABLE scene_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  creative_project_id UUID NOT NULL REFERENCES creative_projects(id) ON DELETE CASCADE,
  template_step_id UUID REFERENCES template_steps(id) ON DELETE SET NULL,
  scene_order INTEGER NOT NULL,
  scene_key TEXT NOT NULL,
  objective TEXT NOT NULL,
  hook_text TEXT,
  voiceover_text TEXT,
  visual_prompt TEXT,
  shot_type TEXT,
  target_duration_seconds INTEGER NOT NULL DEFAULT 5,
  proof_requirements JSONB NOT NULL DEFAULT '[]'::jsonb,
  generation_params JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'draft',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (creative_project_id, scene_order),
  UNIQUE (creative_project_id, scene_key)
);

CREATE TABLE render_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  creative_project_id UUID NOT NULL REFERENCES creative_projects(id) ON DELETE CASCADE,
  scene_plan_id UUID REFERENCES scene_plans(id) ON DELETE CASCADE,
  job_kind render_job_kind NOT NULL,
  status job_status NOT NULL DEFAULT 'queued',
  input_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  output_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  provider TEXT,
  provider_job_id TEXT,
  error_message TEXT,
  queued_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  started_at TIMESTAMPTZ,
  finished_at TIMESTAMPTZ
);

CREATE TABLE review_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  creative_project_id UUID NOT NULL REFERENCES creative_projects(id) ON DELETE CASCADE,
  scene_plan_id UUID REFERENCES scene_plans(id) ON DELETE CASCADE,
  review_type review_type NOT NULL,
  decision review_decision NOT NULL DEFAULT 'pending',
  reviewer_actor TEXT,
  notes TEXT,
  required_changes JSONB NOT NULL DEFAULT '[]'::jsonb,
  reviewed_asset_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  decided_at TIMESTAMPTZ
);

CREATE TABLE publishing_packages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  creative_project_id UUID NOT NULL REFERENCES creative_projects(id) ON DELETE CASCADE,
  package_name TEXT NOT NULL,
  master_asset_id UUID REFERENCES assets(id) ON DELETE SET NULL,
  thumbnail_asset_id UUID REFERENCES assets(id) ON DELETE SET NULL,
  caption_summary TEXT,
  hashtag_set JSONB NOT NULL DEFAULT '[]'::jsonb,
  cta_text TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE exports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  publishing_package_id UUID NOT NULL REFERENCES publishing_packages(id) ON DELETE CASCADE,
  platform export_platform NOT NULL,
  asset_id UUID REFERENCES assets(id) ON DELETE SET NULL,
  format TEXT,
  width INTEGER,
  height INTEGER,
  duration_ms INTEGER,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE experiments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID REFERENCES campaigns(id) ON DELETE CASCADE,
  creative_project_id UUID REFERENCES creative_projects(id) ON DELETE CASCADE,
  experiment_name TEXT NOT NULL,
  hypothesis TEXT,
  variable_scope TEXT,
  status TEXT NOT NULL DEFAULT 'draft',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE performance_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  creative_project_id UUID REFERENCES creative_projects(id) ON DELETE CASCADE,
  export_id UUID REFERENCES exports(id) ON DELETE CASCADE,
  experiment_id UUID REFERENCES experiments(id) ON DELETE SET NULL,
  platform export_platform NOT NULL,
  metric_date DATE NOT NULL,
  impressions BIGINT NOT NULL DEFAULT 0,
  views BIGINT NOT NULL DEFAULT 0,
  clicks BIGINT NOT NULL DEFAULT 0,
  add_to_cart BIGINT NOT NULL DEFAULT 0,
  conversions BIGINT NOT NULL DEFAULT 0,
  spend NUMERIC(12, 2),
  revenue NUMERIC(12, 2),
  metrics JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_products_brand_id ON products(brand_id);
CREATE INDEX idx_products_category_id ON products(category_id);
CREATE INDEX idx_campaigns_brand_id ON campaigns(brand_id);
CREATE INDEX idx_assets_product_id ON assets(product_id);
CREATE INDEX idx_assets_persona_id ON assets(creator_persona_id);
CREATE INDEX idx_assets_kind ON assets(kind);
CREATE INDEX idx_creative_projects_brand_id ON creative_projects(brand_id);
CREATE INDEX idx_creative_projects_campaign_id ON creative_projects(campaign_id);
CREATE INDEX idx_creative_projects_status ON creative_projects(status);
CREATE INDEX idx_scene_plans_project_id ON scene_plans(creative_project_id);
CREATE INDEX idx_render_jobs_project_id ON render_jobs(creative_project_id);
CREATE INDEX idx_render_jobs_status ON render_jobs(status);
CREATE INDEX idx_review_jobs_project_id ON review_jobs(creative_project_id);
CREATE INDEX idx_exports_package_id ON exports(publishing_package_id);
CREATE INDEX idx_performance_records_project_id ON performance_records(creative_project_id);
CREATE INDEX idx_performance_records_export_id ON performance_records(export_id);
CREATE INDEX idx_performance_records_metric_date ON performance_records(metric_date);

CREATE INDEX idx_products_metadata_gin ON products USING GIN (metadata);
CREATE INDEX idx_assets_metadata_gin ON assets USING GIN (metadata);
CREATE INDEX idx_briefs_strategy_snapshot_gin ON creative_briefs USING GIN (strategy_snapshot);
CREATE INDEX idx_performance_records_metrics_gin ON performance_records USING GIN (metrics);
