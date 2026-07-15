# Hand Drawn Remotion Book Video Project

This project generates vertical book-note videos using Remotion.

## Main workflow

Coze generates JSON.
The local project or VPS receives JSON.
Remotion renders MP4.
Coze downloads or continues processing the video.

## Current priority

Do not recreate After Effects templates.

Focus on one template first:

- handdrawn_book_video
- chalkboard / paper handwritten style
- quote_with_segments
- targetId-bound annotations
- SVG asset manifest
- stable local render

## Skills

Use the remotion skill when working on:

- Remotion components
- Composition setup
- render scripts
- input props
- scene duration
- animation timing
- static assets
- video output

Use the svg-hand-drawn-preview skill when working on:

- SVG inspection
- SVG cleanup
- hand-drawn asset classification
- stroke vs sticker
- manifest.json
- SVG preview

## Important rules

- Do not hardcode book-note text in components.
- Read content from JSON props.
- Do not hardcode annotation coordinates if targetId binding is available.
- underline and circle should bind to targetId text spans.
- arrow, note, burst can use position + offset + scale.
- Keep animations deterministic.
- Do not use Math.random during render.
- Keep npm run render:handdrawn working.
- Do not build the VPS API until local rendering is stable.