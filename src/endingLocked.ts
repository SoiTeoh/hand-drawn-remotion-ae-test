import {SceneWithFrames} from './types';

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

const splitParagraphs = (text: string) =>
  String(text ?? '')
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);

const splitTitleLines = (title: string) => {
  const preset = String(title ?? '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  if (preset.length >= 2) {
    return preset.slice(0, 2);
  }

  const content = String(title ?? '').trim();
  if (!content) {
    return [];
  }

  const match = content.match(/^(.+[，。！？；：,.!?;:])(.+)$/);
  if (match) {
    return [match[1].trim(), match[2].trim()];
  }

  const midpoint = Math.max(1, Math.round(content.length / 2));
  return [content.slice(0, midpoint).trim(), content.slice(midpoint).trim()].filter(Boolean);
};

const splitBodyLines = (body: string, maxWeights: number[]) => {
  const rawParagraphs = splitParagraphs(body);
  const paragraphs = rawParagraphs.length > 0 ? rawParagraphs : [String(body ?? '').trim()].filter(Boolean);
  const allLines: string[] = [];

  paragraphs.forEach((paragraph, paragraphIndex) => {
    const clauses = paragraph.match(/[^，。！？；：,.!?;:]+[，。！？；：,.!?;:]?/g) ?? [paragraph];
    let currentLine = '';
    let currentWeight = 0;
    let lineIndex = allLines.length;

    clauses.forEach((clause) => {
      const normalized = clause.trim();
      if (!normalized) {
        return;
      }

      const clauseWeight = weightedLength(normalized);
      const maxWeight = maxWeights[Math.min(lineIndex, maxWeights.length - 1)];
      if (currentLine && currentWeight + clauseWeight > maxWeight) {
        allLines.push(currentLine);
        currentLine = normalized;
        currentWeight = clauseWeight;
        lineIndex = allLines.length;
        return;
      }

      currentLine += normalized;
      currentWeight += clauseWeight;
    });

    if (currentLine) {
      allLines.push(currentLine);
    }

    if (paragraphIndex < paragraphs.length - 1) {
      allLines.push('');
    }
  });

  return allLines;
};

export const getEndingLockedMetrics = (scene: SceneWithFrames) => {
  const labelText = scene.label ?? '读到这里';
  const titleText = scene.title ?? '一只空碗里，\n也有整个世界';
  const bodyText =
    scene.body ??
    '空，不是什么都没有，\n而是看见一切都在彼此成就。\n\n再看一只碗，\n你也许会想到：\n一个人、一段关系、一次情绪，\n都不是孤立存在的。';
  const ctaText = scene.cta ?? '收藏这页，\n下次继续读《佛陀传》';
  const titleLines = splitTitleLines(titleText);
  const titleFontSize = 72;
  const titleLineHeight = 1.22;
  const bodyLines = splitBodyLines(bodyText, [18, 18, 13, 11, 16, 12]);
  const bodyFontSize = 45;
  const bodyLineHeight = 1.58;
  const ctaLines = String(ctaText)
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
  const ctaFontSize = 56;
  const ctaLineHeight = 68;

  const titleHeight = titleLines.length * titleFontSize * titleLineHeight;
  const bodyHeight =
    bodyLines.reduce(
      (sum, line) => sum + (line ? bodyFontSize * bodyLineHeight : bodyFontSize * 0.68),
      0,
    ) || bodyFontSize * bodyLineHeight;
  const ctaHeight = Math.max(1, ctaLines.length) * ctaLineHeight;

  const groupHeight = 52 + 92 + titleHeight + 96 + bodyHeight + 86 + ctaHeight;
  const topSafe = 250;
  const bottomSafe = 1360;
  const groupStartY = clamp(810 - groupHeight / 2, topSafe, bottomSafe - groupHeight);

  const labelY = groupStartY;
  const panelY = clamp(groupStartY + 110, 360, 420);
  const panelHeight = 900;
  const titleY = panelY + 110;
  const bodyY = titleY + titleHeight + 86;
  const ctaY = Math.min(panelY + panelHeight - 150, bodyY + bodyHeight + 78);

  return {
    label: {
      text: labelText,
      x: 390,
      y: labelY,
      width: 300,
      height: 52,
      fontSize: 30,
      lineHeight: 52,
    },
    panel: {
      x: 70,
      y: panelY,
      width: 940,
      height: panelHeight,
    },
    title: {
      lines: titleLines,
      x: 125,
      y: titleY,
      width: 830,
      fontSize: titleFontSize,
      lineHeight: titleLineHeight,
    },
    body: {
      paragraphs: splitParagraphs(bodyText),
      lines: bodyLines,
      x: 125,
      y: bodyY,
      width: 830,
      height: 320,
      fontSize: bodyFontSize,
      lineHeight: bodyLineHeight,
    },
    cta: {
      text: ctaText,
      lines: ctaLines,
      x: 130,
      y: ctaY,
      width: 700,
      fontSize: ctaFontSize,
      lineHeight: ctaLineHeight,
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
