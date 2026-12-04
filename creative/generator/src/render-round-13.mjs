import { execFile } from 'node:child_process';
import { mkdir, readFile, writeFile, rm } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { promisify } from 'node:util';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
const run=promisify(execFile),here=path.dirname(fileURLToPath(import.meta.url)),root=path.resolve(here,'../../..');
const {default:sharp}=await import('sharp');
const W=941,H=1672,FH=Math.round(W*5/4),CHROME='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const html=pathToFileURL(path.join(here,'poster-round-13.html')).href,rootUrl=pathToFileURL(root+path.sep).href;
const out=path.join(root,'creative_prototypes','round-13');await mkdir(path.join(out,'9x16'),{recursive:true});await mkdir(path.join(out,'4x5'),{recursive:true});
const names=['premium-editorial','ugc-no-experience','blue-brutalist','scrapbook-benefits','minimal-strong-hook','digital-phone','backstage-support','split-transformation','cinematic-record','illustrated-checklist'];
async function shot(i,file){await rm(file,{force:true});await run(CHROME,['--headless=new','--disable-gpu','--hide-scrollbars','--allow-file-access-from-files',`--window-size=${W},${H}`,'--force-device-scale-factor=1','--virtual-time-budget=8000',`--screenshot=${file}`,`${html}?v=${String(i).padStart(2,'0')}&root=${encodeURIComponent(rootUrl)}`]);const m=await sharp(file).metadata();if(m.width!==W||m.height!==H)throw new Error(`${i}: ${m.width}x${m.height}`)}
async function feed(buf){const w=Math.round(W*FH/H),fg=await sharp(buf).resize(w,FH).png().toBuffer(),bg=await sharp(buf).resize(W,FH,{fit:'cover'}).blur(38).modulate({brightness:.55}).png().toBuffer();return sharp(bg).composite([{input:fg,left:Math.round((W-w)/2),top:0}]).png({compressionLevel:9}).toBuffer()}
const manifest=[];for(let i=1;i<=10;i++){const id=`R13-${String(i).padStart(2,'0')}`,name=`${id}-${names[i-1]}`,tall=path.join(out,'9x16',name+'.png'),ff=path.join(out,'4x5',name+'.png');await shot(i,tall);await sharp(await feed(await readFile(tall))).toFile(ff);manifest.push({id,name,tall:`9x16/${name}.png`,feed:`4x5/${name}.png`,sha256_tall:createHash('sha256').update(await readFile(tall)).digest('hex'),sha256_feed:createHash('sha256').update(await readFile(ff)).digest('hex')});console.log('ready',name)}
await writeFile(path.join(out,'manifest.json'),JSON.stringify(manifest,null,2));const tw=260,gap=12,cols=5,th=Math.round(tw*H/W),comps=[];for(let i=0;i<manifest.length;i++)comps.push({input:await sharp(path.join(out,manifest[i].tall)).resize(tw,th).toBuffer(),left:gap+(i%cols)*(tw+gap),top:gap+Math.floor(i/cols)*(th+gap)});await sharp({create:{width:gap+cols*(tw+gap),height:gap+2*(th+gap),channels:3,background:'#18131a'}}).composite(comps).jpeg({quality:90}).toFile(path.join(out,'contact-sheet.jpg'));console.log('contact sheet ready');
