# Business Architecture for Multi-Vertical Affiliate Video Platform

## 1. North Star

### Product mission
Build an operating system for affiliate video creation that helps teams produce high-converting videos across many product categories, not just generate one-off AI clips.

### Business goal
Turn a lightweight product brief into category-appropriate, platform-appropriate, compliant, and reusable affiliate video assets at scale.

### Core outcome
Move from:

- `AI video generator`

To:

- `Affiliate content planning + production + reuse + optimization platform`

## 2. Business Problem to Solve

The current product is strong at generating an output quickly, but weak at encoding business logic.

Today, most workflows assume:

- one generic 30-second review format
- one generic social-commerce audience
- one shared visual-style picker
- one shared script logic across all product types

This works for prototypes and simple UGC-like videos, but breaks down when the business needs:

- different review styles by category
- different creator personas by audience segment
- different compliance rules by industry
- different story structures by product positioning
- content reuse across many campaigns and SKUs

## 3. Target Business Architecture

### Operating model

```mermaid
flowchart LR
    A[Merchant or Brand Team] --> B[Campaign Brief]
    B --> C[Strategy Engine]
    C --> D[Content Playbook Engine]
    D --> E[Creative Planning Engine]
    E --> F[Asset and Persona Matching]
    F --> G[Scene Generation Pipeline]
    G --> H[QA and Compliance Gate]
    H --> I[Publishing Package]
    I --> J[Performance Feedback Loop]
    J --> C
```

### New business layers

The future system should be organized into 6 business layers:

1. `Business Intake Layer`
Captures campaign goals, product category, audience, offer, platform, positioning, constraints, and claims.

2. `Strategy Layer`
Decides the right content format, creator persona, review angle, CTA pattern, and proof structure.

3. `Creative Planning Layer`
Builds the script blueprint, shot list, scene objectives, hooks, proof moments, and conversion moments.

4. `Production Layer`
Generates scene images, clips, voice, captions, thumbnails, and final assembly.

5. `Governance Layer`
Checks compliance, brand fit, risk language, and quality standards before publish.

6. `Performance Learning Layer`
Feeds CTR, CVR, watch time, retention, and winning patterns back into templates and prompts.

## 4. Business Domains

The product should be redesigned around the following domains.

### 4.1 Campaign domain
Represents the commercial objective.

Main entities:

- `Campaign`
- `CampaignBrief`
- `Offer`
- `TargetAudience`
- `PlatformPlan`
- `SuccessMetric`

Key fields:

- campaign objective
- launch window
- channel mix
- price tier
- promo type
- CTA type
- target KPI

### 4.2 Product intelligence domain
Represents product truth and category logic.

Main entities:

- `Product`
- `SKU`
- `ProductCategory`
- `Claim`
- `ProofPoint`
- `UsageContext`
- `ComplianceRule`

Key fields:

- category
- subcategory
- benefits
- features
- objections
- forbidden claims
- evidence assets
- positioning

### 4.3 Creator persona domain
Represents who is presenting the product and why they are credible.

Main entities:

- `CreatorPersona`
- `InfluencerProfile`
- `VoiceProfile`
- `TrustRole`
- `AudienceFit`

Trust-role examples:

- best friend recommender
- expert reviewer
- luxury tastemaker
- practical mom
- deal hunter
- tech enthusiast
- beauty routine guide

### 4.4 Content playbook domain
Represents reusable business logic per vertical.

Main entities:

- `VerticalPlaybook`
- `FormatTemplate`
- `HookPattern`
- `StoryArc`
- `ProofPattern`
- `CTAFramework`

Examples:

- Beauty UGC testimonial
- Tech unbox and compare
- Fashion try-on review
- Home appliance problem-solution demo
- Luxury showcase
- Supplement soft-claim education

### 4.5 Asset knowledge domain
Represents reusable media and business metadata.

Main entities:

- `Asset`
- `AssetCollection`
- `BrandKit`
- `ProofAsset`
- `UsageRights`

Required metadata:

- asset type
- category
- SKU
- creator persona fit
- platform fit
- scene role
- proof type
- claim support
- risk status
- language
- region

### 4.6 Production domain
Represents generation and assembly.

Main entities:

- `CreativeBrief`
- `ScenePlan`
- `StoryboardFrame`
- `SceneClip`
- `VoiceTrack`
- `CaptionTrack`
- `Thumbnail`
- `MasterVideo`

### 4.7 Review and optimization domain
Represents control and learning.

Main entities:

- `BrandReview`
- `ComplianceReview`
- `PublishingPackage`
- `PerformanceReport`
- `Experiment`

## 5. New End-to-End Workflow

### Future workflow

```mermaid
flowchart TD
    A[Campaign Brief Intake] --> B[Category Detection or Selection]
    B --> C[Playbook Selection]
    C --> D[Persona Selection]
    D --> E[Offer and CTA Strategy]
    E --> F[Script Blueprint Generation]
    F --> G[Scene Plan and Shot Design]
    G --> H[Asset Matching]
    H --> I[Storyboard Generation]
    I --> J[Scene Video Generation]
    J --> K[Voice and Caption Layer]
    K --> L[Compliance and Brand QA]
    L --> M[Video Assembly]
    M --> N[Export by Platform]
    N --> O[Performance Tracking]
    O --> P[Template Improvement]
```

### What changes from the current workflow

Current workflow:

- input
- script
- storyboard
- video

Future workflow:

- brief
- strategy
- plan
- generate
- review
- publish
- learn

This is the key business shift. The system should no longer start at generation. It should start at strategy.

## 6. Category-Specific Content Logic

Different categories need different review structures.

### 6.1 Tech and electronics

Recommended format:

- hook around novelty or pain point
- unboxing or first impression
- spec highlight
- real use demo
- comparison or value framing
- verdict and CTA

Best persona types:

- tech enthusiast
- practical reviewer
- premium lifestyle creator

### 6.2 Beauty and skincare

Recommended format:

- pain point
- routine context
- texture or usage demo
- ingredient or benefit explanation
- realistic outcome framing
- compliant CTA

Best persona types:

- beauty routine guide
- relatable friend
- ingredient-aware reviewer

Special need:

- claim guardrails
- before-after risk handling
- soft-claim language presets

### 6.3 Fashion

Recommended format:

- first look
- try-on
- fit and material detail
- styling occasions
- comfort and confidence angle
- CTA

Best persona types:

- style curator
- everyday fashion creator
- value-focused shopper

### 6.4 Home and appliances

Recommended format:

- daily-life frustration
- product setup
- problem-solution demo
- efficiency or convenience proof
- durability or savings message
- CTA

Best persona types:

- practical household reviewer
- parent persona
- home organizer

### 6.5 Luxury and premium

Recommended format:

- atmosphere and desire
- material and craftsmanship
- exclusivity cues
- close-up detail
- status or identity framing
- soft CTA

Best persona types:

- luxury tastemaker
- elegant minimal reviewer

Special need:

- avoid over-selling language
- slower pacing
- premium art direction

### 6.6 Supplements and sensitive categories

Recommended format:

- education-first
- lifestyle context
- benefit framing with evidence boundaries
- trust and reassurance
- disclaimer
- careful CTA

Best persona types:

- calm educator
- wellness guide
- expert-like narrator

Special need:

- strict claim validation
- phrase whitelist and blacklist
- legal review hooks

## 7. New Capability Map

```mermaid
mindmap
  root((Affiliate Video Platform))
    Intake
      Product brief
      Campaign brief
      Audience selection
      Offer setup
    Strategy
      Category playbook
      Format selection
      Persona matching
      CTA strategy
    Planning
      Script blueprint
      Scene planning
      Proof planning
      Thumbnail planning
    Production
      Image generation
      Scene video generation
      Voiceover generation
      Subtitle generation
      Final assembly
    Governance
      Compliance rules
      Brand rules
      Quality checklist
      Human approval
    Optimization
      Variant testing
      KPI tracking
      Template learning
      Persona performance learning
```

## 8. Recommended Data Model Direction

### New top-level entities

- `Brand`
- `Campaign`
- `Product`
- `SKU`
- `CreatorPersona`
- `VerticalPlaybook`
- `Template`
- `Asset`
- `CreativeProject`
- `ScenePlan`
- `RenderJob`
- `ReviewJob`
- `PublishingPackage`
- `PerformanceRecord`

### Suggested hierarchy

```text
Brand
  -> Campaign
    -> Product / SKU
    -> Creative Projects
      -> Creative Brief
      -> Scene Plans
      -> Generated Assets
      -> QA Reviews
      -> Exports
```

### Minimum new fields for project-level brief

- product category
- subcategory
- brand positioning
- price tier
- target audience
- target platform
- campaign objective
- promo offer
- trust angle
- proof angle
- CTA type
- tone of voice
- compliance profile
- language
- locale

## 9. Service Architecture Recommendation

### Business service view

```mermaid
flowchart LR
    A[Intake Service] --> B[Strategy Service]
    B --> C[Playbook Service]
    B --> D[Persona Service]
    C --> E[Creative Planning Service]
    D --> E
    E --> F[Asset Matching Service]
    F --> G[Generation Orchestrator]
    G --> H[Image Model Adapter]
    G --> I[Video Model Adapter]
    G --> J[Voice and Caption Adapter]
    E --> K[Compliance Service]
    G --> K
    K --> L[Publishing Service]
    L --> M[Analytics Service]
    M --> C
    M --> D
```

### Why this shape is better

- Business rules are separated from model calls.
- Templates can evolve without rewriting production code.
- Sensitive categories can inject stricter review flows.
- Performance data can improve strategy, not just prompts.

## 10. Role-Based Workflow

### Merchant or affiliate operator

Uses the system to:

- pick campaign goal
- upload product truth
- choose market and platform
- approve generated direction
- publish or export

### Content strategist

Uses the system to:

- define playbooks by category
- create hook patterns
- define CTA frameworks
- map personas to audiences

### Creative operator

Uses the system to:

- refine scene plans
- swap assets
- regenerate shots
- approve thumbnails

### Compliance or brand reviewer

Uses the system to:

- review risk claims
- enforce brand rules
- block unsafe outputs

## 11. Governance Model

Each category should carry a review mode:

- `light`
- `standard`
- `strict`

### Light

For low-risk categories:

- fashion accessories
- decor
- gadgets without sensitive claims

### Standard

For medium-risk categories:

- beauty
- household
- parenting products without medical claims

### Strict

For high-risk categories:

- supplements
- health-adjacent products
- baby products
- financial or regulated offers

## 12. Performance Feedback Model

The platform should learn from output performance by:

- category
- format template
- hook pattern
- creator persona
- scene structure
- CTA type
- platform
- offer type

### Metrics to track

- thumb-stop rate
- 3-second hold rate
- completion rate
- click-through rate
- add-to-cart rate
- conversion rate
- cost per conversion

## 13. Roadmap to Get There

### Phase 1: Business-ready foundation

Add:

- category field
- audience field
- campaign goal
- offer and CTA
- compliance profile
- creator persona selection
- playbook selection

Output:

- one project can choose different business logic before generation

### Phase 2: Template and persona engine

Add:

- vertical playbooks
- format templates
- persona-to-category mapping
- proof-angle templates
- claim rules

Output:

- beauty, tech, fashion, home, luxury each have different script blueprints

### Phase 3: Production pipeline upgrade

Add:

- scene-level assembly
- voiceover layer
- subtitle layer
- export presets by platform
- reusable asset collections

Output:

- final videos become controllable, repeatable, and editable

### Phase 4: Optimization platform

Add:

- experiment tracking
- performance dashboards
- winning-template ranking
- auto-recommendation by category and objective

Output:

- the platform becomes a growth system, not just a generator

## 14. What This Means for the Current Repo

### Keep

- project concept
- influencer library concept
- asset library concept
- scene-based script structure
- storyboard-first production approach

### Refactor

- project schema into campaign-aware brief schema
- influencer into creator persona
- visual style into visual style plus content format
- asset tags into structured metadata
- video generation into orchestrated scene assembly

### Add next

- vertical playbook registry
- strategy step before script step
- compliance profile
- category-specific templates
- performance record model

## 15. Proposed Future UI Workflow

```text
Step 1: Campaign Brief
Step 2: Product and Category Intelligence
Step 3: Playbook and Persona Selection
Step 4: Script Blueprint
Step 5: Scene and Asset Planning
Step 6: Generation
Step 7: QA and Compliance
Step 8: Export and Publish
Step 9: Performance Review
```

## 16. Executive Summary

The new business architecture should transform the system from a generic AI video builder into a category-aware affiliate content platform.

The most important architectural decisions are:

1. Start with strategy, not generation.
2. Separate content format from visual style.
3. Make creator persona a first-class business object.
4. Replace free-form tags with structured product and asset metadata.
5. Add compliance and QA as explicit workflow stages.
6. Close the loop with performance learning.

If these six decisions are implemented, the platform can realistically scale from a single-tech-demo workflow into a multi-vertical affiliate video operating system.
