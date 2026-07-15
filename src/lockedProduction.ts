import {defaultPalette} from './styles';
import {BackgroundKind, PreparedVideo, SceneWithFrames} from './types';

export type LockedVisualTheme = {
  background: BackgroundKind;
  titleColor: string;
  subtitleColor?: string;
  textColor: string;
  noteColor?: string;
  sourceColor?: string;
  ctaColor?: string;
  highlightColor: string;
  annotationColor?: string;
  decorationColor?: string;
  paperColor?: string;
  chalkboardColor?: string;
};

export type ResolvedPalette = typeof defaultPalette & {
  subtitleColor?: string;
  noteColor?: string;
  sourceColor?: string;
  ctaColor?: string;
  annotationColor?: string;
  decorationColor?: string;
  paperColor?: string;
  chalkboardColor?: string;
};

const LOCKED_THEME_BY_SCENE_TYPE: Record<
  NonNullable<SceneWithFrames['sceneType']>,
  LockedVisualTheme
> = {
  hook: {
    background: 'chalkboard',
    titleColor: '#F5F1E8',
    subtitleColor: '#F5F1E8',
    textColor: '#F5F1E8',
    highlightColor: '#FFE66D',
    decorationColor: '#FFFFFF',
    annotationColor: '#FFFFFF',
  },
  quote: {
    background: 'paper',
    titleColor: '#222222',
    textColor: '#222222',
    sourceColor: '#B54747',
    highlightColor: '#FFE66D',
    annotationColor: '#E53935',
    decorationColor: '#E53935',
  },
  commentary: {
    background: 'chalkboard',
    titleColor: '#F5F1E8',
    textColor: '#F5F1E8',
    noteColor: '#F5F1E8',
    highlightColor: '#FFE66D',
    decorationColor: '#FFFFFF',
    annotationColor: '#FFFFFF',
    chalkboardColor: '#26231F',
  },
  summary: {
    background: 'paper',
    titleColor: '#222222',
    textColor: '#222222',
    noteColor: '#333333',
    highlightColor: '#FFE66D',
    decorationColor: '#999999',
    annotationColor: '#E53935',
  },
  ending: {
    background: 'paper',
    titleColor: '#222222',
    subtitleColor: '#444444',
    textColor: '#222222',
    ctaColor: '#E53935',
    highlightColor: '#FFE66D',
    annotationColor: '#E53935',
    decorationColor: '#E53935',
  },
};

export const isLockedProduction = (video: PreparedVideo) =>
  video.styleMode === 'locked_production';

export const getResolvedBackground = (
  scene: SceneWithFrames,
  video: PreparedVideo,
): BackgroundKind => {
  if (isLockedProduction(video) && scene.sceneType) {
    return (
      scene.visual?.background ?? LOCKED_THEME_BY_SCENE_TYPE[scene.sceneType].background
    );
  }

  return scene.background ?? video.video.backgroundDefault ?? 'paper';
};

export const getResolvedPalette = (
  scene: SceneWithFrames,
  video: PreparedVideo,
): ResolvedPalette => {
  const base = {...defaultPalette, ...video.style};

  if (!isLockedProduction(video) || !scene.sceneType) {
    return base;
  }

  const locked = LOCKED_THEME_BY_SCENE_TYPE[scene.sceneType];
  return {
    ...base,
    titleColor: scene.visual?.titleColor ?? locked.titleColor,
    subtitleColor: scene.visual?.subtitleColor ?? locked.subtitleColor ?? locked.textColor,
    textColor: scene.visual?.textColor ?? locked.textColor,
    noteColor: scene.visual?.noteColor ?? locked.noteColor ?? locked.textColor,
    sourceColor: scene.visual?.sourceColor ?? locked.sourceColor ?? locked.textColor,
    ctaColor: scene.visual?.ctaColor ?? locked.ctaColor ?? locked.textColor,
    highlightColor: scene.visual?.highlightColor ?? locked.highlightColor,
    annotationColor:
      scene.visual?.annotationColor ?? locked.annotationColor ?? base.redPenColor,
    decorationColor:
      scene.visual?.decorationColor ?? locked.decorationColor ?? base.chalkColor,
    paperColor: scene.visual?.paperColor ?? locked.paperColor ?? base.paperColor,
    chalkboardColor:
      scene.visual?.chalkboardColor ?? locked.chalkboardColor ?? base.chalkboardColor,
  };
};
