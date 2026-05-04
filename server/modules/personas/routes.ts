import { Router } from "express";
import type { DatabaseSync } from "node:sqlite";
import { generateId } from "../../shared/db/index.js";

export function createPersonasRouter(db: DatabaseSync): Router {
  const router = Router();

  function safeJsonParse<T>(value: string | null | undefined, fallback: T): T {
    if (!value) return fallback;
    try {
      return JSON.parse(value) as T;
    } catch {
      return fallback;
    }
  }

  // ── Creator Personas ────────────────────────────────────────────

  router.get("/creator-personas", (_req, res) => {
    try {
      const rows = db.prepare(`
        SELECT p.*, a.storage_key AS image_url, v.name AS voice_name,
               v.modulation AS voice_modulation, v.accent AS voice_accent,
               v.emotional_range AS voice_emotional_range
        FROM creator_personas p
        LEFT JOIN assets a ON p.image_asset_id = a.id
        LEFT JOIN voice_profiles v ON p.default_voice_profile_id = v.id
        ORDER BY p.created_at DESC
      `).all() as any[];

      res.json(rows.map((r: any) => {
        const metadata = safeJsonParse<Record<string, unknown>>(r.metadata, {});
        const categoryIds = (db.prepare(
          "SELECT category_id FROM persona_category_fit WHERE persona_id = ? ORDER BY fit_score DESC"
        ).all(r.id) as any[]).map((fit: any) => fit.category_id);

        return {
          id: r.id,
          brandId: r.brand_id,
          code: r.code,
          displayName: r.display_name,
          trustRole: r.trust_role,
          personaType: r.persona_type,
          biography: r.biography,
          mood: r.mood,
          toneOfVoice: r.tone_of_voice,
          ageBand: r.age_band,
          genderPresentation: r.gender_presentation,
          locale: r.locale,
          active: !!r.active,
          imageAssetId: r.image_asset_id,
          imageUrl: r.image_url || null,
          aspectRatio: typeof metadata.aspectRatio === "string" ? metadata.aspectRatio : null,
          categoryIds,
          defaultVoiceProfileId: r.default_voice_profile_id,
          voiceProfile: r.default_voice_profile_id ? {
            name: r.voice_name,
            modulation: r.voice_modulation,
            accent: r.voice_accent,
            emotionalRange: r.voice_emotional_range,
          } : null,
          metadata,
          createdAt: r.created_at,
          updatedAt: r.updated_at,
        };
      }));
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.post("/creator-personas", (req, res) => {
    try {
      const p = req.body;
      const id = p.id || generateId();
      const code = p.code || id.substring(0, 8);
      const categoryIds = Array.isArray(p.categoryIds) ? p.categoryIds.filter(Boolean) : [];
      const metadata = {
        ...(p.metadata || {}),
        ...(p.aspectRatio ? { aspectRatio: p.aspectRatio } : {}),
      };

      // If voice data provided, create voice profile first
      let voiceProfileId = p.defaultVoiceProfileId || null;
      if (p.voiceModulation || p.accent || p.emotionalRange) {
        voiceProfileId = generateId();
        db.prepare(
          `INSERT INTO voice_profiles (id, name, modulation, accent, emotional_range)
           VALUES (?, ?, ?, ?, ?)`
        ).run(voiceProfileId, `${p.displayName || "Persona"} Voice`, p.voiceModulation || null, p.accent || null, p.emotionalRange || null);
      }

      // If image data provided (base64), create asset
      let imageAssetId = p.imageAssetId || null;
      if (p.imageUrl && !imageAssetId) {
        imageAssetId = generateId();
        db.prepare(
          `INSERT INTO assets (id, kind, title, storage_key, mime_type, tags)
           VALUES (?, 'persona_image', ?, ?, 'image/png', ?)`
        ).run(imageAssetId, `${p.displayName || "Persona"} Image`, p.imageUrl, JSON.stringify(["ai-generated", "persona"]));
      }

      db.prepare(
        `INSERT INTO creator_personas (id, brand_id, default_voice_profile_id, code, display_name, trust_role, persona_type, biography, mood, tone_of_voice, age_band, gender_presentation, locale, active, image_asset_id, metadata)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id, p.brandId || null, voiceProfileId, code,
        p.displayName, p.trustRole || "recommender", p.personaType || "ai_generated",
        p.biography || null, p.mood || null, p.toneOfVoice || null,
        p.ageBand || null, p.genderPresentation || null, p.locale || null,
        p.active !== false ? 1 : 0, imageAssetId, JSON.stringify(metadata)
      );

      for (const categoryId of categoryIds) {
        db.prepare(
          `INSERT OR IGNORE INTO persona_category_fit (persona_id, category_id, fit_score, fit_reason)
           VALUES (?, ?, 1, 'manual_selection')`
        ).run(id, categoryId);
      }

      res.status(201).json({ id, code, displayName: p.displayName, imageAssetId, voiceProfileId });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.put("/creator-personas/:id", (req, res) => {
    try {
      const { id } = req.params;
      const p = req.body;
      const categoryIds = Array.isArray(p.categoryIds) ? p.categoryIds.filter(Boolean) : null;
      const existingPersona = db.prepare("SELECT metadata FROM creator_personas WHERE id = ?").get(id) as any;
      const metadata = {
        ...safeJsonParse<Record<string, unknown>>(existingPersona?.metadata, {}),
        ...(p.metadata || {}),
        ...(p.aspectRatio ? { aspectRatio: p.aspectRatio } : {}),
      };

      // Update voice profile if needed
      if (p.voiceModulation || p.accent || p.emotionalRange) {
        const existing = db.prepare("SELECT default_voice_profile_id FROM creator_personas WHERE id = ?").get(id) as any;
        if (existing?.default_voice_profile_id) {
          db.prepare(
            `UPDATE voice_profiles SET modulation = ?, accent = ?, emotional_range = ? WHERE id = ?`
          ).run(p.voiceModulation || null, p.accent || null, p.emotionalRange || null, existing.default_voice_profile_id);
        } else {
          const vpId = generateId();
          db.prepare(
            `INSERT INTO voice_profiles (id, name, modulation, accent, emotional_range)
             VALUES (?, ?, ?, ?, ?)`
          ).run(vpId, `${p.displayName || "Persona"} Voice`, p.voiceModulation || null, p.accent || null, p.emotionalRange || null);
          db.prepare("UPDATE creator_personas SET default_voice_profile_id = ? WHERE id = ?").run(vpId, id);
        }
      }

      // Update image asset if new image
      if (p.imageUrl) {
        const existing = db.prepare("SELECT image_asset_id FROM creator_personas WHERE id = ?").get(id) as any;
        if (existing?.image_asset_id) {
          db.prepare("UPDATE assets SET storage_key = ? WHERE id = ?").run(p.imageUrl, existing.image_asset_id);
        } else {
          const assetId = generateId();
          db.prepare(
            `INSERT INTO assets (id, kind, title, storage_key, mime_type, tags)
             VALUES (?, 'persona_image', ?, ?, 'image/png', ?)`
          ).run(assetId, `${p.displayName || "Persona"} Image`, p.imageUrl, JSON.stringify(["ai-generated", "persona"]));
          db.prepare("UPDATE creator_personas SET image_asset_id = ? WHERE id = ?").run(assetId, id);
        }
      }

      db.prepare(
        `UPDATE creator_personas SET
          display_name = COALESCE(?, display_name),
          trust_role = COALESCE(?, trust_role),
          persona_type = COALESCE(?, persona_type),
          biography = ?,
          mood = ?,
          tone_of_voice = ?,
          age_band = ?,
          gender_presentation = ?,
          locale = ?,
          metadata = ?,
          updated_at = datetime('now')
        WHERE id = ?`
      ).run(
        p.displayName || null, p.trustRole || null, p.personaType || null,
        p.biography || null, p.mood || null, p.toneOfVoice || null,
        p.ageBand || null, p.genderPresentation || null, p.locale || null,
        JSON.stringify(metadata),
        id
      );

      if (categoryIds) {
        db.prepare("DELETE FROM persona_category_fit WHERE persona_id = ?").run(id);
        for (const categoryId of categoryIds) {
          db.prepare(
            `INSERT INTO persona_category_fit (persona_id, category_id, fit_score, fit_reason)
             VALUES (?, ?, 1, 'manual_selection')`
          ).run(id, categoryId);
        }
      }

      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.delete("/creator-personas/:id", (req, res) => {
    try {
      const { id } = req.params;
      // Clean up voice profile and image asset
      const persona = db.prepare("SELECT default_voice_profile_id, image_asset_id FROM creator_personas WHERE id = ?").get(id) as any;
      if (persona?.default_voice_profile_id) {
        db.prepare("DELETE FROM voice_profiles WHERE id = ?").run(persona.default_voice_profile_id);
      }
      if (persona?.image_asset_id) {
        db.prepare("DELETE FROM assets WHERE id = ?").run(persona.image_asset_id);
      }
      db.prepare("DELETE FROM creator_personas WHERE id = ?").run(id);
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // ── Voice Profiles ──────────────────────────────────────────────

  router.get("/voice-profiles", (_req, res) => {
    try {
      const rows = db.prepare("SELECT * FROM voice_profiles ORDER BY name").all() as any[];
      res.json(rows.map((r: any) => ({ ...r, metadata: JSON.parse(r.metadata || "{}") })));
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  router.post("/voice-profiles", (req, res) => {
    try {
      const v = req.body;
      const id = generateId();
      db.prepare(
        `INSERT INTO voice_profiles (id, name, provider, provider_voice_id, language_code, accent, tone, modulation, emotional_range, metadata)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(id, v.name, v.provider || null, v.providerVoiceId || null, v.languageCode || null, v.accent || null, v.tone || null, v.modulation || null, v.emotionalRange || null, JSON.stringify(v.metadata || {}));
      res.status(201).json({ id, ...v });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  return router;
}
