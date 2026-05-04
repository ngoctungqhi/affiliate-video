import React, { useState, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import type { Scene } from '../types';
import {
  generateStoryboardFrame,
  generateVideoFromStoryboard,
  pollRenderJobStatus,
  pollVideoOperation,
  renderScenePlanClip,
  renderScenePlanFrame,
} from '../lib/gemini';

interface UseVideoGenerationDeps {
  productDesc: string;
  productImages: string[];
  influencerImages: string[];
  aspectRatio: string;
  visualStyle: string;
  script: { scenes: Scene[]; videoDescription: string; influencerProfile: string } | null;
  setScript: React.Dispatch<React.SetStateAction<{ scenes: Scene[]; videoDescription: string; influencerProfile: string } | null>>;
  setFinalVideoUrl: React.Dispatch<React.SetStateAction<string | null>>;
  setThumbnailUrl: React.Dispatch<React.SetStateAction<string | null>>;
  currentProjectId: string | null;
  saveAssetToLibrary: (data: string, type: 'product' | 'influencer' | 'thumbnail' | 'other', autoTags?: string[]) => Promise<void>;
  finalVideoUrl: string | null;
}

export function useVideoGeneration(deps: UseVideoGenerationDeps) {
  const {
    productDesc, productImages, influencerImages,
    aspectRatio, visualStyle,
    script, setScript,
    setFinalVideoUrl, setThumbnailUrl,
    currentProjectId, saveAssetToLibrary,
    finalVideoUrl,
  } = deps;

  const navigate = useNavigate();
  const { id: projectId, step } = useParams<{ id: string; step: string }>();

  const [isGenerating, setIsGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);
  const [sceneErrors, setSceneErrors] = useState<Record<number, string>>({});
  const [loadingFrames, setLoadingFrames] = useState<Record<number, boolean>>({});
  const [loadingVideos, setLoadingVideos] = useState<Record<number, boolean>>({});
  const [currentPreviewIndex, setCurrentPreviewIndex] = useState(0);

  const pollingCancelRef = useRef(false);
  // Track per-scene polling cancel tokens (index → cancelled flag)
  const scenePollingCancelRefs = useRef<Record<number, boolean>>({});

  const navigateToStep = (newStep: string) => {
    navigate(`/projects/${projectId}/${newStep}`);
  };

  const mapProjectScenes = (proj: any): Scene[] =>
    (proj.scenePlans || []).map((sp: any) => ({
      visual: sp.visualPrompt || sp.objective || '',
      voiceover: sp.voiceoverText || '',
      duration: sp.targetDurationSeconds || 5,
      timecode: sp.generationParams?.timecode,
      textOverlay: sp.generationParams?.textOverlay,
      spoken: sp.voiceoverText || '',
      proofRequirements: sp.proofRequirements || [],
      generationParams: sp.generationParams || {},
      imageUrl: sp.imageUrl || undefined,
      videoUrl: sp.videoUrl || undefined,
      scenePlanId: sp.id,
    }));

  const updateSceneAt = (
    currentScript: { scenes: Scene[]; videoDescription: string; influencerProfile: string },
    index: number,
    patch: Partial<Scene>
  ) => {
    const updatedScenes = [...currentScript.scenes];
    updatedScenes[index] = { ...updatedScenes[index], ...patch };
    setScript({ ...currentScript, scenes: updatedScenes });
  };

  // Cycle preview scenes during rendering
  React.useEffect(() => {
    if (step === 'render' && !finalVideoUrl && script && isGenerating) {
      const duration = script.scenes[currentPreviewIndex]?.duration || 3;
      const interval = setTimeout(() => {
        setCurrentPreviewIndex((prev) => (prev + 1) % script.scenes.length);
      }, duration * 1000);
      return () => clearTimeout(interval);
    }
  }, [step, finalVideoUrl, script, currentPreviewIndex, isGenerating]);

  const handleGenerateScript = async () => {
    if (!projectId || !productDesc || productImages.length === 0 || influencerImages.length === 0) return;
    setIsGenerating(true);
    setGenError(null);
    try {
      const check = await fetch(`/api/creative-projects/${projectId}`);
      const proj = await check.json();
      if (!proj.selectedTemplateId) {
        throw new Error('Please resolve strategy before generating scene plans.');
      }

      const genRes = await fetch(`/api/creative-projects/${projectId}/generate-scene-plans`, { method: 'POST' });
      if (!genRes.ok) {
        const errorData = await genRes.json().catch(() => ({}));
        throw new Error(errorData.error || 'Scene plan generation failed');
      }
      await genRes.json();

      const projRes = await fetch(`/api/creative-projects/${projectId}`);
      const refreshedProject = await projRes.json();
      if (refreshedProject.scenePlans?.length > 0) {
        setScript({
          scenes: mapProjectScenes(refreshedProject),
          videoDescription:
            refreshedProject.brief?.strategySnapshot?.contentPackage?.contentAngle
            || refreshedProject.brief?.objective
            || '',
          influencerProfile:
            refreshedProject.brief?.strategySnapshot?.contentPackage?.personaVisualProfile
            || refreshedProject.brief?.strategySnapshot?.personaVisualProfile
            || refreshedProject.brief?.strategySnapshot?.personaName
            || '',
        });
        navigateToStep('script');
        return;
      }

      throw new Error('Scene plan generation returned no scenes');
    } catch (error: any) {
      console.error("Script generation failed", error);
      setGenError(error.message || 'Scene plan generation failed');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleGenerateStoryboard = async () => {
    if (!script) return;
    navigateToStep('storyboard');
  };

  const handleGenerateFrame = async (index: number) => {
    if (!script) return;
    setLoadingFrames(prev => ({ ...prev, [index]: true }));
    setSceneErrors(prev => { const n = { ...prev }; delete n[index]; return n; });
    setGenError(null);
    try {
      console.log(`Starting generation for frame ${index}...`);
      const scene = script.scenes[index];
      let imageUrl: string | undefined;

      if (scene.scenePlanId) {
        const result = await renderScenePlanFrame(scene.scenePlanId);
        imageUrl = result.imageUrl;
        if (result.referenceQa) {
          scene.generationParams = {
            ...(scene.generationParams || {}),
            referenceQa: result.referenceQa,
          };
        }
      } else {
        imageUrl = await generateStoryboardFrame(
          scene.visual,
          aspectRatio,
          visualStyle,
          script.influencerProfile,
          influencerImages[0],
          productImages,
          {
            textOverlay: scene.textOverlay,
            proofRequirements: scene.proofRequirements,
            complianceNotes: typeof scene.generationParams?.complianceNotes === 'string'
              ? scene.generationParams.complianceNotes
              : undefined,
            contentAngle: typeof scene.generationParams?.contentAngle === 'string'
              ? scene.generationParams.contentAngle
              : undefined,
            productVisualProfile: typeof scene.generationParams?.productVisualProfile === 'string'
              ? scene.generationParams.productVisualProfile
              : undefined,
          }
        );
      }

      if (imageUrl) {
        updateSceneAt(script, index, {
          imageUrl,
          generationParams: scene.generationParams,
        });
        if (index === 0) {
          setThumbnailUrl(imageUrl);
          saveAssetToLibrary(imageUrl, 'thumbnail', [currentProjectId || 'temp', 'auto-generated']);
        }
      }
      else {
        throw new Error("No image URL returned from generative engine.");
      }
    } catch (error: any) {
      console.error(`Generation of frame ${index} failed`, error);
      setSceneErrors(prev => ({ ...prev, [index]: error.message || 'Tạo frame thất bại' }));
    } finally {
      setLoadingFrames(prev => ({ ...prev, [index]: false }));
    }
  };

  const handleGenerateSceneVideo = async (index: number) => {
    if (!script) return;
    // Cancel any previous polling for this scene index
    scenePollingCancelRefs.current[index] = false;
    setLoadingVideos(prev => ({ ...prev, [index]: true }));
    setSceneErrors(prev => { const n = { ...prev }; delete n[index]; return n; });
    try {
      const scene = script.scenes[index];
      const useScenePlanRender = !!scene.scenePlanId;

      const pollVideoOp = async (encodedOpName: string) => {
        if (scenePollingCancelRefs.current[index]) return;
        try {
          const status = await pollVideoOperation(encodedOpName);
          if (status.done) {
            const videoUrl = status.result?.video?.uri;
            if (videoUrl) {
              updateSceneAt(script, index, { videoUrl });
            }
            setLoadingVideos(prev => ({ ...prev, [index]: false }));
          } else if (!scenePollingCancelRefs.current[index]) {
            setTimeout(() => pollVideoOp(encodedOpName), 5000);
          }
        } catch (pollErr) {
          console.error(`Scene ${index} video poll error`, pollErr);
          setLoadingVideos(prev => ({ ...prev, [index]: false }));
        }
      };

      const pollRenderJob = async (jobId: string) => {
        if (scenePollingCancelRefs.current[index]) return;
        try {
          const status = await pollRenderJobStatus(jobId);
          if (status.status === 'succeeded') {
            const videoUrl = status.outputPayload?.videoUrl;
            if (videoUrl) {
              updateSceneAt(script, index, { videoUrl });
            }
            setLoadingVideos(prev => ({ ...prev, [index]: false }));
          } else if (status.status === 'failed' || status.status === 'cancelled') {
            throw new Error(status.error || `Render job ${status.status}`);
          } else if (!scenePollingCancelRefs.current[index]) {
            setTimeout(() => pollRenderJob(jobId), 5000);
          }
        } catch (pollErr) {
          console.error(`Scene ${index} render job poll error`, pollErr);
          setLoadingVideos(prev => ({ ...prev, [index]: false }));
        }
      };

      if (useScenePlanRender && scene.scenePlanId) {
        const result = await renderScenePlanClip(scene.scenePlanId);
        if (result.status === 'succeeded') {
          const videoUrl = result.videoUrl;
          if (videoUrl) updateSceneAt(script, index, { videoUrl });
          setLoadingVideos(prev => ({ ...prev, [index]: false }));
        } else if (result.jobId) {
          pollRenderJob(result.jobId);
        } else {
          throw new Error('Failed to start scene clip render job');
        }
      } else {
        const result = await generateVideoFromStoryboard(scene.visual, aspectRatio, visualStyle, scene.imageUrl);
        if (result.done) {
          const videoUrl = result.result?.video?.uri;
          if (videoUrl) updateSceneAt(script, index, { videoUrl });
          setLoadingVideos(prev => ({ ...prev, [index]: false }));
        } else {
          pollVideoOp(encodeURIComponent(result.name));
        }
      }
    } catch (error: any) {
      console.error(`Generation of clip ${index} failed`, error);
      setSceneErrors(prev => ({ ...prev, [index]: error?.message || 'Tạo clip thất bại' }));
      setLoadingVideos(prev => ({ ...prev, [index]: false }));
    }
  };

  const handleGenerateVideo = async () => {
    if (!script) return;
    setIsGenerating(true);
    setGenError(null);
    navigateToStep('render');
    pollingCancelRef.current = false;

    try {
      const fullPrompt = script.scenes.map(s => s.visual).join('. ');
      // Use the first rendered frame as reference image for the final video
      const referenceImage = script.scenes.find(s => s.imageUrl)?.imageUrl;
      const initialOp = await generateVideoFromStoryboard(fullPrompt, aspectRatio, visualStyle, referenceImage) as any;

      let operation: any = initialOp;
      // Save the operation name separately so it isn't lost when operation is overwritten by poll responses
      const operationName: string = initialOp.name;

      let done = operation.done || false;
      let pollCount = 0;
      const maxPolls = 60;

      while (!done && pollCount < maxPolls) {
        if (pollingCancelRef.current) {
          throw new Error("Generation cancelled by user.");
        }

        await new Promise(r => setTimeout(r, 5000));

        try {
          operation = await pollVideoOperation(encodeURIComponent(operationName)) as any;
        } catch (pollErr: any) {
          console.warn("Polling attempt failed, retrying...", pollErr);
          pollCount++;
          continue;
        }

        if (operation.done) {
          done = true;
          if (operation.error) {
            const msg = operation.error.message || "";
            if (msg.toLowerCase().includes('safety') || msg.toLowerCase().includes('blocked') || msg.toLowerCase().includes('policy')) {
              throw new Error("Video generation blocked by safety filters. The prompt may contain restricted content.");
            }
            throw new Error(msg || "Video generation failed on server.");
          }
        }
        pollCount++;
      }

      if (done && !operation.error) {
        const video = (operation as any).result?.video || (operation as any).result?.videos?.[0];
        if (video?.uri) {
          setFinalVideoUrl(video.uri);

          // Persist final video as project asset and update status
          if (projectId) {
            fetch(`/api/creative-projects/${projectId}/assets`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ kind: 'final_video', storageKey: video.uri, usageRole: 'final_video', title: 'Final Video', mimeType: 'video/mp4' }),
            }).catch(err => console.error('Failed to persist final video asset:', err));
            fetch(`/api/creative-projects/${projectId}`, {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ status: 'generated' }),
            }).catch(err => console.error('Failed to update project status:', err));
          }

          setThumbnailUrl(prev => {
            if (!prev && script?.scenes?.[0]) {
              generateStoryboardFrame(
                script.scenes[0].visual,
                aspectRatio,
                visualStyle,
                script.influencerProfile,
                influencerImages[0],
                productImages,
                {
                  productVisualProfile: typeof script.scenes[0].generationParams?.productVisualProfile === 'string'
                    ? script.scenes[0].generationParams.productVisualProfile
                    : undefined,
                }
              )
                .then(thumb => {
                  if (thumb) {
                    setThumbnailUrl(thumb);
                    saveAssetToLibrary(thumb, 'thumbnail', [currentProjectId || 'temp', 'auto-generated']);
                  }
                }).catch(e => console.error("Fallback thumbnail gen failed", e));
            }
            return prev;
          });
        } else {
          throw new Error("Video generation completed but no video data was found. This usually happens when the output is blocked by safety filters.");
        }
      }

      if (!done && !pollingCancelRef.current) {
        throw new Error("Video generation timed out. The process is taking longer than expected. You can try polling again in a moment.");
      }
    } catch (error: any) {
      console.error("Video generation failed", error);
      if (error.message === "Generation cancelled by user.") {
        setGenError(null);
        setIsGenerating(false);
        return;
      }
      setGenError(error.message || "An unexpected error occurred during video generation.");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCancelVideoGeneration = () => {
    pollingCancelRef.current = true;
    // Cancel all active scene polling
    Object.keys(scenePollingCancelRefs.current).forEach(k => {
      scenePollingCancelRefs.current[Number(k)] = true;
    });
    setIsGenerating(false);
  };

  const handleDownloadVideo = async (finalVideoUrl: string | null, projectName: string) => {
    if (!finalVideoUrl) return;
    try {
      const response = await fetch(finalVideoUrl);
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.style.display = 'none';
      a.href = url;
      a.download = `${projectName.replace(/\s+/g, '_') || 'viral_video'}.mp4`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error("Failed to download via fetch, falling back to open:", error);
      window.open(finalVideoUrl, '_blank');
    }
  };

  return {
    isGenerating,
    genError, setGenError,
    sceneErrors,
    loadingFrames,
    loadingVideos,
    currentPreviewIndex,
    handleGenerateScript,
    handleGenerateStoryboard,
    handleGenerateFrame,
    handleGenerateSceneVideo,
    handleGenerateVideo,
    handleCancelVideoGeneration,
    handleDownloadVideo,
  };
}
