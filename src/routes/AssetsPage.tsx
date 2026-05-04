import { useAssetContext } from '../contexts/AssetContext';
import { AssetLibraryView } from '../components/AssetLibraryView';

export function AssetsPage() {
  const {
    assets, setAssets,
    assetFilterType, setAssetFilterType,
    assetSearchQuery, setAssetSearchQuery,
    setAssetToTag, handleFileUpload,
  } = useAssetContext();

  return (
    <AssetLibraryView
      assets={assets}
      setAssets={setAssets}
      assetFilterType={assetFilterType}
      setAssetFilterType={setAssetFilterType}
      assetSearchQuery={assetSearchQuery}
      setAssetSearchQuery={setAssetSearchQuery}
      setAssetToTag={setAssetToTag}
      handleFileUpload={handleFileUpload}
    />
  );
}
