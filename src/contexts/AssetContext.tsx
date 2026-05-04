import React, { createContext, useContext } from 'react';
import { useAssets } from '../hooks/useAssets';
import type { Asset } from '../types';

type AssetContextValue = {
  assets: Asset[];
  setAssets: React.Dispatch<React.SetStateAction<Asset[]>>;
  isAssetPickerOpen: boolean;
  setIsAssetPickerOpen: (v: boolean) => void;
  assetPickerType: 'product' | 'influencer';
  setAssetPickerType: (v: 'product' | 'influencer') => void;
  assetSearchQuery: string;
  setAssetSearchQuery: (v: string) => void;
  assetFilterType: 'all' | 'product' | 'influencer' | 'thumbnail';
  setAssetFilterType: (v: 'all' | 'product' | 'influencer' | 'thumbnail') => void;
  assetToTag: Asset | null;
  setAssetToTag: (v: Asset | null) => void;
  newTagInput: string;
  setNewTagInput: (v: string) => void;
  saveAssetToLibrary: (data: string, type: 'product' | 'influencer' | 'thumbnail' | 'other', autoTags?: string[]) => Promise<void>;
  handleFileUpload: (e: React.ChangeEvent<HTMLInputElement>, target: 'product' | 'kol' | 'global') => void;
};

const AssetContext = createContext<AssetContextValue | null>(null);

export function AssetProvider({ children }: { children: React.ReactNode }) {
  const value = useAssets();
  return <AssetContext.Provider value={value}>{children}</AssetContext.Provider>;
}

export function useAssetContext() {
  const ctx = useContext(AssetContext);
  if (!ctx) throw new Error('useAssetContext must be used within AssetProvider');
  return ctx;
}
