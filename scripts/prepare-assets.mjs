import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import {spawnSync} from 'child_process';

const root = process.cwd();
const sourceDir = path.join(root, 'assets');
const targetDir = path.join(root, 'public', 'assets');
const rendersDir = path.join(root, 'renders');
const generatedDir = path.join(root, 'src', 'generated');
const generatedFile = path.join(generatedDir, 'video-data.ts');
const generatedHanddrawnAssetsFile = path.join(generatedDir, 'handdrawn-assets.ts');
const publicAssetsDir = path.join(root, 'public', 'assets');
const publicHanddrawnDir = path.join(publicAssetsDir, 'handdrawn');
const publicNarrationDir = path.join(publicAssetsDir, 'narration');
const handdrawnManifestPath = path.join(root, 'public', 'assets', 'handdrawn', 'manifest.json');
const bundledFfprobePath = path.join(
  root,
  'node_modules',
  '@remotion',
  'compositor-win32-x64-msvc',
  'ffprobe.exe',
);
const bundledFfmpegPath = path.join(
  root,
  'node_modules',
  '@remotion',
  'compositor-win32-x64-msvc',
  'ffmpeg.exe',
);
const envInput = process.env.HANDDRAWN_INPUT;
const inputCandidates = [
  ...(envInput ? [envInput] : []),
  'input-handdrawn-mvp-v1.2.json',
  'input-handdrawn-mvp-v1.1.json',
  'input-handdrawn-mvp.json',
];

const copyRecursive = (source, target) => {
  const stat = fs.statSync(source);

  if (stat.isDirectory()) {
    fs.mkdirSync(target, {recursive: true});
    for (const entry of fs.readdirSync(source)) {
      copyRecursive(path.join(source, entry), path.join(target, entry));
    }
    return;
  }

  fs.mkdirSync(path.dirname(target), {recursive: true});
  fs.copyFileSync(source, target);
};

fs.mkdirSync(path.join(root, 'public'), {recursive: true});
fs.mkdirSync(rendersDir, {recursive: true});

if (fs.existsSync(sourceDir)) {
  copyRecursive(sourceDir, targetDir);
  console.log('Prepared assets into public/assets');
} else if (fs.existsSync(publicAssetsDir) && fs.existsSync(publicHanddrawnDir) && fs.existsSync(handdrawnManifestPath)) {
  console.log('Using existing public/assets and handdrawn manifest');
} else {
  console.log('No root assets directory found, using runtime fallbacks where needed');
}

const inputPath = inputCandidates
  .map((file) => path.join(root, file))
  .find((file) => fs.existsSync(file));

if (!inputPath) {
  throw new Error(
    `No supported handdrawn input JSON found${envInput ? ` for HANDDRAWN_INPUT=${envInput}` : ''}`,
  );
}

const raw = fs.readFileSync(inputPath, 'utf8');
const input = JSON.parse(raw);
console.log(`Using input: ${path.basename(inputPath)}`);

if (input.template !== 'handdrawn_book_video') {
  throw new Error(`Unsupported template: ${input.template}`);
}

const cacheNarrationAssets = async (narration) => {
  if (!narration || narration.enabled !== true) {
    return narration;
  }

  fs.mkdirSync(publicNarrationDir, {recursive: true});

  const hashAudioUrl = (audioUrl) =>
    crypto.createHash('sha1').update(String(audioUrl ?? '')).digest('hex').slice(0, 8);

  const runMediaTool = (toolPath, args) => {
    if (process.platform === 'win32') {
      return spawnSync(
        'powershell.exe',
        [
          '-NoProfile',
          '-Command',
          `& '${toolPath}' ${args.map((arg) => `'${String(arg).replace(/'/g, "''")}'`).join(' ')}`,
        ],
        {
          cwd: root,
          encoding: 'utf8',
        },
      );
    }

    return spawnSync(toolPath, args, {
      cwd: root,
      encoding: 'utf8',
    });
  };

  const getAudioDuration = (audioPath) => {
    const probe = runMediaTool(
      fs.existsSync(bundledFfprobePath) ? bundledFfprobePath : 'ffprobe',
      ['-v', 'error', '-show_entries', 'format=duration', '-of', 'json', audioPath],
    );

    if (probe.status !== 0) {
      console.warn(
        `[narration] failed to probe duration for ${path.basename(audioPath)}: ${probe.stderr || probe.stdout || `exit ${probe.status}`}`,
      );
      return undefined;
    }

    try {
      const parsed = JSON.parse(probe.stdout);
      const duration = Number(parsed?.format?.duration);
      return Number.isFinite(duration) ? duration : undefined;
    } catch (error) {
      console.warn(
        `[narration] failed to parse duration for ${path.basename(audioPath)}: ${error instanceof Error ? error.message : String(error)}`,
      );
      return undefined;
    }
  };

  const warnDurationMismatch = ({
    localDuration,
    expectedDuration,
    label,
  }) => {
    if (typeof localDuration !== 'number' || typeof expectedDuration !== 'number') {
      return false;
    }

    const delta = Math.abs(localDuration - expectedDuration);
    if (delta > 1.5) {
      console.warn(
        `[narration] local ${label} duration mismatch: local=${localDuration.toFixed(2)}s, json=${expectedDuration.toFixed(2)}s`,
      );
      return true;
    }

    return false;
  };

  const detectTrailingSilence = ({
    audioPath,
    minimumSilenceSeconds = 1.2,
    expectedDuration,
  }) => {
    const ffmpegPath = fs.existsSync(bundledFfmpegPath) ? bundledFfmpegPath : 'ffmpeg';
    const detect = runMediaTool(ffmpegPath, [
      '-hide_banner',
      '-i',
      audioPath,
      '-af',
      `silencedetect=noise=-35dB:d=${minimumSilenceSeconds}`,
      '-vn',
      '-sn',
      '-dn',
      '-f',
      'null',
      '-',
    ]);

    if (detect.status !== 0) {
      console.warn(
        `[narration] failed to detect trailing silence for ${path.basename(audioPath)}: ${detect.stderr || detect.stdout || `exit ${detect.status}`}`,
      );
      return null;
    }

    const output = `${detect.stdout ?? ''}\n${detect.stderr ?? ''}`;
    const starts = [...output.matchAll(/silence_start:\s*([0-9.]+)/g)].map((match) => Number(match[1]));
    const ends = [...output.matchAll(/silence_end:\s*([0-9.]+)\s*\|\s*silence_duration:\s*([0-9.]+)/g)].map((match) => ({
      end: Number(match[1]),
      duration: Number(match[2]),
    }));

    if (starts.length === 0 || ends.length === 0) {
      return null;
    }

    const rawDuration = getAudioDuration(audioPath) ?? expectedDuration;
    if (typeof rawDuration !== 'number') {
      return null;
    }

    const tail = ends[ends.length - 1];
    const speechEnd = starts[starts.length - 1];
    if (
      !Number.isFinite(tail.end) ||
      !Number.isFinite(tail.duration) ||
      !Number.isFinite(speechEnd)
    ) {
      return null;
    }

    if (tail.duration <= minimumSilenceSeconds || rawDuration - tail.end > 0.35) {
      return null;
    }

    return {
      rawDuration,
      speechEnd,
      trailingSilenceDuration: rawDuration - speechEnd,
      silenceEnd: tail.end,
    };
  };

  const trimTrailingSilence = ({
    rawAudioPath,
    trimmedAudioPath,
    keepTailSeconds = 1,
    expectedDuration,
  }) => {
    const trailingSilence = detectTrailingSilence({
      audioPath: rawAudioPath,
      minimumSilenceSeconds: 1.2,
      expectedDuration,
    });

    if (!trailingSilence) {
      return null;
    }

    const targetDuration = Math.min(
      trailingSilence.rawDuration,
      trailingSilence.speechEnd + keepTailSeconds,
    );

    if (trailingSilence.rawDuration - targetDuration < 0.35) {
      return null;
    }

    const ffmpegPath = fs.existsSync(bundledFfmpegPath) ? bundledFfmpegPath : 'ffmpeg';
    const trim = runMediaTool(ffmpegPath, [
      '-y',
      '-hide_banner',
      '-i',
      rawAudioPath,
      '-t',
      targetDuration.toFixed(3),
      '-codec:a',
      'libmp3lame',
      '-q:a',
      '2',
      trimmedAudioPath,
    ]);

    if (trim.status !== 0 || !fs.existsSync(trimmedAudioPath)) {
      console.warn(
        `[narration] failed to trim trailing silence for ${path.basename(rawAudioPath)}: ${trim.stderr || trim.stdout || `exit ${trim.status}`}`,
      );
      return null;
    }

    const trimmedDuration = getAudioDuration(trimmedAudioPath);
    console.log(
      `[narration] trimmed ${path.basename(rawAudioPath)} -> ${path.basename(trimmedAudioPath)} raw=${trailingSilence.rawDuration.toFixed(2)}s speechEnd=${trailingSilence.speechEnd.toFixed(2)}s trimmed=${typeof trimmedDuration === 'number' ? trimmedDuration.toFixed(2) : targetDuration.toFixed(2)}s`,
    );

    return {
      rawDuration: trailingSilence.rawDuration,
      speechEnd: trailingSilence.speechEnd,
      trimmedDuration: trimmedDuration ?? targetDuration,
      localAudioSrc: `assets/narration/${path.basename(trimmedAudioPath)}`,
    };
  };

  const cacheAudioFile = async ({id, audioUrl, localFileName}) => {
    const localFilePath = path.join(publicNarrationDir, localFileName);
    const localAudioSrc = `assets/narration/${localFileName}`;

    if (fs.existsSync(localFilePath)) {
      return localAudioSrc;
    }

    if (!audioUrl) {
      console.warn(`[narration] ${id} has no audioUrl`);
      return undefined;
    }

    try {
      const response = await fetch(audioUrl);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const arrayBuffer = await response.arrayBuffer();
      fs.writeFileSync(localFilePath, Buffer.from(arrayBuffer));
      console.log(`[narration] cached ${id} -> ${localAudioSrc}`);
      return localAudioSrc;
    } catch (error) {
      console.warn(
        `[narration] failed to cache ${id}, keeping audioUrl fallback: ${error instanceof Error ? error.message : String(error)}`,
      );
      return undefined;
    }
  };

  const cacheAudioFileWithValidation = async ({
    id,
    audioUrl,
    localFileName,
    expectedDuration,
  }) => {
    const localFilePath = path.join(publicNarrationDir, localFileName);

    let localAudioSrc = await cacheAudioFile({id, audioUrl, localFileName});
    if (!localAudioSrc || !fs.existsSync(localFilePath)) {
      return localAudioSrc;
    }

    const localDuration = getAudioDuration(localFilePath);
    if (
      warnDurationMismatch({
        localDuration,
        expectedDuration,
        label: localFileName,
      })
    ) {
      fs.rmSync(localFilePath, {force: true});
      localAudioSrc = await cacheAudioFile({id, audioUrl, localFileName});

      if (localAudioSrc && fs.existsSync(localFilePath)) {
        const refreshedDuration = getAudioDuration(localFilePath);
        warnDurationMismatch({
          localDuration: refreshedDuration,
          expectedDuration,
          label: localFileName,
        });
      }
    }

    return localAudioSrc;
  };

  if (narration.mode === 'full_track') {
    if (!narration.fullTrack) {
      console.warn('[narration] full_track mode missing fullTrack payload');
      return narration;
    }

    const nextFullTrack = {...narration.fullTrack};
    const baseName = `nar_full_${hashAudioUrl(narration.fullTrack.audioUrl)}`;
    const localAudioSrc = await cacheAudioFileWithValidation({
      id: narration.fullTrack.id ?? 'nar_full',
      audioUrl: narration.fullTrack.audioUrl,
      localFileName: `${baseName}.mp3`,
      expectedDuration: narration.fullTrack.audioDuration,
    });

    if (localAudioSrc) {
      nextFullTrack.localAudioSrc = localAudioSrc;

      const rawAudioPath = path.join(publicNarrationDir, `${baseName}.mp3`);
      const trimmedAudioPath = path.join(publicNarrationDir, `${baseName}_trimmed.mp3`);
      const trimResult = trimTrailingSilence({
        rawAudioPath,
        trimmedAudioPath,
        keepTailSeconds: 1,
        expectedDuration: narration.fullTrack.audioDuration,
      });

      if (trimResult?.localAudioSrc) {
        nextFullTrack.localAudioSrc = trimResult.localAudioSrc;
      }
    }

    return {
      ...narration,
      fullTrack: nextFullTrack,
    };
  }

  if (!Array.isArray(narration.segments)) {
    return narration;
  }

  const nextSegments = [];
  for (const segment of narration.segments) {
    const nextSegment = {...segment};
    const localAudioSrc = await cacheAudioFile({
      id: segment.id,
      audioUrl: segment.audioUrl,
      localFileName: `${segment.id}.mp3`,
    });

    if (localAudioSrc) {
      nextSegment.localAudioSrc = localAudioSrc;
    }

    nextSegments.push(nextSegment);
  }

  return {
    ...narration,
    segments: nextSegments,
  };
};

const resolveAsset = (assetPath) => {
  if (!assetPath) {
    return false;
  }

  const normalized = assetPath.replace(/^\/+/, '').replaceAll('/', path.sep);
  return fs.existsSync(path.join(root, normalized)) || fs.existsSync(path.join(root, 'public', normalized));
};

const replaceColorAttributes = (svg) =>
  svg.replace(/\s(fill|stroke)="([^"]+)"/g, (match, attribute, value) => {
    const normalized = value.trim().toLowerCase();
    if (
      normalized === 'none' ||
      normalized === 'transparent' ||
      normalized === 'currentcolor' ||
      normalized.startsWith('url(')
    ) {
      return match;
    }

    return ` ${attribute}="currentColor"`;
  });

const replaceStyleColorAttributes = (svg) =>
  svg.replace(/\sstyle="([^"]*)"/g, (match, styleValue) => {
    const normalized = styleValue
      .replace(/(fill|stroke)\s*:\s*(?!none|transparent|currentColor|url\()[^;"]+/gi, '$1:currentColor');
    return ` style="${normalized}"`;
  });

const addDrawAttrs = (svg) =>
  svg.replace(/<(path|line|polyline|polygon|ellipse|circle|rect)\b([^>]*)>/g, (match, tag, attrs) => {
    const withMarker = /\bdata-handdrawn-shape=/.test(attrs)
      ? attrs
      : `${attrs} data-handdrawn-shape="1"`;
    const withPathLength = /\bpathLength=/.test(withMarker)
      ? withMarker
      : `${withMarker} pathLength="1"`;
    return `<${tag}${withPathLength}>`;
  });

const normalizeSvgMarkup = (svg, drawOnReady) => {
  const compact = svg
    .replace(/<\?xml[\s\S]*?\?>/g, '')
    .replace(/<!DOCTYPE[\s\S]*?>/g, '')
    .replace(/<!--([\s\S]*?)-->/g, '')
    .trim();
  const colorized = replaceStyleColorAttributes(replaceColorAttributes(compact));
  const drawable = drawOnReady ? addDrawAttrs(colorized) : colorized;

  return drawable.replace(/<svg\b([^>]*)>/i, (match, attrs) => {
    let normalizedAttrs = attrs
      .replace(/\swidth="[^"]*"/gi, '')
      .replace(/\sheight="[^"]*"/gi, '');

    if (!/\bpreserveAspectRatio=/.test(normalizedAttrs)) {
      normalizedAttrs += ' preserveAspectRatio="xMidYMid meet"';
    }

    if (!/\bstyle=/.test(normalizedAttrs)) {
      normalizedAttrs += ' style="width:100%;height:100%;overflow:visible;"';
    }

    const drawStyle = drawOnReady
      ? '<style>[data-handdrawn-shape="1"]{stroke-dasharray:1;stroke-dashoffset:calc(1 - var(--handdrawn-progress, 1));}</style>'
      : '';

    return `<svg${normalizedAttrs}>${drawStyle}`;
  });
};

const parseViewBox = (svg) => {
  const match = svg.match(/viewBox="([^"]+)"/i);
  return match?.[1] ?? null;
};

const weightedCharWidth = (char) => {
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

const estimateLineCount = (text, fontSize, width) => {
  const lines = String(text ?? '').split('\n');
  let total = 0;

  for (const line of lines) {
    const weighted = Array.from(line).reduce((sum, char) => sum + weightedCharWidth(char), 0);
    const estimatedWidth = weighted * fontSize;
    total += Math.max(1, Math.ceil(estimatedWidth / Math.max(1, width)));
  }

  return total;
};

const resolveOverflowWarning = ({
  text,
  box,
  maxLines,
  fontSizeRange,
  lineHeightRange = {max: 1.38, min: 1.18},
}) => {
  const content = String(text ?? '');

  for (let fontSize = fontSizeRange.max; fontSize >= fontSizeRange.min; fontSize -= 2) {
    const ratioProgress =
      fontSizeRange.max === fontSizeRange.min
        ? 0
        : (fontSizeRange.max - fontSize) / (fontSizeRange.max - fontSizeRange.min);
    const lineHeight =
      lineHeightRange.max -
      (lineHeightRange.max - lineHeightRange.min) * Math.min(1, Math.max(0, ratioProgress));
    const lineCount = estimateLineCount(content, fontSize, box.width);
    const textHeight = lineCount * fontSize * lineHeight;

    if (lineCount <= maxLines && textHeight <= box.height) {
      return undefined;
    }
  }

  const finalLineCount = estimateLineCount(content, fontSizeRange.min, box.width);
  return `overflow: ${finalLineCount} lines exceeds limit ${maxLines}`;
};

const collectLockedTextWarnings = ({sceneId, sceneType, text, box, maxLines, fontSizeRange, warnAtLength}) => {
  const warnings = [];
  const content = String(text ?? '').trim();

  if (!content) {
    return warnings;
  }

  const estimatedLines = estimateLineCount(content, fontSizeRange.max, box.width);

  if (typeof warnAtLength === 'number' && Array.from(content).length > warnAtLength) {
    warnings.push(`${sceneId} text too long`);
  }

  if (estimatedLines > maxLines) {
    warnings.push(`${sceneId} estimated lines > ${sceneType}MaxLines`);
  }

  return warnings;
};

const wrapSegmentsToLines = (segments, maxWeightedChars = 18) => {
  const lines = [];
  let currentLine = [];
  let currentWeight = 0;

  for (const segment of segments ?? []) {
    const segmentWeight = Array.from(segment.text ?? '').reduce(
      (sum, char) => sum + weightedCharWidth(char),
      0,
    );

    if (currentLine.length > 0 && currentWeight + segmentWeight > maxWeightedChars) {
      lines.push(currentLine);
      currentLine = [];
      currentWeight = 0;
    }

    currentLine.push({
      id: segment.id,
      text: segment.text,
      style: String(segment.style ?? '').startsWith('highlight') ? 'highlight' : undefined,
    });
    currentWeight += segmentWeight;
  }

  if (currentLine.length > 0) {
    lines.push(currentLine);
  }

  return lines;
};

const buildLockedScenes = (input) => {
  const fixed = input.assets?.fixed ?? {};
  const durations = input.renderRules?.lockedDurations ?? {};
  const quotes = input.content?.quotes ?? [];
  const summary = input.content?.summary ?? {};
  const ending = input.content?.ending ?? {};
  const lockedVisuals = {
    hook: {
      background: 'paper',
      titleColor: '#2B2925',
      subtitleColor: '#5F5145',
      textColor: '#2F2D29',
      sourceColor: '#B54747',
      decorationColor: '#E53935',
    },
    quote: {
      background: 'paper',
      textColor: '#222222',
      titleColor: '#222222',
      sourceColor: '#B54747',
      highlightColor: '#FFE66D',
      annotationColor: '#E53935',
    },
    commentary: {
      background: 'chalkboard',
      titleColor: '#F5F1E8',
      textColor: '#F5F1E8',
      noteColor: '#F5F1E8',
      decorationColor: '#FFFFFF',
      chalkboardColor: '#26231F',
    },
    summary: {
      background: 'paper',
      titleColor: '#222222',
      textColor: '#222222',
      noteColor: '#333333',
      decorationColor: '#999999',
    },
    ending: {
      background: 'paper',
      titleColor: '#222222',
      subtitleColor: '#444444',
      textColor: '#222222',
      ctaColor: '#E53935',
      annotationColor: '#E53935',
    },
  };
  const quoteBox = {width: 860, height: 620};
  const commentaryBox = {width: 820, height: 700};
  const summaryBox = {width: 780, height: 260};
  const hookTitle = input.content?.hook?.title ?? '';
  const hookTitleLines =
    input.content?.hook?.titleLines?.length
      ? input.content.hook.titleLines
      : hookTitle === '一个空碗，真的什么都没有吗？'
        ? ['一个空碗，真的', '什么都没有吗？']
        : [hookTitle];
  const hookSourceLabel =
    input.content?.hook?.sourceLabel ??
    (input.book?.name && input.book?.chapter
      ? `${input.book.name}｜${input.book.chapter}`
      : input.book?.name ?? '');

  const fixedScribble = (id, asset, color, position) =>
    asset
      ? [
          {
            id,
            type: 'scribble',
            asset,
            color,
            position,
            scale: 0.95,
            delay: 0.4,
            duration: 1.2,
          },
        ]
      : [];

  const buildQuoteScene = (quote, index) => ({
    id: `quote_${String(index + 1).padStart(2, '0')}`,
    sceneType: 'quote',
    duration: durations[`quote_${String(index + 1).padStart(2, '0')}`] ?? input.timing?.quote ?? 15,
    layout: 'quote_with_segments',
    background: lockedVisuals.quote.background,
    title: quote.title,
    sourceLabel: quote.sourceLabel,
    keyPoint:
      quote.keyPoint ??
      (index === 1 ? '本段重点：没有独立存在的东西。' : undefined),
    quote: quote.text,
    quoteLines: wrapSegmentsToLines(quote.segments, 17),
    annotations:
      index === 0
        ? (quote.annotations ?? []).map((annotation) => {
            if (annotation.id === 'circle_empty_bowl') {
              return {
                ...annotation,
                delay: 3.5,
                scale: 1.25,
              };
            }

            if (annotation.id === 'underline_look_deeper') {
              return {
                ...annotation,
                delay: 3.8,
                scale: 1.08,
              };
            }

            if (annotation.id === 'underline_depend_water') {
              return {
                ...annotation,
                delay: 4.2,
                scale: 1.08,
              };
            }

            return annotation;
          })
        : index === 1
          ? (quote.annotations ?? []).map((annotation) => {
              if (annotation.id === 'underline_dependent_arising') {
                return {
                  ...annotation,
                  delay: 3.5,
                  scale: 1.08,
                };
              }

              if (annotation.id === 'circle_not_independent') {
                return {
                  ...annotation,
                  delay: 4.0,
                  scale: 1.22,
                };
              }

              if (annotation.id === 'underline_mutual_dependence') {
                return {
                  ...annotation,
                  delay: 4.4,
                  scale: 1.08,
                };
              }

              return annotation;
            })
          : quote.annotations ?? [],
    visual: lockedVisuals.quote,
    overflowWarning: resolveOverflowWarning({
      text: quote.text,
      box: quoteBox,
      maxLines: input.renderRules?.quoteMaxLines ?? 6,
      fontSizeRange: {max: 74, min: 50},
    }),
    textWarnings: collectLockedTextWarnings({
      sceneId: `quote_${String(index + 1).padStart(2, '0')}`,
      sceneType: 'quote',
      text: quote.text,
      box: quoteBox,
      maxLines: input.renderRules?.quoteMaxLines ?? 6,
      fontSizeRange: {max: 74, min: 50},
      warnAtLength: 90,
    }),
  });

  const buildCommentaryScene = (quote, index) => ({
    id: `commentary_${String(index + 1).padStart(2, '0')}`,
    sceneType: 'commentary',
    duration:
      durations[`commentary_${String(index + 1).padStart(2, '0')}`] ??
      input.timing?.commentary ??
      18,
    layout: 'commentary',
    background: lockedVisuals.commentary.background,
    title: quote.commentary?.title,
    note: quote.commentary?.text,
    keyPoint:
      quote.commentary?.keyPoint ??
      (index === 1 ? '\u4e07\u7269\u4e0d\u662f\u5b64\u7acb\u7684\u3002' : undefined),
    annotations: [],
    visual:
      index === 0
        ? {
            ...lockedVisuals.commentary,
            background: 'paper',
            paperColor: '#F6EFE3',
            titleColor: '#2B2925',
            textColor: '#2F2D29',
            noteColor: '#B54747',
            decorationColor: '#E53935',
          }
        : index === 1
          ? {
              ...lockedVisuals.commentary,
              background: 'paper',
              paperColor: '#F6EFE3',
              titleColor: '#2B2925',
              textColor: '#2F2D29',
              noteColor: '#B54747',
              decorationColor: '#E53935',
            }
        : lockedVisuals.commentary,
    overflowWarning: resolveOverflowWarning({
      text: quote.commentary?.text,
      box: commentaryBox,
      maxLines: input.renderRules?.commentaryMaxLines ?? 7,
      fontSizeRange: {max: 60, min: 42},
    }),
    textWarnings: collectLockedTextWarnings({
      sceneId: `commentary_${String(index + 1).padStart(2, '0')}`,
      sceneType: 'commentary',
      text: quote.commentary?.text,
      box: commentaryBox,
      maxLines: input.renderRules?.commentaryMaxLines ?? 7,
      fontSizeRange: {max: 60, min: 42},
      warnAtLength: 100,
    }),
  });

  return [
    {
      id: 'hook',
      sceneType: 'hook',
      duration: durations.hook ?? input.timing?.hook ?? 5,
      layout: 'center_title',
      background: lockedVisuals.hook.background,
      title: hookTitle,
      titleLines: hookTitleLines,
      subtitle: input.content?.hook?.subtitle,
      sourceLabel: hookSourceLabel,
      annotations: [],
      visual: lockedVisuals.hook,
    },
    ...quotes.flatMap((quote, index) => [buildQuoteScene(quote, index), buildCommentaryScene(quote, index)]),
    {
      id: 'summary',
      sceneType: 'summary',
      duration: durations.summary ?? input.timing?.summary ?? 10,
      layout: 'summary_locked',
      background: lockedVisuals.summary.background,
      title: summary.title,
      points: summary.points ?? [
        '空，不是什么都没有',
        '一只碗，也依赖水、火、空气与许多条件',
        '看见互依，才真正看见存在',
      ],
      note: summary.note,
      keyPoint: summary.keyPoint ?? summary.note ?? '一物中，有万物。',
      annotations: [],
      visual: lockedVisuals.summary,
      overflowWarning: resolveOverflowWarning({
        text: summary.note ?? summary.keyPoint ?? '一物中，有万物。',
        box: summaryBox,
        maxLines: 4,
        fontSizeRange: {max: 56, min: 40},
      }),
    },
    {
      id: 'ending',
      sceneType: 'ending',
      duration: durations.ending ?? input.timing?.ending ?? 5,
      layout: 'ending',
      background: lockedVisuals.ending.background,
      label: ending.label ?? '读到这里',
      title: ending.title ?? '一只空碗里，\n也有整个世界',
      body: ending.body,
      bodyShort: ending.bodyShort,
      cta: ending.cta ?? '收藏这页，\n下次继续读《佛陀传》',
      ctaSegments: undefined,
      visual: lockedVisuals.ending,
      annotations: [],
    },
  ];
};

let cursor = 0;
const isLockedProduction = input.styleMode === 'locked_production' && !input.scenes;
const normalizedNarration = await cacheNarrationAssets(input.narration);

const normalizedInput = {
  ...input,
  styleMode: input.styleMode ?? input.style?.mode ?? 'experimental_full',
  video: {
    backgroundDefault: 'chalkboard',
    ...input.video,
  },
  style: {
    ...input.style,
  },
  assets: {
    fonts: {
      handwriting: '/assets/fonts/handwriting.ttf',
      ...input.assets?.fonts,
    },
    textures: {
      chalkboard: '/assets/textures/chalkboard.png',
      paper: '/assets/textures/paper.png',
      ...input.assets?.textures,
    },
  },
  narration: normalizedNarration,
  scenes: isLockedProduction ? buildLockedScenes(input) : input.scenes,
};

for (const scene of normalizedInput.scenes ?? []) {
  for (const warning of scene.textWarnings ?? []) {
    console.warn(warning);
  }
}

const scenesWithFrames = normalizedInput.scenes.map((scene) => {
  const durationFrames = Math.max(1, Math.round(scene.duration * normalizedInput.video.fps));
  const prepared = {
    ...scene,
    durationFrames,
    startFrame: cursor,
  };
  cursor += durationFrames;
  return prepared;
});

if (normalizedInput.styleMode === 'locked_production') {
  console.log('Locked production visual debug:');
  for (const scene of normalizedInput.scenes) {
    console.log(
      JSON.stringify(
        {
          id: scene.id,
          sceneType: scene.sceneType ?? scene.layout,
          resolvedBackground: scene.visual?.background ?? scene.background,
          resolvedTitleColor: scene.visual?.titleColor ?? null,
          resolvedTextColor: scene.visual?.textColor ?? scene.visual?.noteColor ?? null,
          resolvedSourceColor: scene.visual?.sourceColor ?? null,
          resolvedCtaColor: scene.visual?.ctaColor ?? null,
        },
        null,
        2,
      ),
    );
  }
}

const preparedVideo = {
  ...normalizedInput,
  scenesWithFrames,
  totalDurationInFrames: cursor,
  assetStatus: {
    fonts: {
      handwriting: resolveAsset(normalizedInput.assets?.fonts?.handwriting),
    },
    textures: {
      chalkboard: resolveAsset(normalizedInput.assets?.textures?.chalkboard),
      paper: resolveAsset(normalizedInput.assets?.textures?.paper),
    },
  },
};

fs.mkdirSync(generatedDir, {recursive: true});
fs.writeFileSync(
  generatedFile,
  `import {PreparedVideo} from '../types';\n\nexport const preparedVideo: PreparedVideo = ${JSON.stringify(preparedVideo, null, 2)};\n`,
);
console.log('Generated src/generated/video-data.ts');

const handdrawnManifest = fs.existsSync(handdrawnManifestPath)
  ? JSON.parse(fs.readFileSync(handdrawnManifestPath, 'utf8'))
  : {version: 1, items: []};

const handdrawnAssets = (handdrawnManifest.items ?? [])
  .map((item) => {
    const assetFile = path.join(root, 'public', item.path.replace(/^\/+/, '').replaceAll('/', path.sep));
    if (!fs.existsSync(assetFile)) {
      return null;
    }

    const svgRaw = fs.readFileSync(assetFile, 'utf8');
    return {
      id: path.basename(item.path, path.extname(item.path)),
      ...item,
      viewBox: parseViewBox(svgRaw),
      svgMarkup: normalizeSvgMarkup(svgRaw, Boolean(item.drawOnReady)),
    };
  })
  .filter(Boolean);

fs.writeFileSync(
  generatedHanddrawnAssetsFile,
  `export type GeneratedHanddrawnAsset = {
  geometry?: {
    defaultSize?: {
      width: number;
      height: number;
    };
    visualCenter?: {
      x: number;
      y: number;
    };
    hotspot?: {
      tip?: {
        x: number;
        y: number;
      };
      tail?: {
        x: number;
        y: number;
      };
    };
    contentBox?: {
      x: number;
      y: number;
      width: number;
      height: number;
    };
    defaultOpacity?: number;
    role?: string;
  };
  id: string;
  type: string;
  mode: 'stroke' | 'sticker';
  path: string;
  sourceCategory: string;
  recommendedUse: string;
  hasAttributionText: boolean;
  drawOnReady: boolean;
  viewBox: string | null;
  svgMarkup: string;
};

export const handdrawnAssets: GeneratedHanddrawnAsset[] = ${JSON.stringify(handdrawnAssets, null, 2)};
`,
);
console.log('Generated src/generated/handdrawn-assets.ts');
