import {
  GeneratedHanddrawnAsset,
  handdrawnAssets,
} from './generated/handdrawn-assets';

const assetMap = new Map(handdrawnAssets.map((asset) => [asset.id, asset]));

export const getHanddrawnAsset = (
  assetId?: string,
): GeneratedHanddrawnAsset | null => {
  if (!assetId) {
    return null;
  }

  return assetMap.get(assetId) ?? null;
};

