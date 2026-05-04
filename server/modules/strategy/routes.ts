import { Router } from "express";
import type { DatabaseSync } from "node:sqlite";
import { GoogleGenAI, Type } from "@google/genai";
import { generateId } from "../../shared/db/index.js";
import { getVisualStyleDefinition } from "../../shared/visualStyles.js";

interface StrategyDeps {
  db: DatabaseSync;
  ai: GoogleGenAI;
}

type TemplateSeed = {
  code: string;
  name: string;
  format: string;
  duration: number;
  hookPattern: string;
  ctaFramework: string;
  tone: string;
  config: Record<string, unknown>;
  steps: Array<{
    key: string;
    objective: string;
    instruction: string;
    duration: number;
    proofTypes: string[];
  }>;
};

type PlaybookSeed = {
  name: string;
  objective: string;
  description: string;
  strategyConfig: Record<string, unknown>;
  templates: TemplateSeed[];
};

export function createStrategyRouter({ db, ai }: StrategyDeps): Router {
  const router = Router();
  const shortFormPlatforms = new Set([
    "tiktok",
    "instagram_reels",
    "youtube_shorts",
    "shopee_video",
    "facebook_reels",
  ]);

  function safeJsonParse<T>(value: string | null | undefined, fallback: T): T {
    if (!value) return fallback;
    try {
      return JSON.parse(value) as T;
    } catch {
      return fallback;
    }
  }

  function normalizeStringList(value: unknown): string[] {
    if (Array.isArray(value)) {
      return value
        .map((item) => String(item || "").trim())
        .filter(Boolean);
    }
    if (typeof value === "string") {
      return value
        .split(/[\n,]/)
        .map((item) => item.trim())
        .filter(Boolean);
    }
    return [];
  }

  function buildTimecode(startSeconds: number, durationSeconds: number): string {
    return `${startSeconds}-${startSeconds + durationSeconds}s`;
  }

  function dataUrlToInlinePart(dataUrl: string | null | undefined) {
    if (!dataUrl || typeof dataUrl !== "string") return null;
    const match = dataUrl.match(/^data:(image\/[^;]+);base64,(.+)$/);
    if (!match) return null;
    return {
      inlineData: {
        mimeType: match[1],
        data: match[2],
      },
    };
  }

  function getProjectReferenceAssets(projectId: string) {
    const productAssets = db.prepare(`
      SELECT a.* FROM assets a
      JOIN project_assets pa ON pa.asset_id = a.id
      WHERE pa.creative_project_id = ? AND pa.usage_role = 'product_reference'
      ORDER BY a.created_at ASC
    `).all(projectId) as any[];

    const influencerAssets = db.prepare(`
      SELECT DISTINCT a.* FROM assets a
      LEFT JOIN project_assets pa
        ON pa.asset_id = a.id
       AND pa.creative_project_id = ?
       AND pa.usage_role = 'influencer_reference'
      LEFT JOIN creator_personas cp ON cp.image_asset_id = a.id
      LEFT JOIN project_personas pp
        ON pp.creator_persona_id = cp.id
       AND pp.creative_project_id = ?
      WHERE (pa.asset_id IS NOT NULL OR pp.creator_persona_id IS NOT NULL)
        AND a.storage_key LIKE 'data:image/%'
      ORDER BY a.created_at ASC
    `).all(projectId, projectId) as any[];

    return {
      productAssets,
      influencerAssets,
    };
  }

  router.post("/creative-projects/:id/resolve-strategy", (req, res) => {
    try {
      const projectId = req.params.id;
      const project = db.prepare("SELECT * FROM creative_projects WHERE id = ?").get(projectId) as any;
      if (!project) return res.status(404).json({ error: "Project not found" });

      const brief = db.prepare("SELECT * FROM creative_briefs WHERE creative_project_id = ?").get(projectId) as any;
      if (!brief) return res.status(400).json({ error: "Project has no brief" });

      const categoryId = brief.product_category_id;
      const objective = (brief.objective || "").toLowerCase();
      const audience = (brief.target_audience_summary || "").toLowerCase();
      const platform = (project.target_platform || "").toLowerCase();

      let playbookCandidates: any[] = [];
      if (categoryId) {
        playbookCandidates = db.prepare(`
          SELECT DISTINCT vp.* FROM vertical_playbooks vp
          LEFT JOIN format_templates ft ON ft.playbook_id = vp.id
          LEFT JOIN template_category_bindings tcb ON tcb.template_id = ft.id
          WHERE vp.category_id = ? OR tcb.category_id = ?
          ORDER BY vp.name
        `).all(categoryId, categoryId) as any[];
      }
      if (playbookCandidates.length === 0) {
        playbookCandidates = db.prepare("SELECT * FROM vertical_playbooks ORDER BY name").all() as any[];
      }

      const playbook =
        playbookCandidates
          .map((candidate) => {
            let score = 0;
            const haystack =
              `${candidate.code || ""} ${candidate.name || ""} ${candidate.objective || ""} ${candidate.description || ""}`.toLowerCase();
            const config = safeJsonParse<Record<string, any>>(candidate.strategy_config, {});
            if (categoryId && candidate.category_id === categoryId) score += 8;
            if (objective && haystack.includes(objective)) score += 4;
            if (audience && haystack.includes(audience)) score += 2;
            if (Array.isArray(config.preferredPlatforms) && config.preferredPlatforms.includes(platform)) score += 2;
            return { candidate, score };
          })
          .sort((a, b) => b.score - a.score || a.candidate.name.localeCompare(b.candidate.name))[0]?.candidate || null;

      let template: any = null;
      if (playbook) {
        const templates = db.prepare(
          "SELECT * FROM format_templates WHERE playbook_id = ? AND is_active = 1 ORDER BY name"
        ).all(playbook.id) as any[];

        template =
          templates
            .map((candidate) => {
              let score = 0;
              const config = safeJsonParse<Record<string, any>>(candidate.template_config, {});
              const haystack =
                `${candidate.code || ""} ${candidate.name || ""} ${candidate.content_format || ""} ${candidate.hook_pattern || ""} ${candidate.cta_framework || ""}`.toLowerCase();
              if (shortFormPlatforms.has(platform) && candidate.content_format === "short_form") score += 5;
              if (config.platform === platform) score += 3;
              if (Array.isArray(config.platforms) && config.platforms.includes(platform)) score += 3;
              if (objective && haystack.includes(objective)) score += 2;
              if (brief.cta_type && haystack.includes(String(brief.cta_type).toLowerCase())) score += 1;
              return { candidate, score };
            })
            .sort((a, b) => b.score - a.score || a.candidate.name.localeCompare(b.candidate.name))[0]?.candidate || null;
      }

      let persona: any = null;
      if (categoryId) {
        const personaCandidates = db.prepare(`
          SELECT cp.* FROM creator_personas cp
          JOIN persona_category_fit pcf ON pcf.persona_id = cp.id
          WHERE pcf.category_id = ? AND cp.active = 1
          ORDER BY pcf.fit_score DESC, cp.updated_at DESC
        `).all(categoryId) as any[];

        persona =
          personaCandidates
            .map((candidate: any) => {
              let score = 0;
              if (candidate.locale && candidate.locale === project.locale) score += 2;
              if (candidate.biography && objective && candidate.biography.toLowerCase().includes(objective)) score += 1;
              return { candidate, score };
            })
            .sort((a, b) => b.score - a.score)[0]?.candidate || null;
      }
      if (!persona) {
        persona = db.prepare(
          "SELECT * FROM creator_personas WHERE active = 1 ORDER BY created_at DESC LIMIT 1"
        ).get() as any;
      }

      let complianceProfile: any = null;
      if (project.compliance_profile_id) {
        complianceProfile = db.prepare("SELECT * FROM compliance_profiles WHERE id = ?").get(project.compliance_profile_id) as any;
      }
      if (!complianceProfile && categoryId) {
        const cat = db.prepare("SELECT * FROM product_categories WHERE id = ?").get(categoryId) as any;
        if (cat) {
          complianceProfile = db.prepare(
            "SELECT * FROM compliance_profiles WHERE review_mode = ? LIMIT 1"
          ).get(cat.review_mode || "standard") as any;
        }
      }
      if (!complianceProfile) {
        complianceProfile = db.prepare(
          "SELECT * FROM compliance_profiles ORDER BY name LIMIT 1"
        ).get() as any;
      }

      db.prepare(`
        UPDATE creative_projects SET
          selected_playbook_id = ?,
          selected_template_id = ?,
          compliance_profile_id = ?,
          status = 'strategy_ready',
          updated_at = datetime('now')
        WHERE id = ?
      `).run(playbook?.id || null, template?.id || null, complianceProfile?.id || null, projectId);

      if (persona) {
        try {
          db.prepare(
            "INSERT OR IGNORE INTO project_personas (creative_project_id, creator_persona_id, role) VALUES (?, ?, 'primary')"
          ).run(projectId, persona.id);
        } catch {
          // Ignore duplicate link errors.
        }
      }

      const snapshot = {
        playbookId: playbook?.id,
        playbookName: playbook?.name,
        templateId: template?.id,
        templateName: template?.name,
        personaId: persona?.id,
        personaName: persona?.display_name,
        complianceProfileId: complianceProfile?.id,
        complianceMode: complianceProfile?.review_mode,
        resolvedAt: new Date().toISOString(),
      };
      db.prepare(
        "UPDATE creative_briefs SET strategy_snapshot = ?, updated_at = datetime('now') WHERE creative_project_id = ?"
      ).run(JSON.stringify(snapshot), projectId);

      res.json({
        status: "strategy_ready",
        playbook: playbook ? { id: playbook.id, name: playbook.name } : null,
        template: template ? { id: template.id, name: template.name } : null,
        persona: persona ? { id: persona.id, name: persona.display_name } : null,
        complianceProfile: complianceProfile ? { id: complianceProfile.id, mode: complianceProfile.review_mode } : null,
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.post("/creative-projects/:id/generate-scene-plans", async (req, res) => {
    try {
      const projectId = req.params.id;
      const project = db.prepare("SELECT * FROM creative_projects WHERE id = ?").get(projectId) as any;
      if (!project) return res.status(404).json({ error: "Project not found" });

      const brief = db.prepare("SELECT * FROM creative_briefs WHERE creative_project_id = ?").get(projectId) as any;
      if (!brief) return res.status(400).json({ error: "Project has no brief" });

      const templateId = project.selected_template_id;
      let templateSteps: any[] = [];
      let templateName = "general";
      let template: any = null;

      if (templateId) {
        templateSteps = db.prepare(
          "SELECT * FROM template_steps WHERE template_id = ? ORDER BY step_order"
        ).all(templateId) as any[];
        template = db.prepare("SELECT * FROM format_templates WHERE id = ?").get(templateId) as any;
        templateName = template?.name || "general";
      }

      const playbook = project.selected_playbook_id
        ? db.prepare("SELECT * FROM vertical_playbooks WHERE id = ?").get(project.selected_playbook_id) as any
        : null;
      const complianceProfile = project.compliance_profile_id
        ? db.prepare("SELECT * FROM compliance_profiles WHERE id = ?").get(project.compliance_profile_id) as any
        : null;

      const templateConfig = safeJsonParse<Record<string, any>>(template?.template_config, {});
      const playbookConfig = safeJsonParse<Record<string, any>>(playbook?.strategy_config, {});
      const visualStyleDefinition = getVisualStyleDefinition(brief.visual_style || "Cinematic");
      const mustSay = safeJsonParse<string[]>(brief.must_say, []);
      const mustAvoid = safeJsonParse<string[]>(brief.must_avoid, []);
      const requiredDisclaimers = safeJsonParse<string[]>(complianceProfile?.required_disclaimers, []);
      const blockedTerms = safeJsonParse<string[]>(complianceProfile?.blocked_terms, []);
      const { productAssets, influencerAssets } = getProjectReferenceAssets(projectId);

      const personaLink = db.prepare(
        "SELECT cp.* FROM creator_personas cp JOIN project_personas pp ON pp.creator_persona_id = cp.id WHERE pp.creative_project_id = ? LIMIT 1"
      ).get(projectId) as any;

      const stepsContext =
        templateSteps.length > 0
          ? templateSteps
              .map((step, index) => {
                const proofTypes = safeJsonParse<string[]>(step.required_proof_types, []);
                return `Step ${index + 1} (${step.step_key}): Objective: ${step.objective}. Instruction: ${step.prompt_instruction || "Create engaging content"}. Duration target: ${step.target_duration_seconds || 5}s. Required proof: ${proofTypes.join(", ") || "none specified"}.`;
              })
              .join("\n")
          : "Create a 4-5 scene plan with hook, problem, solution, proof, and CTA scenes.";

      const prompt = `You are a senior short-form affiliate content strategist creating production-ready raw materials for TikTok, Instagram Reels, YouTube Shorts, and Shopee Video.

Create one content package that is useful for creative review, compliance review, editing, and rendering.

Project context:
- Platform: ${project.target_platform || templateConfig.defaultPlatform || "tiktok"}
- Aspect ratio: ${project.aspect_ratio || "9:16"}
- Objective: ${brief.objective || "Product showcase"}
- Target audience: ${brief.target_audience_summary || "Short-form social shoppers"}
- Offer: ${brief.offer_summary || "Special offer"}
- CTA type: ${brief.cta_type || "shop_now"}
- Trust angle: ${brief.trust_angle || "personal recommendation"}
- Proof angle: ${brief.proof_angle || "demonstration"}
- Tone of voice: ${brief.tone_of_voice || template?.tone_of_voice || "friendly and energetic"}
- Visual style: ${visualStyleDefinition.name}
- Visual style definition: ${visualStyleDefinition.description}
- Visual style execution guidance: ${visualStyleDefinition.scriptGuidance}
- Playbook: ${playbook?.name || "general"}
- Template: ${templateName}
${personaLink ? `- Persona: ${personaLink.display_name} - ${personaLink.biography || "content creator"}` : ""}
- Product reference images attached: ${productAssets.length}
- Persona reference images attached: ${influencerAssets.length}

Template guidance:
- Hook pattern: ${template?.hook_pattern || "auto"}
- CTA framework: ${template?.cta_framework || "direct"}
- Recommended duration: ${template?.recommended_duration_seconds || 30} seconds
- Template config: ${JSON.stringify(templateConfig)}
- Playbook strategy config: ${JSON.stringify(playbookConfig)}

Compliance guidance:
- Review mode: ${complianceProfile?.review_mode || "standard"}
- Required disclaimers: ${requiredDisclaimers.join("; ") || "Add a clear affiliate disclosure overlay during the CTA section."}
- Blocked terms: ${blockedTerms.join(", ") || "none"}
- Must say: ${mustSay.join("; ") || "none"}
- Must avoid: ${mustAvoid.join("; ") || "none"}

Scene structure:
${stepsContext}

Your output must follow these rules:
- Write for silent viewers: every scene needs meaningful textOverlay.
- Keep voiceover punchy and conversational.
- Pick the best hookStyle instead of defaulting blindly.
- Include caption, hashtags, disclosure plan, and production notes.
- Only reference proof that is supportable by the required proof types.
- Mention disclosure as an on-screen overlay, not only in caption.
- Keep each scene visual prompt specific enough for image generation.
- Infer and return a concise productVisualProfile that captures the true silhouette, materials, colors, and signature details seen in the reference product images.
- Infer and return a concise personaVisualProfile that captures the true face, hair, makeup, styling, and on-camera vibe seen in the reference persona images.
- Every scene must stay faithful to the attached product and persona references. Do not reinvent the product design.

Return JSON with:
- platform
- durationSeconds
- hookStyle
- contentAngle
- targetAudience
- productVisualProfile
- personaVisualProfile
- caption
- hashtags
- disclosure
- productionNotes { filming, editing, music, posting }
- qualityChecks (array of concrete QA checks)
- scenes (array)

For each scene provide:
- sceneKey
- objective
- hookText
- voiceoverText
- visualPrompt
- shotType
- targetDurationSeconds
- timecode
- textOverlay
- proofRequirements
- complianceNotes
- transitionNote
- editNotes`;

      const referenceParts = [
        ...productAssets
          .slice(0, 3)
          .map((asset) => dataUrlToInlinePart(asset.storage_key))
          .filter(Boolean),
        ...influencerAssets
          .slice(0, 2)
          .map((asset) => dataUrlToInlinePart(asset.storage_key))
          .filter(Boolean),
      ];

      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: [{ role: "user", parts: [{ text: prompt }, ...referenceParts] }],
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              platform: { type: Type.STRING },
              durationSeconds: { type: Type.NUMBER },
              hookStyle: { type: Type.STRING },
              contentAngle: { type: Type.STRING },
              targetAudience: { type: Type.STRING },
              productVisualProfile: { type: Type.STRING },
              personaVisualProfile: { type: Type.STRING },
              caption: { type: Type.STRING },
              hashtags: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              disclosure: { type: Type.STRING },
              productionNotes: {
                type: Type.OBJECT,
                properties: {
                  filming: { type: Type.STRING },
                  editing: { type: Type.STRING },
                  music: { type: Type.STRING },
                  posting: { type: Type.STRING },
                },
                required: ["filming", "editing", "music", "posting"],
              },
              qualityChecks: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              scenes: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    sceneKey: { type: Type.STRING },
                    objective: { type: Type.STRING },
                    hookText: { type: Type.STRING },
                    voiceoverText: { type: Type.STRING },
                    visualPrompt: { type: Type.STRING },
                    shotType: { type: Type.STRING },
                    targetDurationSeconds: { type: Type.NUMBER },
                    timecode: { type: Type.STRING },
                    textOverlay: { type: Type.STRING },
                    proofRequirements: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                    complianceNotes: { type: Type.STRING },
                    transitionNote: { type: Type.STRING },
                    editNotes: { type: Type.STRING },
                  },
                  required: [
                    "sceneKey",
                    "voiceoverText",
                    "visualPrompt",
                    "targetDurationSeconds",
                    "textOverlay",
                  ],
                },
              },
            },
            required: [
              "platform",
              "hookStyle",
              "contentAngle",
              "productVisualProfile",
              "personaVisualProfile",
              "caption",
              "hashtags",
              "disclosure",
              "productionNotes",
              "scenes",
            ],
          },
        },
      });

      const parsed = JSON.parse(response.text || "{}");
      const scenes = Array.isArray(parsed.scenes) ? parsed.scenes : [];
      const normalizedQualityChecks = normalizeStringList(parsed.qualityChecks);
      const contentPackage = {
        platform: parsed.platform || project.target_platform || templateConfig.defaultPlatform || "tiktok",
        durationSeconds:
          Number(parsed.durationSeconds) ||
          scenes.reduce((total: number, scene: any) => total + Number(scene.targetDurationSeconds || 0), 0),
        hookStyle:
          parsed.hookStyle ||
          templateConfig.recommendedHookStyles?.[0] ||
          template?.hook_pattern ||
          "relatable",
        contentAngle: parsed.contentAngle || brief.proof_angle || brief.objective || "product demo",
        targetAudience: parsed.targetAudience || brief.target_audience_summary || "short-form social shoppers",
        visualStyle: brief.visual_style || "Cinematic",
        productVisualProfile:
          parsed.productVisualProfile ||
          "Use the attached product references as the source of truth for silhouette, materials, color, and detailing.",
        personaVisualProfile:
          parsed.personaVisualProfile ||
          (personaLink
            ? `${personaLink.display_name}${personaLink.biography ? ` - ${personaLink.biography}` : ""}`
            : "Use the attached persona references as the source of truth for identity and styling."),
        productReferenceAssetIds: productAssets.map((asset) => asset.id),
        influencerReferenceAssetIds: influencerAssets.map((asset) => asset.id),
        caption: parsed.caption || "",
        hashtags: normalizeStringList(parsed.hashtags),
        disclosure:
          parsed.disclosure ||
          requiredDisclaimers[0] ||
          "Show #ad or affiliate disclosure overlay during the CTA for at least 3 seconds.",
        productionNotes: {
          filming: parsed.productionNotes?.filming || "Capture product close-ups and quick proof shots.",
          editing: parsed.productionNotes?.editing || "Use fast cuts and readable text overlays every 3-5 seconds.",
          music: parsed.productionNotes?.music || "Choose platform-native upbeat music that does not overpower voiceover.",
          posting: parsed.productionNotes?.posting || "Tailor caption and hashtags to platform search intent.",
        },
        qualityChecks:
          normalizedQualityChecks.length > 0
            ? normalizedQualityChecks
            : [
                "Hook lands in the first 3 seconds",
                "Text overlays tell the story without audio",
                "Disclosure is visible during CTA",
                "Claims stay within proof available",
              ],
      };

      if (scenes.length === 0) {
        return res.status(502).json({ error: "Scene plan generation returned no scenes" });
      }

      db.prepare("DELETE FROM scene_plans WHERE creative_project_id = ?").run(projectId);

      const insertStmt = db.prepare(
        `INSERT INTO scene_plans (id, creative_project_id, template_step_id, scene_order, scene_key, objective, hook_text, voiceover_text, visual_prompt, shot_type, target_duration_seconds, proof_requirements, generation_params)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );

      const created: any[] = [];
      let cursor = 0;
      for (let i = 0; i < scenes.length; i++) {
        const scene = scenes[i];
        const step = templateSteps[i];
        const id = generateId();
        const targetDurationSeconds = Number(scene.targetDurationSeconds) || step?.target_duration_seconds || 5;
        const proofRequirements =
          normalizeStringList(scene.proofRequirements).length > 0
            ? normalizeStringList(scene.proofRequirements)
            : safeJsonParse<string[]>(step?.required_proof_types, []);
        const timecode = scene.timecode || buildTimecode(cursor, targetDurationSeconds);
        const generationParams = {
          platform: contentPackage.platform,
          durationSeconds: contentPackage.durationSeconds,
          hookStyle: contentPackage.hookStyle,
          contentAngle: contentPackage.contentAngle,
          targetAudience: contentPackage.targetAudience,
          visualStyle: contentPackage.visualStyle,
          productVisualProfile: contentPackage.productVisualProfile,
          personaVisualProfile: contentPackage.personaVisualProfile,
          selectedProductAssetIds: productAssets.map((asset) => asset.id),
          selectedInfluencerAssetIds: influencerAssets.map((asset) => asset.id),
          caption: contentPackage.caption,
          hashtags: contentPackage.hashtags,
          disclosure: contentPackage.disclosure,
          productionNotes: contentPackage.productionNotes,
          qualityChecks: contentPackage.qualityChecks,
          timecode,
          textOverlay: scene.textOverlay || scene.hookText || scene.objective || "",
          complianceNotes:
            scene.complianceNotes ||
            `Avoid blocked terms: ${blockedTerms.join(", ") || "none"}. Disclosure: ${contentPackage.disclosure}`,
          transitionNote: scene.transitionNote || "",
          editNotes: scene.editNotes || "",
          templateStepKey: step?.step_key || null,
          templateStepObjective: step?.objective || null,
          templateName,
          playbookName: playbook?.name || null,
        };

        insertStmt.run(
          id,
          projectId,
          step?.id || null,
          i,
          scene.sceneKey || `scene_${i}`,
          scene.objective || "",
          scene.hookText || null,
          scene.voiceoverText || "",
          scene.visualPrompt || "",
          scene.shotType || null,
          targetDurationSeconds,
          JSON.stringify(proofRequirements),
          JSON.stringify(generationParams)
        );

        created.push({
          id,
          sceneOrder: i,
          sceneKey: scene.sceneKey || `scene_${i}`,
          voiceoverText: scene.voiceoverText || "",
          visualPrompt: scene.visualPrompt || "",
          targetDurationSeconds,
          proofRequirements,
          generationParams,
        });
        cursor += targetDurationSeconds;
      }

      const previousSnapshot = safeJsonParse<Record<string, any>>(brief.strategy_snapshot, {});
      db.prepare(
        "UPDATE creative_briefs SET strategy_snapshot = ?, updated_at = datetime('now') WHERE creative_project_id = ?"
      ).run(
        JSON.stringify({
          ...previousSnapshot,
          contentPackage,
        }),
        projectId
      );

      db.prepare(
        "UPDATE creative_projects SET status = 'planned', updated_at = datetime('now') WHERE id = ?"
      ).run(projectId);

      res.status(201).json({ status: "planned", contentPackage, scenePlans: created });
    } catch (error: any) {
      console.error("Scene plan generation error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  router.post("/seed-data", (_req, res) => {
    try {
      const categories = [
        { code: "beauty", name: "Beauty & Skincare", reviewMode: "strict" },
        { code: "tech", name: "Tech & Gadgets", reviewMode: "standard" },
        { code: "fashion", name: "Fashion", reviewMode: "light" },
        { code: "home", name: "Home & Living", reviewMode: "standard" },
        { code: "supplements", name: "Wellness & Supplements", reviewMode: "strict" },
      ];

      for (const category of categories) {
        const existing = db.prepare("SELECT id FROM product_categories WHERE code = ?").get(category.code) as any;
        if (!existing) {
          db.prepare("INSERT INTO product_categories (id, code, name, review_mode) VALUES (?, ?, ?, ?)")
            .run(generateId(), category.code, category.name, category.reviewMode);
        } else {
          db.prepare("UPDATE product_categories SET name = ?, review_mode = ? WHERE code = ?")
            .run(category.name, category.reviewMode, category.code);
        }
      }

      const profiles = [
        {
          code: "light",
          name: "Light Review",
          mode: "light",
          blockedTerms: [],
          allowedClaimTypes: ["experience", "style", "demonstration"],
          requiredDisclaimers: ["Show affiliate disclosure overlay during CTA."],
        },
        {
          code: "standard",
          name: "Standard Review",
          mode: "standard",
          blockedTerms: ["guaranteed", "instant cure", "no risk"],
          allowedClaimTypes: ["experience", "demonstration", "social_proof"],
          requiredDisclaimers: [
            "Show #ad or affiliate disclosure overlay during CTA for at least 3 seconds.",
            "Do not make unsupported performance claims.",
          ],
        },
        {
          code: "strict",
          name: "Strict Review",
          mode: "strict",
          blockedTerms: ["guaranteed", "instant cure", "doctor approved", "permanent results"],
          allowedClaimTypes: ["demonstration", "ingredient_fact", "customer_quote"],
          requiredDisclaimers: [
            "Show #ad or affiliate disclosure overlay during CTA for at least 3 seconds.",
            "Avoid medical or guaranteed-result claims without approved proof.",
          ],
        },
      ];

      for (const profile of profiles) {
        const existing = db.prepare("SELECT id FROM compliance_profiles WHERE code = ?").get(profile.code) as any;
        if (!existing) {
          db.prepare(
            "INSERT INTO compliance_profiles (id, code, name, review_mode, allowed_claim_types, blocked_terms, required_disclaimers) VALUES (?, ?, ?, ?, ?, ?, ?)"
          ).run(
            generateId(),
            profile.code,
            profile.name,
            profile.mode,
            JSON.stringify(profile.allowedClaimTypes),
            JSON.stringify(profile.blockedTerms),
            JSON.stringify(profile.requiredDisclaimers)
          );
        } else {
          db.prepare(
            "UPDATE compliance_profiles SET name = ?, review_mode = ?, allowed_claim_types = ?, blocked_terms = ?, required_disclaimers = ? WHERE code = ?"
          ).run(
            profile.name,
            profile.mode,
            JSON.stringify(profile.allowedClaimTypes),
            JSON.stringify(profile.blockedTerms),
            JSON.stringify(profile.requiredDisclaimers),
            profile.code
          );
        }
      }

      const catRows = db.prepare("SELECT * FROM product_categories").all() as any[];

      const playbookDefs: Record<string, PlaybookSeed> = {
        beauty: {
          name: "Beauty UGC Testimonial",
          objective: "Create short-form beauty review videos with visible proof and safe claims.",
          description: "Beauty videos should lead with a relatable pain point, show a real routine, and anchor every claim in visible proof.",
          strategyConfig: {
            researchFocus: ["hero_benefit", "skin_concern", "routine_fit", "proof_moment"],
            mandatoryOutputs: ["contentAngle", "hookStyle", "caption", "hashtags", "disclosure", "productionNotes"],
            preferredPlatforms: ["tiktok", "instagram_reels", "shopee_video"],
          },
          templates: [
            {
              code: "beauty_before_after",
              name: "Before/After Review",
              format: "short_form",
              duration: 30,
              hookPattern: "problem_statement",
              ctaFramework: "scarcity_urgency",
              tone: "friendly",
              config: {
                platforms: ["tiktok", "instagram_reels", "shopee_video"],
                recommendedHookStyles: ["relatable", "bold_claim"],
                mustIncludeFields: ["textOverlay", "timecode", "proofRequirements", "complianceNotes"],
                disclosureStyle: "overlay_cta",
              },
              steps: [
                { key: "hook", objective: "Open on the skin frustration.", instruction: "Show the relatable pain fast with a close-up and short overlay.", duration: 3, proofTypes: ["problem_visual"] },
                { key: "problem", objective: "Explain why it is frustrating.", instruction: "Describe the concern in plain language without medical promises.", duration: 5, proofTypes: ["experience"] },
                { key: "solution", objective: "Introduce the product fit.", instruction: "Show packaging and the hero texture or application moment.", duration: 7, proofTypes: ["product_demo", "ingredient_fact"] },
                { key: "proof", objective: "Show a believable proof moment.", instruction: "Use before/after framing or sensory proof without overclaiming.", duration: 10, proofTypes: ["before_after", "customer_quote"] },
                { key: "cta", objective: "Drive action with disclosure.", instruction: "Use urgency CTA with visible affiliate disclosure overlay.", duration: 5, proofTypes: ["offer_detail", "disclosure"] },
              ],
            },
            {
              code: "beauty_routine",
              name: "Skincare Routine",
              format: "short_form",
              duration: 45,
              hookPattern: "curiosity_gap",
              ctaFramework: "social_proof",
              tone: "friendly",
              config: {
                platforms: ["tiktok", "instagram_reels", "youtube_shorts"],
                recommendedHookStyles: ["question", "demo_first"],
                mustIncludeFields: ["textOverlay", "caption", "hashtags", "disclosure"],
                disclosureStyle: "overlay_cta",
              },
              steps: [
                { key: "hook", objective: "Create curiosity around the routine.", instruction: "Lead with a surprising but supportable skin insight.", duration: 3, proofTypes: ["experience"] },
                { key: "routine_intro", objective: "Frame the routine context.", instruction: "Show where the product fits in morning or evening use.", duration: 5, proofTypes: ["product_demo"] },
                { key: "product_demo", objective: "Demonstrate application clearly.", instruction: "Use close-ups and tactile details so the product feels real.", duration: 15, proofTypes: ["product_demo", "ingredient_fact"] },
                { key: "results", objective: "Show immediate visible result.", instruction: "Keep claims realistic and rooted in what is visible on camera.", duration: 10, proofTypes: ["after_visual"] },
                { key: "social_proof", objective: "Add believable social proof.", instruction: "Mention ratings, testimonials, or creator experience without exaggeration.", duration: 7, proofTypes: ["customer_quote", "rating_snapshot"] },
                { key: "cta", objective: "Close with next step and disclosure.", instruction: "Link in bio CTA plus visible affiliate disclosure overlay.", duration: 5, proofTypes: ["offer_detail", "disclosure"] },
              ],
            },
          ],
        },
        tech: {
          name: "Tech Unbox & Compare",
          objective: "Create short-form tech videos that hook with a clear utility or surprising feature.",
          description: "Tech content should move fast, show the product in action, and translate features into user benefit.",
          strategyConfig: {
            researchFocus: ["wow_feature", "time_saved", "competitive_advantage"],
            mandatoryOutputs: ["contentAngle", "hookStyle", "caption", "hashtags", "productionNotes"],
            preferredPlatforms: ["tiktok", "youtube_shorts", "instagram_reels"],
          },
          templates: [
            {
              code: "tech_unbox",
              name: "Unboxing Review",
              format: "short_form",
              duration: 30,
              hookPattern: "reveal_tease",
              ctaFramework: "feature_benefit",
              tone: "confident",
              config: {
                platforms: ["tiktok", "youtube_shorts", "instagram_reels"],
                recommendedHookStyles: ["demo_first", "shock"],
                mustIncludeFields: ["textOverlay", "timecode", "proofRequirements"],
                disclosureStyle: "overlay_cta",
              },
              steps: [
                { key: "hook", objective: "Tease the key payoff immediately.", instruction: "Open with the coolest utility, not just the box.", duration: 3, proofTypes: ["feature_demo"] },
                { key: "unbox", objective: "Make the reveal tactile and premium.", instruction: "Use satisfying close-ups and packaging moments.", duration: 7, proofTypes: ["product_demo"] },
                { key: "features", objective: "Translate features into benefits.", instruction: "Highlight the top features with fast visual demos.", duration: 10, proofTypes: ["feature_demo", "spec_fact"] },
                { key: "comparison", objective: "Clarify why this is different.", instruction: "Use fair side-by-side framing and avoid unsupported competitor claims.", duration: 5, proofTypes: ["comparison_visual", "spec_fact"] },
                { key: "cta", objective: "Summarize who this is for.", instruction: "Close with feature-benefit CTA and disclosure overlay.", duration: 5, proofTypes: ["offer_detail", "disclosure"] },
              ],
            },
            {
              code: "tech_tips",
              name: "Quick Tips & Tricks",
              format: "short_form",
              duration: 30,
              hookPattern: "did_you_know",
              ctaFramework: "educational",
              tone: "helpful",
              config: {
                platforms: ["tiktok", "youtube_shorts"],
                recommendedHookStyles: ["question", "demo_first"],
                mustIncludeFields: ["textOverlay", "caption", "hashtags"],
                disclosureStyle: "overlay_cta",
              },
              steps: [
                { key: "hook", objective: "Frame the first tip as a scroll stopper.", instruction: "Use a surprising but easy-to-follow opening.", duration: 3, proofTypes: ["feature_demo"] },
                { key: "tip_1", objective: "Deliver a practical first win.", instruction: "Show a hidden feature or setup trick clearly on screen.", duration: 7, proofTypes: ["feature_demo"] },
                { key: "tip_2", objective: "Stack a second valuable use case.", instruction: "Keep overlays instructional and concise.", duration: 7, proofTypes: ["feature_demo"] },
                { key: "tip_3", objective: "End with the highest wow moment.", instruction: "Reveal the most surprising trick last.", duration: 8, proofTypes: ["feature_demo", "spec_fact"] },
                { key: "cta", objective: "Prompt save, follow, and click.", instruction: "Use educational CTA with affiliate disclosure overlay.", duration: 5, proofTypes: ["disclosure"] },
              ],
            },
          ],
        },
        fashion: {
          name: "Fashion Try-On & Style",
          objective: "Create style-led short-form videos that show fit, texture, and styling versatility.",
          description: "Fashion content should be aspirational but concrete, showing movement, fit, and outfit payoff quickly.",
          strategyConfig: {
            researchFocus: ["fit_benefit", "occasion", "styling_variation"],
            mandatoryOutputs: ["contentAngle", "hookStyle", "caption", "hashtags", "productionNotes"],
            preferredPlatforms: ["tiktok", "instagram_reels", "facebook_reels"],
          },
          templates: [
            {
              code: "fashion_tryon",
              name: "Try-On Haul",
              format: "short_form",
              duration: 30,
              hookPattern: "outfit_tease",
              ctaFramework: "style_inspiration",
              tone: "playful",
              config: {
                platforms: ["tiktok", "instagram_reels", "facebook_reels"],
                recommendedHookStyles: ["relatable", "transformation"],
                mustIncludeFields: ["textOverlay", "timecode", "caption"],
                disclosureStyle: "overlay_cta",
              },
              steps: [
                { key: "hook", objective: "Tease the payoff of the haul.", instruction: "Use a fast outfit montage or transformation opener.", duration: 3, proofTypes: ["look_reveal"] },
                { key: "outfit_1", objective: "Show the first winning look.", instruction: "Use a full body shot that reveals fit and movement.", duration: 7, proofTypes: ["fit_visual"] },
                { key: "outfit_2", objective: "Demonstrate versatility.", instruction: "Show how to style the second outfit for a different occasion.", duration: 7, proofTypes: ["fit_visual", "styling_demo"] },
                { key: "details", objective: "Highlight tactile proof.", instruction: "Close up fabric, stitching, accessories, and finishing.", duration: 8, proofTypes: ["material_detail"] },
                { key: "cta", objective: "Close with shop intent and disclosure.", instruction: "Use shop-the-look CTA and visible affiliate disclosure overlay.", duration: 5, proofTypes: ["offer_detail", "disclosure"] },
              ],
            },
            {
              code: "fashion_styling",
              name: "Style Guide",
              format: "short_form",
              duration: 45,
              hookPattern: "transformation",
              ctaFramework: "aspiration",
              tone: "aspirational",
              config: {
                platforms: ["tiktok", "instagram_reels"],
                recommendedHookStyles: ["transformation", "question"],
                mustIncludeFields: ["textOverlay", "hashtags", "productionNotes"],
                disclosureStyle: "overlay_cta",
              },
              steps: [
                { key: "hook", objective: "Open with transformation energy.", instruction: "Start on the plain look and cut to the styled result immediately.", duration: 3, proofTypes: ["look_reveal"] },
                { key: "context", objective: "Anchor the use case.", instruction: "Show what occasion or mood the outfit solves for.", duration: 5, proofTypes: ["styling_demo"] },
                { key: "styling", objective: "Walk through the styling logic.", instruction: "Explain each styling move with visual proof on body.", duration: 12, proofTypes: ["fit_visual", "styling_demo"] },
                { key: "final_look", objective: "Land the aspirational reveal.", instruction: "Use a confident walk or turn with clean framing.", duration: 10, proofTypes: ["look_reveal"] },
                { key: "alternatives", objective: "Show versatility.", instruction: "Offer quick alternative styling options or accessory swaps.", duration: 10, proofTypes: ["styling_demo"] },
                { key: "cta", objective: "Drive save and shop behavior.", instruction: "Use save-for-inspo CTA plus disclosure overlay.", duration: 5, proofTypes: ["disclosure"] },
              ],
            },
          ],
        },
        home: {
          name: "Home Problem-Solution UGC",
          objective: "Create practical home and kitchen product videos with clear before-after utility.",
          description: "Home content should center on a household frustration, show the product solving it, and make the utility obvious fast.",
          strategyConfig: {
            researchFocus: ["pain_point", "demo_moment", "space_saving", "time_saving"],
            mandatoryOutputs: ["contentAngle", "hookStyle", "caption", "hashtags", "productionNotes"],
            preferredPlatforms: ["tiktok", "shopee_video", "facebook_reels"],
          },
          templates: [
            {
              code: "home_problem_solution",
              name: "Problem Solution Demo",
              format: "short_form",
              duration: 35,
              hookPattern: "relatable_problem",
              ctaFramework: "practical_benefit",
              tone: "helpful",
              config: {
                platforms: ["tiktok", "shopee_video", "facebook_reels"],
                recommendedHookStyles: ["relatable", "demo_first"],
                mustIncludeFields: ["textOverlay", "proofRequirements", "disclosure"],
                disclosureStyle: "overlay_cta",
              },
              steps: [
                { key: "hook", objective: "Surface the annoying home problem.", instruction: "Lead with the mess, friction, or wasted time viewers know well.", duration: 4, proofTypes: ["problem_visual"] },
                { key: "demo", objective: "Show the product solving it.", instruction: "Demonstrate setup and payoff quickly with readable overlays.", duration: 14, proofTypes: ["product_demo"] },
                { key: "proof", objective: "Make the utility undeniable.", instruction: "Use before/after framing or measurement-style proof when possible.", duration: 10, proofTypes: ["before_after", "time_saved"] },
                { key: "cta", objective: "Drive purchase with clear use case.", instruction: "Explain who should buy it and add disclosure overlay.", duration: 7, proofTypes: ["offer_detail", "disclosure"] },
              ],
            },
          ],
        },
        supplements: {
          name: "Wellness Routine with Compliance Guardrails",
          objective: "Create wellness content that stays credible, routine-based, and away from medical overclaims.",
          description: "Supplement and wellness content must stay grounded in routine, ingredient facts, and creator experience instead of medical promises.",
          strategyConfig: {
            researchFocus: ["routine_context", "ingredient_fact", "experience_claim", "disclosure_need"],
            mandatoryOutputs: ["contentAngle", "hookStyle", "caption", "hashtags", "disclosure", "productionNotes", "qualityChecks"],
            preferredPlatforms: ["tiktok", "instagram_reels", "youtube_shorts"],
          },
          templates: [
            {
              code: "supplement_routine",
              name: "Routine-Based Wellness Review",
              format: "short_form",
              duration: 40,
              hookPattern: "relatable_problem",
              ctaFramework: "education_first",
              tone: "calm",
              config: {
                platforms: ["tiktok", "instagram_reels", "youtube_shorts"],
                recommendedHookStyles: ["question", "relatable"],
                mustIncludeFields: ["textOverlay", "proofRequirements", "complianceNotes", "disclosure"],
                disclosureStyle: "overlay_cta",
              },
              steps: [
                { key: "hook", objective: "Name the everyday routine gap.", instruction: "Open with a routine struggle or need state, not a medical claim.", duration: 4, proofTypes: ["experience"] },
                { key: "routine_context", objective: "Explain when and why the product is used.", instruction: "Show the creator fitting the product into a routine realistically.", duration: 8, proofTypes: ["product_demo"] },
                { key: "ingredient_story", objective: "Ground the pitch in product facts.", instruction: "Highlight approved ingredient or formula facts in plain language.", duration: 10, proofTypes: ["ingredient_fact"] },
                { key: "experience", objective: "Share creator experience carefully.", instruction: "Keep to subjective experience and visible routine behavior.", duration: 10, proofTypes: ["experience", "customer_quote"] },
                { key: "cta", objective: "Close with disclosure and next step.", instruction: "Use low-pressure CTA with visible affiliate disclosure overlay.", duration: 8, proofTypes: ["offer_detail", "disclosure"] },
              ],
            },
          ],
        },
      };

      for (const category of catRows) {
        const def = playbookDefs[category.code];
        if (!def) continue;

        const existingPlaybook = db.prepare("SELECT id FROM vertical_playbooks WHERE code = ?").get(category.code) as any;
        const playbookId = existingPlaybook?.id || generateId();

        if (!existingPlaybook) {
          db.prepare(
            "INSERT INTO vertical_playbooks (id, code, name, category_id, objective, description, default_review_mode, strategy_config) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
          ).run(
            playbookId,
            category.code,
            def.name,
            category.id,
            def.objective,
            def.description,
            category.review_mode || "standard",
            JSON.stringify(def.strategyConfig)
          );
        } else {
          db.prepare(
            "UPDATE vertical_playbooks SET name = ?, category_id = ?, objective = ?, description = ?, default_review_mode = ?, strategy_config = ? WHERE id = ?"
          ).run(
            def.name,
            category.id,
            def.objective,
            def.description,
            category.review_mode || "standard",
            JSON.stringify(def.strategyConfig),
            playbookId
          );
        }

        for (const template of def.templates) {
          const existingTemplate = db.prepare("SELECT id FROM format_templates WHERE code = ?").get(template.code) as any;
          const templateId = existingTemplate?.id || generateId();

          if (!existingTemplate) {
            db.prepare(
              "INSERT INTO format_templates (id, playbook_id, code, name, content_format, recommended_duration_seconds, hook_pattern, cta_framework, tone_of_voice, template_config, is_active) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)"
            ).run(
              templateId,
              playbookId,
              template.code,
              template.name,
              template.format,
              template.duration,
              template.hookPattern,
              template.ctaFramework,
              template.tone,
              JSON.stringify(template.config)
            );
          } else {
            db.prepare(
              "UPDATE format_templates SET playbook_id = ?, name = ?, content_format = ?, recommended_duration_seconds = ?, hook_pattern = ?, cta_framework = ?, tone_of_voice = ?, template_config = ?, is_active = 1 WHERE id = ?"
            ).run(
              playbookId,
              template.name,
              template.format,
              template.duration,
              template.hookPattern,
              template.ctaFramework,
              template.tone,
              JSON.stringify(template.config),
              templateId
            );
          }

          for (let index = 0; index < template.steps.length; index++) {
            const step = template.steps[index];
            const existingStep = db.prepare(
              "SELECT id FROM template_steps WHERE template_id = ? AND step_key = ?"
            ).get(templateId, step.key) as any;

            if (!existingStep) {
              db.prepare(
                "INSERT INTO template_steps (id, template_id, step_order, step_key, objective, prompt_instruction, target_duration_seconds, required_proof_types) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
              ).run(
                generateId(),
                templateId,
                index,
                step.key,
                step.objective,
                step.instruction,
                step.duration,
                JSON.stringify(step.proofTypes)
              );
            } else {
              db.prepare(
                "UPDATE template_steps SET step_order = ?, objective = ?, prompt_instruction = ?, target_duration_seconds = ?, required_proof_types = ? WHERE id = ?"
              ).run(
                index,
                step.objective,
                step.instruction,
                step.duration,
                JSON.stringify(step.proofTypes),
                existingStep.id
              );
            }
          }

          try {
            db.prepare(
              "INSERT OR IGNORE INTO template_category_bindings (template_id, category_id, priority) VALUES (?, ?, 1)"
            ).run(templateId, category.id);
          } catch {
            // Ignore duplicate binding errors.
          }
        }
      }

      res.json({ success: true, message: "Seed data refreshed for beauty, tech, fashion, home, and supplements verticals" });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  return router;
}
