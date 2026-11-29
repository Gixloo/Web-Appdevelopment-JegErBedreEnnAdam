// Lager TikTok-reklamen (1080 × 1920) fra skjermbildene (capture.mjs) og voiceoveren.
//   npm run build && node scripts/ad/tiktok/capture.mjs <skjermbilder>
//   node scripts/ad/tiktok/render.mjs <skjermbilder> <ut-mappe> [--preview] [--from=sek --to=sek]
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
if (!shotsDir || !outDir) throw new Error('Bruk: node scripts/ad/tiktok/render.mjs <skjermbilder> <ut-mappe>');
const arg = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=')[1];
const preview = process.argv.includes('--preview');
const FPS = preview ? 10 : 30;
const DIR = 'scripts/ad/tiktok';
const audio = `${DIR}/voiceover.mp3`;
const DURATION = Number(execSync(`ffprobe -v error -show_entries format=duration -of csv=p=0 "${audio}"`).toString()) + 0.3;
const FROM = Number(arg('from') ?? 0);
const TO = Number(arg('to') ?? DURATION);

const stage = resolve(outDir, 'stage');
rmSync(stage, { recursive: true, force: true });
mkdirSync(`${stage}/fonts`, { recursive: true });
for (const f of ['stage.html', 'stage.js']) cpSync(`${DIR}/${f}`, `${stage}/${f}`);
cpSync('public/favicon.svg', `${stage}/logo.svg`);
cpSync('node_modules/@fontsource/space-grotesk/files/space-grotesk-latin-700-normal.woff2', `${stage}/fonts/sg-700.woff2`);
cpSync('node_modules/@fontsource/space-grotesk/files/space-grotesk-latin-500-normal.woff2', `${stage}/fonts/sg-500.woff2`);
cpSync('node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2', `${stage}/fonts/inter.woff2`);
cpSync(shotsDir, `${stage}/shots`, { recursive: true });
writeFileSync(`${stage}/shots.js`, `window.shots = ${readFileSync(`${shotsDir}/shots.json`, 'utf8')};`);
// Ordtider: «start slutt ord(2)» → { t, w }
const words = readFileSync(`${DIR}/words.txt`, 'utf8')
  .trim()
  .split('\n')
  .map((l) => {
    const [s, , raw] = l.trim().split(/\s+/);
    return { t: Number(s), w: raw.replace(/\(\d+\)$/, ''), raw };
  });
writeFileSync(`${stage}/words.js`, `window.WORDS = ${JSON.stringify(words)};`);

const frames = resolve(outDir, 'frames');
rmSync(frames, { recursive: true, force: true });
mkdirSync(frames, { recursive: true });
const browser = await pw.chromium.launch();
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(`file://${stage}/stage.html`);
await page.evaluate(() => window.ready);
if (errors.length) throw new Error('Feil i scenen: ' + errors.join('; '));
const first = Math.floor(FROM * FPS);
const last = Math.ceil(TO * FPS);
for (let i = first; i < last; i++) {
  await page.evaluate((t) => window.renderAt(t), i / FPS);
  await page.screenshot({ path: `${frames}/${String(i - first).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 92 });
  if (i % 150 === 0) process.stdout.write(`${i}/${last} `);
}
await browser.close();
if (errors.length) throw new Error('Feil i scenen: ' + errors.join('; '));

const ff = (args) => {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: 'inherit' });
  if (r.status !== 0) throw new Error('ffmpeg feilet');
};
const out = `${outDir}/repgrade-tiktok${preview ? '-preview' : ''}.mp4`;
ff([
  '-framerate',
  String(FPS),
  '-i',
  `${frames}/%05d.jpg`,
  '-ss',
  String(FROM),
  '-i',
  audio,
  '-c:v',
  'libx264',
  '-preset',
  preview ? 'veryfast' : 'slow',
  '-crf',
  preview ? '26' : '18',
  '-pix_fmt',
  'yuv420p',
  '-c:a',
  'aac',
  '-b:a',
  '192k',
  '-shortest',
  '-movflags',
  '+faststart',
  out,
]);
console.log(`\n✓ ${out}`);
