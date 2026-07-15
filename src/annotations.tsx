import React from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {drawProgress, fadeIn} from './animations';
import {GeneratedHanddrawnAsset} from './generated/handdrawn-assets';
import {getHanddrawnAsset} from './handdrawnAssets';
import {getJitter} from './jitter';
import {getLayoutRegions} from './layoutRegions';
import {getResolvedPalette} from './lockedProduction';
import {
  Annotation,
  BackgroundKind,
  LayoutRect,
  LayoutKind,
  PreparedVideo,
  SceneWithFrames,
  TextRect,
  TITLE_RECT_KEY,
} from './types';

type LayerProps = {
  scene: SceneWithFrames;
  annotations?: Annotation[];
  video: PreparedVideo;
  background: BackgroundKind;
  layout: LayoutKind;
  textRects?: Record<string, TextRect>;
};

type BoundProps = {
  annotation: Annotation;
  scene: SceneWithFrames;
  video: PreparedVideo;
  background: BackgroundKind;
};

type AbsolutePosition = {
  left?: number | string;
  right?: number | string;
  top?: number | string;
  bottom?: number | string;
  transform?: string;
};

type NormalizedPoint = {
  x: number;
  y: number;
};

type GeometryBox = {
  x: number;
  y: number;
  width: number;
  height: number;
};

const strokeStyle = (progress: number) => ({
  strokeDasharray: 1000,
  strokeDashoffset: 1000 - progress * 1000,
});

const getOffset = (annotation: Annotation) => ({
  x: annotation.offset?.x ?? 0,
  y: annotation.offset?.y ?? 0,
});

const getScale = (annotation: Annotation) => annotation.scale ?? 1;

const mapPosition = (position = 'top_right') => {
  switch (position) {
    case 'top_left':
      return {left: 90, top: 120};
    case 'bottom_right':
      return {right: 100, bottom: 180};
    case 'bottom_right_safe':
      return {right: 80, bottom: 240};
    case 'bottom_left':
      return {left: 90, bottom: 180};
    case 'bottom_left_safe':
      return {left: 80, bottom: 240};
    case 'center':
      return {left: '50%', top: '50%', transform: 'translate(-50%, -50%)'};
    case 'right_center':
      return {right: 60, top: '50%', transform: 'translateY(-50%)'};
    case 'right_center_safe':
      return {right: 72, top: '58%', transform: 'translateY(-50%)'};
    case 'quote_right_safe':
      return {right: 60, top: 620};
    case 'summary_right_safe':
      return {right: 72, top: 680};
    case 'top_right_safe':
      return {right: 70, top: 260};
    case 'top_right':
    default:
      return {right: 100, top: 120};
  }
};

const getSlotPosition = (
  layout: LayoutKind,
  regions: ReturnType<typeof getLayoutRegions>,
  slot?: string,
): AbsolutePosition | null => {
  if (!slot) {
    return null;
  }

  switch (layout) {
    case 'quote_with_segments':
    case 'quote_with_highlight':
      switch (slot) {
        case 'quote_right_bubble':
          return {
            left: regions.noteBox.x,
            top: regions.noteBox.y + 40,
          };
        case 'quote_bottom_scribble':
          return {
            left: regions.bottomDecorBox.x,
            top: regions.bottomDecorBox.y + 10,
          };
        case 'quote_left_arrow':
          return {
            left: Math.max(20, regions.bodyBox.x - 80),
            top: regions.bodyBox.y + 30,
          };
        case 'quote_bottom_right_mark':
          return {
            left: regions.noteBox.x + regions.noteBox.width - 80,
            top: regions.bottomDecorBox.y - 10,
          };
        default:
          return null;
      }
    case 'handwritten_summary':
      switch (slot) {
        case 'summary_title_right_burst':
          return {
            left: regions.sideDecorBox.x,
            top: regions.titleBox.y + 40,
          };
        case 'summary_body_right_note':
          return {
            left: regions.noteBox.x,
            top: regions.noteBox.y,
          };
        case 'summary_bottom_scribble':
          return {
            left: regions.bottomDecorBox.x,
            top: regions.bottomDecorBox.y + 8,
          };
        case 'summary_corner_mark':
          return {
            left: regions.sideDecorBox.x + regions.sideDecorBox.width - 90,
            top: regions.titleBox.y - 10,
          };
        default:
          return null;
      }
    case 'ending':
      switch (slot) {
        case 'ending_bottom_scribble':
          return {
            left: regions.bottomDecorBox.x,
            top: regions.bottomDecorBox.y + 8,
          };
        case 'ending_top_mark':
          return {
            left: regions.sideDecorBox.x + regions.sideDecorBox.width - 120,
            top: regions.titleBox.y - 36,
          };
        case 'ending_cta_right_bubble':
          return {
            left: regions.noteBox.x,
            top: regions.noteBox.y + 20,
          };
        default:
          return null;
      }
    case 'center_title':
      switch (slot) {
        case 'title_top_arrow':
          return {
            left: regions.titleBox.x - 40,
            top: regions.titleBox.y - 140,
          };
        case 'title_corner_scribble':
          return {
            left: regions.bottomDecorBox.x + regions.bottomDecorBox.width - 300,
            top: regions.bottomDecorBox.y + 10,
          };
        case 'title_right_burst':
          return {
            left: regions.sideDecorBox.x,
            top: regions.sideDecorBox.y + 120,
          };
        default:
          return null;
      }
    default:
      return null;
  }
};

const getRectCenter = (rect: LayoutRect) => ({
  x: rect.x + rect.width / 2,
  y: rect.y + rect.height / 2,
});

const getRectAnchorPoint = (
  rect: TextRect | LayoutRect,
  attach: NonNullable<Annotation['attach']>,
  gap: number,
) => {
  switch (attach) {
    case 'left':
      return {x: rect.x - gap, y: rect.y + rect.height / 2};
    case 'above':
      return {x: rect.x + rect.width / 2, y: rect.y - gap};
    case 'below':
      return {x: rect.x + rect.width / 2, y: rect.y + rect.height + gap};
    case 'right':
    default:
      return {x: rect.x + rect.width + gap, y: rect.y + rect.height / 2};
  }
};

const getTransformedPoint = (
  point: NormalizedPoint,
  orientation: 'none' | 'flipX' | 'rotate90' | 'rotate-90' | 'rotate180',
): NormalizedPoint => {
  switch (orientation) {
    case 'flipX':
      return {x: 1 - point.x, y: point.y};
    case 'rotate90':
      return {x: 1 - point.y, y: point.x};
    case 'rotate-90':
      return {x: point.y, y: 1 - point.x};
    case 'rotate180':
      return {x: 1 - point.x, y: 1 - point.y};
    case 'none':
    default:
      return point;
  }
};

const getArrowOrientation = (
  attach?: Annotation['attach'],
  anchor?: Annotation['anchor'],
) => {
  if (anchor === 'title') {
    return 'none' as const;
  }

  switch (attach) {
    case 'left':
      return 'flipX' as const;
    case 'above':
      return 'rotate-90' as const;
    case 'below':
      return 'rotate90' as const;
    case 'right':
    default:
      return 'none' as const;
  }
};

const getArrowOrientationTransform = (
  orientation: ReturnType<typeof getArrowOrientation>,
) => {
  switch (orientation) {
    case 'flipX':
      return 'scaleX(-1)';
    case 'rotate90':
      return 'rotate(90deg)';
    case 'rotate-90':
      return 'rotate(-90deg)';
    case 'none':
    default:
      return undefined;
  }
};

const getAssetVisualCenter = (
  asset: GeneratedHanddrawnAsset | null,
): NormalizedPoint => asset?.geometry?.visualCenter ?? {x: 0.5, y: 0.5};

const getAssetHotspot = (
  asset: GeneratedHanddrawnAsset | null,
  type: 'tip' | 'tail',
): NormalizedPoint | null => {
  if (type === 'tip') {
    return asset?.geometry?.hotspot?.tip ?? null;
  }

  return asset?.geometry?.hotspot?.tail ?? null;
};

const resolvePointAlignedPosition = (
  anchorPoint: {x: number; y: number},
  point: NormalizedPoint,
  width: number,
  height: number,
): AbsolutePosition => ({
  left: anchorPoint.x - point.x * width,
  top: anchorPoint.y - point.y * height,
});

const getAssetContentBox = (
  asset: GeneratedHanddrawnAsset | null,
): GeometryBox | null => asset?.geometry?.contentBox ?? null;

const getRegionCenterPosition = (
  rect: LayoutRect,
  asset: GeneratedHanddrawnAsset | null,
  width: number,
  height: number,
): AbsolutePosition => {
  const center = getRectCenter(rect);
  return resolvePointAlignedPosition(
    center,
    getAssetVisualCenter(asset),
    width,
    height,
  );
};

const getTargetRect = (
  annotation: Annotation,
  textRects: Record<string, TextRect>,
): TextRect | undefined =>
  textRects[annotation.targetId ?? ''] ??
  (annotation.targetText ? textRects[annotation.targetText] : undefined);

const getAttachedPlacement = (
  rect: TextRect,
  attach: NonNullable<Annotation['attach']>,
  width: number,
  height: number,
  gap: number,
): AbsolutePosition => {
  switch (attach) {
    case 'left':
      return {
        left: rect.x - width - gap,
        top: rect.y + rect.height / 2 - height / 2,
      };
    case 'above':
      return {
        left: rect.x + rect.width / 2 - width / 2,
        top: rect.y - height - gap,
      };
    case 'below':
      return {
        left: rect.x + rect.width / 2 - width / 2,
        top: rect.y + rect.height + gap,
      };
    case 'right':
    default:
      return {
        left: rect.x + rect.width + gap,
        top: rect.y + rect.height / 2 - height / 2,
      };
  }
};

const getArrowAttachTransform = (attach: NonNullable<Annotation['attach']>) => {
  switch (attach) {
    case 'left':
      return 'rotate(180deg)';
    case 'above':
      return 'rotate(-90deg)';
    case 'below':
      return 'rotate(90deg)';
    case 'right':
    default:
      return undefined;
  }
};

const getInlineSvgStyle = (asset: GeneratedHanddrawnAsset, progress: number) =>
  ({
    width: '100%',
    height: '100%',
    color: 'inherit',
    opacity: 1,
    ['--handdrawn-progress' as '--handdrawn-progress']: asset.drawOnReady
      ? String(progress)
      : '1',
  }) as React.CSSProperties;

const getAssetBaseWidth = (
  annotation: Annotation,
  asset: GeneratedHanddrawnAsset | null,
) => {
  if (asset?.geometry?.defaultSize?.width) {
    return asset.geometry.defaultSize.width;
  }

  switch (annotation.type) {
    case 'arrow':
      return 260;
    case 'burst':
      return 300;
    case 'bubble':
      return 360;
    case 'mark':
      return 120;
    case 'scribble':
      return 340;
    case 'bracket':
      return 140;
    default:
      return 220;
  }
};

const getAssetLayerOpacity = (
  annotation: Annotation,
  asset: GeneratedHanddrawnAsset | null,
  background: BackgroundKind,
) => {
  if (asset?.geometry?.defaultOpacity != null) {
    return asset.geometry.defaultOpacity;
  }

  if (annotation.type === 'scribble') {
    return background === 'chalkboard' ? 0.28 : 0.2;
  }

  if (annotation.type === 'mark') {
    return 0.92;
  }

  return 1;
};

const getAssetAspectRatio = (asset: GeneratedHanddrawnAsset | null) => {
  if (!asset?.viewBox) {
    return 1;
  }

  const [, , width, height] = asset.viewBox.split(/\s+/).map(Number);
  if (!width || !height) {
    return 1;
  }

  return width / height;
};

const renderSvgAsset = (
  asset: GeneratedHanddrawnAsset,
  progress: number,
) => (
  <div
    style={getInlineSvgStyle(asset, progress)}
    dangerouslySetInnerHTML={{__html: asset.svgMarkup}}
  />
);

const getAnnotationColor = (
  annotation: Annotation,
  scene: SceneWithFrames,
  video: PreparedVideo,
  asset: GeneratedHanddrawnAsset | null,
  background: BackgroundKind,
) => {
  const palette = getResolvedPalette(scene, video);
  if (annotation.assetColor) {
    return annotation.assetColor;
  }

  if (annotation.color === 'chalk') {
    return palette.chalkColor;
  }

  if (annotation.color === 'red_pen') {
    return palette.redPenColor;
  }

  if (annotation.color === 'black') {
    return '#111111';
  }

  const prefersDarkInk =
    annotation.type === 'underline' ||
    annotation.type === 'circle' ||
    annotation.type === 'mark' ||
    annotation.type === 'note';

  if (background === 'chalkboard') {
    return annotation.type === 'underline' || annotation.type === 'circle'
      ? palette.annotationColor ?? palette.redPenColor
      : palette.decorationColor ?? palette.chalkColor;
  }

  if (prefersDarkInk) {
    return annotation.type === 'mark'
      ? palette.annotationColor ?? palette.redPenColor
      : palette.annotationColor ?? '#111111';
  }

  if (background === 'paper') {
    return '#111111';
  }

  const assetId = annotation.asset ?? asset?.id ?? '';
  if (assetId.includes('_chalk_')) {
    return palette.chalkColor;
  }

  if (assetId.includes('_red_')) {
    return palette.redPenColor;
  }

  if (
    annotation.type === 'arrow' ||
    annotation.type === 'burst' ||
    annotation.type === 'bubble' ||
    annotation.type === 'scribble' ||
    annotation.type === 'bracket'
  ) {
    return palette.decorationColor ?? palette.chalkColor;
  }

  return palette.annotationColor ?? palette.redPenColor;
};

const useAnnotationTiming = (annotation: Annotation) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const delayFrames = Math.round((annotation.delay ?? 0) * fps);
  const durationFrames = Math.max(8, Math.round((annotation.duration ?? 0.8) * fps));
  const progress = drawProgress(frame, delayFrames, durationFrames);
  const opacity = fadeIn(frame, fps, delayFrames, 6);
  return {frame, progress, opacity};
};

export const BoundAnnotation: React.FC<BoundProps> = ({annotation, scene, video, background}) => {
  const {frame, progress, opacity} = useAnnotationTiming(annotation);
  const asset = getHanddrawnAsset(annotation.asset);
  const color = getAnnotationColor(annotation, scene, video, asset, background);
  const offset = getOffset(annotation);
  const scale = getScale(annotation);
  const jitter = video.style.enableJitter ? getJitter(annotation.id, frame, 0.8) : null;
  const baseTransform = `translate(${offset.x + (jitter?.x ?? 0)}px, ${offset.y + (jitter?.y ?? 0)}px)`;

  if (annotation.type === 'underline') {
    if (asset) {
      const aspectRatio = getAssetAspectRatio(asset);
      return (
        <div
          style={{
            position: 'absolute',
            left: '50%',
            top: '100%',
            width: `${112 * scale}%`,
            height: `${Math.max(18, (112 / aspectRatio) * scale)}%`,
            opacity,
            pointerEvents: 'none',
            transform: `translateX(-50%) ${baseTransform}`,
            transformOrigin: 'center center',
            color,
          }}
        >
          {renderSvgAsset(asset, progress)}
        </div>
      );
    }

    return (
      <svg
        viewBox="0 0 100 24"
        preserveAspectRatio="none"
        style={{
          position: 'absolute',
          left: 0,
          top: '100%',
          width: '100%',
          height: 24,
          overflow: 'visible',
          opacity,
          pointerEvents: 'none',
          transform: `${baseTransform} scaleX(${scale})`,
          transformOrigin: 'center center',
        }}
      >
        <path
          d="M 2 8 C 28 20, 70 0, 98 12"
          fill="none"
          stroke={color}
          strokeWidth="6"
          strokeLinecap="round"
          style={strokeStyle(progress)}
        />
      </svg>
    );
  }

  if (annotation.type === 'circle') {
    if (asset) {
      return (
        <div
          style={{
            position: 'absolute',
            left: '-16%',
            top: '-28%',
            width: `${132 * scale}%`,
            height: `${156 * scale}%`,
            overflow: 'visible',
            opacity,
            pointerEvents: 'none',
            transform: baseTransform,
            transformOrigin: 'center center',
            color,
          }}
        >
          {renderSvgAsset(asset, progress)}
        </div>
      );
    }

    const circumference = 2 * Math.PI * 57;
    return (
      <svg
        viewBox="-12 -18 124 136"
        preserveAspectRatio="none"
        style={{
          position: 'absolute',
          inset: 0,
          overflow: 'visible',
          opacity,
          pointerEvents: 'none',
          transform: `${baseTransform} scale(${scale})`,
          transformOrigin: 'center center',
        }}
      >
        <ellipse
          cx="50"
          cy="50"
          rx="57"
          ry="57"
          fill="none"
          stroke={color}
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference - circumference * progress}
        />
      </svg>
    );
  }

  return null;
};

export const AnnotationLayer: React.FC<LayerProps> = ({
  scene,
  annotations,
  video,
  background,
  layout,
  textRects = {},
}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const regions = getLayoutRegions(
    layout,
    scene,
    video.video.width,
    video.video.height,
  );
  const debugEnabled = video.video.debug || scene.debug;
  const isLocked = video.styleMode === 'locked_production';

  if (!annotations?.length) {
    return debugEnabled ? (
      <AbsoluteFill style={{pointerEvents: 'none'}}>
        <DebugOverlay regions={regions} textRects={textRects} />
      </AbsoluteFill>
    ) : null;
  }

  return (
    <AbsoluteFill>
      {debugEnabled ? <DebugOverlay regions={regions} textRects={textRects} /> : null}
      {annotations.map((annotation) => {
        if (isLocked && (annotation.type === 'bubble' || annotation.type === 'mark')) {
          return null;
        }

        if (
          annotation.targetId &&
          (annotation.type === 'underline' || annotation.type === 'circle')
        ) {
          return null;
        }

        const delayFrames = Math.round((annotation.delay ?? 0) * fps);
        const durationFrames = Math.max(8, Math.round((annotation.duration ?? 0.8) * fps));
        const progress = drawProgress(frame, delayFrames, durationFrames);
        const opacity = fadeIn(frame, fps, delayFrames, 6);
        const asset = getHanddrawnAsset(annotation.asset);
        const color = getAnnotationColor(annotation, scene, video, asset, background);
        const rect = getTargetRect(annotation, textRects);
        const offset = getOffset(annotation);
        const scale = getScale(annotation);
        const jitter = video.style.enableJitter ? getJitter(annotation.id, frame, 1.8) : null;
        const translateX = offset.x + (jitter?.x ?? 0);
        const translateY = offset.y + (jitter?.y ?? 0);
        const rotate = jitter?.rotate ?? 0;

        if (annotation.type === 'note') {
          const noteWidth = 320;
          const noteHeight = 140;
          const pos =
            (annotation.targetId && annotation.attach && rect
              ? getAttachedPlacement(rect, annotation.attach, noteWidth, noteHeight, 28)
              : null) ??
            getSlotPosition(layout, regions, annotation.slot) ??
            (annotation.position ? null : {left: regions.noteBox.x, top: regions.noteBox.y}) ??
            mapPosition(annotation.position);
          return (
            <React.Fragment key={annotation.id}>
              <div
                style={{
                  position: 'absolute',
                  ...pos,
                  color,
                  opacity,
                  transform: `${pos.transform ? `${pos.transform} ` : ''}translate(${translateX}px, ${translateY}px) rotate(${rotate}deg) scale(${scale})`,
                  fontSize: 46,
                  maxWidth: noteWidth,
                  lineHeight: 1.25,
                }}
              >
                {annotation.text}
              </div>
              {debugEnabled ? (
                <DebugAbsoluteBox
                  pos={pos}
                  width={noteWidth}
                  height={noteHeight}
                  label={`annotation:${annotation.id}`}
                  color="#3949ab"
                />
              ) : null}
            </React.Fragment>
          );
        }

        if (
          asset &&
          (annotation.type === 'arrow' ||
            annotation.type === 'burst' ||
            annotation.type === 'bubble' ||
            annotation.type === 'mark' ||
            annotation.type === 'scribble' ||
            annotation.type === 'bracket')
        ) {
          const pos = mapPosition(
            annotation.position ??
              (annotation.type === 'burst'
                ? 'top_right_safe'
                : annotation.type === 'bubble'
                  ? 'right_center_safe'
                  : annotation.type === 'scribble'
                    ? 'bottom_left_safe'
                    : 'top_right'),
          );
          const baseWidth = getAssetBaseWidth(annotation, asset) * scale;
          const aspectRatio = getAssetAspectRatio(asset);
          const geometryDefaultHeight = asset.geometry?.defaultSize?.height
            ? asset.geometry.defaultSize.height * scale
            : null;
          const minHeight =
            annotation.type === 'burst' ? 180 : annotation.type === 'bubble' ? 180 : 110;
          const height = Math.max(
            geometryDefaultHeight ?? minHeight,
            baseWidth / aspectRatio,
          );
          const titleRect = textRects[TITLE_RECT_KEY] ?? regions.titleBox;
          const titleAnchorPoint = {
            x: titleRect.x + titleRect.width * 0.12,
            y: titleRect.y + titleRect.height * 0.18,
          };
          const arrowOrientation = getArrowOrientation(
            annotation.attach,
            annotation.anchor,
          );
          const arrowTip = getAssetHotspot(asset, 'tip');
          const bubbleTail = getAssetHotspot(asset, 'tail');
          const attachedPos =
            isLocked && annotation.type === 'arrow'
              ? null
              : rect &&
                  annotation.targetId &&
                  annotation.attach &&
                  annotation.type === 'arrow' &&
                  arrowTip
                ? resolvePointAlignedPosition(
                    getRectAnchorPoint(rect, annotation.attach, 18),
                    getTransformedPoint(arrowTip, arrowOrientation),
                    baseWidth,
                    height,
                  )
                : rect &&
                    annotation.targetId &&
                    annotation.attach &&
                    annotation.type === 'bubble' &&
                    bubbleTail
                  ? resolvePointAlignedPosition(
                      getRectAnchorPoint(rect, annotation.attach, 20),
                      bubbleTail,
                      baseWidth,
                      height,
                    )
                  : rect &&
                      annotation.targetId &&
                      annotation.attach &&
                      (annotation.type === 'bubble' || annotation.type === 'arrow')
                    ? getAttachedPlacement(
                        rect,
                        annotation.attach,
                        baseWidth,
                        height,
                        annotation.type === 'bubble' ? 30 : 24,
                      )
                    : null;
          const anchoredPos =
            annotation.type === 'arrow' && annotation.anchor === 'title'
              ? arrowTip
                ? resolvePointAlignedPosition(
                    titleAnchorPoint,
                    getTransformedPoint(arrowTip, arrowOrientation),
                    baseWidth,
                    height,
                  )
                : ({
                    left: titleAnchorPoint.x - baseWidth * 0.72,
                    top: titleRect.y - height - 32,
                  } as AbsolutePosition)
              : null;
          const typeDefaultPos: AbsolutePosition | null =
            annotation.type === 'bubble'
              ? getRegionCenterPosition(regions.noteBox, asset, baseWidth, height)
              : annotation.type === 'burst'
                ? getRegionCenterPosition(
                    annotation.slot === 'summary_title_right_burst' ||
                      annotation.slot === 'title_right_burst'
                      ? regions.sideDecorBox
                      : regions.sideDecorBox,
                    asset,
                    baseWidth,
                    height,
                  )
                : annotation.type === 'scribble'
                  ? ({
                      left: regions.bottomDecorBox.x,
                      top: regions.bottomDecorBox.y,
                    } as AbsolutePosition)
                  : annotation.type === 'mark'
                    ? ({
                        left: regions.sideDecorBox.x + regions.sideDecorBox.width - 96,
                        top: regions.sideDecorBox.y,
                      } as AbsolutePosition)
                    : null;
          const resolvedPos: AbsolutePosition =
            attachedPos ??
            anchoredPos ??
            (annotation.type === 'burst' && annotation.slot
              ? getRegionCenterPosition(regions.sideDecorBox, asset, baseWidth, height)
              : null) ??
            getSlotPosition(layout, regions, annotation.slot) ??
            typeDefaultPos ??
            pos;
          const layerOpacity = opacity * getAssetLayerOpacity(annotation, asset, background);
          const extraTransform =
            annotation.type === 'arrow' &&
            (annotation.targetId || annotation.anchor === 'title')
              ? getArrowOrientationTransform(arrowOrientation)
              : undefined;
          const contentFontSize =
            annotation.type === 'bubble'
              ? Math.max(26, Math.min(34, 34 - Math.max(0, (annotation.text?.length ?? 0) - 6) * 0.8))
              : 28;
          const contentBox = getAssetContentBox(asset);

          return (
            <React.Fragment key={annotation.id}>
              <div
                style={{
                  position: 'absolute',
                  ...resolvedPos,
                  width: baseWidth,
                  height,
                  opacity: layerOpacity,
                  color,
                  pointerEvents: 'none',
                  transform: `${resolvedPos.transform ? `${resolvedPos.transform} ` : ''}translate(${translateX}px, ${translateY}px) rotate(${rotate}deg)${extraTransform ? ` ${extraTransform}` : ''}`,
                }}
              >
                {renderSvgAsset(asset, progress)}
                {annotation.text &&
                (annotation.type === 'burst' || annotation.type === 'bubble') ? (
                  <div
                    style={{
                      position: 'absolute',
                      left: contentBox ? `${contentBox.x * 100}%` : undefined,
                      top: contentBox ? `${contentBox.y * 100}%` : undefined,
                      width: contentBox ? `${contentBox.width * 100}%` : undefined,
                      height: contentBox ? `${contentBox.height * 100}%` : undefined,
                      inset: contentBox
                        ? undefined
                        : annotation.type === 'bubble'
                          ? '18% 16%'
                          : '16% 14%',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      textAlign: 'center',
                      color,
                      fontSize: annotation.type === 'bubble' ? contentFontSize : 28,
                      lineHeight: 1.2,
                    }}
                  >
                    {annotation.text}
                  </div>
                ) : null}
              </div>
              {debugEnabled ? (
                <DebugAbsoluteBox
                  pos={resolvedPos}
                  width={baseWidth}
                  height={height}
                  label={`annotation:${annotation.id}`}
                  color="#d81b60"
                />
              ) : null}
            </React.Fragment>
          );
        }

        if (annotation.type === 'burst') {
          const pos = mapPosition(annotation.position ?? 'top_right_safe');
          return (
            <div
              key={annotation.id}
              style={{
                position: 'absolute',
                ...pos,
                width: 240,
                height: 160,
                opacity,
                transform: `${pos.transform ? `${pos.transform} ` : ''}translate(${translateX}px, ${translateY}px) rotate(${rotate}deg) scale(${scale})`,
              }}
            >
              <svg viewBox="0 0 240 160" width="240" height="160">
                <path
                  d="M20 80 L55 62 L44 24 L91 38 L120 10 L148 38 L197 24 L184 64 L220 80 L184 98 L196 138 L148 122 L120 150 L92 122 L42 136 L56 98 Z"
                  fill="none"
                  stroke={color}
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  style={strokeStyle(progress)}
                />
              </svg>
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  textAlign: 'center',
                  color,
                  fontSize: 34,
                  padding: '0 28px',
                }}
              >
                {annotation.text}
              </div>
            </div>
          );
        }

        if (annotation.type === 'arrow') {
          const pos = mapPosition(annotation.position);
          return (
            <svg
              key={annotation.id}
              viewBox="0 0 260 220"
              style={{
                position: 'absolute',
                width: 260,
                height: 220,
                ...pos,
                opacity,
                transform: `${pos.transform ? `${pos.transform} ` : ''}translate(${translateX}px, ${translateY}px) rotate(${rotate}deg) scale(${scale})`,
              }}
            >
              <path
                d="M18 190 C72 130, 132 96, 198 72"
                fill="none"
                stroke={color}
                strokeWidth="7"
                strokeLinecap="round"
                style={strokeStyle(progress)}
              />
              <path
                d="M169 52 L206 70 L180 103"
                fill="none"
                stroke={color}
                strokeWidth="7"
                strokeLinecap="round"
                strokeLinejoin="round"
                style={strokeStyle(progress)}
              />
            </svg>
          );
        }

        if (!rect) {
          return null;
        }

        if (annotation.type === 'underline') {
          const y = rect.y + rect.height + 10 + offset.y;
          const centerX = rect.x + rect.width / 2 + offset.x;
          const width = rect.width * scale;
          const d = `M ${centerX - width / 2 - 4} ${y} C ${centerX - width * 0.2} ${y + 8}, ${centerX + width * 0.2} ${y - 8}, ${centerX + width / 2 + 6} ${y + 4}`;
          return (
            <svg
              key={annotation.id}
              viewBox={`0 0 ${video.video.width} ${video.video.height}`}
              style={{position: 'absolute', inset: 0, opacity}}
            >
              <path
                d={d}
                fill="none"
                stroke={color}
                strokeWidth="8"
                strokeLinecap="round"
                style={strokeStyle(progress)}
              />
            </svg>
          );
        }

        if (annotation.type === 'circle') {
          const cx = rect.x + rect.width / 2 + offset.x;
          const cy = rect.y + rect.height / 2 + offset.y;
          const rx = (rect.width / 2 + 18) * scale;
          const ry = (rect.height / 2 + 18) * scale;
          const circumference = 2 * Math.PI * Math.sqrt((rx * rx + ry * ry) / 2);
          return (
            <svg
              key={annotation.id}
              viewBox={`0 0 ${video.video.width} ${video.video.height}`}
              style={{position: 'absolute', inset: 0, opacity}}
            >
              <ellipse
                cx={cx}
                cy={cy}
                rx={rx}
                ry={ry}
                fill="none"
                stroke={color}
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={circumference - circumference * progress}
              />
            </svg>
          );
        }

        return null;
      })}
    </AbsoluteFill>
  );
};

const DebugRect: React.FC<{
  rect: LayoutRect;
  label: string;
  color: string;
}> = ({rect, label, color}) => {
  return (
    <div
      style={{
        position: 'absolute',
        left: rect.x,
        top: rect.y,
        width: rect.width,
        height: rect.height,
        border: `2px dashed ${color}`,
        backgroundColor: `${color}14`,
        boxSizing: 'border-box',
      }}
    >
      <div
        style={{
          position: 'absolute',
          left: 8,
          top: 8,
          color,
          fontSize: 18,
          fontFamily: 'monospace',
          background: 'rgba(255,255,255,0.75)',
          padding: '2px 6px',
        }}
      >
        {label}
      </div>
    </div>
  );
};

const DebugAbsoluteBox: React.FC<{
  pos: AbsolutePosition;
  width: number;
  height: number;
  label: string;
  color: string;
}> = ({pos, width, height, label, color}) => {
  if (typeof pos.left !== 'number' || typeof pos.top !== 'number') {
    return null;
  }

  return (
    <DebugRect
      rect={{x: pos.left, y: pos.top, width, height}}
      label={label}
      color={color}
    />
  );
};

const DebugOverlay: React.FC<{
  regions: ReturnType<typeof getLayoutRegions>;
  textRects: Record<string, TextRect>;
}> = ({regions, textRects}) => {
  const regionEntries: Array<[string, LayoutRect | undefined, string]> = [
    ['titleBox', regions.titleBox, '#1e88e5'],
    ['quoteBox', regions.quoteBox, '#8e24aa'],
    ['bodyBox', regions.bodyBox, '#43a047'],
    ['noteBox', regions.noteBox, '#fb8c00'],
    ['sideDecorBox', regions.sideDecorBox, '#e53935'],
    ['bottomDecorBox', regions.bottomDecorBox, '#00897b'],
  ];

  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      {regionEntries.map(([label, rect, color]) =>
        rect ? <DebugRect key={label} rect={rect} label={label} color={color} /> : null,
      )}
      {Object.entries(textRects).map(([key, rect]) => (
        <DebugRect key={key} rect={rect} label={`target:${key}`} color="#6d4c41" />
      ))}
    </AbsoluteFill>
  );
};
