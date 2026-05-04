import path from "path";
import crypto from "crypto";
import { DatabaseSync } from "node:sqlite";

export function generateId(): string {
  return crypto.randomUUID();
}

export function initDatabase(dbPath?: string): DatabaseSync {
  const db = new DatabaseSync(
    dbPath || path.join(process.cwd(), "database.sqlite")
  );

  db.exec("PRAGMA foreign_keys = ON");
  db.exec("PRAGMA journal_mode = WAL");

  // ── Catalog context ────────────────────────────────────────────────

  db.exec(`
    CREATE TABLE IF NOT EXISTS product_categories (
      id TEXT PRIMARY KEY,
      parent_category_id TEXT REFERENCES product_categories(id) ON DELETE SET NULL,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      review_mode TEXT NOT NULL DEFAULT 'standard' CHECK(review_mode IN ('light','standard','strict')),
      description TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS compliance_profiles (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      review_mode TEXT NOT NULL CHECK(review_mode IN ('light','standard','strict')),
      allowed_claim_types TEXT NOT NULL DEFAULT '[]',
      blocked_terms TEXT NOT NULL DEFAULT '[]',
      required_disclaimers TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS compliance_rules (
      id TEXT PRIMARY KEY,
      compliance_profile_id TEXT NOT NULL REFERENCES compliance_profiles(id) ON DELETE CASCADE,
      rule_code TEXT NOT NULL,
      name TEXT NOT NULL,
      description TEXT,
      severity TEXT NOT NULL DEFAULT 'medium',
      rule_config TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (compliance_profile_id, rule_code)
    )
  `);

  // ── Campaign context ───────────────────────────────────────────────

  db.exec(`
    CREATE TABLE IF NOT EXISTS brands (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      default_locale TEXT NOT NULL DEFAULT 'en-US',
      default_currency TEXT NOT NULL DEFAULT 'USD',
      brand_positioning TEXT,
      brand_guidelines TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      brand_id TEXT NOT NULL REFERENCES brands(id) ON DELETE CASCADE,
      category_id TEXT NOT NULL REFERENCES product_categories(id) ON DELETE RESTRICT,
      compliance_profile_id TEXT REFERENCES compliance_profiles(id) ON DELETE SET NULL,
      name TEXT NOT NULL,
      slug TEXT NOT NULL,
      description TEXT,
      brand_positioning TEXT,
      price_tier TEXT,
      key_benefits TEXT NOT NULL DEFAULT '[]',
      key_features TEXT NOT NULL DEFAULT '[]',
      objections TEXT NOT NULL DEFAULT '[]',
      metadata TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (brand_id, slug)
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS product_skus (
      id TEXT PRIMARY KEY,
      product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      sku_code TEXT NOT NULL,
      name TEXT NOT NULL,
      colorway TEXT,
      size_label TEXT,
      list_price REAL,
      sale_price REAL,
      currency TEXT,
      availability_status TEXT,
      attributes TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (product_id, sku_code)
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS product_claims (
      id TEXT PRIMARY KEY,
      product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      claim_type TEXT NOT NULL,
      claim_text TEXT NOT NULL,
      evidence_level TEXT,
      is_sensitive INTEGER NOT NULL DEFAULT 0,
      approved_for_use INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS product_proof_points (
      id TEXT PRIMARY KEY,
      product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      proof_type TEXT NOT NULL,
      title TEXT NOT NULL,
      detail TEXT,
      source_url TEXT,
      metadata TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS audience_segments (
      id TEXT PRIMARY KEY,
      brand_id TEXT REFERENCES brands(id) ON DELETE CASCADE,
      code TEXT NOT NULL,
      name TEXT NOT NULL,
      age_range TEXT,
      region TEXT,
      platform_preferences TEXT NOT NULL DEFAULT '[]',
      motivations TEXT NOT NULL DEFAULT '[]',
      objections TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (brand_id, code)
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS campaigns (
      id TEXT PRIMARY KEY,
      brand_id TEXT NOT NULL REFERENCES brands(id) ON DELETE CASCADE,
      product_id TEXT REFERENCES products(id) ON DELETE SET NULL,
      name TEXT NOT NULL,
      objective TEXT NOT NULL,
      target_platform TEXT,
      market TEXT,
      locale TEXT NOT NULL DEFAULT 'en-US',
      budget REAL,
      currency TEXT,
      start_at TEXT,
      end_at TEXT,
      offer_summary TEXT,
      cta_type TEXT,
      status TEXT NOT NULL DEFAULT 'draft',
      metadata TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS campaign_audiences (
      campaign_id TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
      audience_segment_id TEXT NOT NULL REFERENCES audience_segments(id) ON DELETE CASCADE,
      priority INTEGER NOT NULL DEFAULT 1,
      PRIMARY KEY (campaign_id, audience_segment_id)
    )
  `);

  // ── Persona context ────────────────────────────────────────────────

  db.exec(`
    CREATE TABLE IF NOT EXISTS voice_profiles (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      provider TEXT,
      provider_voice_id TEXT,
      language_code TEXT,
      accent TEXT,
      tone TEXT,
      modulation TEXT,
      emotional_range TEXT,
      metadata TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS creator_personas (
      id TEXT PRIMARY KEY,
      brand_id TEXT REFERENCES brands(id) ON DELETE SET NULL,
      default_voice_profile_id TEXT REFERENCES voice_profiles(id) ON DELETE SET NULL,
      code TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      trust_role TEXT NOT NULL,
      persona_type TEXT NOT NULL,
      biography TEXT,
      mood TEXT,
      tone_of_voice TEXT,
      age_band TEXT,
      gender_presentation TEXT,
      locale TEXT,
      active INTEGER NOT NULL DEFAULT 1,
      image_asset_id TEXT,
      metadata TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS persona_category_fit (
      persona_id TEXT NOT NULL REFERENCES creator_personas(id) ON DELETE CASCADE,
      category_id TEXT NOT NULL REFERENCES product_categories(id) ON DELETE CASCADE,
      fit_score REAL NOT NULL DEFAULT 0,
      fit_reason TEXT,
      PRIMARY KEY (persona_id, category_id)
    )
  `);

  // ── Playbook context ───────────────────────────────────────────────

  db.exec(`
    CREATE TABLE IF NOT EXISTS vertical_playbooks (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      category_id TEXT REFERENCES product_categories(id) ON DELETE SET NULL,
      objective TEXT,
      description TEXT,
      default_review_mode TEXT NOT NULL DEFAULT 'standard' CHECK(default_review_mode IN ('light','standard','strict')),
      strategy_config TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS format_templates (
      id TEXT PRIMARY KEY,
      playbook_id TEXT NOT NULL REFERENCES vertical_playbooks(id) ON DELETE CASCADE,
      code TEXT NOT NULL,
      name TEXT NOT NULL,
      content_format TEXT NOT NULL,
      recommended_duration_seconds INTEGER,
      hook_pattern TEXT,
      cta_framework TEXT,
      tone_of_voice TEXT,
      template_config TEXT NOT NULL DEFAULT '{}',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (playbook_id, code)
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS template_steps (
      id TEXT PRIMARY KEY,
      template_id TEXT NOT NULL REFERENCES format_templates(id) ON DELETE CASCADE,
      step_order INTEGER NOT NULL,
      step_key TEXT NOT NULL,
      objective TEXT NOT NULL,
      prompt_instruction TEXT,
      target_duration_seconds INTEGER,
      required_proof_types TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (template_id, step_order),
      UNIQUE (template_id, step_key)
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS template_category_bindings (
      template_id TEXT NOT NULL REFERENCES format_templates(id) ON DELETE CASCADE,
      category_id TEXT NOT NULL REFERENCES product_categories(id) ON DELETE CASCADE,
      priority INTEGER NOT NULL DEFAULT 1,
      PRIMARY KEY (template_id, category_id)
    )
  `);

  // ── Asset context ──────────────────────────────────────────────────

  db.exec(`
    CREATE TABLE IF NOT EXISTS assets (
      id TEXT PRIMARY KEY,
      brand_id TEXT REFERENCES brands(id) ON DELETE CASCADE,
      product_id TEXT REFERENCES products(id) ON DELETE SET NULL,
      sku_id TEXT REFERENCES product_skus(id) ON DELETE SET NULL,
      creator_persona_id TEXT REFERENCES creator_personas(id) ON DELETE SET NULL,
      kind TEXT NOT NULL CHECK(kind IN (
        'product_image','persona_image','storyboard_frame','scene_clip',
        'voice_track','subtitle_file','thumbnail','final_video',
        'proof_asset','brand_asset','other'
      )),
      title TEXT NOT NULL,
      storage_key TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      file_size_bytes INTEGER,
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
      tags TEXT NOT NULL DEFAULT '[]',
      metadata TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS asset_collections (
      id TEXT PRIMARY KEY,
      brand_id TEXT REFERENCES brands(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      collection_type TEXT NOT NULL,
      description TEXT,
      metadata TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS asset_collection_items (
      collection_id TEXT NOT NULL REFERENCES asset_collections(id) ON DELETE CASCADE,
      asset_id TEXT NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
      sort_order INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (collection_id, asset_id)
    )
  `);

  // ── Production context ─────────────────────────────────────────────

  db.exec(`
    CREATE TABLE IF NOT EXISTS creative_projects (
      id TEXT PRIMARY KEY,
      brand_id TEXT REFERENCES brands(id) ON DELETE CASCADE,
      campaign_id TEXT REFERENCES campaigns(id) ON DELETE SET NULL,
      status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN (
        'draft','strategy_ready','planned','generating','generated',
        'in_review','needs_revision','approved','published','archived'
      )),
      name TEXT NOT NULL,
      target_platform TEXT CHECK(target_platform IS NULL OR target_platform IN (
        'tiktok','instagram_reels','youtube_shorts','youtube',
        'shopee_video','facebook_reels','other'
      )),
      aspect_ratio TEXT,
      locale TEXT NOT NULL DEFAULT 'en-US',
      market TEXT,
      selected_playbook_id TEXT REFERENCES vertical_playbooks(id) ON DELETE SET NULL,
      selected_template_id TEXT REFERENCES format_templates(id) ON DELETE SET NULL,
      compliance_profile_id TEXT REFERENCES compliance_profiles(id) ON DELETE SET NULL,
      approved_at TEXT,
      published_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS creative_briefs (
      id TEXT PRIMARY KEY,
      creative_project_id TEXT NOT NULL UNIQUE REFERENCES creative_projects(id) ON DELETE CASCADE,
      product_category_id TEXT REFERENCES product_categories(id) ON DELETE SET NULL,
      objective TEXT NOT NULL DEFAULT '',
      target_audience_summary TEXT,
      offer_summary TEXT,
      price_tier TEXT,
      positioning TEXT,
      tone_of_voice TEXT,
      trust_angle TEXT,
      proof_angle TEXT,
      cta_type TEXT,
      visual_style TEXT,
      must_say TEXT NOT NULL DEFAULT '[]',
      must_avoid TEXT NOT NULL DEFAULT '[]',
      source_brief TEXT NOT NULL DEFAULT '{}',
      strategy_snapshot TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS project_products (
      creative_project_id TEXT NOT NULL REFERENCES creative_projects(id) ON DELETE CASCADE,
      product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      sku_id TEXT REFERENCES product_skus(id) ON DELETE SET NULL,
      role TEXT NOT NULL DEFAULT 'primary',
      PRIMARY KEY (creative_project_id, product_id, role)
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS project_personas (
      creative_project_id TEXT NOT NULL REFERENCES creative_projects(id) ON DELETE CASCADE,
      creator_persona_id TEXT NOT NULL REFERENCES creator_personas(id) ON DELETE CASCADE,
      role TEXT NOT NULL DEFAULT 'primary',
      PRIMARY KEY (creative_project_id, creator_persona_id, role)
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS project_assets (
      creative_project_id TEXT NOT NULL REFERENCES creative_projects(id) ON DELETE CASCADE,
      asset_id TEXT NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
      usage_role TEXT NOT NULL,
      PRIMARY KEY (creative_project_id, asset_id, usage_role)
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS scene_plans (
      id TEXT PRIMARY KEY,
      creative_project_id TEXT NOT NULL REFERENCES creative_projects(id) ON DELETE CASCADE,
      template_step_id TEXT REFERENCES template_steps(id) ON DELETE SET NULL,
      scene_order INTEGER NOT NULL,
      scene_key TEXT NOT NULL,
      objective TEXT NOT NULL,
      hook_text TEXT,
      voiceover_text TEXT,
      visual_prompt TEXT,
      shot_type TEXT,
      target_duration_seconds INTEGER NOT NULL DEFAULT 5,
      proof_requirements TEXT NOT NULL DEFAULT '[]',
      generation_params TEXT NOT NULL DEFAULT '{}',
      image_asset_id TEXT REFERENCES assets(id) ON DELETE SET NULL,
      video_asset_id TEXT REFERENCES assets(id) ON DELETE SET NULL,
      status TEXT NOT NULL DEFAULT 'draft',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (creative_project_id, scene_order),
      UNIQUE (creative_project_id, scene_key)
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS render_jobs (
      id TEXT PRIMARY KEY,
      creative_project_id TEXT NOT NULL REFERENCES creative_projects(id) ON DELETE CASCADE,
      scene_plan_id TEXT REFERENCES scene_plans(id) ON DELETE CASCADE,
      job_kind TEXT NOT NULL CHECK(job_kind IN (
        'strategy_resolve','scene_plan_generate','storyboard_render',
        'scene_clip_render','voice_render','subtitle_render','final_assembly'
      )),
      status TEXT NOT NULL DEFAULT 'queued' CHECK(status IN (
        'queued','running','succeeded','failed','cancelled'
      )),
      input_payload TEXT NOT NULL DEFAULT '{}',
      output_payload TEXT NOT NULL DEFAULT '{}',
      provider TEXT,
      provider_job_id TEXT,
      error_message TEXT,
      queued_at TEXT NOT NULL DEFAULT (datetime('now')),
      started_at TEXT,
      finished_at TEXT
    )
  `);

  // ── Review & Publishing context ────────────────────────────────────

  db.exec(`
    CREATE TABLE IF NOT EXISTS review_jobs (
      id TEXT PRIMARY KEY,
      creative_project_id TEXT NOT NULL REFERENCES creative_projects(id) ON DELETE CASCADE,
      scene_plan_id TEXT REFERENCES scene_plans(id) ON DELETE CASCADE,
      review_type TEXT NOT NULL CHECK(review_type IN (
        'brand_review','compliance_review','creative_review','final_approval'
      )),
      decision TEXT NOT NULL DEFAULT 'pending' CHECK(decision IN (
        'pending','approved','rejected','needs_changes'
      )),
      reviewer_actor TEXT,
      notes TEXT,
      required_changes TEXT NOT NULL DEFAULT '[]',
      reviewed_asset_ids TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      decided_at TEXT
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS publishing_packages (
      id TEXT PRIMARY KEY,
      creative_project_id TEXT NOT NULL REFERENCES creative_projects(id) ON DELETE CASCADE,
      package_name TEXT NOT NULL,
      master_asset_id TEXT REFERENCES assets(id) ON DELETE SET NULL,
      thumbnail_asset_id TEXT REFERENCES assets(id) ON DELETE SET NULL,
      caption_summary TEXT,
      hashtag_set TEXT NOT NULL DEFAULT '[]',
      cta_text TEXT,
      metadata TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS exports (
      id TEXT PRIMARY KEY,
      publishing_package_id TEXT NOT NULL REFERENCES publishing_packages(id) ON DELETE CASCADE,
      platform TEXT NOT NULL CHECK(platform IN (
        'tiktok','instagram_reels','youtube_shorts','youtube',
        'shopee_video','facebook_reels','other'
      )),
      asset_id TEXT REFERENCES assets(id) ON DELETE SET NULL,
      format TEXT,
      width INTEGER,
      height INTEGER,
      duration_ms INTEGER,
      metadata TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `);

  // ── Optimization context ───────────────────────────────────────────

  db.exec(`
    CREATE TABLE IF NOT EXISTS experiments (
      id TEXT PRIMARY KEY,
      campaign_id TEXT REFERENCES campaigns(id) ON DELETE CASCADE,
      creative_project_id TEXT REFERENCES creative_projects(id) ON DELETE CASCADE,
      experiment_name TEXT NOT NULL,
      hypothesis TEXT,
      variable_scope TEXT,
      status TEXT NOT NULL DEFAULT 'draft',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS performance_records (
      id TEXT PRIMARY KEY,
      creative_project_id TEXT REFERENCES creative_projects(id) ON DELETE CASCADE,
      export_id TEXT REFERENCES exports(id) ON DELETE CASCADE,
      experiment_id TEXT REFERENCES experiments(id) ON DELETE SET NULL,
      platform TEXT NOT NULL CHECK(platform IN (
        'tiktok','instagram_reels','youtube_shorts','youtube',
        'shopee_video','facebook_reels','other'
      )),
      metric_date TEXT NOT NULL,
      impressions INTEGER NOT NULL DEFAULT 0,
      views INTEGER NOT NULL DEFAULT 0,
      clicks INTEGER NOT NULL DEFAULT 0,
      add_to_cart INTEGER NOT NULL DEFAULT 0,
      conversions INTEGER NOT NULL DEFAULT 0,
      spend REAL,
      revenue REAL,
      metrics TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `);

  // ── Indexes ────────────────────────────────────────────────────────

  const indexes = [
    "CREATE INDEX IF NOT EXISTS idx_products_brand_id ON products(brand_id)",
    "CREATE INDEX IF NOT EXISTS idx_products_category_id ON products(category_id)",
    "CREATE INDEX IF NOT EXISTS idx_campaigns_brand_id ON campaigns(brand_id)",
    "CREATE INDEX IF NOT EXISTS idx_assets_product_id ON assets(product_id)",
    "CREATE INDEX IF NOT EXISTS idx_assets_persona_id ON assets(creator_persona_id)",
    "CREATE INDEX IF NOT EXISTS idx_assets_kind ON assets(kind)",
    "CREATE INDEX IF NOT EXISTS idx_creative_projects_brand_id ON creative_projects(brand_id)",
    "CREATE INDEX IF NOT EXISTS idx_creative_projects_campaign_id ON creative_projects(campaign_id)",
    "CREATE INDEX IF NOT EXISTS idx_creative_projects_status ON creative_projects(status)",
    "CREATE INDEX IF NOT EXISTS idx_scene_plans_project_id ON scene_plans(creative_project_id)",
    "CREATE INDEX IF NOT EXISTS idx_render_jobs_project_id ON render_jobs(creative_project_id)",
    "CREATE INDEX IF NOT EXISTS idx_render_jobs_status ON render_jobs(status)",
    "CREATE INDEX IF NOT EXISTS idx_review_jobs_project_id ON review_jobs(creative_project_id)",
    "CREATE INDEX IF NOT EXISTS idx_exports_package_id ON exports(publishing_package_id)",
    "CREATE INDEX IF NOT EXISTS idx_performance_records_project_id ON performance_records(creative_project_id)",
    "CREATE INDEX IF NOT EXISTS idx_performance_records_export_id ON performance_records(export_id)",
    "CREATE INDEX IF NOT EXISTS idx_performance_records_metric_date ON performance_records(metric_date)",
  ];

  for (const idx of indexes) {
    db.exec(idx);
  }

  return db;
}
