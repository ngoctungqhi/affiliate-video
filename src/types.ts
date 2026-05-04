// ── Project Status Machine ──────────────────────────────────────
export type ProjectStatus =
  | 'draft'
  | 'strategy_ready'
  | 'planned'
  | 'generating'
  | 'generated'
  | 'in_review'
  | 'needs_revision'
  | 'approved'
  | 'published'
  | 'archived';

// ── Step mapping (for editor navigation) ────────────────────────
export type EditorStep = 'brief' | 'script' | 'storyboard' | 'render' | 'review' | 'publish';

// Keep legacy alias for gradual migration
export type Step = EditorStep;

// ── Scene Plan ──────────────────────────────────────────────────
export interface ScenePlan {
  id: string;
  creativeProjectId: string;
  templateStepId?: string | null;
  sceneOrder: number;
  sceneKey: string;
  objective?: string | null;
  hookText?: string | null;
  voiceoverText?: string | null;
  visualPrompt?: string | null;
  shotType?: string | null;
  targetDurationSeconds: number;
  proofRequirements?: string[];
  generationParams?: Record<string, unknown>;
  imageAssetId?: string | null;
  videoAssetId?: string | null;
  imageUrl?: string | null;
  videoUrl?: string | null;
  status?: string;
  createdAt?: string;
  updatedAt?: string;
}

// Legacy Scene alias
export interface Scene {
  visual: string;
  voiceover: string;
  duration: number;
  timecode?: string;
  textOverlay?: string;
  spoken?: string;
  proofRequirements?: string[];
  generationParams?: Record<string, unknown>;
  imageUrl?: string;
  videoUrl?: string;
  scenePlanId?: string;
}

export interface SceneAssetSuggestions {
  scenePlanId: string;
  sceneKey: string;
  selectedProductAssetIds: string[];
  selectedInfluencerAssetIds: string[];
  suggestedProductAssets: Asset[];
  suggestedInfluencerAssets: Asset[];
}

// ── Creative Brief ──────────────────────────────────────────────
export interface CreativeBrief {
  id: string;
  creativeProjectId: string;
  productCategoryId?: string | null;
  objective: string;
  targetAudienceSummary?: string | null;
  offerSummary?: string | null;
  priceTier?: string | null;
  positioning?: string | null;
  toneOfVoice?: string | null;
  trustAngle?: string | null;
  proofAngle?: string | null;
  ctaType?: string | null;
  visualStyle: string;
  mustSay?: string[];
  mustAvoid?: string[];
  sourceBrief?: Record<string, unknown>;
  strategySnapshot?: Record<string, unknown>;
  createdAt?: string;
  updatedAt?: string;
}

// ── Creative Project ────────────────────────────────────────────
export interface CreativeProject {
  id: string;
  brandId?: string | null;
  campaignId?: string | null;
  status: ProjectStatus;
  name: string;
  targetPlatform?: string | null;
  aspectRatio: string;
  locale?: string;
  market?: string | null;
  selectedPlaybookId?: string | null;
  selectedTemplateId?: string | null;
  complianceProfileId?: string | null;
  approvedAt?: string | null;
  publishedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  // Joined data (from buildProjectResponse)
  brief?: CreativeBrief | null;
  scenePlans?: ScenePlan[];
  productAssets?: Asset[];
  influencerAssets?: Asset[];
  personaIds?: string[];
  thumbnailUrl?: string | null;
  finalVideoUrl?: string | null;
}

// Legacy Project alias (maps to CreativeProject for gradual migration)
export interface Project {
  id: string;
  name: string;
  createdAt: number;
  productDesc: string;
  productImages: string[];
  influencerImages: string[];
  aspectRatio: string;
  visualStyle: string;
  script: { scenes: Scene[]; videoDescription: string; influencerProfile: string } | null;
  finalVideoUrl: string | null;
  step: Step;
  thumbnailUrl: string | null;
}

// ── Asset (v2) ──────────────────────────────────────────────────
export type AssetKind =
  | 'product_image' | 'persona_image' | 'storyboard_frame'
  | 'scene_clip' | 'voice_track' | 'subtitle_file'
  | 'thumbnail' | 'final_video' | 'proof_asset'
  | 'brand_asset' | 'other';

export interface Asset {
  id: string;
  brandId?: string | null;
  productId?: string | null;
  creatorPersonaId?: string | null;
  kind: AssetKind;
  title: string;
  storageKey: string;
  mimeType?: string;
  fileSizeBytes?: number | null;
  width?: number | null;
  height?: number | null;
  durationMs?: number | null;
  locale?: string | null;
  market?: string | null;
  sourceType?: string | null;
  sourceProvider?: string | null;
  rightsStatus?: string | null;
  sceneRole?: string | null;
  proofType?: string | null;
  riskStatus?: string | null;
  tags: string[];
  metadata?: Record<string, unknown>;
  createdAt: string;
}

// ── Creator Persona (replaces AIInfluencer) ─────────────────────
export interface CreatorPersona {
  id: string;
  brandId?: string | null;
  code: string;
  displayName: string;
  trustRole?: string;
  personaType?: string;
  biography?: string | null;
  mood?: string | null;
  toneOfVoice?: string | null;
  ageBand?: string | null;
  genderPresentation?: string | null;
  locale?: string | null;
  active: boolean;
  imageAssetId?: string | null;
  imageUrl?: string | null;
  aspectRatio?: string | null;
  categoryIds?: string[];
  defaultVoiceProfileId?: string | null;
  voiceProfile?: {
    name: string;
    modulation?: string | null;
    accent?: string | null;
    emotionalRange?: string | null;
  } | null;
  metadata?: Record<string, unknown>;
  createdAt: string;
  updatedAt?: string;
}

// Legacy AIInfluencer alias
export interface AIInfluencer {
  id: string;
  name: string;
  description: string;
  imageUrl: string;
  createdAt: number;
  trustRole?: string;
  personaType?: string;
  locale?: string;
  categoryIds?: string[];
  voiceModulation?: string;
  accent?: string;
  emotionalRange?: string;
  aspectRatio?: string;
  mood?: string;
}

// ── Render Job ──────────────────────────────────────────────────
export type RenderJobKind = 'storyboard_frame' | 'scene_clip' | 'voiceover' | 'final_composite';
export type JobStatus = 'queued' | 'running' | 'done' | 'failed' | 'cancelled';

export interface RenderJob {
  id: string;
  creativeProjectId: string;
  scenePlanId?: string | null;
  jobKind: RenderJobKind;
  status: JobStatus;
  inputPayload?: Record<string, unknown>;
  outputPayload?: Record<string, unknown>;
  provider?: string | null;
  providerJobId?: string | null;
  errorMessage?: string | null;
  queuedAt: string;
  startedAt?: string | null;
  finishedAt?: string | null;
}

// ── Review Job ──────────────────────────────────────────────────
export interface ReviewJob {
  id: string;
  creativeProjectId: string;
  scenePlanId?: string | null;
  reviewType: string;
  decision: 'pending' | 'approved' | 'rejected' | 'needs_changes';
  reviewerActor?: string | null;
  notes?: string | null;
  requiredChanges?: string[];
  reviewedAssetIds?: string[];
  createdAt: string;
  decidedAt?: string | null;
}

// ── Catalog & Campaign types ────────────────────────────────────
export interface Brand {
  id: string;
  name: string;
  slug: string;
  defaultLocale?: string;
  defaultCurrency?: string;
  brandPositioning?: string | null;
  brandGuidelines?: Record<string, unknown>;
}

export interface Campaign {
  id: string;
  brandId: string;
  productId?: string | null;
  name: string;
  objective: string;
  targetPlatform?: string | null;
  market?: string | null;
  locale?: string;
  budget?: number | null;
  currency?: string | null;
  startAt?: string | null;
  endAt?: string | null;
  offerSummary?: string | null;
  ctaType?: string | null;
  metadata?: Record<string, unknown>;
}

export interface Product {
  id: string;
  brandId: string;
  categoryId: string;
  name: string;
  slug: string;
  description?: string | null;
  brandPositioning?: string | null;
  priceTier?: string | null;
  keyBenefits?: string[];
  keyFeatures?: string[];
  objections?: string[];
}

export interface ProductCategory {
  id: string;
  code: string;
  name: string;
  parentCategoryId?: string | null;
  reviewMode?: string;
  description?: string | null;
}

// ── Project list summary (lightweight) ──────────────────────────
export interface ProjectSummary {
  id: string;
  name: string;
  status: ProjectStatus;
  targetPlatform?: string | null;
  aspectRatio: string;
  createdAt: string;
  updatedAt: string;
  objective?: string | null;
  visualStyle?: string | null;
  thumbnailUrl?: string | null;
  finalVideoUrl?: string | null;
}
