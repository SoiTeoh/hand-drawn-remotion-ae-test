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
  const defaultBodyShort =
    '\u7a7a\uff0c\u4e0d\u662f\u4ec0\u4e48\u90fd\u6ca1\u6709\uff0c\n\u800c\u662f\u770b\u89c1\u4e00\u5207\u90fd\u5728\u5f7c\u6b64\u6210\u5c31\u3002\n\n\u4e00\u4e2a\u4eba\u3001\u4e00\u6bb5\u5173\u7cfb\u3001\u4e00\u6b21\u60c5\u7eea\uff0c\n\u4e5f\u90fd\u4e0d\u662f\u5b64\u7acb\u5b58\u5728\u7684\u3002';
  const labelText = scene.label ?? '\u8bfb\u5230\u8fd9\u91cc';
  const titleText = scene.title ?? '\u4e00\u53ea\u7a7a\u7897\u91cc\uff0c\n\u4e5f\u6709\u6574\u4e2a\u4e16\u754c';
  const bodyText = scene.bodyShort ?? defaultBodyShort;
  const ctaText = scene.cta ?? '\u6536\u85cf\u8fd9\u9875\uff0c\n\u4e0b\u6b21\u7ee7\u7eed\u8bfb\u300a\u4f5b\u9640\u4f20\u300b';
  const titleLines = splitTitleLines(titleText);
  const titleFontSize = 72;
  const titleLineHeight = 1.22;
  let bodyLines = splitBodyLines(bodyText, [18, 18, 16, 16]);
  let bodyFontSize = 46;
  const bodyLineHeight = 1.58;
  let overflowWarning: string | undefined;

  if (bodyLines.length > 4) {
    bodyFontSize = 42;
    bodyLines = splitBodyLines(bodyText, [20, 20, 18, 18]);
  }

  if (bodyLines.length > 4) {
    bodyFontSize = 38;
    bodyLines = splitBodyLines(bodyText, [22, 22, 20, 20]);
  }

  if (bodyLines.length > 4) {
    overflowWarning = `ending body truncated from ${bodyLines.length} lines to 4 lines`;
    bodyLines = bodyLines.slice(0, 4);
    const lastLineIndex = bodyLines.length - 1;
    bodyLines[lastLineIndex] = bodyLines[lastLineIndex].replace(/[，。！？；：,.!?;:]+$/u, '') + '…';
  }

  let ctaLines = String(ctaText)
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
  let ctaFontSize = 54;
  const ctaLineHeightRatio = 1.25;

  const titleHeight = titleLines.length * titleFontSize * titleLineHeight;
  const bodyHeightUsed =
    bodyLines.reduce(
      (sum, line) => sum + (line ? bodyFontSize * bodyLineHeight : bodyFontSize * 0.68),
      0,
    ) || bodyFontSize * bodyLineHeight;

  const labelY = 250;
  const panelY = 360;
  let panelHeight = 960;
  const titleY = 470;
  const bodyY = 650;
  const bodyBottom = bodyY + bodyHeightUsed;

  let ctaLineHeight = ctaFontSize * ctaLineHeightRatio;
  let ctaHeight = Math.max(1, ctaLines.length) * ctaLineHeight;
  let ctaY = Math.max(1080, bodyBottom + 70);
  let safeBottom = panelY + panelHeight - 120;

  if (ctaY + ctaHeight > safeBottom) {
    ctaFontSize = 50;
    ctaLineHeight = ctaFontSize * ctaLineHeightRatio;
    ctaHeight = Math.max(1, ctaLines.length) * ctaLineHeight;
  }

  if (ctaY + ctaHeight > safeBottom && ctaLines.length > 1) {
    ctaLines = [ctaLines.join('，').replace('，，', '，')];
    ctaFontSize = 48;
    ctaLineHeight = ctaFontSize * ctaLineHeightRatio;
    ctaHeight = ctaLineHeight;
  }

  if (ctaY + ctaHeight > safeBottom) {
    panelHeight = 1000;
    safeBottom = panelY + panelHeight - 120;
  }

  if (ctaY + ctaHeight > safeBottom) {
    ctaY = safeBottom - ctaHeight;
  }

  return {
    overflowWarning,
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
      lineHeight: 1.22,
    },
    body: {
      lines: bodyLines,
      x: 125,
      y: bodyY,
      width: 830,
      height: bodyHeightUsed,
      fontSize: bodyFontSize,
      lineHeight: bodyLineHeight,
    },
    cta: {
      text: ctaText,
      lines: ctaLines,
      x: 130,
      y: ctaY,
      width: 760,
      fontSize: ctaFontSize,
      lineHeight: ctaLineHeight,
    },
  };
};
