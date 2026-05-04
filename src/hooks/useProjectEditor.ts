import React, { useState, useEffect, useCallback, useRef } from 'react';
import type { CreativeProject, Scene, EditorStep, ProjectStatus } from '../types';

export function useProjectEditor(projectId: string, currentStep: EditorStep) {
  const [project, setProject] = useState<CreativeProject | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const [productDesc, setProductDesc] = useState('');
  const [productImages, setProductImages] = useState<string[]>([]);
  const [influencerImages, setInfluencerImages] = useState<string[]>([]);
  const [aspectRatio, setAspectRatio] = useState('9:16');
  const [visualStyle, setVisualStyle] = useState('Cinematic');
  const [script, setScript] = useState<{
    scenes: Scene[];
    videoDescription: string;
    influencerProfile: string;
  } | null>(null);
  const [finalVideoUrl, setFinalVideoUrl] = useState<string | null>(null);
  const [thumbnailUrl, setThumbnailUrl] = useState<string | null>(null);

  // Brief fields
  const [brandId, setBrandId] = useState('');
  const [campaignId, setCampaignId] = useState('');
  const [productCategoryId, setProductCategoryId] = useState('');
  const [targetAudience, setTargetAudience] = useState('');
  const [offerSummary, setOfferSummary] = useState('');
  const [ctaType, setCtaType] = useState('');
  const [trustAngle, setTrustAngle] = useState('');
  const [proofAngle, setProofAngle] = useState('');
  const [toneOfVoice, setToneOfVoice] = useState('');
  const [mustSay, setMustSay] = useState('');
  const [mustAvoid, setMustAvoid] = useState('');
  const [projectStatus, setProjectStatus] = useState<ProjectStatus>('draft');

  // Reference data for dropdowns
  const [brands, setBrands] = useState<{ id: string; name: string }[]>([]);
  const [campaigns, setCampaigns] = useState<{ id: string; name: string }[]>([]);
  const [categories, setCategories] = useState<{ id: string; name: string; code: string }[]>([]);

  const parseCommaSeparatedList = useCallback((value: string) => (
    value ? value.split(',').map(item => item.trim()).filter(Boolean) : []
  ), []);

  // Skip debounced sync right after server data is applied
  const justLoadedRef = useRef(false);

  const mapScenePlanToScene = useCallback((sp: NonNullable<CreativeProject['scenePlans']>[number]): Scene => ({
    visual: sp.visualPrompt || sp.objective || '',
    voiceover: sp.voiceoverText || '',
    duration: sp.targetDurationSeconds || 5,
    timecode: typeof sp.generationParams?.timecode === 'string' ? sp.generationParams.timecode : undefined,
    textOverlay: typeof sp.generationParams?.textOverlay === 'string' ? sp.generationParams.textOverlay : undefined,
    spoken: sp.voiceoverText || '',
    proofRequirements: sp.proofRequirements || [],
    generationParams: sp.generationParams || {},
    imageUrl: sp.imageUrl || undefined,
    videoUrl: sp.videoUrl || undefined,
    scenePlanId: sp.id,
  }), []);

  const resetEditorState = useCallback(() => {
    setProject(null);
    setIsLoading(false);
    setProductDesc('');
    setProductImages([]);
    setInfluencerImages([]);
    setAspectRatio('9:16');
    setVisualStyle('Cinematic');
    setScript(null);
    setFinalVideoUrl(null);
    setThumbnailUrl(null);
    setBrandId('');
    setCampaignId('');
    setProductCategoryId('');
    setTargetAudience('');
    setOfferSummary('');
    setCtaType('');
    setTrustAngle('');
    setProofAngle('');
    setToneOfVoice('');
    setMustSay('');
    setMustAvoid('');
    setProjectStatus('draft');
  }, []);

  const applyProject = useCallback((p: CreativeProject) => {
    justLoadedRef.current = true;
    const contentPackage = p.brief?.strategySnapshot?.contentPackage as
      | { contentAngle?: string }
      | undefined;
    setProject(p);
    setProjectStatus(p.status);
    setProductDesc(p.brief?.objective || '');
    setProductImages((p.productAssets || []).map(a => a.storageKey));
    setInfluencerImages((p.influencerAssets || []).map(a => a.storageKey));
    setAspectRatio(p.aspectRatio || '9:16');
    setVisualStyle(p.brief?.visualStyle || 'Cinematic');
    setThumbnailUrl(p.thumbnailUrl ?? null);
    setFinalVideoUrl(p.finalVideoUrl ?? null);
    setBrandId(p.brandId || '');
    setCampaignId(p.campaignId || '');
    setProductCategoryId(p.brief?.productCategoryId || '');
    setTargetAudience(p.brief?.targetAudienceSummary || '');
    setOfferSummary(p.brief?.offerSummary || '');
    setCtaType(p.brief?.ctaType || '');
    setTrustAngle(p.brief?.trustAngle || '');
    setProofAngle(p.brief?.proofAngle || '');
    setToneOfVoice(p.brief?.toneOfVoice || '');
    setMustSay((p.brief?.mustSay || []).join(', '));
    setMustAvoid((p.brief?.mustAvoid || []).join(', '));

    if (p.scenePlans && p.scenePlans.length > 0) {
      const scenes: Scene[] = p.scenePlans.map(mapScenePlanToScene);
      setScript({
        scenes,
        videoDescription: contentPackage?.contentAngle || p.brief?.objective || '',
        influencerProfile:
          (p.brief?.strategySnapshot?.personaVisualProfile as string)
          || (p.brief?.strategySnapshot?.influencerProfile as string)
          || (p.brief?.strategySnapshot?.personaName as string)
          || '',
      });
    } else {
      setScript(null);
    }
  }, [mapScenePlanToScene]);

  const reloadProject = useCallback(async () => {
    if (!projectId) return;
    setIsLoading(true);
    try {
      const response = await fetch(`/api/creative-projects/${projectId}`);
      const data = await response.json();
      applyProject(data);
    } catch (err) {
      console.error('Failed to load project:', err);
    } finally {
      setIsLoading(false);
    }
  }, [applyProject, projectId]);

  // Fetch reference data once
  useEffect(() => {
    fetch('/api/brands').then(r => r.json()).then(setBrands).catch(() => {});
    fetch('/api/campaigns').then(r => r.json()).then(setCampaigns).catch(() => {});
    fetch('/api/product-categories').then(r => r.json()).then(setCategories).catch(() => {});
  }, []);

  // Load project on mount / projectId change
  useEffect(() => {
    if (!projectId) {
      resetEditorState();
      return;
    }
    void reloadProject();
  }, [projectId, reloadProject, resetEditorState]);

  // Debounced sync to DB whenever editor state changes
  useEffect(() => {
    if (!projectId || !project || isLoading) return;
    // Skip the sync triggered by applyProject (server data just loaded)
    if (justLoadedRef.current) {
      justLoadedRef.current = false;
      return;
    }
    const timer = setTimeout(() => {
      fetch(`/api/creative-projects/${projectId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: project.name,
          aspectRatio,
          objective: productDesc,
          visualStyle,
          brandId: brandId || undefined,
          campaignId: campaignId || undefined,
          productCategoryId: productCategoryId || undefined,
          targetAudienceSummary: targetAudience || undefined,
          offerSummary: offerSummary || undefined,
          ctaType: ctaType || undefined,
          trustAngle: trustAngle || undefined,
          proofAngle: proofAngle || undefined,
          toneOfVoice: toneOfVoice || undefined,
          mustSay: parseCommaSeparatedList(mustSay),
          mustAvoid: parseCommaSeparatedList(mustAvoid),
        }),
      }).catch(err => console.error('Failed to sync project to DB:', err));
    }, 500);
    return () => clearTimeout(timer);
  }, [
    productDesc, aspectRatio, visualStyle,
    brandId, campaignId, productCategoryId, targetAudience,
    offerSummary, ctaType, trustAngle, proofAngle, toneOfVoice,
    mustSay, mustAvoid, parseCommaSeparatedList,
  ]);

  const projectName = project?.name ?? '';
  const strategyResolved = !!(
    (project?.selectedPlaybookId && project?.selectedTemplateId) ||
    project?.brief?.strategySnapshot?.playbookId
  );

  return {
    project,
    projectName,
    projectStatus,
    isLoading,
    productDesc, setProductDesc,
    productImages, setProductImages,
    influencerImages, setInfluencerImages,
    aspectRatio, setAspectRatio,
    visualStyle, setVisualStyle,
    script, setScript,
    finalVideoUrl, setFinalVideoUrl,
    thumbnailUrl, setThumbnailUrl,
    // Brief fields
    brandId, setBrandId,
    campaignId, setCampaignId,
    productCategoryId, setProductCategoryId,
    targetAudience, setTargetAudience,
    offerSummary, setOfferSummary,
    ctaType, setCtaType,
    trustAngle, setTrustAngle,
    proofAngle, setProofAngle,
    toneOfVoice, setToneOfVoice,
    mustSay, setMustSay,
    mustAvoid, setMustAvoid,
    // Reference data
    brands,
    campaigns,
    categories,
    // Strategy
    strategyResolved,
    reloadProject,
    setProjectStatus,
  };
}
