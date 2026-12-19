import fs from "node:fs";
import path from "node:path";
import AdmZip from "adm-zip";
import sharp from "sharp";

const ROOT = process.cwd();
const ZIP_NAME = "make_first_as_any_baloons_cb427c37_1080p-frames.zip";
const ZIP_PATH = path.join(ROOT, ZIP_NAME);
const OUT_DIR = path.join(ROOT, "public", "frames");
const META_PATH = path.join(ROOT, "src", "config", "frames-meta.json");

// Target width keeps crisp retina-like quality while slashing 514 MB -> ~15-22 MB
const TARGET_WIDTH = 1440;
const WEBP_QUALITY = 80;
const CONCURRENCY = 6;

async function main() {
  if (!fs.existsSync(ZIP_PATH)) {
    throw new Error(`Zip archive not found at: ${ZIP_PATH}`);
  }

  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.mkdirSync(path.dirname(META_PATH), { recursive: true });

  console.log(`Opening ${ZIP_NAME}...`);
  const zip = new AdmZip(ZIP_PATH);
  const entries = zip
    .getEntries()
    .filter((e) => !e.isDirectory && /\.(png|jpe?g|webp)$/i.test(e.entryName))
    .sort((a, b) => a.entryName.localeCompare(b.entryName, undefined, { numeric: true }));

  console.log(`Found ${entries.length} frames. Converting to WebP (${TARGET_WIDTH}px wide, q=${WEBP_QUALITY})...`);

  const start = Date.now();
  let totalBytes = 0;
  let processed = 0;
  let outWidth = TARGET_WIDTH;
  let outHeight = 810;

  async function processEntry(entry, index) {
    const outName = `frame-${String(index + 1).padStart(4, "0")}.webp`;
    const outPath = path.join(OUT_DIR, outName);
    const buffer = entry.getData();

    // Keep frame 1 extra sharp so the resting landing screen looks razor clean
    const isHeroFrame = index === 0 || index === entries.length - 1;
    const width = isHeroFrame ? 1920 : TARGET_WIDTH;
    const quality = isHeroFrame ? 88 : WEBP_QUALITY;

    const result = await sharp(buffer)
      .resize({ width, withoutEnlargement: true })
      .webp({ quality, effort: 4 })
      .toBuffer({ resolveWithObject: true });

    if (index === 1) {
      outWidth = result.info.width;
      outHeight = result.info.height;
    }

    fs.writeFileSync(outPath, result.data);
    totalBytes += result.data.length;
    processed += 1;

    if (processed % 24 === 0 || processed === entries.length) {
      const pct = Math.round((processed / entries.length) * 100);
      const mb = (totalBytes / (1024 * 1024)).toFixed(1);
      console.log(`  [${pct}%] ${processed}/${entries.length} frames (${mb} MB so far)`);
    }
  }

  // Process in controlled parallel batches
  for (let i = 0; i < entries.length; i += CONCURRENCY) {
    const batch = entries.slice(i, i + CONCURRENCY);
    await Promise.all(batch.map((entry, offset) => processEntry(entry, i + offset)));
  }

  const meta = {
    frameCount: entries.length,
    pattern: "/frames/frame-{index}.webp",
    padLength: 4,
    startIndex: 1,
    fps: 24,
    sourceWidth: 1920,
    sourceHeight: 1080,
    sequenceWidth: outWidth,
    sequenceHeight: outHeight,
    totalBytes,
    // Measured directly from frame-0001.png (1920x1080)
    launchButton: {
      x: 724,
      y: 717,
      width: 471,
      height: 83,
    },
  };

  fs.writeFileSync(META_PATH, JSON.stringify(meta, null, 2) + "\n");

  const elapsed = ((Date.now() - start) / 1000).toFixed(1);
  const totalMB = (totalBytes / (1024 * 1024)).toFixed(1);
  console.log(`\nDone! Converted ${entries.length} frames in ${elapsed}s -> ${totalMB} MB total.`);
  console.log(`Saved metadata to ${META_PATH}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
