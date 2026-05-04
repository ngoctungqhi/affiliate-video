import { Outlet, useLocation, useParams, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Sidebar } from '../components/Sidebar';
import { NamingModal } from '../components/modals/NamingModal';
import { TaggingModal } from '../components/modals/TaggingModal';
import { useProjectListContext } from '../contexts/ProjectListContext';
import { useAssetContext } from '../contexts/AssetContext';
import { ProjectEditorProvider } from '../contexts/ProjectEditorContext';
import { AssetProvider } from '../contexts/AssetContext';
import { ProjectListProvider } from '../contexts/ProjectListContext';
import { InfluencerProvider } from '../contexts/InfluencerContext';

function LayoutContent() {
  const location = useLocation();
  const navigate = useNavigate();
  const { id: projectId } = useParams<{ id: string }>();

  const {
    projects,
    isNamingModalOpen, setIsNamingModalOpen,
    namingModalMode, tempProjectName, setTempProjectName,
    handleConfirmNaming,
  } = useProjectListContext();

  const {
    assetToTag, newTagInput,
    setNewTagInput, setAssetToTag, setAssets,
  } = useAssetContext();

  const isProjectRoute = location.pathname.startsWith('/projects/');
  const projectName = isProjectRoute && projectId
    ? (projects.find(p => p.id === projectId)?.name ?? 'Project Editor')
    : '';

  const headerTitle = () => {
    if (location.pathname === '/') return 'Bảng điều khiển';
    if (location.pathname === '/assets') return 'Thư viện tài sản';
    if (location.pathname === '/influencers') return 'Nhân vật AI';
    if (location.pathname === '/analytics') return 'Analytics';
    return projectName || 'Project Editor';
  };

  return (
    <div className="flex h-screen w-full bg-bg-primary text-slate-200 overflow-hidden font-sans">
      <Sidebar />

      <main className="flex-1 flex flex-col relative z-10">
        <header className="h-20 border-b border-white/10 flex items-center justify-between px-10 bg-bg-primary/80 backdrop-blur-xl">
          <div className="flex items-center gap-6">
            <div className="flex flex-col">
              <span className="text-[10px] text-slate-500 uppercase font-black tracking-widest mb-0.5">
                Active Space
              </span>
              <h1 className="text-lg font-light tracking-wide text-white">{headerTitle()}</h1>
            </div>
            {isProjectRoute && (
              <span className="px-3 py-1 rounded-full text-[10px] bg-white/5 text-slate-400 font-mono border border-white/10">
                STAGED:{projects.find(p => p.id === projectId)?.status?.toUpperCase().replace(/_/g, ' ') || 'DRAFT'}
              </span>
            )}
          </div>

          <div className="flex items-center gap-6 text-[10px] font-bold uppercase tracking-widest">
            {isProjectRoute && (
              <button
                onClick={() => navigate('/')}
                className="px-6 py-2.5 bg-white/5 text-white border border-white/10 rounded-full hover:bg-white/10 transition-all font-black uppercase"
              >
                Close Project
              </button>
            )}
          </div>
        </header>

        <div className="flex-1 overflow-hidden">
          <AnimatePresence mode="wait" initial={false}>
            {/* <motion.div
              key={location.pathname}
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0 }}
              transition={{
                opacity: { duration: 0.15, ease: 'easeIn' },
                x: { duration: 0.35, ease: [0, 0, 0.2, 1] },
              }}
              className="h-full"
            > */}
              <Outlet />
            {/* </motion.div> */}
          </AnimatePresence>
        </div>
      </main>

      {/* Ambient background */}
      {/* <div className="fixed inset-0 pointer-events-none z-0">
        <div className="absolute top-[-20%] left-[-10%] w-[60%] h-[60%] bg-accent-indigo/5 blur-[160px] rounded-full animate-pulse" />
        <div className="absolute bottom-[-10%] right-[-5%] w-[50%] h-[50%] bg-accent-cyan/5 blur-[160px] rounded-full" />
      </div> */}

      {/* Global modals */}
      <AnimatePresence>
        {assetToTag && (
          <TaggingModal
            assetToTag={assetToTag}
            newTagInput={newTagInput}
            setNewTagInput={setNewTagInput}
            setAssetToTag={setAssetToTag}
            setAssets={setAssets}
          />
        )}

        {isNamingModalOpen && (
          <NamingModal
            namingModalMode={namingModalMode}
            tempProjectName={tempProjectName}
            setTempProjectName={setTempProjectName}
            handleConfirmNaming={handleConfirmNaming}
            setIsNamingModalOpen={setIsNamingModalOpen}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

// All providers live here — inside RouterProvider — so router hooks work everywhere
export function AppLayout() {
  return (
    <AssetProvider>
      <ProjectListProvider>
        <InfluencerProvider>
          <ProjectEditorProvider>
            <LayoutContent />
          </ProjectEditorProvider>
        </InfluencerProvider>
      </ProjectListProvider>
    </AssetProvider>
  );
}
