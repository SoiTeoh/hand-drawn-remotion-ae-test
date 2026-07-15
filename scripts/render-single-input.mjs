import {spawnSync} from 'child_process';
import fs from 'fs';
import path from 'path';

const [, , inputFile, outputFile, framesArg] = process.argv;

if (!inputFile || !outputFile) {
  throw new Error('Usage: node scripts/render-single-input.mjs <input-json> <output-mp4>');
}

const root = process.cwd();
const outputDir = path.dirname(path.join(root, outputFile));
fs.mkdirSync(outputDir, {recursive: true});

const run = (command) => {
  const result = spawnSync('cmd.exe', ['/c', command], {
    cwd: root,
    env: {
      ...process.env,
      HANDDRAWN_INPUT: inputFile,
    },
    stdio: 'inherit',
  });

  if (result.status !== 0) {
    throw new Error(`Command failed: ${command}`);
  }
};

run('node scripts/prepare-assets.mjs');
const frameOption = framesArg ? ` ${framesArg}` : '';
run(
  `node_modules\\.bin\\remotion.cmd render src/index.ts HanddrawnBookVideo ${outputFile} --overwrite${frameOption}`,
);
