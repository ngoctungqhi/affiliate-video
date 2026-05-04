import { Router } from "express";
import type { DatabaseSync } from "node:sqlite";
import { generateId } from "../../shared/db/index.js";

export function createCreativeProjectsRouter(db: DatabaseSync): Router {
  const router = Router();

  function safeJsonParse<T>(value: string | null | undefined, fallback: T): T {
    if (!value) return fallback;
    try {
      return JSON.parse(value) as T;
    } catch {
      return fallback;
    }
  }

  function mapBriefRow(brief: any) {
    if (!brief) return null;

    return {
      id: brief.id,
      creativeProjectId: brief.creative_project_id,
      productCategoryId: brief.product_category_id,
      objective: brief.objective,
      targetAudienceSummary: brief.target_audience_summary,
      offerSummary: brief.offer_summary,
      priceTier: brief.price_tier,
      positioning: brief.positioning,
      toneOfVoice: brief.tone_of_voice,
      trustAngle: brief.trust_angle,
      proofAngle: brief.proof_angle,
      ctaType: brief.cta_type,
      visualStyle: brief.visual_style,
      mustSay: safeJsonParse(brief.must_say, []),
      mustAvoid: safeJsonParse(brief.must_avoid, []),
      sourceBrief: safeJsonParse(brief.source_brief, {}),
      strategySnapshot: safeJsonParse(brief.strategy_snapshot, {}),
      createdAt: brief.created_at,
      updatedAt: brief.updated_at,
    };
  }

  function mapScenePlanRow(sp: any) {
    return {
      id: sp.id,
      creativeProjectId: sp.creative_project_id,
      templateStepId: sp.template_step_id,
      sceneOrder: sp.scene_order,
      sceneKey: sp.scene_key,
      objective: sp.objective,
      hookText: sp.hook_text,
      voiceoverText: sp.voiceover_text,
      visualPrompt: sp.visual_prompt,
      shotType: sp.shot_type,
      targetDurationSeconds: sp.target_duration_seconds,
      proofRequirements: safeJsonParse(sp.proof_requirements, []),
      generationParams: safeJsonParse(sp.generation_params, {}),
      imageAssetId: sp.image_asset_id,
      videoAssetId: sp.video_asset_id,
      imageUrl: sp.image_url || null,
      videoUrl: sp.video_url || null,
      status: sp.status,
      createdAt: sp.created_at,
      updatedAt: sp.updated_at,
    };
  }

  function mapProjectAssetRow(asset: any) {
    return {
      id: asset.id,
      brandId: asset.brand_id,
      productId: asset.product_id,
      creatorPersonaId: asset.creator_persona_id,
      kind: asset.kind,
      title: asset.title,
      storageKey: asset.storage_key,
      mimeType: asset.mime_type,
      sceneRole: asset.scene_role,
      proofType: asset.proof_type,
      tags: safeJsonParse(asset.tags, []),
      metadata: safeJsonParse(asset.metadata, {}),
      createdAt: asset.created_at,
    };
  }

  function getProjectAssetStorageKey(projectId: string, kind: string) {
    const row = db.prepare(`
      SELECT a.storage_key FROM assets a
      JOIN project_assets pa ON pa.asset_id = a.id
      WHERE pa.creative_project_id = ? AND a.kind = ?
      LIMIT 1
    `).get(projectId, kind) as any;
    return row?.storage_key || null;
  }

  // ── Helper: build rich project response ─────────────────────────

  function buildProjectResponse(projectId: string) {
    const project = db.prepare("SELECT * FROM creative_projects WHERE id = ?").get(projectId) as any;
    if (!project) return null;

    const brief = db.prepare("SELECT * FROM creative_briefs WHERE creative_project_id = ?").get(projectId) as any;

    const scenePlans = db.prepare(`
      SELECT sp.*, img.storage_key AS image_url, vid.storage_key AS video_url
      FROM scene_plans sp
      LEFT JOIN assets img ON sp.image_asset_id = img.id
      LEFT JOIN assets vid ON sp.video_asset_id = vid.id
      WHERE sp.creative_project_id = ?
      ORDER BY sp.scene_order
    `).all(projectId) as any[];

    const productAssets = db.prepare(`
      SELECT a.* FROM assets a
      JOIN project_assets pa ON pa.asset_id = a.id
      WHERE pa.creative_project_id = ? AND pa.usage_role = 'product_reference'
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
      WHERE pa.asset_id IS NOT NULL OR pp.creator_persona_id IS NOT NULL
    `).all(projectId, projectId) as any[];

    const personaIds = (db.prepare(
      "SELECT creator_persona_id FROM project_personas WHERE creative_project_id = ?"
    ).all(projectId) as any[]).map((r: any) => r.creator_persona_id);

    return {
      id: project.id,
      brandId: project.brand_id,
      campaignId: project.campaign_id,
      status: project.status,
      name: project.name,
      targetPlatform: project.target_platform,
      aspectRatio: project.aspect_ratio,
      locale: project.locale,
      market: project.market,
      selectedPlaybookId: project.selected_playbook_id,
      selectedTemplateId: project.selected_template_id,
      complianceProfileId: project.compliance_profile_id,
      approvedAt: project.approved_at,
      publishedAt: project.published_at,
      createdAt: project.created_at,
      updatedAt: project.updated_at,
      brief: mapBriefRow(brief),
      scenePlans: scenePlans.map(mapScenePlanRow),
      productAssets: productAssets.map(mapProjectAssetRow),
      influencerAssets: influencerAssets.map(mapProjectAssetRow),
      personaIds,
      thumbnailUrl: getProjectAssetStorageKey(projectId, "thumbnail"),
      finalVideoUrl: getProjectAssetStorageKey(projectId, "final_video"),
    };
  }

  // ── List projects ───────────────────────────────────────────────

  router.get("/creative-projects", (_req, res) => {
    try {
      const rows = db.prepare("SELECT * FROM creative_projects ORDER BY created_at DESC").all() as any[];
      const projects = rows.map((p: any) => {
        const brief = db.prepare("SELECT objective, visual_style FROM creative_briefs WHERE creative_project_id = ?").get(p.id) as any;

        return {
          id: p.id,
          name: p.name,
          status: p.status,
          targetPlatform: p.target_platform,
          aspectRatio: p.aspect_ratio,
          createdAt: p.created_at,
          updatedAt: p.updated_at,
          objective: brief?.objective || null,
          visualStyle: brief?.visual_style || null,
          thumbnailUrl: getProjectAssetStorageKey(p.id, "thumbnail"),
          finalVideoUrl: getProjectAssetStorageKey(p.id, "final_video"),
        };
      });
      res.json(projects);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // ── Get single project (full detail) ────────────────────────────

  router.get("/creative-projects/:id", (req, res) => {
    try {
      const project = buildProjectResponse(req.params.id);
      if (!project) return res.status(404).json({ error: "Project not found" });
      res.json(project);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // ── Create project + brief ──────────────────────────────────────

  router.post("/creative-projects", (req, res) => {
    try {
      const p = req.body;
      const projectId = p.id || generateId();
      const briefId = generateId();

      db.prepare(
        `INSERT INTO creative_projects (id, brand_id, campaign_id, name, status, target_platform, aspect_ratio, locale, market)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        projectId, p.brandId || null, p.campaignId || null,
        p.name, p.status || "draft",
        p.targetPlatform || null, p.aspectRatio || "9:16",
        p.locale || "en-US", p.market || null
      );

      db.prepare(
        `INSERT INTO creative_briefs (id, creative_project_id, product_category_id, objective, target_audience_summary, offer_summary, price_tier, positioning, tone_of_voice, trust_angle, proof_angle, cta_type, visual_style, must_say, must_avoid, source_brief, strategy_snapshot)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        briefId, projectId,
        p.productCategoryId || null,
        p.objective || "", p.targetAudienceSummary || null,
        p.offerSummary || null, p.priceTier || null,
        p.positioning || null, p.toneOfVoice || null,
        p.trustAngle || null, p.proofAngle || null,
        p.ctaType || null, p.visualStyle || "Cinematic",
        JSON.stringify(p.mustSay || []), JSON.stringify(p.mustAvoid || []),
        JSON.stringify(p.sourceBrief || {}), JSON.stringify(p.strategySnapshot || {})
      );

      const project = buildProjectResponse(projectId);
      res.status(201).json(project);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // ── Update project + brief ──────────────────────────────────────

  router.put("/creative-projects/:id", (req, res) => {
    try {
      const { id } = req.params;
      const p = req.body;

      db.prepare(
        `UPDATE creative_projects SET
          name = COALESCE(?, name),
          status = COALESCE(?, status),
          brand_id = COALESCE(?, brand_id),
          campaign_id = COALESCE(?, campaign_id),
          target_platform = COALESCE(?, target_platform),
          aspect_ratio = COALESCE(?, aspect_ratio),
          locale = COALESCE(?, locale),
          market = COALESCE(?, market),
          selected_playbook_id = COALESCE(?, selected_playbook_id),
          selected_template_id = COALESCE(?, selected_template_id),
          compliance_profile_id = COALESCE(?, compliance_profile_id),
          updated_at = datetime('now')
        WHERE id = ?`
      ).run(
        p.name || null, p.status || null,
        p.brandId || null, p.campaignId || null,
        p.targetPlatform !== undefined ? p.targetPlatform : null,
        p.aspectRatio || null, p.locale || null,
        p.market !== undefined ? p.market : null,
        p.selectedPlaybookId !== undefined ? p.selectedPlaybookId : null,
        p.selectedTemplateId !== undefined ? p.selectedTemplateId : null,
        p.complianceProfileId !== undefined ? p.complianceProfileId : null,
        id
      );

      // Update brief if provided
      if (
        p.objective !== undefined ||
        p.visualStyle !== undefined ||
        p.positioning !== undefined ||
        p.productCategoryId !== undefined ||
        p.targetAudienceSummary !== undefined ||
        p.offerSummary !== undefined ||
        p.priceTier !== undefined ||
        p.toneOfVoice !== undefined ||
        p.trustAngle !== undefined ||
        p.proofAngle !== undefined ||
        p.ctaType !== undefined ||
        p.mustSay !== undefined ||
        p.mustAvoid !== undefined ||
        p.sourceBrief !== undefined ||
        p.strategySnapshot !== undefined
      ) {
        const existingBrief = db.prepare("SELECT id FROM creative_briefs WHERE creative_project_id = ?").get(id) as any;
        if (existingBrief) {
          db.prepare(
            `UPDATE creative_briefs SET
              product_category_id = COALESCE(?, product_category_id),
              objective = COALESCE(?, objective),
              target_audience_summary = COALESCE(?, target_audience_summary),
              offer_summary = COALESCE(?, offer_summary),
              price_tier = COALESCE(?, price_tier),
              positioning = COALESCE(?, positioning),
              tone_of_voice = COALESCE(?, tone_of_voice),
              trust_angle = COALESCE(?, trust_angle),
              proof_angle = COALESCE(?, proof_angle),
              cta_type = COALESCE(?, cta_type),
              visual_style = COALESCE(?, visual_style),
              must_say = COALESCE(?, must_say),
              must_avoid = COALESCE(?, must_avoid),
              source_brief = COALESCE(?, source_brief),
              strategy_snapshot = COALESCE(?, strategy_snapshot),
              updated_at = datetime('now')
            WHERE creative_project_id = ?`
          ).run(
            p.productCategoryId !== undefined ? p.productCategoryId : null,
            p.objective || null,
            p.targetAudienceSummary !== undefined ? p.targetAudienceSummary : null,
            p.offerSummary !== undefined ? p.offerSummary : null,
            p.priceTier !== undefined ? p.priceTier : null,
            p.positioning !== undefined ? p.positioning : null,
            p.toneOfVoice !== undefined ? p.toneOfVoice : null,
            p.trustAngle !== undefined ? p.trustAngle : null,
            p.proofAngle !== undefined ? p.proofAngle : null,
            p.ctaType !== undefined ? p.ctaType : null,
            p.visualStyle || null,
            p.mustSay ? JSON.stringify(p.mustSay) : null,
            p.mustAvoid ? JSON.stringify(p.mustAvoid) : null,
            p.sourceBrief ? JSON.stringify(p.sourceBrief) : null,
            p.strategySnapshot ? JSON.stringify(p.strategySnapshot) : null,
            id
          );
        }
      }

      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // ── Delete project ──────────────────────────────────────────────

  router.delete("/creative-projects/:id", (req, res) => {
    try {
      const { id } = req.params;
      // Cascade deletes handle briefs, scene plans, etc.
      db.prepare("DELETE FROM creative_projects WHERE id = ?").run(id);
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // ── Scene Plans ─────────────────────────────────────────────────

  router.get("/creative-projects/:id/scene-plans", (req, res) => {
    try {
      const rows = db.prepare(`
        SELECT sp.*, img.storage_key AS image_url, vid.storage_key AS video_url
        FROM scene_plans sp
        LEFT JOIN assets img ON sp.image_asset_id = img.id
        LEFT JOIN assets vid ON sp.video_asset_id = vid.id
        WHERE sp.creative_project_id = ?
        ORDER BY sp.scene_order
      `).all(req.params.id) as any[];

      res.json(rows.map(mapScenePlanRow));
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.post("/creative-projects/:id/scene-plans", (req, res) => {
    try {
      const projectId = req.params.id;
      const { scenes, strategySnapshot } = req.body;
      const nextScenes = Array.isArray(scenes) ? scenes : [];

      if (nextScenes.length === 0) {
        return res.status(400).json({ error: "At least one scene is required" });
      }

      // Clear existing scene plans
      db.prepare("DELETE FROM scene_plans WHERE creative_project_id = ?").run(projectId);

      // Insert new scene plans
      const insertStmt = db.prepare(
        `INSERT INTO scene_plans (id, creative_project_id, scene_order, scene_key, objective, hook_text, voiceover_text, visual_prompt, shot_type, target_duration_seconds, proof_requirements, generation_params)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );

      const created: any[] = [];
      const existingBrief = db.prepare(
        "SELECT strategy_snapshot FROM creative_briefs WHERE creative_project_id = ?"
      ).get(projectId) as any;
      const previousSnapshot = safeJsonParse<Record<string, any>>(existingBrief?.strategy_snapshot, {});
      const mergedSnapshot = strategySnapshot ? { ...previousSnapshot, ...strategySnapshot } : previousSnapshot;
      const contentPackage = mergedSnapshot.contentPackage || {};

      for (let i = 0; i < nextScenes.length; i++) {
        const s = nextScenes[i];
        const id = generateId();
        const proofRequirements = Array.isArray(s.proofRequirements) ? s.proofRequirements : [];
        const generationParams = {
          ...(s.generationParams || {}),
          platform: s.generationParams?.platform || contentPackage.platform || null,
          durationSeconds: s.generationParams?.durationSeconds || contentPackage.durationSeconds || null,
          hookStyle: s.generationParams?.hookStyle || contentPackage.hookStyle || null,
          contentAngle: s.generationParams?.contentAngle || contentPackage.contentAngle || null,
          targetAudience: s.generationParams?.targetAudience || contentPackage.targetAudience || null,
          visualStyle: s.generationParams?.visualStyle || contentPackage.visualStyle || null,
          caption: s.generationParams?.caption || contentPackage.caption || null,
          hashtags: s.generationParams?.hashtags || contentPackage.hashtags || [],
          disclosure: s.generationParams?.disclosure || contentPackage.disclosure || null,
          productionNotes: s.generationParams?.productionNotes || contentPackage.productionNotes || {},
          timecode: s.generationParams?.timecode || s.timecode || null,
          textOverlay: s.generationParams?.textOverlay || s.textOverlay || null,
          spoken: s.generationParams?.spoken || s.spoken || s.voiceover || null,
          proofRequirements,
        };
        insertStmt.run(
          id, projectId, i, s.sceneKey || `scene_${i}`,
          s.objective || s.visual || "",
          s.hookText || null,
          s.voiceoverText || s.voiceover || null,
          s.visualPrompt || s.visual || null,
          s.shotType || null,
          s.targetDurationSeconds || s.duration || 5,
          JSON.stringify(proofRequirements),
          JSON.stringify(generationParams)
        );
        created.push({ id, sceneOrder: i, sceneKey: s.sceneKey || `scene_${i}` });
      }

      // Store strategy snapshot on brief
      if (strategySnapshot) {
        db.prepare(
          "UPDATE creative_briefs SET strategy_snapshot = ?, updated_at = datetime('now') WHERE creative_project_id = ?"
        ).run(JSON.stringify(mergedSnapshot), projectId);
      }

      // Update project status
      db.prepare(
        "UPDATE creative_projects SET status = 'planned', updated_at = datetime('now') WHERE id = ?"
      ).run(projectId);

      res.status(201).json(created);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.put("/scene-plans/:id", (req, res) => {
    try {
      const { id } = req.params;
      const s = req.body;

      // Handle image asset update
      if (s.imageUrl) {
        const existing = db.prepare("SELECT image_asset_id FROM scene_plans WHERE id = ?").get(id) as any;
        if (existing?.image_asset_id) {
          db.prepare("UPDATE assets SET storage_key = ? WHERE id = ?").run(s.imageUrl, existing.image_asset_id);
        } else {
          const assetId = generateId();
          const projectId = (db.prepare("SELECT creative_project_id FROM scene_plans WHERE id = ?").get(id) as any)?.creative_project_id;
          db.prepare(
            `INSERT INTO assets (id, kind, title, storage_key, mime_type, tags)
             VALUES (?, 'storyboard_frame', ?, ?, 'image/png', '[]')`
          ).run(assetId, `Scene Frame`, s.imageUrl);
          db.prepare("UPDATE scene_plans SET image_asset_id = ? WHERE id = ?").run(assetId, id);

          // Link to project assets
          if (projectId) {
            try {
              db.prepare(
                "INSERT OR IGNORE INTO project_assets (creative_project_id, asset_id, usage_role) VALUES (?, ?, 'storyboard_frame')"
              ).run(projectId, assetId);
            } catch (e) {}
          }
        }
      }

      // Handle video asset update
      if (s.videoUrl) {
        const existing = db.prepare("SELECT video_asset_id FROM scene_plans WHERE id = ?").get(id) as any;
        if (existing?.video_asset_id) {
          db.prepare("UPDATE assets SET storage_key = ? WHERE id = ?").run(s.videoUrl, existing.video_asset_id);
        } else {
          const assetId = generateId();
          const projectId = (db.prepare("SELECT creative_project_id FROM scene_plans WHERE id = ?").get(id) as any)?.creative_project_id;
          db.prepare(
            `INSERT INTO assets (id, kind, title, storage_key, mime_type, tags)
             VALUES (?, 'scene_clip', ?, ?, 'video/mp4', '[]')`
          ).run(assetId, `Scene Clip`, s.videoUrl);
          db.prepare("UPDATE scene_plans SET video_asset_id = ? WHERE id = ?").run(assetId, id);

          if (projectId) {
            try {
              db.prepare(
                "INSERT OR IGNORE INTO project_assets (creative_project_id, asset_id, usage_role) VALUES (?, ?, 'scene_clip')"
              ).run(projectId, assetId);
            } catch (e) {}
          }
        }
      }

      // Update other fields
      db.prepare(
        `UPDATE scene_plans SET
          objective = COALESCE(?, objective),
          hook_text = COALESCE(?, hook_text),
          voiceover_text = COALESCE(?, voiceover_text),
          visual_prompt = COALESCE(?, visual_prompt),
          shot_type = COALESCE(?, shot_type),
          target_duration_seconds = COALESCE(?, target_duration_seconds),
          proof_requirements = COALESCE(?, proof_requirements),
          generation_params = COALESCE(?, generation_params),
          status = COALESCE(?, status),
          updated_at = datetime('now')
        WHERE id = ?`
      ).run(
        s.objective || null,
        s.hookText || null,
        s.voiceoverText || null,
        s.visualPrompt || null,
        s.shotType || null,
        s.targetDurationSeconds || null,
        s.proofRequirements ? JSON.stringify(s.proofRequirements) : null,
        s.generationParams ? JSON.stringify(s.generationParams) : null,
        s.status || null,
        id
      );

      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // ── Project Assets ──────────────────────────────────────────────

  router.post("/creative-projects/:id/assets", (req, res) => {
    try {
      const projectId = req.params.id;
      const {
        assetId: existingAssetId,
        storageKey,
        kind,
        usageRole,
        title,
        mimeType,
        tags,
      } = req.body;

      let assetId = existingAssetId || null;

      if (assetId) {
        const existing = db.prepare("SELECT id FROM assets WHERE id = ?").get(assetId) as any;
        if (!existing) {
          return res.status(404).json({ error: "Asset not found" });
        }
      } else {
        if (!storageKey) {
          return res.status(400).json({ error: "storageKey is required when assetId is not provided" });
        }
        assetId = generateId();
        db.prepare(
          `INSERT INTO assets (id, kind, title, storage_key, mime_type, tags)
           VALUES (?, ?, ?, ?, ?, ?)`
        ).run(
          assetId,
          kind || "other",
          title || "Untitled",
          storageKey,
          mimeType || "image/jpeg",
          JSON.stringify(tags || [])
        );
      }

      db.prepare(
        `INSERT OR IGNORE INTO project_assets (creative_project_id, asset_id, usage_role)
         VALUES (?, ?, ?)`
      ).run(projectId, assetId, usageRole || "reference");

      res.status(201).json({ assetId, kind, usageRole });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.delete("/creative-projects/:projectId/assets/:assetId", (req, res) => {
    try {
      const { projectId, assetId } = req.params;
      db.prepare("DELETE FROM project_assets WHERE creative_project_id = ? AND asset_id = ?").run(projectId, assetId);
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // ── Project Personas ────────────────────────────────────────────

  router.post("/creative-projects/:id/personas", (req, res) => {
    try {
      const projectId = req.params.id;
      const { creatorPersonaId, role } = req.body;
      db.prepare(
        `INSERT OR IGNORE INTO project_personas (creative_project_id, creator_persona_id, role)
         VALUES (?, ?, ?)`
      ).run(projectId, creatorPersonaId, role || "primary");
      res.status(201).json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.delete("/creative-projects/:projectId/personas/:personaId", (req, res) => {
    try {
      const { projectId, personaId } = req.params;
      db.prepare("DELETE FROM project_personas WHERE creative_project_id = ? AND creator_persona_id = ?").run(projectId, personaId);
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // ── Render Jobs ─────────────────────────────────────────────────

  router.get("/creative-projects/:id/render-jobs", (req, res) => {
    try {
      const rows = db.prepare(
        "SELECT * FROM render_jobs WHERE creative_project_id = ? ORDER BY queued_at DESC"
      ).all(req.params.id) as any[];
      res.json(rows.map((r: any) => ({
        id: r.id,
        creativeProjectId: r.creative_project_id,
        scenePlanId: r.scene_plan_id,
        jobKind: r.job_kind,
        status: r.status,
        inputPayload: JSON.parse(r.input_payload || "{}"),
        outputPayload: JSON.parse(r.output_payload || "{}"),
        provider: r.provider,
        providerJobId: r.provider_job_id,
        errorMessage: r.error_message,
        queuedAt: r.queued_at,
        startedAt: r.started_at,
        finishedAt: r.finished_at,
      })));
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.post("/creative-projects/:id/render-jobs", (req, res) => {
    try {
      const projectId = req.params.id;
      const { scenePlanId, jobKind, inputPayload, provider } = req.body;
      const id = generateId();
      db.prepare(
        `INSERT INTO render_jobs (id, creative_project_id, scene_plan_id, job_kind, status, input_payload, provider)
         VALUES (?, ?, ?, ?, 'queued', ?, ?)`
      ).run(id, projectId, scenePlanId || null, jobKind, JSON.stringify(inputPayload || {}), provider || null);
      res.status(201).json({ id, status: "queued" });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.put("/render-jobs/:id", (req, res) => {
    try {
      const { id } = req.params;
      const j = req.body;
      db.prepare(
        `UPDATE render_jobs SET
          status = COALESCE(?, status),
          output_payload = COALESCE(?, output_payload),
          provider_job_id = COALESCE(?, provider_job_id),
          error_message = ?,
          started_at = COALESCE(?, started_at),
          finished_at = COALESCE(?, finished_at)
        WHERE id = ?`
      ).run(
        j.status || null,
        j.outputPayload ? JSON.stringify(j.outputPayload) : null,
        j.providerJobId || null,
        j.errorMessage !== undefined ? j.errorMessage : null,
        j.startedAt || null, j.finishedAt || null,
        id
      );
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  return router;
}
