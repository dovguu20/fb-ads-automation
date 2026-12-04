import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../../..');
const project = path.join(root, 'creative_prototypes', 'round-04');
const basesDir = path.join(project, 'bases');
const outputDir = path.join(project, 'output');
await mkdir(outputDir, { recursive: true });

const W = 941;
const H = 1672;
const font = 'DIN Condensed, Impact, Arial Narrow, sans-serif';

const themes = {
  '01': { mode: 'light', main: '#080A08', accent: '#C9F000', labelBg: '#080A08', labelFg: '#C9F000', shade: '#D4F000' },
  '02': { mode: 'light', main: '#151116', accent: '#F20F67', labelBg: '#F20F67', labelFg: '#FFFFFF', shade: '#FFFFFF' },
  '03': { mode: 'dark', main: '#FFFFFF', accent: '#A46BFF', labelBg: '#A46BFF', labelFg: '#FFFFFF', shade: '#07070C' },
  '04': { mode: 'light', main: '#071A42', accent: '#1458D6', labelBg: '#071A42', labelFg: '#FFFFFF', shade: '#EAF6FF' },
  '05': { mode: 'light', main: '#111111', accent: '#E31A1A', labelBg: '#111111', labelFg: '#FFFFFF', shade: '#FFF9F5' },
};

const files = [
  '01A', '01B', '01C',
  '02A', '02B', '02C',
  '03A', '03B', '03C',
  '04A', '04B', '04C',
  '05A', '05B', '05C',
];

const compactLayouts = {
  '01B': { lineWidth: 535, line2Width: 455, line3Width: 355, lineSize: 72 },
  '01C': { lineWidth: 430, line2Width: 365, line3Width: 300, lineSize: 64 },
  '02A': { lineWidth: 520, line2Width: 445, line3Width: 350, lineSize: 71 },
  '02B': { lineWidth: 540, line2Width: 455, line3Width: 355, lineSize: 72 },
  '02C': { lineWidth: 500, line2Width: 425, line3Width: 340, lineSize: 69 },
  '03C': { lineWidth: 535, line2Width: 455, line3Width: 355, lineSize: 72 },
  '04A': { lineWidth: 510, line2Width: 430, line3Width: 345, lineSize: 70 },
  '04B': { lineWidth: 455, line2Width: 385, line3Width: 310, lineSize: 66 },
  '04C': { lineWidth: 490, line2Width: 415, line3Width: 330, lineSize: 68 },
  '05A': { lineWidth: 505, line2Width: 425, line3Width: 340, lineSize: 69 },
};

const esc = (value) => String(value)
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;');

function overlay(id) {
  const family = id.slice(0, 2);
  const theme = { ...themes[family] };
  if (id === '05B') {
    theme.mode = 'dark';
    theme.main = '#FFFFFF';
    theme.accent = '#FF2A2A';
    theme.labelBg = '#FFFFFF';
    theme.labelFg = '#B40000';
    theme.shade = '#240000';
  }

  const topWash = theme.mode === 'dark'
    ? `<linearGradient id="wash" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${theme.shade}" stop-opacity=".92"/><stop offset=".72" stop-color="${theme.shade}" stop-opacity=".48"/><stop offset="1" stop-color="${theme.shade}" stop-opacity="0"/></linearGradient>`
    : `<linearGradient id="wash" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${theme.shade}" stop-opacity=".94"/><stop offset=".72" stop-color="${theme.shade}" stop-opacity=".58"/><stop offset="1" stop-color="${theme.shade}" stop-opacity="0"/></linearGradient>`;

  const layout = compactLayouts[id] ?? { lineWidth: 790, line2Width: 640, line3Width: 500, lineSize: 94 };
  const { lineWidth, line2Width, line3Width, lineSize } = layout;
  const panelHeight = lineSize < 75 ? 470 : 515;

  return Buffer.from(`
    <svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
      <defs>
        ${topWash}
        <filter id="softShadow" x="-20%" y="-20%" width="140%" height="160%">
          <feDropShadow dx="0" dy="5" stdDeviation="6" flood-color="#000000" flood-opacity=".22"/>
        </filter>
      </defs>
      <rect width="${W}" height="${panelHeight}" fill="url(#wash)"/>
      <g transform="translate(44 54)" filter="url(#softShadow)">
        <rect width="236" height="50" rx="4" fill="${theme.labelBg}"/>
        <text x="118" y="34" text-anchor="middle" fill="${theme.labelFg}" font-family="Arial, Helvetica, sans-serif" font-size="19" font-weight="800" letter-spacing="1.7">EUROPE AGENCY</text>
      </g>
      <g transform="translate(42 0)" filter="url(#softShadow)" font-family="${font}" font-weight="900">
        <text x="0" y="205" fill="${theme.main}" font-size="${lineSize}" textLength="${lineWidth}" lengthAdjust="spacingAndGlyphs">${esc('СОЗДАВАЙ КОНТЕНТ.')}</text>
        <text x="0" y="313" fill="${theme.main}" font-size="${lineSize}" textLength="${line2Width}" lengthAdjust="spacingAndGlyphs">${esc('ЗАРАБАТЫВАЙ')}</text>
        <rect x="0" y="337" width="${line3Width + 50}" height="102" rx="4" fill="${theme.accent}"/>
        <text x="24" y="413" fill="${family === '03' || id === '05B' ? '#FFFFFF' : '#090909'}" font-size="${lineSize - 7}" textLength="${line3Width}" lengthAdjust="spacingAndGlyphs">${esc('НА ОНЛИКЕ.')}</text>
      </g>
    </svg>
  `);
}

for (const id of files) {
  const input = path.join(basesDir, `${id}.png`);
  const output = path.join(outputDir, `${id}-no-cta-top-copy.png`);
  await sharp(input)
    .resize(W, H, { fit: 'fill' })
    .composite([{ input: overlay(id), top: 0, left: 0 }])
    .png({ compressionLevel: 9 })
    .toFile(output);
  console.log(`Rendered ${path.basename(output)}`);
}
