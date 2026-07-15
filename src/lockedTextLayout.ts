import {QuoteSegment, SceneWithFrames} from './types';

const CJK_CHAR = /[\u4E00-\u9FFF]/;
const ASCII_WORD = /[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/y;
const LEADING_PUNCT = /^[，。、；：！？）」』》”’]/u;
const CLOSING_PUNCT = /^[，。、；：！？）」』》”’]/u;
const OPENING_PUNCT = /^[（「『《“‘]/u;
const TRAILING_SHORT_LINE_WEIGHT = 4;

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max);

export const measureTextWeight = (text: string) =>
  Array.from(String(text ?? '')).reduce((sum, char) => {
    if (CJK_CHAR.test(char)) {
      return sum + 1;
    }

    if (/\s/.test(char)) {
      return sum + 0.3;
    }

    if (/[A-Za-z0-9]/.test(char)) {
      return sum + 0.55;
    }

    if (/[，。、；：！？（）「」『』《》“”‘’]/.test(char)) {
      return sum + 0.5;
    }

    return sum + 0.55;
  }, 0);

export const weightedLength = measureTextWeight;

export const estimateTokenWidth = (text: string, fontSize: number) =>
  Math.max(fontSize * 0.5, measureTextWeight(text) * fontSize * 0.96);

export const flattenQuoteSegments = (
  quoteLines: Array<string | QuoteSegment[]> | undefined,
  quote: string | undefined,
): QuoteSegment[] => {
  if (quoteLines?.length) {
    return quoteLines.flatMap((line) =>
      typeof line === 'string' ? [{text: line}] : line.map((segment) => ({...segment})),
    );
  }

  return quote ? [{text: quote}] : [];
};

type AtomicSegment = QuoteSegment & {
  originalId?: string;
  splitFromId?: boolean;
};

const tokenizePlainText = (text: string): string[] => {
  const source = String(text ?? '');
  const tokens: string[] = [];
  let index = 0;

  while (index < source.length) {
    const rest = source.slice(index);
    ASCII_WORD.lastIndex = 0;
    const wordMatch = ASCII_WORD.exec(rest);

    if (wordMatch && wordMatch.index === 0) {
      let token = wordMatch[0];
      index += token.length;
      while (index < source.length && /\s/.test(source[index])) {
        token += source[index];
        index += 1;
      }
      tokens.push(token);
      continue;
    }

    const char = source[index];

    if (/\s/.test(char)) {
      if (tokens.length > 0) {
        tokens[tokens.length - 1] += char;
      } else {
        tokens.push(char);
      }
      index += 1;
      continue;
    }

    if (CLOSING_PUNCT.test(char)) {
      if (tokens.length > 0) {
        tokens[tokens.length - 1] += char;
      } else {
        tokens.push(char);
      }
      index += 1;
      continue;
    }

    if (OPENING_PUNCT.test(char) && index + 1 < source.length) {
      tokens.push(`${char}${source[index + 1]}`);
      index += 2;
      continue;
    }

    tokens.push(char);
    index += 1;
  }

  return tokens.filter(Boolean);
};

const splitLongHighlightSegment = (
  segment: QuoteSegment,
  maxUnitsPerLine: number,
): AtomicSegment[] => {
  const tokens = tokenizePlainText(segment.text);
  const result: AtomicSegment[] = [];
  let current = '';
  let currentWeight = 0;
  let chunkIndex = 0;

  const flush = () => {
    if (!current) {
      return;
    }

    result.push({
      ...segment,
      id: chunkIndex === 0 ? segment.id : undefined,
      text: current,
      originalId: segment.id,
      splitFromId: chunkIndex > 0,
    });
    current = '';
    currentWeight = 0;
    chunkIndex += 1;
  };

  for (const token of tokens) {
    const tokenWeight = measureTextWeight(token);
    if (current && currentWeight + tokenWeight > maxUnitsPerLine) {
      flush();
    }

    current += token;
    currentWeight += tokenWeight;
  }

  flush();
  return result;
};

const toAtomicSegments = (
  segment: QuoteSegment,
  maxUnitsPerLine: number,
): AtomicSegment[] => {
  if (segment.id || segment.style) {
    const weight = measureTextWeight(segment.text);
    if (weight > maxUnitsPerLine) {
      return splitLongHighlightSegment(segment, maxUnitsPerLine);
    }

    return [{...segment, originalId: segment.id}];
  }

  return tokenizePlainText(segment.text).map((text) => ({text}));
};

const lineWeight = (segments: QuoteSegment[]) =>
  measureTextWeight(segments.map((segment) => segment.text).join(''));

const moveLeadingPunctuationBack = (lines: AtomicSegment[][]) => {
  for (let lineIndex = 1; lineIndex < lines.length; lineIndex += 1) {
    const line = lines[lineIndex];
    while (line.length > 0 && LEADING_PUNCT.test(line[0].text) && lines[lineIndex - 1].length > 0) {
      const punctuation = line.shift()!;
      const previousLine = lines[lineIndex - 1];
      const previousLast = previousLine[previousLine.length - 1];
      previousLine[previousLine.length - 1] = {
        ...previousLast,
        text: previousLast.text + punctuation.text,
      };
    }
  }
};

const rebalanceShortTrailingLine = (lines: AtomicSegment[][]) => {
  if (lines.length < 2) {
    return;
  }

  const previousLine = lines[lines.length - 2];
  const lastLine = lines[lines.length - 1];

  while (
    previousLine.length > 1 &&
    lineWeight(lastLine) < TRAILING_SHORT_LINE_WEIGHT
  ) {
    const candidate = previousLine[previousLine.length - 1];
    if (!candidate || candidate.id) {
      break;
    }

    lastLine.unshift(previousLine.pop()!);
    moveLeadingPunctuationBack(lines);
  }
};

const normalizeLineIntegrity = (lines: AtomicSegment[][]) => {
  moveLeadingPunctuationBack(lines);
  rebalanceShortTrailingLine(lines);
  return lines.filter((line) => line.length > 0);
};

type QuoteLineSpec = {
  maxUnitsPerLine: number;
  compact: boolean;
};

const resolveQuoteLineSpec = (rawCharCount: number) => {
  if (rawCharCount > 90) {
    return {
      maxUnitsPerLine: 17.2,
      compact: true,
    };
  }

  if (rawCharCount > 70) {
    return {
      maxUnitsPerLine: 15.2,
      compact: false,
    };
  }

  return {
    maxUnitsPerLine: 14.2,
    compact: false,
  };
};

export const quoteSegmentsToLines = (
  sourceSegments: QuoteSegment[],
  spec: QuoteLineSpec,
) => {
  const atomicSegments = sourceSegments.flatMap((segment) =>
    toAtomicSegments(segment, spec.maxUnitsPerLine),
  );

  const lines: AtomicSegment[][] = [];
  let currentLine: AtomicSegment[] = [];
  let currentWeight = 0;

  const pushLine = () => {
    if (currentLine.length > 0) {
      lines.push(currentLine);
      currentLine = [];
      currentWeight = 0;
    }
  };

  for (const segment of atomicSegments) {
    const segmentWeight = measureTextWeight(segment.text);
    const shouldKeepWholeSegment =
      Boolean(segment.id || segment.style) && segmentWeight <= spec.maxUnitsPerLine;

    if (
      currentLine.length > 0 &&
      currentWeight + segmentWeight > spec.maxUnitsPerLine &&
      !LEADING_PUNCT.test(segment.text)
    ) {
      pushLine();
    }

    if (
      shouldKeepWholeSegment &&
      currentLine.length > 0 &&
      currentWeight + segmentWeight > spec.maxUnitsPerLine
    ) {
      pushLine();
    }

    currentLine.push(segment);
    currentWeight += segmentWeight;
  }

  pushLine();
  return normalizeLineIntegrity(lines);
};

export const splitTextToLines = ({
  text,
  width,
  fontSize,
  maxLines,
}: {
  text: string;
  width: number;
  fontSize: number;
  maxLines: number;
}) => {
  const maxUnitsPerLine = width / (fontSize * 0.96);
  return quoteSegmentsToLines([{text}], {maxUnitsPerLine, compact: false})
    .slice(0, maxLines)
    .map((line) => line.map((segment) => segment.text).join(''));
};

const resolveTakeaway = ({
  keyPoint,
  width,
  compact,
}: {
  keyPoint: string;
  width: number;
  compact: boolean;
}) => {
  const fontCandidates = compact ? [34, 32, 30] : [38, 36, 34];
  const maxLines = compact ? 3 : 2;

  for (const fontSize of fontCandidates) {
    const lineHeight = fontSize <= 32 ? 44 : 46;
    const lines = splitTextToLines({
      text: keyPoint,
      width,
      fontSize,
      maxLines,
    });

    if (lines.length <= maxLines) {
      return {
        fontSize,
        lineHeight,
        lines,
        height: lines.length * lineHeight,
      };
    }
  }

  const fallbackFontSize = compact ? 30 : 34;
  const fallbackLineHeight = compact ? 42 : 44;
  const lines = splitTextToLines({
    text: keyPoint,
    width,
    fontSize: fallbackFontSize,
    maxLines,
  });

  return {
    fontSize: fallbackFontSize,
    lineHeight: fallbackLineHeight,
    lines,
    height: lines.length * fallbackLineHeight,
  };
};

const resolveQuoteTypography = (lineCount: number) => {
  if (lineCount <= 4) {
    return {fontSize: 64, lineHeight: 1.42};
  }

  if (lineCount === 5) {
    return {fontSize: 58, lineHeight: 1.38};
  }

  if (lineCount === 6) {
    return {fontSize: 52, lineHeight: 1.34};
  }

  return {fontSize: 46, lineHeight: 1.32};
};

export const resolveLockedQuoteMetrics = ({
  scene,
  defaultKeyPoint,
}: {
  scene: SceneWithFrames;
  defaultKeyPoint: string;
}) => {
  const sourceSegments = flattenQuoteSegments(scene.quoteLines, scene.quote);
  const rawCharCount = Array.from(String(scene.quote ?? '')).length;
  const lineSpec = resolveQuoteLineSpec(rawCharCount);
  const lines = quoteSegmentsToLines(sourceSegments, lineSpec);
  const compact = lineSpec.compact || lines.length > 6;
  const typography = resolveQuoteTypography(lines.length);
  const fontSize = compact ? Math.min(typography.fontSize, 50) : typography.fontSize;
  const lineHeight = compact ? Math.min(typography.lineHeight, 1.34) : typography.lineHeight;
  const textHeight = Math.ceil(lines.length * fontSize * lineHeight);
  const keyPoint = String(scene.keyPoint ?? defaultKeyPoint ?? '').trim() || defaultKeyPoint;
  const takeaway = resolveTakeaway({
    keyPoint,
    width: 820,
    compact,
  });

  const panelHeight = clamp(
    textHeight + takeaway.height + (compact ? 286 : 252),
    760,
    compact ? 960 : 920,
  );
  const groupHeight = 38 + 42 + 52 + 48 + panelHeight;
  const groupTop = clamp(Math.round((1680 - groupHeight) / 2) - 24, 220, 320);
  const sourceY = groupTop;
  const quoteLabelY = sourceY + 80;
  const panelY = quoteLabelY + 100;
  const bodyY = panelY + (compact ? 116 : 122);
  const takeawayY = Math.min(
    panelY + panelHeight - takeaway.height - 86,
    bodyY + textHeight + 72,
  );
  const underlineY = clamp(panelY + panelHeight + 32, 1180, 1220);
  const scribbleY = clamp(underlineY + 70, 1240, 1290);

  return {
    groupTop,
    groupHeight,
    compact,
    panel: {
      x: 70,
      y: panelY,
      width: 940,
      height: panelHeight,
    },
    sourceLabel: {
      x: 100,
      y: sourceY,
      width: 880,
      fontSize: 30,
      lineHeight: 38,
    },
    quoteLabel: {
      x: 390,
      y: quoteLabelY,
      width: 300,
      height: 52,
      fontSize: 30,
      lineHeight: 52,
    },
    quoteMark: {
      x: 105,
      y: panelY + 6,
      fontSize: 110,
    },
    bodyBox: {
      x: 125,
      y: bodyY,
      width: 830,
      height: textHeight,
    },
    paragraphTop: bodyY,
    textHeight,
    fontSize,
    lineHeight,
    lines,
    estimatedLines: lines.length,
    rawCharCount,
    takeaway: {
      x: 130,
      y: takeawayY,
      width: 820,
      fontSize: takeaway.fontSize,
      lineHeight: takeaway.lineHeight,
      height: takeaway.height,
      lines: takeaway.lines,
    },
    decor: {
      underlineY,
      scribbleY,
    },
  };
};
