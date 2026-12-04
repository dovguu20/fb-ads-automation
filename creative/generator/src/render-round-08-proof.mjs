import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../../..');
const sourceDir = path.join(root, 'creative_prototypes', 'round-03');
const baseDir = path.join(root, 'creative_prototypes', 'round-04', 'bases');
const outputDir = path.join(root, 'creative_prototypes', 'round-08-proof');

await mkdir(outputDir, { recursive: true });

const original = path.join(sourceDir, '01C-lime-photobooth.png');
const cleanBase = path.join(baseDir, '01C.png');

// Preserve the approved Round 03 typography as pixels.  The proof only swaps
// the two existing composition zones and omits the original CTA zone.
const headlineBlock = await sharp(original)
  .extract({ left: 0, top: 850, width: 941, height: 690 })
  .png()
  .toBuffer();

const visualBlock = await sharp(cleanBase)
  .extract({ left: 0, top: 0, width: 941, height: 900 })
  .png()
  .toBuffer();

const brand = await sharp(original)
  .extract({ left: 28, top: 35, width: 300, height: 100 })
  .png()
  .toBuffer();

await sharp({
  create: {
    width: 941,
    height: 1672,
    channels: 4,
    background: '#050605',
  },
})
  .composite([
    { input: headlineBlock, left: 0, top: 105 },
    { input: visualBlock, left: 0, top: 780 },
    { input: brand, left: 28, top: 28 },
  ])
  .png({ compressionLevel: 9 })
  .toFile(path.join(outputDir, 'EA-R08-PROOF-01C.png'));

console.log('Rendered EA-R08-PROOF-01C.png');
