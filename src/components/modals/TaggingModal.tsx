import React from 'react';
import { motion } from 'motion/react';
import { X } from 'lucide-react';
import type { Asset } from '../../types';

interface TaggingModalProps {
  assetToTag: Asset;
  newTagInput: string;
  setNewTagInput: (v: string) => void;
  setAssetToTag: React.Dispatch<React.SetStateAction<Asset | null>>;
  setAssets: React.Dispatch<React.SetStateAction<Asset[]>>;
}

export function TaggingModal({
  assetToTag, newTagInput, setNewTagInput, setAssetToTag, setAssets,
}: TaggingModalProps) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[120] flex items-center justify-center p-6 bg-black/80 backdrop-blur-sm"
    >
      <motion.div
        initial={{ scale: 0.9, y: 20 }}
        animate={{ scale: 1, y: 0 }}
        className="w-full max-w-sm bg-bg-secondary border border-white/10 rounded-[32px] p-6 shadow-2xl"
      >
        <h2 className="text-lg font-black text-white mb-4 uppercase tracking-tight">Manage Asset Tags</h2>
        <div className="flex flex-wrap gap-2 mb-4">
          {assetToTag.tags.map(tag => (
            <span key={tag} className="px-2 py-1 bg-white/5 border border-white/10 rounded-lg text-xs flex items-center gap-2 uppercase tracking-widest font-mono">
              {tag}
              <button onClick={async () => {
                const newTags = assetToTag.tags.filter(t => t !== tag);
                try {
                  await fetch(`/api/assets/${assetToTag.id}/tags`, { method: 'PUT', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({ tags: newTags }) });
                  setAssets(prev => prev.map(a => a.id === assetToTag.id ? { ...a, tags: newTags } : a));
                  setAssetToTag(prev => prev ? { ...prev, tags: newTags } : null);
                } catch (err) {}
              }} className="text-slate-500 hover:text-red-400"><X size={10} /></button>
            </span>
          ))}
        </div>
        <div className="flex gap-2">
          <input
            value={newTagInput}
            onChange={e => setNewTagInput(e.target.value)}
            onKeyDown={async (e) => {
              if (e.key === 'Enter' && newTagInput.trim()) {
                const newTags = [...new Array(...new Set([...assetToTag.tags, newTagInput.trim()]))];
                try {
                  await fetch(`/api/assets/${assetToTag.id}/tags`, { method: 'PUT', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({ tags: newTags }) });
                  setAssets(prev => prev.map(a => a.id === assetToTag.id ? { ...a, tags: newTags } : a));
                  setAssetToTag(prev => prev ? { ...prev, tags: newTags } : null);
                  setNewTagInput('');
                } catch (err) {}
              }
            }}
            className="flex-1 bg-black/40 border border-white/5 rounded-xl px-3 py-2 text-xs font-mono outline-none focus:border-accent-indigo transition-colors"
            placeholder="new_tag"
          />
        </div>
        <button onClick={() => setAssetToTag(null)} className="mt-6 w-full py-2 bg-white/5 text-xs font-bold uppercase tracking-widest rounded-lg hover:bg-white/10 transition-colors">Done</button>
      </motion.div>
    </motion.div>
  );
}
