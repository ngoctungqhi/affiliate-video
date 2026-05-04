import { motion } from 'motion/react';
import { useNavigate, useLocation, useParams } from 'react-router-dom';
import { Folder, Library, Users, BarChart3 } from 'lucide-react';
import { useProjectEditorContext } from '../contexts/ProjectEditorContext';
import type { EditorStep } from '../types';

function EditorSteps() {
  const navigate = useNavigate();
  const { id: projectId, step } = useParams<{ id: string; step: string }>();
  const { script, finalVideoUrl, isGenerating } = useProjectEditorContext();

  const renderSidebarItem = (targetStep: EditorStep, number: string, label: string) => {
    const isActive = step === targetStep;
    const hasStoryboardFrames = !!script?.scenes.some(s => s.imageUrl);
    const isUnlocked =
      targetStep === 'brief' ||
      (targetStep === 'script' && !!script) ||
      (targetStep === 'storyboard' && !!script) ||
      (targetStep === 'render' && (hasStoryboardFrames || !!finalVideoUrl || isGenerating)) ||
      (targetStep === 'review' && !!finalVideoUrl) ||
      (targetStep === 'publish' && !!finalVideoUrl);

    return (
      <div
        onClick={() => {
          if (isUnlocked && !isGenerating) navigate(`/projects/${projectId}/${targetStep}`);
        }}
        className={`flex items-center gap-3 p-3 rounded-xl border border-transparent transition-all ${
          isUnlocked && !isGenerating ? 'cursor-pointer' : 'cursor-not-allowed opacity-40'
        } ${
          isActive
            ? 'bg-white/5 border-white/10 text-accent-cyan shadow-[0_0_15px_rgba(34,211,238,0.1)]'
            : 'text-slate-500 hover:text-slate-300'
        }`}
      >
        <div className={`w-2 h-2 rounded-full ${isActive ? 'bg-accent-cyan animate-pulse' : 'bg-slate-700'}`} />
        <span className="text-[10px] font-bold uppercase tracking-widest">{number} {label}</span>
      </div>
    );
  };

  return (
    <>
      <div className="pt-4 border-t border-white/5 mx-2" />
      <p className="px-3 text-[9px] font-black uppercase text-slate-600 tracking-[0.2em] mb-2 mt-4">Editor Steps</p>
      {renderSidebarItem('brief', '01', 'Brief & Assets')}
      {renderSidebarItem('script', '02', 'Kịch bản')}
      {renderSidebarItem('storyboard', '03', 'Hình ảnh')}
      {renderSidebarItem('render', '04', 'Render')}
      {renderSidebarItem('review', '05', 'Đánh giá')}
      {renderSidebarItem('publish', '06', 'Xuất bản')}
    </>
  );
}

export function Sidebar() {
  const navigate = useNavigate();
  const location = useLocation();
  const { id: projectId } = useParams<{ id: string }>();
  const isProjectRoute = location.pathname.startsWith('/projects/');

  // isGenerating is only available inside ProjectEditorProvider (project routes)
  // We'll read it safely only when on project route
  const isGenerating = false; // fallback; EditorSteps reads it from context directly

  const navItem = (
    path: string,
    label: string,
    icon: React.ReactNode,
    activeColor: string,
    activeShadow: string,
  ) => {
    const isActive = path === '/' ? location.pathname === '/' : location.pathname.startsWith(path);
    return (
      <div
        onClick={() => navigate(path)}
        className={`flex items-center gap-3 p-3 rounded-xl border border-transparent transition-all cursor-pointer ${
          isActive
            ? `bg-white/5 border-white/10 ${activeColor} ${activeShadow}`
            : 'text-slate-500 hover:text-slate-300'
        }`}
      >
        {icon}
        <span className="text-[10px] font-bold uppercase tracking-widest text-inherit">{label}</span>
      </div>
    );
  };

  return (
    <aside className="w-64 border-r border-white/10 bg-bg-secondary flex flex-col shadow-2xl relative z-20">
      <div className="p-8">
        <div
          className="flex items-center gap-3 mb-12 cursor-pointer"
          onClick={() => navigate('/')}
        >
          <div className="w-10 h-10 bg-accent-cyan rounded-xl flex items-center justify-center text-black font-black text-xl shadow-[0_0_20px_rgba(34,211,238,0.3)]">
            V
          </div>
          <div className="flex flex-col">
            <span className="text-lg font-black tracking-tighter text-white italic leading-none">V-AFFILIATE</span>
            <span className="text-[10px] font-bold text-accent-cyan tracking-widest mt-0.5">ARCHITECT AI</span>
          </div>
        </div>

        <nav className="space-y-4">
          {navItem('/', 'Dự án', <Folder size={16} />, 'text-accent-cyan', 'shadow-[0_0_15px_rgba(34,211,238,0.1)]')}
          {navItem('/assets', 'Thư viện tài sản', <Library size={16} />, 'text-accent-indigo', 'shadow-[0_0_15px_rgba(99,102,241,0.1)]')}
          {navItem('/influencers', 'Nhân vật AI', <Users size={16} />, 'text-accent-emerald', 'shadow-[0_0_15px_rgba(16,185,129,0.1)]')}
          {navItem('/analytics', 'Analytics', <BarChart3 size={16} />, 'text-accent-indigo', 'shadow-[0_0_15px_rgba(99,102,241,0.1)]')}

          {isProjectRoute && <EditorSteps />}
        </nav>
      </div>

      <SidebarFooter />
    </aside>
  );
}

function SidebarFooter() {
  // isGenerating is only reliable inside ProjectEditorProvider
  // For now show a static bar; EditorSteps handles the generating state
  return (
    <div className="mt-auto p-8 border-t border-white/5">
      <div className="bg-gradient-to-br from-accent-indigo/20 to-black p-4 rounded-2xl border border-white/10 backdrop-blur-sm">
        <p className="text-[9px] text-accent-indigo uppercase font-black tracking-widest mb-2">Engine Active</p>
        <p className="text-xs text-slate-300 mb-3 font-mono leading-tight">
          V3.1 PRO<br />Architect v2.0
        </p>
        <div className="h-1 bg-white/10 rounded-full overflow-hidden">
          <motion.div
            initial={{ width: '10%' }}
            animate={{ width: '30%' }}
            className="h-full bg-accent-cyan shadow-[0_0_10px_#22d3ee]"
          />
        </div>
      </div>
    </div>
  );
}
