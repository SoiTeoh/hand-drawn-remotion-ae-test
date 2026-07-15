import fs from 'fs';
import path from 'path';
import {spawnSync} from 'child_process';

const root = process.cwd();
const tests = [
  'test-inputs/input-cn-short.json',
  'test-inputs/input-cn-medium.json',
  'test-inputs/input-cn-long.json',
  'test-inputs/input-short.json',
  'test-inputs/input-medium.json',
  'test-inputs/input-long.json',
  'test-inputs/input-no-ending.json',
  'test-inputs/input-more-annotations.json',
];

const outputDir = path.join(root, 'renders', 'tests');
fs.mkdirSync(outputDir, {recursive: true});

const run = (command, env) => {
  const result = spawnSync('cmd.exe', ['/c', command], {
    cwd: root,
    env: {
      ...process.env,
      ...env,
    },
    stdio: 'inherit',
  });

  if (result.status !== 0) {
    throw new Error(`Command failed: ${command}`);
  }
};

for (const input of tests) {
  const outputName = `${path.basename(input, '.json')}.mp4`;
  const outputPath = path.join('renders', 'tests', outputName);
  console.log(`\n=== Rendering ${input} -> ${outputPath} ===`);

  run('node scripts/prepare-assets.mjs', {
    HANDDRAWN_INPUT: input,
  });

  run(
    `node_modules\\.bin\\remotion.cmd render src/index.ts HanddrawnBookVideo ${outputPath} --overwrite`,
    {
      HANDDRAWN_INPUT: input,
    },
  );
}
