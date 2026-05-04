import { Router } from "express";
import type { DatabaseSync } from "node:sqlite";
import { generateId } from "../../shared/db/index.js";

export function createPlaybooksRouter(db: DatabaseSync): Router {
  const router = Router();

  // ── Vertical Playbooks ──────────────────────────────────────────

  router.get("/vertical-playbooks", (_req, res) => {
    try {
      const rows = db.prepare("SELECT * FROM vertical_playbooks ORDER BY name").all() as any[];
      res.json(rows.map((r: any) => ({ ...r, strategyConfig: JSON.parse(r.strategy_config || "{}") })));
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.post("/vertical-playbooks", (req, res) => {
    try {
      const p = req.body;
      const id = generateId();
      db.prepare(
        `INSERT INTO vertical_playbooks (id, code, name, category_id, objective, description, default_review_mode, strategy_config)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(id, p.code, p.name, p.categoryId || null, p.objective || null, p.description || null, p.defaultReviewMode || "standard", JSON.stringify(p.strategyConfig || {}));
      res.status(201).json({ id, ...p });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.delete("/vertical-playbooks/:id", (req, res) => {
    try {
      db.prepare("DELETE FROM vertical_playbooks WHERE id = ?").run(req.params.id);
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // ── Format Templates ────────────────────────────────────────────

  router.get("/format-templates", (req, res) => {
    try {
      const { playbookId } = req.query;
      let rows;
      if (playbookId) {
        rows = db.prepare("SELECT * FROM format_templates WHERE playbook_id = ? ORDER BY name").all(playbookId as string) as any[];
      } else {
        rows = db.prepare("SELECT * FROM format_templates ORDER BY name").all() as any[];
      }
      res.json(rows.map((r: any) => ({ ...r, templateConfig: JSON.parse(r.template_config || "{}") })));
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.post("/format-templates", (req, res) => {
    try {
      const t = req.body;
      const id = generateId();
      db.prepare(
        `INSERT INTO format_templates (id, playbook_id, code, name, content_format, recommended_duration_seconds, hook_pattern, cta_framework, tone_of_voice, template_config)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(id, t.playbookId, t.code, t.name, t.contentFormat, t.recommendedDurationSeconds || null, t.hookPattern || null, t.ctaFramework || null, t.toneOfVoice || null, JSON.stringify(t.templateConfig || {}));
      res.status(201).json({ id, ...t });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // ── Template Steps ──────────────────────────────────────────────

  router.get("/template-steps", (req, res) => {
    try {
      const { templateId } = req.query;
      let rows;
      if (templateId) {
        rows = db.prepare("SELECT * FROM template_steps WHERE template_id = ? ORDER BY step_order").all(templateId as string) as any[];
      } else {
        rows = db.prepare("SELECT * FROM template_steps ORDER BY step_order").all() as any[];
      }
      res.json(rows.map((r: any) => ({ ...r, requiredProofTypes: JSON.parse(r.required_proof_types || "[]") })));
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  return router;
}
