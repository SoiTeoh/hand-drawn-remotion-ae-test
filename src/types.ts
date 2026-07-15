export type BackgroundKind = 'chalkboard' | 'paper';
export type LayoutKind =
  | 'center_title'
  | 'quote_with_highlight'
  | 'quote_with_segments'
  | 'commentary'
  | 'summary_locked'
  | 'handwritten_summary'
  | 'ending';

export type AnnotationType =
  | 'arrow'
  | 'underline'
  | 'circle'
  | 'note'
  | 'burst'
  | 'bubble'
  | 'mark'
  | 'scribble'
  | 'bracket';

export type QuoteSegment = {
  id?: string;
  text: string;
  style?: 'highlight' | 'highlight_circle' | 'highlight_underline';
};

export type StyleMode =
  | 'experimental_full'
  | 'production_minimal'
  | 'locked_production';

export type NarrationSegment = {
  id: string;
  sceneId: string;
  start: number;
  duration: number;
  text: string;
  audioUrl?: string;
  localAudioSrc?: string;
  audioDuration?: number;
};

export type NarrationFullTrack = {
  id: string;
  start: number;
  text: string;
  audioUrl?: string;
  localAudioSrc?: string;
  audioDuration?: number;
};

export type Narration = {
  enabled: boolean;
  mode: 'scene_locked' | 'full_track';
  voice?: string;
  speakingRate?: string;
  segments?: NarrationSegment[];
  fullTrack?: NarrationFullTrack;
  sceneCues?: Array<Record<string, unknown>>;
};

export type InputData = {
  template: string;
  version: string;
  styleMode?: StyleMode;
  book?: Record<string, unknown>;
  timing?: Record<string, unknown>;
  content?: Record<string, unknown>;
  renderRules?: Record<string, unknown>;
  video: {
    width: number;
    height: number;
    fps: number;
    duration?: number;
    backgroundDefault?: BackgroundKind;
    debug?: boolean;
  };
  style: {
    mode?: string;
    backgroundMode?: string;
    fontFamily?: string;
    titleColor?: string;
    subtitleColor?: string;
    textColor?: string;
    noteColor?: string;
    sourceColor?: string;
    ctaColor?: string;
    chalkColor?: string;
    redPenColor?: string;
    highlightColor?: string;
    annotationColor?: string;
    decorationColor?: string;
    paperColor?: string;
    chalkboardColor?: string;
    enableGrain?: boolean;
    enableJitter?: boolean;
    fixedDecorations?: boolean;
    autoFitText?: boolean;
  };
  assets: {
    fonts?: {
      handwriting?: string;
    };
    textures?: Partial<Record<BackgroundKind, string>>;
  };
  narration?: Narration;
  scenes: Scene[];
};

export type Scene = {
  id: string;
  duration: number;
  layout: LayoutKind;
  sceneType?: 'hook' | 'quote' | 'commentary' | 'summary' | 'ending';
  background?: BackgroundKind;
  debug?: boolean;
  overflowWarning?: string;
  title?: string;
  titleLines?: string[];
  subtitle?: string;
  quote?: string;
  quoteLines?: Array<string | QuoteSegment[]>;
  highlight?: string[];
  points?: string[];
  keyPoint?: string;
  note?: string;
  body?: string;
  bodyShort?: string;
  label?: string;
  sourceLabel?: string;
  cta?: string;
  ctaSegments?: QuoteSegment[];
  animation?: Record<string, string>;
  annotations?: Annotation[];
  visual?: {
    background?: BackgroundKind;
    titleColor?: string;
    subtitleColor?: string;
    textColor?: string;
    noteColor?: string;
    sourceColor?: string;
    ctaColor?: string;
    highlightColor?: string;
    annotationColor?: string;
    decorationColor?: string;
    paperColor?: string;
    chalkboardColor?: string;
  };
};

export type Annotation = {
  id: string;
  type: AnnotationType;
  asset?: string;
  color?: string;
  assetColor?: string;
  slot?: string;
  attach?: 'right' | 'left' | 'above' | 'below';
  anchor?: 'title';
  position?: string;
  delay?: number;
  duration?: number;
  targetId?: string;
  targetText?: string;
  text?: string;
  offset?: {
    x?: number;
    y?: number;
  };
  scale?: number;
};

export type SceneWithFrames = Scene & {
  durationFrames: number;
  startFrame: number;
};

export type PreparedVideo = InputData & {
  totalDurationInFrames: number;
  scenesWithFrames: SceneWithFrames[];
  assetStatus: {
    fonts: {
      handwriting: boolean;
    };
    textures: Record<BackgroundKind, boolean>;
  };
};

export type TextRect = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export const TITLE_RECT_KEY = '@title';
export const SUBTITLE_RECT_KEY = '@subtitle';
export const BODY_RECT_KEY = '@body';

export type LayoutRect = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type LayoutRegions = {
  titleBox: LayoutRect;
  quoteBox?: LayoutRect;
  bodyBox: LayoutRect;
  noteBox: LayoutRect;
  sideDecorBox: LayoutRect;
  bottomDecorBox: LayoutRect;
};
