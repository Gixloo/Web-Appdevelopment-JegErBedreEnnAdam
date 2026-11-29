// «Versus»-klippet (1080 × 1920, 16,3 s) fra skjermbildene til TikTok-reklamen (scripts/ad/tiktok/capture.mjs).
//   node scripts/ad/versus/render.mjs <skjermbilder> <ut-mappe> [--audio=lyd.mp4] [--preview]
// Uten --audio: stum video, så lyden legges på i TikTok (samme lyd som referansen, klippene følger den).
import { createRequire } from 'node:module';
import { execSync, spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const require = createRequire(import.meta.url);
let pw;
try {
  pw = require('playwright');
} catch {
  pw = require(execSync('npm root -g').toString().trim() + '/playwright');
}
const [shotsDir, outDir] = process.argv.slice(2);
if (!shotsDir || !outDir) throw new Error('Bruk: node scripts/ad/versus/render.mjs <skjermbilder> <ut-mappe> [--audio=fil]');
const arg = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);
const preview = process.argv.includes('--preview');
const FPS = preview ? 10 : 30;
const DURATION = 16.3;
const DIR = 'scripts/ad/versus';
const stage = resolve(outDir, 'stage');
rmSync(stage, { recursive: true, force: true });
mkdirSync(`${stage}/fonts`, { recursive: true });
for (const f of ['stage.html', 'stage.js']) cpSync(`${DIR}/${f}`, `${stage}/${f}`);
cpSync('public/favicon.svg', `${stage}/logo.svg`);
cpSync('node_modules/@fontsource/space-grotesk/files/space-grotesk-latin-700-normal.woff2', `${stage}/fonts/sg-700.woff2`);
cpSync('node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2', `${stage}/fonts/inter.woff2`);
cpSync(shotsDir, `${stage}/shots`, { recursive: true });
writeFileSync(`${stage}/shots.js`, `window.shots = ${readFileSync(`${shotsDir}/shots.json`, 'utf8')};`);

const frames = resolve(outDir, 'frames');
rmSync(frames, { recursive: true, force: true });
mkdirSync(frames, { recursive: true });
const browser = await pw.chromium.launch();
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(`file://${stage}/stage.html`);
await page.evaluate(() => window.ready);
const total = Math.ceil(DURATION * FPS);
for (let i = 0; i < total; i++) {
  await page.evaluate((t) => window.renderAt(t), i / FPS);
  await page.screenshot({ path: `${frames}/${String(i).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 92 });
}
await browser.close();
if (errors.length) throw new Error('Feil i scenen: ' + errors.join('; '));
const ff = (args) => {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: 'inherit' });
  if (r.status !== 0) throw new Error('ffmpeg feilet');
};
const video = ['-framerate', String(FPS), '-i', `${frames}/%05d.jpg`];
const enc = ['-c:v', 'libx264', '-preset', preview ? 'veryfast' : 'slow', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart'];
ff([...video, ...enc, '-an', `${outDir}/repgrade-versus.mp4`]);
const audio = arg('audio');
if (audio)
  ff([
    ...video,
    '-i',
    audio,
    '-map',
    '0:v',
    '-map',
    '1:a',
    ...enc,
    '-c:a',
    'aac',
    '-b:a',
    '160k',
    '-shortest',
    `${outDir}/repgrade-versus-with-sound.mp4`,
  ]);
console.log(`✓ ${outDir}/repgrade-versus.mp4${audio ? ' og repgrade-versus-with-sound.mp4' : ''}`);
