import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../../..');
const sourceDir = path.join(root, 'creative_prototypes', 'round-03');
const baseDir = path.join(root, 'creative_prototypes', 'round-04', 'bases');
const projectDir = path.join(root, 'creative_prototypes', 'round-08');
const outputDir = path.join(projectDir, 'output');
await mkdir(outputDir, { recursive: true });

const W = 941;
const H = 1672;

const sources = {
  '01A': '01A-lime-grunge-studio.png',
  '01B': '01B-lime-acrylic-aperture.png',
  '01C': '01C-lime-photobooth.png',
  '02A': '02A-pink-geometric.png',
  '02B': '02B-pink-bubble.png',
  '02C': '02C-pink-contact-sheet.png',
  '03A': '03A-dark-violet-studio.png',
  '03B': '03B-dark-chrome-mirror.png',
  '03C': '03C-dark-glass-phone.png',
  '04A': '04A-surreal-blue-phone.png',
  '04B': '04B-surreal-mint-lens.png',
  '04C': '04C-surreal-lavender-portal.png',
  '05A': '05A-red-rec-button.png',
  '05B': '05B-red-light-tunnel.png',
  '05C': '05C-red-camera-aperture.png',
};

// Generous CTA boxes. Each one is restored from the matching clean photographic
// base with feathered edges; everything else remains pixel-for-pixel Round 03.
const ctaBoxes = {
  '01A': { left: 24, top: 930, width: 346, height: 155 },
  '01B': { left: 196, top: 1450, width: 530, height: 190 },
  '02A': { left: 34, top: 1320, width: 370, height: 145 },
  '02B': { left: 278, top: 1330, width: 390, height: 155 },
  '02C': { left: 48, top: 1470, width: 455, height: 155 },
  '03A': { left: 94, top: 1385, width: 755, height: 220 },
  '03B': { left: 54, top: 1445, width: 575, height: 180 },
  '03C': { left: 212, top: 1495, width: 535, height: 165 },
  '04A': { left: 38, top: 1385, width: 390, height: 175 },
  '04B': { left: 25, top: 1490, width: 390, height: 165 },
  '05A': { left: 215, top: 1470, width: 535, height: 190 },
  '05B': { left: 202, top: 1470, width: 540, height: 195 },
  '05C': { left: 220, top: 1440, width: 540, height: 205 },
};

async function featheredBasePatch(originalPath, basePath, box, feather = 14) {
  const sampleHeight = Math.min(12, box.height);
  const [originalSample, baseSample] = await Promise.all([
    sharp(originalPath).extract({ left: box.left, top: box.top, width: box.width, height: sampleHeight }).stats(),
    sharp(basePath).extract({ left: box.left, top: box.top, width: box.width, height: sampleHeight }).stats(),
  ]);
  const offsets = [0, 1, 2].map((channel) => {
    const delta = originalSample.channels[channel].mean - baseSample.channels[channel].mean;
    return Math.max(-36, Math.min(36, delta));
  });
  const patch = await sharp(basePath)
    .extract(box)
    .linear([1, 1, 1], offsets)
    .ensureAlpha()
    .png()
    .toBuffer();
  const innerW = Math.max(1, box.width - feather * 2);
  const innerH = Math.max(1, box.height - feather * 2);
  const maskSvg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${box.width}" height="${box.height}">
    <rect x="${feather}" y="${feather}" width="${innerW}" height="${innerH}" rx="${feather}" fill="white"/>
  </svg>`);
  const mask = await sharp({
    create: { width: box.width, height: box.height, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
  }).composite([{ input: maskSvg }]).blur(feather / 2).png().toBuffer();
  return sharp(patch).composite([{ input: mask, blend: 'dest-in' }]).png().toBuffer();
}

async function removeOnlyCta(id) {
  const originalPath = path.join(sourceDir, sources[id]);
  const basePath = path.join(baseDir, `${id}.png`);
  const box = ctaBoxes[id];
  const patch = await featheredBasePatch(originalPath, basePath, box);
  return sharp(originalPath)
    .composite([{ input: patch, left: box.left, top: box.top }])
    .png({ compressionLevel: 9 })
    .toBuffer();
}

async function swap01C() {
  const original = path.join(sourceDir, sources['01C']);
  const cleanBase = path.join(baseDir, '01C.png');
  const headline = await sharp(original).extract({ left: 0, top: 850, width: W, height: 690 }).png().toBuffer();
  const visual = await sharp(cleanBase).extract({ left: 0, top: 0, width: W, height: 900 }).png().toBuffer();
  const brand = await sharp(original).extract({ left: 28, top: 35, width: 300, height: 100 }).png().toBuffer();
  return sharp({ create: { width: W, height: H, channels: 4, background: '#050605' } })
    .composite([
      { input: headline, left: 0, top: 105 },
      { input: visual, left: 0, top: 780 },
      { input: brand, left: 28, top: 28 },
    ])
    .png({ compressionLevel: 9 })
    .toBuffer();
}

async function swap04C() {
  const original = path.join(sourceDir, sources['04C']);
  const cleanBase = path.join(baseDir, '04C.png');
  const topBackground = await sharp(cleanBase)
    .extract({ left: 0, top: 930, width: 470, height: 610 })
    .resize(W, 612, { fit: 'fill' })
    .png()
    .toBuffer();
  const headline = await sharp(original)
    .extract({ left: 0, top: 930, width: 480, height: 610 })
    .png()
    .toBuffer();
  const visual = await sharp(cleanBase).extract({ left: 0, top: 0, width: W, height: 1060 }).png().toBuffer();
  return sharp({ create: { width: W, height: H, channels: 4, background: '#D6CCEF' } })
    .composite([
      { input: topBackground, left: 0, top: 0 },
      { input: headline, left: 0, top: 0 },
      { input: visual, left: 0, top: 612 },
    ])
    .png({ compressionLevel: 9 })
    .toBuffer();
}

const ids = Object.keys(sources);
for (const id of ids) {
  const image = id === '01C' ? await swap01C() : id === '04C' ? await swap04C() : await removeOnlyCta(id);
  const out = path.join(outputDir, `EA-R08-${id}.png`);
  await sharp(image).toFile(out);
  console.log(`Rendered ${path.basename(out)}`);
}

const thumbW = 282;
const thumbH = 501;
const gap = 10;
const sheet = sharp({
  create: {
    width: 3 * thumbW + 4 * gap,
    height: 5 * thumbH + 6 * gap,
    channels: 3,
    background: '#111111',
  },
});
const composites = [];
for (let i = 0; i < ids.length; i += 1) {
  const thumb = await sharp(path.join(outputDir, `EA-R08-${ids[i]}.png`))
    .resize(thumbW, thumbH, { fit: 'fill' })
    .png()
    .toBuffer();
  composites.push({
    input: thumb,
    left: gap + (i % 3) * (thumbW + gap),
    top: gap + Math.floor(i / 3) * (thumbH + gap),
  });
}
await sheet.composite(composites).jpeg({ quality: 91 }).toFile(path.join(projectDir, 'contact-sheet.jpg'));
console.log('Rendered contact-sheet.jpg');
