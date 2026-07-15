import React from 'react';
import {
  Audio,
  interpolate,
  Sequence,
  staticFile,
  useVideoConfig,
} from 'remotion';
import {Narration, NarrationFullTrack, NarrationSegment} from './types';

type Props = {
  narration?: Narration;
};

const loggedSegments = new Set<string>();
const FADE_IN_SECONDS = 0.1;
const FADE_OUT_SECONDS = 0.14;
const SHORT_AUDIO_WARNING_THRESHOLD = 0.5;
const MIN_FULL_TRACK_SECONDS = 82;
const MAX_VIDEO_SECONDS = 86;

const getFadeFrames = (durationInFrames: number, fps: number) => {
  const fadeInFrames = Math.max(
    1,
    Math.min(
      Math.round(FADE_IN_SECONDS * fps),
      Math.max(1, Math.floor(durationInFrames / 3)),
    ),
  );
  const fadeOutFrames = Math.max(
    1,
    Math.min(
      Math.round(FADE_OUT_SECONDS * fps),
      Math.max(1, Math.floor(durationInFrames / 3)),
    ),
  );

  return {fadeInFrames, fadeOutFrames};
};

const getVolumeEnvelope = ({
  frame,
  durationInFrames,
  fadeInFrames,
  fadeOutFrames,
}: {
  frame: number;
  durationInFrames: number;
  fadeInFrames: number;
  fadeOutFrames: number;
}) => {
  const fadeIn = interpolate(frame, [0, fadeInFrames], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const fadeOut = interpolate(
    frame,
    [durationInFrames - fadeOutFrames, durationInFrames],
    [1, 0],
    {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    },
  );

  return fadeIn * fadeOut;
};

const resolveNarrationSrc = ({
  localAudioSrc,
  audioUrl,
}: {
  localAudioSrc?: string;
  audioUrl?: string;
}) => {
  if (localAudioSrc) {
    return staticFile(localAudioSrc);
  }

  return audioUrl ?? null;
};

const logSceneLockedNarration = (segment: NarrationSegment, finalSrc: string | null) => {
  if (loggedSegments.has(segment.id)) {
    return;
  }

  loggedSegments.add(segment.id);
  console.log(
    '[narration]',
    JSON.stringify(
      {
        mode: 'scene_locked',
        id: segment.id,
        sceneId: segment.sceneId,
        start: segment.start,
        duration: segment.duration,
        audioDuration: segment.audioDuration ?? null,
        textEmpty: !String(segment.text ?? '').trim(),
        hasAudioUrl: Boolean(segment.audioUrl),
        hasLocalAudioSrc: Boolean(segment.localAudioSrc),
        finalSrcType: segment.localAudioSrc
          ? 'localAudioSrc'
          : segment.audioUrl
            ? 'audioUrl'
            : 'none',
        finalSrc,
        fadeInSeconds: FADE_IN_SECONDS,
        fadeOutSeconds: FADE_OUT_SECONDS,
      },
      null,
      2,
    ),
  );

  if (!String(segment.text ?? '').trim() && finalSrc) {
    console.warn(`[narration] narration text is empty for ${segment.id}`);
  }

  if (
    typeof segment.audioDuration === 'number' &&
    segment.audioDuration > segment.duration + 0.3
  ) {
    console.warn(
      `[narration] ${segment.id} audioDuration (${segment.audioDuration}) exceeds scene duration (${segment.duration})`,
    );
  }

  if (
    typeof segment.audioDuration === 'number' &&
    segment.audioDuration < segment.duration - SHORT_AUDIO_WARNING_THRESHOLD
  ) {
    console.warn(
      `[narration] ${segment.id} audioDuration (${segment.audioDuration}) is shorter than scene duration (${segment.duration})`,
    );
  }

  if (!finalSrc) {
    console.warn(`[narration] missing audio source for ${segment.id}`);
  }
};

const logFullTrackNarration = (fullTrack: NarrationFullTrack, finalSrc: string | null) => {
  if (loggedSegments.has(fullTrack.id)) {
    return;
  }

  loggedSegments.add(fullTrack.id);
  console.log(
    '[narration]',
    JSON.stringify(
      {
        mode: 'full_track',
        id: fullTrack.id,
        start: fullTrack.start,
        audioDuration: fullTrack.audioDuration ?? null,
        textEmpty: !String(fullTrack.text ?? '').trim(),
        hasAudioUrl: Boolean(fullTrack.audioUrl),
        hasLocalAudioSrc: Boolean(fullTrack.localAudioSrc),
        finalSrcType: fullTrack.localAudioSrc
          ? 'localAudioSrc'
          : fullTrack.audioUrl
            ? 'audioUrl'
            : 'none',
        finalSrc,
        fadeInSeconds: FADE_IN_SECONDS,
        fadeOutSeconds: FADE_OUT_SECONDS,
      },
      null,
      2,
    ),
  );

  if (!String(fullTrack.text ?? '').trim() && finalSrc) {
    console.warn(`[narration] narration text is empty for ${fullTrack.id}`);
  }

  if (
    typeof fullTrack.audioDuration === 'number' &&
    fullTrack.audioDuration < MIN_FULL_TRACK_SECONDS
  ) {
    console.warn(
      `[narration] ${fullTrack.id} full_track audio is shorter than target. audioDuration=${fullTrack.audioDuration}, target=${MIN_FULL_TRACK_SECONDS}s`,
    );
  }

  if (
    typeof fullTrack.audioDuration === 'number' &&
    fullTrack.audioDuration > MAX_VIDEO_SECONDS
  ) {
    console.warn(
      `[narration] ${fullTrack.id} audioDuration (${fullTrack.audioDuration}) exceeds video duration (${MAX_VIDEO_SECONDS}s)`,
    );
  }

  if (!finalSrc) {
    console.warn(`[narration] missing audio source for ${fullTrack.id}`);
  }
};

export const NarrationLayer: React.FC<Props> = ({narration}) => {
  const {fps, durationInFrames: videoDurationInFrames} = useVideoConfig();

  if (!narration || narration.enabled !== true) {
    return null;
  }

  if (narration.mode === 'full_track') {
    const fullTrack = narration.fullTrack;

    if (!fullTrack) {
      console.warn('[narration] full_track mode missing fullTrack payload');
      return null;
    }

    const finalSrc = resolveNarrationSrc(fullTrack);
    logFullTrackNarration(fullTrack, finalSrc);

    if (!finalSrc) {
      return null;
    }

    const from = Math.max(0, Math.round(fullTrack.start * fps));
    const preferredDurationInFrames =
      typeof fullTrack.audioDuration === 'number'
        ? Math.round(fullTrack.audioDuration * fps)
        : videoDurationInFrames - from;
    const durationInFrames = Math.max(
      1,
      Math.min(videoDurationInFrames - from, preferredDurationInFrames),
    );
    const {fadeInFrames, fadeOutFrames} = getFadeFrames(durationInFrames, fps);

    return (
      <Sequence key={fullTrack.id} from={from} durationInFrames={durationInFrames}>
        <Audio
          src={finalSrc}
          volume={(frame) =>
            getVolumeEnvelope({
              frame,
              durationInFrames,
              fadeInFrames,
              fadeOutFrames,
            })
          }
        />
      </Sequence>
    );
  }

  if (!Array.isArray(narration.segments)) {
    return null;
  }

  return (
    <>
      {narration.segments.map((segment) => {
        const finalSrc = resolveNarrationSrc(segment);
        const durationInFrames = Math.max(1, Math.round(segment.duration * fps));
        const {fadeInFrames, fadeOutFrames} = getFadeFrames(durationInFrames, fps);

        logSceneLockedNarration(segment, finalSrc);

        if (!finalSrc) {
          return null;
        }

        return (
          <Sequence
            key={segment.id}
            from={Math.round(segment.start * fps)}
            durationInFrames={durationInFrames}
          >
            <Audio
              src={finalSrc}
              volume={(frame) =>
                getVolumeEnvelope({
                  frame,
                  durationInFrames,
                  fadeInFrames,
                  fadeOutFrames,
                })
              }
            />
          </Sequence>
        );
      })}
    </>
  );
};
