import { motion, AnimatePresence } from 'motion/react';
import { useNavigate, useParams } from 'react-router-dom';
import { Loader2, Trash2, CheckCircle2, Download } from 'lucide-react';
import { useProjectEditorContext } from '../../contexts/ProjectEditorContext';

export function VideoStep() {
  const {
    aspectRatio, finalVideoUrl, genError, thumbnailUrl,
    script, currentPreviewIndex, isGenerating,
    handleGenerateVideo, handleCancelVideoGeneration, handleDownloadVideo,
    setGenError, setFinalVideoUrl, setScript, setThumbnailUrl,
    projectName,
  } = useProjectEditorContext();

  const navigate = useNavigate();
  const { id: projectId } = useParams<{ id: string }>();

  const goToStoryboard = () => navigate(`/projects/${projectId}/storyboard`);
  const goToInput = () => navigate(`/projects/${projectId}/brief`);
  return (
    <div className="grid grid-cols-12 gap-8 h-full">
      <div className="col-span-7 flex flex-col justify-center items-center">
        <div className={`relative group w-full ${aspectRatio === '16:9' ? 'max-w-xl' : 'max-w-sm'} ${
          aspectRatio === '1:1' ? 'aspect-square' : aspectRatio === '16:9' ? 'aspect-video' : 'aspect-[9/16]'
        } bg-black rounded-[32px] overflow-hidden border-8 border-bg-secondary shadow-[0_0_60px_rgba(0,0,0,0.5)] ring-1 ring-white/10`}>
          {finalVideoUrl ? (
            <motion.video
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              src={finalVideoUrl}
              className="w-full h-full object-cover"
              controls
              autoPlay
              loop
              poster={thumbnailUrl || undefined}
            />
          ) : genError ? (
            <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center space-y-6 bg-red-500/5">
              <div className="w-16 h-16 rounded-full bg-red-500/10 flex items-center justify-center text-red-500">
                <Trash2 size={32} />
              </div>
              <div className="space-y-2">
                <h3 className="text-xl font-bold text-white tracking-widest uppercase">Generation Failed</h3>
                <p className="text-xs text-red-400 font-mono leading-relaxed max-w-[250px] mx-auto">{genError}</p>
              </div>
              <div className="flex flex-col gap-3 w-full max-w-[200px]">
                <button
                  onClick={handleGenerateVideo}
                  className="w-full py-3 bg-white text-black text-[10px] font-black uppercase tracking-widest rounded-full hover:bg-accent-cyan transition-all"
                >
                  Retry Generation
                </button>
                <button
                  onClick={() => { setGenError(null); goToStoryboard(); }}
                  className="w-full py-3 bg-white/5 border border-white/10 text-white text-[10px] font-black uppercase tracking-widest rounded-full hover:bg-white/10 transition-all font-sans"
                >
                  Cancel & Go Back
                </button>
              </div>
            </div>
          ) : (
            <div className="w-full h-full relative bg-bg-secondary">
              <AnimatePresence mode="wait">
                {script?.scenes.map((scene, idx) => idx === currentPreviewIndex && (
                  <motion.div
                    key={idx}
                    initial={{ opacity: 0, scale: 1.1 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 1.5, ease: "easeOut" }}
                    className="absolute inset-0"
                  >
                    <img
                      src={scene.imageUrl}
                      className="w-full h-full object-cover opacity-60"
                      referrerPolicy="no-referrer"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent" />
                  </motion.div>
                ))}
              </AnimatePresence>

              <div className="absolute inset-0 flex flex-col items-center justify-center p-12 text-center space-y-8 z-10">
                <div className="relative">
                  <div className="w-16 h-16 rounded-full border-2 border-accent-cyan/10 animate-ping absolute inset-0" />
                  <div className="w-16 h-16 rounded-full border border-accent-cyan/20 flex items-center justify-center bg-accent-cyan/5 relative z-10">
                    <Loader2 className="animate-spin text-accent-cyan" size={32} />
                  </div>
                </div>
                <div className="space-y-3 pointer-events-none">
                  <h3 className="text-xl font-light text-white tracking-widest uppercase mb-1">Synthesizing</h3>
                  <div className="flex flex-col items-center gap-1">
                    <p className="text-[10px] text-accent-cyan font-mono tracking-widest">SCENE #{String(currentPreviewIndex + 1).padStart(2, '0')}</p>
                    <p className="text-xs text-slate-300 font-serif italic max-w-[200px] leading-tight">"{script?.scenes[currentPreviewIndex]?.voiceover}"</p>
                  </div>
                </div>

                <div className="flex gap-1 pointer-events-none">
                  {script?.scenes.map((_, i) => (
                    <div key={i} className={`h-0.5 w-4 rounded-full transition-all duration-500 ${i === currentPreviewIndex ? 'bg-accent-cyan w-8 shadow-[0_0_5px_#22d3ee]' : 'bg-white/10'}`} />
                  ))}
                </div>
                <button
                  onClick={handleCancelVideoGeneration}
                  className="mt-6 px-6 py-2 bg-white/5 border border-white/10 hover:bg-red-500/20 hover:border-red-500/50 hover:text-red-500 text-slate-400 text-[9px] font-bold uppercase tracking-widest rounded-full transition-all"
                >
                  Stop Generation
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="col-span-5 flex flex-col justify-center space-y-8">
        <section className="space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-orange-500/10 flex items-center justify-center text-orange-400">
              <CheckCircle2 size={24} />
            </div>
            <h2 className="text-2xl font-bold tracking-tight">Render Complete</h2>
          </div>
          <p className="text-sm text-slate-400 leading-relaxed">Your viral affiliate video has been architected using 3 distinct AI models. This version is optimized for TikTok, Instagram Reels, and Shopee Video.</p>
        </section>

        <section className="bg-white/5 border border-white/10 rounded-2xl p-6 backdrop-blur-md space-y-6">
          <div className="flex justify-between items-center text-[10px] font-bold uppercase tracking-widest text-slate-500">
            <span>Metatada Extract</span>
            <span className="text-accent-emerald">Verified</span>
          </div>

          <div className="space-y-4">
            <div className="flex justify-between items-center border-b border-white/5 pb-2">
              <span className="text-xs text-slate-400">Resolution</span>
              <span className="text-xs font-mono text-white">4K UHD</span>
            </div>
            <div className="flex justify-between items-center border-b border-white/5 pb-2">
              <span className="text-xs text-slate-400">Frame Rate</span>
              <span className="text-xs font-mono text-white">60 FPS</span>
            </div>
            <div className="flex justify-between items-center border-b border-white/5 pb-2">
              <span className="text-xs text-slate-400">Duration</span>
              <span className="text-xs font-mono text-white">{script?.scenes.reduce((acc, s) => acc + s.duration, 0)}s</span>
            </div>
          </div>

          <div className="flex gap-3">
            <button
              onClick={() => handleDownloadVideo(finalVideoUrl, projectName)}
              disabled={!finalVideoUrl}
              className="flex-1 py-3 bg-white text-black text-[10px] font-bold uppercase tracking-widest rounded-lg hover:bg-accent-cyan transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              <Download size={14} />
              Download Video
            </button>
            <button
              onClick={() => { goToInput(); setFinalVideoUrl(null); setScript(null); setThumbnailUrl(null); }}
              className="flex-1 py-3 bg-white/5 border border-white/10 text-white text-[10px] font-bold uppercase tracking-widest rounded-lg hover:bg-white/10 transition-colors"
            >
              New Project
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
