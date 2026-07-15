import {resolveLockedQuoteMetrics} from './lockedTextLayout';
import {QuoteSegment, SceneWithFrames} from './types';

export type Quote01Metrics = {
  groupTop: number;
  groupHeight: number;
  compact: boolean;
  panel: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  sourceLabel: {
    x: number;
    y: number;
    width: number;
    fontSize: number;
    lineHeight: number;
  };
  quoteLabel: {
    x: number;
    y: number;
    width: number;
    height: number;
    fontSize: number;
    lineHeight: number;
  };
  quoteMark: {
    x: number;
    y: number;
    fontSize: number;
  };
  bodyBox: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  paragraphTop: number;
  textHeight: number;
  fontSize: number;
  lineHeight: number;
  lines: QuoteSegment[][];
  estimatedLines: number;
  rawCharCount: number;
  takeaway: {
    x: number;
    y: number;
    width: number;
    fontSize: number;
    lineHeight: number;
    height: number;
    lines: string[];
  };
  decor: {
    underlineY: number;
    scribbleY: number;
  };
};

export const getQuote01Metrics = (scene: SceneWithFrames): Quote01Metrics =>
  resolveLockedQuoteMetrics({
    scene,
    defaultKeyPoint: '本段重点：空，不是没有。',
  });
