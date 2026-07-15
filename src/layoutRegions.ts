import {LayoutKind, LayoutRect, LayoutRegions, SceneWithFrames} from './types';

export type QuoteMetrics = {
  fontSize: number;
  lineHeight: number;
  startY: number;
  textAlign: 'left' | 'center';
  contentWidth: number;
};

const charWeight = (char: string) => {
  if (/[\u4E00-\u9FFF]/.test(char)) {
    return 1;
  }

  if (/\s/.test(char)) {
    return 0.28;
  }

  if (/[A-Z]/.test(char)) {
    return 0.72;
  }

  if (/[a-z0-9]/.test(char)) {
    return 0.62;
  }

  return 0.52;
};

const weightedLength = (text: string) =>
  Array.from(text).reduce((sum, char) => sum + charWeight(char), 0);

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

const countQuoteLines = (scene: SceneWithFrames) => {
  if (scene.quoteLines?.length) {
    return scene.quoteLines.length;
  }

  return scene.quote ? 1 : 0;
};

export const getQuoteMetrics = (
  scene: SceneWithFrames,
  width: number,
): QuoteMetrics => {
  const lineCount = Math.max(1, countQuoteLines(scene));
  const longestLineWeight = Math.max(
    ...((scene.quoteLines ?? []).map((line) =>
      weightedLength(
        typeof line === 'string'
          ? line
          : line.map((segment) => segment.text).join(''),
      ),
    )),
    weightedLength(scene.quote ?? ''),
    12,
  );

  const shortCase = lineCount <= 2 && longestLineWeight <= 15;
  if (shortCase) {
    const fontSize = 84;
    const lineHeight = 1.24;
    const quoteHeight = lineCount * fontSize * lineHeight;
    return {
      fontSize,
      lineHeight,
      startY: clamp(720 - quoteHeight / 2, 520, 700),
      textAlign: 'center',
      contentWidth: width - 220,
    };
  }

  if (lineCount >= 4 || longestLineWeight >= 26) {
    const fontSize = 66;
    const lineHeight = 1.28;
    const quoteHeight = lineCount * fontSize * lineHeight;
    return {
      fontSize,
      lineHeight,
      startY: clamp(670 - quoteHeight / 2, 420, 600),
      textAlign: 'left',
      contentWidth: width - 180,
    };
  }

  const fontSize = 74;
  const lineHeight = 1.26;
  const quoteHeight = lineCount * fontSize * lineHeight;
  return {
    fontSize,
    lineHeight,
    startY: clamp(700 - quoteHeight / 2, 470, 650),
    textAlign: lineCount <= 2 ? 'center' : 'left',
    contentWidth: width - 200,
  };
};

const rect = (x: number, y: number, width: number, height: number): LayoutRect => ({
  x,
  y,
  width,
  height,
});

export const getLayoutRegions = (
  layout: LayoutKind,
  scene: SceneWithFrames,
  width: number,
  height: number,
): LayoutRegions => {
  switch (layout) {
    case 'center_title': {
      return {
        titleBox: rect(140, 420, width - 280, 420),
        bodyBox: rect(180, 420, width - 360, 480),
        noteBox: rect(width - 360, 860, 260, 260),
        sideDecorBox: rect(width - 360, 300, 280, 560),
        bottomDecorBox: rect(100, height - 340, width - 200, 180),
      };
    }
    case 'quote_with_highlight':
    case 'quote_with_segments': {
      const metrics = getQuoteMetrics(scene, width);
      const sourceHeight = scene.sourceLabel ? 82 : 0;
      const quoteHeight =
        countQuoteLines(scene) * metrics.fontSize * metrics.lineHeight + sourceHeight + 40;
      const quoteX =
        metrics.textAlign === 'center' ? (width - metrics.contentWidth) / 2 : 120;
      const quoteY = Math.max(320, metrics.startY - sourceHeight);
      return {
        titleBox: rect(120, 180, width - 240, 140),
        quoteBox: rect(quoteX, quoteY, metrics.contentWidth, quoteHeight),
        bodyBox: rect(quoteX, quoteY, metrics.contentWidth, quoteHeight),
        noteBox: rect(width - 320, 660, 230, 320),
        sideDecorBox: rect(width - 340, 520, 260, 540),
        bottomDecorBox: rect(90, height - 330, width - 180, 170),
      };
    }
    case 'commentary': {
      const noteWeight = weightedLength(scene.note ?? '');
      const shortCase = noteWeight <= 24;
      const longCase = noteWeight >= 42;
      const titleY = shortCase ? 280 : longCase ? 220 : 250;
      const bodyY = shortCase ? 560 : longCase ? 460 : 510;
      const bodyHeight = shortCase ? 760 : longCase ? 860 : 800;
      return {
        titleBox: rect(120, titleY, width - 240, 150),
        bodyBox: rect(120, bodyY, width - 240, bodyHeight),
        noteBox: rect(140, bodyY + bodyHeight + 60, width - 280, 180),
        sideDecorBox: rect(width - 310, 420, 220, 640),
        bottomDecorBox: rect(100, height - 300, width - 200, 150),
      };
    }
    case 'summary_locked': {
      return {
        titleBox: rect(120, 320, width - 240, 220),
        bodyBox: rect(150, 700, width - 300, 320),
        noteBox: rect(150, 760, width - 300, 260),
        sideDecorBox: rect(width - 320, 300, 230, 500),
        bottomDecorBox: rect(120, height - 300, width - 240, 150),
      };
    }
    case 'handwritten_summary': {
      return {
        titleBox: rect(110, 180, 680, 180),
        bodyBox: rect(110, 430, 720, 660),
        noteBox: rect(width - 360, 660, 260, 360),
        sideDecorBox: rect(width - 360, 240, 280, 760),
        bottomDecorBox: rect(90, height - 320, width - 180, 170),
      };
    }
    case 'ending':
    default: {
      return {
        titleBox: rect(140, 220, width - 280, 300),
        bodyBox: rect(150, 680, width - 300, 300),
        noteBox: rect(width - 340, 1020, 240, 260),
        sideDecorBox: rect(width - 350, 280, 270, 820),
        bottomDecorBox: rect(90, height - 310, width - 180, 170),
      };
    }
  }
};
