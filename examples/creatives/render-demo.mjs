import {createRequire} from 'node:module';
const require=createRequire(new URL('../../creative/generator/package.json',import.meta.url));
const sharp=require('sharp');
import {mkdir} from 'node:fs/promises';
await mkdir('output',{recursive:true});
const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1350"><rect width="1080" height="1350" fill="#070406"/><text x="70" y="140" fill="#ff2f92" font-family="sans-serif" font-size="36">EUROPE AGENCY</text><text x="70" y="550" fill="white" font-family="sans-serif" font-size="78">Создавай контент</text><text x="70" y="670" fill="#ff8bc3" font-family="sans-serif" font-size="58">Узнай условия работы</text><text x="70" y="1190" fill="white" font-family="sans-serif" font-size="30">18+ · Подробности до начала сотрудничества</text></svg>`;
await sharp(Buffer.from(svg)).png().toFile('output/creative-demo.png');
console.log('output/creative-demo.png');
