import { Router } from "express";
import type { DatabaseSync } from "node:sqlite";
import { generateId } from "../../shared/db/index.js";

export function createReviewsRouter(db: DatabaseSync): Router {
  const router = Router();
  const normalizeReviewType = (reviewType: string) => {
    switch (reviewType) {
      case "brand":
        return "brand_review";
      case "compliance":
        return "compliance_review";
      default:
        return reviewType;
    }
  };

  router.get("/creative-projects/:id/reviews", (req, res) => {
    try {
      const rows = db.prepare(
        "SELECT * FROM review_jobs WHERE creative_project_id = ? ORDER BY created_at DESC"
      ).all(req.params.id) as any[];
      res.json(rows.map((r: any) => ({
        id: r.id,
        creativeProjectId: r.creative_project_id,
        scenePlanId: r.scene_plan_id,
        reviewType: r.review_type,
        decision: r.decision,
        reviewerActor: r.reviewer_actor,
        notes: r.notes,
        requiredChanges: JSON.parse(r.required_changes || "[]"),
        reviewedAssetIds: JSON.parse(r.reviewed_asset_ids || "[]"),
        createdAt: r.created_at,
        decidedAt: r.decided_at,
      })));
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.post("/creative-projects/:id/reviews", (req, res) => {
    try {
      const projectId = req.params.id;
      const r = req.body;
      const id = generateId();
      const reviewType = normalizeReviewType(r.reviewType);
      db.prepare(
        `INSERT INTO review_jobs (id, creative_project_id, scene_plan_id, review_type, reviewer_actor)
         VALUES (?, ?, ?, ?, ?)`
      ).run(id, projectId, r.scenePlanId || null, reviewType, r.reviewerActor || null);

      // Update project status to in_review
      db.prepare(
        "UPDATE creative_projects SET status = 'in_review', updated_at = datetime('now') WHERE id = ?"
      ).run(projectId);

      res.status(201).json({ id, reviewType, decision: "pending" });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.post("/review-jobs/:id/approve", (req, res) => {
    try {
      const { id } = req.params;
      const { notes } = req.body;
      db.prepare(
        `UPDATE review_jobs SET decision = 'approved', notes = ?, decided_at = datetime('now') WHERE id = ?`
      ).run(notes || null, id);

      // Check if all reviews for this project are approved
      const job = db.prepare("SELECT creative_project_id FROM review_jobs WHERE id = ?").get(id) as any;
      if (job) {
        const pending = db.prepare(
          "SELECT COUNT(*) as cnt FROM review_jobs WHERE creative_project_id = ? AND decision IN ('pending', 'needs_changes')"
        ).get(job.creative_project_id) as any;
        if (pending.cnt === 0) {
          db.prepare(
            "UPDATE creative_projects SET status = 'approved', approved_at = datetime('now'), updated_at = datetime('now') WHERE id = ?"
          ).run(job.creative_project_id);
        }
      }

      res.json({ success: true, decision: "approved" });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.post("/review-jobs/:id/reject", (req, res) => {
    try {
      const { id } = req.params;
      const { notes, requiredChanges } = req.body;
      db.prepare(
        `UPDATE review_jobs SET decision = 'rejected', notes = ?, required_changes = ?, decided_at = datetime('now') WHERE id = ?`
      ).run(notes || null, JSON.stringify(requiredChanges || []), id);

      const job = db.prepare("SELECT creative_project_id FROM review_jobs WHERE id = ?").get(id) as any;
      if (job) {
        db.prepare(
          "UPDATE creative_projects SET status = 'needs_revision', updated_at = datetime('now') WHERE id = ?"
        ).run(job.creative_project_id);
      }

      res.json({ success: true, decision: "rejected" });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // ── Submit for Review (auto-bundle) ─────────────────────────────

  router.post("/creative-projects/:id/submit-for-review", (req, res) => {
    try {
      const projectId = req.params.id;
      const project = db.prepare("SELECT * FROM creative_projects WHERE id = ?").get(projectId) as any;
      if (!project) return res.status(404).json({ error: "Project not found" });

      // Determine review mode from compliance profile
      let reviewMode = 'standard';
      if (project.compliance_profile_id) {
        const profile = db.prepare("SELECT * FROM compliance_profiles WHERE id = ?").get(project.compliance_profile_id) as any;
        if (profile) reviewMode = profile.review_mode;
      }

      // Get scene plans
      const scenePlans = db.prepare(
        "SELECT * FROM scene_plans WHERE creative_project_id = ? ORDER BY scene_order"
      ).all(projectId) as any[];

      // Create review jobs based on review mode
      const reviewJobs: any[] = [];

      if (reviewMode === 'light') {
        // Single project-level review
        const id = generateId();
        db.prepare(
          `INSERT INTO review_jobs (id, creative_project_id, review_type, reviewer_actor, decision)
           VALUES (?, ?, 'compliance_review', 'auto', 'pending')`
        ).run(id, projectId);
        reviewJobs.push({ id, reviewType: 'compliance_review', level: 'project' });
      } else if (reviewMode === 'strict') {
        // Per-scene compliance review + project-level brand review
        for (const sp of scenePlans) {
          const id = generateId();
          db.prepare(
            `INSERT INTO review_jobs (id, creative_project_id, scene_plan_id, review_type, reviewer_actor, decision)
             VALUES (?, ?, ?, 'compliance_review', 'auto', 'pending')`
          ).run(id, projectId, sp.id);
          reviewJobs.push({ id, reviewType: 'compliance_review', scenePlanId: sp.id, level: 'scene' });
        }
        const brandReviewId = generateId();
        db.prepare(
          `INSERT INTO review_jobs (id, creative_project_id, review_type, reviewer_actor, decision)
           VALUES (?, ?, 'brand_review', 'manual', 'pending')`
        ).run(brandReviewId, projectId);
        reviewJobs.push({ id: brandReviewId, reviewType: 'brand_review', level: 'project' });
      } else {
        // Standard: project-level compliance + brand review
        const compId = generateId();
        db.prepare(
          `INSERT INTO review_jobs (id, creative_project_id, review_type, reviewer_actor, decision)
           VALUES (?, ?, 'compliance_review', 'auto', 'pending')`
        ).run(compId, projectId);
        reviewJobs.push({ id: compId, reviewType: 'compliance_review', level: 'project' });

        const brandId = generateId();
        db.prepare(
          `INSERT INTO review_jobs (id, creative_project_id, review_type, reviewer_actor, decision)
           VALUES (?, ?, 'brand_review', 'manual', 'pending')`
        ).run(brandId, projectId);
        reviewJobs.push({ id: brandId, reviewType: 'brand_review', level: 'project' });
      }

      // Update project status
      db.prepare(
        "UPDATE creative_projects SET status = 'in_review', updated_at = datetime('now') WHERE id = ?"
      ).run(projectId);

      res.json({ status: 'in_review', reviewMode, reviewJobs });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  return router;
}
