import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../../..');
process.env.FONTCONFIG_FILE = path.join(root, 'creative', 'fonts', 'fonts.conf');
const { default: sharp } = await import('sharp');

const W = 941;
const H = 1672;
const project = path.join(root, 'creative_prototypes', 'round-07');
const basesDir = path.join(root, 'creative_prototypes', 'round-04', 'bases');
const outputDir = path.join(project, 'output');
await mkdir(outputDir, { recursive: true });

const ids = [
  '01A', '01B', '01C',
  '02A', '02B', '02C',
  '03A', '03B', '03C',
  '04A', '04B', '04C',
  '05A', '05B', '05C',
];

const defs = `
  <defs>
    <filter id="shadow" x="-30%" y="-30%" width="170%" height="180%">
      <feDropShadow dx="0" dy="5" stdDeviation="5" flood-color="#000" flood-opacity=".30"/>
    </filter>
    <filter id="hard" x="-30%" y="-30%" width="170%" height="180%">
      <feDropShadow dx="7" dy="8" stdDeviation="0" flood-color="#000" flood-opacity=".72"/>
    </filter>
  </defs>`;

const badge = ({ x = 48, y = 54, bg = '#0A0A0A', fg = '#FFFFFF', family = 'Oswald', rotate = 0, outline = false }) => `
  <g transform="translate(${x} ${y}) rotate(${rotate})">
    <rect width="190" height="40" rx="2" fill="${outline ? 'none' : bg}" stroke="${outline ? fg : 'none'}" stroke-width="2"/>
    <circle cx="17" cy="20" r="4" fill="${fg}"/>
    <text x="31" y="27" fill="${fg}" font-family="${family}" font-size="14" font-weight="700" letter-spacing="2.1">EUROPE AGENCY</text>
  </g>`;

function line(text, { x, y, size, fill, family, width, anchor = 'start', weight = 700, spacing = 0, filter = '' }) {
  const length = width ? ` textLength="${width}" lengthAdjust="spacingAndGlyphs"` : '';
  const fx = filter ? ` filter="url(#${filter})"` : '';
  return `<text x="${x}" y="${y}" text-anchor="${anchor}" fill="${fill}" font-family="${family}" font-size="${size}" font-weight="${weight}" letter-spacing="${spacing}"${length}${fx}>${text}</text>`;
}

function layout01A() {
  return `
    ${badge({ bg: '#090A08', fg: '#D5F600', rotate: -1 })}
    <g transform="translate(46 0) rotate(-1 220 290)" font-family="Oswald" font-weight="700" fill="#090A08" filter="url(#hard)">
      ${line('СОЗДАВАЙ', { x: 0, y: 205, size: 74, fill: '#090A08', family: 'Oswald', width: 380 })}
      ${line('КОНТЕНТ.', { x: 0, y: 305, size: 104, fill: '#090A08', family: 'Oswald', width: 430 })}
    </g>
    <g transform="translate(48 358) rotate(-1)">
      ${line('ЗАРАБАТЫВАЙ', { x: 0, y: 0, size: 44, fill: '#090A08', family: 'Oswald', width: 350 })}
      <rect x="0" y="23" width="292" height="58" fill="#090A08"/>
      ${line('НА ОНЛИКЕ.', { x: 17, y: 67, size: 39, fill: '#D5F600', family: 'Oswald', width: 256 })}
    </g>`;
}

function layout01B() {
  return `
    ${badge({ bg: '#C8ED00', fg: '#090A08' })}
    <g transform="translate(48 132)" font-family="Oswald" font-weight="700">
      ${line('СОЗДАВАЙ', { x: 0, y: 68, size: 67, fill: '#111111', family: 'Oswald', width: 340, filter: 'shadow' })}
      ${line('КОНТЕНТ.', { x: 0, y: 153, size: 85, fill: '#111111', family: 'Oswald', width: 374, filter: 'shadow' })}
      <path d="M0 178H352" stroke="#B8DB00" stroke-width="13"/>
      ${line('ЗАРАБАТЫВАЙ', { x: 0, y: 243, size: 39, fill: '#111111', family: 'Oswald', width: 327 })}
      ${line('НА ОНЛИКЕ.', { x: 0, y: 307, size: 50, fill: '#6D8700', family: 'Oswald', width: 285 })}
    </g>
    <path d="M401 75h25M413 63v25" stroke="#111" stroke-width="3"/>`;
}

function layout01C() {
  return `
    ${badge({ x: 48, y: 62, bg: '#D0F300', fg: '#080908', rotate: -2 })}
    <g transform="translate(39 125) rotate(-1 145 155)" font-family="Oswald" font-weight="700" filter="url(#shadow)">
      <rect x="0" y="0" width="272" height="56" fill="#F5F2E9" transform="rotate(-1)"/>
      ${line('СОЗДАВАЙ', { x: 13, y: 43, size: 41, fill: '#090A09', family: 'Oswald', width: 240 })}
      <rect x="15" y="67" width="290" height="66" fill="#D0F300" transform="rotate(1)"/>
      ${line('КОНТЕНТ.', { x: 29, y: 117, size: 51, fill: '#090A09', family: 'Oswald', width: 255 })}
      <rect x="0" y="147" width="282" height="50" fill="#F5F2E9"/>
      ${line('ЗАРАБАТЫВАЙ', { x: 12, y: 185, size: 32, fill: '#090A09', family: 'Oswald', width: 250 })}
      ${line('НА ОНЛИКЕ.', { x: 12, y: 250, size: 40, fill: '#D0F300', family: 'Oswald', width: 230 })}
    </g>
    <path d="M39 405h228" stroke="#D0F300" stroke-width="3" stroke-dasharray="9 8"/>`;
}

function layout02A() {
  return `
    ${badge({ bg: '#FFFFFF', fg: '#F20D67', family: 'Yanone Kaffeesatz', outline: true })}
    <g transform="translate(48 136)" font-family="Yanone Kaffeesatz" font-weight="700" filter="url(#shadow)">
      <path d="M0 0V318" stroke="#F20D67" stroke-width="8"/>
      ${line('СОЗДАВАЙ', { x: 24, y: 65, size: 72, fill: '#171217', family: 'Yanone Kaffeesatz', width: 330 })}
      ${line('КОНТЕНТ.', { x: 24, y: 143, size: 88, fill: '#F20D67', family: 'Yanone Kaffeesatz', width: 350 })}
      ${line('ЗАРАБАТЫВАЙ', { x: 24, y: 224, size: 57, fill: '#171217', family: 'Yanone Kaffeesatz', width: 330 })}
      ${line('НА ОНЛИКЕ.', { x: 24, y: 305, size: 68, fill: '#F20D67', family: 'Yanone Kaffeesatz', width: 300 })}
    </g>`;
}

function layout02B() {
  return `
    ${badge({ bg: '#F20D67', fg: '#FFFFFF', family: 'Yanone Kaffeesatz' })}
    <g transform="translate(46 130)" font-family="Yanone Kaffeesatz" font-weight="700" filter="url(#shadow)">
      ${line('СОЗДАВАЙ', { x: 0, y: 66, size: 65, fill: '#171217', family: 'Yanone Kaffeesatz', width: 310 })}
      ${line('КОНТЕНТ.', { x: 0, y: 142, size: 82, fill: '#F20D67', family: 'Yanone Kaffeesatz', width: 330 })}
      <rect x="0" y="166" width="340" height="56" rx="28" fill="#171217"/>
      ${line('ЗАРАБАТЫВАЙ', { x: 19, y: 208, size: 40, fill: '#FFFFFF', family: 'Yanone Kaffeesatz', width: 300 })}
      ${line('НА ОНЛИКЕ.', { x: 0, y: 284, size: 61, fill: '#F20D67', family: 'Yanone Kaffeesatz', width: 270 })}
    </g>
    <circle cx="392" cy="76" r="13" fill="none" stroke="#F20D67" stroke-width="3"/><circle cx="430" cy="76" r="13" fill="#F20D67"/>`;
}

function layout02C() {
  return `
    ${badge({ bg: '#FFFFFF', fg: '#F20D67', family: 'Yanone Kaffeesatz', outline: true })}
    <g transform="translate(45 130)" font-family="Yanone Kaffeesatz" font-weight="700">
      ${line('СОЗДАВАЙ', { x: 0, y: 61, size: 60, fill: '#171217', family: 'Yanone Kaffeesatz', width: 285, filter: 'shadow' })}
      ${line('КОНТЕНТ.', { x: 0, y: 133, size: 78, fill: '#F20D67', family: 'Yanone Kaffeesatz', width: 310, filter: 'shadow' })}
      <path d="M0 154h312" stroke="#171217" stroke-width="3"/>
      ${line('ЗАРАБАТЫВАЙ', { x: 0, y: 214, size: 44, fill: '#171217', family: 'Yanone Kaffeesatz', width: 285, filter: 'shadow' })}
      ${line('НА ОНЛИКЕ.', { x: 0, y: 281, size: 57, fill: '#F20D67', family: 'Yanone Kaffeesatz', width: 260, filter: 'shadow' })}
    </g>
    <path d="M47 439h188" stroke="#F20D67" stroke-width="9"/>`;
}

function layout03A() {
  return `
    ${badge({ bg: 'none', fg: '#B879FF', family: 'Unbounded', outline: true })}
    <g transform="translate(47 135)" font-family="Unbounded" font-weight="800" filter="url(#shadow)">
      ${line('СОЗДАВАЙ', { x: 0, y: 54, size: 43, fill: '#FFFFFF', family: 'Unbounded', width: 335 })}
      ${line('КОНТЕНТ.', { x: 0, y: 122, size: 53, fill: '#B879FF', family: 'Unbounded', width: 360 })}
      ${line('ЗАРАБАТЫВАЙ', { x: 0, y: 191, size: 32, fill: '#FFFFFF', family: 'Unbounded', width: 335 })}
      ${line('НА ОНЛИКЕ.', { x: 0, y: 262, size: 44, fill: '#B879FF', family: 'Unbounded', width: 310 })}
      <path d="M0 288h220" stroke="#B879FF" stroke-width="3"/>
    </g>`;
}

function layout03B() {
  return `
    ${badge({ bg: 'none', fg: '#C192FF', family: 'Unbounded', outline: true })}
    <g transform="translate(48 132)" font-family="Unbounded" font-weight="800" filter="url(#shadow)">
      ${line('СОЗДАВАЙ', { x: 0, y: 51, size: 40, fill: '#FFFFFF', family: 'Unbounded', width: 316 })}
      <rect x="0" y="71" width="353" height="65" rx="3" fill="#B879FF"/>
      ${line('КОНТЕНТ.', { x: 18, y: 120, size: 45, fill: '#09070C', family: 'Unbounded', width: 315 })}
      ${line('ЗАРАБАТЫВАЙ', { x: 0, y: 197, size: 30, fill: '#FFFFFF', family: 'Unbounded', width: 320 })}
      ${line('НА ОНЛИКЕ.', { x: 0, y: 263, size: 42, fill: '#C192FF', family: 'Unbounded', width: 290 })}
    </g>
    <g transform="translate(410 70)"><circle r="6" fill="#B879FF"/><circle cy="25" r="4" fill="none" stroke="#B879FF" stroke-width="2"/><circle cy="47" r="2" fill="#B879FF"/></g>`;
}

function layout03C() {
  return `
    ${badge({ bg: 'none', fg: '#B879FF', family: 'Unbounded', outline: true })}
    <g transform="translate(47 134)" font-family="Unbounded" font-weight="800" filter="url(#shadow)">
      ${line('СОЗДАВАЙ', { x: 0, y: 50, size: 39, fill: '#FFFFFF', family: 'Unbounded', width: 300 })}
      ${line('КОНТЕНТ.', { x: 0, y: 112, size: 48, fill: '#FFFFFF', family: 'Unbounded', width: 322 })}
      <path d="M0 135h334" stroke="#B879FF" stroke-width="3"/>
      ${line('ЗАРАБАТЫВАЙ', { x: 0, y: 193, size: 29, fill: '#FFFFFF', family: 'Unbounded', width: 305 })}
      ${line('НА ОНЛИКЕ.', { x: 0, y: 256, size: 40, fill: '#B879FF', family: 'Unbounded', width: 278 })}
    </g>`;
}

function layout04A() {
  return `
    ${badge({ x: 700, y: 54, bg: '#071A42', fg: '#FFFFFF', family: 'Russo One' })}
    <g transform="translate(46 133)" font-family="Russo One" font-weight="400" filter="url(#shadow)">
      ${line('СОЗДАВАЙ', { x: 0, y: 54, size: 47, fill: '#071A42', family: 'Russo One', width: 335 })}
      ${line('КОНТЕНТ.', { x: 0, y: 119, size: 57, fill: '#1458D6', family: 'Russo One', width: 350 })}
      <rect x="0" y="143" width="350" height="52" rx="26" fill="#1458D6"/>
      ${line('ЗАРАБАТЫВАЙ', { x: 19, y: 182, size: 31, fill: '#FFFFFF', family: 'Russo One', width: 310 })}
      ${line('НА ОНЛИКЕ.', { x: 0, y: 250, size: 46, fill: '#071A42', family: 'Russo One', width: 300 })}
    </g>`;
}

function layout04B() {
  return `
    ${badge({ bg: '#071A42', fg: '#FFFFFF', family: 'Russo One' })}
    <g transform="translate(47 133)" font-family="Russo One" font-weight="400" filter="url(#shadow)">
      ${line('СОЗДАВАЙ', { x: 0, y: 52, size: 45, fill: '#071A42', family: 'Russo One', width: 316 })}
      ${line('КОНТЕНТ.', { x: 0, y: 114, size: 56, fill: '#1458D6', family: 'Russo One', width: 334 })}
      ${line('ЗАРАБАТЫВАЙ', { x: 0, y: 180, size: 31, fill: '#071A42', family: 'Russo One', width: 310 })}
      <rect x="0" y="200" width="300" height="52" rx="26" fill="#1458D6"/>
      ${line('НА ОНЛИКЕ.', { x: 18, y: 239, size: 36, fill: '#FFFFFF', family: 'Russo One', width: 264 })}
    </g>
    <circle cx="395" cy="76" r="14" fill="none" stroke="#1458D6" stroke-width="3"/>`;
}

function layout04C() {
  return `
    ${badge({ bg: '#071A42', fg: '#FFFFFF', family: 'Russo One' })}
    <g transform="translate(46 131)" font-family="Russo One" font-weight="400" filter="url(#shadow)">
      ${line('СОЗДАВАЙ', { x: 0, y: 48, size: 41, fill: '#071A42', family: 'Russo One', width: 285 })}
      ${line('КОНТЕНТ.', { x: 0, y: 105, size: 51, fill: '#7150C8', family: 'Russo One', width: 300 })}
      <path d="M0 127h304" stroke="#7150C8" stroke-width="3"/>
      ${line('ЗАРАБАТЫВАЙ', { x: 0, y: 178, size: 27, fill: '#071A42', family: 'Russo One', width: 285 })}
      ${line('НА ОНЛИКЕ.', { x: 0, y: 235, size: 37, fill: '#7150C8', family: 'Russo One', width: 250 })}
    </g>`;
}

function layout05A() {
  return `
    ${badge({ bg: '#101010', fg: '#FFFFFF', family: 'Oswald', rotate: -1 })}
    <g transform="translate(48 132) rotate(-1 220 150)" font-family="Oswald" font-weight="700" filter="url(#shadow)">
      ${line('СОЗДАВАЙ', { x: 0, y: 69, size: 68, fill: '#111111', family: 'Oswald', width: 350 })}
      <rect x="0" y="88" width="390" height="78" fill="#E31A1A" transform="rotate(-1)"/>
      ${line('КОНТЕНТ.', { x: 18, y: 147, size: 66, fill: '#FFFFFF', family: 'Oswald', width: 350 })}
      ${line('ЗАРАБАТЫВАЙ', { x: 0, y: 225, size: 42, fill: '#111111', family: 'Oswald', width: 345 })}
      ${line('НА ОНЛИКЕ.', { x: 0, y: 294, size: 55, fill: '#E31A1A', family: 'Oswald', width: 310 })}
    </g>`;
}

function layout05B() {
  return `
    ${badge({ bg: '#FFFFFF', fg: '#B40012', family: 'Oswald', rotate: -1 })}
    <g transform="translate(470 125) rotate(1 180 150)" font-family="Oswald" font-weight="700" filter="url(#shadow)">
      ${line('СОЗДАВАЙ', { x: 0, y: 62, size: 60, fill: '#FFFFFF', family: 'Oswald', width: 315 })}
      <rect x="0" y="78" width="345" height="73" fill="#E3132A" transform="rotate(1)"/>
      ${line('КОНТЕНТ.', { x: 17, y: 134, size: 59, fill: '#FFFFFF', family: 'Oswald', width: 310 })}
      ${line('ЗАРАБАТЫВАЙ', { x: 0, y: 213, size: 38, fill: '#FFFFFF', family: 'Oswald', width: 315 })}
      ${line('НА ОНЛИКЕ.', { x: 0, y: 278, size: 50, fill: '#FF283D', family: 'Oswald', width: 285 })}
    </g>`;
}

function layout05C() {
  return `
    ${badge({ bg: '#111111', fg: '#FFFFFF', family: 'Oswald' })}
    <g transform="translate(48 132)" font-family="Oswald" font-weight="700" filter="url(#shadow)">
      ${line('СОЗДАВАЙ', { x: 0, y: 66, size: 65, fill: '#111111', family: 'Oswald', width: 335 })}
      ${line('КОНТЕНТ.', { x: 0, y: 143, size: 78, fill: '#E31A1A', family: 'Oswald', width: 360 })}
      <path d="M0 166h358" stroke="#111111" stroke-width="4"/>
      ${line('ЗАРАБАТЫВАЙ', { x: 0, y: 225, size: 40, fill: '#111111', family: 'Oswald', width: 330 })}
      ${line('НА ОНЛИКЕ.', { x: 0, y: 292, size: 53, fill: '#E31A1A', family: 'Oswald', width: 300 })}
    </g>
    <path d="M407 57l64 0 -33 54z" fill="#E31A1A"/>`;
}

const layouts = {
  '01A': layout01A, '01B': layout01B, '01C': layout01C,
  '02A': layout02A, '02B': layout02B, '02C': layout02C,
  '03A': layout03A, '03B': layout03B, '03C': layout03C,
  '04A': layout04A, '04B': layout04B, '04C': layout04C,
  '05A': layout05A, '05B': layout05B, '05C': layout05C,
};

function overlay(id) {
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${defs}${layouts[id]()}</svg>`);
}

for (const id of ids) {
  const input = path.join(basesDir, `${id}.png`);
  const output = path.join(outputDir, `EA-R07-${id}.png`);
  await sharp(input)
    .resize(W, H, { fit: 'fill' })
    .composite([{ input: overlay(id), top: 0, left: 0 }])
    .png({ compressionLevel: 9 })
    .toFile(output);
  console.log(`Rendered ${path.basename(output)}`);
}

const thumbW = 282;
const thumbH = 501;
const gap = 10;
const cols = 3;
const rows = 5;
const sheet = sharp({
  create: {
    width: cols * thumbW + (cols + 1) * gap,
    height: rows * thumbH + (rows + 1) * gap,
    channels: 3,
    background: '#111111',
  },
});
const items = [];
for (let i = 0; i < ids.length; i += 1) {
  const thumb = await sharp(path.join(outputDir, `EA-R07-${ids[i]}.png`))
    .resize(thumbW, thumbH, { fit: 'fill' })
    .png()
    .toBuffer();
  items.push({
    input: thumb,
    left: gap + (i % cols) * (thumbW + gap),
    top: gap + Math.floor(i / cols) * (thumbH + gap),
  });
}
await sheet.composite(items).jpeg({ quality: 90 }).toFile(path.join(project, 'contact-sheet.jpg'));
console.log('Rendered contact-sheet.jpg');
