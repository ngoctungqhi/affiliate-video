import { Router } from "express";
import type { DatabaseSync } from "node:sqlite";
import { generateId } from "../../shared/db/index.js";

export function createAssetsRouter(db: DatabaseSync): Router {
  const router = Router();

  function safeJsonParse<T>(value: string | null | undefined, fallback: T): T {
    if (!value) return fallback;
    try {
      return JSON.parse(value) as T;
    } catch {
      return fallback;
    }
  }

  // ── Assets ──────────────────────────────────────────────────────

  router.get("/assets", (_req, res) => {
    try {
      const rows = db.prepare("SELECT * FROM assets ORDER BY created_at DESC").all() as any[];
      res.json(rows.map((r: any) => ({
        id: r.id,
        brandId: r.brand_id,
        productId: r.product_id,
        skuId: r.sku_id,
        creatorPersonaId: r.creator_persona_id,
        kind: r.kind,
        title: r.title,
        storageKey: r.storage_key,
        mimeType: r.mime_type,
        fileSizeBytes: r.file_size_bytes,
        width: r.width,
        height: r.height,
        durationMs: r.duration_ms,
        locale: r.locale,
        market: r.market,
        sourceType: r.source_type,
        sourceProvider: r.source_provider,
        rightsStatus: r.rights_status,
        sceneRole: r.scene_role,
        proofType: r.proof_type,
        riskStatus: r.risk_status,
        tags: JSON.parse(r.tags || "[]"),
        metadata: JSON.parse(r.metadata || "{}"),
        createdAt: r.created_at,
      })));
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.post("/assets", (req, res) => {
    try {
      const a = req.body;
      const id = a.id || generateId();
      db.prepare(
        `INSERT INTO assets (id, brand_id, product_id, sku_id, creator_persona_id, kind, title, storage_key, mime_type, file_size_bytes, width, height, duration_ms, locale, market, source_type, source_provider, rights_status, scene_role, proof_type, risk_status, tags, metadata)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id, a.brandId || null, a.productId || null, a.skuId || null, a.creatorPersonaId || null,
        a.kind || "other", a.title || "Untitled", a.storageKey, a.mimeType || "image/jpeg",
        a.fileSizeBytes || null, a.width || null, a.height || null, a.durationMs || null,
        a.locale || null, a.market || null, a.sourceType || null, a.sourceProvider || null,
        a.rightsStatus || null, a.sceneRole || null, a.proofType || null, a.riskStatus || null,
        JSON.stringify(a.tags || []), JSON.stringify(a.metadata || {})
      );
      res.status(201).json({ id, kind: a.kind, title: a.title });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.put("/assets/:id/tags", (req, res) => {
    try {
      const { id } = req.params;
      const { tags } = req.body;
      db.prepare("UPDATE assets SET tags = ? WHERE id = ?").run(JSON.stringify(tags || []), id);
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.delete("/assets/:id", (req, res) => {
    try {
      db.prepare("DELETE FROM assets WHERE id = ?").run(req.params.id);
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // ── Asset Collections ───────────────────────────────────────────

  router.get("/asset-collections", (_req, res) => {
    try {
      const rows = db.prepare("SELECT * FROM asset_collections ORDER BY created_at DESC").all() as any[];
      res.json(rows.map((r: any) => ({ ...r, metadata: JSON.parse(r.metadata || "{}") })));
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.post("/asset-collections", (req, res) => {
    try {
      const c = req.body;
      const id = generateId();
      db.prepare(
        `INSERT INTO asset_collections (id, brand_id, name, collection_type, description, metadata)
         VALUES (?, ?, ?, ?, ?, ?)`
      ).run(id, c.brandId || null, c.name, c.collectionType, c.description || null, JSON.stringify(c.metadata || {}));
      res.status(201).json({ id, ...c });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // ── Asset Suggestions for Scene Plans ─────────────────────────────

  router.get("/creative-projects/:id/asset-suggestions", (req, res) => {
    try {
      const projectId = req.params.id;
      const project = db.prepare("SELECT * FROM creative_projects WHERE id = ?").get(projectId) as any;
      if (!project) return res.status(404).json({ error: "Project not found" });

      const scenePlans = db.prepare(
        "SELECT * FROM scene_plans WHERE creative_project_id = ? ORDER BY scene_order"
      ).all(projectId) as any[];

      const projectProductAssets = db.prepare(`
        SELECT a.* FROM assets a
        JOIN project_assets pa ON pa.asset_id = a.id
        WHERE pa.creative_project_id = ? AND pa.usage_role = 'product_reference'
        ORDER BY a.created_at ASC
      `).all(projectId) as any[];

      const projectInfluencerAssets = db.prepare(`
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
        ORDER BY a.created_at ASC
      `).all(projectId, projectId) as any[];

      const suggestions: any[] = [];
      for (const sp of scenePlans) {
        const generationParams = safeJsonParse<Record<string, any>>(sp.generation_params, {});
        const selectedProductAssetIds = Array.isArray(generationParams.selectedProductAssetIds)
          ? generationParams.selectedProductAssetIds
          : [];
        const selectedInfluencerAssetIds = Array.isArray(generationParams.selectedInfluencerAssetIds)
          ? generationParams.selectedInfluencerAssetIds
          : [];

        const proofRequirements = safeJsonParse<string[]>(sp.proof_requirements, []);
        const rankedProductAssets = [...projectProductAssets]
          .sort((a, b) => {
            const aRoleScore = a.scene_role === sp.scene_key ? 2 : 0;
            const bRoleScore = b.scene_role === sp.scene_key ? 2 : 0;
            const aProofScore = proofRequirements.includes(a.proof_type) ? 1 : 0;
            const bProofScore = proofRequirements.includes(b.proof_type) ? 1 : 0;
            return bRoleScore + bProofScore - (aRoleScore + aProofScore);
          })
          .slice(0, 5);

        const rankedInfluencerAssets = [...projectInfluencerAssets].slice(0, 3);

        suggestions.push({
          scenePlanId: sp.id,
          sceneKey: sp.scene_key,
          selectedProductAssetIds,
          selectedInfluencerAssetIds,
          suggestedProductAssets: rankedProductAssets.map((a: any) => ({
            id: a.id,
            kind: a.kind,
            title: a.title,
            storageKey: a.storage_key,
            mimeType: a.mime_type,
            sceneRole: a.scene_role,
            proofType: a.proof_type,
          })),
          suggestedInfluencerAssets: rankedInfluencerAssets.map((a: any) => ({
            id: a.id,
            kind: a.kind,
            title: a.title,
            storageKey: a.storage_key,
            mimeType: a.mime_type,
            creatorPersonaId: a.creator_persona_id,
          })),
        });
      }

      res.json({ suggestions });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  return router;
}
