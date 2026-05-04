import React, { useRef } from 'react';
import { Upload, Tag, Trash2, Search } from 'lucide-react';
import type { Asset } from '../types';

interface AssetLibraryViewProps {
  assets: Asset[];
  setAssets: React.Dispatch<React.SetStateAction<Asset[]>>;
  assetFilterType: 'all' | 'product' | 'influencer' | 'thumbnail';
  setAssetFilterType: (v: 'all' | 'product' | 'influencer' | 'thumbnail') => void;
  assetSearchQuery: string;
  setAssetSearchQuery: (v: string) => void;
  setAssetToTag: React.Dispatch<React.SetStateAction<Asset | null>>;
  handleFileUpload: (e: React.ChangeEvent<HTMLInputElement>, target: 'product' | 'kol' | 'global') => void;
}

export function AssetLibraryView({
  assets, setAssets,
  assetFilterType, setAssetFilterType,
  assetSearchQuery, setAssetSearchQuery,
  setAssetToTag, handleFileUpload,
}: AssetLibraryViewProps) {
  const globalAssetUploadRef = useRef<HTMLInputElement>(null);

  return (
    <div className="p-10 h-full overflow-y-auto">
      <div className="flex justify-between items-end mb-8">
        <div className="space-y-1">
          <h2 className="text-3xl font-black tracking-tight">Organization Central</h2>
          <p className="text-xs text-slate-500 font-medium lowercase tracking-widest">Tag, manage, and reuse viral affiliate elements</p>
        </div>
        <div className="flex items-center gap-4">
          <button onClick={() => globalAssetUploadRef.current?.click()} className="px-6 py-2.5 bg-white/5 border border-white/10 rounded-full text-[10px] font-bold uppercase tracking-widest hover:bg-accent-indigo hover:text-white transition-colors flex items-center gap-2">
            <Upload size={14} /> Upload New
          </button>
        </div>
      </div>

      <div className="flex items-center justify-between mb-6">
        <div className="flex gap-2 p-1 bg-black/40 rounded-xl border border-white/5">
          {(['all', 'product', 'influencer', 'thumbnail'] as const).map(t => (
            <button
              key={t}
              onClick={() => setAssetFilterType(t)}
              className={`px-4 py-2 rounded-lg text-[10px] font-bold uppercase tracking-widest transition-all ${assetFilterType === t ? 'bg-white/10 text-white' : 'text-slate-500 hover:text-slate-300'}`}
            >
              {t}
            </button>
          ))}
        </div>
        <div className="relative w-64">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            placeholder="Search tags..."
            value={assetSearchQuery}
            onChange={(e) => setAssetSearchQuery(e.target.value)}
            className="w-full bg-white/5 border border-white/10 rounded-full py-2 pl-9 pr-4 text-xs font-medium text-white outline-none focus:border-accent-indigo transition-colors"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
        {assets
          .filter(a => {
            if (assetFilterType === 'all') return true;
            if (assetFilterType === 'product') return a.kind === 'product_image';
            if (assetFilterType === 'influencer') return a.kind === 'persona_image';
            if (assetFilterType === 'thumbnail') return a.kind === 'thumbnail';
            return true;
          })
          .filter(a => assetSearchQuery === '' || a.tags.some(t => t.toLowerCase().includes(assetSearchQuery.toLowerCase())))
          .map(asset => (
            <div key={asset.id} className="group relative aspect-square rounded-2xl overflow-hidden bg-bg-secondary border border-white/10 hover:border-accent-indigo/50 transition-colors">
              <img src={asset.storageKey} className="w-full h-full object-cover opacity-80 group-hover:opacity-100 transition-opacity" referrerPolicy="no-referrer" />

              <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black via-black/80 to-transparent flex flex-wrap gap-1 items-end translate-y-2 group-hover:translate-y-0 transition-transform">
                {asset.tags.map(tag => (
                  <span key={tag} className="px-1.5 py-0.5 rounded-md bg-white/10 border border-white/10 text-[8px] uppercase tracking-wider text-slate-300 font-mono inline-block">
                    #{tag}
                  </span>
                ))}
              </div>

              <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity flex gap-1">
                <button onClick={(e) => { e.stopPropagation(); setAssetToTag(asset); }} className="w-7 h-7 rounded-lg bg-black/60 backdrop-blur border border-white/10 flex items-center justify-center text-white/70 hover:text-accent-indigo hover:bg-white/10 transition-colors"><Tag size={12} /></button>
                <button onClick={async (e) => {
                  e.stopPropagation();
                  try {
                    await fetch(`/api/assets/${asset.id}`, { method: 'DELETE' });
                    setAssets(prev => prev.filter(a => a.id !== asset.id));
                  } catch (err) { }
                }} className="w-7 h-7 rounded-lg bg-black/60 backdrop-blur border border-white/10 flex items-center justify-center text-white/70 hover:text-red-500 hover:bg-white/10 transition-colors"><Trash2 size={12} /></button>
              </div>
              <div className="absolute top-3 left-3 w-5 h-5 rounded overflow-hidden flex items-center justify-center bg-black/60 backdrop-blur border border-white/10 text-[8px] font-bold uppercase" title={asset.kind}>
                {asset.kind.substring(0, 1)}
              </div>
            </div>
          ))}
      </div>
      <input type="file" ref={globalAssetUploadRef} className="hidden" multiple accept="image/*" onChange={(e) => handleFileUpload(e, 'global')} />
    </div>
  );
}
