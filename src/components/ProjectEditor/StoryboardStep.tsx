import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertTriangle, ChevronDown, ChevronUp, Download, Image as ImageIcon, Layers, Loader2, MessageSquarePlus, RotateCcw, Sparkles, Video } from 'lucide-react';
import { useProjectEditorContext } from '../../contexts/ProjectEditorContext';

export function StoryboardStep() {
  const {
    script, setScript, aspectRatio, isGenerating, genError,
    loadingFrames, loadingVideos, sceneErrors,
    handleGenerateFrame, handleGenerateSceneVideo, handleGenerateVideo,
    handleDownloadVideo, projectName, visualStyle,
    sceneAssetSuggestions, handleSelectSceneAsset, isUpdatingSceneAssets,
  } = useProjectEditorContext();

  const [promptVisibleMap, setPromptVisibleMap] = useState<Record<number, boolean>>({});
  const [isBatchRendering, setIsBatchRendering] = useState(false);
  const [correctionNotesMap, setCorrectionNotesMap] = useState<Record<number, string>>({});
  const [correctionOpenMap, setCorrectionOpenMap] = useState<Record<number, boolean>>({});

  const sceneCount = script?.scenes.length || 0;
  const frameCount = script?.scenes.filter((scene) => scene.imageUrl).length || 0;
  const canGenerateVideo = !isGenerating && frameCount > 0;

  const togglePrompt = (index: number) => {
    setPromptVisibleMap(prev => ({ ...prev, [index]: !prev[index] }));
  };

  const toggleCorrectionNotes = (index: number) => {
    setCorrectionOpenMap(prev => ({ ...prev, [index]: !prev[index] }));
    // Initialize draft from existing generationParams if not yet set
    if (!correctionOpenMap[index] && script?.scenes[index]) {
      const existing = script.scenes[index].generationParams?.correctionNotes;
      if (typeof existing === 'string' && !(index in correctionNotesMap)) {
        setCorrectionNotesMap(prev => ({ ...prev, [index]: existing }));
      }
    }
  };

  // Save correctionNotes to scene_plans.generation_params, then re-render
  const handleReRenderWithCorrections = async (index: number) => {
    if (!script) return;
    const scene = script.scenes[index];
    const notes = correctionNotesMap[index]?.trim() || '';

    // Update local state
    const updatedParams = { ...(scene.generationParams || {}), correctionNotes: notes || undefined };
    const updatedScenes = [...script.scenes];
    updatedScenes[index] = { ...updatedScenes[index], generationParams: updatedParams };
    setScript({ ...script, scenes: updatedScenes });

    // Persist to server if scene has a scenePlanId
    if (scene.scenePlanId) {
      try {
        await fetch(`/api/scene-plans/${scene.scenePlanId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ generationParams: updatedParams }),
        });
      } catch {
        // Non-blocking — render will still use whatever is in DB
      }
    }

    await handleGenerateFrame(index);
  };

  const handleBatchRender = async () => {
    if (!script || isBatchRendering) return;
    setIsBatchRendering(true);
    const scenes = script.scenes;
    for (let i = 0; i < scenes.length; i++) {
      if (!scenes[i].imageUrl) {
        await handleGenerateFrame(i);
      }
    }
    setIsBatchRendering(false);
  };

  return (
    <div className="flex h-full flex-col gap-4">
      {/* Top action bar */}
      <div className="flex items-center gap-3 flex-wrap">
        {genError && (
          <div className="rounded-full border border-red-500/20 bg-red-500/10 px-3 py-2 text-[10px] font-mono text-red-300 shrink-0">
            {genError}
          </div>
        )}
        <div className="ml-auto flex items-center gap-3">
          <button
            disabled={isBatchRendering || Object.values(loadingFrames).some(Boolean)}
            onClick={handleBatchRender}
            className="inline-flex items-center gap-2 rounded-full border border-accent-indigo/40 bg-accent-indigo/10 px-4 py-2.5 text-[10px] font-bold uppercase tracking-widest text-accent-indigo transition-colors hover:bg-accent-indigo/20 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {isBatchRendering ? (
              <><Loader2 size={12} className="animate-spin" /> Đang render tất cả...</>
            ) : (
              <><Layers size={12} /> Render tất cả frame</>
            )}
          </button>
          <button
            disabled={!canGenerateVideo}
            onClick={handleGenerateVideo}
            className="rounded-full bg-white px-5 py-3 text-[10px] font-bold uppercase tracking-widest text-black transition-colors hover:bg-accent-cyan disabled:cursor-not-allowed disabled:opacity-40"
            title={frameCount === 0 ? 'Cần ít nhất 1 frame để tạo video' : undefined}
          >
            {isGenerating ? 'Đang render...' : `Hoàn tất video (${frameCount}/${sceneCount} frame)`}
          </button>
        </div>
      </div>

      {/* Scene cards */}
      <div className="flex-1 overflow-y-auto pr-2">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {script?.scenes.map((scene, index) => {
              const suggestion = scene.scenePlanId ? sceneAssetSuggestions[scene.scenePlanId] : undefined;
              const sceneError = sceneErrors?.[index];
              const promptVisible = !!promptVisibleMap[index];

              return (
                <div key={index} className="overflow-hidden rounded-3xl border border-white/10 bg-black/20">
                  <motion.div
                    initial={{ opacity: 0, scale: 0.98 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className={`relative group overflow-hidden border-b border-white/10 ${
                      aspectRatio === '1:1' ? 'aspect-square' : aspectRatio === '16:9' ? 'aspect-video' : 'aspect-[9/16]'
                    }`}
                  >
                    {scene.imageUrl && !loadingFrames[index] && !loadingVideos[index] ? (
                      <>
                        {scene.videoUrl ? (
                          <video src={scene.videoUrl} className="h-full w-full object-cover" autoPlay loop muted playsInline />
                        ) : (
                          <img src={scene.imageUrl} className="h-full w-full object-cover" referrerPolicy="no-referrer" />
                        )}

                        <div className="absolute left-3 top-3 flex items-center gap-2">
                          <span className="rounded-full border border-black/20 bg-black/50 px-2 py-1 text-[10px] font-mono text-white">
                            Cảnh {String(index + 1).padStart(2, '0')}
                          </span>
                          {scene.videoUrl && (
                            <span className="rounded-full border border-accent-cyan/20 bg-accent-cyan/10 px-2 py-1 text-[10px] font-mono text-accent-cyan">
                              Clip
                            </span>
                          )}
                        </div>

                        {/* Action buttons — always visible as small icons, larger on hover */}
                        <div className="absolute right-3 top-3 z-20 flex flex-col gap-2">
                          {scene.videoUrl ? (
                            <>
                              <button
                                onClick={() => handleGenerateSceneVideo(index)}
                                className="rounded-full bg-black/65 p-2 text-white transition-colors hover:bg-black"
                                title="Tạo lại clip"
                              >
                                <RotateCcw size={14} />
                              </button>
                              <button
                                onClick={() => handleDownloadVideo(scene.videoUrl!, `${projectName || 'scene'}_${index + 1}`)}
                                className="rounded-full border border-accent-cyan/50 bg-accent-cyan/80 p-2 text-black shadow-lg transition-colors hover:bg-accent-cyan"
                                title="Tải clip"
                              >
                                <Download size={14} />
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                onClick={() => handleGenerateFrame(index)}
                                className="rounded-full bg-black/65 p-2 text-white transition-colors hover:bg-black"
                                title="Tạo lại frame"
                              >
                                <RotateCcw size={14} />
                              </button>
                              <button
                                onClick={() => handleGenerateSceneVideo(index)}
                                className="rounded-full border border-accent-cyan/50 bg-accent-cyan/80 p-2 text-black shadow-lg transition-colors hover:bg-accent-cyan"
                                title="Tạo clip"
                              >
                                <Video size={14} />
                              </button>
                            </>
                          )}
                        </div>

                        {/* Prompt toggle button */}
                        <button
                          onClick={() => togglePrompt(index)}
                          className="absolute bottom-2 right-2 z-20 rounded-full border border-white/20 bg-black/60 px-2 py-1 text-[9px] font-mono text-slate-300 hover:bg-black/80 transition-colors flex items-center gap-1"
                        >
                          <Sparkles size={9} />
                          {promptVisible ? <ChevronDown size={9} /> : <ChevronUp size={9} />}
                        </button>

                        {promptVisible && (
                          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black via-black/80 to-transparent p-4 pt-8">
                            <p className="text-[11px] italic leading-tight text-slate-100 line-clamp-4">{scene.visual}</p>
                          </div>
                        )}
                      </>
                    ) : loadingVideos[index] ? (
                      <div className="relative h-full w-full bg-bg-secondary">
                        <AnimatePresence mode="wait">
                          {scene.imageUrl && (
                            <motion.div
                              key={`video-loading-${index}`}
                              initial={{ opacity: 0, scale: 1.1 }}
                              animate={{ opacity: 1, scale: 1 }}
                              exit={{ opacity: 0 }}
                              transition={{ duration: 1.5, ease: 'easeOut' }}
                              className="absolute inset-0"
                            >
                              <img src={scene.imageUrl} className="h-full w-full object-cover opacity-60" referrerPolicy="no-referrer" />
                              <div className="absolute inset-0 bg-gradient-to-t from-black via-black/50 to-transparent" />
                            </motion.div>
                          )}
                        </AnimatePresence>
                        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-4 p-6 text-center">
                          <div className="relative">
                            <div className="absolute inset-0 animate-ping rounded-full border-2 border-accent-cyan/10" />
                            <div className="relative flex h-11 w-11 items-center justify-center rounded-full border border-accent-cyan/20 bg-accent-cyan/5">
                              <Loader2 className="animate-spin text-accent-cyan" size={20} />
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] font-black uppercase tracking-[0.2em] text-accent-cyan">Đang render clip</div>
                            <p className="mt-2 line-clamp-2 text-[11px] italic leading-relaxed text-slate-200">{scene.voiceover}</p>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center gap-3 p-6 text-center">
                        {loadingFrames[index] ? (
                          <>
                            <Loader2 className="animate-spin text-accent-cyan" size={24} />
                            <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                              {`Đang tạo frame ${index + 1}`}
                            </p>
                          </>
                        ) : (
                          <>
                            <div className="flex h-11 w-11 items-center justify-center rounded-full border border-white/10 bg-white/5 text-slate-500">
                              <ImageIcon size={20} />
                            </div>
                            <button
                              onClick={() => handleGenerateFrame(index)}
                              className="rounded-xl bg-accent-cyan px-4 py-2 text-[10px] font-black uppercase tracking-widest text-black transition-all hover:bg-white"
                            >
                              Tạo frame
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </motion.div>

                  <div className="space-y-4 p-4">
                    {/* Per-scene error */}
                    {sceneError && (
                      <div className="flex items-start gap-2 rounded-lg border border-red-500/20 bg-red-500/10 px-3 py-2">
                        <AlertTriangle size={12} className="mt-0.5 shrink-0 text-red-400" />
                        <p className="text-[10px] text-red-300 leading-relaxed">{sceneError}</p>
                      </div>
                    )}

                    <div>
                      <div className="text-[9px] font-black uppercase tracking-[0.2em] text-slate-500">Lời thoại</div>
                      <p className="mt-2 text-[12px] leading-relaxed text-slate-300">{scene.voiceover}</p>
                    </div>

                    {suggestion && (
                      <div className="space-y-3 rounded-2xl border border-white/5 bg-white/[0.03] p-3">
                        <div className="flex items-center justify-between">
                          <div className="text-[9px] font-black uppercase tracking-[0.2em] text-slate-500">Reference của scene</div>
                          {isUpdatingSceneAssets && (
                            <div className="text-[9px] font-mono text-accent-cyan">Đang lưu...</div>
                          )}
                        </div>

                        <div className="space-y-2">
                          <div className="text-[8px] uppercase tracking-widest text-slate-500">Sản phẩm</div>
                          <div className="flex flex-wrap gap-2">
                            {suggestion.suggestedProductAssets.map((asset) => {
                              const isSelected = suggestion.selectedProductAssetIds.includes(asset.id);
                              return (
                                <button
                                  key={asset.id}
                                  onClick={() => handleSelectSceneAsset(scene.scenePlanId!, asset.id, 'product')}
                                  className={`relative h-14 w-14 overflow-hidden rounded-xl border transition-all ${
                                    isSelected ? 'border-accent-cyan ring-2 ring-accent-cyan/20' : 'border-white/10 hover:border-white/30'
                                  }`}
                                  title={asset.title}
                                >
                                  <img src={asset.storageKey} className="h-full w-full object-cover" referrerPolicy="no-referrer" />
                                  {isSelected && <div className="absolute inset-0 border-2 border-accent-cyan" />}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div className="space-y-2">
                          <div className="text-[8px] uppercase tracking-widest text-slate-500">Influencer</div>
                          <div className="flex flex-wrap gap-2">
                            {suggestion.suggestedInfluencerAssets.map((asset) => {
                              const isSelected = suggestion.selectedInfluencerAssetIds.includes(asset.id);
                              return (
                                <button
                                  key={asset.id}
                                  onClick={() => handleSelectSceneAsset(scene.scenePlanId!, asset.id, 'influencer')}
                                  className={`relative h-14 w-14 overflow-hidden rounded-xl border transition-all ${
                                    isSelected ? 'border-accent-indigo ring-2 ring-accent-indigo/20' : 'border-white/10 hover:border-white/30'
                                  }`}
                                  title={asset.title}
                                >
                                  <img src={asset.storageKey} className="h-full w-full object-cover" referrerPolicy="no-referrer" />
                                  {isSelected && <div className="absolute inset-0 border-2 border-accent-indigo" />}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Correction notes — always shown */}
                    <div className="space-y-2 pt-1 border-t border-white/5">
                      <button
                        onClick={() => toggleCorrectionNotes(index)}
                        className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-widest text-slate-500 hover:text-accent-cyan transition-colors"
                      >
                        <MessageSquarePlus size={11} />
                        {correctionOpenMap[index] ? 'Ẩn ghi chú sửa' : 'Thêm ghi chú sửa'}
                      </button>

                      {correctionOpenMap[index] && (
                        <textarea
                          value={correctionNotesMap[index] ?? ''}
                          onChange={e => setCorrectionNotesMap(prev => ({ ...prev, [index]: e.target.value }))}
                          placeholder="VD: Nền phải trắng, tóc persona phải dài..."
                          rows={2}
                          className="w-full bg-black/40 border border-accent-indigo/20 rounded-lg p-2 text-[11px] text-slate-200 placeholder:text-slate-600 focus:border-accent-indigo outline-none resize-none"
                        />
                      )}

                      <button
                        disabled={loadingFrames[index]}
                        onClick={() => handleReRenderWithCorrections(index)}
                        className="w-full flex items-center justify-center gap-2 rounded-lg bg-accent-indigo/10 border border-accent-indigo/30 py-2 text-[10px] font-bold uppercase tracking-widest text-accent-indigo hover:bg-accent-indigo/20 transition-all disabled:opacity-40"
                      >
                        <RotateCcw size={11} />
                        Tạo lại frame
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
    </div>
  );
}

