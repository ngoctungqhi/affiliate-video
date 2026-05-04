// ── Enums ────────────────────────────────────────────────────────────

export type ReviewMode = "light" | "standard" | "strict";

export type ProjectStatus =
  | "draft"
  | "strategy_ready"
  | "planned"
  | "generating"
  | "generated"
  | "in_review"
  | "needs_revision"
  | "approved"
  | "published"
  | "archived";

export type AssetKind =
  | "product_image"
  | "persona_image"
  | "storyboard_frame"
  | "scene_clip"
  | "voice_track"
  | "subtitle_file"
  | "thumbnail"
  | "final_video"
  | "proof_asset"
  | "brand_asset"
  | "other";

export type RenderJobKind =
  | "strategy_resolve"
  | "scene_plan_generate"
  | "storyboard_render"
  | "scene_clip_render"
  | "voice_render"
  | "subtitle_render"
  | "final_assembly";

export type JobStatus = "queued" | "running" | "succeeded" | "failed" | "cancelled";

export type ReviewType =
  | "brand_review"
  | "compliance_review"
  | "creative_review"
  | "final_approval";

export type ReviewDecision = "pending" | "approved" | "rejected" | "needs_changes";

export type ExportPlatform =
  | "tiktok"
  | "instagram_reels"
  | "youtube_shorts"
  | "youtube"
  | "shopee_video"
  | "facebook_reels"
  | "other";

// ── Catalog ──────────────────────────────────────────────────────────

export interface ProductCategory {
  id: string;
  parentCategoryId: string | null;
  code: string;
  name: string;
  reviewMode: ReviewMode;
  description: string | null;
  createdAt: string;
}

export interface ComplianceProfile {
  id: string;
  code: string;
  name: string;
  reviewMode: ReviewMode;
  allowedClaimTypes: string[];
  blockedTerms: string[];
  requiredDisclaimers: string[];
  createdAt: string;
}

export interface ComplianceRule {
  id: string;
  complianceProfileId: string;
  ruleCode: string;
  name: string;
  description: string | null;
  severity: string;
  ruleConfig: Record<string, unknown>;
  createdAt: string;
}

export interface Product {
  id: string;
  brandId: string;
  categoryId: string;
  complianceProfileId: string | null;
  name: string;
  slug: string;
  description: string | null;
  brandPositioning: string | null;
  priceTier: string | null;
  keyBenefits: string[];
  keyFeatures: string[];
  objections: string[];
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface ProductSku {
  id: string;
  productId: string;
  skuCode: string;
  name: string;
  colorway: string | null;
  sizeLabel: string | null;
  listPrice: number | null;
  salePrice: number | null;
  currency: string | null;
  availabilityStatus: string | null;
  attributes: Record<string, unknown>;
  createdAt: string;
}

// ── Campaign ─────────────────────────────────────────────────────────

export interface Brand {
  id: string;
  name: string;
  slug: string;
  defaultLocale: string;
  defaultCurrency: string;
  brandPositioning: string | null;
  brandGuidelines: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface AudienceSegment {
  id: string;
  brandId: string | null;
  code: string;
  name: string;
  ageRange: string | null;
  region: string | null;
  platformPreferences: string[];
  motivations: string[];
  objections: string[];
  createdAt: string;
}

export interface Campaign {
  id: string;
  brandId: string;
  productId: string | null;
  name: string;
  objective: string;
  targetPlatform: string | null;
  market: string | null;
  locale: string;
  budget: number | null;
  currency: string | null;
  startAt: string | null;
  endAt: string | null;
  offerSummary: string | null;
  ctaType: string | null;
  status: string;
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

// ── Persona ──────────────────────────────────────────────────────────

export interface VoiceProfile {
  id: string;
  name: string;
  provider: string | null;
  providerVoiceId: string | null;
  languageCode: string | null;
  accent: string | null;
  tone: string | null;
  modulation: string | null;
  emotionalRange: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface CreatorPersona {
  id: string;
  brandId: string | null;
  defaultVoiceProfileId: string | null;
  code: string;
  displayName: string;
  trustRole: string;
  personaType: string;
  biography: string | null;
  mood: string | null;
  toneOfVoice: string | null;
  ageBand: string | null;
  genderPresentation: string | null;
  locale: string | null;
  active: boolean;
  imageAssetId: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
  // Joined fields for convenience
  imageUrl?: string | null;
  voiceProfile?: VoiceProfile | null;
}

// ── Playbook ─────────────────────────────────────────────────────────

export interface VerticalPlaybook {
  id: string;
  code: string;
  name: string;
  categoryId: string | null;
  objective: string | null;
  description: string | null;
  defaultReviewMode: ReviewMode;
  strategyConfig: Record<string, unknown>;
  createdAt: string;
}

export interface FormatTemplate {
  id: string;
  playbookId: string;
  code: string;
  name: string;
  contentFormat: string;
  recommendedDurationSeconds: number | null;
  hookPattern: string | null;
  ctaFramework: string | null;
  toneOfVoice: string | null;
  templateConfig: Record<string, unknown>;
  isActive: boolean;
  createdAt: string;
}

export interface TemplateStep {
  id: string;
  templateId: string;
  stepOrder: number;
  stepKey: string;
  objective: string;
  promptInstruction: string | null;
  targetDurationSeconds: number | null;
  requiredProofTypes: string[];
  createdAt: string;
}

// ── Asset ────────────────────────────────────────────────────────────

export interface Asset {
  id: string;
  brandId: string | null;
  productId: string | null;
  skuId: string | null;
  creatorPersonaId: string | null;
  kind: AssetKind;
  title: string;
  storageKey: string;
  mimeType: string;
  fileSizeBytes: number | null;
  width: number | null;
  height: number | null;
  durationMs: number | null;
  locale: string | null;
  market: string | null;
  sourceType: string | null;
  sourceProvider: string | null;
  rightsStatus: string | null;
  sceneRole: string | null;
  proofType: string | null;
  riskStatus: string | null;
  tags: string[];
  metadata: Record<string, unknown>;
  createdAt: string;
}

// ── Creative Project ─────────────────────────────────────────────────

export interface CreativeProject {
  id: string;
  brandId: string | null;
  campaignId: string | null;
  status: ProjectStatus;
  name: string;
  targetPlatform: ExportPlatform | null;
  aspectRatio: string | null;
  locale: string;
  market: string | null;
  selectedPlaybookId: string | null;
  selectedTemplateId: string | null;
  complianceProfileId: string | null;
  approvedAt: string | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreativeBrief {
  id: string;
  creativeProjectId: string;
  productCategoryId: string | null;
  objective: string;
  targetAudienceSummary: string | null;
  offerSummary: string | null;
  priceTier: string | null;
  positioning: string | null;
  toneOfVoice: string | null;
  trustAngle: string | null;
  proofAngle: string | null;
  ctaType: string | null;
  visualStyle: string | null;
  mustSay: string[];
  mustAvoid: string[];
  sourceBrief: Record<string, unknown>;
  strategySnapshot: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface ScenePlan {
  id: string;
  creativeProjectId: string;
  templateStepId: string | null;
  sceneOrder: number;
  sceneKey: string;
  objective: string;
  hookText: string | null;
  voiceoverText: string | null;
  visualPrompt: string | null;
  shotType: string | null;
  targetDurationSeconds: number;
  proofRequirements: string[];
  generationParams: Record<string, unknown>;
  imageAssetId: string | null;
  videoAssetId: string | null;
  status: string;
  createdAt: string;
  updatedAt: string;
  // Joined convenience fields
  imageUrl?: string | null;
  videoUrl?: string | null;
}

export interface RenderJob {
  id: string;
  creativeProjectId: string;
  scenePlanId: string | null;
  jobKind: RenderJobKind;
  status: JobStatus;
  inputPayload: Record<string, unknown>;
  outputPayload: Record<string, unknown>;
  provider: string | null;
  providerJobId: string | null;
  errorMessage: string | null;
  queuedAt: string;
  startedAt: string | null;
  finishedAt: string | null;
}

// ── Review & Publishing ──────────────────────────────────────────────

export interface ReviewJob {
  id: string;
  creativeProjectId: string;
  scenePlanId: string | null;
  reviewType: ReviewType;
  decision: ReviewDecision;
  reviewerActor: string | null;
  notes: string | null;
  requiredChanges: unknown[];
  reviewedAssetIds: string[];
  createdAt: string;
  decidedAt: string | null;
}

export interface PublishingPackage {
  id: string;
  creativeProjectId: string;
  packageName: string;
  masterAssetId: string | null;
  thumbnailAssetId: string | null;
  captionSummary: string | null;
  hashtagSet: string[];
  ctaText: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface Export {
  id: string;
  publishingPackageId: string;
  platform: ExportPlatform;
  assetId: string | null;
  format: string | null;
  width: number | null;
  height: number | null;
  durationMs: number | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}

// ── Optimization ─────────────────────────────────────────────────────

export interface Experiment {
  id: string;
  campaignId: string | null;
  creativeProjectId: string | null;
  experimentName: string;
  hypothesis: string | null;
  variableScope: string | null;
  status: string;
  createdAt: string;
}

export interface PerformanceRecord {
  id: string;
  creativeProjectId: string | null;
  exportId: string | null;
  experimentId: string | null;
  platform: ExportPlatform;
  metricDate: string;
  impressions: number;
  views: number;
  clicks: number;
  addToCart: number;
  conversions: number;
  spend: number | null;
  revenue: number | null;
  metrics: Record<string, unknown>;
  createdAt: string;
}

// ── Composite / API response types ───────────────────────────────────

export interface CreativeProjectDetail extends CreativeProject {
  brief: CreativeBrief | null;
  scenePlans: ScenePlan[];
  productAssets: Asset[];
  personaIds: string[];
  thumbnailUrl: string | null;
  finalVideoUrl: string | null;
}
