import React from 'react';
import {Composition} from 'remotion';
import {AssetDebugPreview} from './AssetDebugPreview';
import {HanddrawnVideo} from './HanddrawnVideo';
import {loadPreparedVideo} from './loadInput';

const prepared = loadPreparedVideo();

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="HanddrawnBookVideo"
        component={HanddrawnVideo}
        durationInFrames={prepared.totalDurationInFrames}
        fps={prepared.video.fps}
        width={prepared.video.width}
        height={prepared.video.height}
        defaultProps={{video: prepared}}
      />
      <Composition
        id="AssetDebugPreview"
        component={AssetDebugPreview}
        durationInFrames={150}
        fps={30}
        width={1920}
        height={1080}
      />
    </>
  );
};
