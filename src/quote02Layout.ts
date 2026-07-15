import {resolveLockedQuoteMetrics} from './lockedTextLayout';
import {SceneWithFrames} from './types';
import {Quote01Metrics} from './quote01Layout';

export const getQuote02Metrics = (scene: SceneWithFrames): Quote01Metrics =>
  resolveLockedQuoteMetrics({
    scene,
    defaultKeyPoint: '本段重点：没有独立存在的东西。',
  });
