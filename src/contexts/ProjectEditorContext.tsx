import React, { createContext, useContext, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useProjectEditor } from '../hooks/useProjectEditor';
import { useVideoGeneration } from '../hooks/useVideoGeneration';
import { useAssetContext } from './AssetContext';
import type { Asset, CreativeProject, Scene, EditorStep, ProjectStatus, SceneAssetSuggestions } from '../types';

type ProjectEditorContextValue = {
  projectId: string;
  project: CreativeProject | null;
  projectName: string;
  projectStatus: ProjectStatus;
  strategySnapshot: Record<string, unknown> | null;
  isLoading: boolean;
  // Editor state
  productDesc: string; setProductDesc: (v: string) => void;
  productImages: string[]; setProductImages: React.Dispatch<React.SetStateAction<string[]>>;
  influencerImages: string[]; setInfluencerImages: React.Dispatch<React.SetStateAction<string[]>>;
  aspectRatio: string; setAspectRatio: (v: string) => void;
  visualStyle: string; setVisualStyle: (v: string) => void;
  script: { scenes: Scene[]; videoDescription: string; influencerProfile: string } | null;
  setScript: React.Dispatch<React.SetStateAction<{ scenes: Scene[]; videoDescription: string; influencerProfile: string } | null>>;
  finalVideoUrl: string | null; setFinalVideoUrl: React.Dispatch<React.SetStateAction<string | null>>;
  thumbnailUrl: string | null; setThumbnailUrl: React.Dispatch<React.SetStateAction<string | null>>;
  // Brief fields
  brandId: string; setBrandId: (v: string) => void;
  campaignId: string; setCampaignId: (v: string) => void;
  productCategoryId: string; setProductCategoryId: (v: string) => void;
  targetAudience: string; setTargetAudience: (v: string) => void;
  offerSummary: string; setOfferSummary: (v: string) => void;
  ctaType: string; setCtaType: (v: string) => void;
  trustAngle: string; setTrustAngle: (v: string) => void;
  proofAngle: string; setProofAngle: (v: string) => void;
  toneOfVoice: string; setToneOfVoice: (v: string) => void;
  mustSay: string; setMustSay: (v: string) => void;
  mustAvoid: string; setMustAvoid: (v: string) => void;
  // Reference data
  brands: { id: string; name: string }[];
  campaigns: { id: string; name: string }[];
  categories: { id: string; name: string; code: string }[];
  // Strategy
  strategyResolved: boolean;
  reloadProject: () => Promise<void>;
  handleResolveStrategy: () => Promise<void>;
  isResolvingStrategy: boolean;
  // Video generation
  isGenerating: boolean;
  genError: string | null; setGenError: (v: string | null) => void;
  sceneErrors: Record<number, string>;
  loadingFrames: Record<number, boolean>;
  loadingVideos: Record<number, boolean>;
  currentPreviewIndex: number;
  handleGenerateScript: () => void;
  handleGenerateStoryboard: () => void;
  handleGenerateFrame: (index: number) => void;
  handleGenerateSceneVideo: (index: number) => void;
  handleGenerateVideo: () => void;
  handleCancelVideoGeneration: () => void;
  handleDownloadVideo: (url: string | null, name: string) => void;
  // Asset picker (project-scoped)
  isAssetPickerOpen: boolean; setIsAssetPickerOpen: (v: boolean) => void;
  assetPickerType: 'product' | 'influencer'; setAssetPickerType: (v: 'product' | 'influencer') => void;
  handleProjectFileUpload: (e: React.ChangeEvent<HTMLInputElement>, target: 'product' | 'kol') => void;
  handleProjectAssetSelect: (asset: Asset, target: 'product' | 'influencer') => Promise<void>;
  sceneAssetSuggestions: Record<string, SceneAssetSuggestions>;
  reloadSceneAssetSuggestions: () => Promise<void>;
  handleSelectSceneAsset: (scenePlanId: string, assetId: string, target: 'product' | 'influencer') => Promise<void>;
  isUpdatingSceneAssets: boolean;
};

const ProjectEditorContext = createContext<ProjectEditorContextValue | null>(null);

export function ProjectEditorProvider({ children }: { children: React.ReactNode }) {
  const { id: projectId = '', step } = useParams<{ id: string; step: string }>();
  const currentStep = (step ?? 'brief') as EditorStep;

  const { saveAssetToLibrary } = useAssetContext();

  const editor = useProjectEditor(projectId, currentStep);

  const videoGen = useVideoGeneration({
    productDesc: editor.productDesc,
    productImages: editor.productImages,
    influencerImages: editor.influencerImages,
    aspectRatio: editor.aspectRatio,
    visualStyle: editor.visualStyle,
    script: editor.script,
    setScript: editor.setScript,
    setFinalVideoUrl: editor.setFinalVideoUrl,
    setThumbnailUrl: editor.setThumbnailUrl,
    currentProjectId: projectId,
    saveAssetToLibrary,
    finalVideoUrl: editor.finalVideoUrl,
  });

  // Strategy resolution
  const [isResolvingStrategy, setIsResolvingStrategy] = useState(false);

  // Flush the current brief state to DB before calling strategy resolution,
  // preventing the race condition where debounce hasn't fired yet.
  const flushBriefSync = React.useCallback(async () => {
    if (!projectId || !editor.project) return;
    await fetch(`/api/creative-projects/${projectId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: editor.project.name,
        aspectRatio: editor.aspectRatio,
        objective: editor.productDesc,
        visualStyle: editor.visualStyle,
        brandId: editor.brandId || undefined,
        campaignId: editor.campaignId || undefined,
        productCategoryId: editor.productCategoryId || undefined,
        targetAudienceSummary: editor.targetAudience || undefined,
        offerSummary: editor.offerSummary || undefined,
        ctaType: editor.ctaType || undefined,
        trustAngle: editor.trustAngle || undefined,
        proofAngle: editor.proofAngle || undefined,
        toneOfVoice: editor.toneOfVoice || undefined,
        mustSay: editor.mustSay ? editor.mustSay.split(',').map((s: string) => s.trim()).filter(Boolean) : [],
        mustAvoid: editor.mustAvoid ? editor.mustAvoid.split(',').map((s: string) => s.trim()).filter(Boolean) : [],
      }),
    }).catch(err => console.error('Flush brief sync failed:', err));
  }, [
    projectId, editor.project, editor.aspectRatio, editor.productDesc, editor.visualStyle,
    editor.brandId, editor.campaignId, editor.productCategoryId, editor.targetAudience,
    editor.offerSummary, editor.ctaType, editor.trustAngle, editor.proofAngle,
    editor.toneOfVoice, editor.mustSay, editor.mustAvoid,
  ]);

  const handleResolveStrategy = async () => {
    if (!projectId) return;
    setIsResolvingStrategy(true);
    try {
      // Flush brief to DB first to avoid race with debounce
      await flushBriefSync();
      const res = await fetch(`/api/creative-projects/${projectId}/resolve-strategy`, { method: 'POST' });
      if (!res.ok) throw new Error('Phân tích chiến lược thất bại');
      const data = await res.json();
      editor.setProjectStatus(data.status || 'strategy_ready');
      await editor.reloadProject();
    } catch (err) {
      console.error('Strategy resolution error:', err);
    } finally {
      setIsResolvingStrategy(false);
    }
  };

  // Asset picker state (project-scoped)
  const [isAssetPickerOpen, setIsAssetPickerOpen] = useState(false);
  const [assetPickerType, setAssetPickerType] = useState<'product' | 'influencer'>('product');
  const [sceneAssetSuggestions, setSceneAssetSuggestions] = useState<Record<string, SceneAssetSuggestions>>({});
  const [isUpdatingSceneAssets, setIsUpdatingSceneAssets] = useState(false);

  const reloadSceneAssetSuggestions = React.useCallback(async () => {
    if (!projectId || !editor.project?.scenePlans?.length) {
      setSceneAssetSuggestions({});
      return;
    }

    try {
      const res = await fetch(`/api/creative-projects/${projectId}/asset-suggestions`);
      if (!res.ok) throw new Error('Failed to fetch asset suggestions');
      const data = await res.json();
      const nextSuggestions: SceneAssetSuggestions[] = Array.isArray(data.suggestions) ? data.suggestions : [];
      setSceneAssetSuggestions(
        nextSuggestions.reduce((acc: Record<string, SceneAssetSuggestions>, suggestion) => {
          if (suggestion?.scenePlanId) acc[suggestion.scenePlanId] = suggestion as SceneAssetSuggestions;
          return acc;
        }, {})
      );
    } catch (err) {
      console.error('Failed to load scene asset suggestions:', err);
      setSceneAssetSuggestions({});
    }
  }, [editor.project?.scenePlans?.length, projectId]);

  React.useEffect(() => {
    void reloadSceneAssetSuggestions();
  }, [reloadSceneAssetSuggestions]);

  const handleProjectFileUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'product' | 'kol',
  ) => {
    const files = e.target.files;
    if (!files) return;
    Array.from(files).forEach((file: File) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64 = reader.result as string;
        if (target === 'product') {
          editor.setProductImages(prev => [...prev, base64]);
          if (projectId) {
            fetch(`/api/creative-projects/${projectId}/assets`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                kind: 'product_image',
                storageKey: base64,
                usageRole: 'product_reference',
                title: 'Product Reference',
                mimeType: file.type || 'image/jpeg',
                tags: ['auto-upload'],
              }),
            }).catch(err => console.error('Failed to save project product asset:', err));
          } else {
            saveAssetToLibrary(base64, 'product', ['auto-upload']);
          }
        } else {
          editor.setInfluencerImages(prev => [...prev, base64]);
          if (projectId) {
            fetch(`/api/creative-projects/${projectId}/assets`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                kind: 'persona_image',
                storageKey: base64,
                usageRole: 'influencer_reference',
                title: 'Influencer Reference',
                mimeType: file.type || 'image/jpeg',
                tags: ['auto-upload'],
              }),
            }).catch(err => console.error('Failed to save project influencer asset:', err));
          } else {
            saveAssetToLibrary(base64, 'influencer', ['auto-upload']);
          }
        }
      };
      reader.readAsDataURL(file);
    });
    if (e.target) e.target.value = '';
  };

  const handleProjectAssetSelect = React.useCallback(async (asset: Asset, target: 'product' | 'influencer') => {
    if (!projectId) return;

    try {
      const res = await fetch(`/api/creative-projects/${projectId}/assets`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          assetId: asset.id,
          usageRole: target === 'product' ? 'product_reference' : 'influencer_reference',
        }),
      });
      if (!res.ok) throw new Error('Failed to attach asset to project');

      if (target === 'product') {
        editor.setProductImages(prev => prev.includes(asset.storageKey) ? prev : [...prev, asset.storageKey]);
      } else {
        editor.setInfluencerImages(prev => prev.includes(asset.storageKey) ? prev : [...prev, asset.storageKey]);
        if (asset.creatorPersonaId) {
          const personaRes = await fetch(`/api/creative-projects/${projectId}/personas`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ creatorPersonaId: asset.creatorPersonaId, role: 'primary' }),
          });
          if (!personaRes.ok) throw new Error('Failed to attach persona to project');
        }
      }

      await editor.reloadProject();
      await reloadSceneAssetSuggestions();
    } catch (err) {
      console.error('Failed to attach library asset to project:', err);
    }
  }, [editor, projectId, reloadSceneAssetSuggestions]);

  const handleSelectSceneAsset = React.useCallback(async (
    scenePlanId: string,
    assetId: string,
    target: 'product' | 'influencer',
  ) => {
    if (!editor.script) return;
    const scene = editor.script.scenes.find((entry) => entry.scenePlanId === scenePlanId);
    if (!scene) return;

    const previousParams = (scene.generationParams || {}) as Record<string, unknown>;
    const curSelectedProduct = Array.isArray(previousParams.selectedProductAssetIds)
      ? (previousParams.selectedProductAssetIds as string[]) : [];
    const curSelectedInfluencer = Array.isArray(previousParams.selectedInfluencerAssetIds)
      ? (previousParams.selectedInfluencerAssetIds as string[]) : [];

    // Toggle: clicking an already-selected asset deselects it
    const newSelectedProduct = target === 'product'
      ? (curSelectedProduct.includes(assetId) ? curSelectedProduct.filter(id => id !== assetId) : [assetId])
      : curSelectedProduct;
    const newSelectedInfluencer = target === 'influencer'
      ? (curSelectedInfluencer.includes(assetId) ? curSelectedInfluencer.filter(id => id !== assetId) : [assetId])
      : curSelectedInfluencer;

    // Optimistic update — immediate visual feedback before async ops
    setSceneAssetSuggestions(prev => {
      const existing = prev[scenePlanId];
      if (!existing) return prev;
      return {
        ...prev,
        [scenePlanId]: {
          ...existing,
          selectedProductAssetIds: newSelectedProduct,
          selectedInfluencerAssetIds: newSelectedInfluencer,
        },
      };
    });

    const nextParams = {
      ...previousParams,
      selectedProductAssetIds: newSelectedProduct,
      selectedInfluencerAssetIds: newSelectedInfluencer,
    };

    setIsUpdatingSceneAssets(true);
    try {
      const res = await fetch(`/api/scene-plans/${scenePlanId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ generationParams: nextParams }),
      });
      if (!res.ok) throw new Error('Failed to update scene asset selection');
      await reloadSceneAssetSuggestions();
    } catch (err) {
      console.error('Failed to update scene asset selection:', err);
      // Revert optimistic update on failure
      await reloadSceneAssetSuggestions();
    } finally {
      setIsUpdatingSceneAssets(false);
    }
  }, [editor, reloadSceneAssetSuggestions]);

  const value: ProjectEditorContextValue = {
    projectId,
    project: editor.project,
    projectName: editor.projectName,
    projectStatus: editor.projectStatus,
    strategySnapshot: editor.project?.brief?.strategySnapshot || null,
    isLoading: editor.isLoading,
    productDesc: editor.productDesc, setProductDesc: editor.setProductDesc,
    productImages: editor.productImages, setProductImages: editor.setProductImages,
    influencerImages: editor.influencerImages, setInfluencerImages: editor.setInfluencerImages,
    aspectRatio: editor.aspectRatio, setAspectRatio: editor.setAspectRatio,
    visualStyle: editor.visualStyle, setVisualStyle: editor.setVisualStyle,
    script: editor.script, setScript: editor.setScript,
    finalVideoUrl: editor.finalVideoUrl, setFinalVideoUrl: editor.setFinalVideoUrl,
    thumbnailUrl: editor.thumbnailUrl, setThumbnailUrl: editor.setThumbnailUrl,
    // Brief fields
    brandId: editor.brandId, setBrandId: editor.setBrandId,
    campaignId: editor.campaignId, setCampaignId: editor.setCampaignId,
    productCategoryId: editor.productCategoryId, setProductCategoryId: editor.setProductCategoryId,
    targetAudience: editor.targetAudience, setTargetAudience: editor.setTargetAudience,
    offerSummary: editor.offerSummary, setOfferSummary: editor.setOfferSummary,
    ctaType: editor.ctaType, setCtaType: editor.setCtaType,
    trustAngle: editor.trustAngle, setTrustAngle: editor.setTrustAngle,
    proofAngle: editor.proofAngle, setProofAngle: editor.setProofAngle,
    toneOfVoice: editor.toneOfVoice, setToneOfVoice: editor.setToneOfVoice,
    mustSay: editor.mustSay, setMustSay: editor.setMustSay,
    mustAvoid: editor.mustAvoid, setMustAvoid: editor.setMustAvoid,
    brands: editor.brands,
    campaigns: editor.campaigns,
    categories: editor.categories,
    strategyResolved: editor.strategyResolved,
    reloadProject: editor.reloadProject,
    handleResolveStrategy,
    isResolvingStrategy,
    // Generation
    isGenerating: videoGen.isGenerating,
    genError: videoGen.genError, setGenError: videoGen.setGenError,
    sceneErrors: videoGen.sceneErrors,
    loadingFrames: videoGen.loadingFrames,
    loadingVideos: videoGen.loadingVideos,
    currentPreviewIndex: videoGen.currentPreviewIndex,
    handleGenerateScript: videoGen.handleGenerateScript,
    handleGenerateStoryboard: videoGen.handleGenerateStoryboard,
    handleGenerateFrame: videoGen.handleGenerateFrame,
    handleGenerateSceneVideo: videoGen.handleGenerateSceneVideo,
    handleGenerateVideo: videoGen.handleGenerateVideo,
    handleCancelVideoGeneration: videoGen.handleCancelVideoGeneration,
    handleDownloadVideo: videoGen.handleDownloadVideo,
    isAssetPickerOpen, setIsAssetPickerOpen,
    assetPickerType, setAssetPickerType,
    handleProjectFileUpload,
    handleProjectAssetSelect,
    sceneAssetSuggestions,
    reloadSceneAssetSuggestions,
    handleSelectSceneAsset,
    isUpdatingSceneAssets,
  };

  return (
    <ProjectEditorContext.Provider value={value}>
      {children}
    </ProjectEditorContext.Provider>
  );
}

export function useProjectEditorContext() {
  const ctx = useContext(ProjectEditorContext);
  if (!ctx) throw new Error('useProjectEditorContext must be used within ProjectEditorProvider');
  return ctx;
}
