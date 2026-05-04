import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowRight, Edit2, X } from 'lucide-react';
import { useProjectEditorContext } from '../../contexts/ProjectEditorContext';
import type { Scene } from '../../types';

function SceneCard({
  scene,
  index,
  onSave,
}: {
  scene: Scene;
  index: number;
  onSave: (index: number, patch: Partial<Scene>) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draftVoiceover, setDraftVoiceover] = useState(scene.voiceover);
  const [draftVisual, setDraftVisual] = useState(scene.visual);

  const handleSave = () => {
    onSave(index, { voiceover: draftVoiceover, visual: draftVisual });
    setEditing(false);
  };

  const handleCancel = () => {
    setDraftVoiceover(scene.voiceover);
    setDraftVisual(scene.visual);
    setEditing(false);
  };

  return (
    <div className="rounded-2xl border border-white/5 bg-white/[0.03] p-4">
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="flex items-center gap-2">
          <div className="text-[9px] font-black uppercase tracking-[0.2em] text-slate-500">
            Cảnh {String(index + 1).padStart(2, '0')}
          </div>
          {/* Duration bar */}
          <div className="flex items-center gap-1">
            <div className="h-1.5 rounded-full bg-accent-indigo/20 overflow-hidden" style={{ width: `${Math.min(scene.duration * 6, 60)}px` }}>
              <div className="h-full bg-accent-indigo" style={{ width: '100%' }} />
            </div>
            <span className="text-[9px] font-mono text-slate-500">{scene.duration}s</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {scene.timecode && (
            <div className="shrink-0 rounded-full border border-white/10 bg-black/20 px-2 py-0.5 text-[10px] font-mono text-slate-300">
              {scene.timecode}
            </div>
          )}
          <button
            onClick={() => setEditing(e => !e)}
            className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-slate-400 hover:border-accent-indigo/40 hover:text-accent-indigo transition-colors"
            title="Chỉnh sửa cảnh"
          >
            <Edit2 size={11} />
          </button>
        </div>
      </div>

      {editing ? (
        <div className="space-y-3">
          <div className="space-y-1">
            <label className="text-[8px] uppercase tracking-widest text-slate-500">Lời thoại</label>
            <textarea
              value={draftVoiceover}
              onChange={e => setDraftVoiceover(e.target.value)}
              rows={3}
              className="w-full bg-black/40 border border-accent-indigo/30 rounded-xl p-3 text-xs text-slate-200 focus:border-accent-indigo outline-none resize-none"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[8px] uppercase tracking-widest text-slate-500">Định hướng hình ảnh</label>
            <textarea
              value={draftVisual}
              onChange={e => setDraftVisual(e.target.value)}
              rows={2}
              className="w-full bg-black/40 border border-accent-indigo/30 rounded-xl p-3 text-xs text-slate-200 focus:border-accent-indigo outline-none resize-none"
            />
          </div>
          <div className="flex gap-2">
            <button
              onClick={handleSave}
              className="flex-1 py-2 rounded-lg bg-accent-indigo/20 border border-accent-indigo/40 text-accent-indigo text-[10px] font-bold uppercase tracking-widest hover:bg-accent-indigo/30 transition-all"
            >
              Lưu
            </button>
            <button
              onClick={handleCancel}
              className="px-4 py-2 rounded-lg border border-white/10 text-slate-400 text-[10px] font-bold uppercase tracking-widest hover:border-white/20 transition-all"
            >
              <X size={12} />
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          <p className="text-sm leading-relaxed text-slate-200">{scene.voiceover}</p>

          <div className="rounded-xl border border-white/5 bg-black/20 px-3 py-2">
            <div className="text-[8px] uppercase tracking-widest text-slate-500">Định hướng hình ảnh</div>
            <div className="mt-1 text-[11px] leading-relaxed text-slate-300">{scene.visual}</div>
          </div>

          {scene.textOverlay && (
            <div className="rounded-xl border border-accent-cyan/10 bg-accent-cyan/5 px-3 py-2">
              <div className="text-[8px] uppercase tracking-widest text-accent-cyan">Dòng chữ hiển thị</div>
              <div className="mt-1 text-[11px] leading-relaxed text-slate-200">{scene.textOverlay}</div>
            </div>
          )}

          {!!scene.proofRequirements?.length && (
            <div className="flex flex-wrap gap-2">
              {scene.proofRequirements.map((item, proofIndex) => (
                <span
                  key={`${scene.scenePlanId || index}-${proofIndex}`}
                  className="rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-1 text-[10px] text-emerald-200"
                >
                  {item}
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function ScriptStep() {
  const { script, setScript, handleGenerateStoryboard } = useProjectEditorContext();
  const navigate = useNavigate();
  const { id: projectId } = useParams<{ id: string }>();
  const sceneCount = script?.scenes.length || 0;

  const handleSceneSave = (index: number, patch: Partial<Scene>) => {
    if (!script) return;
    const updatedScenes = [...script.scenes];
    updatedScenes[index] = { ...updatedScenes[index], ...patch };
    setScript({ ...script, scenes: updatedScenes });
  };

  return (
    <div className="flex h-full flex-col gap-4">
      {/* Header bar */}
      <div className="flex items-center justify-between gap-4 rounded-2xl border border-white/10 bg-white/5 px-5 py-4 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <h3 className="text-[10px] font-bold uppercase tracking-widest text-accent-indigo">Kịch bản AI</h3>
          <span className="rounded-full border border-accent-indigo/20 bg-accent-indigo/10 px-3 py-1 text-[10px] font-mono text-accent-indigo">
            {sceneCount} cảnh
          </span>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate(`/projects/${projectId}/brief`)}
            className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-[10px] font-bold uppercase tracking-widest text-slate-300 transition-all hover:bg-white/10"
          >
            Quay lại brief
          </button>
          <button
            onClick={handleGenerateStoryboard}
            className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-[10px] font-bold uppercase tracking-widest text-black transition-colors hover:bg-accent-cyan"
          >
            Sang storyboard
            <ArrowRight size={14} />
          </button>
        </div>
      </div>

      {/* Scene list */}
      <div className="flex-1 overflow-y-auto">
        <div className="space-y-3">
          {script?.videoDescription && (
            <div className="rounded-2xl border border-accent-indigo/10 bg-accent-indigo/5 p-4">
              <div className="text-[9px] font-black uppercase tracking-[0.2em] text-accent-indigo">Ý tưởng tổng thể</div>
              <p className="mt-2 text-sm leading-relaxed text-slate-200">{script.videoDescription}</p>
            </div>
          )}
          {script?.scenes.map((scene, index) => (
            <SceneCard
              key={scene.scenePlanId || index}
              scene={scene}
              index={index}
              onSave={handleSceneSave}
            />
          ))}
        </div>
      </div>
    </div>
  );
}