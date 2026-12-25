import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const sharp = require(path.resolve('web/node_modules/sharp'));

const SOURCE = '/home/antigravity/upload/fd1e89a8-2370-47ab-a527-3150e0122123/photo-20261225-231713-o2tydp.jpg';
const RES_DIR = path.resolve('android/app/src/main/res');

const LEGACY_SIZES = {
  'mipmap-mdpi': 48,
  'mipmap-hdpi': 72,
  'mipmap-xhdpi': 96,
  'mipmap-xxhdpi': 144,
  'mipmap-xxxhdpi': 192,
};

const ADAPTIVE_SIZES = {
  'mipmap-mdpi': 108,
  'mipmap-hdpi': 162,
  'mipmap-xhdpi': 216,
  'mipmap-xxhdpi': 324,
  'mipmap-xxxhdpi': 432,
};

async function run() {
  if (!fs.existsSync(SOURCE)) {
    throw new Error(`Icon source not found at ${SOURCE}`);
  }

  for (const [folder, size] of Object.entries(LEGACY_SIZES)) {
    const dir = path.join(RES_DIR, folder);
    fs.mkdirSync(dir, { recursive: true });

    // Standard square icon
    await sharp(SOURCE)
      .resize(size, size, { fit: 'cover' })
      .png()
      .toFile(path.join(dir, 'ic_launcher.png'));

    // Round icon mask
    const roundedMask = Buffer.from(
      `<svg width="${size}" height="${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${size / 2}" fill="#fff"/></svg>`
    );
    await sharp(SOURCE)
      .resize(size, size, { fit: 'cover' })
      .composite([{ input: roundedMask, blend: 'dest-in' }])
      .png()
      .toFile(path.join(dir, 'ic_launcher_round.png'));
  }

  // Adaptive icon foreground (safe zone centered on obsidian transparent/navy)
  for (const [folder, size] of Object.entries(ADAPTIVE_SIZES)) {
    const dir = path.join(RES_DIR, folder);
    fs.mkdirSync(dir, { recursive: true });
    const inner = Math.round(size * 0.78);
    const pad = Math.floor((size - inner) / 2);

    const resized = await sharp(SOURCE)
      .resize(inner, inner, { fit: 'cover' })
      .png()
      .toBuffer();

    await sharp({
      create: {
        width: size,
        height: size,
        channels: 4,
        background: { r: 11, g: 15, b: 25, alpha: 1 },
      },
    })
      .composite([{ input: resized, left: pad, top: pad }])
      .png()
      .toFile(path.join(dir, 'ic_launcher_foreground.png'));
  }

  // Adaptive XML
  const anydpi = path.join(RES_DIR, 'mipmap-anydpi-v26');
  fs.mkdirSync(anydpi, { recursive: true });
  const xml = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_background"/>
    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>
</adaptive-icon>
`;
  fs.writeFileSync(path.join(anydpi, 'ic_launcher.xml'), xml);
  fs.writeFileSync(path.join(anydpi, 'ic_launcher_round.xml'), xml);

  // Also save high-res splash/store copy in drawable
  const drawable = path.join(RES_DIR, 'drawable');
  fs.mkdirSync(drawable, { recursive: true });
  await sharp(SOURCE)
    .resize(512, 512, { fit: 'cover' })
    .png()
    .toFile(path.join(drawable, 'apex_logo.png'));

  console.log('Generated all Android launcher & adaptive icons successfully.');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
