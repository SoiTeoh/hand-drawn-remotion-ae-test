import React, {useRef} from 'react';
import {AbsoluteFill, Sequence} from 'remotion';
import {AnnotationLayer} from './annotations';
import {Background} from './Background';
import {FixedDecorLayer} from './FixedDecorLayer';
import {useHandwritingFont} from './font';
import {getResolvedBackground} from './lockedProduction';
import {NarrationLayer} from './NarrationLayer';
import {
  CenterTitleLayout,
  CommentaryLayout,
  EndingLayout,
  HandwrittenSummaryLayout,
  HookLockedLayout,
  LockedSummaryLayout,
  QuoteWithSegmentsLayout,
} from './layouts';
import {isLockedProduction} from './lockedProduction';
import {
  BackgroundKind,
  LayoutKind,
  PreparedVideo,
  SceneWithFrames,
  TextRect,
} from './types';

type Props = {
  video: PreparedVideo;
};

const SceneRenderer: React.FC<{scene: SceneWithFrames; video: PreparedVideo}> = ({
  scene,
  video,
}) => {
  const fontFamily = useHandwritingFont();
  const textRectsRef = useRef<Record<string, TextRect>>({});
  const registerTextRect = (key: string, rect: TextRect) => {
    if (!textRectsRef.current[key]) {
      textRectsRef.current[key] = rect;
    }
  };
  const background = getResolvedBackground(scene, video);

  return (
    <AbsoluteFill>
      <Background background={background} video={video} scene={scene} />
      <FixedDecorLayer scene={scene} video={video} />
      {isLockedProduction(video) && scene.sceneType === 'hook' ? (
        <HookLockedLayout
          scene={scene}
          video={video}
          fontFamily={fontFamily}
          registerTextRect={registerTextRect}
        />
      ) : null}
      {scene.layout === 'center_title' ? (
        isLockedProduction(video) && scene.sceneType === 'hook' ? null : (
        <CenterTitleLayout
          scene={scene}
          video={video}
          fontFamily={fontFamily}
          registerTextRect={registerTextRect}
        />
        )
      ) : null}
      {scene.layout === 'quote_with_highlight' || scene.layout === 'quote_with_segments' ? (
        <QuoteWithSegmentsLayout
          scene={scene}
          video={video}
          fontFamily={fontFamily}
          registerTextRect={registerTextRect}
        />
      ) : null}
      {scene.layout === 'commentary' ? (
        <CommentaryLayout
          scene={scene}
          video={video}
          fontFamily={fontFamily}
          registerTextRect={registerTextRect}
        />
      ) : null}
      {scene.layout === 'handwritten_summary' ? (
        <HandwrittenSummaryLayout
          scene={scene}
          video={video}
          fontFamily={fontFamily}
          registerTextRect={registerTextRect}
        />
      ) : null}
      {scene.layout === 'summary_locked' ? (
        <LockedSummaryLayout
          scene={scene}
          video={video}
          fontFamily={fontFamily}
          registerTextRect={registerTextRect}
        />
      ) : null}
      {scene.layout === 'ending' ? (
        <EndingLayout
          scene={scene}
          video={video}
          fontFamily={fontFamily}
          registerTextRect={registerTextRect}
        />
      ) : null}
      <AnnotationLayer
        scene={scene}
        annotations={scene.annotations}
        video={video}
        background={background as BackgroundKind}
        layout={scene.layout as LayoutKind}
        textRects={textRectsRef.current}
      />
    </AbsoluteFill>
  );
};

export const HanddrawnVideo: React.FC<Props> = ({video}) => {
  return (
    <AbsoluteFill>
      <NarrationLayer narration={video.narration} />
      {video.scenesWithFrames.map((scene) => (
        <Sequence
          key={scene.id}
          from={scene.startFrame}
          durationInFrames={scene.durationFrames}
        >
          <SceneRenderer scene={scene} video={video} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
