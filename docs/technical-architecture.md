# Technical Architecture and Database Design v2

## 1. Goal

This document turns the business architecture into a buildable technical design for a multi-vertical affiliate video platform.

It is designed to replace the current prototype shape:

- single `projects` table
- single `assets` table
- single `influencers` table
- direct request-to-model generation flow

With a production-ready architecture that supports:

- category-aware strategy
- creator persona management
- structured asset metadata
- scene-level production pipeline
- compliance review
- performance feedback

## 2. Technical Principles

1. Keep strategy separate from generation.
2. Keep metadata in relational storage, media in object storage.
3. Keep long-running generation tasks asynchronous.
4. Keep category logic in templates and rules, not hardcoded prompts.
5. Keep project state explicit and queryable.
6. Keep every generated artifact traceable to its input brief, template, and persona.

## 3. Target Runtime Architecture

```mermaid
flowchart LR
    UI[React App] --> API[API Gateway / BFF]
    API --> Strategy[Strategy Service]
    API --> Project[Project Service]
    API --> Asset[Asset Service]
    API --> Persona[Persona Service]
    API --> Template[Playbook Service]
    API --> Review[Review Service]
    API --> Publish[Publishing Service]

    Strategy --> DB[(PostgreSQL)]
    Project --> DB
    Asset --> DB
    Persona --> DB
    Template --> DB
    Review --> DB
    Publish --> DB

    Asset --> OBJ[(Object Storage)]
    Project --> Queue[(Job Queue)]
    Review --> Queue

    Queue --> Orchestrator[Generation Orchestrator]
    Orchestrator --> Image[Image Adapter]
    Orchestrator --> Video[Video Adapter]
    Orchestrator --> Voice[Voice Adapter]
    Orchestrator --> Caption[Caption Adapter]

    Orchestrator --> OBJ
    Orchestrator --> DB

    Publish --> Analytics[Analytics Service]
    Analytics --> DB
```

## 4. Deployment Recommendation

### Production

- `Frontend`: React SPA
- `Backend API`: Node.js / TypeScript
- `Primary DB`: PostgreSQL
- `Queue`: Redis-based queue or managed queue
- `Media storage`: S3-compatible object storage
- `CDN`: optional but recommended for generated assets
- `Analytics sink`: relational first, warehouse later

### Local development

- keep Node.js backend
- keep the React frontend
- allow SQLite as a local compatibility layer only for rapid dev
- treat PostgreSQL schema as the source of truth

## 5. Bounded Contexts

The future codebase should be organized into the following backend contexts.

### 5.1 Catalog context
Owns product truth and compliance metadata.

Tables:

- `product_categories`
- `products`
- `product_skus`
- `product_claims`
- `product_proof_points`
- `compliance_profiles`
- `compliance_rules`

### 5.2 Campaign context
Owns commercial setup.

Tables:

- `brands`
- `campaigns`
- `audience_segments`
- `campaign_audiences`

### 5.3 Persona context
Owns creator personas and voice profiles.

Tables:

- `creator_personas`
- `voice_profiles`
- `persona_category_fit`

### 5.4 Playbook context
Owns reusable strategy and format templates.

Tables:

- `vertical_playbooks`
- `format_templates`
- `template_steps`
- `template_category_bindings`

### 5.5 Production context
Owns creative projects, scene planning, and render jobs.

Tables:

- `creative_projects`
- `creative_briefs`
- `project_products`
- `project_personas`
- `scene_plans`
- `project_assets`
- `render_jobs`

### 5.6 Asset context
Owns asset metadata, collections, and proof linkage.

Tables:

- `assets`
- `asset_collections`
- `asset_collection_items`

### 5.7 Review and publishing context
Owns approval flow and exports.

Tables:

- `review_jobs`
- `publishing_packages`
- `exports`

### 5.8 Optimization context
Owns experiments and performance data.

Tables:

- `experiments`
- `performance_records`

## 6. End-to-End Request Flow

### 6.1 Project creation

1. UI creates a `creative_project`
2. UI submits a `creative_brief`
3. Strategy service resolves:
   - category
   - playbook
   - template
   - persona
   - compliance profile
4. Project state moves to `strategy_ready`

### 6.2 Planning

1. Planning engine creates `scene_plans`
2. Asset service suggests candidate assets
3. Operator edits scenes if needed
4. Project state moves to `planned`

### 6.3 Generation

1. UI requests generation
2. API creates `render_jobs`
3. Jobs go to queue
4. Orchestrator calls model adapters
5. Generated files are written to object storage
6. Asset metadata and output URLs are written back to DB
7. Project state moves to `generated`

### 6.4 Review

1. Review service creates brand and compliance review jobs
2. Reviewer approves or rejects artifacts
3. Rejected scenes create regeneration tasks
4. Project state moves to `approved` when all required reviews pass

### 6.5 Publish

1. Publishing package is built per platform
2. Platform exports are created
3. Tracking IDs are attached
4. Performance records begin ingestion

## 7. Project State Machine

```mermaid
stateDiagram-v2
    [*] --> draft
    draft --> strategy_ready
    strategy_ready --> planned
    planned --> generating
    generating --> generated
    generated --> in_review
    in_review --> approved
    in_review --> needs_revision
    needs_revision --> planned
    approved --> published
    published --> archived
```

Recommended project statuses:

- `draft`
- `strategy_ready`
- `planned`
- `generating`
- `generated`
- `in_review`
- `needs_revision`
- `approved`
- `published`
- `archived`

## 8. Storage Strategy

### Relational DB stores

- campaign metadata
- product metadata
- category metadata
- template metadata
- persona metadata
- scene plans
- job state
- approvals
- performance metrics

### Object storage stores

- product images
- persona images
- storyboard frames
- scene video clips
- voice tracks
- thumbnails
- final exports

### Why

The current prototype stores large media payloads as base64 strings in SQLite. That is acceptable for a prototype, but it will not scale operationally or financially.

## 9. API Surface Recommendation

### Strategy APIs

- `POST /api/creative-projects`
- `POST /api/creative-projects/:id/brief`
- `POST /api/creative-projects/:id/resolve-strategy`
- `GET /api/creative-projects/:id/strategy`

### Planning APIs

- `POST /api/creative-projects/:id/scene-plans/generate`
- `PUT /api/scene-plans/:id`
- `POST /api/creative-projects/:id/assets/suggest`

### Generation APIs

- `POST /api/creative-projects/:id/render`
- `POST /api/scene-plans/:id/render-frame`
- `POST /api/scene-plans/:id/render-clip`
- `GET /api/render-jobs/:id`

### Review APIs

- `POST /api/creative-projects/:id/reviews`
- `POST /api/review-jobs/:id/approve`
- `POST /api/review-jobs/:id/reject`

### Publishing APIs

- `POST /api/creative-projects/:id/publish-packages`
- `POST /api/publishing-packages/:id/exports`

### Optimization APIs

- `POST /api/performance-records`
- `GET /api/creative-projects/:id/performance`

## 10. Suggested Backend Module Layout

```text
server/
  modules/
    catalog/
      routes.ts
      service.ts
      repository.ts
      validators.ts
    campaigns/
    personas/
    playbooks/
    assets/
    creative-projects/
    generation/
    reviews/
    publishing/
    analytics/
  shared/
    db/
    queue/
    storage/
    auth/
    types/
    utils/
```

## 11. Recommended Prompting Boundary

Do not let UI components define final prompts directly.

Instead:

- UI selects strategy and inputs business brief
- backend composes prompts from:
  - product metadata
  - template metadata
  - persona metadata
  - compliance rules
  - scene objective

This prevents business logic from being duplicated in frontend code.

## 12. Template Resolution Logic

When a brief is submitted, the strategy service should resolve:

```text
category
-> compliance profile
-> candidate playbooks
-> candidate formats
-> candidate personas
-> selected template bundle
-> scene blueprint
```

The output should be stored as a `creative_brief` plus resolved template IDs so later generations are reproducible.

## 13. Review Architecture

Each review should be explicit and stored.

Recommended review types:

- `brand_review`
- `compliance_review`
- `creative_review`
- `final_approval`

Each review job should capture:

- reviewer type
- scope
- decision
- reason
- required changes
- reviewed artifact IDs

## 14. Performance and Experimentation Design

Performance should not live only at the final-video level.

Track results at:

- project
- export
- platform
- template
- persona
- product category
- hook type

This enables future automation such as:

- recommended playbook by category
- recommended persona by audience
- recommended hook by objective

## 15. Migration Path from Current Repo

### Current tables

- `projects`
- `assets`
- `influencers`

### Mapping to v2

`projects` becomes:

- `creative_projects`
- `creative_briefs`
- `scene_plans`
- `publishing_packages`

`assets` becomes:

- `assets`
- `asset_collections`
- `project_assets`

`influencers` becomes:

- `creator_personas`
- `voice_profiles`

### Suggested migration order

1. Add new schema side by side
2. Backfill categories, personas, and briefs
3. Move media payloads to object storage
4. Change read path to v2 tables
5. Remove legacy direct-media fields from old tables

## 16. Short-Term Build Sequence

If the team wants the fastest path from prototype to scalable architecture, build in this order:

1. `creative_projects` + `creative_briefs`
2. `creator_personas` + `voice_profiles`
3. `vertical_playbooks` + `format_templates`
4. `scene_plans`
5. `render_jobs`
6. `review_jobs`
7. object storage integration
8. `publishing_packages` and `performance_records`

## 17. Decision Summary

The technical design should lock in these decisions:

1. PostgreSQL is the production source of truth.
2. Object storage replaces base64-in-database media persistence.
3. Generation is async and job-based.
4. Business rules live in templates and metadata services.
5. Scene plan is the core production object.
6. Review and performance are first-class entities, not afterthoughts.

## 18. Files in This Design Package

- [business-architecture.md](/C:/Users/TungVN/Desktop/Projects/affiliate-video-ai-architect/docs/business-architecture.md)
- [technical-architecture.md](/C:/Users/TungVN/Desktop/Projects/affiliate-video-ai-architect/docs/technical-architecture.md)
- [schema-v2.sql](/C:/Users/TungVN/Desktop/Projects/affiliate-video-ai-architect/docs/schema-v2.sql)
