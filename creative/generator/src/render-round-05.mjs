import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../../..');
const basesDir = path.join(root, 'creative_prototypes', 'round-04', 'bases');
const project = path.join(root, 'creative_prototypes', 'round-05');
const outputDir = path.join(project, 'output');
await mkdir(outputDir, { recursive: true });

const W = 941;
const H = 1672;
const ids = [
  '01A', '01B', '01C',
  '02A', '02B', '02C',
  '03A', '03B', '03C',
  '04A', '04B', '04C',
  '05A', '05B', '05C',
];

const widthById = {
  '01A': 610, '01B': 510, '01C': 430,
  '02A': 520, '02B': 540, '02C': 490,
  '03A': 650, '03B': 650, '03C': 500,
  '04A': 510, '04B': 455, '04C': 485,
  '05A': 500, '05B': 700, '05C': 620,
};

const brand = (bg, fg, family = 'Oswald', rotate = 0) => `
  <g transform="translate(42 45) rotate(${rotate})" filter="url(#shadow)">
    <rect width="220" height="48" rx="${family === 'Unbounded' ? 22 : 3}" fill="${bg}"/>
    <text x="110" y="32" text-anchor="middle" fill="${fg}" font-family="${family}" font-size="17" font-weight="700" letter-spacing="1.8">EUROPE AGENCY</text>
  </g>`;

const wash = (color, opacity = .88, height = 540) => `
  <linearGradient id="wash" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="${color}" stop-opacity="${opacity}"/>
    <stop offset=".70" stop-color="${color}" stop-opacity="${Math.max(0, opacity - .38)}"/>
    <stop offset="1" stop-color="${color}" stop-opacity="0"/>
  </linearGradient>
  <rect width="${W}" height="${height}" fill="url(#wash)"/>`;

function lime(id, maxW) {
  const tight = id === '01C';
  const s1 = tight ? 82 : id === '01B' ? 94 : 108;
  const s2 = tight ? 104 : id === '01B' ? 122 : 142;
  const sub = tight ? 48 : id === '01B' ? 56 : 64;
  return `${wash('#C7EB00', .86, tight ? 470 : 545)}
    ${brand('#070907', '#CEF300', 'Oswald', -1.5)}
    <g transform="translate(42 0) rotate(-1 250 270)" font-family="Oswald" font-weight="700" filter="url(#shadow)">
      <text x="0" y="190" fill="#080A08" font-size="${s1}" textLength="${maxW * .78}" lengthAdjust="spacingAndGlyphs">СОЗДАВАЙ</text>
      <text x="0" y="${tight ? 290 : 320}" fill="#080A08" font-size="${s2}" textLength="${maxW}" lengthAdjust="spacingAndGlyphs">КОНТЕНТ.</text>
      <path d="M0 ${tight ? 314 : 346} H${maxW * .72}" stroke="#080A08" stroke-width="12"/>
      <text x="0" y="${tight ? 373 : 420}" fill="#080A08" font-size="${sub}" textLength="${maxW * .84}" lengthAdjust="spacingAndGlyphs">ЗАРАБАТЫВАЙ</text>
      <rect x="0" y="${tight ? 388 : 440}" width="${maxW * .74}" height="${tight ? 65 : 78}" fill="#080A08"/>
      <text x="18" y="${tight ? 438 : 498}" fill="#CEF300" font-size="${sub + 4}" textLength="${maxW * .64}" lengthAdjust="spacingAndGlyphs">НА ОНЛИКЕ.</text>
    </g>`;
}

function pink(id, maxW) {
  const size = id === '02C' ? 70 : 76;
  return `${wash('#FFFFFF', .90, 500)}
    ${brand('#F20F67', '#FFFFFF', 'Yanone Kaffeesatz')}
    <g transform="translate(42 0)" font-family="Yanone Kaffeesatz" font-weight="700" filter="url(#shadow)">
      <rect x="0" y="132" width="8" height="286" fill="#F20F67"/>
      <text x="25" y="205" fill="#171217" font-size="${size}" textLength="${maxW * .75}" lengthAdjust="spacingAndGlyphs">СОЗДАВАЙ</text>
      <text x="25" y="285" fill="#F20F67" font-size="${size + 10}" textLength="${maxW * .78}" lengthAdjust="spacingAndGlyphs">КОНТЕНТ.</text>
      <text x="25" y="354" fill="#171217" font-size="${size - 9}" textLength="${maxW * .87}" lengthAdjust="spacingAndGlyphs">ЗАРАБАТЫВАЙ</text>
      <text x="25" y="420" fill="#F20F67" font-size="${size - 1}" textLength="${maxW * .68}" lengthAdjust="spacingAndGlyphs">НА ОНЛИКЕ.</text>
    </g>`;
}

function dark(id, maxW) {
  const size = id === '03C' ? 47 : 56;
  return `${wash('#06060B', .94, 530)}
    ${brand('none', '#B879FF', 'Unbounded')}
    <rect x="42" y="45" width="240" height="48" rx="24" fill="none" stroke="#A769FF" stroke-width="2"/>
    <g transform="translate(42 0)" font-family="Unbounded" font-weight="800" filter="url(#shadow)">
      <text x="0" y="190" fill="#FFFFFF" font-size="${size}" textLength="${maxW * .80}" lengthAdjust="spacingAndGlyphs">СОЗДАВАЙ</text>
      <text x="0" y="265" fill="#B879FF" font-size="${size + 7}" textLength="${maxW}" lengthAdjust="spacingAndGlyphs">КОНТЕНТ.</text>
      <text x="0" y="350" fill="#FFFFFF" font-size="${size - 7}" textLength="${maxW * .92}" lengthAdjust="spacingAndGlyphs">ЗАРАБАТЫВАЙ</text>
      <text x="0" y="425" fill="#B879FF" font-size="${size + 2}" textLength="${maxW * .78}" lengthAdjust="spacingAndGlyphs">НА ОНЛИКЕ.</text>
      <circle cx="${maxW + 24}" cy="250" r="7" fill="#B879FF"/>
      <path d="M0 453 H${maxW * .52}" stroke="#B879FF" stroke-width="3"/>
    </g>`;
}

function surreal(id, maxW) {
  const size = id === '04B' ? 61 : 66;
  return `${wash('#EAF6FF', .90, 490)}
    ${brand('#071A42', '#FFFFFF', 'Russo One')}
    <g transform="translate(42 0)" font-family="Russo One" font-weight="400" filter="url(#shadow)">
      <text x="5" y="202" fill="#7BDDF3" fill-opacity=".90" font-size="${size + 6}" textLength="${maxW}" lengthAdjust="spacingAndGlyphs">СОЗДАВАЙ</text>
      <text x="0" y="195" fill="#071A42" font-size="${size + 6}" textLength="${maxW}" lengthAdjust="spacingAndGlyphs">СОЗДАВАЙ</text>
      <text x="0" y="282" fill="#071A42" font-size="${size + 13}" textLength="${maxW * .90}" lengthAdjust="spacingAndGlyphs">КОНТЕНТ.</text>
      <rect x="0" y="312" width="${maxW * .95}" height="65" rx="32" fill="#1458D6"/>
      <text x="25" y="357" fill="#FFFFFF" font-size="${size - 20}" textLength="${maxW * .82}" lengthAdjust="spacingAndGlyphs">ЗАРАБАТЫВАЙ</text>
      <text x="0" y="438" fill="#1458D6" font-size="${size}" textLength="${maxW * .75}" lengthAdjust="spacingAndGlyphs">НА ОНЛИКЕ.</text>
    </g>`;
}

function red(id, maxW) {
  const darkMode = id === '05B';
  const fg = darkMode ? '#FFFFFF' : '#111111';
  const washColor = darkMode ? '#240000' : '#FFF9F5';
  const size = id === '05A' ? 70 : 79;
  return `${wash(washColor, darkMode ? .93 : .90, 505)}
    ${brand(darkMode ? '#FFFFFF' : '#111111', darkMode ? '#B40000' : '#FFFFFF', 'Oswald', -1)}
    <g transform="translate(42 0) rotate(-1 250 280)" font-family="Oswald" font-weight="700" filter="url(#shadow)">
      <text x="0" y="205" fill="${fg}" font-size="${size}" textLength="${maxW * .80}" lengthAdjust="spacingAndGlyphs">СОЗДАВАЙ</text>
      <rect x="-8" y="225" width="${maxW * .83}" height="90" fill="#E31A1A" transform="rotate(-2)"/>
      <text x="12" y="292" fill="#FFFFFF" font-size="${size + 4}" textLength="${maxW * .76}" lengthAdjust="spacingAndGlyphs">КОНТЕНТ.</text>
      <text x="0" y="382" fill="${fg}" font-size="${size - 15}" textLength="${maxW * .90}" lengthAdjust="spacingAndGlyphs">ЗАРАБАТЫВАЙ</text>
      <text x="0" y="458" fill="#E31A1A" font-size="${size - 3}" textLength="${maxW * .72}" lengthAdjust="spacingAndGlyphs">НА ОНЛИКЕ.</text>
    </g>`;
}

function overlay(id) {
  const family = id.slice(0, 2);
  const maxW = widthById[id];
  const content = family === '01' ? lime(id, maxW)
    : family === '02' ? pink(id, maxW)
    : family === '03' ? dark(id, maxW)
    : family === '04' ? surreal(id, maxW)
    : red(id, maxW);

  return Buffer.from(`
    <svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
      <defs>
        <filter id="shadow" x="-30%" y="-30%" width="160%" height="170%">
          <feDropShadow dx="0" dy="5" stdDeviation="6" flood-color="#000000" flood-opacity=".24"/>
        </filter>
      </defs>
      ${content}
    </svg>`);
}

for (const id of ids) {
  const input = path.join(basesDir, `${id}.png`);
  const output = path.join(outputDir, `${id}-designer-top-copy.png`);
  await sharp(input)
    .resize(W, H, { fit: 'fill' })
    .composite([{ input: overlay(id), top: 0, left: 0 }])
    .png({ compressionLevel: 9 })
    .toFile(output);
  console.log(`Rendered ${path.basename(output)}`);
}
