// Round 10 — owner-made ChatGPT creatives (competitor-style posters) prepared for Meta:
//   1. R10-09: the owner's new editorial base photo with the approved 3000–10000$ copy
//      (his own text version still said $1 000–5 000);
//   2. R10-08: the red/white poster had a blank bottom quarter, so its content is centred;
//   3. every 9:16 creative gets a 4:5 feed version (whole poster on a blurred copy of itself),
//      so the feed crop never cuts the headline or the salary.
import { mkdir, readdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../../..');
process.env.FONTCONFIG_FILE = path.join(root, 'creative', 'fonts', 'fonts.conf');
const { default: sharp } = await import('sharp');

const W = 941;
const H = 1672;
const FEED_H = Math.round(W * 5 / 4); // 1176
const PINK = '#E8135F';
const INK = '#171217';
const FONT = 'Oswald';
const CONDENSE = 0.86;

const dir = path.join(root, 'creative_prototypes', 'round-10');
const tall = path.join(dir, '9x16');
const feed = path.join(dir, '4x5');
await mkdir(feed, { recursive: true });

const textTag = (text, x, y, size, fill, anchor = 'start', extra = '') =>
  `<text x="${x}" y="${y}" text-anchor="${anchor}" font-family="${FONT}" font-weight="700" font-size="${size}" fill="${fill}" ${extra}>${text}</text>`;

const widthCache = new Map();
async function naturalWidth(text) {
  if (widthCache.has(text)) return widthCache.get(text);
  const probe = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="3000" height="220"><rect width="3000" height="220" fill="#fff"/>${textTag(text, 10, 160, 100, '#000')}</svg>`);
  const { info } = await sharp(probe).trim().toBuffer({ resolveWithObject: true });
  widthCache.set(text, info.width);
  return info.width;
}
if (await naturalWidth('ЗАРАБАТЫВАЙ') > 700) throw new Error('Oswald not resolved');

async function block(lines, { x, y, gap = 10, ruleAfter = -1 }) {
  let cursor = y;
  const parts = [];
  for (const [i, l] of lines.entries()) {
    const plain = l.text.replace(/<[^>]+>/g, '');
    const size = Math.min(l.max, Math.floor((l.width * 100) / (await naturalWidth(plain) * CONDENSE)));
    cursor += size;
    parts.push(`<g transform="translate(${x} ${cursor}) scale(${CONDENSE} 1)">${textTag(l.text, 0, 0, size, l.fill)}</g>`);
    cursor += gap;
    if (i === ruleAfter) {
      cursor += 14;
      parts.push(`<rect x="${x}" y="${cursor}" width="100" height="4" fill="${PINK}"/>`);
      cursor += 30;
    }
  }
  return { svg: parts.join('\n'), bottom: cursor };
}

// Faint dollar sign, as the owner asked on 2026-09-18.
const usd = (n) => `<tspan font-size="70%" fill-opacity=".3" dy="-0.2em">$</tspan><tspan dy="0.2em">${n}</tspan>`;

// R10-09: free column on the base photo is x 48–400, y 245–760 (hair from x≈430, arm/brush below y≈760).
async function editorialRecord() {
  const base = '/Users/mac/Downloads/ChatGPT Image 18 вер. 2026 р., 12_30_45.png';
  const col = 350;
  const head = await block([
    { text: 'САМАЯ БОЛЬШАЯ', width: col, max: 72, fill: INK },
    { text: 'ЗП НАШЕЙ МОДЕЛИ', width: col, max: 72, fill: INK },
    { text: usd('27 000+'), width: col, max: 150, fill: PINK },
    { text: `З/П ОТ ${usd('3000')} ДО ${usd('10000')}`, width: col, max: 62, fill: INK },
    { text: 'В МЕСЯЦ И БОЛЬШЕ', width: Math.round(col * 0.8), max: 52, fill: PINK },
  ], { x: 48, y: 262, ruleAfter: 2 });
  const brand = `<rect x="48" y="150" width="7" height="86" fill="${PINK}"/>
    ${textTag('EUROPE', 70, 194, 42, INK)}${textTag('AGENCY', 70, 232, 42, PINK)}`;
  const note = ['Результат зависит от работы', 'и индивидуальных показателей.'].map((t, i) =>
    `<text x="48" y="${head.bottom + 24 + i * 25}" font-family="${FONT}" font-weight="500" font-size="20" fill="${INK}" fill-opacity=".7">${t}</text>`).join('');
  const overlay = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${brand}${head.svg}${note}</svg>`);
  return sharp(base).composite([{ input: overlay }]).png({ compressionLevel: 9 }).toBuffer();
}

// R10-08: content ends at y≈1262, the rest is blank white. Centre the content band vertically.
async function centreRedWhite(file) {
  const band = await sharp(file).extract({ left: 0, top: 0, width: W, height: 1262 }).png().toBuffer();
  const top = Math.round((H - 1262) / 2);
  return sharp({ create: { width: W, height: H, channels: 3, background: '#ffffff' } })
    .composite([{ input: band, left: 0, top }]).png({ compressionLevel: 9 }).toBuffer();
}

// 4:5 feed version: the whole 9:16 poster, scaled to the feed height, over a blurred, darkened copy.
async function feedVersion(buffer, content = { top: 0, height: H }) {
  const src = await sharp(buffer).extract({ left: 0, top: content.top, width: W, height: content.height }).png().toBuffer();
  const scale = FEED_H / content.height;
  const w = Math.round(W * scale);
  const fg = await sharp(src).resize(w, FEED_H).png().toBuffer();
  const bg = await sharp(src).resize(W, FEED_H, { fit: 'cover' }).blur(40).modulate({ brightness: 0.55 }).png().toBuffer();
  return sharp(bg).composite([{ input: fg, left: Math.round((W - w) / 2), top: 0 }]).png({ compressionLevel: 9 }).toBuffer();
}

await sharp(await editorialRecord()).toFile(path.join(tall, 'R10-09-editorial-record.png'));
const redWhite = path.join(tall, 'R10-08-red-white.png');
const redWhiteSource = path.join(dir, 'source', 'R10-08-red-white-original.png');
await mkdir(path.dirname(redWhiteSource), { recursive: true });
try { readFileSync(redWhiteSource); } catch { await writeFile(redWhiteSource, readFileSync(redWhite)); }
await sharp(await centreRedWhite(redWhiteSource)).toFile(redWhite);

const manifest = [];
for (const name of (await readdir(tall)).filter((f) => f.endsWith('.png')).sort()) {
  const file = path.join(tall, name);
  const meta = await sharp(file).metadata();
  if (meta.width !== W || meta.height !== H) throw new Error(`${name}: ${meta.width}x${meta.height}`);
  const content = name.startsWith('R10-08') ? { top: Math.round((H - 1262) / 2), height: 1262 } : undefined;
  const out = path.join(feed, name);
  await sharp(await feedVersion(readFileSync(file), content)).toFile(out);
  manifest.push({
    id: name.slice(0, 6),
    name: name.replace(/\.png$/, ''),
    tall: `9x16/${name}`,
    feed: `4x5/${name}`,
    sha256_tall: createHash('sha256').update(readFileSync(file)).digest('hex'),
    sha256_feed: createHash('sha256').update(readFileSync(out)).digest('hex'),
  });
  console.log('ready', name);
}
await writeFile(path.join(dir, 'manifest.json'), JSON.stringify(manifest, null, 2));

// Review sheet: 9:16 row on top, 4:5 row below.
const tw = 180;
const comps = [];
for (const [i, m] of manifest.entries()) {
  comps.push({ input: await sharp(path.join(dir, m.tall)).resize(tw, Math.round(tw * H / W)).toBuffer(), left: 10 + i * (tw + 10), top: 10 });
  comps.push({ input: await sharp(path.join(dir, m.feed)).resize(tw, Math.round(tw * 5 / 4)).toBuffer(), left: 10 + i * (tw + 10), top: 20 + Math.round(tw * H / W) });
}
await sharp({ create: { width: 10 + manifest.length * (tw + 10), height: 30 + Math.round(tw * H / W) + Math.round(tw * 5 / 4), channels: 3, background: '#1b1b1f' } })
  .composite(comps).jpeg({ quality: 86 }).toFile(path.join(dir, 'contact-sheet.jpg'));
console.log('contact sheet ready');
