// Round 09 — nine variants in the Round 08 "pink editorial / contact sheet" style (C06 winner).
// Deterministic: clean photographic plates from Rounds 04/06 + SVG typography via Sharp.
// 941x1672 like Round 08. Layout rules (from the QA pass on 2026-09-17):
//   - no headline text above y=245 (Stories UI / 4:5 feed crop) and none below y=1338 (Meta CTA zone);
//   - condensed heavy type close to the winner: Oswald 700 with 0.86 horizontal scale, every line
//     measured and fitted to its column so nothing covers the face;
//   - fixed brand lock-up (pink bar always left of EUROPE / AGENCY), never mirrored;
//   - pink registration crosses on the winner-plate variants, as on the Round 08 winner;
//   - income figures only from approved COPY_DRAFTS angle 5, always with the approved qualifier.
import { mkdir, writeFile } from 'node:fs/promises';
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
const PINK = '#E8135F';
const INK = '#171217';
const FONT = 'Oswald';
const CONDENSE = 0.86; // horizontal scale for headline glyphs
const TOP = 245; // first headline baseline zone starts here

const winnerPlate = path.join(root, 'creative_prototypes', 'round-04', 'bases', '02C.png');
const r06 = (id) => path.join(root, 'creative_prototypes', 'round-06', 'bases', `${id}.png`);
const projectDir = path.join(root, 'creative_prototypes', 'round-09');
const outputDir = path.join(projectDir, 'output');
await mkdir(outputDir, { recursive: true });

const defs = `<defs>
  <filter id="shadow" x="-30%" y="-30%" width="170%" height="180%">
    <feDropShadow dx="0" dy="4" stdDeviation="4" flood-color="#000" flood-opacity=".18"/>
  </filter>
</defs>`;

const textTag = (text, x, y, size, fill, anchor = 'start', extra = '') =>
  `<text x="${x}" y="${y}" text-anchor="${anchor}" font-family="${FONT}" font-weight="700" font-size="${size}" fill="${fill}" ${extra}>${text}</text>`;

// Natural width of `text` at 100px (unscaled), measured by rendering and trimming. Cached per string.
const widthCache = new Map();
async function naturalWidth(text) {
  if (widthCache.has(text)) return widthCache.get(text);
  const probe = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="3000" height="220"><rect width="3000" height="220" fill="#fff"/>${textTag(text, 10, 160, 100, '#000')}</svg>`);
  const { info } = await sharp(probe).trim().toBuffer({ resolveWithObject: true });
  widthCache.set(text, info.width);
  return info.width;
}

// Sanity check that Oswald is really in use (≈612px; the Helvetica fallback ≈785px).
{
  const w = await naturalWidth('ЗАРАБАТЫВАЙ');
  if (w > 700) throw new Error(`Oswald not resolved: ЗАРАБАТЫВАЙ measures ${w}px at 100px`);
}

// One condensed headline line whose rendered width is exactly `width` (size capped at `max`).
async function fitted(text, x, y, width, max, fill, anchor) {
  const size = Math.min(max, Math.floor((width * 100) / (await naturalWidth(text) * CONDENSE)));
  const svgText = `<g transform="translate(${x} ${y}) scale(${CONDENSE} 1)">${textTag(text, 0, 0, size, fill, anchor, 'filter="url(#shadow)"')}</g>`;
  return { svgText, size };
}

// Headline block: lines = [{ text, width, max, fill }], stacked from `y`; pink rule after index `ruleAfter`.
async function block(lines, { x, y = TOP, anchor = 'start', ruleAfter = -1, ruleWidth = 100, gap = 12 }) {
  let cursor = y;
  const parts = [];
  for (let i = 0; i < lines.length; i += 1) {
    const l = lines[i];
    const probe = await fitted(l.text, x, 0, l.width, l.max, l.fill, anchor);
    cursor += probe.size;
    parts.push((await fitted(l.text, x, cursor, l.width, l.max, l.fill, anchor)).svgText);
    cursor += gap;
    if (i === ruleAfter) {
      cursor += 14;
      parts.push(`<rect x="${anchor === 'end' ? x - ruleWidth : x}" y="${cursor}" width="${ruleWidth}" height="4" fill="${PINK}"/>`);
      cursor += 30;
    }
  }
  return { svg: parts.join('\n'), bottom: cursor };
}

// Fixed brand lock-up: pink bar, then EUROPE / AGENCY (cap ≈ 40px). `x` is the left edge, or the right
// edge when anchor is 'end'; the bar always stays left of the text.
async function wordmark(x, y, anchor = 'start') {
  const size = 42;
  const widest = Math.max(await naturalWidth('EUROPE'), await naturalWidth('AGENCY')) * size / 100;
  const left = anchor === 'end' ? x - widest - 22 : x;
  return `<rect x="${left}" y="${y - 44}" width="7" height="86" fill="${PINK}"/>
  ${textTag('EUROPE', left + 22, y, size, INK, 'start', 'letter-spacing="1"')}
  ${textTag('AGENCY', left + 22, y + 38, size, PINK, 'start', 'letter-spacing="1"')}`;
}

const DISCLAIMER = ['Результат зависит от работы', 'и индивидуальных показателей.'];
const disclaimer = (x, y, anchor = 'start') => DISCLAIMER.map((t, i) =>
  `<text x="${x}" y="${y + i * 26}" text-anchor="${anchor}" font-family="${FONT}" font-weight="500" font-size="22" fill="${INK}" fill-opacity=".72">${t}</text>`).join('\n');

const LOGO_TOP = 205; // top-right lock-up baseline when the column under the headline is busy

// Pink registration crosses, as on the Round 08 winner.
const cross = (cx, cy) => `<path d="M${cx - 18} ${cy}h36M${cx} ${cy - 18}v36" stroke="${PINK}" stroke-width="3" stroke-opacity=".9"/>`;
const crosses = (flip = false) => [cross(46, 46), cross(895, 46), cross(flip ? 36 : 905, 560), cross(flip ? 36 : 905, 1626)].join('\n');

const svg = (inner) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${defs}${inner}</svg>`);

const ORIGINAL = (width, big = 132, small = 96) => [
  { text: 'СОЗДАВАЙ', width, max: big, fill: INK },
  { text: 'КОНТЕНТ.', width, max: big, fill: PINK },
  { text: 'ЗАРАБАТЫВАЙ', width, max: small, fill: INK },
  { text: 'НА ОНЛИКЕ.', width: Math.round(width * 0.82), max: small, fill: PINK },
];
// Owner (18.09.2026): numbers are the accent, the dollar sign is barely there (small, ~30% opacity).
const usd = (n) => `<tspan font-size="70%" fill-opacity=".3" dy="-0.2em">$</tspan><tspan dy="0.2em">${n}</tspan>`;
// Justified block: every line spans the full column, the record sum is the hero, then a rule and the range.
const INCOME = (width, big = 150, line = 72) => [
  { text: 'САМАЯ БОЛЬШАЯ', width, max: line, fill: INK },
  { text: 'ЗП НАШЕЙ МОДЕЛИ', width, max: line, fill: INK },
  { text: `${usd('27 000+')}`, width, max: big, fill: PINK },
  { text: `ВЫПЛАТЫ ОТ ${usd('1 000')}`, width, max: line, fill: INK },
  { text: `ДО ${usd('5 000+')} В МЕСЯЦ.`, width, max: line, fill: PINK },
];
const INCOME_RULE = 2;

// Winner plate: face from x≈500 / y≈300, raised arm from x≈470 / y≈500, film strip from y≈770 (x<350).
const COL = 420;
const winner = async (overlay, flip = false) => {
  const base = flip ? sharp(winnerPlate).flop() : sharp(winnerPlate);
  return base.composite([{ input: svg(`${crosses(flip)}\n${overlay}`) }]).png({ compressionLevel: 9 }).toBuffer();
};

// 09-01: winner photo, hook "only a smartphone is needed" (approved angle 2).
async function v01() {
  const head = await block([
    { text: 'ДЛЯ СТАРТА', width: COL, max: 118, fill: INK },
    { text: 'НУЖЕН ТОЛЬКО', width: COL, max: 118, fill: INK },
    { text: 'СМАРТФОН.', width: COL, max: 126, fill: PINK },
    { text: 'ЗАРАБАТЫВАЙ', width: 340, max: 84, fill: INK },
    { text: 'НА ОНЛИКЕ.', width: 280, max: 84, fill: PINK },
  ], { x: 48, ruleAfter: 2 });
  return winner(`${head.svg}\n${await wordmark(48, head.bottom + 50)}`);
}

// 09-02: winner photo, hook "one shooting day per month, no experience needed" (approved angles 3 + 2).
async function v02() {
  const head = await block([
    { text: 'ОДИН СЪЁМОЧНЫЙ', width: 470, max: 118, fill: INK },
    { text: 'ДЕНЬ В МЕСЯЦ.', width: 470, max: 126, fill: PINK },
    { text: 'ОПЫТ НЕ НУЖЕН.', width: COL, max: 100, fill: INK },
  ], { x: 48, ruleAfter: 1 });
  return winner(`${head.svg}\n${await wordmark(48, head.bottom + 50)}`);
}

// 09-03: winner photo mirrored (model left, film strip right), original headline top-right.
async function v03() {
  const head = await block(ORIGINAL(COL), { x: 893, anchor: 'end', ruleAfter: 1 });
  return winner(`${head.svg}\n${await wordmark(893, LOGO_TOP, 'end')}`, true);
}

// Round 06 4:5 plate → 9:16 canvas: a tighter crop (aspect 0.8) scaled to 941×1176 sits at the bottom,
// the top band repeats the crop's top edge (a flat wall on both plates).
const PHOTO_H = Math.round((1350 / 1080) * W); // 1176
const BAND = H - PHOTO_H; // 496
async function tallPlate(file, crop) {
  return sharp(file).extract(crop).resize(W, PHOTO_H).extend({ top: BAND, extendWith: 'copy' }).png().toBuffer();
}
const CROP_02C = { left: 60, top: 130, width: 960, height: 1200 }; // model ≈1.13× larger; head top lands at y≈682
const CROP_02A = { left: 0, top: 0, width: 1080, height: 1350 };     // full plate (head is already near the top)

// 09-04: Round 06 pink studio / contact sheet (ring light, film strips), original headline in the band.
async function v04() {
  const plate = await tallPlate(r06('02C'), CROP_02C);
  const head = await block(ORIGINAL(440, 92, 68), { x: 48, ruleAfter: 1, gap: 10 }); // must end above the head (y≈663)
  const overlay = svg(`${head.svg}\n${await wordmark(893, LOGO_TOP, 'end')}`);
  return sharp(plate).composite([{ input: overlay }]).png({ compressionLevel: 9 }).toBuffer();
}

// Pink/white wall plate (Round 06 02A): the wall's pink edge is a straight diagonal (x≈640 at y=500 →
// x≈770 at y=1250 on the canvas); the copy-extension would continue it vertically, so a colour-matched
// wedge continues the slope through the band, and the grey shadow column on the left fades to white.
async function wallPlate() {
  const plate = await tallPlate(r06('02A'), CROP_02A);
  const { data, info } = await sharp(plate).raw().toBuffer({ resolveWithObject: true });
  const px = (x, y) => { const i = (y * info.width + x) * info.channels; return [data[i], data[i + 1], data[i + 2]]; };
  const isPink = ([r, g]) => r > 180 && g < 130 && r - g > 90;
  const edgeAt = (y) => { for (let x = 300; x < W; x += 1) if (isPink(px(x, y))) return x; throw new Error('no pink edge'); };
  const slope = (770 - 640) / (1250 - 500);
  const edgeTop = edgeAt(BAND + 6) - slope * 6;
  const edgeCanvasTop = edgeTop - slope * BAND;
  const [r, g, b] = px(Math.round(edgeTop) + 40, BAND + 6);
  const fixes = `
    <defs><linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#F4F3F5" stop-opacity=".92"/><stop offset=".75" stop-color="#F4F3F5" stop-opacity=".92"/>
      <stop offset="1" stop-color="#F4F3F5" stop-opacity="0"/></linearGradient></defs>
    <rect x="0" y="0" width="${Math.floor(edgeCanvasTop)}" height="${BAND + 40}" fill="url(#fade)"/>
    <polygon points="${edgeCanvasTop.toFixed(1)},0 ${Math.ceil(edgeTop) + 2},0 ${Math.ceil(edgeTop) + 2},${BAND + 1} ${edgeTop.toFixed(1)},${BAND + 1}" fill="rgb(${r},${g},${b})"/>`;
  return { plate, fixes };
}

// 09-05: pink/white wall portrait, original headline (head starts around x≈520 / y≈656).
async function v05() {
  const { plate, fixes } = await wallPlate();
  const head = await block(ORIGINAL(470, 112, 82), { x: 48, ruleAfter: 1, gap: 10 });
  const overlay = svg(`${fixes}\n${head.svg}\n${await wordmark(48, head.bottom + 46)}`);
  return sharp(plate).composite([{ input: overlay }]).png({ compressionLevel: 9 }).toBuffer();
}

// ---- Income variants (owner request 2026-09-17).

// 09-06: winner photo, income headline; qualifier stays above the film strip (y<760).
async function v06() {
  const head = await block(INCOME(396), { x: 48, y: 262, gap: 10, ruleAfter: INCOME_RULE }); // arm starts x≈470 at y≈650
  return winner(`${head.svg}\n${await wordmark(48, LOGO_TOP)}\n${disclaimer(48, head.bottom + 34)}`);
}

// 09-07: winner photo mirrored, income headline top-right.
async function v07() {
  const head = await block(INCOME(386), { x: 893, y: 262, anchor: 'end', gap: 10, ruleAfter: INCOME_RULE }); // hand reaches x≈480
  return winner(`${head.svg}\n${await wordmark(893, LOGO_TOP, 'end')}\n${disclaimer(893, head.bottom + 34, 'end')}`, true);
}

// 09-08: pink studio / contact sheet, income headline in the band.
async function v08() {
  const plate = await tallPlate(r06('02C'), CROP_02C);
  const head = await block(INCOME(330, 98, 52), { x: 48, gap: 6, ruleAfter: INCOME_RULE }); // qualifier must clear the head (y≈682)
  const overlay = svg(`${head.svg}\n${disclaimer(48, head.bottom + 28)}\n${await wordmark(893, LOGO_TOP, 'end')}`);
  return sharp(plate).composite([{ input: overlay }]).png({ compressionLevel: 9 }).toBuffer();
}

// 09-09: pink/white wall portrait, income headline in the band.
async function v09() {
  const { plate, fixes } = await wallPlate();
  const head = await block(INCOME(470), { x: 48, gap: 10, ruleAfter: INCOME_RULE });
  const overlay = svg(`${fixes}\n${head.svg}\n${disclaimer(48, head.bottom + 34)}\n${await wordmark(48, head.bottom + 132)}`);
  return sharp(plate).composite([{ input: overlay }]).png({ compressionLevel: 9 }).toBuffer();
}

// ---- 09-10: competitor-style poster text (owner request 18.09.2026): direct "OnlyFans" in a distinct
// font at ~45% opacity, competitor's salary range, five benefit rows, closing line. Wall plate (free left column).
const usdAfter = (n) => `${n}<tspan font-size="70%" fill-opacity=".3" dy="-0.2em">$</tspan><tspan dy="0.2em"></tspan>`;
async function benefit(x, y, title, desc) {
  // Titles are fitted so the list never reaches the model (face from x≈520): column 380px.
  const t = await fitted(title, x + 34, y, 380, 38, INK, 'start');
  return `<circle cx="${x + 9}" cy="${y - 12}" r="9" fill="${PINK}"/>
  ${t.svgText}
  <text x="${x + 34}" y="${y + 30}" font-family="${FONT}" font-weight="500" font-size="23" fill="${INK}" fill-opacity=".72">${desc}</text>`;
}
async function v10() {
  const { plate, fixes } = await wallPlate();
  const head = await block([
    { text: 'ИЩЕМ МОДЕЛЕЙ', width: 470, max: 120, fill: INK },
  ], { x: 48, gap: 4 });
  // "для OnlyFans": small black "ДЛЯ" + Unbounded, pink, translucent.
  const ofY = head.bottom + 86;
  const of = `${textTag('ДЛЯ', 48, ofY, 44, INK)}
    <text x="140" y="${ofY}" font-family="Unbounded" font-weight="800" font-size="78" fill="${PINK}" fill-opacity=".45" letter-spacing="-1">OnlyFans</text>
    <rect x="48" y="${ofY + 26}" width="100" height="4" fill="${PINK}"/>`;
  const pay = await block([
    { text: `З/П ОТ ${usdAfter('3000')} ДО ${usdAfter('10000')}`, width: 470, max: 76, fill: PINK },
    { text: 'В МЕСЯЦ И БОЛЬШЕ', width: 330, max: 52, fill: INK },
  ], { x: 48, y: ofY + 56, gap: 8 });
  const rows = [
    ['ВЫСОКИЙ ДОХОД', 'от 3000$ в месяц и больше'],
    ['ГИБКИЙ ГРАФИК', 'работай когда удобно, откуда угодно'],
    ['ПОДДЕРЖКА 24/7', 'помощь и поддержка на каждом этапе'],
    ['ПОЛНАЯ АНОНИМНОСТЬ', 'твоя безопасность — наш приоритет'],
    ['ПРОФЕССИОНАЛЬНОЕ ПРОДВИЖЕНИЕ', 'поможем расти и зарабатывать больше'],
  ];
  let y = pay.bottom + 64;
  const parts = [];
  for (const [t, d] of rows) { parts.push(await benefit(48, y, t, d)); y += 84; }
  const list = parts.join('\n');
  const cta = await block([{ text: 'СТАНЬ ЧАСТЬЮ', width: 350, max: 58, fill: PINK }, { text: 'УСПЕШНОЙ КОМАНДЫ!', width: 350, max: 58, fill: PINK }], { x: 48, y: y + 10, gap: 6 });
  const overlay = svg(`${fixes}\n${head.svg}\n${of}\n${pay.svg}\n${list}\n${cta.svg}\n${disclaimer(48, cta.bottom + 24)}\n${await wordmark(893, LOGO_TOP, 'end')}`);
  return sharp(plate).composite([{ input: overlay }]).png({ compressionLevel: 9 }).toBuffer();
}

// 09-11 / 09-12: the same poster text on the winner plate (and mirrored). The benefit list sits in a
// translucent white card over the film strip, so nothing fights the photo.
const ROWS = [
  ['ВЫСОКИЙ ДОХОД', 'от 3000$ в месяц и больше'],
  ['ГИБКИЙ ГРАФИК', 'работай когда удобно, откуда угодно'],
  ['ПОДДЕРЖКА 24/7', 'помощь и поддержка на каждом этапе'],
  ['ПОЛНАЯ АНОНИМНОСТЬ', 'твоя безопасность — наш приоритет'],
  ['ПРОФЕССИОНАЛЬНОЕ ПРОДВИЖЕНИЕ', 'поможем расти и зарабатывать больше'],
];
async function posterTop(x, anchor) {
  const head = await block([{ text: 'ИЩЕМ МОДЕЛЕЙ', width: 420, max: 108, fill: INK }], { x, anchor, gap: 4 });
  const ofY = head.bottom + 78;
  const ofW = 420;
  const of = anchor === 'end'
    ? `${textTag('ДЛЯ', x - 400, ofY, 40, INK, 'end')}
    <text x="${x}" y="${ofY}" text-anchor="end" font-family="Unbounded" font-weight="800" font-size="70" fill="${PINK}" fill-opacity=".45" letter-spacing="-1">OnlyFans</text>
    <rect x="${x - 100}" y="${ofY + 24}" width="100" height="4" fill="${PINK}"/>`
    : `${textTag('ДЛЯ', x, ofY, 40, INK)}
    <text x="${x + 84}" y="${ofY}" font-family="Unbounded" font-weight="800" font-size="70" fill="${PINK}" fill-opacity=".45" letter-spacing="-1">OnlyFans</text>
    <rect x="${x}" y="${ofY + 24}" width="100" height="4" fill="${PINK}"/>`;
  const pay = await block([
    { text: `З/П ОТ ${usdAfter('3000')} ДО ${usdAfter('10000')}`, width: 420, max: 68, fill: PINK },
    { text: 'В МЕСЯЦ И БОЛЬШЕ', width: 300, max: 48, fill: INK },
  ], { x, anchor, y: ofY + 50, gap: 8 });
  return { svg: `${head.svg}\n${of}\n${pay.svg}`, bottom: pay.bottom };
}
async function benefitCard(cardX, cardY) {
  const cardW = 400; // sleeve starts near x≈430 on the winner plate
  const cardH = 5 * 78 + 210;
  let y = cardY + 74;
  const parts = [`<rect x="${cardX}" y="${cardY}" width="${cardW}" height="${cardH}" rx="10" fill="#FFFFFF" fill-opacity=".93" filter="url(#shadow)"/>`];
  for (const [t, d] of ROWS) {
    const tt = await fitted(t, cardX + 56, y, 316, 32, INK, 'start');
    parts.push(`<circle cx="${cardX + 34}" cy="${y - 11}" r="8" fill="${PINK}"/>\n${tt.svgText}
      <text x="${cardX + 56}" y="${y + 27}" font-family="${FONT}" font-weight="500" font-size="20" fill="${INK}" fill-opacity=".72">${d}</text>`);
    y += 78;
  }
  const cta = await block([{ text: 'СТАНЬ ЧАСТЬЮ УСПЕШНОЙ КОМАНДЫ!', width: 344, max: 40, fill: PINK }], { x: cardX + 28, y: y + 4, gap: 0 });
  parts.push(cta.svg);
  parts.push(disclaimer(cardX + 28, cta.bottom + 36));
  return { svg: parts.join('\n'), bottom: cardY + cardH };
}
async function v11() {
  const top = await posterTop(48, 'start');
  const card = await benefitCard(30, 790);
  return winner(`${top.svg}\n${card.svg}\n${await wordmark(48, LOGO_TOP)}`);
}
async function v12() {
  const top = await posterTop(893, 'end');
  const card = await benefitCard(W - 30 - 400, 790);
  return winner(`${top.svg}\n${card.svg}\n${await wordmark(893, LOGO_TOP, 'end')}`, true);
}

const variants = [
  ['09-01', 'pink-editorial-smartphone-hook', v01],
  ['09-02', 'pink-editorial-monthly-hook', v02],
  ['09-03', 'pink-editorial-mirrored', v03],
  ['09-04', 'pink-studio-contact-sheet', v04],
  ['09-05', 'pink-wall-portrait', v05],
  ['09-06', 'pink-editorial-income', v06],
  ['09-07', 'pink-editorial-mirrored-income', v07],
  ['09-08', 'pink-studio-contact-sheet-income', v08],
  ['09-09', 'pink-wall-portrait-income', v09],
  ['09-10', 'pink-wall-poster-onlyfans', v10],
  ['09-11', 'pink-editorial-poster-onlyfans', v11],
  ['09-12', 'pink-editorial-mirrored-poster-onlyfans', v12],
];

const manifest = [];
for (const [id, slug, render] of variants) {
  const buffer = await render();
  const out = path.join(outputDir, `EA-R09-${id}.png`);
  await sharp(buffer).toFile(out);
  const meta = await sharp(out).metadata();
  if (meta.width !== W || meta.height !== H) throw new Error(`${out}: ${meta.width}x${meta.height}`);
  manifest.push({ id, slug, file: `output/EA-R09-${id}.png`, sha256: createHash('sha256').update(readFileSync(out)).digest('hex') });
  console.log(`Rendered EA-R09-${id}.png (${slug})`);
}
if (new Set(manifest.map((m) => m.sha256)).size !== manifest.length) throw new Error('duplicate outputs');
await writeFile(path.join(projectDir, 'manifest.json'), JSON.stringify(manifest, null, 2));

// Contact sheet.
const thumbW = 282;
const thumbH = 501;
const gap = 10;
const cols = 3;
const rows = Math.ceil(variants.length / cols);
const composites = [];
for (let i = 0; i < variants.length; i += 1) {
  composites.push({
    input: await sharp(path.join(outputDir, `EA-R09-${variants[i][0]}.png`)).resize(thumbW, thumbH).png().toBuffer(),
    left: gap + (i % cols) * (thumbW + gap),
    top: gap + Math.floor(i / cols) * (thumbH + gap),
  });
}
await sharp({ create: { width: cols * thumbW + (cols + 1) * gap, height: rows * thumbH + (rows + 1) * gap, channels: 3, background: '#111111' } })
  .composite(composites).jpeg({ quality: 91 }).toFile(path.join(projectDir, 'contact-sheet.jpg'));
console.log('Rendered contact-sheet.jpg');
