import React from 'react';
import { motion } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import { Plus, Folder, Video, Layout, Type, Trash2, Clock } from 'lucide-react';
import type { ProjectSummary, ProjectStatus } from '../types';

interface HomeViewProps {
  projects: ProjectSummary[];
  setProjects: React.Dispatch<React.SetStateAction<ProjectSummary[]>>;
  handleCreateProject: () => void;
  handleRenameProject: (id: string, currentName: string) => void;
  fetchProjects: () => Promise<void>;
}

export function HomeView({
  projects, setProjects,
  handleCreateProject, handleRenameProject, fetchProjects,
}: HomeViewProps) {
  const navigate = useNavigate();

  // Refetch to get latest step/thumbnail when navigating back to home
  React.useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);
  return (
    <div className="flex-1 p-10 overflow-hidden flex flex-col">
      <div className="flex justify-between items-end mb-12">
        <div className="space-y-1">
          <h1 className="text-4xl font-black tracking-tight text-white">Project Library</h1>
          <p className="text-sm text-slate-500 font-medium lowercase tracking-widest">Manage your AI affiliate video architectures</p>
        </div>
        <button
          onClick={handleCreateProject}
          className="px-8 py-3 bg-white text-black text-[10px] font-black uppercase tracking-widest rounded-full hover:bg-accent-cyan transition-all shadow-[0_0_20px_rgba(255,255,255,0.1)] flex items-center gap-2"
        >
          <Plus size={16} /> New Project
        </button>
      </div>

      <div className="flex-1 overflow-y-auto pr-2">
        {projects.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center space-y-6">
            <div className="w-20 h-20 rounded-3xl bg-white/5 border border-white/10 flex items-center justify-center text-slate-700">
              <Folder size={40} />
            </div>
            <div className="space-y-2">
              <h3 className="text-xl font-light text-white">No architectures found</h3>
              <p className="text-xs text-slate-500 max-w-xs leading-relaxed">Start your first AI-driven affiliate video project to see it in your library.</p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {projects.map((project) => (
              <motion.div
                key={project.id}
                whileHover={{ y: -5 }}
                className="group relative bg-white/5 border border-white/10 rounded-[24px] backdrop-blur-md cursor-pointer transition-all hover:border-accent-cyan/50 flex flex-col overflow-hidden"
                onClick={() => navigate(`/projects/${project.id}/brief`)}
              >
                {project.thumbnailUrl && (
                  <div className="h-32 w-full relative bg-black shrink-0">
                    <img src={project.thumbnailUrl} className="w-full h-full object-cover opacity-80 group-hover:opacity-100 transition-opacity" referrerPolicy="no-referrer" />
                    <div className="absolute inset-0 bg-gradient-to-t from-bg-secondary via-transparent to-transparent opacity-80" />
                  </div>
                )}

                <div className={`p-6 flex-1 flex flex-col ${project.thumbnailUrl ? 'pt-4' : ''}`}>
                  <div className="flex justify-between items-start mb-6">
                    <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${project.finalVideoUrl ? 'bg-accent-emerald/10 text-accent-emerald' : 'bg-accent-indigo/10 text-accent-indigo'}`}>
                      {project.finalVideoUrl ? <Video size={24} /> : <Layout size={24} />}
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={(e) => { e.stopPropagation(); handleRenameProject(project.id, project.name); }}
                        className="p-2 text-slate-600 hover:text-accent-cyan transition-colors"
                        title="Rename"
                      >
                        <Type size={16} />
                      </button>
                      <button
                        onClick={async (e) => {
                          e.stopPropagation();
                          try {
                            await fetch(`/api/creative-projects/${project.id}`, { method: 'DELETE' });
                            setProjects(prev => prev.filter(p => p.id !== project.id));
                          } catch (err) {
                            console.error("Failed to delete project:", err);
                          }
                        }}
                        className="p-2 text-slate-600 hover:text-red-500 transition-colors"
                        title="Delete"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>

                  <h3 className="text-lg font-bold text-white mb-1 group-hover:text-accent-cyan transition-colors line-clamp-1">{project.name}</h3>
                  <div className="flex items-center gap-2 text-[10px] text-slate-500 font-mono uppercase mb-6 flex-1">
                    <Clock size={10} /> {new Date(project.createdAt).toLocaleDateString()}
                  </div>

                  <div className="space-y-4 mt-auto">
                    <div className="h-1 bg-white/5 rounded-full overflow-hidden">
                      <div
                        className={`h-full ${project.finalVideoUrl ? 'bg-accent-emerald' : 'bg-accent-indigo'}`}
                        style={{ width: project.status === 'published' || project.status === 'approved' ? '100%' : project.status === 'generated' || project.status === 'in_review' ? '75%' : project.status === 'planned' || project.status === 'generating' ? '50%' : '25%' }}
                      />
                    </div>
                    <div className="flex justify-between items-center text-[9px] font-black uppercase tracking-widest text-slate-500">
                      <span>{project.status.replace(/_/g, ' ').toUpperCase()}</span>
                      <span>{project.finalVideoUrl ? 'COMPLETE' : 'IN PROGRESS'}</span>
                    </div>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
