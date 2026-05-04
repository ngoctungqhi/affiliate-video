import { Router } from "express";
import { GoogleGenAI, Type } from "@google/genai";
import { GoogleAuth } from "google-auth-library";
import type { DatabaseSync } from "node:sqlite";
import { generateId } from "../../shared/db/index.js";
import { getVisualStyleDefinition } from "../../shared/visualStyles.js";

interface GenerationDeps {
  ai: GoogleGenAI;
  project: string;
  location: string;
  db: DatabaseSync;
}

export function createGenerationRouter({ ai, project, location, db }: GenerationDeps): Router {
  const router = Router();

  function safeJsonParse<T>(value: string | null | undefined, fallback: T): T {
    if (!value) return fallback;
    try {
      return JSON.parse(value) as T;
    } catch {
      return fallback;
    }
  }

  function normalizeStringList(value: unknown): string[] {
    if (Array.isArray(value)) {
      return value
        .map((item) => String(item || "").trim())
        .filter(Boolean);
    }
    if (typeof value === "string") {
      return value
        .split(/[\n,]/)
        .map((item) => item.trim())
        .filter(Boolean);
    }
    return [];
  }

  function normalizeIdList(value: unknown): string[] {
    if (Array.isArray(value)) {
      return value
        .map((item) => String(item || "").trim())
        .filter(Boolean);
    }
    return [];
  }

  function dataUrlToInlinePart(dataUrl: string | null | undefined) {
    if (!dataUrl || typeof dataUrl !== "string") return null;
    const match = dataUrl.match(/^data:(image\/[^;]+);base64,(.+)$/);
    if (!match) return null;
    return {
      inlineData: {
        mimeType: match[1],
        data: match[2],
      },
    };
  }

  function getProjectReferenceAssets(projectId: string) {
    const productAssets = db.prepare(`
      SELECT DISTINCT a.* FROM assets a
      JOIN project_assets pa ON pa.asset_id = a.id
      WHERE pa.creative_project_id = ?
        AND pa.usage_role = 'product_reference'
        AND a.storage_key LIKE 'data:image/%'
      ORDER BY a.created_at ASC
    `).all(projectId) as any[];

    const influencerAssets = db.prepare(`
      SELECT DISTINCT a.* FROM assets a
      LEFT JOIN project_assets pa
        ON pa.asset_id = a.id
       AND pa.creative_project_id = ?
       AND pa.usage_role = 'influencer_reference'
      LEFT JOIN creator_personas cp ON cp.image_asset_id = a.id
      LEFT JOIN project_personas pp
        ON pp.creator_persona_id = cp.id
       AND pp.creative_project_id = ?
      WHERE (pa.asset_id IS NOT NULL OR pp.creator_persona_id IS NOT NULL)
        AND a.storage_key LIKE 'data:image/%'
      ORDER BY a.created_at ASC
    `).all(projectId, projectId) as any[];

    return { productAssets, influencerAssets };
  }

  function getSelectedReferenceAssets(projectId: string, generationParams?: Record<string, any>) {
    const { productAssets, influencerAssets } = getProjectReferenceAssets(projectId);
    const selectedProductAssetIds = normalizeIdList(generationParams?.selectedProductAssetIds);
    const selectedInfluencerAssetIds = normalizeIdList(generationParams?.selectedInfluencerAssetIds);

    const filteredProductAssets =
      selectedProductAssetIds.length > 0
        ? productAssets.filter((asset) => selectedProductAssetIds.includes(asset.id))
        : productAssets;
    const filteredInfluencerAssets =
      selectedInfluencerAssetIds.length > 0
        ? influencerAssets.filter((asset) => selectedInfluencerAssetIds.includes(asset.id))
        : influencerAssets;

    return {
      productAssets: filteredProductAssets.slice(0, 3),
      influencerAssets: filteredInfluencerAssets.slice(0, 2),
      selectedProductAssetIds,
      selectedInfluencerAssetIds,
    };
  }

  async function runStoryboardReferenceQa({
    imageUrl,
    prompt,
    productAssets,
    influencerAssets,
  }: {
    imageUrl: string;
    prompt: string;
    productAssets: any[];
    influencerAssets: any[];
  }) {
    if (!imageUrl || (productAssets.length === 0 && influencerAssets.length === 0)) {
      return null;
    }

    try {
      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: [
          {
            role: "user",
            parts: [
              {
                text: [
                  "You are reviewing whether a generated storyboard frame matches the provided reference assets.",
                  `Scene intent: ${prompt}`,
                  "Score the visual fidelity against the reference assets.",
                  "Be strict about product silhouette, color, materials, trims, and key details.",
                  "Be strict about persona identity, hairstyle, makeup, facial structure, and styling.",
                  "Return JSON only.",
                ].join("\n"),
              },
              { text: "Generated storyboard frame:" },
              ...(dataUrlToInlinePart(imageUrl) ? [dataUrlToInlinePart(imageUrl)!] : []),
              ...(productAssets.length > 0 ? [{ text: "Product reference images:" }] : []),
              ...productAssets.map((asset) => dataUrlToInlinePart(asset.storage_key)).filter(Boolean),
              ...(influencerAssets.length > 0 ? [{ text: "Persona reference images:" }] : []),
              ...influencerAssets.map((asset) => dataUrlToInlinePart(asset.storage_key)).filter(Boolean),
            ],
          },
        ],
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              productMatchScore: { type: Type.NUMBER },
              personaMatchScore: { type: Type.NUMBER },
              matchedProduct: { type: Type.BOOLEAN },
              matchedPersona: { type: Type.BOOLEAN },
              issues: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              summary: { type: Type.STRING },
            },
            required: [
              "productMatchScore",
              "personaMatchScore",
              "matchedProduct",
              "matchedPersona",
              "issues",
              "summary",
            ],
          },
        },
      });

      return JSON.parse(response.text || "{}");
    } catch (error) {
      console.error("Storyboard reference QA failed", error);
      return null;
    }
  }

  function buildSceneVisualPrompt(basePrompt: string, generationParams?: Record<string, any>, visualStyle?: string | null) {
    const promptParts = [basePrompt || "Product showcase image"];
    const styleDefinition = getVisualStyleDefinition(
      typeof generationParams?.visualStyle === "string" ? generationParams.visualStyle : visualStyle
    );

    promptParts.push(`Visual style direction: ${styleDefinition.name}. ${styleDefinition.storyboardPrompt}`);

    if (generationParams?.textOverlay) {
      promptParts.push(`Design the composition so this text overlay reads clearly: ${generationParams.textOverlay}.`);
    }
    if (Array.isArray(generationParams?.proofRequirements) && generationParams.proofRequirements.length > 0) {
      promptParts.push(`Show visible proof cues for: ${generationParams.proofRequirements.join(", ")}.`);
    }
    if (generationParams?.complianceNotes) {
      promptParts.push(`Compliance guidance: ${generationParams.complianceNotes}`);
    }
    if (generationParams?.contentAngle) {
      promptParts.push(`Content angle: ${generationParams.contentAngle}.`);
    }
    if (generationParams?.productVisualProfile) {
      promptParts.push(`Product reference fidelity: ${generationParams.productVisualProfile}. Keep the product design faithful to the attached reference images.`);
    }
    if (generationParams?.personaVisualProfile) {
      promptParts.push(`Persona reference fidelity: ${generationParams.personaVisualProfile}. Keep the on-camera person faithful to the attached reference images.`);
    }
    promptParts.push("Use the attached reference images as the source of truth. Preserve the real product silhouette, color palette, materials, trims, and key details. Do not redesign the product.");

    // QA-informed re-generation: inject previous QA issues so the model corrects mistakes
    const qa = generationParams?.referenceQa as { issues?: string[]; summary?: string } | undefined;
    if (qa?.issues && qa.issues.length > 0) {
      promptParts.push(`IMPORTANT CORRECTIONS from previous QA review — fix these specific problems: ${qa.issues.join(". ")}.`);
    }
    if (typeof generationParams?.correctionNotes === "string" && generationParams.correctionNotes.trim()) {
      promptParts.push(`Additional creator correction notes: ${generationParams.correctionNotes.trim()}.`);
    }

    return promptParts.join(" ");
  }

  function buildSceneClipPrompt(basePrompt: string, generationParams?: Record<string, any>, visualStyle?: string | null) {
    const promptParts = [basePrompt || "Product video scene"];
    const styleDefinition = getVisualStyleDefinition(
      typeof generationParams?.visualStyle === "string" ? generationParams.visualStyle : visualStyle
    );

    promptParts.push(`Visual style direction: ${styleDefinition.name}. ${styleDefinition.videoPrompt}`);

    if (generationParams?.hookStyle) {
      promptParts.push(`Hook style: ${generationParams.hookStyle}.`);
    }
    if (generationParams?.textOverlay) {
      promptParts.push(`Preserve space for overlay text: ${generationParams.textOverlay}.`);
    }
    if (generationParams?.transitionNote) {
      promptParts.push(`Transition note: ${generationParams.transitionNote}.`);
    }
    if (generationParams?.editNotes) {
      promptParts.push(`Editing note: ${generationParams.editNotes}.`);
    }

    return promptParts.join(" ");
  }

  async function getBearerToken() {
    const authOptions: any = { scopes: ["https://www.googleapis.com/auth/cloud-platform"] };
    if (process.env.GOOGLE_CLIENT_EMAIL && process.env.GOOGLE_PRIVATE_KEY) {
      authOptions.credentials = {
        client_email: process.env.GOOGLE_CLIENT_EMAIL,
        private_key: process.env.GOOGLE_PRIVATE_KEY.replace(/\\n/g, "\n"),
      };
    }

    const auth = new GoogleAuth(authOptions);
    const client = await auth.getClient();
    const accessToken = await client.getAccessToken();
    return typeof accessToken === "string" ? accessToken : accessToken?.token;
  }

  async function fetchPredictOperation(operationName: string) {
    const token = await getBearerToken();
    const modelMatch = operationName.match(/publishers\/google\/models\/([^/]+)\/operations\//);
    const modelId = modelMatch ? modelMatch[1] : "veo-2.0-generate-001";
    const fetchOpEndpoint = `https://${location}-aiplatform.googleapis.com/v1/projects/${project}/locations/${location}/publishers/google/models/${modelId}:fetchPredictOperation`;

    const opResponse = await fetch(fetchOpEndpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json; charset=utf-8",
      },
      body: JSON.stringify({ operationName }),
    });

    if (!opResponse.ok) {
      const errData = await opResponse.text();
      throw new Error(`Veo Operation check error ${opResponse.status}: ${errData}`);
    }

    return opResponse.json();
  }

  function extractVideoUri(result: any) {
    const candidates = [
      result.response?.videos?.[0],
      result.response?.predictions?.[0],
      result.predictions?.[0],
    ].filter(Boolean);

    for (const candidate of candidates) {
      if (candidate?.bytesBase64Encoded) {
        const mimeType = candidate.mimeType || "video/mp4";
        return `data:${mimeType};base64,${candidate.bytesBase64Encoded}`;
      }
      if (candidate?.uri) return candidate.uri;
      if (candidate?.gcsUri) return candidate.gcsUri;
      if (candidate?.gcsUris?.[0]) return candidate.gcsUris[0];
      if (candidate?.videoUri) return candidate.videoUri;
    }

    return null;
  }

  function ensureProjectAssetLink(projectId: string, assetId: string, usageRole: string) {
    db.prepare(
      "INSERT OR IGNORE INTO project_assets (creative_project_id, asset_id, usage_role) VALUES (?, ?, ?)"
    ).run(projectId, assetId, usageRole);
  }

  function upsertSceneAsset(
    scenePlan: any,
    options: {
      field: "image_asset_id" | "video_asset_id";
      kind: string;
      title: string;
      storageKey: string;
      mimeType: string;
      usageRole: string;
    }
  ) {
    const existingAssetId = scenePlan[options.field];

    if (existingAssetId) {
      db.prepare("UPDATE assets SET storage_key = ?, mime_type = ? WHERE id = ?")
        .run(options.storageKey, options.mimeType, existingAssetId);
      ensureProjectAssetLink(scenePlan.creative_project_id, existingAssetId, options.usageRole);
      return existingAssetId;
    }

    const assetId = generateId();
    db.prepare(
      `INSERT INTO assets (id, kind, title, storage_key, mime_type, tags)
       VALUES (?, ?, ?, ?, ?, '[]')`
    ).run(assetId, options.kind, options.title, options.storageKey, options.mimeType);

    db.prepare(`UPDATE scene_plans SET ${options.field} = ?, updated_at = datetime('now') WHERE id = ?`)
      .run(assetId, scenePlan.id);
    ensureProjectAssetLink(scenePlan.creative_project_id, assetId, options.usageRole);
    return assetId;
  }

  router.post("/generate-script", async (req, res) => {
    try {
      const { productDesc, productImages, influencerImages, visualStyle } = req.body;
      const styleDefinition = getVisualStyleDefinition(visualStyle);

      const contents = [
        {
          role: "user",
          parts: [
            {
              text: `You are a short-form affiliate script strategist.

Create one production-ready short-form content package for this product: ${productDesc}

Requirements:
- Target the best-fit short-form platform automatically, but prioritize TikTok/Reels style.
- Choose a hook style intentionally.
- Preferred visual style: ${styleDefinition.name}.
- Style definition: ${styleDefinition.description}
- Style execution guidance: ${styleDefinition.scriptGuidance}
- Build scenes that work for silent viewers using clear text overlays.
- Include caption, hashtags, disclosure, and production notes.
- Keep spoken lines tight and natural.
- End with a clear CTA and visible affiliate disclosure.

IMPORTANT:
- Analyze the provided influencer images carefully.
- In 'influencerProfile', provide an exhaustive visual breakdown (clothing, accessories, hair texture, distinct facial features) to preserve consistency across generated frames.
- In each scene, keep the influencer appearance consistent and make the visual prompt specific enough for downstream image generation.

Return JSON only.`,
            },
            ...((productImages || []) as string[]).map((img: string) => ({
              inlineData: { data: img.split(",")[1], mimeType: "image/jpeg" },
            })),
            ...((influencerImages || []) as string[]).map((img: string) => ({
              inlineData: { data: img.split(",")[1], mimeType: "image/jpeg" },
            })),
          ],
        },
      ];

      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              platform: { type: Type.STRING },
              durationSeconds: { type: Type.NUMBER },
              hookStyle: { type: Type.STRING },
              contentAngle: { type: Type.STRING },
              targetAudience: { type: Type.STRING },
              videoDescription: { type: Type.STRING },
              influencerProfile: {
                type: Type.STRING,
                description:
                  "A detailed visual description of the influencer from the provided images (e.g. ethnicity, age, hair, style) to maintain consistency.",
              },
              caption: { type: Type.STRING },
              hashtags: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              disclosure: { type: Type.STRING },
              productionNotes: {
                type: Type.OBJECT,
                properties: {
                  filming: { type: Type.STRING },
                  editing: { type: Type.STRING },
                  music: { type: Type.STRING },
                  posting: { type: Type.STRING },
                },
                required: ["filming", "editing", "music", "posting"],
              },
              scenes: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    timecode: { type: Type.STRING },
                    visual: { type: Type.STRING },
                    spoken: { type: Type.STRING },
                    textOverlay: { type: Type.STRING },
                    duration: { type: Type.NUMBER },
                  },
                  required: ["visual", "spoken", "textOverlay", "duration"],
                },
              },
            },
            required: ["videoDescription", "scenes", "influencerProfile", "caption", "hashtags", "disclosure", "productionNotes"],
          },
        },
      });

      const parsed = JSON.parse(response.text || "{}");
      const scenes = Array.isArray(parsed.scenes) ? parsed.scenes : [];
      const normalizedScenes = scenes.map((scene: any) => ({
        timecode: scene.timecode || "",
        visual: scene.visual || "",
        spoken: scene.spoken || "",
        textOverlay: scene.textOverlay || "",
        voiceover: scene.spoken || "",
        duration: Number(scene.duration) || 5,
      }));

      res.json({
        visualStyle: styleDefinition.name,
        platform: parsed.platform || "tiktok",
        durationSeconds:
          Number(parsed.durationSeconds) ||
          normalizedScenes.reduce((total: number, scene: any) => total + Number(scene.duration || 0), 0),
        hookStyle: parsed.hookStyle || "relatable",
        contentAngle: parsed.contentAngle || parsed.videoDescription || productDesc,
        targetAudience: parsed.targetAudience || "Short-form social shoppers",
        videoDescription: parsed.videoDescription || productDesc,
        influencerProfile: parsed.influencerProfile || "",
        caption: parsed.caption || "",
        hashtags: normalizeStringList(parsed.hashtags),
        disclosure: parsed.disclosure || "Add #ad overlay during CTA.",
        productionNotes: {
          filming: parsed.productionNotes?.filming || "Capture product close-ups and proof moments.",
          editing: parsed.productionNotes?.editing || "Use fast cuts and clear text overlays.",
          music: parsed.productionNotes?.music || "Pick upbeat platform-native music.",
          posting: parsed.productionNotes?.posting || "Optimize caption and hashtags for discovery.",
        },
        scenes: normalizedScenes,
      });
    } catch (error: any) {
      console.error("Script generation error:", error);
      let errorMsg = error.message;
      if (errorMsg?.includes("IAM_PERMISSION_DENIED")) {
        errorMsg =
          "Google Cloud IAM Error: The service account does not have the 'Vertex AI User' role in the configured Google Cloud Project. Please grant 'roles/aiplatform.user' to the credentials.";
      }
      res.status(500).json({ error: errorMsg });
    }
  });

  router.post("/generate-storyboard", async (req, res) => {
    try {
      const {
        visualDescription,
        aspectRatio,
        style,
        influencerProfile,
        influencerImage,
        influencerImages,
        productImages,
        productVisualProfile,
        textOverlay,
        proofRequirements,
        complianceNotes,
        contentAngle,
      } = req.body;
      const styleDefinition = getVisualStyleDefinition(style);
      const aspectRatioInstruction =
        aspectRatio === "9:16" ? "portrait 9:16" : aspectRatio === "16:9" ? "landscape 16:9" : "square 1:1";

      let textPrompt = `Generate a single high-quality image: a professional storyboard frame for an affiliate marketing video.
Scene: ${visualDescription}.
Style: ${styleDefinition.name}. ${styleDefinition.storyboardPrompt}
Aspect ratio: ${aspectRatioInstruction}.
Quality: Masterpiece, ultra-detailed, commercial grade photography.`;

      if (influencerProfile) {
        textPrompt += `\nFeaturing the following influencer: ${influencerProfile}. Maintain strict facial and outfit consistency with the provided influencer reference image.`;
      }
      if (productVisualProfile) {
        textPrompt += `\nProduct fidelity requirements: ${productVisualProfile}. Keep the generated product faithful to the attached product reference images.`;
      }
      if (textOverlay) {
        textPrompt += `\nLeave clean visual space for this on-screen text overlay: ${textOverlay}.`;
      }
      if (Array.isArray(proofRequirements) && proofRequirements.length > 0) {
        textPrompt += `\nShow visible proof cues for: ${proofRequirements.join(", ")}.`;
      }
      if (complianceNotes) {
        textPrompt += `\nCompliance notes: ${complianceNotes}.`;
      }
      if (contentAngle) {
        textPrompt += `\nContent angle: ${contentAngle}.`;
      }

      const parts: any[] = [{ text: textPrompt }];
      const productReferenceParts = (Array.isArray(productImages) ? productImages : [])
        .map((image) => dataUrlToInlinePart(typeof image === "string" ? image : ""))
        .filter(Boolean)
        .slice(0, 3);
      const influencerReferenceParts = [
        ...(Array.isArray(influencerImages) ? influencerImages : [])
          .map((image) => dataUrlToInlinePart(typeof image === "string" ? image : ""))
          .filter(Boolean)
          .slice(0, 2),
      ];

      if (influencerReferenceParts.length === 0 && influencerImage) {
        const inlinePart = dataUrlToInlinePart(influencerImage);
        if (inlinePart) influencerReferenceParts.push(inlinePart);
      }

      parts.push(...productReferenceParts, ...influencerReferenceParts);

      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash-image",
        contents: [{ role: "user", parts }],
      });

      const candidate = response.candidates?.[0];
      const responseParts = candidate?.content?.parts || [];

      let imageBytes: string | undefined;
      let mimeType = "image/png";
      for (const part of responseParts) {
        if ((part as any).inlineData) {
          imageBytes = (part as any).inlineData.data;
          mimeType = (part as any).inlineData.mimeType || mimeType;
          break;
        }
      }

      if (!imageBytes) {
        return res.status(500).json({
          error: "No image generated. The model returned text only. Try a more descriptive visual prompt.",
        });
      }

      res.json({ imageUrl: `data:${mimeType};base64,${imageBytes}` });
    } catch (error: any) {
      console.error("Storyboard generation error:", error);
      let errorMsg = error.message;
      if (errorMsg?.includes("IAM_PERMISSION_DENIED")) {
        errorMsg = "Google Cloud IAM Error: The service account does not have the 'Vertex AI User' role.";
      }
      res.status(500).json({ error: errorMsg });
    }
  });

  router.post("/generate-persona-image", async (req, res) => {
    try {
      const { prompt, aspectRatio } = req.body;
      const aspectRatioInstruction =
        aspectRatio === "9:16" ? "portrait 9:16" : aspectRatio === "16:9" ? "landscape 16:9" : "square 1:1";

      const textPrompt = [
        "Generate exactly one photorealistic AI creator portrait for a reusable creator persona system.",
        `Persona brief: ${prompt}`,
        `Frame: ${aspectRatioInstruction}.`,
        "Requirements:",
        "- Keep the same identity coherent and believable with stable facial structure, hairstyle, wardrobe direction, and age presentation.",
        "- Render as premium commercial lifestyle photography with natural skin texture and realistic lighting.",
        "- Show one person only. No collage, no duplicate subject, no extra hands, no extra faces, no mirrored body parts.",
        "- Avoid text, watermark, logos, subtitles, heavy filters, surreal distortion, cartoon styling, or low-detail backgrounds.",
        "- Favor clean composition, strong eye focus, and platform-ready framing for short-form affiliate content.",
      ].join("\n");

      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash-image",
        contents: [{ role: "user", parts: [{ text: textPrompt }] }],
      });

      const candidate = response.candidates?.[0];
      const responseParts = candidate?.content?.parts || [];

      let imageBytes: string | undefined;
      let mimeType = "image/png";
      for (const part of responseParts) {
        if ((part as any).inlineData) {
          imageBytes = (part as any).inlineData.data;
          mimeType = (part as any).inlineData.mimeType || mimeType;
          break;
        }
      }

      if (!imageBytes) {
        return res.status(500).json({ error: "No image generated" });
      }

      res.json({ imageUrl: `data:${mimeType};base64,${imageBytes}` });
    } catch (error: any) {
      console.error("Persona image generation error:", error);
      let errorMsg = error.message;
      if (errorMsg?.includes("IAM_PERMISSION_DENIED")) {
        errorMsg = "Google Cloud IAM Error: The service account does not have the 'Vertex AI User' role.";
      }
      res.status(500).json({ error: errorMsg });
    }
  });

  router.post("/generate-video", async (req, res) => {
    try {
      const { prompt, aspectRatio, style, image } = req.body;
      const styleDefinition = getVisualStyleDefinition(style);
      const finalPrompt = `Professional affiliate marketing video: ${prompt}. Style: ${styleDefinition.name}. ${styleDefinition.videoPrompt} High quality, vibrant colors, commercial grade.`;
      const token = await getBearerToken();

      const modelEndpoint = `https://${location}-aiplatform.googleapis.com/v1/projects/${project}/locations/${location}/publishers/google/models/veo-2.0-generate-001:predictLongRunning`;

      const veoResponse = await fetch(modelEndpoint, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json; charset=utf-8",
        },
        body: JSON.stringify({
          instances: [
            image
              ? {
                  prompt: finalPrompt,
                  image: {
                    bytesBase64Encoded: image.includes("base64,") ? image.split("base64,")[1] : image,
                    mimeType: image.startsWith("data:image/png") ? "image/png" : "image/jpeg",
                  },
                }
              : { prompt: finalPrompt },
          ],
          parameters: {
            aspectRatio: aspectRatio === "9:16" ? "9:16" : aspectRatio === "16:9" ? "16:9" : "1:1",
            personGeneration: "ALLOW_ADULT",
          },
        }),
      });

      if (!veoResponse.ok) {
        const errData = await veoResponse.text();
        let errMessage = `Veo API error ${veoResponse.status}: ${errData}`;
        try {
          const parsed = JSON.parse(errData);
          if (veoResponse.status === 429) {
            errMessage = `Google Cloud Quota Exceeded: ${parsed.error?.message || "You have reached the Veo API limit for this region."}`;
          } else if (parsed.error?.message) {
            errMessage = parsed.error.message;
          }
        } catch {
          // Keep the raw error body when JSON parsing fails.
        }
        throw new Error(errMessage);
      }

      const result = await veoResponse.json();
      const videoBytesBase64 = result.predictions?.[0]?.bytesBase64Encoded;
      if (videoBytesBase64) {
        return res.json({
          result: { video: { uri: `data:video/mp4;base64,${videoBytesBase64}` } },
          done: true,
        });
      }

      const operationName = result.name || result.operationName;
      if (!operationName) {
        throw new Error("No video data or operation ID returned from Veo endpoint.");
      }

      res.json({ operationName, done: false });
    } catch (error: any) {
      console.error("Video generation error:", error);
      let errorMsg = error.message;
      if (errorMsg?.includes("IAM_PERMISSION_DENIED")) {
        errorMsg = "Google Cloud IAM Error: The service account does not have the 'Vertex AI User' role.";
      }
      res.status(500).json({ error: errorMsg });
    }
  });

  router.get("/poll-video/:operationId", async (req, res) => {
    try {
      const operationName = decodeURIComponent(req.params.operationId);
      const result = await fetchPredictOperation(operationName);

      if (result.done) {
        if (result.error) {
          throw new Error(result.error.message || "Operation failed");
        }

        const videoData = extractVideoUri(result);
        if (!videoData) {
          throw new Error("Video generation done but no video URI found in response.");
        }

        return res.json({ done: true, result: { video: { uri: videoData } } });
      }

      res.json({ done: false });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.post("/scene-plans/:id/render-frame", async (req, res) => {
    let jobId: string | null = null;

    try {
      const scenePlan = db.prepare("SELECT * FROM scene_plans WHERE id = ?").get(req.params.id) as any;
      if (!scenePlan) return res.status(404).json({ error: "Scene plan not found" });

      jobId = generateId();
      const brief = db.prepare(
        "SELECT visual_style FROM creative_briefs WHERE creative_project_id = ?"
      ).get(scenePlan.creative_project_id) as any;
      const generationParams = safeJsonParse<Record<string, any>>(scenePlan.generation_params, {});
      const { productAssets, influencerAssets } = getSelectedReferenceAssets(
        scenePlan.creative_project_id,
        generationParams
      );
      const prompt = buildSceneVisualPrompt(
        scenePlan.visual_prompt || scenePlan.objective || "Product showcase image",
        {
          ...generationParams,
          proofRequirements: safeJsonParse<string[]>(scenePlan.proof_requirements, []),
        },
        brief?.visual_style || null
      );

      db.prepare(
        `INSERT INTO render_jobs (id, creative_project_id, scene_plan_id, job_kind, status, input_payload, started_at)
         VALUES (?, ?, ?, 'storyboard_render', 'running', ?, datetime('now'))`
      ).run(
        jobId,
        scenePlan.creative_project_id,
        scenePlan.id,
        JSON.stringify({
          prompt,
          productReferenceAssetIds: productAssets.map((asset) => asset.id),
          influencerReferenceAssetIds: influencerAssets.map((asset) => asset.id),
        })
      );

      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash-image",
        contents: [
          {
            role: "user",
            parts: [
              { text: prompt },
              ...productAssets.map((asset) => dataUrlToInlinePart(asset.storage_key)).filter(Boolean),
              ...influencerAssets.map((asset) => dataUrlToInlinePart(asset.storage_key)).filter(Boolean),
            ],
          },
        ],
      });

      const candidate = response.candidates?.[0];
      const responseParts = candidate?.content?.parts || [];
      let imageBytes: string | undefined;
      let imageMime = "image/png";
      for (const part of responseParts) {
        if ((part as any).inlineData) {
          imageBytes = (part as any).inlineData.data;
          imageMime = (part as any).inlineData.mimeType || imageMime;
          break;
        }
      }

      const imageUrl = imageBytes ? `data:${imageMime};base64,${imageBytes}` : null;

      if (!imageUrl) {
        db.prepare(
          "UPDATE render_jobs SET status = 'failed', error_message = 'No image generated', finished_at = datetime('now') WHERE id = ?"
        ).run(jobId);
        return res.status(500).json({ error: "No image generated" });
      }

      const assetId = upsertSceneAsset(scenePlan, {
        field: "image_asset_id",
        kind: "storyboard_frame",
        title: `${scenePlan.scene_key || "scene"} storyboard frame`,
        storageKey: imageUrl,
        mimeType: imageMime,
        usageRole: "storyboard_frame",
      });

      const referenceQa = await runStoryboardReferenceQa({
        imageUrl,
        prompt,
        productAssets,
        influencerAssets,
      });

      if (referenceQa) {
        db.prepare(
          "UPDATE scene_plans SET generation_params = ?, updated_at = datetime('now') WHERE id = ?"
        ).run(
          JSON.stringify({
            ...generationParams,
            proofRequirements: safeJsonParse<string[]>(scenePlan.proof_requirements, []),
            referenceQa,
          }),
          scenePlan.id
        );
      }

      db.prepare(
        "UPDATE render_jobs SET status = 'succeeded', output_payload = ?, finished_at = datetime('now') WHERE id = ?"
      ).run(JSON.stringify({ assetId, imageUrl, referenceQa }), jobId);

      res.json({ jobId, status: "succeeded", imageUrl, assetId, referenceQa });
    } catch (error: any) {
      if (jobId) {
        db.prepare(
          "UPDATE render_jobs SET status = 'failed', error_message = ?, finished_at = datetime('now') WHERE id = ?"
        ).run(error.message, jobId);
      }
      res.status(500).json({ error: error.message });
    }
  });

  router.post("/scene-plans/:id/render-clip", async (req, res) => {
    let jobId: string | null = null;

    try {
      const scenePlan = db.prepare(`
        SELECT sp.*, img.storage_key AS image_storage_key, cp.aspect_ratio AS project_aspect_ratio, cb.visual_style AS brief_visual_style
        FROM scene_plans sp
        LEFT JOIN assets img ON img.id = sp.image_asset_id
        LEFT JOIN creative_projects cp ON cp.id = sp.creative_project_id
        LEFT JOIN creative_briefs cb ON cb.creative_project_id = sp.creative_project_id
        WHERE sp.id = ?
      `).get(req.params.id) as any;
      if (!scenePlan) return res.status(404).json({ error: "Scene plan not found" });
      if (!scenePlan.image_storage_key) {
        return res.status(400).json({ error: "Scene plan has no frame image yet" });
      }

      jobId = generateId();
      const generationParams = safeJsonParse<Record<string, any>>(scenePlan.generation_params, {});
      const clipPrompt = buildSceneClipPrompt(
        scenePlan.visual_prompt || "Product video scene",
        generationParams,
        scenePlan.brief_visual_style || null
      );
      db.prepare(
        `INSERT INTO render_jobs (id, creative_project_id, scene_plan_id, job_kind, status, input_payload, started_at)
         VALUES (?, ?, ?, 'scene_clip_render', 'running', ?, datetime('now'))`
      ).run(
        jobId,
        scenePlan.creative_project_id,
        scenePlan.id,
        JSON.stringify({ prompt: clipPrompt })
      );

      const token = await getBearerToken();
      const endpoint = `https://${location}-aiplatform.googleapis.com/v1/projects/${project}/locations/${location}/publishers/google/models/veo-2.0-generate-001:predictLongRunning`;

      const veoRes = await fetch(endpoint, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          instances: [
            {
              prompt: clipPrompt,
              image: {
                bytesBase64Encoded: scenePlan.image_storage_key.replace(/^data:image\/\w+;base64,/, ""),
                mimeType: (scenePlan.image_storage_key.match(/^data:(image\/\w+);base64,/) || [])[1] || "image/png",
              },
            },
          ],
          parameters: {
            aspectRatio:
              scenePlan.project_aspect_ratio === "16:9"
                ? "16:9"
                : scenePlan.project_aspect_ratio === "1:1"
                  ? "1:1"
                  : "9:16",
            sampleCount: 1,
            durationSeconds: Math.min(8, Math.max(5, Math.round(scenePlan.target_duration_seconds || 5))),
          },
        }),
      });

      if (!veoRes.ok) {
        throw new Error(await veoRes.text());
      }

      const veoData = await veoRes.json();
      const immediateVideoUri = extractVideoUri(veoData);
      const operationName = veoData.name || veoData.operationName;

      if (immediateVideoUri) {
        const assetId = upsertSceneAsset(scenePlan, {
          field: "video_asset_id",
          kind: "scene_clip",
          title: `${scenePlan.scene_key || "scene"} clip`,
          storageKey: immediateVideoUri,
          mimeType: "video/mp4",
          usageRole: "scene_clip",
        });
        db.prepare(
          "UPDATE render_jobs SET status = 'succeeded', output_payload = ?, finished_at = datetime('now') WHERE id = ?"
        ).run(JSON.stringify({ assetId, videoUrl: immediateVideoUri }), jobId);
        return res.json({ jobId, status: "succeeded", videoUrl: immediateVideoUri, assetId });
      }

      if (!operationName) {
        db.prepare(
          "UPDATE render_jobs SET status = 'failed', error_message = ?, finished_at = datetime('now') WHERE id = ?"
        ).run(JSON.stringify(veoData), jobId);
        return res.status(500).json({ error: "Failed to start video generation" });
      }

      db.prepare("UPDATE render_jobs SET provider_job_id = ? WHERE id = ?").run(operationName, jobId);
      res.json({ jobId, operationName, status: "running" });
    } catch (error: any) {
      if (jobId) {
        db.prepare(
          "UPDATE render_jobs SET status = 'failed', error_message = ?, finished_at = datetime('now') WHERE id = ?"
        ).run(error.message, jobId);
      }
      res.status(500).json({ error: error.message });
    }
  });

  router.get("/render-jobs/:id/status", async (req, res) => {
    try {
      const job = db.prepare("SELECT * FROM render_jobs WHERE id = ?").get(req.params.id) as any;
      if (!job) return res.status(404).json({ error: "Render job not found" });

      if (job.status === "succeeded" || job.status === "failed" || job.status === "cancelled") {
        return res.json({
          status: job.status,
          outputPayload: JSON.parse(job.output_payload || "{}"),
          error: job.error_message,
        });
      }

      if (job.provider_job_id && job.job_kind === "scene_clip_render") {
        const pollData = await fetchPredictOperation(job.provider_job_id);

        if (pollData.done) {
          if (pollData.error) {
            db.prepare(
              "UPDATE render_jobs SET status = 'failed', error_message = ?, finished_at = datetime('now') WHERE id = ?"
            ).run(pollData.error.message || "Operation failed", job.id);
            return res.json({ status: "failed", error: pollData.error.message || "Operation failed" });
          }

          const videoUrl = extractVideoUri(pollData);
          if (!videoUrl) {
            db.prepare(
              "UPDATE render_jobs SET status = 'failed', error_message = 'No video in response', finished_at = datetime('now') WHERE id = ?"
            ).run(job.id);
            return res.json({ status: "failed", error: "No video in response" });
          }

          const scenePlan = db.prepare("SELECT * FROM scene_plans WHERE id = ?").get(job.scene_plan_id) as any;
          const assetId = upsertSceneAsset(scenePlan, {
            field: "video_asset_id",
            kind: "scene_clip",
            title: `${scenePlan.scene_key || "scene"} clip`,
            storageKey: videoUrl,
            mimeType: "video/mp4",
            usageRole: "scene_clip",
          });

          db.prepare(
            "UPDATE render_jobs SET status = 'succeeded', output_payload = ?, finished_at = datetime('now') WHERE id = ?"
          ).run(JSON.stringify({ assetId, videoUrl }), job.id);
          return res.json({ status: "succeeded", outputPayload: { assetId, videoUrl } });
        }

        return res.json({ status: "running" });
      }

      res.json({ status: job.status });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.post("/creative-projects/:id/render-all", async (req, res) => {
    try {
      const projectId = req.params.id;
      const scenePlans = db.prepare(`
        SELECT sp.*, img.storage_key AS image_storage_key
        FROM scene_plans sp
        LEFT JOIN assets img ON img.id = sp.image_asset_id
        WHERE sp.creative_project_id = ?
        ORDER BY sp.scene_order
      `).all(projectId) as any[];

      if (scenePlans.length === 0) return res.status(400).json({ error: "No scene plans found" });

      const results: any[] = [];
      for (const scenePlan of scenePlans) {
        if (!scenePlan.image_asset_id) {
          const frameJobId = generateId();
          db.prepare(
            `INSERT INTO render_jobs (id, creative_project_id, scene_plan_id, job_kind, status, input_payload)
             VALUES (?, ?, ?, 'storyboard_render', 'queued', ?)`
          ).run(
            frameJobId,
            projectId,
            scenePlan.id,
            JSON.stringify({ prompt: scenePlan.visual_prompt || scenePlan.objective || "" })
          );
          results.push({ sceneId: scenePlan.id, sceneKey: scenePlan.scene_key, frameJob: frameJobId, status: "queued" });
        } else {
          results.push({
            sceneId: scenePlan.id,
            sceneKey: scenePlan.scene_key,
            status: "frame_ready",
            imageUrl: scenePlan.image_storage_key,
          });
        }
      }

      db.prepare("UPDATE creative_projects SET status = 'generating', updated_at = datetime('now') WHERE id = ?")
        .run(projectId);

      res.json({ status: "generating", scenes: results });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  return router;
}
