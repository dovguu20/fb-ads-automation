// Round 11 editorial creative: owner's white/pink photo + "ИЩЕМ МОДЕЛЕЙ ДЛЯ ОНЛИФАНСА" headline,
// salary 3000–10000$ and the record, with every "$" blurred halfway (owner, 2026-09-22).
// The "$" glyphs are located exactly by rendering a second overlay where only they are visible.
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../../..');
process.env.FONTCONFIG_FILE = path.join(root, 'creative', 'fonts', 'fonts.conf');
const { default: sharp } = await import('sharp');

const W = 941, H = 1672, PINK = '#E8135F', INK = '#171217', FONT = 'Oswald', CONDENSE = 0.86;
const base = '/Users/mac/Downloads/ChatGPT Image 18 вер. 2026 р., 12_30_45.png';
const out = path.join(root, 'creative_prototypes', 'round-11', '9x16', 'R11-09-editorial-record.png');

const tag = (text, x, y, size, fill, extra = '') =>
  `<text x="${x}" y="${y}" font-family="${FONT}" font-weight="700" font-size="${size}" fill="${fill}" ${extra}>${text}</text>`;
const cache = new Map();
async function natural(text) {
  const plain = text.replace(/<[^>]+>/g, '');
  if (cache.has(plain)) return cache.get(plain);
  const probe = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="3000" height="220"><rect width="3000" height="220" fill="#fff"/>${tag(plain, 10, 160, 100, '#000')}</svg>`);
  const { info } = await sharp(probe).trim().toBuffer({ resolveWithObject: true });
  cache.set(plain, info.width);
  return info.width;
}
if (await natural('ЗАРАБАТЫВАЙ') > 700) throw new Error('Oswald not resolved');

// mask=true: everything transparent except the "$" glyphs, which are solid white.
const usd = (mask) => mask ? '<tspan fill="#fff" fill-opacity="1">$</tspan>' : '$';
async function block(lines, mask, x = 48, y = 262, gap = 10, ruleAfter = 1) {
  let cur = y; const parts = [];
  for (const [i, l] of lines.entries()) {
    const size = Math.min(l.max, Math.floor(l.width * 100 / (await natural(l.text(false)) * CONDENSE)));
    cur += size;
    const extra = mask ? 'fill-opacity="0"' : '';
    parts.push(`<g transform="translate(${x} ${cur}) scale(${CONDENSE} 1)">${tag(l.text(mask), 0, 0, size, l.fill, extra)}</g>`);
    cur += gap;
    if (i === ruleAfter && !mask) { cur += 14; parts.push(`<rect x="${x}" y="${cur}" width="100" height="4" fill="${PINK}"/>`); cur += 30; }
    else if (i === ruleAfter) cur += 44;
  }
  return { svg: parts.join(''), bottom: cur };
}
const col = 350;
const LINES = [
  { text: () => 'ИЩЕМ МОДЕЛЕЙ', width: col, max: 80, fill: INK },
  { text: () => 'ДЛЯ ОНЛИФАНСА', width: col, max: 80, fill: PINK },
  { text: (m) => `З/П ОТ 3000${usd(m)} ДО 10000${usd(m)}`, width: col, max: 52, fill: INK },
  { text: () => 'В МЕСЯЦ И БОЛЬШЕ', width: Math.round(col * 0.8), max: 46, fill: PINK },
  { text: (m) => `РЕКОРД: 27 000${usd(m)}+ ЗА МЕСЯЦ`, width: col, max: 44, fill: INK },
];
const svg = (inner) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${inner}</svg>`);

const main = await block(LINES, false);
const brand = `<rect x="48" y="150" width="7" height="86" fill="${PINK}"/>${tag('EUROPE', 70, 194, 42, INK)}${tag('AGENCY', 70, 232, 42, PINK)}`;
const note = ['Результат зависит от работы', 'и индивидуальных показателей.'].map((t, i) =>
  `<text x="48" y="${main.bottom + 24 + i * 25}" font-family="${FONT}" font-weight="500" font-size="20" fill="${INK}" fill-opacity=".7">${t}</text>`).join('');
const composed = await sharp(base).resize(W, H).removeAlpha().composite([{ input: svg(brand + main.svg + note) }]).removeAlpha().png().toBuffer();

// Blur the "$" glyphs halfway through a feathered mask.
const maskSvg = svg((await block(LINES, true)).svg);
const mask = await sharp({ create: { width: W, height: H, channels: 3, background: '#000' } })
  .composite([{ input: maskSvg }]).blur(4).linear(3, 0).extractChannel(0).png().toBuffer();
// sharp applies removeAlpha after joinChannel, so blur first into its own buffer, then join.
const blurredRgb = await sharp(composed).blur(2.4).png().toBuffer();
const blurred = await sharp(blurredRgb).joinChannel(mask).png().toBuffer();
if ((await sharp(blurred).metadata()).channels !== 4) throw new Error('dollar mask was not applied');
await sharp(composed).composite([{ input: blurred }]).png({ compressionLevel: 9 }).toFile(out);
console.log('ready', path.basename(out));
