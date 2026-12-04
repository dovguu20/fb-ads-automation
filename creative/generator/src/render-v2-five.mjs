import sharp from 'sharp';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const project = path.join(root, 'v2-five');
const assetsDir = path.join(project, 'assets');
const outDir = path.join(project, 'output');
await mkdir(outDir, { recursive: true });

const W = 1080;
const H = 1350;
const font = 'Arial, Helvetica, sans-serif';
const serif = 'Georgia, Times New Roman, serif';
const esc = (s) => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const imageData = {};
for (const name of ['01-warsaw-editorial.png', '02-monthly-flatlay.png', '03-smartphone-product.png', '04-manager-support.png']) {
  const buf = await sharp(path.join(assetsDir, name)).resize(W, H, { fit: 'cover' }).png().toBuffer();
  imageData[name] = `data:image/png;base64,${buf.toString('base64')}`;
}

const img = (name, x=0, y=0, w=W, h=H, opacity=1, transform='') => `<image href="${imageData[name]}" x="${x}" y="${y}" width="${w}" height="${h}" opacity="${opacity}" preserveAspectRatio="xMidYMid slice" ${transform ? `transform="${transform}"` : ''}/>`;
const line = (text, x, y, size, fill='#fff', weight=800, anchor='start', family=font, spacing=-1.5) => `<text x="${x}" y="${y}" fill="${fill}" font-family="${family}" font-size="${size}" font-weight="${weight}" text-anchor="${anchor}" letter-spacing="${spacing}">${esc(text)}</text>`;
const multiline = (lines, x, y, size, gap, fill='#fff', weight=800, anchor='start', family=font) => lines.map((t,i)=>line(t,x,y+i*gap,size,fill,weight,anchor,family)).join('');
const brand = (x=64,y=64,dark=false) => `<g transform="translate(${x} ${y})"><circle cx="25" cy="25" r="24" fill="${dark?'#0A0A12':'none'}" stroke="${dark?'#0A0A12':'#fff'}" stroke-width="2"/><text x="25" y="32" text-anchor="middle" fill="${dark?'#fff':'#fff'}" font-family="${serif}" font-size="18" font-weight="700">EA</text><text x="66" y="33" fill="${dark?'#0A0A12':'#fff'}" font-family="${font}" font-size="23" font-weight="800">Europe Agency</text></g>`;
const arrowButton = (label, x, y, w, fill, color='#fff') => `<g><rect x="${x}" y="${y}" width="${w}" height="86" rx="43" fill="${fill}"/><text x="${x+34}" y="${y+55}" fill="${color}" font-family="${font}" font-size="25" font-weight="800">${esc(label)}</text><circle cx="${x+w-48}" cy="${y+43}" r="26" fill="${color}" fill-opacity=".16"/><path d="M${x+w-60} ${y+43}h23m-9-9 9 9-9 9" fill="none" stroke="${color}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></g>`;
const texture = `<filter id="grain"><feTurbulence baseFrequency=".9" numOctaves="2" seed="7" type="fractalNoise"/><feColorMatrix values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 .10 0"/></filter><rect width="1080" height="1350" filter="url(#grain)" opacity=".2"/>`;
const start = (defs='') => `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1350" viewBox="0 0 1080 1350"><defs>${defs}<filter id="shadow"><feDropShadow dx="0" dy="22" stdDeviation="24" flood-color="#000" flood-opacity=".32"/></filter></defs>`;

const creative1 = start(`<linearGradient id="c1fade" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#050713" stop-opacity=".98"/><stop offset=".55" stop-color="#050713" stop-opacity=".78"/><stop offset="1" stop-color="#050713" stop-opacity=".05"/></linearGradient><linearGradient id="c1bottom" x1="0" y1="0" x2="0" y2="1"><stop offset=".55" stop-color="#050713" stop-opacity="0"/><stop offset="1" stop-color="#050713" stop-opacity=".92"/></linearGradient>`) +
  img('01-warsaw-editorial.png') + `<rect width="1080" height="1350" fill="url(#c1fade)"/><rect width="1080" height="1350" fill="url(#c1bottom)"/>` + brand() +
  line('НАБОР МОДЕЛЕЙ • EUROPE', 66, 218, 17, '#7BE7EC', 800, 'start', font, 3) +
  multiline(['РАБОТА', 'НА ОНЛИКЕ'], 64, 330, 88, 92, '#fff', 900) +
  `<rect x="64" y="552" width="490" height="66" rx="33" fill="#8A5CF6"/>${line('С КОМАНДОЙ, НЕ В ОДИНОЧКУ', 96, 595, 19, '#fff', 800, 'start', font, .2)}` +
  `<g transform="translate(64 704)"><circle cx="12" cy="12" r="12" fill="#65DCE2"/>${line('Обучение с нуля', 38, 21, 25, '#fff', 700)}<circle cx="12" cy="71" r="12" fill="#65DCE2"/>${line('Личный менеджер', 38, 80, 25, '#fff', 700)}<circle cx="12" cy="130" r="12" fill="#65DCE2"/>${line('Готовый контент-план', 38, 139, 25, '#fff', 700)}</g>` +
  line('Условия и формат менеджер объяснит лично в Telegram.', 66, 1015, 23, '#CDD0DB', 400, 'start', font, 0) +
  arrowButton('Узнать условия', 64, 1100, 380, '#8A5CF6') + texture + `</svg>`;

const creative2 = start(`<linearGradient id="c2fade" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#17101D" stop-opacity=".9"/><stop offset=".35" stop-color="#17101D" stop-opacity=".1"/><stop offset=".72" stop-color="#17101D" stop-opacity=".08"/><stop offset="1" stop-color="#17101D" stop-opacity=".92"/></linearGradient>`) +
  img('02-monthly-flatlay.png') + `<rect width="1080" height="1350" fill="url(#c2fade)"/>` + brand() +
  `<g filter="url(#shadow)" transform="rotate(-2 530 292)"><rect x="54" y="165" width="972" height="250" rx="30" fill="#F4EEE5"/>${line('КОНТЕНТ-СЪЁМКА', 98, 260, 66, '#120D17', 900)}${line('РАЗ В МЕСЯЦ', 98, 344, 66, '#120D17', 900)}<circle cx="913" cy="290" r="61" fill="#FF765F"/>${line('1×', 913, 310, 36, '#fff', 900, 'middle')}</g>` +
  `<g transform="translate(64 890)"><rect width="952" height="316" rx="34" fill="#110D18" fill-opacity=".91" stroke="#fff" stroke-opacity=".14"/>${line('Команда готовит план и примеры заранее.', 40, 78, 29, '#fff', 700)}<g transform="translate(40 116)"><rect width="176" height="46" rx="23" fill="#2B2132"/>${line('план',88,30,18,'#F7D6CB',800,'middle',font,1)}<rect x="190" width="190" height="46" rx="23" fill="#2B2132"/>${line('примеры',285,30,18,'#F7D6CB',800,'middle',font,1)}<rect x="394" width="216" height="46" rx="23" fill="#2B2132"/>${line('поддержка',502,30,18,'#F7D6CB',800,'middle',font,1)}</g>${arrowButton('Оставить заявку',40,196,390,'#FF765F')}</g>` + texture + `</svg>`;

const creative3 = start(`<linearGradient id="c3fade" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#E7E0FF" stop-opacity=".2"/><stop offset=".58" stop-color="#E7E0FF" stop-opacity="0"/><stop offset="1" stop-color="#A58AEC" stop-opacity=".35"/></linearGradient>`) +
  img('03-smartphone-product.png') + `<rect width="1080" height="1350" fill="url(#c3fade)"/>` + brand(64,58,true) +
  `<g transform="translate(64 170)"><rect width="260" height="54" rx="27" fill="#0A0A12"/>${line('СТАРТ С НУЛЯ',130,36,18,'#fff',800,'middle',font,2)}</g>` +
  multiline(['ОПЫТ', 'НЕ НУЖЕН.'], 64, 330, 84, 88, '#090912', 900) +
  multiline(['СМАРТФОНА', 'ДОСТАТОЧНО.'], 64, 530, 58, 64, '#50369D', 900) +
  `<g transform="translate(64 1112)" filter="url(#shadow)"><rect width="952" height="132" rx="36" fill="#0A0A12"/>${line('Мы обучаем и даём понятный план.', 38, 52, 24, '#DAD6E7', 600)}${line('Подать заявку', 38, 99, 26, '#fff', 800)}<circle cx="887" cy="66" r="43" fill="#8A5CF6"/><path d="M866 66h39m-14-14 14 14-14 14" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round"/></g>` + texture + `</svg>`;

const creative4 = start(`<linearGradient id="c4fade" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#0C0A0D" stop-opacity=".92"/><stop offset=".43" stop-color="#0C0A0D" stop-opacity=".08"/><stop offset="1" stop-color="#0C0A0D" stop-opacity=".94"/></linearGradient><linearGradient id="offer" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#F2C5FF"/><stop offset="1" stop-color="#7BE4E8"/></linearGradient>`) +
  img('04-manager-support.png') + `<rect width="1080" height="1350" fill="url(#c4fade)"/>` + brand() +
  line('ВЫПЛАТЫ МОДЕЛЕЙ', 64, 215, 18, '#F4C6FF', 800, 'start', font, 3) +
  line('ОТ $1 000', 62, 320, 82, '#fff', 900) + line('ДО $5 000', 62, 408, 82, '#fff', 900) +
  `<rect x="64" y="448" width="290" height="62" rx="31" fill="url(#offer)"/>${line('В МЕСЯЦ',209,490,23,'#111018',900,'middle',font,1.5)}` +
  `<g transform="translate(64 930)" filter="url(#shadow)"><rect width="952" height="294" rx="36" fill="#0C0A0D" fill-opacity=".9" stroke="#fff" stroke-opacity=".16"/>${line('Процентная оплата',38,62,26,'#fff',700)}${line('Аванс доступен после 2 недель',38,108,26,'#fff',700)}${line('Результат зависит от работы и индивидуальных показателей.',38,157,19,'#AFAAB5',400,'start',font,0)}${arrowButton('Узнать детали',38,184,350,'#8A5CF6')}</g>` + texture + `</svg>`;

const creative5 = start(`<clipPath id="circleA"><circle cx="852" cy="235" r="185"/></clipPath><clipPath id="circleB"><circle cx="220" cy="1080" r="180"/></clipPath><linearGradient id="c5grad" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#8D5BFF"/><stop offset="1" stop-color="#54D8E0"/></linearGradient>`) +
  `<rect width="1080" height="1350" fill="#F5F1EA"/><circle cx="1010" cy="40" r="330" fill="#D8C9FF"/><circle cx="20" cy="1320" r="340" fill="#BCEFF0"/>` +
  img('01-warsaw-editorial.png',667,50,370,370,1) .replace('<image ', '<image clip-path="url(#circleA)" ') +
  img('02-monthly-flatlay.png',40,900,360,360,1).replace('<image ', '<image clip-path="url(#circleB)" ') +
  brand(64,58,true) +
  line('БЫСТРАЯ ПРОВЕРКА', 64, 200, 18, '#7851D8', 800, 'start', font, 3) +
  multiline(['ТЕБЕ ПОДХОДИТ', 'РАБОТА', 'НА ОНЛИКЕ?'], 62, 320, 68, 74, '#0A0A12', 900) +
  `<g transform="translate(470 620)"><rect width="546" height="92" rx="24" fill="#fff" stroke="#DAD4E0"/>${line('01',32,57,18,'#8A5CF6',900)}${line('Готова создавать контент',82,58,24,'#0A0A12',700)}<rect y="110" width="546" height="92" rx="24" fill="#fff" stroke="#DAD4E0"/>${line('02',32,167,18,'#8A5CF6',900)}${line('Хочешь работать с командой',82,168,24,'#0A0A12',700)}<rect y="220" width="546" height="92" rx="24" fill="#fff" stroke="#DAD4E0"/>${line('03',32,277,18,'#8A5CF6',900)}${line('Смартфон уже есть',82,278,24,'#0A0A12',700)}</g>` +
  `<g transform="translate(470 1045)" filter="url(#shadow)"><rect width="546" height="120" rx="34" fill="url(#c5grad)"/>${line('Проверить формат',38,72,27,'#fff',800)}<circle cx="480" cy="60" r="35" fill="#fff" fill-opacity=".2"/><path d="M463 60h32m-12-12 12 12-12 12" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round"/></g>` +
  line('Короткая заявка • детали в Telegram', 470, 1210, 20, '#57515F', 500, 'start', font, 0) + texture + `</svg>`;

const creatives = [creative1, creative2, creative3, creative4, creative5];
for (let i = 0; i < creatives.length; i++) {
  const name = `EA-V2-0${i+1}.png`;
  await sharp(Buffer.from(creatives[i])).png({ compressionLevel: 9 }).toFile(path.join(outDir, name));
  console.log(`Rendered ${name}`);
}

const meta = [
  { id: 'EA-V2-01', concept: 'Direct Онлик + team', funnel: 'F3-B', hook: 'Работа на Онлике — с командой, а не в одиночку' },
  { id: 'EA-V2-02', concept: 'Monthly content plan', funnel: 'F5-B', hook: 'Контент-съёмка раз в месяц' },
  { id: 'EA-V2-03', concept: 'Smartphone starter kit', funnel: 'F2-B', hook: 'Опыт не нужен. Смартфона достаточно.' },
  { id: 'EA-V2-04', concept: 'Offer-first payout', funnel: 'F4-B', hook: 'От $1 000 до $5 000 в месяц' },
  { id: 'EA-V2-05', concept: 'Qualification quiz collage', funnel: 'F3-B', hook: 'Тебе подходит работа на Онлике?' },
];
await writeFile(path.join(project, 'creative-map.json'), `${JSON.stringify(meta, null, 2)}\n`);
