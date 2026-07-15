import React from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {AutoFitTextBox, resolveAutoFitText} from './AutoFitTextBox';
import {fadeIn, popIn, sweepProgress} from './animations';
import {BoundAnnotation} from './annotations';
import {getCommentaryLockedMetrics} from './commentaryLockedV2';
import {getEndingLockedMetrics} from './endingLockedV3';
import {getJitter} from './jitter';
import {getLayoutRegions, getQuoteMetrics} from './layoutRegions';
import {getResolvedBackground, getResolvedPalette} from './lockedProduction';
import {estimateTokenWidth as lockedEstimateTokenWidth} from './lockedTextLayout';
import {getQuote01Metrics} from './quote01Layout';
import {getQuote02Metrics} from './quote02Layout';
import {getSummaryLockedMetrics} from './summaryLockedV2';
import {
  Annotation,
  BODY_RECT_KEY,
  PreparedVideo,
  QuoteSegment,
  SceneWithFrames,
  SUBTITLE_RECT_KEY,
  TextRect,
  TITLE_RECT_KEY,
} from './types';

type CommonProps = {
  scene: SceneWithFrames;
  video: PreparedVideo;
  fontFamily: string;
  registerTextRect?: (key: string, rect: TextRect) => void;
};

const titleTokens = (text: string) =>
  Array.from(
    text.matchAll(/[\u4E00-\u9FFF]|[A-Za-z0-9]+(?:['鈥?][A-Za-z0-9]+)*\s*|[^\s]/g),
    (match) => match[0],
  );

const estimateLineWidth = (text: string, fontSize: number) =>
  titleTokens(text).reduce((sum, token) => sum + estimateTokenWidth(token, fontSize), 0);

const wordPopElements = (
  text: string,
  frame: number,
  fps: number,
  color: string,
  fontSize: number,
  letterSpacing: number,
  enableJitter: boolean,
  seed: string,
) => {
  const words = Array.from(
    text.matchAll(/[\u4E00-\u9FFF]|[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*\s*|[^\s]/g),
    (match) => match[0],
  );
  return (
    <div style={{display: 'flex', flexWrap: 'wrap', justifyContent: 'center'}}>
      {words.map((char, index) => {
        const delay = index * 2;
        const progress = popIn(frame, fps, delay);
        const opacity = fadeIn(frame, fps, delay, 4);
        const jitter = enableJitter ? getJitter(`${seed}-${index}`, frame, 0.8) : null;
        return (
          <span
            key={`${seed}-${index}`}
            style={{
              display: 'inline-block',
              opacity,
              transform: `translateY(${(1 - progress) * 30 + (jitter?.y ?? 0)}px) scale(${0.7 + progress * 0.3}) rotate(${jitter?.rotate ?? 0}deg)`,
              color,
              fontSize,
              letterSpacing,
              whiteSpace: 'pre',
              wordBreak: 'keep-all',
            }}
          >
            {char}
          </span>
        );
      })}
    </div>
  );
};

const lineHeightPx = (fontSize: number, ratio = 1.3) => fontSize * ratio;

const estimateTokenWidth = (token: string, fontSize: number) =>
  lockedEstimateTokenWidth(token, fontSize);

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

const weightedLength = (text: string) =>
  Array.from(text).reduce((sum, char) => {
    if (/[\u4E00-\u9FFF]/.test(char)) {
      return sum + 1;
    }

    if (/\s/.test(char)) {
      return sum + 0.28;
    }

    if (/[A-Z]/.test(char)) {
      return sum + 0.72;
    }

    if (/[a-z0-9]/.test(char)) {
      return sum + 0.62;
    }

    return sum + 0.52;
  }, 0);

const resolveHookLockedMetrics = (scene: SceneWithFrames) => {
  const titleLines =
    scene.titleLines?.length
      ? scene.titleLines
      : scene.title
        ? scene.title.includes('\n')
          ? scene.title.split('\n').map((line) => line.trim()).filter(Boolean)
          : (() => {
              const match = scene.title.match(/^(.+[，,])(.+)$/u);
              if (match) {
                return [match[1].trim(), match[2].trim()];
              }

              const midpoint = Math.ceil(scene.title.length / 2);
              return [scene.title.slice(0, midpoint), scene.title.slice(midpoint)];
            })()
        : [];
  const titleLineCount = Math.max(1, titleLines.length);
  const longestTitleLine = Math.max(...titleLines.map((line) => weightedLength(line)), 12);
  const subtitleLength = weightedLength(scene.subtitle ?? '');
  const sourceLabelHeight = scene.sourceLabel ? 36 : 0;
  const sourceGap = scene.sourceLabel ? 130 : 0;
  const titleFontSize =
    longestTitleLine <= 10 ? 82 : longestTitleLine <= 14 ? 78 : longestTitleLine <= 18 ? 76 : 72;
  const titleLineHeight = 1.2;
  const titleHeight = titleLineCount * titleFontSize * titleLineHeight;
  const subtitleFontSize =
    subtitleLength <= 16 ? 44 : subtitleLength <= 24 ? 42 : subtitleLength <= 32 ? 40 : 38;
  const subtitleHeight = scene.subtitle ? subtitleFontSize * 1.45 : 0;
  const subtitleGap = scene.subtitle ? 90 : 0;
  const blockHeight = sourceLabelHeight + sourceGap + titleHeight + subtitleGap + subtitleHeight;
  const safeTop = 260;
  const safeBottom = 1180;
  const startY = clamp(730 - blockHeight / 2, safeTop, safeBottom - blockHeight);
  const titleY = startY + sourceLabelHeight + sourceGap;

  return {
    sourceX: 100,
    sourceY: startY,
    sourceWidth: 880,
    sourceHeight: sourceLabelHeight,
    sourceFontSize: 28,
    panelX: 70,
    panelY: 390,
    panelWidth: 940,
    panelHeight: 720,
    titleX: 125,
    titleY,
    titleWidth: 830,
    titleFontSize,
    titleLineHeight,
    titleLineStep: titleFontSize * titleLineHeight,
    titleHeight,
    subtitleX: 125,
    subtitleY: titleY + titleHeight + subtitleGap,
    subtitleWidth: 830,
    subtitleFontSize,
    subtitleHeight,
  };
};

const splitLineWithHighlights = (line: string, highlights: string[]) => {
  if (!highlights.length) {
    return [{text: line}] satisfies QuoteSegment[];
  }

  const sorted = [...highlights].sort((a, b) => b.length - a.length);
  const segments: QuoteSegment[] = [];
  let cursor = 0;

  while (cursor < line.length) {
    const match = sorted.find((term) => term && line.startsWith(term, cursor));
    if (match) {
      segments.push({text: match, style: 'highlight'});
      cursor += match.length;
      continue;
    }

    let plain = line[cursor];
    cursor += 1;
    while (
      cursor < line.length &&
      !sorted.some((term) => term && line.startsWith(term, cursor))
    ) {
      plain += line[cursor];
      cursor += 1;
    }
    segments.push({text: plain});
  }

  return segments;
};

const cloneSegments = (segments: QuoteSegment[]) => segments.map((segment) => ({...segment}));

const normalizeSegmentLines = (
  lines: Array<string | QuoteSegment[]> | undefined,
  fallbackText: string | undefined,
  highlights: string[],
): QuoteSegment[][] => {
  if (lines?.length) {
    return lines.map((line) => {
      if (typeof line === 'string') {
        return splitLineWithHighlights(line, highlights);
      }

      return cloneSegments(line);
    });
  }

  if (fallbackText) {
    return [splitLineWithHighlights(fallbackText, highlights)];
  }

  return [];
};

const normalizeQuoteLines = (scene: SceneWithFrames): QuoteSegment[][] =>
  normalizeSegmentLines(scene.quoteLines, scene.quote, scene.highlight ?? []);

const flattenSegments = (lines: QuoteSegment[][]) => lines.flat();

const splitPlainQuoteSegment = (text: string): QuoteSegment[] => {
  const matches = text.match(/[^，。！？；：]+[，。！？；：]?/g);
  if (!matches?.length) {
    return text ? [{text}] : [];
  }

  return matches.map((part) => ({text: part}));
};

const normalizeSegmentsForNaturalParagraph = (segments: QuoteSegment[]) =>
  segments.flatMap((segment) =>
    segment.id || segment.style ? [{...segment}] : splitPlainQuoteSegment(segment.text),
  );

const startsWithClosingPunctuation = (text: string) => /^[，。！？；：、,.!?;:]/.test(text);

const splitLeadingPunctuation = (text: string) => {
  const match = text.match(/^([，。！？；：、,.!?;:]+)(.*)$/);
  if (!match) {
    return null;
  }

  return {
    punctuation: match[1],
    rest: match[2],
  };
};

const chunkWeightedLength = (segment: QuoteSegment) => weightedLength(segment.text);

const extractLeadingPunctuation = (text: string) => {
  const match = text.match(/^([，。！？；：、,.!?;:]+)(.*)$/);
  return {
    punctuation: match?.[1] ?? '',
    rest: match?.[2] ?? text,
  };
};

const splitTrailingCommaClause = (text: string) => {
  const match = text.match(/^(.*?[，,])(.*)$/);
  if (!match) {
    return null;
  }

  return {
    before: match[1],
    after: match[2],
  };
};

const buildQuote01ParagraphLines = (scene: SceneWithFrames): QuoteSegment[][] => {
  const flat = flattenSegments(normalizeQuoteLines(scene));
  if (!flat.length) {
    return [];
  }

  if (flat.length >= 8) {
    const line1Punct = extractLeadingPunctuation(flat[2]?.text ?? '');
    const line2Lead = line1Punct.rest;
    const line3Lead = extractLeadingPunctuation(flat[6]?.text ?? '');
    const line3Split = splitTrailingCommaClause(line3Lead.rest);
    const line4Tail = flat[8]?.text ?? '';

    return [
      [
        {...flat[0]},
        {...flat[1]},
        ...(line1Punct.punctuation ? [{text: line1Punct.punctuation}] : []),
      ],
      [
        ...(line2Lead ? [{text: line2Lead}] : []),
        {...flat[3]},
        {...flat[4]},
        {...flat[5]},
        ...(line3Lead.punctuation ? [{text: line3Lead.punctuation}] : []),
      ],
      [
        {
          text: line3Split?.before ?? line3Lead.rest,
        },
      ],
      [
        {
          text: line3Split?.after ?? '',
        },
        {...flat[7]},
        ...(line4Tail ? [{text: line4Tail}] : []),
      ].filter((segment) => segment.text),
    ].filter((line) => line.length > 0);
  }

  const segments = normalizeSegmentsForNaturalParagraph(flat);
  const maxWeights = [13.5, 22, 9.5, 16];
  const lines: QuoteSegment[][] = [];
  let currentLine: QuoteSegment[] = [];
  let currentWeight = 0;
  let lineIndex = 0;

  const pushLine = () => {
    if (currentLine.length > 0) {
      lines.push(currentLine);
      currentLine = [];
      currentWeight = 0;
      lineIndex += 1;
    }
  };

  segments.forEach((segment) => {
    let pending = {...segment};

    while (pending.text) {
      if (currentLine.length === 0 && startsWithClosingPunctuation(pending.text) && lines.length > 0) {
        const split = splitLeadingPunctuation(pending.text);
        if (split) {
          const previousLine = lines[lines.length - 1];
          const previousLast = previousLine[previousLine.length - 1];
          previousLine[previousLine.length - 1] = {
            ...previousLast,
            text: previousLast.text + split.punctuation,
          };
          pending = {
            ...pending,
            text: split.rest,
          };
          if (!pending.text) {
            return;
          }
        }
      }

      const nextWeight = chunkWeightedLength(pending);
      const maxWeight = maxWeights[Math.min(lineIndex, maxWeights.length - 1)];
      const shouldWrap =
        currentLine.length > 0 &&
        lineIndex < maxWeights.length - 1 &&
        currentWeight + nextWeight > maxWeight &&
        !startsWithClosingPunctuation(pending.text);

      if (shouldWrap) {
        pushLine();
        continue;
      }

      currentLine.push(pending);
      currentWeight += nextWeight;
      break;
    }
  });

  pushLine();
  return lines.filter((line) => line.length > 0);
};

const buildQuote01DenseLines = (scene: SceneWithFrames): QuoteSegment[][] => {
  const flat = flattenSegments(normalizeQuoteLines(scene));
  if (flat.length < 8) {
    return buildQuote01ParagraphLines(scene);
  }

  return [
    [
      {...flat[0]},
      {...flat[1]},
      {text: '，'},
    ],
    [
      {text: '但'},
      {...flat[3]},
      {text: '，我们可以看到'},
    ],
    [
      {text: '碗里实有'},
      {...flat[5]},
      {text: '。'},
    ],
    [{text: '碗的存在，'}],
    [
      {text: '是'},
      {...flat[7]},
      ...(flat[8]?.text ? [{text: flat[8].text}] : []),
    ],
  ];
};

const resolveQuote01Metrics = (scene: SceneWithFrames) => {
  const lines = buildQuote01DenseLines(scene);
  const lineCount = Math.max(4, Math.min(5, lines.length || 5));
  const bodyBox = {
    x: 125,
    y: 505,
    width: 830,
    height: 500,
  };

  return {
    sourceLabel: {
      x: 100,
      y: 230,
      width: 880,
      fontSize: 30,
      lineHeight: 38,
    },
    quoteLabel: {
      x: 390,
      y: 310,
      width: 300,
      height: 52,
      fontSize: 30,
      lineHeight: 52,
    },
    panel: {
      x: 70,
      y: 410,
      width: 940,
      height: 720,
    },
    bodyBox,
    paragraphTop: 520,
    fontSize: 60,
    lineHeight: 1.44,
    quoteMark: {
      x: 105,
      y: 405,
      fontSize: 110,
    },
    takeaway: {
      x: 130,
      y: 1085,
      width: 820,
      fontSize: 34,
      lineHeight: 46,
    },
    lineCount,
    lines,
  };
};

const getTargetAnnotations = (annotations: Annotation[] | undefined, segment: QuoteSegment) => {
  if (!annotations?.length) {
    return [];
  }

  return annotations.filter((annotation) => {
    if (annotation.type !== 'underline' && annotation.type !== 'circle') {
      return false;
    }

    if (annotation.targetId && segment.id) {
      return annotation.targetId === segment.id;
    }

    return !annotation.targetId && annotation.targetText === segment.text;
  });
};

export const CenterTitleLayout: React.FC<CommonProps> = ({
  scene,
  video,
  fontFamily,
  registerTextRect,
}) => {
  const frame = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();
  const palette = getResolvedPalette(scene, video);
  const titleWidth = scene.title ? Math.min(820, estimateLineWidth(scene.title, 112)) : 0;
  const subtitleWidth = scene.subtitle
    ? Math.min(820, estimateLineWidth(scene.subtitle, 54))
    : 0;

  if (scene.title && registerTextRect) {
    registerTextRect(TITLE_RECT_KEY, {
      x: (width - titleWidth) / 2,
      y: height / 2 - 170,
      width: titleWidth,
      height: 136,
    });
  }

  if (scene.subtitle && registerTextRect) {
    registerTextRect(SUBTITLE_RECT_KEY, {
      x: (width - subtitleWidth) / 2,
      y: height / 2 + 24,
      width: subtitleWidth,
      height: 70,
    });
  }

  return (
    <AbsoluteFill
      style={{
        justifyContent: 'center',
        alignItems: 'center',
        padding: '0 120px',
        textAlign: 'center',
        fontFamily,
      }}
    >
      <div style={{maxWidth: 820}}>
        {scene.title
          ? wordPopElements(
              scene.title,
              frame,
              fps,
              palette.titleColor,
              112,
              1,
              !!video.style.enableJitter,
              `${scene.id}-title`,
            )
          : null}
        {scene.subtitle ? (
          <div
            style={{
              marginTop: 44,
              color: palette.subtitleColor ?? palette.titleColor,
              fontSize: 54,
              lineHeight: 1.3,
              opacity: fadeIn(frame, fps, 20, 14),
              transform: `translateY(${(1 - fadeIn(frame, fps, 20, 14)) * 24}px)`,
            }}
          >
            {scene.subtitle}
          </div>
        ) : null}
      </div>
    </AbsoluteFill>
  );
};

export const HookLockedLayout: React.FC<CommonProps> = ({
  scene,
  video,
  fontFamily,
  registerTextRect,
}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const palette = getResolvedPalette(scene, video);
  const titleLines =
    scene.titleLines?.length ? scene.titleLines : scene.title ? [scene.title] : [];
  const metrics = resolveHookLockedMetrics(scene);

  if (scene.sourceLabel && registerTextRect) {
    registerTextRect('@hook-source', {
      x: metrics.sourceX,
      y: metrics.sourceY,
      width: metrics.sourceWidth,
      height: metrics.sourceHeight,
    });
  }

  if (scene.title && registerTextRect) {
    registerTextRect(TITLE_RECT_KEY, {
      x: metrics.titleX,
      y: metrics.titleY,
      width: metrics.titleWidth,
      height: metrics.titleHeight,
    });
  }

  if (scene.subtitle && registerTextRect) {
    registerTextRect(SUBTITLE_RECT_KEY, {
      x: metrics.subtitleX,
      y: metrics.subtitleY,
      width: metrics.subtitleWidth,
      height: metrics.subtitleHeight,
    });
  }

  return (
    <AbsoluteFill
      style={{
        fontFamily,
        color: palette.textColor,
      }}
    >
      <div
        style={{
          position: 'absolute',
          left: metrics.panelX,
          top: metrics.panelY,
          width: metrics.panelWidth,
          height: metrics.panelHeight,
          backgroundColor: 'rgba(255,255,255,0.28)',
          border: '2px solid rgba(138,106,79,0.16)',
          borderRadius: 32,
          opacity: fadeIn(frame, fps, 0, 10),
        }}
      />
      {scene.sourceLabel ? (
        <div
          style={{
            position: 'absolute',
            left: metrics.sourceX,
            top: metrics.sourceY,
            width: metrics.sourceWidth,
            fontSize: metrics.sourceFontSize,
            lineHeight: '36px',
            color: '#B54747',
            opacity: fadeIn(frame, fps, 6, 8) * 0.95,
            textAlign: 'center',
          }}
        >
          {scene.sourceLabel}
        </div>
      ) : null}
      {titleLines.map((line, index) => (
        <div
          key={`${scene.id}-hook-title-${index}`}
          style={{
            position: 'absolute',
            left: metrics.titleX,
            top: metrics.titleY + index * metrics.titleLineStep,
            width: metrics.titleWidth,
            fontSize: metrics.titleFontSize,
            lineHeight: metrics.titleLineHeight,
            fontWeight: 700,
            color: palette.titleColor,
            opacity: fadeIn(frame, fps, 12 + index * 12, 10),
            textAlign: 'left',
          }}
        >
          {line}
        </div>
      ))}
      {scene.subtitle ? (
        <div
          style={{
            position: 'absolute',
            left: metrics.subtitleX,
            top: metrics.subtitleY,
            width: metrics.subtitleWidth,
            fontSize: metrics.subtitleFontSize,
            lineHeight: `${Math.round(metrics.subtitleFontSize * 1.45)}px`,
            color: '#5F5145',
            opacity: fadeIn(frame, fps, 39, 10) * 0.95,
            textAlign: 'left',
          }}
        >
          {scene.subtitle}
        </div>
      ) : null}
    </AbsoluteFill>
  );
};

export const QuoteWithSegmentsLayout: React.FC<CommonProps> = ({
  scene,
  video,
  fontFamily,
  registerTextRect,
}) => {
  const frame = useCurrentFrame();
  const {fps, width} = useVideoConfig();
  const palette = getResolvedPalette(scene, video);
  const background = getResolvedBackground(scene, video);
  const isQuote01Locked = video.styleMode === 'locked_production' && scene.id === 'quote_01';
  const isQuote02Locked = video.styleMode === 'locked_production' && scene.id === 'quote_02';
  const quote01 = isQuote01Locked ? getQuote01Metrics(scene) : null;
  const quote02 = isQuote02Locked ? getQuote02Metrics(scene) : null;
  const quoteLockedMetrics = quote01 ?? quote02 ?? undefined;
  const isLockedQuoteCard = Boolean(quoteLockedMetrics);
  const lines = quoteLockedMetrics?.lines.length
    ? quoteLockedMetrics.lines
    : normalizeQuoteLines(scene);
  const metrics = getQuoteMetrics(scene, width);
  const regions = getLayoutRegions(scene.layout, scene, width, video.video.height);
  const isLocked = video.styleMode === 'locked_production';
  const fit = isLocked
    ? resolveAutoFitText({
        segments: flattenSegments(lines),
        box: {
          width: regions.bodyBox.width,
          height: regions.bodyBox.height - (scene.sourceLabel ? 82 : 0),
        },
        maxLines: 6,
        fontSizeRange: {
          max: 82,
          min: 56,
        },
        lineHeightRange: {
          max: 1.3,
          min: 1.18,
        },
      })
    : null;
  const fontSize = quoteLockedMetrics?.fontSize ?? fit?.fontSize ?? metrics.fontSize;
  const sourceBlockHeight = isLockedQuoteCard
    ? 0
    : scene.sourceLabel
      ? isLocked
        ? 82
        : 68
      : 0;
  const startX = quoteLockedMetrics?.bodyBox.x ?? regions.bodyBox.x;
  const startY = quoteLockedMetrics?.paragraphTop ?? regions.bodyBox.y + sourceBlockHeight;
  const lineHeightRatio =
    quoteLockedMetrics?.lineHeight ?? fit?.lineHeight ?? metrics.lineHeight;
  const lh = lineHeightPx(fontSize, lineHeightRatio);
  const contentWidth = quoteLockedMetrics?.bodyBox.width ?? regions.bodyBox.width;
  const containerX = quoteLockedMetrics?.bodyBox.x ?? regions.bodyBox.x;
  const containerY = quoteLockedMetrics ? quoteLockedMetrics.bodyBox.y : regions.bodyBox.y;
  const containerWidth = quoteLockedMetrics?.bodyBox.width ?? regions.bodyBox.width;
  const textAlign = isLockedQuoteCard ? 'left' : metrics.textAlign;
  const lineDelayBase = isLockedQuoteCard ? 15 : 0;
  const sourceDelay = isLockedQuoteCard ? 6 : 0;
  const quoteLabelDelay = isLockedQuoteCard ? 12 : 0;
  const highlightBase = isLockedQuoteCard ? 75 : 22;
  const takeawayDelay = isLockedQuoteCard ? 150 : 0;
  const quoteLabelText = isQuote02Locked
    ? scene.title ?? '第二段摘录'
    : scene.title ?? '第一段摘录';
  const takeawayText = isQuote02Locked
    ? scene.keyPoint ?? '本段重点：没有独立存在的东西。'
    : scene.keyPoint ?? '本段重点：空，不是没有。';

  return (
    <AbsoluteFill style={{fontFamily}}>
      {isLockedQuoteCard ? (
        <>
          {scene.sourceLabel ? (
            <div
              style={{
                position: 'absolute',
                left: quoteLockedMetrics!.sourceLabel.x,
                top: quoteLockedMetrics!.sourceLabel.y,
                width: quoteLockedMetrics!.sourceLabel.width,
                fontSize: quoteLockedMetrics!.sourceLabel.fontSize,
                lineHeight: `${quoteLockedMetrics!.sourceLabel.lineHeight}px`,
                color: '#B54747',
                opacity: fadeIn(frame, fps, sourceDelay, 8) * 0.95,
                textAlign: 'center',
              }}
            >
              {scene.sourceLabel}
            </div>
          ) : null}
          <div
            style={{
              position: 'absolute',
              left: quoteLockedMetrics!.panel.x,
              top: quoteLockedMetrics!.panel.y,
              width: quoteLockedMetrics!.panel.width,
              height: quoteLockedMetrics!.panel.height,
              backgroundColor: 'rgba(255,255,255,0.22)',
              border: '2px solid rgba(138,106,79,0.16)',
              borderRadius: 32,
              opacity: fadeIn(frame, fps, 0, 10),
            }}
          />
          <div
            style={{
              position: 'absolute',
              left: quoteLockedMetrics!.quoteMark.x,
              top: quoteLockedMetrics!.quoteMark.y,
              fontSize: quoteLockedMetrics!.quoteMark.fontSize,
              lineHeight: 1,
              fontWeight: 700,
              color: 'rgba(181,71,71,0.18)',
              opacity: fadeIn(frame, fps, 0, 10),
            }}
          >
            “
          </div>
          <div
            style={{
              position: 'absolute',
              left: quoteLockedMetrics!.quoteLabel.x,
              top: quoteLockedMetrics!.quoteLabel.y,
              width: quoteLockedMetrics!.quoteLabel.width,
              height: quoteLockedMetrics!.quoteLabel.height,
              fontSize: quoteLockedMetrics!.quoteLabel.fontSize,
              lineHeight: `${quoteLockedMetrics!.quoteLabel.lineHeight}px`,
              color: '#8A5A3C',
              backgroundColor: 'rgba(229,57,53,0.08)',
              border: '1px solid rgba(229,57,53,0.22)',
              borderRadius: 26,
              opacity: fadeIn(frame, fps, quoteLabelDelay, 8) * 0.85,
              textAlign: 'center',
              display: 'none',
            }}
          >
            {scene.title ?? '第一段摘录'}
          </div>
          <div
            style={{
              position: 'absolute',
              left: quoteLockedMetrics!.quoteLabel.x,
              top: quoteLockedMetrics!.quoteLabel.y,
              width: quoteLockedMetrics!.quoteLabel.width,
              height: quoteLockedMetrics!.quoteLabel.height,
              fontSize: quoteLockedMetrics!.quoteLabel.fontSize,
              lineHeight: `${quoteLockedMetrics!.quoteLabel.lineHeight}px`,
              color: '#8A5A3C',
              backgroundColor: 'rgba(229,57,53,0.08)',
              border: '1px solid rgba(229,57,53,0.22)',
              borderRadius: 26,
              opacity: fadeIn(frame, fps, quoteLabelDelay, 8) * 0.85,
              textAlign: 'center',
            }}
          >
            {isQuote02Locked ? '第二段摘录' : '第一段摘录'}
          </div>
        </>
      ) : null}
      <div
        style={{
          position: 'absolute',
          left: containerX,
          top: containerY,
          width: containerWidth,
          maxWidth: '100%',
          overflow: 'visible',
          whiteSpace: 'normal',
          overflowWrap: 'normal',
          wordBreak: 'normal',
          color: palette.textColor,
          fontSize,
          lineHeight: lineHeightRatio,
          textAlign,
        }}
      >
        {scene.sourceLabel ? (
          <div
            style={{
              marginBottom: isLocked ? 42 : 36,
              color: background === 'chalkboard' ? palette.textColor : palette.sourceColor,
              fontSize: isLocked ? 30 : 26,
              lineHeight: 1.25,
              opacity: fadeIn(frame, fps, sourceDelay, 8),
              display: isLockedQuoteCard ? 'none' : undefined,
            }}
          >
            {scene.sourceLabel}
          </div>
        ) : null}
        {lines.map((line, lineIndex) => {
          const lineOpacity = fadeIn(frame, fps, lineDelayBase + lineIndex * 6, 10);
          const lineWidth = line.reduce(
            (sum, segment) => sum + estimateTokenWidth(segment.text, fontSize),
            0,
          );
          let cursorX =
            textAlign === 'center'
              ? startX + Math.max(0, (contentWidth - lineWidth) / 2)
              : startX;
          const cursorY = startY + lineIndex * lh;
          return (
            <div
              key={`${scene.id}-line-${lineIndex}`}
              style={{
                position: 'relative',
                display: 'flex',
                flexWrap: 'nowrap',
                width: contentWidth,
                maxWidth: contentWidth,
                overflow: 'visible',
                whiteSpace: 'nowrap',
                opacity: lineOpacity,
                marginBottom: isLockedQuoteCard ? 0 : 18,
              }}
            >
              {line.map((segment, tokenIndex) => {
                const tokenWidth = estimateTokenWidth(segment.text, fontSize);
                const segmentKey = segment.id ?? segment.text;
                if (registerTextRect && segmentKey) {
                  registerTextRect(segmentKey, {
                    x: cursorX,
                    y: cursorY,
                    width: tokenWidth,
                    height: fontSize,
                  });
                }
                if (registerTextRect && segment.id && segment.id !== segment.text) {
                  registerTextRect(segment.text, {
                    x: cursorX,
                    y: cursorY,
                    width: tokenWidth,
                    height: fontSize,
                  });
                }

                const sweep = segment.style === 'highlight'
                  ? sweepProgress(
                      frame,
                      highlightBase + lineIndex * 5 + tokenIndex * 2,
                      14,
                    )
                  : 0;
                const jitter = video.style.enableJitter
                  ? getJitter(`${scene.id}-${lineIndex}-${tokenIndex}`, frame, 0.6)
                  : null;
                const boundAnnotations = getTargetAnnotations(scene.annotations, segment);
                cursorX += tokenWidth;

                return (
                  <span
                    key={`${scene.id}-${lineIndex}-${tokenIndex}-${segment.id ?? segment.text}`}
                    style={{
                      position: 'relative',
                      display: 'inline-block',
                      flex: '0 0 auto',
                      whiteSpace: 'nowrap',
                      overflow: 'visible',
                      transform: jitter
                        ? `translate(${jitter.x}px, ${jitter.y}px) rotate(${jitter.rotate}deg)`
                        : undefined,
                    }}
                  >
                    {segment.style === 'highlight' ? (
                      <span
                        style={{
                          position: 'absolute',
                          left: 0,
                          bottom: 8,
                          height: fontSize * 0.48,
                          width: `${sweep * 100}%`,
                          backgroundColor: palette.highlightColor,
                          opacity: 0.9,
                          borderRadius: 8,
                          zIndex: 0,
                        }}
                      />
                    ) : null}
                    <span style={{position: 'relative', zIndex: 1}}>{segment.text}</span>
                    {boundAnnotations.map((annotation) => (
                    <BoundAnnotation
                      key={annotation.id}
                      annotation={annotation}
                      scene={scene}
                      video={video}
                      background={background}
                    />
                    ))}
                  </span>
                );
              })}
            </div>
          );
        })}
      </div>
      {isLockedQuoteCard ? (
        <div
          style={{
            position: 'absolute',
            left: quoteLockedMetrics!.takeaway.x,
            top: quoteLockedMetrics!.takeaway.y,
            width: quoteLockedMetrics!.takeaway.width,
            fontSize: quoteLockedMetrics!.takeaway.fontSize,
            lineHeight: `${quoteLockedMetrics!.takeaway.lineHeight}px`,
            color: '#B54747',
            opacity: fadeIn(frame, fps, takeawayDelay, 12) * 0.95,
            textAlign: 'left',
            display: 'none',
          }}
        >
          {scene.keyPoint ?? '本段重点：空，不是没有。'}
        </div>
      ) : null}
      {isLockedQuoteCard ? (
        <div
          style={{
            position: 'absolute',
            left: quoteLockedMetrics!.takeaway.x,
            top: quoteLockedMetrics!.takeaway.y,
            width: quoteLockedMetrics!.takeaway.width,
            fontSize: quoteLockedMetrics!.takeaway.fontSize,
            lineHeight: `${quoteLockedMetrics!.takeaway.lineHeight}px`,
            color: '#B54747',
            opacity: fadeIn(frame, fps, takeawayDelay, 12) * 0.95,
            textAlign: 'left',
            whiteSpace: 'normal',
            overflow: 'visible',
            overflowWrap: 'normal',
            wordBreak: 'normal',
          }}
        >
          {(quoteLockedMetrics!.takeaway.lines.length
            ? quoteLockedMetrics!.takeaway.lines
            : [scene.keyPoint ?? '本段重点']).map((line, index) => (
            <div key={`${scene.id}-takeaway-fallback-${index}`}>{line}</div>
          ))}
        </div>
      ) : null}
    </AbsoluteFill>
  );
};

export const HandwrittenSummaryLayout: React.FC<CommonProps> = ({
  scene,
  video,
  fontFamily,
  registerTextRect,
}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const palette = getResolvedPalette(scene, video);
  const noteLines = scene.note ? scene.note.split('\n') : [];
  const titleWidth = scene.title ? Math.min(860, estimateLineWidth(scene.title, 92)) : 0;

  if (scene.title && registerTextRect) {
    registerTextRect(TITLE_RECT_KEY, {
      x: 110,
      y: 180,
      width: titleWidth,
      height: 112,
    });
  }

  if (noteLines.length && registerTextRect) {
    const longestNoteLine = Math.max(
      ...noteLines.map((line) => estimateLineWidth(line, 58)),
      0,
    );
    registerTextRect(BODY_RECT_KEY, {
      x: 110,
      y: 430,
      width: Math.min(720, longestNoteLine),
      height: noteLines.length * lineHeightPx(58, 1.4),
    });
  }

  return (
    <AbsoluteFill
      style={{
        padding: '180px 110px',
        fontFamily,
        color: palette.noteColor ?? palette.textColor,
      }}
    >
      {scene.title ? (
        <div style={{fontSize: 92, lineHeight: 1.2, maxWidth: 860}}>
          {wordPopElements(
            scene.title,
            frame,
            fps,
              palette.titleColor,
            92,
            1,
            !!video.style.enableJitter,
            `${scene.id}-summary-title`,
          )}
        </div>
      ) : null}
      <div style={{marginTop: 80, display: 'grid', gap: 22}}>
        {noteLines.map((line, index) => (
          <div
            key={`${scene.id}-note-${index}`}
            style={{
              fontSize: 58,
              lineHeight: 1.4,
              opacity: fadeIn(frame, fps, 18 + index * 8, 10),
              transform: `translateX(${(1 - fadeIn(frame, fps, 18 + index * 8, 10)) * -18}px)`,
            }}
          >
            {line}
          </div>
        ))}
      </div>
    </AbsoluteFill>
  );
};

export const CommentaryLayout: React.FC<CommonProps> = ({
  scene,
  video,
  fontFamily,
  registerTextRect,
}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const palette = getResolvedPalette(scene, video);
  const isCommentary01Locked =
    video.styleMode === 'locked_production' && scene.id === 'commentary_01';
  const isCommentary02Locked =
    video.styleMode === 'locked_production' && scene.id === 'commentary_02';
  const commentary01 = isCommentary01Locked
    ? getCommentaryLockedMetrics(scene, {
        labelText: '\u7b2c\u4e00\u6bb5\u89e3\u8bfb',
        fallbackBottomNote: '\u7a7a \u2260 \u6ca1\u6709',
      })
    : null;
  const commentary02 = isCommentary02Locked
    ? getCommentaryLockedMetrics(scene, {
        labelText: '\u7b2c\u4e8c\u6bb5\u89e3\u8bfb',
        fallbackBottomNote: '\u4e07\u7269\u4e0d\u662f\u5b64\u7acb\u7684\u3002',
      })
    : null;
  const commentaryLocked = commentary01 ?? commentary02;
  const regions = getLayoutRegions(scene.layout, scene, video.video.width, video.video.height);
  const fit = resolveAutoFitText({
    text: scene.note,
    box: {
      width: regions.bodyBox.width,
      height: regions.bodyBox.height,
    },
    maxLines: 7,
    fontSizeRange: {
      max: 68,
      min: 46,
    },
    lineHeightRange: {
      max: 1.34,
      min: 1.18,
    },
  });
  const titleFontSize = fit.lineCount <= 3 ? 82 : 74;

  if (scene.title && registerTextRect) {
    registerTextRect(TITLE_RECT_KEY, {
      x: commentaryLocked?.title.x ?? regions.titleBox.x,
      y: commentaryLocked?.title.y ?? regions.titleBox.y,
      width: commentaryLocked?.title.width ?? regions.titleBox.width,
      height: commentaryLocked?.title.height ?? regions.titleBox.height,
    });
  }

  if (scene.note && registerTextRect) {
    registerTextRect(BODY_RECT_KEY, {
      x: commentaryLocked?.body.x ?? regions.bodyBox.x,
      y: commentaryLocked?.body.y ?? regions.bodyBox.y,
      width: commentaryLocked?.body.width ?? regions.bodyBox.width,
      height:
        commentaryLocked?.body.height ??
        Math.min(regions.bodyBox.height, fit.lineCount * fit.fontSize * fit.lineHeight),
    });
  }

  if (commentaryLocked) {
    return (
      <AbsoluteFill style={{fontFamily, color: palette.noteColor ?? palette.textColor}}>
        <div
          style={{
            position: 'absolute',
            left: commentaryLocked.panel.x,
            top: commentaryLocked.panel.y,
            width: commentaryLocked.panel.width,
            height: commentaryLocked.panel.height,
            backgroundColor: 'rgba(255,255,255,0.28)',
            border: '2px solid rgba(138,106,79,0.16)',
            borderRadius: 32,
            opacity: fadeIn(frame, fps, 0, 10),
          }}
        />
        <div
          style={{
            position: 'absolute',
            left: commentaryLocked.label.x,
            top: commentaryLocked.label.y,
            width: commentaryLocked.label.width,
            height: commentaryLocked.label.height,
            fontSize: commentaryLocked.label.fontSize,
            lineHeight: `${commentaryLocked.label.lineHeight}px`,
            color: 'transparent',
            background: 'transparent',
            border: 'none',
            borderRadius: 26,
            opacity: 0,
            textAlign: 'center',
          }}
        >
          第一段解读
        </div>
        <div
          style={{
            position: 'absolute',
            left: commentaryLocked.label.x,
            top: commentaryLocked.label.y,
            width: commentaryLocked.label.width,
            height: commentaryLocked.label.height,
            fontSize: commentaryLocked.label.fontSize,
            lineHeight: `${commentaryLocked.label.lineHeight}px`,
            color: '#8A5A3C',
            background: 'rgba(229,57,53,0.08)',
            border: '1px solid rgba(229,57,53,0.22)',
            borderRadius: 26,
            opacity: 0,
            textAlign: 'center',
          }}
        >
          第一段解读
        </div>
        <div
          style={{
            position: 'absolute',
            left: commentaryLocked.label.x,
            top: commentaryLocked.label.y,
            width: commentaryLocked.label.width,
            height: commentaryLocked.label.height,
            fontSize: commentaryLocked.label.fontSize,
            lineHeight: `${commentaryLocked.label.lineHeight}px`,
            color: '#8A5A3C',
            background: 'rgba(229,57,53,0.08)',
            border: '1px solid rgba(229,57,53,0.22)',
            borderRadius: 26,
            opacity: fadeIn(frame, fps, 6, 8),
            textAlign: 'center',
          }}
        >
          {commentaryLocked.label.text}
        </div>
        {commentaryLocked.title.lines.map((line, index) => (
          <div
            key={`${scene.id}-commentary-title-${index}`}
            style={{
              position: 'absolute',
              left: commentaryLocked.title.x,
              top:
                commentaryLocked.title.y +
                index * commentaryLocked.title.fontSize * commentaryLocked.title.lineHeight,
              width: commentaryLocked.title.width,
              fontSize: commentaryLocked.title.fontSize,
              lineHeight: commentaryLocked.title.lineHeight,
              fontWeight: 700,
              color: '#2B2925',
              opacity: fadeIn(frame, fps, 15 + index * 12, 10),
              textAlign: 'left',
            }}
          >
            {line}
          </div>
        ))}
        <div
          style={{
            position: 'absolute',
            left: commentaryLocked.body.x,
            top: commentaryLocked.body.y,
            width: commentaryLocked.body.width,
            height: commentaryLocked.body.height,
            color: '#2F2D29',
            textAlign: 'left',
            whiteSpace: 'normal',
            overflow: 'visible',
            overflowWrap: 'normal',
            wordBreak: 'normal',
          }}
        >
          {commentaryLocked.body.lines.map((line, index) => (
            <div
              key={`${scene.id}-commentary-body-${index}`}
              style={{
                fontSize: commentaryLocked.body.fontSize,
                lineHeight: commentaryLocked.body.lineHeight,
                opacity: fadeIn(frame, fps, 39 + index * 5, 10),
                marginBottom: 0,
                whiteSpace: 'nowrap',
              }}
            >
              {line}
            </div>
          ))}
        </div>
        <div
          style={{
            position: 'absolute',
            left: commentaryLocked.bottomNote.x,
            top: commentaryLocked.bottomNote.y,
            width: commentaryLocked.bottomNote.width,
            fontSize: commentaryLocked.bottomNote.fontSize,
            lineHeight: `${commentaryLocked.bottomNote.lineHeight}px`,
            color: '#B54747',
            fontWeight: 700,
            opacity: fadeIn(frame, fps, 120, 12) * 0.98,
            textAlign: 'left',
            whiteSpace: 'pre-wrap',
            overflow: 'visible',
            overflowWrap: 'normal',
            wordBreak: 'normal',
          }}
        >
          {commentaryLocked.bottomNote.text}
        </div>
      </AbsoluteFill>
    );
  }

  return (
    <AbsoluteFill style={{fontFamily, color: palette.noteColor ?? palette.textColor}}>
      <div
        style={{
          position: 'absolute',
          left: regions.titleBox.x,
          top: regions.titleBox.y,
          width: regions.titleBox.width,
          textAlign: 'left',
        }}
      >
        {scene.title ? (
          <div
            style={{
              fontSize: titleFontSize,
              lineHeight: 1.18,
              opacity: fadeIn(frame, fps, 0, 10),
              transform: `translateY(${(1 - fadeIn(frame, fps, 0, 10)) * 18}px)`,
              color: palette.titleColor,
            }}
          >
            {scene.title}
          </div>
        ) : null}
      </div>
      <AutoFitTextBox
        text={scene.note}
        box={{width: regions.bodyBox.width, height: regions.bodyBox.height}}
        maxLines={7}
        fontSizeRange={{max: 68, min: 46}}
        lineHeightRange={{max: 1.34, min: 1.18}}
        style={{
          position: 'absolute',
          left: regions.bodyBox.x,
          top: regions.bodyBox.y,
          width: regions.bodyBox.width,
        }}
      >
        {(resolved) => (
          <div
            style={{
              fontSize: resolved.fontSize,
              lineHeight: resolved.lineHeight,
              whiteSpace: 'pre-wrap',
              opacity: fadeIn(frame, fps, 12, 10),
              color: palette.noteColor ?? palette.textColor,
            }}
          >
            {scene.note}
          </div>
        )}
      </AutoFitTextBox>
    </AbsoluteFill>
  );
};

export const LockedSummaryLayout: React.FC<CommonProps> = ({
  scene,
  video,
  fontFamily,
  registerTextRect,
}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const palette = getResolvedPalette(scene, video);
  const isSummaryLocked = video.styleMode === 'locked_production' && scene.id === 'summary';
  const summaryLocked = isSummaryLocked ? getSummaryLockedMetrics(scene) : null;
  const regions = getLayoutRegions(scene.layout, scene, video.video.width, video.video.height);
  const fit = resolveAutoFitText({
    text: scene.note,
    box: {
      width: regions.noteBox.width,
      height: regions.noteBox.height,
    },
    maxLines: 4,
    fontSizeRange: {
      max: 56,
      min: 40,
    },
  });

  if (scene.title && registerTextRect) {
    registerTextRect(TITLE_RECT_KEY, {
      x: summaryLocked?.title.x ?? regions.titleBox.x,
      y: summaryLocked?.title.y ?? regions.titleBox.y,
      width: summaryLocked?.title.width ?? regions.titleBox.width,
      height: summaryLocked ? 180 : regions.titleBox.height,
    });
  }

  if (summaryLocked && registerTextRect) {
    registerTextRect(BODY_RECT_KEY, {
      x: summaryLocked.points.x,
      y: summaryLocked.points.y,
      width: summaryLocked.points.width,
      height: 360,
    });
  }

  if (summaryLocked) {
    return (
      <AbsoluteFill
        style={{
          fontFamily,
          color: palette.noteColor ?? palette.textColor,
        }}
      >
        <div
          style={{
            position: 'absolute',
            left: summaryLocked.panel.x,
            top: summaryLocked.panel.y,
            width: summaryLocked.panel.width,
            height: summaryLocked.panel.height,
            backgroundColor: 'rgba(255,255,255,0.28)',
            border: '2px solid rgba(138,106,79,0.16)',
            borderRadius: 32,
            opacity: fadeIn(frame, fps, 0, 10),
          }}
        />
        <div
          style={{
            position: 'absolute',
            left: summaryLocked.label.x,
            top: summaryLocked.label.y,
            width: summaryLocked.label.width,
            height: summaryLocked.label.height,
            fontSize: summaryLocked.label.fontSize,
            lineHeight: `${summaryLocked.label.lineHeight}px`,
            color: '#8A5A3C',
            background: 'rgba(229,57,53,0.08)',
            border: '1px solid rgba(229,57,53,0.22)',
            borderRadius: 26,
            opacity: fadeIn(frame, fps, 6, 8),
            textAlign: 'center',
          }}
        >
          {summaryLocked.label.text}
        </div>
        {summaryLocked.title.lines.map((line, index) => (
          <div
            key={`${scene.id}-summary-title-${index}`}
            style={{
              position: 'absolute',
              left: summaryLocked.title.x,
              top:
                summaryLocked.title.y +
                index * summaryLocked.title.fontSize * summaryLocked.title.lineHeight,
              width: summaryLocked.title.width,
              fontSize: summaryLocked.title.fontSize,
              lineHeight: summaryLocked.title.lineHeight,
              fontWeight: 700,
              color: '#2B2925',
              opacity: fadeIn(frame, fps, 15 + index * 12, 10),
              textAlign: 'left',
            }}
          >
            {line}
          </div>
        ))}
        <div
          style={{
            position: 'absolute',
            left: summaryLocked.points.x,
            top: summaryLocked.points.y,
            width: summaryLocked.points.width,
          }}
        >
          {summaryLocked.points.items.map((item, index) => (
            <div
              key={`${scene.id}-summary-point-${item.number}`}
              style={{
                position: 'absolute',
                left: 0,
                top: item.y - summaryLocked.points.y,
                width: summaryLocked.points.width,
                minHeight: item.height,
                opacity: fadeIn(frame, fps, 42 + index * 18, 10),
              }}
            >
              <div
                style={{
                  position: 'absolute',
                  left: 0,
                  top: 0,
                  width: summaryLocked.points.numberWidth,
                  fontSize: 34,
                  lineHeight: '42px',
                  color: '#B54747',
                  fontWeight: 700,
                  textAlign: 'left',
                }}
              >
                {item.number}
              </div>
              <div
                style={{
                  marginLeft: summaryLocked.points.numberWidth,
                  width: summaryLocked.points.width - summaryLocked.points.numberWidth,
                  color: '#2F2D29',
                  fontSize: summaryLocked.points.fontSize,
                  lineHeight: summaryLocked.points.lineHeight,
                  textAlign: 'left',
                }}
              >
                {item.lines.map((line, lineIndex) => (
                  <div key={`${item.number}-${lineIndex}`}>{line}</div>
                ))}
              </div>
            </div>
          ))}
        </div>
        <div
          style={{
            position: 'absolute',
            left: summaryLocked.bottomNote.x,
            top: summaryLocked.bottomNote.y,
            width: summaryLocked.bottomNote.width,
            fontSize: summaryLocked.bottomNote.fontSize,
            lineHeight: `${summaryLocked.bottomNote.lineHeight}px`,
            color: '#B54747',
            fontWeight: 700,
            opacity: fadeIn(frame, fps, 120, 12) * 0.98,
            textAlign: 'left',
          }}
        >
          {summaryLocked.bottomNote.text}
        </div>
      </AbsoluteFill>
    );
  }

  return (
    <AbsoluteFill
      style={{
        fontFamily,
        color: palette.noteColor ?? palette.textColor,
        textAlign: 'center',
      }}
    >
      <div
        style={{
          position: 'absolute',
          left: regions.titleBox.x,
          top: regions.titleBox.y,
          width: regions.titleBox.width,
        }}
      >
        {scene.title ? (
          <div
            style={{
              fontSize: 92,
              lineHeight: 1.16,
              opacity: fadeIn(frame, fps, 0, 12),
              color: palette.titleColor,
            }}
          >
            {scene.title}
          </div>
        ) : null}
      </div>
      <AutoFitTextBox
        text={scene.note}
        box={{width: regions.noteBox.width, height: regions.noteBox.height}}
        maxLines={4}
        fontSizeRange={{max: 56, min: 40}}
        style={{
          position: 'absolute',
          left: regions.noteBox.x,
          top: regions.noteBox.y,
          width: regions.noteBox.width,
        }}
      >
        {(resolved) => (
          <div
            style={{
              fontSize: resolved.fontSize,
              lineHeight: resolved.lineHeight,
              whiteSpace: 'pre-wrap',
              opacity: fadeIn(frame, fps, 14, 10),
              color: palette.noteColor ?? palette.textColor,
            }}
          >
            {scene.note}
          </div>
        )}
      </AutoFitTextBox>
    </AbsoluteFill>
  );
};

export const EndingLayout: React.FC<CommonProps> = ({
  scene,
  video,
  fontFamily,
  registerTextRect,
}) => {
  const frame = useCurrentFrame();
  const {fps, width} = useVideoConfig();
  const palette = getResolvedPalette(scene, video);
  const background = getResolvedBackground(scene, video);
  const isEndingLocked = video.styleMode === 'locked_production' && scene.id === 'ending';
  const endingLocked = isEndingLocked ? getEndingLockedMetrics(scene) : null;
  const contentWidth = 860;
  const contentLeft = (width - contentWidth) / 2;
  const ctaSegments = scene.ctaSegments?.length
    ? cloneSegments(scene.ctaSegments)
    : scene.cta
      ? [{text: scene.cta}]
      : [];
  const ctaY = 220 + 100 + 56 + 52 * 1.35 + 84;
  const ctaTotalWidth = ctaSegments.reduce(
    (sum, item) => sum + estimateTokenWidth(item.text, 64),
    0,
  );
  const ctaStartX = contentLeft + Math.max(0, (contentWidth - ctaTotalWidth) / 2);

  if (scene.title && registerTextRect) {
    registerTextRect(TITLE_RECT_KEY, {
      x: endingLocked?.title.x ?? (width - Math.min(contentWidth, estimateLineWidth(scene.title, 100))) / 2,
      y: endingLocked?.title.y ?? 220,
      width: endingLocked?.title.width ?? Math.min(contentWidth, estimateLineWidth(scene.title, 100)),
      height: endingLocked
        ? endingLocked.title.lines.length * endingLocked.title.fontSize * endingLocked.title.lineHeight
        : 118,
    });
  }

  if (scene.subtitle && registerTextRect) {
    const subtitleWidth = Math.min(contentWidth, estimateLineWidth(scene.subtitle, 52));
    registerTextRect(SUBTITLE_RECT_KEY, {
      x: (width - subtitleWidth) / 2,
      y: 376,
      width: subtitleWidth,
      height: 68,
    });
  }

  if (endingLocked && registerTextRect) {
    registerTextRect(BODY_RECT_KEY, {
      x: endingLocked.body.x,
      y: endingLocked.body.y,
      width: endingLocked.body.width,
      height: endingLocked.body.height,
    });
  }

  if (endingLocked) {
    return (
      <AbsoluteFill
        style={{
          fontFamily,
          color: palette.textColor,
        }}
      >
        <div
          style={{
            position: 'absolute',
            left: endingLocked.panel.x,
            top: endingLocked.panel.y,
            width: endingLocked.panel.width,
            height: endingLocked.panel.height,
            backgroundColor: 'rgba(255,255,255,0.24)',
            border: '2px solid rgba(138,106,79,0.14)',
            borderRadius: 32,
            opacity: fadeIn(frame, fps, 0, 10),
          }}
        />
        <div
          style={{
            position: 'absolute',
            left: endingLocked.label.x,
            top: endingLocked.label.y,
            width: endingLocked.label.width,
            height: endingLocked.label.height,
            fontSize: endingLocked.label.fontSize,
            lineHeight: `${endingLocked.label.lineHeight}px`,
            color: '#8A5A3C',
            background: 'rgba(229,57,53,0.08)',
            border: '1px solid rgba(229,57,53,0.22)',
            borderRadius: 26,
            opacity: fadeIn(frame, fps, 6, 8),
            textAlign: 'center',
          }}
        >
          {endingLocked.label.text}
        </div>
        {endingLocked.title.lines.map((line, index) => (
          <div
            key={`${scene.id}-ending-title-${index}`}
            style={{
              position: 'absolute',
              left: endingLocked.title.x,
              top:
                endingLocked.title.y +
                index * endingLocked.title.fontSize * endingLocked.title.lineHeight,
              width: endingLocked.title.width,
              fontSize: endingLocked.title.fontSize,
              lineHeight: endingLocked.title.lineHeight,
              fontWeight: 700,
              color: '#2B2925',
              opacity: fadeIn(frame, fps, 15 + index * 12, 10),
              textAlign: 'left',
            }}
          >
            {line}
          </div>
        ))}
        <div
          style={{
            position: 'absolute',
            left: endingLocked.body.x,
            top: endingLocked.body.y,
            width: endingLocked.body.width,
            height: endingLocked.body.height,
            color: '#2F2D29',
            textAlign: 'left',
          }}
        >
          {endingLocked.body.lines.map((line, index) => (
            <div
              key={`${scene.id}-ending-body-${index}`}
              style={{
                fontSize: endingLocked.body.fontSize,
                lineHeight: endingLocked.body.lineHeight,
                opacity: line
                  ? fadeIn(frame, fps, index <= 1 ? 45 : 72, 12)
                  : fadeIn(frame, fps, 45, 12),
                marginBottom: 0,
                minHeight: line ? undefined : endingLocked.body.fontSize * 0.68,
              }}
            >
              {line || '\u00A0'}
            </div>
          ))}
        </div>
        <div
          style={{
            position: 'absolute',
            left: endingLocked.cta.x,
            top: endingLocked.cta.y,
            width: endingLocked.cta.width,
            color: '#B54747',
            fontWeight: 700,
            opacity: fadeIn(frame, fps, 120, 12),
            textAlign: 'left',
          }}
        >
          {endingLocked.cta.lines.map((line, index) => (
            <div
              key={`${scene.id}-ending-cta-${index}`}
              style={{
                fontSize: endingLocked.cta.fontSize,
                lineHeight: `${endingLocked.cta.lineHeight}px`,
              }}
            >
              {line}
            </div>
          ))}
        </div>
      </AbsoluteFill>
    );
  }

  return (
    <AbsoluteFill
      style={{
        padding: '220px 110px 180px',
        fontFamily,
        color: palette.textColor,
        alignItems: 'center',
        textAlign: 'center',
      }}
    >
      <div style={{maxWidth: 860}}>
        {scene.title ? (
          <div
            style={{
              fontSize: 100,
              lineHeight: 1.18,
              opacity: fadeIn(frame, fps, 0, 12),
              transform: `translateY(${(1 - fadeIn(frame, fps, 0, 12)) * 24}px)`,
              color: palette.titleColor,
            }}
          >
            {scene.title}
          </div>
        ) : null}
        {scene.subtitle ? (
          <div
            style={{
              marginTop: 56,
              fontSize: 52,
              lineHeight: 1.35,
              opacity: fadeIn(frame, fps, 10, 12),
              transform: `translateY(${(1 - fadeIn(frame, fps, 10, 12)) * 24}px)`,
              color: palette.subtitleColor ?? palette.textColor,
            }}
          >
            {scene.subtitle}
          </div>
        ) : null}
        {ctaSegments.length > 0 ? (
          <div
            style={{
              marginTop: 84,
              fontSize: 64,
              lineHeight: 1.25,
              color: palette.ctaColor ?? palette.redPenColor,
              opacity: fadeIn(frame, fps, 22, 12),
              transform: `translateY(${(1 - fadeIn(frame, fps, 22, 12)) * 20}px)`,
              display: 'flex',
              justifyContent: 'center',
              flexWrap: 'wrap',
            }}
          >
            {ctaSegments.map((segment, index) => {
              const tokenWidth = estimateTokenWidth(segment.text, 64);
              const tokenOffset = ctaSegments
                .slice(0, index)
                .reduce((sum, item) => sum + estimateTokenWidth(item.text, 64), 0);
              const segmentKey = segment.id ?? segment.text;
              if (registerTextRect && segmentKey) {
                registerTextRect(segmentKey, {
                  x: ctaStartX + tokenOffset,
                  y: ctaY,
                  width: tokenWidth,
                  height: 80,
                });
              }
              if (registerTextRect && segment.id && segment.id !== segment.text) {
                registerTextRect(segment.text, {
                  x: ctaStartX + tokenOffset,
                  y: ctaY,
                  width: tokenWidth,
                  height: 80,
                });
              }

              const sweep = segment.style === 'highlight'
                ? sweepProgress(frame, 26 + index * 2, 14)
                : 0;
              const jitter = video.style.enableJitter
                ? getJitter(`${scene.id}-cta-${index}`, frame, 0.6)
                : null;
              const boundAnnotations = getTargetAnnotations(scene.annotations, segment);

              return (
                <span
                  key={`${scene.id}-cta-${index}-${segment.id ?? segment.text}`}
                  style={{
                    position: 'relative',
                    display: 'inline-block',
                    whiteSpace: 'pre',
                    overflow: 'visible',
                    transform: jitter
                      ? `translate(${jitter.x}px, ${jitter.y}px) rotate(${jitter.rotate}deg)`
                      : undefined,
                  }}
                >
                  {segment.style === 'highlight' ? (
                    <span
                      style={{
                        position: 'absolute',
                        left: 0,
                        bottom: 8,
                        height: 64 * 0.48,
                        width: `${sweep * 100}%`,
                        backgroundColor: palette.highlightColor,
                        opacity: 0.9,
                        borderRadius: 8,
                        zIndex: 0,
                      }}
                    />
                  ) : null}
                  <span style={{position: 'relative', zIndex: 1}}>{segment.text}</span>
                  {boundAnnotations.map((annotation) => (
                    <BoundAnnotation
                      key={annotation.id}
                      annotation={annotation}
                      scene={scene}
                      video={video}
                      background={background}
                    />
                  ))}
                </span>
              );
            })}
          </div>
        ) : null}
      </div>
    </AbsoluteFill>
  );
};
