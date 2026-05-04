import express from "express";
import path from "path";
import dotenv from "dotenv";
import { initDatabase } from "./shared/db/index.js";
import { initVertexAI } from "./shared/ai/vertexai.js";
// Bounded-context modules
import { createCatalogRouter } from "./modules/catalog/routes.js";
import { createCampaignsRouter } from "./modules/campaigns/routes.js";
import { createPersonasRouter } from "./modules/personas/routes.js";
import { createPlaybooksRouter } from "./modules/playbooks/routes.js";
import { createAssetsRouter } from "./modules/assets/routes.js";
import { createCreativeProjectsRouter } from "./modules/creative-projects/routes.js";
import { createGenerationRouter } from "./modules/generation/routes.js";
import { createReviewsRouter } from "./modules/reviews/routes.js";
import { createPublishingRouter } from "./modules/publishing/routes.js";
import { createAnalyticsRouter } from "./modules/analytics/routes.js";
import { createStrategyRouter } from "./modules/strategy/routes.js";

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '50mb' }));

  // Initialize database (v2 schema)
  // In production, default to /app/data/ for Docker volume persistence
  const dbPath = process.env.DATABASE_PATH ||
    (process.env.NODE_ENV === 'production'
      ? path.join(process.cwd(), 'data', 'database.sqlite')
      : path.join(process.cwd(), 'database.sqlite'));
  const db = initDatabase(dbPath);

  // Initialize Vertex AI
  const { ai, project, location } = initVertexAI();

  // Mount bounded-context routers
  app.use("/api", createCatalogRouter(db));
  app.use("/api", createCampaignsRouter(db));
  app.use("/api", createPersonasRouter(db));
  app.use("/api", createPlaybooksRouter(db));
  app.use("/api", createAssetsRouter(db));
  app.use("/api", createCreativeProjectsRouter(db));
  app.use("/api", createGenerationRouter({ ai, project, location, db }));
  app.use("/api", createReviewsRouter(db));
  app.use("/api", createPublishingRouter(db));
  app.use("/api", createAnalyticsRouter(db));
  app.use("/api", createStrategyRouter({ db, ai }));

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
