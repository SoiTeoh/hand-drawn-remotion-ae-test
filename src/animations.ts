import {interpolate, spring} from 'remotion';

export const fadeIn = (frame: number, fps: number, delayFrames = 0, durationFrames = 12) =>
  interpolate(frame, [delayFrames, delayFrames + durationFrames], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

export const popIn = (frame: number, fps: number, delayFrames = 0) =>
  spring({
    fps,
    frame: Math.max(0, frame - delayFrames),
    config: {
      damping: 12,
      mass: 0.5,
      stiffness: 180,
    },
  });

export const sweepProgress = (frame: number, delayFrames = 0, durationFrames = 18) =>
  interpolate(frame, [delayFrames, delayFrames + durationFrames], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

export const drawProgress = (frame: number, delayFrames = 0, durationFrames = 24) =>
  interpolate(frame, [delayFrames, delayFrames + durationFrames], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

export const slowZoomScale = (frame: number, durationInFrames: number) =>
  interpolate(frame, [0, Math.max(1, durationInFrames)], [1, 1.035], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
