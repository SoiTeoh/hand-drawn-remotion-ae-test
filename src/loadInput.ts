import {preparedVideo} from './generated/video-data';

export const loadPreparedVideo = () => preparedVideo;
export const toStaticAssetPath = (assetPath?: string | null) =>
  assetPath ? assetPath.replace(/^\/+/, '') : null;
