// Round 11 v2 — rebuild the five posters Meta rejected (02..06) on Round 08 photo plates.
// Renders poster-round-11-v2.html with headless Chrome, then makes the 4:5 feed version,
// a contact sheet and a manifest. Usage: node src/render-round-11-v2.mjs [02 03 ...]
import { execFile } from 'node:child_process';
import { mkdir, readFile, writeFile, rm } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { promisify } from 'node:util';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const run = promisify(execFile);
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../../..');
const { default: sharp } = await import('sharp');

const W = 941, H = 1672, FEED_H = Math.round(W * 5 / 4);
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const HTML = pathToFileURL(path.join(here, 'poster-round-11-v2.html')).href;
const FONTS = pathToFileURL(path.join(process.env.HOME, 'Library', 'Fonts')).href;
const PLATES = pathToFileURL(path.join(root, 'creative_prototypes')).href;

const NAMES = {
  '02': 'R11-02-v2-pink-checklist',
  '03': 'R11-03-v2-pink-no-experience',
  '04': 'R11-04-v2-pink-record',
  '05': 'R11-05-v2-pink-side-panel',
  '06': 'R11-06-v2-red-icons',
};

const out = path.join(root, 'creative_prototypes', 'round-11', 'v2');
await mkdir(path.join(out, '9x16'), { recursive: true });
await mkdir(path.join(out, '4x5'), { recursive: true });

const wanted = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(NAMES);

async function shoot(v, file) {
  const url = `${HTML}?v=${v}&fonts=${encodeURIComponent(FONTS)}&plates=${encodeURIComponent(PLATES)}`;
  await rm(file, { force: true });
  await run(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--allow-file-access-from-files',
    `--window-size=${W},${H}`, '--force-device-scale-factor=1', '--virtual-time-budget=8000',
    `--screenshot=${file}`, url]);
  const meta = await sharp(file).metadata();
  if (meta.width !== W || meta.height !== H) throw new Error(`${v}: rendered ${meta.width}x${meta.height}`);
}

// 4:5 feed version: whole poster over a blurred, darkened copy of itself (same as Round 10/11).
async function feed(buf) {
  const scale = FEED_H / H;
  const w = Math.round(W * scale);
  const fg = await sharp(buf).resize(w, FEED_H).png().toBuffer();
  const bg = await sharp(buf).resize(W, FEED_H, { fit: 'cover' }).blur(40).modulate({ brightness: 0.55 }).png().toBuffer();
  return sharp(bg).composite([{ input: fg, left: Math.round((W - w) / 2), top: 0 }]).png({ compressionLevel: 9 }).toBuffer();
}

const manifest = [];
for (const v of wanted) {
  const name = NAMES[v];
  const tall = path.join(out, '9x16', `${name}.png`);
  await shoot(v, tall);
  const feedFile = path.join(out, '4x5', `${name}.png`);
  await sharp(await feed(await readFile(tall))).toFile(feedFile);
  manifest.push({
    id: `R11-${v}`,
    name,
    tall: `9x16/${name}.png`,
    feed: `4x5/${name}.png`,
    sha256_tall: createHash('sha256').update(await readFile(tall)).digest('hex'),
    sha256_feed: createHash('sha256').update(await readFile(feedFile)).digest('hex'),
  });
  console.log('ready', name);
}
await writeFile(path.join(out, 'manifest.json'), JSON.stringify(manifest, null, 2));

const tw = 300, comps = [];
for (const [i, m] of manifest.entries()) {
  comps.push({ input: await sharp(path.join(out, m.tall)).resize(tw, Math.round(tw * H / W)).toBuffer(), left: 10 + i * (tw + 10), top: 10 });
}
await sharp({ create: { width: 10 + manifest.length * (tw + 10), height: 20 + Math.round(tw * H / W), channels: 3, background: '#1b1b1f' } })
  .composite(comps).jpeg({ quality: 88 }).toFile(path.join(out, 'contact-sheet.jpg'));
console.log('contact sheet ready');
