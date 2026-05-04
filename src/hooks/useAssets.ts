import React, { useState } from 'react';
import type { Asset, AssetKind } from '../types';

interface UseAssetsDeps {
  setProductImages?: React.Dispatch<React.SetStateAction<string[]>>;
  setInfluencerImages?: React.Dispatch<React.SetStateAction<string[]>>;
}

// Map legacy type to v2 AssetKind
function typeToKind(type: 'product' | 'influencer' | 'thumbnail' | 'other'): AssetKind {
  switch (type) {
    case 'product': return 'product_image';
    case 'influencer': return 'persona_image';
    case 'thumbnail': return 'thumbnail';
    default: return 'other';
  }
}

export function useAssets({ setProductImages, setInfluencerImages }: UseAssetsDeps = {}) {
  const [assets, setAssets] = useState<Asset[]>([]);

  // Asset Picker State
  const [isAssetPickerOpen, setIsAssetPickerOpen] = useState(false);
  const [assetPickerType, setAssetPickerType] = useState<'product' | 'influencer'>('product');
  const [assetSearchQuery, setAssetSearchQuery] = useState('');
  const [assetFilterType, setAssetFilterType] = useState<'all' | 'product' | 'influencer' | 'thumbnail'>('all');

  // Tagging State
  const [assetToTag, setAssetToTag] = useState<Asset | null>(null);
  const [newTagInput, setNewTagInput] = useState('');

  const saveAssetToLibrary = async (data: string, type: 'product' | 'influencer' | 'thumbnail' | 'other', autoTags: string[] = []) => {
    const kind = typeToKind(type);
    try {
      const res = await fetch('/api/assets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind,
          title: `${type} asset`,
          storageKey: data,
          mimeType: 'image/jpeg',
          tags: autoTags,
        })
      });
      const created = await res.json();
      const newAsset: Asset = {
        id: created.id,
        kind,
        title: `${type} asset`,
        storageKey: data,
        mimeType: 'image/jpeg',
        tags: autoTags,
        createdAt: new Date().toISOString(),
      };
      setAssets(prev => [newAsset, ...prev]);
    } catch (err) {
      console.error("Failed to save asset:", err);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>, target: 'product' | 'kol' | 'global') => {
    const files = e.target.files;
    if (!files) return;

    Array.from(files).forEach((file: File) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64 = reader.result as string;
        if (target === 'product') {
          setProductImages?.(prev => [...prev, base64]);
          saveAssetToLibrary(base64, 'product', ['auto-upload']);
        } else if (target === 'kol') {
          setInfluencerImages?.(prev => [...prev, base64]);
          saveAssetToLibrary(base64, 'influencer', ['auto-upload']);
        } else if (target === 'global') {
          saveAssetToLibrary(base64, 'other', ['manual-upload']);
        }
      };
      reader.readAsDataURL(file);
    });

    if (e.target) e.target.value = '';
  };

  // Fetch assets on mount
  React.useEffect(() => {
    fetch('/api/assets')
      .then(res => res.json())
      .then((data: Asset[]) => setAssets(data))
      .catch(err => console.error("Failed to fetch assets:", err));
  }, []);

  return {
    assets, setAssets,
    isAssetPickerOpen, setIsAssetPickerOpen,
    assetPickerType, setAssetPickerType,
    assetSearchQuery, setAssetSearchQuery,
    assetFilterType, setAssetFilterType,
    assetToTag, setAssetToTag,
    newTagInput, setNewTagInput,
    saveAssetToLibrary,
    handleFileUpload,
  };
}
