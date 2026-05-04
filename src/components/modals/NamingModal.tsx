import { motion } from 'motion/react';

interface NamingModalProps {
  namingModalMode: 'create' | 'rename';
  tempProjectName: string;
  setTempProjectName: (v: string) => void;
  handleConfirmNaming: () => void;
  setIsNamingModalOpen: (v: boolean) => void;
}

export function NamingModal({
  namingModalMode, tempProjectName, setTempProjectName,
  handleConfirmNaming, setIsNamingModalOpen,
}: NamingModalProps) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[100] flex items-center justify-center p-6 bg-black/80 backdrop-blur-sm"
    >
      <motion.div
        initial={{ scale: 0.9, y: 20 }}
        animate={{ scale: 1, y: 0 }}
        className="w-full max-w-md bg-bg-secondary border border-white/10 rounded-[32px] p-8 shadow-2xl"
      >
        <h2 className="text-2xl font-black text-white mb-2 uppercase tracking-tight">
          {namingModalMode === 'create' ? 'Name Architecture' : 'Rename Project'}
        </h2>
        <p className="text-xs text-slate-500 font-medium lowercase tracking-widest mb-8">
          {namingModalMode === 'create' ? 'Assign a unique title to your new AI video project' : 'Update the title of your existing workspace'}
        </p>

        <div className="space-y-6">
          <div className="space-y-2">
            <label className="text-[10px] font-black uppercase text-accent-cyan tracking-widest">Project Name</label>
            <input
              autoFocus
              value={tempProjectName}
              onChange={(e) => setTempProjectName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleConfirmNaming()}
              placeholder="E.g. Summer_Viral_Campaign"
              className="w-full bg-black/40 border border-white/5 rounded-xl px-4 py-3 outline-none focus:border-accent-cyan transition-all text-sm font-medium"
            />
          </div>

          <div className="flex gap-3 pt-2">
            <button
              onClick={() => setIsNamingModalOpen(false)}
              className="flex-1 py-3 bg-white/5 border border-white/10 text-white text-[10px] font-black uppercase tracking-widest rounded-lg hover:bg-white/10 transition-colors"
            >
              Cancel
            </button>
            <button
              disabled={!tempProjectName.trim()}
              onClick={handleConfirmNaming}
              className="flex-1 py-3 bg-white text-black text-[10px] font-black uppercase tracking-widest rounded-lg hover:bg-accent-cyan transition-all disabled:opacity-30"
            >
              {namingModalMode === 'create' ? 'Initialize' : 'Update'}
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
