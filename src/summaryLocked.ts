import {SceneWithFrames} from './types';

const weightedLength = (text: string) =>
  Array.from(String(text ?? '')).reduce((sum, char) => {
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

const splitTitleLines = (text: string) => {
  const source = String(text ?? '').trim();
  if (!source) {
    return ['空，不是否定存在', '而是看见关系'];
  }

  if (source.includes('\n')) {
    return source.split('\n').map((line) => line.trim()).filter(Boolean);
  }

  const marker = source.indexOf('而是');
  if (marker > 0) {
    return [source.slice(0, marker), source.slice(marker)];
  }

  const comma = source.indexOf('，');
  if (comma > 0 && comma < source.length - 1) {
    return [source.slice(0, comma + 1), source.slice(comma + 1)];
  }

  const midpoint = Math.ceil(source.length / 2);
  return [source.slice(0, midpoint), source.slice(midpoint)];
};

const splitPointLine = (text: string) => {
  const source = String(text ?? '').trim();
  if (!source) {
    return [];
  }

  const punctuation = ['，', '。', '：'];
  for (const mark of punctuation) {
    const index = source.indexOf(mark);
    if (index > 0 && index < source.length - 2) {
      const left = source.slice(0, index + 1);
      const right = source.slice(index + 1).trim();
      if (weightedLength(left) >= 7 && weightedLength(right) >= 5) {
        return [left, right];
      }
    }
  }

  const midpoint = Math.ceil(source.length / 2);
  const left = source.slice(0, midpoint).trim();
  const right = source.slice(midpoint).trim();
  if (weightedLength(right) <= 2) {
    return [source];
  }

  return [left, right];
};

const normalizePoints = (points: string[] | undefined) => {
  const fallback = [
    '空，不是什么都没有',
    '一只碗，也依赖水、火、空气与许多条件',
    '看见互依，才真正看见存在',
  ];

  return (points?.length ? points : fallback).map((text, index) => ({
    number: String(index + 1).padStart(2, '0'),
    lines: splitPointLine(text),
  }));
};

export type SummaryLockedMetrics = {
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
  };
  points: {
    x: number;
    y: number;
    width: number;
    rowGap: number;
    numberWidth: number;
    fontSize: number;
    lineHeight: number;
    items: Array<{
      number: string;
      lines: string[];
      y: number;
      height: number;
    }>;
  };
  bottomNote: {
    x: number;
    y: number;
    width: number;
    fontSize: number;
    lineHeight: number;
    text: string;
  };
  decor: {
    underline: {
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

export const getSummaryLockedMetrics = (scene: SceneWithFrames): SummaryLockedMetrics => {
  const titleLines = splitTitleLines(scene.title ?? '');
  const points = normalizePoints(scene.points);
  const pointFontSize = 42;
  const pointLineHeight = 1.5;
  const pointLinePx = pointFontSize * pointLineHeight;
  const rowGap = 46;
  let cursorY = 680;

  const pointItems = points.map((item) => {
    const height = Math.max(pointLinePx, item.lines.length * pointLinePx);
    const resolved = {
      ...item,
      y: cursorY,
      height,
    };
    cursorY += height + rowGap;
    return resolved;
  });

  return {
    label: {
      x: 390,
      y: 250,
      width: 300,
      height: 52,
      fontSize: 30,
      lineHeight: 52,
      text: '本段总结',
    },
    panel: {
      x: 70,
      y: 350,
      width: 940,
      height: 940,
    },
    title: {
      x: 125,
      y: 450,
      width: 830,
      fontSize: 70,
      lineHeight: 1.22,
      lines: titleLines,
    },
    points: {
      x: 125,
      y: 680,
      width: 830,
      rowGap,
      numberWidth: 78,
      fontSize: pointFontSize,
      lineHeight: pointLineHeight,
      items: pointItems,
    },
    bottomNote: {
      x: 130,
      y: 1150,
      width: 700,
      fontSize: 58,
      lineHeight: 70,
      text: scene.keyPoint ?? scene.note ?? '一物中，有万物。',
    },
    decor: {
      underline: {
        x: 120,
        y: 1300,
        width: 260,
        height: 80,
        rotate: -3,
        opacity: 0.14,
        color: '#E53935',
      },
      scribble: {
        x: 700,
        y: 1325,
        width: 280,
        height: 120,
        rotate: -8,
        opacity: 0.16,
        color: '#E53935',
      },
    },
  };
};
