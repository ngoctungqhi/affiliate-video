import { Router } from "express";
import type { DatabaseSync } from "node:sqlite";
import { generateId } from "../../shared/db/index.js";

export function createAnalyticsRouter(db: DatabaseSync): Router {
  const router = Router();
  const hasTable = (tableName: string) =>
    !!db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?").get(tableName);

  // ── Performance Records ─────────────────────────────────────────

  router.post("/performance-records", (req, res) => {
    try {
      const r = req.body;
      const id = generateId();
      db.prepare(
        `INSERT INTO performance_records (id, creative_project_id, export_id, experiment_id, platform, metric_date, impressions, views, clicks, add_to_cart, conversions, spend, revenue, metrics)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(id, r.creativeProjectId || null, r.exportId || null, r.experimentId || null, r.platform, r.metricDate, r.impressions || 0, r.views || 0, r.clicks || 0, r.addToCart || 0, r.conversions || 0, r.spend || null, r.revenue || null, JSON.stringify(r.metrics || {}));
      res.status(201).json({ id });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.get("/creative-projects/:id/performance", (req, res) => {
    try {
      const rows = db.prepare(
        "SELECT * FROM performance_records WHERE creative_project_id = ? ORDER BY metric_date DESC"
      ).all(req.params.id) as any[];
      res.json(rows.map((r: any) => ({
        ...r,
        metrics: JSON.parse(r.metrics || "{}"),
      })));
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // ── Experiments ─────────────────────────────────────────────────

  router.get("/experiments", (_req, res) => {
    try {
      const rows = db.prepare("SELECT * FROM experiments ORDER BY created_at DESC").all();
      res.json(rows);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.post("/experiments", (req, res) => {
    try {
      const e = req.body;
      const id = generateId();
      db.prepare(
        `INSERT INTO experiments (id, campaign_id, creative_project_id, experiment_name, hypothesis, variable_scope)
         VALUES (?, ?, ?, ?, ?, ?)`
      ).run(id, e.campaignId || null, e.creativeProjectId || null, e.experimentName, e.hypothesis || null, e.variableScope || null);
      res.status(201).json({ id, experimentName: e.experimentName });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // ── Experiment Variants ─────────────────────────────────────────

  router.get("/experiments/:id/variants", (req, res) => {
    try {
      if (!hasTable("experiment_variants")) {
        return res.json([]);
      }
      const rows = db.prepare(
        "SELECT * FROM experiment_variants WHERE experiment_id = ? ORDER BY created_at"
      ).all(req.params.id) as any[];
      res.json(rows.map((r: any) => ({
        id: r.id,
        experimentId: r.experiment_id,
        variantLabel: r.variant_label,
        creativeProjectId: r.creative_project_id,
        variableValue: r.variable_value,
        trafficWeight: r.traffic_weight,
      })));
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.post("/experiments/:id/variants", (req, res) => {
    try {
      if (!hasTable("experiment_variants")) {
        return res.status(501).json({ error: "experiment_variants table is not available yet" });
      }
      const v = req.body;
      const id = generateId();
      db.prepare(
        `INSERT INTO experiment_variants (id, experiment_id, variant_label, creative_project_id, variable_value, traffic_weight)
         VALUES (?, ?, ?, ?, ?, ?)`
      ).run(id, req.params.id, v.variantLabel, v.creativeProjectId || null, v.variableValue || null, v.trafficWeight || 50);
      res.status(201).json({ id, variantLabel: v.variantLabel });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // ── Experiment Results ──────────────────────────────────────────

  router.get("/experiments/:id/results", (req, res) => {
    try {
      if (!hasTable("experiment_variants")) {
        return res.json({ experiment: null, results: [] });
      }
      const experiment = db.prepare("SELECT * FROM experiments WHERE id = ?").get(req.params.id) as any;
      if (!experiment) return res.status(404).json({ error: "Experiment not found" });

      const variants = db.prepare(
        "SELECT * FROM experiment_variants WHERE experiment_id = ?"
      ).all(req.params.id) as any[];

      const results = variants.map((v: any) => {
        const perf = db.prepare(
          `SELECT
            COALESCE(SUM(impressions), 0) as impressions,
            COALESCE(SUM(views), 0) as views,
            COALESCE(SUM(clicks), 0) as clicks,
            COALESCE(SUM(conversions), 0) as conversions,
            COALESCE(SUM(revenue), 0) as revenue,
            COALESCE(SUM(spend), 0) as spend
          FROM performance_records
          WHERE creative_project_id = ? AND experiment_id = ?`
        ).get(v.creative_project_id, experiment.id) as any;

        return {
          variantId: v.id,
          variantLabel: v.variant_label,
          trafficWeight: v.traffic_weight,
          ...perf,
          ctr: perf.impressions > 0 ? ((perf.clicks / perf.impressions) * 100).toFixed(2) : 0,
          conversionRate: perf.clicks > 0 ? ((perf.conversions / perf.clicks) * 100).toFixed(2) : 0,
          roas: perf.spend > 0 ? (perf.revenue / perf.spend).toFixed(2) : 0,
        };
      });

      res.json({ experiment: { id: experiment.id, name: experiment.experiment_name, hypothesis: experiment.hypothesis, status: experiment.status }, results });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // ── Update Experiment Status ────────────────────────────────────

  router.put("/experiments/:id/status", (req, res) => {
    try {
      const { status } = req.body;
      const validStatuses = ["draft", "running", "paused", "completed", "archived"];
      if (!validStatuses.includes(status)) return res.status(400).json({ error: "Invalid status" });

      db.prepare("UPDATE experiments SET status = ? WHERE id = ?").run(status, req.params.id);
      res.json({ success: true, status });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // ── Dashboard Summary ───────────────────────────────────────────

  router.get("/analytics/dashboard", (_req, res) => {
    try {
      // Project counts by status
      const statusCounts = db.prepare(
        "SELECT status, COUNT(*) as count FROM creative_projects GROUP BY status"
      ).all() as any[];

      // Total performance metrics
      const totals = db.prepare(
        `SELECT
          COALESCE(SUM(impressions), 0) as totalImpressions,
          COALESCE(SUM(views), 0) as totalViews,
          COALESCE(SUM(clicks), 0) as totalClicks,
          COALESCE(SUM(conversions), 0) as totalConversions,
          COALESCE(SUM(revenue), 0) as totalRevenue,
          COALESCE(SUM(spend), 0) as totalSpend
        FROM performance_records`
      ).get() as any;

      // Top performing projects
      const topProjects = db.prepare(
        `SELECT cp.id, cp.name AS title, cp.status,
          COALESCE(SUM(pr.views), 0) as totalViews,
          COALESCE(SUM(pr.conversions), 0) as totalConversions,
          COALESCE(SUM(pr.revenue), 0) as totalRevenue
        FROM creative_projects cp
        LEFT JOIN performance_records pr ON pr.creative_project_id = cp.id
        GROUP BY cp.id
        ORDER BY totalRevenue DESC
        LIMIT 10`
      ).all() as any[];

      // Recent projects
      const recentProjects = db.prepare(
        "SELECT id, name AS title, status, created_at, updated_at FROM creative_projects ORDER BY updated_at DESC LIMIT 5"
      ).all() as any[];

      // Category performance
      const categoryPerf = db.prepare(
        `SELECT pc.name as categoryName, pc.code,
          COUNT(DISTINCT cp.id) as projectCount,
          COALESCE(SUM(pr.views), 0) as totalViews,
          COALESCE(SUM(pr.conversions), 0) as totalConversions
        FROM product_categories pc
        LEFT JOIN creative_briefs cb ON cb.product_category_id = pc.id
        LEFT JOIN creative_projects cp ON cp.id = cb.creative_project_id
        LEFT JOIN performance_records pr ON pr.creative_project_id = cp.id
        GROUP BY pc.id
        ORDER BY totalViews DESC`
      ).all() as any[];

      // Active experiments
      const experiments = db.prepare(
        "SELECT * FROM experiments WHERE status != 'archived' ORDER BY created_at DESC LIMIT 5"
      ).all() as any[];

      res.json({
        statusCounts: Object.fromEntries(statusCounts.map((s: any) => [s.status, s.count])),
        totals,
        topProjects,
        recentProjects,
        categoryPerformance: categoryPerf,
        activeExperiments: experiments,
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // ── Project Ranking ─────────────────────────────────────────────

  router.get("/analytics/rankings", (req, res) => {
    try {
      const sortBy = (req.query.sortBy as string) || "revenue";
      const validSorts: Record<string, string> = {
        revenue: "totalRevenue",
        views: "totalViews",
        conversions: "totalConversions",
        ctr: "ctr",
      };
      const orderCol = validSorts[sortBy] || "totalRevenue";

      const rankings = db.prepare(
        `SELECT cp.id, cp.name AS title, cp.status, cp.created_at,
          COALESCE(SUM(pr.impressions), 0) as totalImpressions,
          COALESCE(SUM(pr.views), 0) as totalViews,
          COALESCE(SUM(pr.clicks), 0) as totalClicks,
          COALESCE(SUM(pr.conversions), 0) as totalConversions,
          COALESCE(SUM(pr.revenue), 0) as totalRevenue,
          COALESCE(SUM(pr.spend), 0) as totalSpend,
          CASE WHEN COALESCE(SUM(pr.impressions), 0) > 0
            THEN ROUND(CAST(SUM(pr.clicks) AS REAL) / SUM(pr.impressions) * 100, 2)
            ELSE 0 END as ctr,
          CASE WHEN COALESCE(SUM(pr.spend), 0) > 0
            THEN ROUND(CAST(SUM(pr.revenue) AS REAL) / SUM(pr.spend), 2)
            ELSE 0 END as roas
        FROM creative_projects cp
        LEFT JOIN performance_records pr ON pr.creative_project_id = cp.id
        GROUP BY cp.id
        ORDER BY ${orderCol} DESC
        LIMIT 50`
      ).all() as any[];

      res.json({ rankings, sortBy });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  return router;
}
