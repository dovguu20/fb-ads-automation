import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../../..');
process.env.FONTCONFIG_FILE = path.join(root, 'creative', 'fonts', 'fonts.conf');

const { default: sharp } = await import('sharp');

const project = path.join(root, 'creative_prototypes', 'round-06');
const basesDir = path.join(project, 'bases');
const outputDir = path.join(project, 'output');
await mkdir(outputDir, { recursive: true });

const W = 1080;
const H = 1350;
const ids = [
  '01A', '01B', '01C',
  '02A', '02B', '02C',
  '03A', '03B', '03C',
  '04A', '04B', '04C',
  '05A', '05B', '05C',
];

const defs = `
  <defs>
    <filter id="softShadow" x="-25%" y="-25%" width="150%" height="170%">
      <feDropShadow dx="0" dy="5" stdDeviation="5" flood-color="#000" flood-opacity=".22"/>
    </filter>
    <filter id="hardShadow" x="-25%" y="-25%" width="160%" height="180%">
      <feDropShadow dx="8" dy="9" stdDeviation="0" flood-color="#000" flood-opacity=".78"/>
    </filter>
    <linearGradient id="darkWash" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#05050A" stop-opacity=".94"/>
      <stop offset=".72" stop-color="#05050A" stop-opacity=".56"/>
      <stop offset="1" stop-color="#05050A" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="lightWash" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#FFF" stop-opacity=".94"/>
      <stop offset=".70" stop-color="#FFF" stop-opacity=".48"/>
      <stop offset="1" stop-color="#FFF" stop-opacity="0"/>
    </linearGradient>
  </defs>`;

const wordmark = ({ x = 54, y = 42, bg = '#080A08', fg = '#FFFFFF', stroke = 'none', family = 'Oswald', rotate = 0, dark = false }) => `
  <g transform="translate(${x} ${y}) rotate(${rotate})">
    <rect width="238" height="44" rx="2" fill="${bg}" stroke="${stroke}" stroke-width="2"/>
    <circle cx="19" cy="22" r="5" fill="${fg}"/>
    <text x="34" y="29" fill="${fg}" font-family="${family}" font-size="16" font-weight="700" letter-spacing="2.5">EUROPE AGENCY</text>
    ${dark ? '<path d="M218 13v18" stroke="#B879FF" stroke-width="3"/>' : ''}
  </g>`;

function lime(id) {
  const variant = id.at(-1);
  if (variant === 'A') return `
    <path d="M0 0H1080V515L0 548Z" fill="#C8EF00" fill-opacity=".62"/>
    <path d="M0 502L1080 432V548L0 566Z" fill="#0A0B09" fill-opacity=".10"/>
    ${wordmark({ bg: '#080A08', fg: '#D6FF00', rotate: -1.5 })}
    <g transform="translate(54 118) rotate(-1.2 330 170)" font-family="Oswald" font-weight="700" fill="#080A08" filter="url(#hardShadow)">
      <text x="0" y="82" font-size="84" letter-spacing="1">СОЗДАВАЙ</text>
      <text x="0" y="225" font-size="124" letter-spacing="-2">КОНТЕНТ.</text>
    </g>
    <g transform="translate(56 407) rotate(-1)">
      <text x="0" y="0" fill="#080A08" font-family="Oswald" font-size="50" font-weight="700" letter-spacing=".5">ЗАРАБАТЫВАЙ</text>
      <rect x="0" y="22" width="330" height="72" fill="#080A08"/>
      <text x="22" y="75" fill="#D6FF00" font-family="Oswald" font-size="48" font-weight="700">НА ОНЛИКЕ.</text>
    </g>
    <text x="1022" y="107" text-anchor="end" fill="#080A08" font-family="Oswald" font-size="14" font-weight="700" letter-spacing="3">CREATOR EDITION / 01</text>`;

  if (variant === 'B') return `
    <rect width="1080" height="510" fill="url(#lightWash)"/>
    ${wordmark({ bg: '#D2F400', fg: '#080A08' })}
    <g transform="translate(55 126)" font-family="Oswald" font-weight="700" fill="#0A0B09" filter="url(#softShadow)">
      <text x="0" y="76" font-size="76" letter-spacing="2">СОЗДАВАЙ</text>
      <text x="0" y="171" font-size="112">КОНТЕНТ.</text>
      <path d="M0 196H520" stroke="#D0F300" stroke-width="18"/>
      <text x="0" y="272" font-size="54">ЗАРАБАТЫВАЙ</text>
      <text x="0" y="338" font-size="70">НА <tspan fill="#77A000">ОНЛИКЕ.</tspan></text>
    </g>
    <path d="M595 91l26 0M608 78v26" stroke="#090A08" stroke-width="4"/>
    <text x="1025" y="74" text-anchor="end" fill="#0A0B09" font-family="Oswald" font-size="14" font-weight="700" letter-spacing="3">EA / FASHION LAB</text>`;

  return `
    <rect width="1080" height="522" fill="url(#darkWash)"/>
    ${wordmark({ bg: '#CFF400', fg: '#080A08', rotate: -2 })}
    <g transform="translate(52 128) rotate(-1 330 160)" font-family="Oswald" font-weight="700" filter="url(#softShadow)">
      <rect x="-12" y="4" width="470" height="82" fill="#F5F2E8"/>
      <text x="14" y="66" fill="#090A09" font-size="67">СОЗДАВАЙ</text>
      <rect x="40" y="96" width="500" height="102" fill="#CFF400" transform="rotate(1 40 96)"/>
      <text x="63" y="176" fill="#090A09" font-size="90">КОНТЕНТ.</text>
      <rect x="2" y="215" width="438" height="67" fill="#F5F2E8"/>
      <text x="18" y="266" fill="#090A09" font-size="48">ЗАРАБАТЫВАЙ</text>
      <text x="18" y="344" fill="#D4F600" font-size="66">НА ОНЛИКЕ.</text>
    </g>
    <path d="M970 95h54M997 68v54" stroke="#D4F600" stroke-width="7"/>
    <path d="M875 439h150" stroke="#D4F600" stroke-width="3" stroke-dasharray="10 10"/>`;
}

function pink(id) {
  const variant = id.at(-1);
  if (variant === 'A') return `
    <rect width="1080" height="500" fill="url(#lightWash)" fill-opacity=".72"/>
    ${wordmark({ bg: '#F10D67', fg: '#FFFFFF', family: 'Yanone Kaffeesatz' })}
    <g transform="translate(58 130)" font-family="Yanone Kaffeesatz" font-weight="700" filter="url(#softShadow)">
      <path d="M0 0v320" stroke="#F10D67" stroke-width="10"/>
      <text x="30" y="79" fill="#171217" font-size="94" textLength="500" lengthAdjust="spacingAndGlyphs">СОЗДАВАЙ</text>
      <text x="30" y="174" fill="#F10D67" font-size="112" textLength="520" lengthAdjust="spacingAndGlyphs">КОНТЕНТ.</text>
      <text x="30" y="263" fill="#171217" font-size="76" textLength="500" lengthAdjust="spacingAndGlyphs">ЗАРАБАТЫВАЙ</text>
      <text x="30" y="350" fill="#F10D67" font-size="91" textLength="490" lengthAdjust="spacingAndGlyphs">НА ОНЛИКЕ.</text>
    </g>
    <circle cx="965" cy="72" r="17" fill="none" stroke="#F10D67" stroke-width="4"/>
    <circle cx="1017" cy="72" r="17" fill="#F10D67"/>`;

  if (variant === 'B') return `
    <rect width="1080" height="490" fill="#FFD9E9" fill-opacity=".68"/>
    ${wordmark({ x: 55, bg: '#151116', fg: '#FF4D96', family: 'Yanone Kaffeesatz' })}
    <g transform="translate(55 123)" font-family="Yanone Kaffeesatz" font-weight="700">
      <text x="0" y="78" fill="#171217" font-size="90">СОЗДАВАЙ</text>
      <text x="0" y="174" fill="#171217" font-size="108">КОНТЕНТ.</text>
      <g transform="translate(0 205) rotate(-2)">
        <rect width="590" height="72" rx="36" fill="#F10D67"/>
        <text x="32" y="53" fill="#FFFFFF" font-size="59">ЗАРАБАТЫВАЙ</text>
      </g>
      <text x="0" y="361" fill="#171217" font-size="86">НА <tspan fill="#F10D67">ОНЛИКЕ.</tspan></text>
    </g>
    <text x="1026" y="74" text-anchor="end" fill="#171217" font-family="Yanone Kaffeesatz" font-size="18" font-weight="700" letter-spacing="4">BE YOUR OWN FORMAT</text>`;

  return `
    <path d="M455 0H1080V520H455Z" fill="#FFF6FA" fill-opacity=".92"/>
    ${wordmark({ bg: '#FFFFFF', fg: '#F10D67', stroke: '#F10D67', family: 'Yanone Kaffeesatz' })}
    <g transform="translate(500 122)" font-family="Yanone Kaffeesatz" font-weight="700">
      <text x="0" y="68" fill="#171217" font-size="72" textLength="445" lengthAdjust="spacingAndGlyphs">СОЗДАВАЙ</text>
      <text x="0" y="154" fill="#F10D67" font-size="94" textLength="465" lengthAdjust="spacingAndGlyphs">КОНТЕНТ.</text>
      <path d="M0 178h470" stroke="#171217" stroke-width="3"/>
      <text x="0" y="247" fill="#171217" font-size="57" textLength="440" lengthAdjust="spacingAndGlyphs">ЗАРАБАТЫВАЙ</text>
      <text x="0" y="326" fill="#171217" font-size="73" textLength="420" lengthAdjust="spacingAndGlyphs">НА ОНЛИКЕ.</text>
      <rect x="0" y="350" width="350" height="12" fill="#F10D67"/>
    </g>
    <text x="1025" y="74" text-anchor="end" fill="#F10D67" font-family="Yanone Kaffeesatz" font-size="18" font-weight="700" letter-spacing="4">EDITORIAL / 02</text>`;
}

function midnight(id) {
  const variant = id.at(-1);
  const x = variant === 'B' ? 56 : 54;
  const accent = variant === 'C' ? '#9FEAFF' : '#B879FF';
  return `
    <rect width="1080" height="520" fill="url(#darkWash)"/>
    ${wordmark({ x, bg: 'none', fg: accent, stroke: accent, family: 'Unbounded', dark: true })}
    <g transform="translate(${x} 130)" font-family="Unbounded" font-weight="800" filter="url(#softShadow)">
      ${variant === 'A' ? `<text x="0" y="65" fill="#FFFFFF" font-size="58">СОЗДАВАЙ</text><text x="0" y="145" fill="${accent}" font-size="73">КОНТЕНТ.</text>` : ''}
      ${variant === 'B' ? `<text x="0" y="64" fill="#FFFFFF" font-size="52" letter-spacing="5">СОЗДАВАЙ</text><rect x="0" y="88" width="526" height="83" rx="4" fill="${accent}"/><text x="22" y="147" fill="#08070B" font-size="61">КОНТЕНТ.</text>` : ''}
      ${variant === 'C' ? `<text x="0" y="68" fill="#FFFFFF" font-size="49">СОЗДАВАЙ</text><text x="0" y="145" fill="#FFFFFF" font-size="61">КОНТЕНТ<tspan fill="${accent}">.</tspan></text><path d="M0 169h535" stroke="${accent}" stroke-width="4"/>` : ''}
      <text x="0" y="250" fill="#FFFFFF" font-size="42" letter-spacing="1">ЗАРАБАТЫВАЙ</text>
      <text x="0" y="329" fill="${accent}" font-size="58">НА ОНЛИКЕ.</text>
    </g>
    <g transform="translate(1008 152)"><circle r="8" fill="${accent}"/><circle cy="34" r="5" fill="none" stroke="${accent}" stroke-width="2"/><circle cy="64" r="3" fill="${accent}"/></g>
    <text x="1025" y="74" text-anchor="end" fill="#E7D7FF" font-family="Unbounded" font-size="11" font-weight="700" letter-spacing="2">CREATOR SYSTEM / 03</text>`;
}

function future(id) {
  const variant = id.at(-1);
  const accent = variant === 'B' ? '#0F9F97' : variant === 'C' ? '#7455D9' : '#1458D6';
  const tint = variant === 'B' ? '#E9FFFC' : variant === 'C' ? '#F3EEFF' : '#EAF6FF';
  return `
    <rect width="1080" height="505" fill="${tint}" fill-opacity=".58"/>
    ${wordmark({ bg: '#071A42', fg: '#FFFFFF', family: 'Russo One' })}
    <g transform="translate(55 126)" font-family="Russo One" font-weight="400" filter="url(#softShadow)">
      <text x="7" y="76" fill="${accent}" fill-opacity=".35" font-size="72">СОЗДАВАЙ</text>
      <text x="0" y="69" fill="#071A42" font-size="72">СОЗДАВАЙ</text>
      <text x="0" y="160" fill="#071A42" font-size="89">КОНТЕНТ.</text>
      <rect x="0" y="194" width="590" height="65" rx="${variant === 'C' ? 2 : 33}" fill="${accent}"/>
      <text x="28" y="241" fill="#FFFFFF" font-size="43">ЗАРАБАТЫВАЙ</text>
      <text x="0" y="340" fill="${accent}" font-size="72">НА ОНЛИКЕ.</text>
    </g>
    <path d="M900 58h125M900 75h78" stroke="${accent}" stroke-width="4"/>
    <circle cx="1008" cy="116" r="18" fill="none" stroke="${accent}" stroke-width="4"/>`;
}

function red(id) {
  const variant = id.at(-1);
  const dark = variant === 'B';
  const main = dark ? '#FFFFFF' : '#111111';
  return `
    <rect width="1080" height="520" fill="${dark ? 'url(#darkWash)' : 'url(#lightWash)'}"/>
    ${wordmark({ bg: dark ? '#FFFFFF' : '#111111', fg: dark ? '#B50012' : '#FFFFFF', family: 'Oswald', rotate: variant === 'C' ? 0 : -1 })}
    <g transform="translate(54 127) rotate(${variant === 'A' ? -1.5 : 0} 320 170)" font-family="Oswald" font-weight="700" filter="url(#softShadow)">
      <text x="0" y="76" fill="${main}" font-size="82" letter-spacing="1">СОЗДАВАЙ</text>
      <g transform="translate(0 92) rotate(${variant === 'C' ? -2 : 1})">
        <rect width="530" height="92" fill="#E3132A"/>
        <text x="24" y="70" fill="#FFFFFF" font-size="87">КОНТЕНТ.</text>
      </g>
      <text x="0" y="283" fill="${main}" font-size="57">ЗАРАБАТЫВАЙ</text>
      <text x="0" y="369" fill="#E3132A" font-size="82">НА ОНЛИКЕ.</text>
    </g>
    <path d="M906 43l119 0 -62 72z" fill="#E3132A"/>
    <text x="1025" y="151" text-anchor="end" fill="${main}" font-family="Oswald" font-size="15" font-weight="700" letter-spacing="3">HIGH IMPACT / 05</text>`;
}

function overlay(id) {
  const family = id.slice(0, 2);
  const content = family === '01' ? lime(id)
    : family === '02' ? pink(id)
      : family === '03' ? midnight(id)
        : family === '04' ? future(id)
          : red(id);
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${defs}${content}</svg>`);
}

for (const id of ids) {
  const input = path.join(basesDir, `${id}.png`);
  const output = path.join(outputDir, `EA-R06-${id}.png`);
  await sharp(input)
    .resize(W, H, { fit: 'cover', position: 'centre' })
    .composite([{ input: overlay(id), top: 0, left: 0 }])
    .png({ compressionLevel: 9 })
    .toFile(output);
  console.log(`Rendered ${path.basename(output)}`);
}

const thumbW = 216;
const thumbH = 270;
const gap = 10;
const cols = 5;
const rows = 3;
const sheet = sharp({
  create: {
    width: cols * thumbW + (cols + 1) * gap,
    height: rows * thumbH + (rows + 1) * gap,
    channels: 3,
    background: '#121212',
  },
});

const items = [];
for (let i = 0; i < ids.length; i += 1) {
  const thumb = await sharp(path.join(outputDir, `EA-R06-${ids[i]}.png`))
    .resize(thumbW, thumbH, { fit: 'cover' })
    .png()
    .toBuffer();
  items.push({
    input: thumb,
    left: gap + (i % cols) * (thumbW + gap),
    top: gap + Math.floor(i / cols) * (thumbH + gap),
  });
}

await sheet.composite(items).png({ compressionLevel: 9 }).toFile(path.join(project, 'contact-sheet.png'));
console.log('Rendered contact-sheet.png');
