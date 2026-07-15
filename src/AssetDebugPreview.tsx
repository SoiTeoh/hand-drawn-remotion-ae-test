import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {
  GeneratedHanddrawnAsset,
  handdrawnAssets,
} from './generated/handdrawn-assets';

const renderSvg = (asset: GeneratedHanddrawnAsset, progress: number) => (
  <div
    style={
      {
        width: '100%',
        height: '100%',
        color: '#111111',
        ['--handdrawn-progress' as '--handdrawn-progress']: asset.drawOnReady
          ? String(progress)
          : '1',
      } as React.CSSProperties
    }
    dangerouslySetInnerHTML={{__html: asset.svgMarkup}}
  />
);

const Marker: React.FC<{
  x: number;
  y: number;
  color: string;
  label: string;
}> = ({x, y, color, label}) => {
  return (
    <div
      style={{
        position: 'absolute',
        left: `${x * 100}%`,
        top: `${y * 100}%`,
        width: 18,
        height: 18,
        transform: 'translate(-50%, -50%)',
        pointerEvents: 'none',
      }}
    >
      <div
        style={{
          width: 18,
          height: 18,
          borderRadius: 999,
          background: color,
          border: '2px solid #fff',
          boxSizing: 'border-box',
        }}
      />
      <div
        style={{
          position: 'absolute',
          top: 22,
          left: 0,
          padding: '2px 6px',
          background: 'rgba(255,255,255,0.92)',
          color: '#111',
          fontSize: 16,
          fontFamily: 'monospace',
          whiteSpace: 'nowrap',
        }}
      >
        {label}
      </div>
    </div>
  );
};

const Cell: React.FC<{asset: GeneratedHanddrawnAsset; index: number}> = ({
  asset,
  index,
}) => {
  const frame = useCurrentFrame();
  const progress = Math.min(1, Math.max(0, (frame - index * 2) / 20));
  const geometry = asset.geometry;
  const contentBox = geometry?.contentBox;
  const cardWidth = 420;
  const cardHeight = 320;

  return (
    <div
      style={{
        width: cardWidth,
        height: cardHeight,
        background: '#fcfaf2',
        border: '2px solid #d4cec2',
        borderRadius: 20,
        padding: 18,
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
        gap: 12,
      }}
    >
      <div
        style={{
          fontFamily: 'monospace',
          fontSize: 22,
          color: '#222',
          display: 'flex',
          justifyContent: 'space-between',
          gap: 12,
        }}
      >
        <span>{asset.id}</span>
        <span>{asset.type}</span>
      </div>
      <div
        style={{
          position: 'relative',
          flex: 1,
          border: '2px dashed #9aa0a6',
          borderRadius: 12,
          overflow: 'hidden',
          background: '#fff',
        }}
      >
        <div
          style={{
            position: 'absolute',
            inset: 18,
            color: asset.type === 'scribble' ? '#777' : '#111',
            opacity: geometry?.defaultOpacity ?? 1,
          }}
        >
          {renderSvg(asset, progress)}
        </div>
        {geometry?.visualCenter ? (
          <Marker
            x={geometry.visualCenter.x}
            y={geometry.visualCenter.y}
            color="#1e88e5"
            label="visualCenter"
          />
        ) : null}
        {geometry?.hotspot?.tip ? (
          <Marker
            x={geometry.hotspot.tip.x}
            y={geometry.hotspot.tip.y}
            color="#e53935"
            label="tip"
          />
        ) : null}
        {geometry?.hotspot?.tail ? (
          <Marker
            x={geometry.hotspot.tail.x}
            y={geometry.hotspot.tail.y}
            color="#43a047"
            label="tail"
          />
        ) : null}
        {contentBox ? (
          <div
            style={{
              position: 'absolute',
              left: `${contentBox.x * 100}%`,
              top: `${contentBox.y * 100}%`,
              width: `${contentBox.width * 100}%`,
              height: `${contentBox.height * 100}%`,
              border: '2px solid #fb8c00',
              background: 'rgba(251,140,0,0.08)',
              boxSizing: 'border-box',
            }}
          />
        ) : null}
      </div>
      <div
        style={{
          fontFamily: 'monospace',
          fontSize: 18,
          color: '#444',
          display: 'grid',
          gap: 2,
        }}
      >
        <span>
          role: {geometry?.role ?? 'fallback'} | mode: {asset.mode}
        </span>
        <span>
          size:{' '}
          {geometry?.defaultSize
            ? `${geometry.defaultSize.width}x${geometry.defaultSize.height}`
            : 'fallback'}
        </span>
      </div>
    </div>
  );
};

export const AssetDebugPreview: React.FC = () => {
  return (
    <AbsoluteFill
      style={{
        background: 'linear-gradient(180deg, #f2ecdf 0%, #ede6d8 100%)',
        padding: 48,
      }}
    >
      <div
        style={{
          fontFamily: 'monospace',
          fontSize: 32,
          color: '#222',
          marginBottom: 24,
        }}
      >
        AssetDebugPreview
      </div>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(4, 420px)',
          gap: 24,
          alignContent: 'start',
        }}
      >
        {handdrawnAssets
          .filter((asset) =>
            [
              'arrow_chalk_01',
              'arrow_chalk_02',
              'bubble_chalk_01',
              'bubble_chalk_02',
              'burst_chalk_01',
              'burst_chalk_02',
              'scribble_chalk_01',
              'scribble_chalk_02',
            ].includes(asset.id),
          )
          .map((asset, index) => (
            <Cell key={asset.id} asset={asset} index={index} />
          ))}
      </div>
    </AbsoluteFill>
  );
};
