import {SceneWithFrames} from './types';

const weightedLength = (text: string) =>
  Array.from(text ?? '').reduce((sum, char) => {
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
    return source.split('\n').map((line) => line.trim()).filter(Boolean);
  }

  const commaIndex = source.indexOf('，');
  if (commaIndex > 0 && commaIndex < source.length - 1) {
    return [source.slice(0, commaIndex + 1), source.slice(commaIndex + 1)];
  }

  const midpoint = Math.ceil(source.length / 2);
  return [source.slice(0, midpoint), source.slice(midpoint)];
};

const keepNaturalBodyLines = (text: string) => {
  const parts = splitBySentence(text);
  if (parts.length <= 1) {
    return parts;
  }

  const lines: string[] = [];

  for (let index = 0; index < parts.length; index += 1) {
    const part = parts[index];
    const next = parts[index + 1];
    if (!next) {
      lines.push(part);
      continue;
    }

    const currentWeight = weightedLength(part);
    const nextWeight = weightedLength(next);
    if (
      lines.length < 4 &&
      currentWeight <= 14 &&
      nextWeight <= 12 &&
      currentWeight + nextWeight <= 22
    ) {
      lines.push(`${part}${next}`);
      index += 1;
      continue;
    }

    lines.push(part);
  }

  return lines.slice(0, 5);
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
  const bodyLines = keepNaturalBodyLines(scene.note ?? '');
  const bodyFontSize = bodyLines.length >= 5 ? 44 : 48;
  const bodyLineHeight = 1.55;
  const bottomNoteText = scene.keyPoint ?? options.fallbackBottomNote;

  return {
    label: {
      x: 390,
      y: 260,
      width: 300,
      height: 52,
      fontSize: 30,
      lineHeight: 52,
      text: options.labelText,
    },
    panel: {
      x: 70,
      y: 360,
      width: 940,
      height: 900,
    },
    title: {
      x: 125,
      y: 470,
      width: 830,
      fontSize: titleFontSize,
      lineHeight: titleLineHeight,
      lines: titleLines,
      height: titleHeight,
    },
    body: {
      x: 125,
      y: 690,
      width: 830,
      height: 360,
      fontSize: bodyFontSize,
      lineHeight: bodyLineHeight,
      lines: bodyLines,
    },
    bottomNote: {
      x: 130,
      y: 1110,
      width: 700,
      fontSize: 58,
      lineHeight: 70,
      height: 70,
      text: bottomNoteText,
    },
    decor: {
      scribble: {
        x: options.decorOverride?.scribble?.x ?? 700,
        y: options.decorOverride?.scribble?.y ?? 1320,
        width: options.decorOverride?.scribble?.width ?? 280,
        height: options.decorOverride?.scribble?.height ?? 120,
        rotate: options.decorOverride?.scribble?.rotate ?? -8,
        opacity: options.decorOverride?.scribble?.opacity ?? 0.16,
        color: options.decorOverride?.scribble?.color ?? '#E53935',
      },
      underline: {
        x: options.decorOverride?.underline?.x ?? 120,
        y: options.decorOverride?.underline?.y ?? 1280,
        width: options.decorOverride?.underline?.width ?? 260,
        height: options.decorOverride?.underline?.height ?? 80,
        rotate: options.decorOverride?.underline?.rotate ?? -3,
        opacity: options.decorOverride?.underline?.opacity ?? 0.14,
        color: options.decorOverride?.underline?.color ?? '#E53935',
      },
    },
  };
};
