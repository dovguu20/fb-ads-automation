import sharp from 'sharp';
import { createHash } from 'node:crypto';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const feedDir = path.join(root, 'output/feed-4x5');
const sheetDir = path.join(root, 'output/contact-sheets');
const rows = JSON.parse(await readFile(path.join(root, 'planning/matrix-final.json'), 'utf8'));
await mkdir(sheetDir, { recursive: true });

const files = (await readdir(feedDir)).filter((f) => /^EA-\d{3}\.png$/.test(f)).sort();
const problems = [];
const hashes = new Map();
const metrics = [];

for (const file of files) {
  const full = path.join(feedDir, file);
  const input = await readFile(full);
  const hash = createHash('sha256').update(input).digest('hex');
  if (hashes.has(hash)) problems.push(`${file}: exact duplicate of ${hashes.get(hash)}`);
  hashes.set(hash, file);
  const img = sharp(input);
  const meta = await img.metadata();
  const stats = await img.stats();
  if (meta.width !== 1080 || meta.height !== 1350 || meta.format !== 'png') {
    problems.push(`${file}: expected 1080x1350 PNG, got ${meta.width}x${meta.height} ${meta.format}`);
  }
  if (input.length < 20_000) problems.push(`${file}: suspiciously small (${input.length} bytes)`);
  metrics.push({ file, bytes: input.length, entropy: stats.entropy, sharpness: stats.sharpness });
}

if (files.length !== 100) problems.push(`Expected 100 PNG files, found ${files.length}`);
if (rows.length !== 100) problems.push(`Expected 100 matrix rows, found ${rows.length}`);
for (const row of rows) if (!files.includes(`${row.id}.png`)) problems.push(`${row.id}: missing render`);

const thumbW = 216;
const thumbH = 270;
const labelH = 34;
const cols = 5;
const rowsPerSheet = 4;
const perSheet = cols * rowsPerSheet;
const sheetW = cols * thumbW;
const sheetH = rowsPerSheet * (thumbH + labelH);

for (let page = 0; page < 5; page++) {
  const slice = files.slice(page * perSheet, (page + 1) * perSheet);
  const composites = [];
  for (let i = 0; i < slice.length; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const left = col * thumbW;
    const top = row * (thumbH + labelH);
    const thumb = await sharp(path.join(feedDir, slice[i])).resize(thumbW, thumbH, { fit: 'fill' }).png().toBuffer();
    composites.push({ input: thumb, left, top });
    const id = slice[i].replace('.png', '');
    const matrix = rows.find((r) => r.id === id);
    const labelSvg = `<svg width="${thumbW}" height="${labelH}" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="#0b0c13"/><text x="10" y="23" fill="#fff" font-family="Arial" font-size="14" font-weight="700">${id} · ${matrix.family}</text></svg>`;
    composites.push({ input: Buffer.from(labelSvg), left, top: top + thumbH });
  }
  await sharp({ create: { width: sheetW, height: sheetH, channels: 4, background: '#0b0c13' } })
    .composite(composites).png({ compressionLevel: 9 }).toFile(path.join(sheetDir, `sheet-${String(page + 1).padStart(2, '0')}.png`));
}

const allThumbW = 108;
const allThumbH = 135;
const allComposites = [];
for (let i = 0; i < files.length; i++) {
  const thumb = await sharp(path.join(feedDir, files[i])).resize(allThumbW, allThumbH, { fit: 'fill' }).jpeg({ quality: 78 }).toBuffer();
  allComposites.push({ input: thumb, left: (i % 10) * allThumbW, top: Math.floor(i / 10) * allThumbH });
}
await sharp({ create: { width: 1080, height: 1350, channels: 3, background: '#090a10' } })
  .composite(allComposites).jpeg({ quality: 88 }).toFile(path.join(sheetDir, 'all-100.jpg'));

const byFamily = Object.entries(rows.reduce((a, r) => ((a[r.family] = (a[r.family] || 0) + 1), a), {}));
const byAngle = Object.entries(rows.reduce((a, r) => ((a[r.angle] = (a[r.angle] || 0) + 1), a), {}));
const avg = (key) => metrics.reduce((s, m) => s + m[key], 0) / Math.max(1, metrics.length);
const minMetric = (key) => metrics.reduce((a, b) => a[key] < b[key] ? a : b, metrics[0]);
const maxMetric = (key) => metrics.reduce((a, b) => a[key] > b[key] ? a : b, metrics[0]);
const report = `# Europe Agency creative QA\n\n## Result\n\n${problems.length ? `FAIL — ${problems.length} issue(s).` : 'PASS — all automated gates passed.'}\n\n## Automated checks\n\n- Files: ${files.length}/100\n- Matrix rows: ${rows.length}/100\n- Canvas: 1080×1350 PNG\n- Exact duplicate hashes: ${files.length - hashes.size}\n- Visual families: ${byFamily.length} (${byFamily.map(([k,v]) => `${k}: ${v}`).join(', ')})\n- Messaging angles: ${byAngle.length} (${byAngle.map(([k,v]) => `${k}: ${v}`).join(', ')})\n- Average entropy: ${avg('entropy').toFixed(2)}\n- Entropy range: ${minMetric('entropy').file} ${minMetric('entropy').entropy.toFixed(2)} → ${maxMetric('entropy').file} ${maxMetric('entropy').entropy.toFixed(2)}\n\n## Problems\n\n${problems.length ? problems.map((p) => `- ${p}`).join('\n') : '- None.'}\n\n## Human visual audit\n\nContact sheets are generated in \`output/contact-sheets\`. Review targets: mobile legibility, no text collisions, clear visual hierarchy, no misleading testimonial framing, and consistency of the exact claims.\n`;
await writeFile(path.join(root, 'output/QA_REPORT.md'), report);

const catalog = ['# Europe Agency — 100 static creatives', '', '| ID | Hook | Family | Funnel | Wave | Risk |', '|---|---|---|---|---:|---|'];
for (const row of rows) catalog.push(`| ${row.id} | ${row.hook.replaceAll('|','/')} | ${row.family} | ${row.funnel} | ${row.testWave} | ${row.riskTier} |`);
await writeFile(path.join(root, 'output/CATALOG.md'), `${catalog.join('\n')}\n`);

console.log(problems.length ? report : `PASS: ${files.length} files, ${hashes.size} unique hashes, 5 contact sheets generated.`);
if (problems.length) process.exitCode = 1;
