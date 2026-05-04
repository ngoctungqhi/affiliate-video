import { Router } from "express";
import type { DatabaseSync } from "node:sqlite";
import { generateId } from "../../shared/db/index.js";

export function createCatalogRouter(db: DatabaseSync): Router {
  const router = Router();

  // ── Product Categories ──────────────────────────────────────────

  router.get("/product-categories", (_req, res) => {
    try {
      const rows = db.prepare("SELECT * FROM product_categories ORDER BY name").all() as any[];
      res.json(rows);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.post("/product-categories", (req, res) => {
    try {
      const { code, name, parentCategoryId, reviewMode, description } = req.body;
      const id = generateId();
      db.prepare(
        `INSERT INTO product_categories (id, code, name, parent_category_id, review_mode, description)
         VALUES (?, ?, ?, ?, ?, ?)`
      ).run(id, code, name, parentCategoryId || null, reviewMode || "standard", description || null);
      res.status(201).json({ id, code, name });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.delete("/product-categories/:id", (req, res) => {
    try {
      db.prepare("DELETE FROM product_categories WHERE id = ?").run(req.params.id);
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // ── Compliance Profiles ─────────────────────────────────────────

  router.get("/compliance-profiles", (_req, res) => {
    try {
      const rows = db.prepare("SELECT * FROM compliance_profiles ORDER BY name").all() as any[];
      res.json(rows.map((r: any) => ({
        ...r,
        allowedClaimTypes: JSON.parse(r.allowed_claim_types || "[]"),
        blockedTerms: JSON.parse(r.blocked_terms || "[]"),
        requiredDisclaimers: JSON.parse(r.required_disclaimers || "[]"),
      })));
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.post("/compliance-profiles", (req, res) => {
    try {
      const { code, name, reviewMode, allowedClaimTypes, blockedTerms, requiredDisclaimers } = req.body;
      const id = generateId();
      db.prepare(
        `INSERT INTO compliance_profiles (id, code, name, review_mode, allowed_claim_types, blocked_terms, required_disclaimers)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      ).run(id, code, name, reviewMode, JSON.stringify(allowedClaimTypes || []), JSON.stringify(blockedTerms || []), JSON.stringify(requiredDisclaimers || []));
      res.status(201).json({ id, code, name });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // ── Products ────────────────────────────────────────────────────

  router.get("/products", (_req, res) => {
    try {
      const rows = db.prepare("SELECT * FROM products ORDER BY created_at DESC").all() as any[];
      res.json(rows.map((r: any) => ({
        ...r,
        keyBenefits: JSON.parse(r.key_benefits || "[]"),
        keyFeatures: JSON.parse(r.key_features || "[]"),
        objections: JSON.parse(r.objections || "[]"),
        metadata: JSON.parse(r.metadata || "{}"),
      })));
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.post("/products", (req, res) => {
    try {
      const p = req.body;
      const id = generateId();
      db.prepare(
        `INSERT INTO products (id, brand_id, category_id, compliance_profile_id, name, slug, description, brand_positioning, price_tier, key_benefits, key_features, objections, metadata)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(id, p.brandId, p.categoryId, p.complianceProfileId || null, p.name, p.slug, p.description || null, p.brandPositioning || null, p.priceTier || null, JSON.stringify(p.keyBenefits || []), JSON.stringify(p.keyFeatures || []), JSON.stringify(p.objections || []), JSON.stringify(p.metadata || {}));
      res.status(201).json({ id, ...p });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.delete("/products/:id", (req, res) => {
    try {
      db.prepare("DELETE FROM products WHERE id = ?").run(req.params.id);
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  return router;
}
