import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {fadeIn} from './animations';
import {getCommentaryLockedMetrics} from './commentaryLocked';
import {GeneratedHanddrawnAsset} from './generated/handdrawn-assets';
import {getHanddrawnAsset} from './handdrawnAssets';
import {isLockedProduction} from './lockedProduction';
import {getQuote01Metrics} from './quote01Layout';
import {getQuote02Metrics} from './quote02Layout';
import {PreparedVideo, SceneWithFrames} from './types';

type FixedDecor = {
  asset: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotate: number;
  opacity: number;
  color: string;
};

const FIXED_DECOR_BY_SCENE_TYPE: Record<
  NonNullable<SceneWithFrames['sceneType']>,
  FixedDecor[]
> = {
  hook: [
    {
      asset: 'arrow_chalk_01',
      x: 760,
      y: 430,
      width: 110,
      height: 110,
      rotate: 180,
      opacity: 0.28,
      color: '#B54747',
    },
    {
      asset: 'scribble_chalk_01',
      x: 700,
      y: 1080,
      width: 280,
      height: 120,
      rotate: -8,
      opacity: 0.16,
      color: '#E53935',
    },
    {
      asset: 'underline_red_02',
      x: 125,
      y: 1010,
      width: 280,
      height: 80,
      rotate: -3,
      opacity: 0.16,
      color: '#E53935',
    },
  ],
  quote: [
    {
      asset: 'scribble_chalk_01',
      x: 720,
      y: 1480,
      width: 220,
      height: 100,
      rotate: -8,
      opacity: 0.12,
      color: '#E53935',
    },
    {
      asset: 'underline_red_02',
      x: 130,
      y: 1390,
      width: 180,
      height: 60,
      rotate: -3,
      opacity: 0.1,
      color: '#E53935',
    },
  ],
  commentary: [
    {
      asset: 'scribble_chalk_02',
      x: 700,
      y: 1510,
      width: 280,
      height: 130,
      rotate: -6,
      opacity: 0.18,
      color: '#FFFFFF',
    },
    {
      asset: 'burst_chalk_01',
      x: 770,
      y: 250,
      width: 180,
      height: 160,
      rotate: 8,
      opacity: 0.16,
      color: '#FFFFFF',
    },
  ],
  summary: [
    {
      asset: 'scribble_chalk_01',
      x: 700,
      y: 1325,
      width: 280,
      height: 120,
      rotate: -8,
      opacity: 0.16,
      color: '#E53935',
    },
    {
      asset: 'underline_red_02',
      x: 120,
      y: 1300,
      width: 260,
      height: 80,
      rotate: -3,
      opacity: 0.14,
      color: '#E53935',
    },
  ],
  ending: [
    {
      asset: 'scribble_chalk_01',
      x: 700,
      y: 1325,
      width: 280,
      height: 120,
      rotate: -8,
      opacity: 0.16,
      color: '#E53935',
    },
    {
      asset: 'underline_red_02',
      x: 120,
      y: 1300,
      width: 260,
      height: 80,
      rotate: -3,
      opacity: 0.14,
      color: '#E53935',
    },
  ],
};

const FIXED_DECOR_BY_SCENE_ID: Partial<Record<SceneWithFrames['id'], FixedDecor[]>> = {
  commentary_01: [
    {
      asset: 'scribble_chalk_01',
      x: 700,
      y: 1320,
      width: 280,
      height: 120,
      rotate: -8,
      opacity: 0.16,
      color: '#E53935',
    },
    {
      asset: 'underline_red_02',
      x: 120,
      y: 1280,
      width: 260,
      height: 80,
      rotate: -3,
      opacity: 0.14,
      color: '#E53935',
    },
  ],
  commentary_02: [
    {
      asset: 'scribble_chalk_01',
      x: 700,
      y: 1320,
      width: 280,
      height: 120,
      rotate: -8,
      opacity: 0.16,
      color: '#E53935',
    },
    {
      asset: 'underline_red_02',
      x: 120,
      y: 1280,
      width: 260,
      height: 80,
      rotate: -3,
      opacity: 0.14,
      color: '#E53935',
    },
  ],
  quote_01: [
    {
      asset: 'scribble_chalk_01',
      x: 690,
      y: 1260,
      width: 290,
      height: 130,
      rotate: -8,
      opacity: 0.18,
      color: '#E53935',
    },
    {
      asset: 'underline_red_02',
      x: 120,
      y: 1200,
      width: 260,
      height: 80,
      rotate: -3,
      opacity: 0.16,
      color: '#E53935',
    },
  ],
  quote_02: [
    {
      asset: 'scribble_chalk_01',
      x: 690,
      y: 1260,
      width: 290,
      height: 130,
      rotate: -8,
      opacity: 0.18,
      color: '#E53935',
    },
    {
      asset: 'underline_red_02',
      x: 120,
      y: 1200,
      width: 260,
      height: 80,
      rotate: -3,
      opacity: 0.16,
      color: '#E53935',
    },
  ],
};

const renderSvgAsset = (asset: GeneratedHanddrawnAsset) => (
  <div
    style={{
      width: '100%',
      height: '100%',
      color: 'inherit',
    }}
    dangerouslySetInnerHTML={{__html: asset.svgMarkup}}
  />
);

const FallbackDecor: React.FC<{decor: FixedDecor}> = ({decor}) => {
  if (decor.asset.includes('arrow')) {
    return (
      <svg viewBox="0 0 160 160" width="100%" height="100%">
        <path
          d="M30 120 C70 90, 90 60, 120 35"
          fill="none"
          stroke="currentColor"
          strokeWidth="8"
          strokeLinecap="round"
        />
        <path
          d="M95 35 L123 35 L123 63"
          fill="none"
          stroke="currentColor"
          strokeWidth="8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (decor.asset.includes('burst')) {
    return (
      <svg viewBox="0 0 220 200" width="100%" height="100%">
        <path
          d="M24 98 L56 78 L50 36 L94 50 L110 18 L132 50 L178 34 L168 78 L200 96 L168 118 L176 164 L132 146 L110 180 L92 146 L44 162 L54 118 Z"
          fill="none"
          stroke="currentColor"
          strokeWidth="8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (decor.asset.includes('underline')) {
    return (
      <svg viewBox="0 0 200 60" width="100%" height="100%">
        <path
          d="M8 32 C56 44, 136 20, 190 30"
          fill="none"
          stroke="currentColor"
          strokeWidth="6"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 240 120" width="100%" height="100%">
      <path
        d="M10 72 C40 38, 82 108, 116 70 C146 34, 182 102, 226 58"
        fill="none"
        stroke="currentColor"
        strokeWidth="7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};

type Props = {
  scene: SceneWithFrames;
  video: PreparedVideo;
};

export const FixedDecorLayer: React.FC<Props> = ({scene, video}) => {
  const frame = useCurrentFrame();
  if (!isLockedProduction(video) || !scene.sceneType) {
    return null;
  }

  const commentary01Metrics =
    scene.id === 'commentary_01'
      ? getCommentaryLockedMetrics(scene, {
          labelText: '\u7b2c\u4e00\u6bb5\u89e3\u8bfb',
          fallbackBottomNote: '\u7a7a \u2260 \u6ca1\u6709',
        })
      : null;
  const commentary02Metrics =
    scene.id === 'commentary_02'
      ? getCommentaryLockedMetrics(scene, {
          labelText: '\u7b2c\u4e8c\u6bb5\u89e3\u8bfb',
          fallbackBottomNote: '\u4e07\u7269\u4e0d\u662f\u5b64\u7acb\u7684\u3002',
          decorOverride: {
            scribble: {
              x: 700,
              y: 1320,
              width: 280,
              height: 120,
              rotate: -8,
              opacity: 0.16,
              color: '#E53935',
            },
            underline: {
              x: 120,
              y: 1280,
              width: 260,
              height: 80,
              rotate: -3,
              opacity: 0.14,
              color: '#E53935',
            },
          },
        })
      : null;
  const quote01Metrics = scene.id === 'quote_01' ? getQuote01Metrics(scene) : null;
  const quote02Metrics = scene.id === 'quote_02' ? getQuote02Metrics(scene) : null;
  const items = (
    scene.id === 'commentary_01'
      ? (FIXED_DECOR_BY_SCENE_ID[scene.id] ?? []).map((decor) => ({
          ...decor,
          x: decor.asset.includes('underline')
            ? commentary01Metrics?.decor.underline.x ?? decor.x
            : commentary01Metrics?.decor.scribble.x ?? decor.x,
          y: decor.asset.includes('underline')
            ? commentary01Metrics?.decor.underline.y ?? decor.y
            : commentary01Metrics?.decor.scribble.y ?? decor.y,
          width: decor.asset.includes('underline')
            ? commentary01Metrics?.decor.underline.width ?? decor.width
            : commentary01Metrics?.decor.scribble.width ?? decor.width,
          height: decor.asset.includes('underline')
            ? commentary01Metrics?.decor.underline.height ?? decor.height
            : commentary01Metrics?.decor.scribble.height ?? decor.height,
          rotate: decor.asset.includes('underline')
            ? commentary01Metrics?.decor.underline.rotate ?? decor.rotate
            : commentary01Metrics?.decor.scribble.rotate ?? decor.rotate,
          opacity: decor.asset.includes('underline')
            ? commentary01Metrics?.decor.underline.opacity ?? decor.opacity
            : commentary01Metrics?.decor.scribble.opacity ?? decor.opacity,
          color: decor.asset.includes('underline')
            ? commentary01Metrics?.decor.underline.color ?? decor.color
            : commentary01Metrics?.decor.scribble.color ?? decor.color,
        }))
      : scene.id === 'commentary_02'
      ? (FIXED_DECOR_BY_SCENE_ID[scene.id] ?? []).map((decor) => ({
          ...decor,
          x: decor.asset.includes('underline')
            ? commentary02Metrics?.decor.underline.x ?? decor.x
            : commentary02Metrics?.decor.scribble.x ?? decor.x,
          y: decor.asset.includes('underline')
            ? commentary02Metrics?.decor.underline.y ?? decor.y
            : commentary02Metrics?.decor.scribble.y ?? decor.y,
          width: decor.asset.includes('underline')
            ? commentary02Metrics?.decor.underline.width ?? decor.width
            : commentary02Metrics?.decor.scribble.width ?? decor.width,
          height: decor.asset.includes('underline')
            ? commentary02Metrics?.decor.underline.height ?? decor.height
            : commentary02Metrics?.decor.scribble.height ?? decor.height,
          rotate: decor.asset.includes('underline')
            ? commentary02Metrics?.decor.underline.rotate ?? decor.rotate
            : commentary02Metrics?.decor.scribble.rotate ?? decor.rotate,
          opacity: decor.asset.includes('underline')
            ? commentary02Metrics?.decor.underline.opacity ?? decor.opacity
            : commentary02Metrics?.decor.scribble.opacity ?? decor.opacity,
          color: decor.asset.includes('underline')
            ? commentary02Metrics?.decor.underline.color ?? decor.color
            : commentary02Metrics?.decor.scribble.color ?? decor.color,
        }))
      : scene.id === 'quote_01'
      ? (FIXED_DECOR_BY_SCENE_ID[scene.id] ?? []).map((decor) => ({
          ...decor,
          y: decor.asset.includes('underline')
            ? quote01Metrics?.decor.underlineY ?? decor.y
            : quote01Metrics?.decor.scribbleY ?? decor.y,
        }))
      : scene.id === 'quote_02'
      ? (FIXED_DECOR_BY_SCENE_ID[scene.id] ?? []).map((decor) => ({
          ...decor,
          y: decor.asset.includes('underline')
            ? quote02Metrics?.decor.underlineY ?? decor.y
            : quote02Metrics?.decor.scribbleY ?? decor.y,
        }))
      : FIXED_DECOR_BY_SCENE_ID[scene.id] ?? FIXED_DECOR_BY_SCENE_TYPE[scene.sceneType] ?? []
  );
  if (items.length === 0) {
    return null;
  }

  return (
    <AbsoluteFill style={{pointerEvents: 'none', zIndex: 0}}>
      {items.map((decor) => {
        const asset = getHanddrawnAsset(decor.asset);
        return (
          <div
            key={`${scene.id}-${decor.asset}-${decor.x}-${decor.y}`}
            style={{
              position: 'absolute',
              left: decor.x,
              top: decor.y,
              width: decor.width,
              height: decor.height,
              opacity:
                decor.opacity *
                (scene.sceneType === 'hook'
                  ? fadeIn(
                      frame,
                      video.video.fps,
                      decor.asset.includes('arrow') ? 42 : 54,
                      10,
                    )
                  : 1),
              color: decor.color,
              transform: `rotate(${decor.rotate}deg)`,
              transformOrigin: 'center center',
            }}
          >
            {asset ? renderSvgAsset(asset) : <FallbackDecor decor={decor} />}
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

export const getFixedDecorForSceneType = (
  sceneType: SceneWithFrames['sceneType'],
) => {
  if (!sceneType) {
    return [];
  }

  return FIXED_DECOR_BY_SCENE_TYPE[sceneType] ?? [];
};
