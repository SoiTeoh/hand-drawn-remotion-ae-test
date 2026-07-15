import React from 'react';
import {QuoteSegment} from './types';

export type AutoFitBox = {
  width: number;
  height: number;
};

export type AutoFitTextOptions = {
  text?: string;
  segments?: QuoteSegment[];
  box: AutoFitBox;
  maxLines: number;
  fontSizeRange: {
    max: number;
    min: number;
  };
  lineHeightRange?: {
    max: number;
    min: number;
  };
};

export type AutoFitResolved = {
  fontSize: number;
  lineHeight: number;
  lineCount: number;
  overflow: boolean;
  warning?: string;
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

const estimateLineCount = (text: string, fontSize: number, width: number) => {
  const lines = text.split('\n');
  let totalLines = 0;

  for (const line of lines) {
    const weightedLength = Array.from(line).reduce((sum, char) => sum + charWeight(char), 0);
    const estimatedWidth = weightedLength * fontSize;
    totalLines += Math.max(1, Math.ceil(estimatedWidth / Math.max(1, width)));
  }

  return totalLines;
};

export const resolveAutoFitText = ({
  text,
  segments,
  box,
  maxLines,
  fontSizeRange,
  lineHeightRange,
}: AutoFitTextOptions): AutoFitResolved => {
  const content = segments?.length ? segments.map((segment) => segment.text).join('') : text ?? '';
  const lhRange = lineHeightRange ?? {max: 1.38, min: 1.18};

  for (let fontSize = fontSizeRange.max; fontSize >= fontSizeRange.min; fontSize -= 2) {
    const ratioProgress =
      fontSizeRange.max === fontSizeRange.min
        ? 0
        : (fontSizeRange.max - fontSize) / (fontSizeRange.max - fontSizeRange.min);
    const lineHeight =
      lhRange.max - (lhRange.max - lhRange.min) * Math.min(1, Math.max(0, ratioProgress));
    const lineCount = estimateLineCount(content, fontSize, box.width);
    const textHeight = lineCount * fontSize * lineHeight;

    if (lineCount <= maxLines && textHeight <= box.height) {
      return {
        fontSize,
        lineHeight,
        lineCount,
        overflow: false,
      };
    }
  }

  const fontSize = fontSizeRange.min;
  const lineHeight = lhRange.min;
  const lineCount = estimateLineCount(content, fontSize, box.width);

  return {
    fontSize,
    lineHeight,
    lineCount,
    overflow: true,
    warning: `overflow: ${lineCount} lines exceeds limit ${maxLines}`,
  };
};

type Props = AutoFitTextOptions & {
  style?: React.CSSProperties;
  children: (resolved: AutoFitResolved) => React.ReactNode;
};

export const AutoFitTextBox: React.FC<Props> = ({children, style, ...options}) => {
  const resolved = resolveAutoFitText(options);
  return <div style={style}>{children(resolved)}</div>;
};
