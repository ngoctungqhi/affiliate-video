import { motion } from 'motion/react';
import {
  Camera,
  ChevronLeft,
  Loader2,
  RotateCcw,
  Settings,
  Sparkles,
  Trash2,
  Users,
  Wand2,
  X,
} from 'lucide-react';
import type { AIInfluencer } from '../types';

type ProjectOption = {
  id: string;
  name: string;
  status?: string;
};

type CategoryOption = {
  id: string;
  name: string;
  code: string;
};

interface InfluencerViewProps {
  influencerView: 'list' | 'create';
  setInfluencerView: (v: 'list' | 'create') => void;
  influencers: AIInfluencer[];
  projects: ProjectOption[];
  categories: CategoryOption[];
  infName: string;
  setInfName: (v: string) => void;
  infDescription: string;
  setInfDescription: (v: string) => void;
  infMood: string;
  setInfMood: (v: string) => void;
  infVoice: string;
  setInfVoice: (v: string) => void;
  infAccent: string;
  setInfAccent: (v: string) => void;
  infEmotionalRange: string;
  setInfEmotionalRange: (v: string) => void;
  infAspectRatio: string;
  setInfAspectRatio: (v: string) => void;
  infTrustRole: string;
  setInfTrustRole: (v: string) => void;
  infPersonaType: string;
  setInfPersonaType: (v: string) => void;
  infLocale: string;
  setInfLocale: (v: string) => void;
  infCategoryId: string;
  setInfCategoryId: (v: string) => void;
  infGeneratedImage: string | null;
  isGeneratingInfluencer: boolean;
  selectedInfluencerId: string | null;
  pickerInfluencerId: string | null;
  targetProjectId: string;
  setTargetProjectId: (v: string) => void;
  projectAssignError: string | null;
  handleGenerateInfluencer: () => Promise<void>;
  handleEditInfluencer: (inf: AIInfluencer) => void;
  handleResetInfluencerForm: () => void;
  handleSaveInfluencer: () => Promise<void>;
  handleDeleteInfluencer: (id: string) => Promise<void>;
  handleOpenProjectPicker: (inf: AIInfluencer) => void;
  handleCloseProjectPicker: () => void;
  handleConfirmUseInProject: () => Promise<void>;
}

function tagLabel(value?: string) {
  if (!value) return null;
  return value.replace(/_/g, ' ');
}

export function InfluencerView({
  influencerView,
  setInfluencerView,
  influencers,
  projects,
  categories,
  infName,
  setInfName,
  infDescription,
  setInfDescription,
  infMood,
  setInfMood,
  infVoice,
  setInfVoice,
  infAccent,
  setInfAccent,
  infEmotionalRange,
  setInfEmotionalRange,
  infAspectRatio,
  setInfAspectRatio,
  infTrustRole,
  setInfTrustRole,
  infPersonaType,
  setInfPersonaType,
  infLocale,
  setInfLocale,
  infCategoryId,
  setInfCategoryId,
  infGeneratedImage,
  isGeneratingInfluencer,
  selectedInfluencerId,
  pickerInfluencerId,
  targetProjectId,
  setTargetProjectId,
  projectAssignError,
  handleGenerateInfluencer,
  handleEditInfluencer,
  handleResetInfluencerForm,
  handleSaveInfluencer,
  handleDeleteInfluencer,
  handleOpenProjectPicker,
  handleCloseProjectPicker,
  handleConfirmUseInProject,
}: InfluencerViewProps) {
  const pickerInfluencer = influencers.find((inf) => inf.id === pickerInfluencerId) || null;

  if (influencerView === 'create') {
    return (
      <div className="p-10 h-full overflow-y-auto">
        <div className="flex items-center gap-4 mb-8">
          <button
            onClick={() => {
              setInfluencerView('list');
              handleResetInfluencerForm();
            }}
            className="p-2 hover:bg-white/5 rounded-full transition-colors text-slate-400"
          >
            <ChevronLeft size={20} />
          </button>
          <div>
            <h2 className="text-3xl font-black tracking-tight text-white">
              {selectedInfluencerId ? 'Refine Persona' : 'Persona Architect'}
            </h2>
            <p className="text-xs text-slate-500 font-medium lowercase tracking-widest">
              {selectedInfluencerId
                ? 'Update identity, fit, and render profile for your digital creator'
                : 'Create a reusable AI creator persona for different product lines'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-12 gap-10">
          <div className="col-span-12 lg:col-span-5 space-y-6">
            <div className="bg-white/5 border border-white/10 rounded-2xl p-6 space-y-6 backdrop-blur-md">
              <div className="space-y-4">
                <div>
                  <label className="text-[10px] font-black uppercase text-slate-500 tracking-widest mb-2 block">Persona Name</label>
                  <input
                    type="text"
                    value={infName}
                    onChange={(e) => setInfName(e.target.value)}
                    placeholder="e.g. Mia Viral"
                    className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-accent-emerald transition-colors"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-black uppercase text-slate-500 tracking-widest mb-2 block">Visual Description</label>
                  <textarea
                    rows={4}
                    value={infDescription}
                    onChange={(e) => setInfDescription(e.target.value)}
                    placeholder="Photorealistic creator profile, wardrobe, framing, setting, and visual identity cues"
                    className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-accent-emerald transition-colors resize-none"
                  />
                  <p className="text-[9px] text-slate-600 mt-2 italic">
                    Include stable traits like age band, styling, hair, setting, and camera feel.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-[10px] font-black uppercase text-slate-500 tracking-widest mb-2 block">Trust Role</label>
                    <select
                      value={infTrustRole}
                      onChange={(e) => setInfTrustRole(e.target.value)}
                      className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-accent-emerald transition-colors"
                    >
                      <option value="recommender">Recommender</option>
                      <option value="expert">Expert</option>
                      <option value="friend_next_door">Friend Next Door</option>
                      <option value="luxury_curator">Luxury Curator</option>
                      <option value="ugc_creator">UGC Creator</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] font-black uppercase text-slate-500 tracking-widest mb-2 block">Persona Type</label>
                    <select
                      value={infPersonaType}
                      onChange={(e) => setInfPersonaType(e.target.value)}
                      className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-accent-emerald transition-colors"
                    >
                      <option value="ai_generated">AI Generated</option>
                      <option value="brand_avatar">Brand Avatar</option>
                      <option value="expert_host">Expert Host</option>
                      <option value="ugc_style">UGC Style</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-[10px] font-black uppercase text-slate-500 tracking-widest mb-2 block">Primary Category</label>
                    <select
                      value={infCategoryId}
                      onChange={(e) => setInfCategoryId(e.target.value)}
                      className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-accent-emerald transition-colors"
                    >
                      <option value="">General</option>
                      {categories.map((category) => (
                        <option key={category.id} value={category.id}>
                          {category.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] font-black uppercase text-slate-500 tracking-widest mb-2 block">Locale</label>
                    <input
                      type="text"
                      value={infLocale}
                      onChange={(e) => setInfLocale(e.target.value)}
                      placeholder="e.g. en-US"
                      className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-accent-emerald transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[10px] font-black uppercase text-slate-500 tracking-widest mb-2 block">Mood / Aura</label>
                  <input
                    type="text"
                    value={infMood}
                    onChange={(e) => setInfMood(e.target.value)}
                    placeholder="e.g. Friendly and energetic"
                    className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-accent-emerald transition-colors"
                  />
                </div>

                <div className="pt-2 border-t border-white/5" />

                <div>
                  <label className="text-[10px] font-black uppercase text-slate-500 tracking-widest mb-2 block">Voice Modulation</label>
                  <select
                    value={infVoice}
                    onChange={(e) => setInfVoice(e.target.value)}
                    className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-accent-emerald transition-colors"
                  >
                    <option>Natural</option>
                    <option>Deep</option>
                    <option>High-pitched</option>
                    <option>Soft / Whispering</option>
                    <option>Authoritative</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-[10px] font-black uppercase text-slate-500 tracking-widest mb-2 block">Accent</label>
                    <select
                      value={infAccent}
                      onChange={(e) => setInfAccent(e.target.value)}
                      className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-accent-emerald transition-colors"
                    >
                      <option>American</option>
                      <option>British</option>
                      <option>Australian</option>
                      <option>Indian</option>
                      <option>Transatlantic</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] font-black uppercase text-slate-500 tracking-widest mb-2 block">Emotional Range</label>
                    <select
                      value={infEmotionalRange}
                      onChange={(e) => setInfEmotionalRange(e.target.value)}
                      className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-accent-emerald transition-colors"
                    >
                      <option>Energetic</option>
                      <option>Calm / Zen</option>
                      <option>Professional</option>
                      <option>Joyful</option>
                      <option>Sassy / Bold</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="text-[10px] font-black uppercase text-slate-500 tracking-widest mb-2 block">Aspect Ratio</label>
                  <div className="flex gap-2">
                    {(['1:1', '9:16', '16:9'] as const).map((ratio) => (
                      <button
                        key={ratio}
                        onClick={() => setInfAspectRatio(ratio)}
                        className={`flex-1 py-3 text-[10px] font-bold rounded-xl border transition-all ${
                          infAspectRatio === ratio
                            ? 'bg-accent-emerald border-accent-emerald text-white'
                            : 'bg-black/40 border-white/10 text-slate-400 hover:border-white/20'
                        }`}
                      >
                        {ratio}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <button
                onClick={handleGenerateInfluencer}
                disabled={isGeneratingInfluencer}
                className="w-full py-4 bg-gradient-to-r from-accent-emerald to-emerald-600 text-white rounded-xl text-xs font-black uppercase tracking-[0.2em] hover:shadow-[0_0_20px_rgba(16,185,129,0.3)] transition-all flex items-center justify-center gap-3 disabled:opacity-60"
              >
                {isGeneratingInfluencer ? (
                  <>
                    <Loader2 className="animate-spin" size={18} /> Sculpting Persona...
                  </>
                ) : (
                  <>
                    <Wand2 size={18} /> Initialize Synthesis
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="col-span-12 lg:col-span-7 flex flex-col items-center justify-center">
            <div
              className={`bg-black/60 border border-white/5 rounded-3xl overflow-hidden relative flex flex-col items-center justify-center group shadow-2xl transition-all duration-500 ease-in-out ${
                infAspectRatio === '16:9'
                  ? 'w-full aspect-video'
                  : infAspectRatio === '9:16'
                    ? 'h-full max-h-[600px] aspect-[9/16]'
                    : 'w-full aspect-square'
              }`}
            >
              {infGeneratedImage ? (
                <>
                  <img src={infGeneratedImage} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                  <div className="absolute inset-0 bg-gradient-to-t from-black via-transparent to-transparent opacity-60" />
                  <div className="absolute bottom-10 left-10 right-10 flex justify-between items-end gap-4">
                    <div className="space-y-2">
                      <p className="text-[10px] text-accent-emerald font-black uppercase tracking-widest">Persona Render Ready</p>
                      <h3 className="text-2xl font-bold text-white capitalize">{infName || 'Unnamed Persona'}</h3>
                      <div className="flex flex-wrap gap-2">
                        {tagLabel(infTrustRole) && (
                          <span className="px-2 py-1 bg-black/60 rounded text-[9px] font-mono text-slate-300 border border-white/10 uppercase">
                            {tagLabel(infTrustRole)}
                          </span>
                        )}
                        {tagLabel(infPersonaType) && (
                          <span className="px-2 py-1 bg-black/60 rounded text-[9px] font-mono text-slate-300 border border-white/10 uppercase">
                            {tagLabel(infPersonaType)}
                          </span>
                        )}
                        {infLocale && (
                          <span className="px-2 py-1 bg-black/60 rounded text-[9px] font-mono text-slate-300 border border-white/10 uppercase">
                            {infLocale}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex gap-3">
                      <button
                        onClick={handleGenerateInfluencer}
                        className="p-3 bg-white/10 border border-white/10 rounded-full text-white hover:bg-white/20 transition-all"
                      >
                        <RotateCcw size={20} />
                      </button>
                      <button
                        onClick={handleSaveInfluencer}
                        className="px-8 py-3 bg-accent-emerald text-white text-[10px] font-black uppercase tracking-widest rounded-full hover:bg-emerald-400 transition-all shadow-lg"
                      >
                        {selectedInfluencerId ? 'Update Persona' : 'Save Persona'}
                      </button>
                    </div>
                  </div>
                </>
              ) : (
                <div className="text-center space-y-4 px-8">
                  <div className="w-20 h-20 rounded-full border border-white/10 flex items-center justify-center bg-white/5 mx-auto">
                    <Camera className="text-slate-700" size={32} />
                  </div>
                  <p className="text-sm text-slate-500 font-serif italic">
                    The persona engine is ready. Define identity, market fit, and visual cues to render.
                  </p>
                </div>
              )}

              {isGeneratingInfluencer && (
                <div className="absolute inset-0 bg-black/80 backdrop-blur-md flex flex-col items-center justify-center text-center space-y-6">
                  <div className="w-24 h-24 rounded-full border-2 border-accent-emerald/20 border-t-accent-emerald animate-spin" />
                  <div className="space-y-2">
                    <h3 className="text-xl font-light text-white tracking-widest uppercase">Synthesizing...</h3>
                    <p className="text-[10px] text-slate-500 font-mono tracking-widest">GENERATING PERSONA VISUAL PROFILE</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-10 h-full overflow-y-auto">
      <div className="flex justify-between items-end mb-12">
        <div className="space-y-1">
          <h2 className="text-4xl font-black tracking-tight text-white">AI Personas</h2>
          <p className="text-sm text-slate-500 font-medium lowercase tracking-widest">
            A reusable roster of creators mapped to trust role, locale, and product fit
          </p>
        </div>
        <button
          onClick={() => {
            handleResetInfluencerForm();
            setInfluencerView('create');
          }}
          className="px-8 py-3 bg-accent-emerald text-white text-[10px] font-black uppercase tracking-widest rounded-full hover:bg-emerald-400 transition-all shadow-[0_0_20px_rgba(16,185,129,0.2)] flex items-center gap-3"
        >
          <Sparkles size={16} /> Create Persona
        </button>
      </div>

      {influencers.length === 0 ? (
        <div className="h-full flex flex-col items-center justify-center text-center space-y-6">
          <div className="w-20 h-20 rounded-3xl bg-white/5 border border-white/10 flex items-center justify-center text-slate-700">
            <Users size={40} />
          </div>
          <div className="space-y-2">
            <h3 className="text-xl font-light text-white">No personas deployed</h3>
            <p className="text-xs text-slate-500 max-w-xs leading-relaxed">
              Create your first AI persona to reuse across products, campaigns, and formats.
            </p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8">
          {influencers.map((inf) => {
            const primaryCategory = categories.find((category) => category.id === inf.categoryIds?.[0]);

            return (
              <motion.div
                key={inf.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="group bg-white/5 border border-white/10 rounded-3xl overflow-hidden hover:border-accent-emerald/50 transition-all"
              >
                <div className="aspect-[3/4] relative overflow-hidden">
                  <img src={inf.imageUrl} className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110" referrerPolicy="no-referrer" />
                  <div className="absolute inset-0 bg-gradient-to-t from-black via-transparent to-transparent opacity-80" />
                  <div className="absolute top-4 left-4 flex flex-wrap gap-2">
                    {inf.aspectRatio && (
                      <span className="px-2 py-1 bg-black/60 rounded text-[9px] font-mono text-slate-300 border border-white/10 uppercase">
                        {inf.aspectRatio}
                      </span>
                    )}
                    {inf.locale && (
                      <span className="px-2 py-1 bg-black/60 rounded text-[9px] font-mono text-slate-300 border border-white/10 uppercase">
                        {inf.locale}
                      </span>
                    )}
                  </div>
                  <div className="absolute top-4 right-4 flex gap-2">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleEditInfluencer(inf);
                      }}
                      className="p-2 bg-black/60 rounded-full opacity-0 group-hover:opacity-100 transition-all text-accent-cyan hover:bg-white/10"
                    >
                      <Settings size={14} />
                    </button>
                    <button
                      onClick={() => handleDeleteInfluencer(inf.id)}
                      className="p-2 bg-black/60 rounded-full opacity-0 group-hover:opacity-100 transition-all text-red-400 hover:bg-red-500 hover:text-white"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                  <div className="absolute bottom-6 left-6 right-6">
                    <h3 className="text-xl font-bold text-white mb-1">{inf.name}</h3>
                    <p className="text-[10px] text-accent-emerald font-black uppercase tracking-widest">
                      {tagLabel(inf.trustRole) || 'Reusable Persona'}
                    </p>
                  </div>
                </div>
                <div className="p-6 space-y-4">
                  <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed font-mono italic">"{inf.description}"</p>
                  <div className="flex flex-wrap gap-2">
                    {inf.voiceModulation && (
                      <span className="text-[8px] px-2 py-0.5 bg-white/5 border border-white/10 rounded text-slate-500 uppercase tracking-tighter">
                        {inf.voiceModulation}
                      </span>
                    )}
                    {inf.accent && (
                      <span className="text-[8px] px-2 py-0.5 bg-white/5 border border-white/10 rounded text-slate-500 uppercase tracking-tighter">
                        {inf.accent}
                      </span>
                    )}
                    {inf.emotionalRange && (
                      <span className="text-[8px] px-2 py-0.5 bg-white/5 border border-white/10 rounded text-slate-500 uppercase tracking-tighter">
                        {inf.emotionalRange}
                      </span>
                    )}
                    {inf.personaType && (
                      <span className="text-[8px] px-2 py-0.5 bg-white/5 border border-white/10 rounded text-slate-500 uppercase tracking-tighter">
                        {tagLabel(inf.personaType)}
                      </span>
                    )}
                    {primaryCategory && (
                      <span className="text-[8px] px-2 py-0.5 bg-accent-emerald/10 border border-accent-emerald/20 rounded text-accent-emerald uppercase tracking-tighter">
                        {primaryCategory.name}
                      </span>
                    )}
                  </div>
                  <button
                    onClick={() => handleOpenProjectPicker(inf)}
                    className="w-full py-3 bg-white/5 border border-white/10 text-white text-[10px] font-bold uppercase tracking-widest rounded-xl hover:bg-white/10 transition-colors disabled:opacity-50"
                    disabled={projects.length === 0}
                  >
                    Use in Project
                  </button>
                  {projects.length === 0 && (
                    <p className="text-[10px] text-slate-500">
                      Create a project first to attach this persona as a reusable project persona.
                    </p>
                  )}
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {pickerInfluencer && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-6">
          <div className="w-full max-w-lg bg-bg-secondary border border-white/10 rounded-3xl shadow-2xl overflow-hidden">
            <div className="flex items-start justify-between p-6 border-b border-white/10">
              <div className="space-y-1">
                <h3 className="text-xl font-bold text-white">Attach Persona to Project</h3>
                <p className="text-xs text-slate-500">
                  Link <span className="text-white">{pickerInfluencer.name}</span> as a project persona instead of duplicating image assets.
                </p>
              </div>
              <button
                onClick={handleCloseProjectPicker}
                className="p-2 rounded-full text-slate-400 hover:bg-white/5 hover:text-white transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-6 space-y-5">
              <div className="flex items-center gap-4">
                <img
                  src={pickerInfluencer.imageUrl}
                  className="w-20 h-20 rounded-2xl object-cover border border-white/10"
                  referrerPolicy="no-referrer"
                />
                <div className="space-y-1">
                  <p className="text-[10px] uppercase tracking-widest text-accent-emerald font-black">
                    {tagLabel(pickerInfluencer.trustRole) || 'Reusable Persona'}
                  </p>
                  <h4 className="text-lg font-bold text-white">{pickerInfluencer.name}</h4>
                  <p className="text-xs text-slate-500">
                    {pickerInfluencer.locale || 'Locale not set'}
                  </p>
                </div>
              </div>

              <div>
                <label className="text-[10px] font-black uppercase text-slate-500 tracking-widest mb-2 block">Target Project</label>
                <select
                  value={targetProjectId}
                  onChange={(e) => setTargetProjectId(e.target.value)}
                  className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-accent-emerald transition-colors"
                >
                  <option value="">Select a project</option>
                  {projects.map((project) => (
                    <option key={project.id} value={project.id}>
                      {project.name}{project.status ? ` · ${project.status}` : ''}
                    </option>
                  ))}
                </select>
              </div>

              {projectAssignError && (
                <div className="px-4 py-3 rounded-xl border border-red-500/20 bg-red-500/10 text-sm text-red-300">
                  {projectAssignError}
                </div>
              )}
            </div>

            <div className="px-6 pb-6 flex gap-3">
              <button
                onClick={handleCloseProjectPicker}
                className="flex-1 py-3 bg-white/5 border border-white/10 text-white text-[10px] font-bold uppercase tracking-widest rounded-xl hover:bg-white/10 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmUseInProject}
                className="flex-1 py-3 bg-accent-emerald text-white text-[10px] font-bold uppercase tracking-widest rounded-xl hover:bg-emerald-400 transition-colors"
              >
                Attach Persona
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
