import {SceneWithFrames} from './types';

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max);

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
    .match(/[^，。！？；：]+[，。！？；：]?/g)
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
      currentWeight <= 9 &&
      nextWeight <= 13 &&
      currentWeight + nextWeight <= 18
    ) {
      lines.push(`${part}${next}`);
      index += 1;
      continue;
    }

    lines.push(part);
  }

  return lines.slice(0, 5);
};

export type Commentary01Metrics = {
  groupTop: number;
  groupHeight: number;
  label: {
    x: number;
    y: number;
    width: number;
    height: number;
    fontSize: number;
    lineHeight: number;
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
    burst: {
      x: number;
      y: number;
      width: number;
      height: number;
      rotate: number;
      opacity: number;
      color: string;
    };
    scribble: {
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

export const getCommentary01Metrics = (scene: SceneWithFrames): Commentary01Metrics => {
  const topSafe = 220;
  const bottomSafe = 1460;
  const labelHeight = 52;
  const labelGap = 88;
  const titleGap = 92;
  const bodyGap = 92;
  const titleLines = keepNaturalTitleLines(scene.title ?? '');
  const titleFontSize = titleLines.length >= 2 ? 72 : 68;
  const titleLineHeight = 1.22;
  const titleHeight = titleLines.length * titleFontSize * titleLineHeight;
  const bodyLines = keepNaturalBodyLines(scene.note ?? '');
  const bodyFontSize = bodyLines.length >= 5 ? 48 : 52;
  const bodyLineHeight = 1.52;
  const bodyHeight = bodyLines.length * bodyFontSize * bodyLineHeight;
  const bottomNoteText = scene.keyPoint ?? '空 ≠ 没有';
  const bottomNoteFontSize = 58;
  const bottomNoteLineHeight = 70;
  const bottomNoteHeight = bottomNoteLineHeight;
  const groupHeight =
    labelHeight + labelGap + titleHeight + titleGap + bodyHeight + bodyGap + bottomNoteHeight;
  const groupTop = clamp(860 - groupHeight / 2, topSafe, bottomSafe - groupHeight);
  const titleY = groupTop + labelHeight + labelGap;
  const bodyY = titleY + titleHeight + titleGap;
  const noteY = 1180;

  return {
    groupTop,
    groupHeight,
    label: {
      x: 390,
      y: groupTop,
      width: 300,
      height: 52,
      fontSize: 30,
      lineHeight: 52,
    },
    title: {
      x: 120,
      y: titleY,
      width: 840,
      fontSize: titleFontSize,
      lineHeight: titleLineHeight,
      lines: titleLines,
      height: titleHeight,
    },
    body: {
      x: 125,
      y: bodyY,
      width: 830,
      height: Math.max(320, bodyHeight),
      fontSize: bodyFontSize,
      lineHeight: bodyLineHeight,
      lines: bodyLines,
    },
    bottomNote: {
      x: 130,
      y: noteY,
      width: 700,
      fontSize: bottomNoteFontSize,
      lineHeight: bottomNoteLineHeight,
      height: bottomNoteHeight,
      text: bottomNoteText,
    },
    decor: {
      burst: {
        x: 760,
        y: clamp(titleY - 70, 320, 420),
        width: 170,
        height: 150,
        rotate: 8,
        opacity: 0.12,
        color: 'rgba(255,245,230,0.14)',
      },
      scribble: {
        x: 720,
        y: clamp(noteY + 55, 1240, 1320),
        width: 260,
        height: 120,
        rotate: -6,
        opacity: 0.24,
        color: 'rgba(255,245,230,0.22)',
      },
    },
  };
};
