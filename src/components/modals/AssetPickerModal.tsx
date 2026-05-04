import { motion } from 'motion/react';
import { X, CheckCircle2 } from 'lucide-react';
import type { Asset } from '../../types';

interface AssetPickerModalProps {
  assetPickerType: 'product' | 'influencer';
  assets: Asset[];
  productImages: string[];
  influencerImages: string[];
  handleProjectAssetSelect: (asset: Asset, target: 'product' | 'influencer') => Promise<void>;
  setIsAssetPickerOpen: (v: boolean) => void;
}

export function AssetPickerModal({
  assetPickerType, assets,
  productImages, influencerImages,
  handleProjectAssetSelect,
  setIsAssetPickerOpen,
}: AssetPickerModalProps) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[110] flex items-center justify-center p-6 bg-black/80 backdrop-blur-sm"
    >
      <motion.div
        initial={{ scale: 0.95, y: 10 }}
        animate={{ scale: 1, y: 0 }}
        className="w-full max-w-4xl max-h-[80vh] flex flex-col bg-bg-secondary border border-white/10 rounded-[32px] overflow-hidden shadow-2xl"
      >
        <div className="p-6 border-b border-white/10 flex justify-between items-center bg-white/5">
          <h2 className="text-lg font-black uppercase tracking-widest text-white">Select {assetPickerType} Assets</h2>
          <button onClick={() => setIsAssetPickerOpen(false)} className="text-slate-500 hover:text-white"><X size={20} /></button>
        </div>
        <div className="p-6 flex-1 overflow-y-auto">
          <div className="grid grid-cols-4 sm:grid-cols-5 gap-3">
            {assets.filter(a => {
              if (assetPickerType === 'product') return a.kind === 'product_image' || a.kind === 'other';
              return a.kind === 'persona_image' || a.kind === 'other';
            }).map(asset => {
              const isSelected = assetPickerType === 'product' ? productImages.includes(asset.storageKey) : influencerImages.includes(asset.storageKey);
              return (
                <div
                  key={asset.id}
                  onClick={async () => {
                    if (!isSelected) {
                      await handleProjectAssetSelect(asset, assetPickerType);
                    }
                    setIsAssetPickerOpen(false);
                  }}
                  className={`relative aspect-square rounded-xl overflow-hidden cursor-pointer border-2 transition-all ${isSelected ? 'border-accent-cyan ring-4 ring-accent-cyan/20' : 'border-transparent hover:border-white/20'}`}
                >
                  <img src={asset.storageKey} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                  {isSelected && <div className="absolute inset-0 bg-accent-cyan/20 flex items-center justify-center"><CheckCircle2 className="text-accent-cyan bg-black/50 rounded-full" size={24} /></div>}
                </div>
              );
            })}
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
