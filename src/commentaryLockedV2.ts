import {weightedLength} from './lockedTextLayout';
import {SceneWithFrames} from './types';

const LEADING_PUNCT = /^[，。、；：！？）」』》”’]/u;

const splitBySentence = (text: string) =>
  String(text ?? '')
    .match(/[^\uFF0C\u3002\uFF01\uFF1F\uFF1B,.!?;:]+[\uFF0C\u3002\uFF01\uFF1F\uFF1B,.!?;:]?/g)
    ?.map((part) => part.trim())
    .filter(Boolean) ?? [];

const keepNaturalTitleLines = (text: string) => {
  const source = String(text ?? '').trim();
  if (!source) {
    return [];
  }

  if (source.includes('\n')) {
    return source
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
  }

  const commaIndex = source.search(/[，、：:]/u);
  if (commaIndex > 0 && commaIndex < source.length - 1) {
    return [source.slice(0, commaIndex + 1), source.slice(commaIndex + 1)];
  }

  const midpoint = Math.ceil(source.length / 2);
  return [source.slice(0, midpoint), source.slice(midpoint)].filter(Boolean);
};

const textToTokens = (text: string) => {
  const source = String(text ?? '');
  const tokens: string[] = [];

  for (const char of Array.from(source)) {
    if (LEADING_PUNCT.test(char) && tokens.length > 0) {
      tokens[tokens.length - 1] += char;
      continue;
    }

    tokens.push(char);
  }

  return tokens;
};

const rebalanceShortLastLine = (lines: string[]) => {
  if (lines.length < 2) {
    return lines;
  }

  const balanced = [...lines];
  let lastLine = balanced[balanced.length - 1];

  if (weightedLength(lastLine) >= 5) {
    return balanced;
  }

  let previousLine = balanced[balanced.length - 2];
  const previousChars = Array.from(previousLine);
  const movedChars: string[] = [];

  while (previousChars.length > 3 && weightedLength(lastLine) < 5) {
    const char = previousChars.pop();
    if (!char) {
      break;
    }

    movedChars.unshift(char);
    lastLine = `${char}${lastLine}`;
  }

  previousLine = previousChars.join('');
  balanced[balanced.length - 2] = previousLine;
  balanced[balanced.length - 1] = `${movedChars.join('')}${balanced[balanced.length - 1]}`;

  if (!balanced[balanced.length - 2]) {
    balanced.splice(balanced.length - 2, 1);
  }

  return balanced;
};

export const commentaryTextToLines = ({
  text,
  targetUnitsPerLine,
}: {
  text: string;
  targetUnitsPerLine: number;
}) => {
  const tokens = textToTokens(text);
  if (tokens.length === 0) {
    return [];
  }

  const lines: string[] = [];
  let currentLine = '';
  let currentWeight = 0;

  const pushLine = () => {
    const trimmed = currentLine.trim();
    if (trimmed) {
      lines.push(trimmed);
    }
    currentLine = '';
    currentWeight = 0;
  };

  for (const token of tokens) {
    const tokenWeight = weightedLength(token);
    if (
      currentLine &&
      currentWeight + tokenWeight > targetUnitsPerLine &&
      !LEADING_PUNCT.test(token)
    ) {
      pushLine();
    }

    currentLine += token;
    currentWeight += tokenWeight;
  }

  pushLine();
  return rebalanceShortLastLine(lines);
};

const resolveCommentaryBodyTypography = (lineCount: number) => {
  if (lineCount <= 4) {
    return {fontSize: 48, lineHeight: 1.52};
  }

  if (lineCount === 5) {
    return {fontSize: 44, lineHeight: 1.46};
  }

  if (lineCount === 6) {
    return {fontSize: 40, lineHeight: 1.42};
  }

  return {fontSize: 36, lineHeight: 1.36};
};

const resolveTargetUnits = (textLength: number) => {
  if (textLength <= 70) {
    return 15.5;
  }

  if (textLength <= 100) {
    return 17.5;
  }

  return 19.5;
};

export type CommentaryLockedMetrics = {
  label: {
    x: number;
    y: number;
    width: number;
    height: number;
    fontSize: number;
    lineHeight: number;
    text: string;
  };
  panel: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  title: {
    x: number;
    y: number;
    width: number;
    fontSize: number;
    lineHeight: number;
    lines: string[];
    height: number;
  };
  body: {
    x: number;
    y: number;
    width: number;
    height: number;
    fontSize: number;
    lineHeight: number;
    lines: string[];
  };
  bottomNote: {
    x: number;
    y: number;
    width: number;
    fontSize: number;
    lineHeight: number;
    height: number;
    text: string;
  };
  decor: {
    scribble: {
      x: number;
      y: number;
      width: number;
      height: number;
      rotate: number;
      opacity: number;
      color: string;
    };
    underline: {
      x: number;
      y: number;
      width: number;
      height: number;
      rotate: number;
      opacity: number;
      color: string;
    };
  };
};

type CommentaryLockedOptions = {
  labelText: string;
  fallbackBottomNote: string;
  decorOverride?: Partial<CommentaryLockedMetrics['decor']>;
};

export const getCommentaryLockedMetrics = (
  scene: SceneWithFrames,
  options: CommentaryLockedOptions,
): CommentaryLockedMetrics => {
  const titleLines = keepNaturalTitleLines(scene.title ?? '');
  const titleFontSize = titleLines.length >= 2 ? 70 : 66;
  const titleLineHeight = 1.22;
  const titleHeight = titleLines.length * titleFontSize * titleLineHeight;

  const bodyText = String(scene.note ?? '').trim();
  const bodyLength = Array.from(bodyText).length;
  const targetUnitsPerLine = resolveTargetUnits(bodyLength);
  const bodyLines = commentaryTextToLines({text: bodyText, targetUnitsPerLine});
  const bodyTypography = resolveCommentaryBodyTypography(bodyLines.length);
  const bodyFontSize = bodyTypography.fontSize;
  const bodyLineHeight = bodyTypography.lineHeight;
  const bodyHeight = bodyLines.length * bodyFontSize * bodyLineHeight + 8;

  const bottomNoteText = scene.keyPoint ?? options.fallbackBottomNote;
  const bottomNoteWeight = weightedLength(bottomNoteText);
  const bottomNoteFontSize =
    bodyLines.length >= 7 ? 44 : bodyLines.length === 6 ? 46 : bodyLines.length === 5 ? 50 : 58;
  const bottomNoteLineHeight = Math.round(bottomNoteFontSize * 1.2);
  const bottomNoteWidth = 700;
  const bottomNoteLines =
    bottomNoteWeight > 16
      ? commentaryTextToLines({
          text: bottomNoteText,
          targetUnitsPerLine: 14.5,
        })
      : [bottomNoteText];
  const bottomNoteHeight = bottomNoteLines.length * bottomNoteLineHeight;

  const labelY = 260;
  const labelHeight = 52;
  const panelX = 70;
  const panelWidth = 940;
  const panelY = 360;
  const titleY = 470;
  const bodyY = 690;
  const bodyBottom = bodyY + bodyHeight;
  const bottomNoteY = bodyBottom + 70;
  const panelHeight = Math.max(
    900,
    Math.min(1020, Math.ceil(bottomNoteY + bottomNoteHeight - panelY + 160)),
  );

  return {
    label: {
      x: 390,
      y: labelY,
      width: 300,
      height: labelHeight,
      fontSize: 30,
      lineHeight: 52,
      text: options.labelText,
    },
    panel: {
      x: panelX,
      y: panelY,
      width: panelWidth,
      height: panelHeight,
    },
    title: {
      x: 125,
      y: titleY,
      width: 830,
      fontSize: titleFontSize,
      lineHeight: titleLineHeight,
      lines: titleLines,
      height: titleHeight,
    },
    body: {
      x: 125,
      y: bodyY,
      width: 830,
      height: bodyHeight,
      fontSize: bodyFontSize,
      lineHeight: bodyLineHeight,
      lines: bodyLines,
    },
    bottomNote: {
      x: 130,
      y: bottomNoteY,
      width: bottomNoteWidth,
      fontSize: bottomNoteFontSize,
      lineHeight: bottomNoteLineHeight,
      height: bottomNoteHeight,
      text: bottomNoteLines.join('\n'),
    },
    decor: {
      scribble: {
        x: options.decorOverride?.scribble?.x ?? 700,
        y: options.decorOverride?.scribble?.y ?? Math.max(panelY + panelHeight + 40, 1320),
        width: options.decorOverride?.scribble?.width ?? 280,
        height: options.decorOverride?.scribble?.height ?? 120,
        rotate: options.decorOverride?.scribble?.rotate ?? -8,
        opacity: options.decorOverride?.scribble?.opacity ?? 0.16,
        color: options.decorOverride?.scribble?.color ?? '#E53935',
      },
      underline: {
        x: options.decorOverride?.underline?.x ?? 120,
        y: options.decorOverride?.underline?.y ?? Math.max(panelY + panelHeight, 1280),
        width: options.decorOverride?.underline?.width ?? 260,
        height: options.decorOverride?.underline?.height ?? 80,
        rotate: options.decorOverride?.underline?.rotate ?? -3,
        opacity: options.decorOverride?.underline?.opacity ?? 0.14,
        color: options.decorOverride?.underline?.color ?? '#E53935',
      },
    },
  };
};
