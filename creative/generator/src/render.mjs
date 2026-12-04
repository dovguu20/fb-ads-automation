import sharp from 'sharp';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const creativeRoot = path.resolve(here, '../..');
const rows = JSON.parse(await readFile(path.join(creativeRoot, 'planning/matrix-final.json'), 'utf8'));
const outDir = path.join(creativeRoot, 'output/feed-4x5');
await mkdir(outDir, { recursive: true });

const W = 1080;
const H = 1350;
const palettes = {
  'violet-cyan': ['#080914', '#8B5CF6', '#52D5E6', '#F8F7FF', '#171827'],
  'ink-lilac': ['#090A12', '#B28CFF', '#7A5AF8', '#FBF9FF', '#1A1B27'],
  'black-ivory': ['#090909', '#E7FF66', '#B3A2FF', '#FFFDF5', '#191919'],
  'ivory-plum': ['#F3EEE8', '#5B214C', '#EB5A8C', '#17121A', '#E7D9E2'],
  'plum-coral': ['#170916', '#EE5F91', '#FF9F7D', '#FFF5FA', '#33132D'],
  'navy-aqua': ['#06101A', '#3DD6D0', '#5688FF', '#F2FEFF', '#112433'],
  'charcoal-lime': ['#0C0E0F', '#CAFF4A', '#7ADEB2', '#F8FFF2', '#222627'],
  'black-silver': ['#07080A', '#C7CBD4', '#7D879B', '#FFFFFF', '#1B1E24'],
  'indigo-aqua': ['#080B21', '#7667FF', '#4DE3E0', '#F5F7FF', '#151B3A'],
  'soft-lilac': ['#EEE9F8', '#7655D6', '#C08BFF', '#191426', '#DCD1F1'],
  'graphite-mint': ['#0B1010', '#6CE3B6', '#5AA4FF', '#F1FFF9', '#172221'],
  'burgundy-blush': ['#1B0B11', '#E7779D', '#FFB9B0', '#FFF4F6', '#3B1724'],
  'midnight-blue': ['#07101F', '#618BFF', '#5BE1DC', '#F3F7FF', '#142442'],
  'cream-violet': ['#F7F0E6', '#7151D6', '#B285FF', '#17131F', '#E7D9F8'],
};

const defaults = ['#080914', '#8B5CF6', '#52D5E6', '#F8F7FF', '#171827'];
const esc = (s) => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const approx = (text, maxChars) => {
  const words = String(text).split(/\s+/);
  const lines = [];
  let line = '';
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (next.length > maxChars && line) { lines.push(line); line = word; } else line = next;
  }
  if (line) lines.push(line);
  return lines;
};
const textBlock = (text, x, y, width, size, color, weight = 700, lineHeight = 1.05, anchor = 'start', family = 'Arial, Helvetica, sans-serif') => {
  const chars = Math.max(8, Math.floor(width / (size * 0.56)));
  const lines = approx(text, chars);
  return `<text x="${x}" y="${y}" fill="${color}" font-family="${family}" font-size="${size}" font-weight="${weight}" text-anchor="${anchor}" letter-spacing="${size > 55 ? -1.8 : 0}">${lines.map((line, i) => `<tspan x="${x}" dy="${i ? Math.round(size * lineHeight) : 0}">${esc(line)}</tspan>`).join('')}</text>`;
};
const brand = (c, dark = true, x = 72, y = 74) => `<g transform="translate(${x} ${y})"><circle cx="24" cy="24" r="23" fill="none" stroke="${dark ? c[3] : c[0]}" stroke-width="2"/><text x="24" y="31" fill="${dark ? c[3] : c[0]}" font-family="Georgia, serif" font-size="18" font-weight="700" text-anchor="middle">EA</text><text x="62" y="31" fill="${dark ? c[3] : c[0]}" font-family="Arial" font-size="22" font-weight="700">Europe Agency</text></g>`;
const cta = (label, x, y, w, c, fill = null, textColor = null) => `<g><rect x="${x}" y="${y}" width="${w}" height="80" rx="40" fill="${fill ?? c[1]}"/><text x="${x + 32}" y="${y + 51}" fill="${textColor ?? c[3]}" font-family="Arial" font-size="25" font-weight="700">${esc(label)}</text><path d="M${x+w-60} ${y+40}h22m-8-8 8 8-8 8" fill="none" stroke="${textColor ?? c[3]}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></g>`;
const label = (s, x, y, c, color = null) => `<text x="${x}" y="${y}" fill="${color ?? c[2]}" font-family="Arial" font-size="18" font-weight="700" letter-spacing="3">${esc(s.toUpperCase())}</text>`;
const grain = `<filter id="noise"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="4"/><feColorMatrix values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 .08 0"/></filter><rect width="1080" height="1350" filter="url(#noise)" opacity=".24"/>`;

const assetNames = ['portrait-apartment.png', 'workspace-phone.png', 'portrait-warsaw.png', 'glass-ribbon.png'];
const assets = {};
for (const name of assetNames) {
  const buf = await sharp(path.join(creativeRoot, 'assets/ai', name)).resize(W, H, { fit: 'cover' }).png().toBuffer();
  assets[name] = `data:image/png;base64,${buf.toString('base64')}`;
}
const image = (name, x = 0, y = 0, w = W, h = H, opacity = 1, preserve = 'xMidYMid slice') => `<image href="${assets[name]}" x="${x}" y="${y}" width="${w}" height="${h}" opacity="${opacity}" preserveAspectRatio="${preserve}"/>`;

function base(c, extra = '') {
  return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${c[1]}"/><stop offset="1" stop-color="${c[2]}"/></linearGradient><radialGradient id="halo"><stop stop-color="${c[1]}" stop-opacity=".42"/><stop offset="1" stop-color="${c[0]}" stop-opacity="0"/></radialGradient><filter id="blur"><feGaussianBlur stdDeviation="70"/></filter><filter id="shadow"><feDropShadow dx="0" dy="24" stdDeviation="28" flood-opacity=".35"/></filter><clipPath id="round"><rect x="0" y="0" width="1080" height="1350" rx="0"/></clipPath></defs><rect width="1080" height="1350" fill="${c[0]}"/>${extra}`;
}
const end = () => `</svg>`;

function neonOffer(r, c) {
  return base(c, `<circle cx="930" cy="170" r="400" fill="url(#halo)"/><circle cx="120" cy="1150" r="460" fill="url(#halo)"/>`) + brand(c) + label(r.angleLabel, 74, 250, c) + textBlock(r.hook, 72, 360, 930, 82, c[3], 800, 1.02) + textBlock(r.subhead, 76, 700, 770, 31, '#B9BBC8', 400, 1.35) + `<rect x="72" y="890" width="936" height="2" fill="url(#g)"/><text x="72" y="955" fill="${c[3]}" font-family="Arial" font-size="22" font-weight="700">Короткая заявка · ответ в Telegram</text>` + cta(r.cta, 72, 1080, 420, c) + grain + end();
}
function editorialPortrait(r, c, index) {
  const asset = index % 2 ? 'portrait-warsaw.png' : 'portrait-apartment.png';
  return base(c) + image(asset) + `<rect width="1080" height="1350" fill="url(#bottomFade)"/><defs><linearGradient id="bottomFade" x1="0" y1="0" x2="0" y2="1"><stop offset=".15" stop-color="#05060A" stop-opacity=".1"/><stop offset=".72" stop-color="#05060A" stop-opacity=".8"/><stop offset="1" stop-color="#05060A"/></linearGradient></defs>` + brand(c) + `<rect x="64" y="780" width="952" height="500" rx="38" fill="#090A12" fill-opacity=".82" stroke="#FFFFFF" stroke-opacity=".18"/>` + label(r.angleLabel, 104, 850, c) + textBlock(r.hook, 100, 935, 840, 62, '#FFFFFF', 800, 1.02) + textBlock(r.subhead, 104, 1130, 700, 27, '#CDD0DA', 400, 1.35) + `<circle cx="930" cy="1185" r="45" fill="${c[1]}"/><path d="M912 1185h34m-12-12 12 12-12 12" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round"/>` + end();
}
function minimalType(r, c) {
  const words = r.hook.split(' '); const big = words[0]; const rest = words.slice(1).join(' ');
  return base(c, `<rect x="680" y="0" width="400" height="1350" fill="${c[4]}"/><circle cx="880" cy="260" r="150" fill="${c[1]}"/>`) + brand(c) + textBlock(big, 78, 345, 545, 76, c[2], 900, 1.0) + textBlock(rest, 80, 505, 535, 56, c[3], 800, 1.05) + textBlock(r.subhead, 82, 800, 520, 29, '#BFC1CA', 400, 1.4) + cta(r.cta, 80, 1084, 430, c, c[3], c[0]) + `<text x="880" y="285" fill="${c[0]}" font-family="Georgia" font-size="70" font-weight="700" text-anchor="middle">EA</text><text x="880" y="455" fill="${c[3]}" opacity=".7" font-family="Arial" font-size="18" font-weight="700" letter-spacing="3" text-anchor="middle">EUROPE AGENCY</text>` + end();
}
function letterCard(r, c) {
  return base(c, `<rect width="1080" height="1350" fill="${c[0]}"/><path d="M0 240L1080 40v160L0 400z" fill="${c[1]}" opacity=".42"/>`) + brand(c) + `<g transform="rotate(-3 540 720)" filter="url(#shadow)"><rect x="88" y="250" width="904" height="880" rx="24" fill="${c[3]}"/><circle cx="922" cy="326" r="36" fill="${c[2]}"/><text x="138" y="350" fill="${c[1]}" font-family="Arial" font-size="19" font-weight="700" letter-spacing="3">ЛИЧНО ДЛЯ ТЕБЯ</text>${textBlock(r.hook, 138, 475, 790, 68, c[0], 800, 1.06)}${textBlock(r.subhead, 142, 770, 720, 29, '#5B5962', 400, 1.4)}<path d="M140 930h660" stroke="${c[4]}" stroke-width="2"/><text x="142" y="1010" fill="${c[0]}" font-family="Georgia" font-size="29" font-style="italic">Europe Agency</text></g>` + cta(r.cta, 320, 1185, 440, c) + end();
}
function checklist(r, c) {
  const points = ['Без опыта', 'С обычного смартфона', 'С поддержкой команды'];
  return base(c, `<circle cx="0" cy="0" r="620" fill="${c[4]}"/><circle cx="1040" cy="1280" r="460" fill="${c[1]}" opacity=".28"/>`) + brand(c) + label('коротко о формате', 76, 250, c) + textBlock(r.hook, 74, 350, 900, 70, c[3], 800, 1.04) + points.map((p, i) => `<g transform="translate(76 ${660+i*118})"><circle cx="32" cy="32" r="30" fill="${c[1]}"/><path d="M18 32l9 10 20-23" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round"/><text x="82" y="43" fill="${c[3]}" font-family="Arial" font-size="32" font-weight="700">${p}</text></g>`).join('') + textBlock(r.subhead, 78, 1050, 780, 27, '#BFC3CD', 400, 1.35) + cta(r.cta, 76, 1178, 420, c) + end();
}
function splitCompare(r, c) {
  return base(c, `<rect x="540" width="540" height="1350" fill="${c[3]}"/>`) + brand(c) + `<text x="72" y="270" fill="${c[2]}" font-family="Arial" font-size="18" font-weight="700" letter-spacing="3">БЕЗ СИСТЕМЫ</text><text x="612" y="270" fill="${c[1]}" font-family="Arial" font-size="18" font-weight="700" letter-spacing="3">С EUROPE AGENCY</text>` + `<text x="72" y="390" fill="#8C8F99" font-family="Arial" font-size="42" font-weight="700">Сложно начать</text><path d="M72 410h360" stroke="#8C8F99" stroke-width="4"/>` + textBlock(r.hook, 612, 390, 390, 54, c[0], 800, 1.03) + textBlock(r.subhead, 612, 760, 380, 26, '#4E5260', 400, 1.35) + `<g transform="translate(72 1000)"><circle cx="74" cy="74" r="72" fill="none" stroke="#555A66" stroke-width="2"/><text x="74" y="86" fill="#777C88" text-anchor="middle" font-family="Arial" font-size="34">?</text></g>` + cta(r.cta, 612, 1110, 390, c) + end();
}
function bigNumber(r, c) {
  const number = r.hook.match(/\$?[\d\s+–-]+(?:месяц|лет)?/u)?.[0]?.trim() || '01';
  return base(c, `<rect x="52" y="190" width="976" height="1000" rx="56" fill="${c[4]}" stroke="#FFFFFF" stroke-opacity=".13"/><circle cx="870" cy="350" r="230" fill="url(#g)" opacity=".8"/>`) + brand(c) + `<text x="92" y="480" fill="${c[2]}" font-family="Arial" font-size="154" font-weight="900" letter-spacing="-8">${esc(number)}</text>` + textBlock(r.hook, 96, 620, 820, 55, c[3], 800, 1.03) + textBlock(r.subhead, 98, 900, 720, 28, '#C3C5CF', 400, 1.35) + cta(r.cta, 96, 1055, 420, c) + end();
}
function phoneFrame(r, c) {
  return base(c, `<circle cx="260" cy="1060" r="500" fill="url(#halo)"/>`) + brand(c) + `<g transform="translate(500 180) rotate(6 240 470)" filter="url(#shadow)"><rect width="470" height="940" rx="70" fill="#050609" stroke="#6D7280" stroke-width="8"/><rect x="22" y="22" width="426" height="896" rx="54" fill="${c[4]}"/><rect x="165" y="35" width="140" height="30" rx="15" fill="#050609"/>${image('workspace-phone.png',22,22,426,896,.38)}<rect x="54" y="600" width="362" height="250" rx="32" fill="#090A12" fill-opacity=".9"/>${textBlock(r.hook,80,660,310,38,'#fff',800,1.03)}<rect x="80" y="795" width="260" height="10" rx="5" fill="${c[2]}"/></g>` + label(r.angleLabel, 72, 300, c) + textBlock(r.subhead, 72, 410, 380, 32, c[3], 600, 1.35) + cta(r.cta, 72, 1075, 380, c) + end();
}
function magazineCover(r, c, index) {
  const asset = index % 2 ? 'portrait-apartment.png' : 'portrait-warsaw.png';
  return base(c) + image(asset) + `<rect width="1080" height="1350" fill="#050509" opacity=".34"/><rect x="36" y="36" width="1008" height="1278" fill="none" stroke="#fff" stroke-width="2"/>` + `<text x="540" y="130" text-anchor="middle" fill="#fff" font-family="Georgia" font-size="64" font-weight="700">EUROPE</text><text x="540" y="170" text-anchor="middle" fill="#fff" font-family="Arial" font-size="17" letter-spacing="9">AGENCY EDIT</text>` + label(r.angleLabel, 78, 450, c, '#fff') + textBlock(r.hook, 76, 540, 800, 72, '#fff', 800, 1.02, 'start', 'Georgia, serif') + `<rect x="76" y="910" width="520" height="180" fill="${c[0]}" fill-opacity=".8"/>` + textBlock(r.subhead, 104, 960, 460, 25, '#fff', 500, 1.32) + cta(r.cta, 76, 1160, 410, c, '#fff', c[0]) + end();
}
function chromeObject(r, c) {
  return base(c) + image('glass-ribbon.png', 360, 100, 720, 900, .92) + `<rect width="1080" height="1350" fill="url(#fadeLeft)"/><defs><linearGradient id="fadeLeft"><stop stop-color="${c[0]}"/><stop offset=".58" stop-color="${c[0]}" stop-opacity=".55"/><stop offset="1" stop-color="${c[0]}" stop-opacity="0"/></linearGradient></defs>` + brand(c) + label('новый формат', 72, 310, c) + textBlock(r.hook, 70, 415, 640, 69, c[3], 800, 1.03) + textBlock(r.subhead, 74, 760, 500, 28, '#C1C4CD', 400, 1.36) + cta(r.cta, 72, 1085, 410, c) + end();
}
function gradientMesh(r, c) {
  return base(c, `<circle cx="180" cy="230" r="420" fill="${c[1]}" filter="url(#blur)"/><circle cx="900" cy="620" r="480" fill="${c[2]}" filter="url(#blur)"/><circle cx="260" cy="1210" r="440" fill="${c[1]}" filter="url(#blur)"/><rect x="52" y="170" width="976" height="1040" rx="70" fill="#0A0B14" fill-opacity=".62" stroke="#fff" stroke-opacity=".24"/>`) + brand(c) + `<text x="86" y="310" fill="${c[3]}" font-family="Arial" font-size="20" font-weight="700" letter-spacing="4">ТВОЙ НОВЫЙ ФОРМАТ</text>` + textBlock(r.hook, 84, 440, 870, 76, '#fff', 800, 1.02) + textBlock(r.subhead, 88, 780, 740, 30, '#E0DFE8', 400, 1.35) + `<rect x="86" y="940" width="904" height="1" fill="#fff" opacity=".3"/>` + cta(r.cta, 86, 1030, 430, c, '#fff', c[0]) + end();
}
function receipt(r, c) {
  const teeth = Array.from({length: 11}, (_, i) => `${155 + i * 70},1070 ${190 + i * 70},1100 ${225 + i * 70},1070`).join(' ');
  return base(c, `<path d="M0 1100L1080 850v500H0z" fill="${c[1]}" opacity=".2"/>`) + brand(c) + `<g filter="url(#shadow)"><rect x="155" y="220" width="770" height="850" fill="#F7F4ED"/><polygon points="${teeth}" fill="#F7F4ED"/>${label(r.angleLabel,210,310,c,c[1])}${textBlock(r.hook,210,420,660,58,c[0],800,1.04)}<path d="M210 690h660" stroke="#C9C4BA" stroke-width="2" stroke-dasharray="12 10"/>${textBlock(r.subhead,210,760,640,27,'#55515B',400,1.35)}<text x="210" y="970" fill="${c[0]}" font-family="monospace" font-size="21">EUROPE AGENCY · TELEGRAM</text></g>` + cta(r.cta, 320, 1160, 440, c) + end();
}
function calendar(r, c) {
  return base(c, `<circle cx="880" cy="1090" r="420" fill="${c[1]}" opacity=".25"/>`) + brand(c) + `<rect x="80" y="250" width="920" height="820" rx="46" fill="${c[4]}" stroke="#fff" stroke-opacity=".18"/><rect x="80" y="250" width="920" height="150" rx="46" fill="url(#g)"/><circle cx="210" cy="250" r="22" fill="${c[0]}"/><circle cx="870" cy="250" r="22" fill="${c[0]}"/><text x="140" y="345" fill="#fff" font-family="Arial" font-size="32" font-weight="700">КОНТЕНТ-ПЛАН</text><text x="905" y="345" fill="#fff" font-family="Arial" font-size="26" font-weight="700" text-anchor="end">1× / МЕСЯЦ</text>` + textBlock(r.hook, 140, 520, 800, 64, c[3], 800, 1.03) + textBlock(r.subhead, 144, 770, 690, 29, '#C3C6D0', 400, 1.35) + `<g transform="translate(140 900)"><rect width="130" height="74" rx="18" fill="${c[1]}"/><text x="65" y="48" text-anchor="middle" fill="#fff" font-family="Arial" font-size="24" font-weight="700">ГОТОВО</text></g>` + cta(r.cta, 80, 1145, 420, c) + end();
}
function blueprint(r, c) {
  const grid = Array.from({length: 14}, (_,i)=>`<path d="M${i*90} 0v1350M0 ${i*90}h1080" stroke="#6EA9FF" stroke-opacity=".09"/>`).join('');
  return base(c, grid + `<path d="M680 260h280v280H680z" fill="none" stroke="${c[2]}" stroke-width="3"/><circle cx="820" cy="400" r="86" fill="none" stroke="${c[1]}" stroke-width="3"/><path d="M640 760h340M640 800h250M640 840h300" stroke="#6EA9FF" stroke-opacity=".55" stroke-width="3"/>`) + brand(c) + label('система старта', 72, 270, c) + textBlock(r.hook, 70, 390, 560, 68, c[3], 800, 1.03) + textBlock(r.subhead, 74, 760, 500, 28, '#BFC7D7', 400, 1.38) + `<text x="72" y="1000" fill="${c[2]}" font-family="monospace" font-size="21">PLAN → SHOOT → SUPPORT</text>` + cta(r.cta, 72, 1120, 420, c) + end();
}
function stickerWall(r, c) {
  const stickers = [['СМАРТФОН',110,300,-8],['БЕЗ ОПЫТА',600,255,6],['РАЗ В МЕСЯЦ',135,925,4],['КОМАНДА',650,980,-5]];
  return base(c, `<circle cx="540" cy="650" r="430" fill="${c[4]}"/>`) + brand(c) + stickers.map(([s,x,y,rot],i)=>`<g transform="rotate(${rot} ${x+140} ${y+45})"><rect x="${x}" y="${y}" width="280" height="90" rx="18" fill="${i%2?c[2]:c[1]}"/><text x="${x+140}" y="${y+57}" text-anchor="middle" fill="#fff" font-family="Arial" font-size="22" font-weight="800">${s}</text></g>`).join('') + `<circle cx="540" cy="675" r="300" fill="${c[0]}" stroke="#fff" stroke-opacity=".18"/>` + textBlock(r.hook, 540, 560, 520, 54, c[3], 800, 1.03, 'middle') + textBlock(r.subhead, 540, 760, 500, 24, '#C8CAD2', 400, 1.35, 'middle') + cta(r.cta, 330, 1130, 420, c) + end();
}
function chatCard(r, c) {
  return base(c, `<circle cx="960" cy="190" r="350" fill="${c[1]}" opacity=".25"/>`) + brand(c) + `<g filter="url(#shadow)"><rect x="80" y="260" width="730" height="210" rx="36" fill="${c[4]}"/><text x="126" y="325" fill="${c[2]}" font-family="Arial" font-size="21" font-weight="700">EUROPE AGENCY</text>${textBlock(r.hook,126,390,630,35,c[3],700,1.12)}<path d="M150 470l-45 42 12-52" fill="${c[4]}"/></g><g filter="url(#shadow)"><rect x="270" y="575" width="730" height="190" rx="36" fill="url(#g)"/>${textBlock(r.subhead,316,645,620,29,'#fff',600,1.25)}<path d="M920 760l45 42-12-52" fill="${c[2]}"/></g>` + `<text x="82" y="940" fill="${c[3]}" font-family="Arial" font-size="34" font-weight="800">Продолжим в Telegram?</text><text x="82" y="990" fill="#AEB2BF" font-family="Arial" font-size="24">Короткая заявка — менеджер ответит лично.</text>` + cta(r.cta, 80, 1115, 430, c) + end();
}
function paperCollage(r, c) {
  return base(c, `<rect width="1080" height="1350" fill="#EDE7DE"/><path d="M0 0h580l-120 1350H0z" fill="${c[0]}"/><path d="M570 0h510v560L730 700z" fill="${c[1]}"/><circle cx="850" cy="1040" r="270" fill="${c[2]}" opacity=".8"/>`) + brand(c) + `<g transform="rotate(-3 530 650)"><rect x="315" y="260" width="700" height="720" fill="#FFFDF8" filter="url(#shadow)"/>${label(r.angleLabel,370,350,c,c[1])}${textBlock(r.hook,370,470,580,61,c[0],800,1.03)}${textBlock(r.subhead,374,760,540,28,'#55505A',400,1.35)}</g>` + `<path d="M240 230l110 40-65 90-100-60z" fill="${c[2]}" opacity=".9"/>` + cta(r.cta, 530, 1080, 430, c, c[0], '#fff') + end();
}
function monospaced(r, c) {
  return base(c, `<rect x="50" y="170" width="980" height="1020" rx="16" fill="#0D1117" stroke="#30363D" stroke-width="2"/><circle cx="92" cy="212" r="9" fill="#FF5F57"/><circle cx="122" cy="212" r="9" fill="#FEBB2E"/><circle cx="152" cy="212" r="9" fill="#28C840"/>`) + brand(c) + `<text x="98" y="320" fill="${c[2]}" font-family="monospace" font-size="23">$ europe_agency --start</text>` + textBlock(r.hook, 98, 450, 850, 59, '#F0F6FC', 800, 1.08, 'start', 'monospace') + `<text x="98" y="790" fill="#7EE787" font-family="monospace" font-size="25">✓ формат найден</text>` + textBlock(r.subhead, 98, 860, 810, 27, '#A7B1BE', 400, 1.35, 'start', 'monospace') + `<rect x="98" y="1060" width="420" height="72" rx="8" fill="${c[1]}"/><text x="128" y="1105" fill="#fff" font-family="monospace" font-size="22" font-weight="700">${esc(r.cta)} →</text>` + end();
}
function luxurySerif(r, c) {
  return base(c, `<circle cx="900" cy="290" r="350" fill="${c[1]}" opacity=".18"/><path d="M72 260h936M72 1090h936" stroke="#D8C8AE" stroke-opacity=".55"/>`) + `<text x="540" y="125" text-anchor="middle" fill="#E6D8C2" font-family="Georgia" font-size="34" letter-spacing="5">EUROPE AGENCY</text>` + label(r.angleLabel, 540, 350, c, '#D8C8AE').replace(`x="540"`, `x="540" text-anchor="middle"`) + textBlock(r.hook, 540, 485, 850, 72, c[3], 500, 1.06, 'middle', 'Georgia, serif') + `<circle cx="540" cy="805" r="6" fill="#D8C8AE"/><path d="M390 805h120M570 805h120" stroke="#D8C8AE"/>` + textBlock(r.subhead, 540, 885, 690, 28, '#C8C2C1', 400, 1.38, 'middle', 'Arial') + cta(r.cta, 330, 1155, 420, c, '#E6D8C2', c[0]) + end();
}
function cityEditorial(r, c, index) {
  const asset = index % 2 ? 'portrait-warsaw.png' : 'portrait-apartment.png';
  return base(c) + image(asset) + `<rect width="1080" height="1350" fill="#060713" opacity=".45"/><rect x="0" y="0" width="430" height="1350" fill="${c[0]}" fill-opacity=".86"/>` + brand(c) + `<text x="72" y="280" fill="${c[2]}" font-family="Arial" font-size="18" font-weight="700" letter-spacing="4">EUROPE · ONLINE</text>` + textBlock(r.hook, 70, 400, 620, 67, '#fff', 800, 1.03) + `<rect x="72" y="760" width="420" height="3" fill="${c[2]}"/>` + textBlock(r.subhead, 72, 830, 430, 27, '#E0E2EA', 400, 1.35) + cta(r.cta, 72, 1120, 410, c) + end();
}
function polaroidGrid(r, c) {
  return base(c, `<circle cx="940" cy="1200" r="480" fill="${c[1]}" opacity=".18"/>`) + brand(c) + `<g transform="translate(610 210) rotate(5 190 250)" filter="url(#shadow)"><rect width="380" height="520" fill="#fff"/>${image('portrait-apartment.png',22,22,336,390)}<text x="30" y="470" fill="#181820" font-family="Georgia" font-size="24">new chapter</text></g><g transform="translate(555 720) rotate(-7 180 230)" filter="url(#shadow)"><rect width="360" height="470" fill="#fff"/>${image('workspace-phone.png',20,20,320,340)}<text x="28" y="425" fill="#181820" font-family="Georgia" font-size="23">content day</text></g>` + label(r.angleLabel, 72, 290, c) + textBlock(r.hook, 70, 410, 500, 66, c[3], 800, 1.03) + textBlock(r.subhead, 74, 785, 420, 27, '#C4C7D0', 400, 1.35) + cta(r.cta, 72, 1115, 410, c) + end();
}
function glassCards(r, c) {
  return base(c) + image('glass-ribbon.png', 0, 0, 1080, 1350, .8) + `<rect width="1080" height="1350" fill="#070812" opacity=".42"/>` + brand(c) + `<g filter="url(#shadow)"><rect x="60" y="245" width="960" height="820" rx="62" fill="#0A0B14" fill-opacity=".68" stroke="#fff" stroke-opacity=".3"/>${label(r.angleLabel,115,350,c)}${textBlock(r.hook,110,465,820,72,'#fff',800,1.03)}${textBlock(r.subhead,114,800,720,29,'#E0E2EA',400,1.35)}<rect x="112" y="930" width="856" height="1" fill="#fff" opacity=".3"/></g>` + cta(r.cta, 110, 1135, 420, c, '#fff', c[0]) + end();
}
function markerNote(r, c) {
  return base(c, `<rect width="1080" height="1350" fill="#F5F0E8"/><path d="M0 180h1080M0 340h1080M0 500h1080M0 660h1080M0 820h1080M0 980h1080M0 1140h1080" stroke="#B6D4F0" stroke-opacity=".6" stroke-width="2"/><path d="M125 0v1350" stroke="#EF8E9A" stroke-width="3" opacity=".6"/>`) + brand(c, false) + `<path d="M170 345c190-50 430-35 735 10" stroke="${c[2]}" stroke-width="26" stroke-linecap="round" opacity=".35"/>` + label('запиши себе', 172, 280, c, c[1]) + textBlock(r.hook, 170, 405, 760, 69, c[0], 800, 1.05, 'start', 'Arial') + textBlock(r.subhead, 172, 760, 700, 30, '#4A4650', 400, 1.4) + `<text x="170" y="1010" fill="${c[1]}" font-family="Georgia" font-size="31" font-style="italic">Europe Agency</text>` + cta(r.cta, 170, 1120, 420, c, c[0], '#fff') + end();
}
function dashboard(r, c) {
  return base(c, `<rect x="50" y="180" width="980" height="1010" rx="42" fill="${c[4]}" stroke="#fff" stroke-opacity=".15"/><rect x="50" y="180" width="980" height="92" rx="42" fill="#11131D"/><circle cx="100" cy="226" r="10" fill="#FF5D5D"/><circle cx="132" cy="226" r="10" fill="#FFCD56"/><circle cx="164" cy="226" r="10" fill="#52D273"/>`) + brand(c) + `<rect x="94" y="330" width="390" height="250" rx="28" fill="${c[0]}"/><text x="128" y="392" fill="#9298A8" font-family="Arial" font-size="18" letter-spacing="2">ТВОЙ ФОРМАТ</text>${textBlock(r.angleLabel,128,470,300,46,c[2],800,1.0)}<rect x="520" y="330" width="466" height="250" rx="28" fill="url(#g)"/><text x="556" y="410" fill="#fff" font-family="Arial" font-size="20" font-weight="700">СТАТУС</text><text x="556" y="500" fill="#fff" font-family="Arial" font-size="58" font-weight="800">ПОДХОДИТ</text>` + textBlock(r.hook, 96, 700, 830, 57, c[3], 800, 1.05) + textBlock(r.subhead, 100, 960, 700, 27, '#BDC1CD', 400, 1.35) + cta(r.cta, 96, 1085, 420, c) + end();
}
function boardingTicket(r, c) {
  return base(c, `<circle cx="80" cy="1220" r="420" fill="${c[1]}" opacity=".22"/>`) + brand(c) + `<g transform="translate(65 260)" filter="url(#shadow)"><rect width="950" height="720" rx="38" fill="#F7F3EC"/><path d="M670 0v720" stroke="#A9A2A7" stroke-width="2" stroke-dasharray="12 12"/><circle cx="670" cy="0" r="28" fill="${c[0]}"/><circle cx="670" cy="720" r="28" fill="${c[0]}"/><text x="60" y="82" fill="${c[1]}" font-family="Arial" font-size="18" font-weight="700" letter-spacing="3">EUROPE AGENCY · BOARDING</text>${textBlock(r.hook,60,190,540,59,c[0],800,1.05)}${textBlock(r.subhead,64,500,520,26,'#59545D',400,1.35)}<text x="720" y="100" fill="#77717A" font-family="Arial" font-size="16" letter-spacing="2">DESTINATION</text><text x="720" y="155" fill="${c[0]}" font-family="Arial" font-size="34" font-weight="800">NEW START</text><path d="M720 245h180" stroke="#C0B9BE"/><text x="720" y="310" fill="#77717A" font-family="Arial" font-size="16">FORMAT</text><text x="720" y="355" fill="${c[0]}" font-family="Arial" font-size="26" font-weight="700">ONLINE</text><g transform="translate(720 450)">${Array.from({length:18},(_,i)=>`<rect x="${i*10}" width="${i%3?4:7}" height="110" fill="${c[0]}"/>`).join('')}</g></g>` + cta(r.cta, 330, 1110, 420, c) + end();
}

const renderers = {
  'neon-offer': neonOffer, 'editorial-portrait': editorialPortrait, 'minimal-type': minimalType,
  'letter-card': letterCard, checklist, 'split-compare': splitCompare, 'big-number': bigNumber,
  'phone-frame': phoneFrame, 'magazine-cover': magazineCover, 'chrome-object': chromeObject,
  'gradient-mesh': gradientMesh, receipt, calendar, blueprint, 'sticker-wall': stickerWall,
  'chat-card': chatCard, 'paper-collage': paperCollage, monospaced, 'luxury-serif': luxurySerif,
  'city-editorial': cityEditorial, 'polaroid-grid': polaroidGrid, 'glass-cards': glassCards,
  'marker-note': markerNote, dashboard, 'boarding-ticket': boardingTicket,
};

for (let i = 0; i < rows.length; i++) {
  const row = rows[i];
  const c = palettes[row.palette] ?? defaults;
  const fn = renderers[row.family];
  if (!fn) throw new Error(`No renderer for ${row.family}`);
  const svg = fn(row, c, i);
  const output = path.join(outDir, `${row.id}.png`);
  await sharp(Buffer.from(svg)).png({ compressionLevel: 9, quality: 100 }).toFile(output);
  if ((i + 1) % 10 === 0) console.log(`Rendered ${i + 1}/100`);
}

await writeFile(path.join(outDir, '.render-complete'), `${new Date().toISOString()}\n`);
console.log(`Done: ${outDir}`);
