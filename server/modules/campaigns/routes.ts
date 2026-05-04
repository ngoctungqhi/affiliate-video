import { Router } from "express";
import type { DatabaseSync } from "node:sqlite";
import { generateId } from "../../shared/db/index.js";

export function createCampaignsRouter(db: DatabaseSync): Router {
  const router = Router();

  // ── Brands ──────────────────────────────────────────────────────

  router.get("/brands", (_req, res) => {
    try {
      const rows = db.prepare("SELECT * FROM brands ORDER BY name").all() as any[];
      res.json(rows.map((r: any) => ({ ...r, brandGuidelines: JSON.parse(r.brand_guidelines || "{}") })));
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.post("/brands", (req, res) => {
    try {
      const { name, slug, defaultLocale, defaultCurrency, brandPositioning, brandGuidelines } = req.body;
      const id = generateId();
      db.prepare(
        `INSERT INTO brands (id, name, slug, default_locale, default_currency, brand_positioning, brand_guidelines)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      ).run(id, name, slug, defaultLocale || "en-US", defaultCurrency || "USD", brandPositioning || null, JSON.stringify(brandGuidelines || {}));
      res.status(201).json({ id, name, slug });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.delete("/brands/:id", (req, res) => {
    try {
      db.prepare("DELETE FROM brands WHERE id = ?").run(req.params.id);
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // ── Campaigns ───────────────────────────────────────────────────

  router.get("/campaigns", (_req, res) => {
    try {
      const rows = db.prepare("SELECT * FROM campaigns ORDER BY created_at DESC").all() as any[];
      res.json(rows.map((r: any) => ({ ...r, metadata: JSON.parse(r.metadata || "{}") })));
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.post("/campaigns", (req, res) => {
    try {
      const c = req.body;
      const id = generateId();
      db.prepare(
        `INSERT INTO campaigns (id, brand_id, product_id, name, objective, target_platform, market, locale, budget, currency, start_at, end_at, offer_summary, cta_type, metadata)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(id, c.brandId, c.productId || null, c.name, c.objective, c.targetPlatform || null, c.market || null, c.locale || "en-US", c.budget || null, c.currency || null, c.startAt || null, c.endAt || null, c.offerSummary || null, c.ctaType || null, JSON.stringify(c.metadata || {}));
      res.status(201).json({ id, ...c });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.delete("/campaigns/:id", (req, res) => {
    try {
      db.prepare("DELETE FROM campaigns WHERE id = ?").run(req.params.id);
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // ── Audience Segments ───────────────────────────────────────────

  router.get("/audience-segments", (_req, res) => {
    try {
      const rows = db.prepare("SELECT * FROM audience_segments ORDER BY name").all() as any[];
      res.json(rows.map((r: any) => ({
        ...r,
        platformPreferences: JSON.parse(r.platform_preferences || "[]"),
        motivations: JSON.parse(r.motivations || "[]"),
        objections: JSON.parse(r.objections || "[]"),
      })));
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.post("/audience-segments", (req, res) => {
    try {
      const a = req.body;
      const id = generateId();
      db.prepare(
        `INSERT INTO audience_segments (id, brand_id, code, name, age_range, region, platform_preferences, motivations, objections)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(id, a.brandId || null, a.code, a.name, a.ageRange || null, a.region || null, JSON.stringify(a.platformPreferences || []), JSON.stringify(a.motivations || []), JSON.stringify(a.objections || []));
      res.status(201).json({ id, ...a });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  return router;
}
