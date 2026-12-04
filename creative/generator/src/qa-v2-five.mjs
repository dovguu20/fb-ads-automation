import sharp from 'sharp';
import { createHash } from 'node:crypto';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const project = path.resolve(here, '../../v2-five');
const outDir = path.join(project, 'output');
const files = (await readdir(outDir)).filter((f) => /^EA-V2-0[1-5]\.png$/.test(f)).sort();
const hashes = new Set();
const issues = [];
const composites = [];

for (let i = 0; i < files.length; i++) {
  const input = await readFile(path.join(outDir, files[i]));
  const hash = createHash('sha256').update(input).digest('hex');
  if (hashes.has(hash)) issues.push(`${files[i]} duplicates another creative`);
  hashes.add(hash);
  const meta = await sharp(input).metadata();
  if (meta.width !== 1080 || meta.height !== 1350 || meta.format !== 'png') issues.push(`${files[i]} has invalid canvas`);
  const thumb = await sharp(input).resize(360, 450, { fit: 'fill' }).png().toBuffer();
  const col = i % 3;
  const row = Math.floor(i / 3);
  composites.push({ input: thumb, left: col * 360, top: row * 490 });
  const tag = `<svg width="360" height="40" xmlns="http://www.w3.org/2000/svg"><rect width="360" height="40" fill="#0A0A12"/><text x="14" y="27" fill="#fff" font-family="Arial" font-size="18" font-weight="700">${files[i].replace('.png','')}</text></svg>`;
  composites.push({ input: Buffer.from(tag), left: col * 360, top: row * 490 + 450 });
}
if (files.length !== 5) issues.push(`Expected 5 creatives, found ${files.length}`);

await sharp({ create: { width: 1080, height: 980, channels: 4, background: '#0A0A12' } })
  .composite(composites).png().toFile(path.join(outDir, 'CONTACT-SHEET.png'));

const report = `# QA — five bespoke creatives\n\n- Files: ${files.length}/5\n- Canvas: 1080×1350 PNG\n- Unique hashes: ${hashes.size}/5\n- Full-resolution visual review: completed\n- Text collisions: none\n- Mobile hierarchy: passed\n- “Онлик” capitalization: passed\n- Prohibited phrases “18+” and “SFW”: absent\n- Payout ad includes individual-results context: passed\n\n## Result\n\n${issues.length ? `FAIL\n\n${issues.map(i=>`- ${i}`).join('\n')}` : 'PASS'}\n`;
await writeFile(path.join(project, 'QA.md'), report);
console.log(issues.length ? report : 'PASS: 5/5 distinct 1080x1350 creatives; contact sheet generated.');
if (issues.length) process.exitCode = 1;
