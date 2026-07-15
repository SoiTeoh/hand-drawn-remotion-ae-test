import React from 'react';
import {AbsoluteFill, Img, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {slowZoomScale} from './animations';
import {getResolvedPalette} from './lockedProduction';
import {toStaticAssetPath} from './loadInput';
import {BackgroundKind, PreparedVideo, SceneWithFrames} from './types';

type Props = {
  background: BackgroundKind;
  video: PreparedVideo;
  scene?: SceneWithFrames;
};

export const Background: React.FC<Props> = ({background, video, scene}) => {
  const frame = useCurrentFrame();
  const {durationInFrames} = useVideoConfig();
  const scale = slowZoomScale(frame, durationInFrames);
  const resolvedPalette = scene
    ? getResolvedPalette(scene, video)
    : {chalkboardColor: '#151515', paperColor: '#F8F3E8'};
  const texture = video.assets.textures?.[background];
  const hasTexture = video.assetStatus.textures[background];
  const fallbackColor =
    background === 'chalkboard'
      ? resolvedPalette.chalkboardColor
      : resolvedPalette.paperColor;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: fallbackColor,
        transform: `scale(${scale})`,
        overflow: 'hidden',
      }}
    >
      {hasTexture ? (
        <Img
          src={staticFile(toStaticAssetPath(texture)!)}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            opacity: background === 'chalkboard' ? 0.55 : 0.45,
            mixBlendMode: background === 'chalkboard' ? 'screen' : 'multiply',
          }}
        />
      ) : null}
      {video.style.enableGrain ? (
        <AbsoluteFill
          style={{
            opacity: background === 'chalkboard' ? 0.12 : 0.08,
            backgroundImage:
              'radial-gradient(circle at 20% 20%, rgba(255,255,255,0.18) 0, transparent 25%), radial-gradient(circle at 70% 30%, rgba(255,255,255,0.12) 0, transparent 18%), radial-gradient(circle at 40% 70%, rgba(0,0,0,0.16) 0, transparent 20%)',
          }}
        />
      ) : null}
    </AbsoluteFill>
  );
};
