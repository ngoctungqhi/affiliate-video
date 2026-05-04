import { Router } from "express";
import type { DatabaseSync } from "node:sqlite";
import { generateId } from "../../shared/db/index.js";

export function createPublishingRouter(db: DatabaseSync): Router {
  const router = Router();
  const getFinalVideoAsset = (projectId: string) => db.prepare(`
    SELECT a.* FROM assets a
    JOIN project_assets pa ON pa.asset_id = a.id
    WHERE pa.creative_project_id = ?
      AND (pa.usage_role = 'final_video' OR a.kind = 'final_video')
    ORDER BY a.created_at DESC
    LIMIT 1
  `).get(projectId) as any;

  // ── Publishing Packages ─────────────────────────────────────────

  router.get("/creative-projects/:id/publish-packages", (req, res) => {
    try {
      const rows = db.prepare(
        "SELECT * FROM publishing_packages WHERE creative_project_id = ? ORDER BY created_at DESC"
      ).all(req.params.id) as any[];
      res.json(rows.map((r: any) => ({
        id: r.id,
        creativeProjectId: r.creative_project_id,
        packageName: r.package_name,
        masterAssetId: r.master_asset_id,
        thumbnailAssetId: r.thumbnail_asset_id,
        captionSummary: r.caption_summary,
        hashtagSet: JSON.parse(r.hashtag_set || "[]"),
        ctaText: r.cta_text,
        metadata: JSON.parse(r.metadata || "{}"),
        createdAt: r.created_at,
      })));
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.post("/creative-projects/:id/publish-packages", (req, res) => {
    try {
      const projectId = req.params.id;
      const p = req.body;
      const id = generateId();
      db.prepare(
        `INSERT INTO publishing_packages (id, creative_project_id, package_name, master_asset_id, thumbnail_asset_id, caption_summary, hashtag_set, cta_text, metadata)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(id, projectId, p.packageName, p.masterAssetId || null, p.thumbnailAssetId || null, p.captionSummary || null, JSON.stringify(p.hashtagSet || []), p.ctaText || null, JSON.stringify(p.metadata || {}));

      db.prepare(
        "UPDATE creative_projects SET status = 'published', published_at = datetime('now'), updated_at = datetime('now') WHERE id = ?"
      ).run(projectId);

      res.status(201).json({ id, packageName: p.packageName });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // ── Exports ─────────────────────────────────────────────────────

  router.post("/publishing-packages/:id/exports", (req, res) => {
    try {
      const pkgId = req.params.id;
      const e = req.body;
      const id = generateId();
      db.prepare(
        `INSERT INTO exports (id, publishing_package_id, platform, asset_id, format, width, height, duration_ms, metadata)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(id, pkgId, e.platform, e.assetId || null, e.format || null, e.width || null, e.height || null, e.durationMs || null, JSON.stringify(e.metadata || {}));
      res.status(201).json({ id, platform: e.platform });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // ── Publish Preconditions Check ─────────────────────────────────

  router.get("/creative-projects/:id/publish-preconditions", (req, res) => {
    try {
      const projectId = req.params.id;
      const project = db.prepare("SELECT * FROM creative_projects WHERE id = ?").get(projectId) as any;
      if (!project) return res.status(404).json({ error: "Project not found" });

      const checks: { check: string; passed: boolean; detail: string }[] = [];

      // 1. Has final video
      const finalAsset = getFinalVideoAsset(projectId);
      checks.push({
        check: "Video hoàn chỉnh",
        passed: !!finalAsset,
        detail: finalAsset ? "Đã có video hoàn chỉnh" : "Chưa render video hoàn chỉnh",
      });

      // 2. All reviews approved
      const reviews = db.prepare(
        "SELECT * FROM review_jobs WHERE creative_project_id = ?"
      ).all(projectId) as any[];
      const allApproved = reviews.length > 0 && reviews.every((r: any) => r.decision === "approved");
      checks.push({
        check: "Phê duyệt",
        passed: allApproved,
        detail: allApproved
          ? `${reviews.length} đánh giá đã được duyệt`
          : reviews.length === 0
            ? "Chưa gửi duyệt"
            : `${reviews.filter((r: any) => r.decision !== "approved").length} đánh giá chưa duyệt`,
      });

      // 3. Project status
      const validStatuses = ["approved", "generated"];
      checks.push({
        check: "Trạng thái dự án",
        passed: validStatuses.includes(project.status) || allApproved,
        detail: `Trạng thái hiện tại: ${project.status}`,
      });

      const canPublish = checks.every(c => c.passed);
      res.json({ canPublish, checks });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // ── Auto-Publish (create package + exports) ─────────────────────

  router.post("/creative-projects/:id/auto-publish", (req, res) => {
    try {
      const projectId = req.params.id;
      const project = db.prepare("SELECT * FROM creative_projects WHERE id = ?").get(projectId) as any;
      if (!project) return res.status(404).json({ error: "Project not found" });

      const brief = db.prepare("SELECT * FROM creative_briefs WHERE creative_project_id = ?").get(projectId) as any;
      const finalAsset = getFinalVideoAsset(projectId);

      // Create publishing package
      const pkgId = generateId();
      const packageName = `${project.name || "Video"} - ${new Date().toLocaleDateString("vi-VN")}`;
      const ctaText = brief?.cta_type === "shop_now" ? "Mua ngay" : brief?.cta_type === "learn_more" ? "Tìm hiểu thêm" : "Xem ngay";

      if (!finalAsset) {
        return res.status(400).json({ error: "Project has no final video asset" });
      }

      db.prepare(
        `INSERT INTO publishing_packages (id, creative_project_id, package_name, master_asset_id, caption_summary, hashtag_set, cta_text, metadata)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        pkgId, projectId, packageName,
        finalAsset?.id || null,
        brief?.objective || null,
        JSON.stringify(["#affiliate", "#review", "#recommendation"]),
        ctaText,
        JSON.stringify({ autoPublished: true })
      );

      // Create exports for common platforms
      const platforms = ["tiktok", "instagram_reels", "youtube_shorts"];
      const exports: any[] = [];
      for (const platform of platforms) {
        const exportId = generateId();
        db.prepare(
          `INSERT INTO exports (id, publishing_package_id, platform, asset_id, format, metadata)
           VALUES (?, ?, ?, ?, 'mp4', ?)`
        ).run(exportId, pkgId, platform, finalAsset?.id || null, JSON.stringify({ autoExported: true }));
        exports.push({ id: exportId, platform });
      }

      // Update project status
      db.prepare(
        "UPDATE creative_projects SET status = 'published', published_at = datetime('now'), updated_at = datetime('now') WHERE id = ?"
      ).run(projectId);

      res.json({ packageId: pkgId, packageName, exports, status: "published" });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  return router;
}
