import fs from "node:fs";
import path from "node:path";
import AdmZip from "adm-zip";
import sharp from "sharp";

const ROOT = process.cwd();
const ZIP_PATH = path.join(ROOT, "make_first_as_any_baloons_cb427c37_1080p-frames.zip");
const LOGO_SRC =
  "C:/Users/chandu/.gemini/antigravity/brain/d71f4098-668f-4f68-9246-c1976715685a/.user_uploaded/media_1797680172659_6c33430b.jpg";
const LOGO_OUT = path.join(ROOT, "public", "images", "ntravel-logo.png");
const SCRATCH =
  "C:/Users/chandu/.gemini/antigravity/brain/d71f4098-668f-4f68-9246-c1976715685a/scratch";

fs.mkdirSync(path.join(ROOT, "public", "images"), { recursive: true });
fs.mkdirSync(SCRATCH, { recursive: true });

// Extract clean white-on-transparent PNG of the official Ntravel logo
async function extractOfficialLogo() {
  const { data, info } = await sharp(LOGO_SRC).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const bgR = data[(20 * w + 20) * 3];
  const bgG = data[(20 * w + 20) * 3 + 1];
  const bgB = data[(20 * w + 20) * 3 + 2];

  const out = Buffer.alloc(w * h * 4);
  const dR = 255 - bgR;
  const dG = 255 - bgG;
  const dB = 255 - bgB;
  const len2 = dR * dR + dG * dG + dB * dB;

  for (let i = 0; i < w * h; i++) {
    const r = data[i * 3];
    const g = data[i * 3 + 1];
    const b = data[i * 3 + 2];
    let t = ((r - bgR) * dR + (g - bgG) * dG + (b - bgB) * dB) / len2;
    t = Math.max(0, Math.min(1, (t - 0.14) / 0.72));
    out[i * 4] = 255;
    out[i * 4 + 1] = 255;
    out[i * 4 + 2] = 255;
    out[i * 4 + 3] = Math.round(t * 255);
  }

  const trimmed = await sharp(out, { raw: { width: w, height: h, channels: 4 } })
    .trim({ threshold: 10 })
    .png()
    .toBuffer({ resolveWithObject: true });

  fs.writeFileSync(LOGO_OUT, trimmed.data);
  console.log(`Extracted official logo -> ${LOGO_OUT} (${trimmed.info.width}x${trimmed.info.height})`);
  return trimmed;
}

// Reconstruct a clean blue background patch behind the old logo & airplane in frame 1
function buildLogoMaskAndInpaintedBg(f1Rgb, width, height, box) {
  const { x0, y0, bw, bh } = box;
  const patch = Buffer.alloc(bw * bh * 3);
  const mask = new Uint8Array(bw * bh);

  for (let y = 0; y < bh; y++) {
    for (let x = 0; x < bw; x++) {
      const idx = ((y0 + y) * width + (x0 + x)) * 3;
      const r = f1Rgb[idx];
      const g = f1Rgb[idx + 1];
      const b = f1Rgb[idx + 2];
      patch[(y * bw + x) * 3] = r;
      patch[(y * bw + x) * 3 + 1] = g;
      patch[(y * bw + x) * 3 + 2] = b;

      // Detect white/light-gray logo, airplane, contrail, and dark blue drop shadow immediately below
      const isWhiteLogo = r > 125 && g > 142 && b > 168 && r / (b + 1) > 0.66;
      const isDarkShadow = r < 24 && g < 55 && b < 115;
      if (isWhiteLogo || isDarkShadow) {
        mask[y * bw + x] = 1;
      }
    }
  }

  // Dilate mask by 9 px so anti-aliased fringes & frame-to-frame micro-drift (up to 3-4 px) vanish completely
  const dilated = new Uint8Array(bw * bh);
  const rad = 9;
  for (let y = 0; y < bh; y++) {
    for (let x = 0; x < bw; x++) {
      if (!mask[y * bw + x]) continue;
      const yy0 = Math.max(0, y - rad);
      const yy1 = Math.min(bh - 1, y + rad);
      const xx0 = Math.max(0, x - rad);
      const xx1 = Math.min(bw - 1, x + rad);
      for (let yy = yy0; yy <= yy1; yy++) {
        for (let xx = xx0; xx <= xx1; xx++) {
          dilated[yy * bw + xx] = 1;
        }
      }
    }
  }

  // Keep border untouched for seamless stitching
  for (let y = 0; y < bh; y++) {
    for (let x = 0; x < bw; x++) {
      if (x < 2 || x >= bw - 2 || y < 2 || y >= bh - 2) dilated[y * bw + x] = 0;
    }
  }

  // Harmonic diffusion inpainting inside dilated mask
  const rF = new Float32Array(bw * bh);
  const gF = new Float32Array(bw * bh);
  const bF = new Float32Array(bw * bh);
  const known = new Uint8Array(bw * bh);

  for (let i = 0; i < bw * bh; i++) {
    rF[i] = patch[i * 3];
    gF[i] = patch[i * 3 + 1];
    bF[i] = patch[i * 3 + 2];
    known[i] = dilated[i] ? 0 : 1;
  }

  for (let y = 0; y < bh; y++) {
    for (let x = 0; x < bw; x++) {
      const p = y * bw + x;
      if (known[p]) continue;
      let sumW = 0, sr = 0, sg = 0, sb = 0;
      const dirs = [[0, -1], [0, 1], [-1, 0], [1, 0]];
      for (const [dx, dy] of dirs) {
        let cx = x + dx, cy = y + dy, dist = 1;
        while (cx >= 0 && cx < bw && cy >= 0 && cy < bh && !known[cy * bw + cx]) {
          cx += dx;
          cy += dy;
          dist++;
        }
        if (cx >= 0 && cx < bw && cy >= 0 && cy < bh) {
          const w = 1 / (dist * dist);
          const q = cy * bw + cx;
          sr += patch[q * 3] * w;
          sg += patch[q * 3 + 1] * w;
          sb += patch[q * 3 + 2] * w;
          sumW += w;
        }
      }
      if (sumW > 0) {
        rF[p] = sr / sumW;
        gF[p] = sg / sumW;
        bF[p] = sb / sumW;
      }
    }
  }

  const rN = new Float32Array(rF);
  const gN = new Float32Array(gF);
  const bN = new Float32Array(bF);
  for (let iter = 0; iter < 50; iter++) {
    for (let y = 1; y < bh - 1; y++) {
      for (let x = 1; x < bw - 1; x++) {
        const p = y * bw + x;
        if (known[p]) continue;
        rN[p] = (rF[p - 1] + rF[p + 1] + rF[p - bw] + rF[p + bw]) * 0.25;
        gN[p] = (gF[p - 1] + gF[p + 1] + gF[p - bw] + gF[p + bw]) * 0.25;
        bN[p] = (bF[p - 1] + bF[p + 1] + bF[p - bw] + bF[p + bw]) * 0.25;
      }
    }
    rF.set(rN);
    gF.set(gN);
    bF.set(bN);
  }

  const bg = Buffer.alloc(bw * bh * 3);
  for (let i = 0; i < bw * bh; i++) {
    bg[i * 3] = Math.round(rF[i]);
    bg[i * 3 + 1] = Math.round(gF[i]);
    bg[i * 3 + 2] = Math.round(bF[i]);
  }
  return { bg, dilated };
}

async function main() {
  const mode = process.argv[2] || "preview";
  const officialLogo = await extractOfficialLogo();

  // Tightly encloses the old logo + swooping airplane + drop shadow (generous top margin for drift)
  const box = { x0: 610, y0: 204, bw: 706, bh: 208 };

  // Place official flat Ntravel logo centered nicely above "EXPLORE • BOOK • TRAVEL"
  const targetW = 668;
  const targetH = Math.round((officialLogo.info.height / officialLogo.info.width) * targetW);
  const logoLeft = Math.round(960 - targetW / 2);
  const logoTop = Math.round(332 - targetH / 2);

  const logoResizedPng = await sharp(officialLogo.data)
    .resize({ width: targetW, height: targetH, fit: "fill" })
    .ensureAlpha()
    .png()
    .toBuffer();

  const logoResized = await sharp(logoResizedPng).raw().toBuffer({ resolveWithObject: true });

  // Soft shadow strictly matching the official logo's shape
  const shadowRgba = Buffer.alloc(targetW * targetH * 4);
  for (let i = 0; i < targetW * targetH; i++) {
    shadowRgba[i * 4] = 8;
    shadowRgba[i * 4 + 1] = 24;
    shadowRgba[i * 4 + 2] = 60;
    shadowRgba[i * 4 + 3] = Math.round(logoResized.data[i * 4 + 3] * 0.25);
  }
  const softShadow = await sharp(shadowRgba, { raw: { width: targetW, height: targetH, channels: 4 } })
    .blur(4)
    .png()
    .toBuffer();

  // Load original frame-0001 strictly as 3-channel RGB
  const zip = new AdmZip(ZIP_PATH);
  const f1Entry = zip.getEntry("frame-0001.png");
  const f1Raw = await sharp(f1Entry.getData()).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: fW, height: fH } = f1Raw.info;

  const { bg, dilated } = buildLogoMaskAndInpaintedBg(f1Raw.data, fW, fH, box);

  async function compositeLogoOnFrame(frameBuffer, isFrame1 = false) {
    // Strictly 3-channel RGB for zero stride mismatch
    const cur = await sharp(frameBuffer).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const cw = cur.info.width;
    const cH = cur.info.height;
    const cdata = cur.data;

    const out = Buffer.from(cdata);
    const { x0, y0, bw, bh } = box;
    const fgMask = new Uint8Array(cw * cH);

    // Compute ambient lighting shift vs frame 1 using median-safe blue sky rows right around the logo
    // (skip colored pixels like confetti/balloons/fireworks so shiftR stays strictly accurate)
    let shiftR = 0, shiftG = 0, shiftB = 0, samples = 0;
    for (let y = 175; y < 210; y += 5) {
      for (let x = 580; x < 1340; x += 20) {
        const fi = (y * cw + x) * 3;
        const r = cdata[fi], g = cdata[fi + 1], b = cdata[fi + 2];
        // Only sample genuine blue sky pixels (b noticeably higher than r)
        if (b > r + 25 && b > g) {
          shiftR += r - f1Raw.data[fi];
          shiftG += g - f1Raw.data[fi + 1];
          shiftB += b - f1Raw.data[fi + 2];
          samples++;
        }
      }
    }
    if (samples > 0) {
      shiftR = Math.round(shiftR / samples);
      shiftG = Math.round(shiftG / samples);
      shiftB = Math.round(shiftB / samples);
    }

    // Track per-pixel background replacement and genuine colored foreground animation
    for (let y = 0; y < bh; y++) {
      for (let x = 0; x < bw; x++) {
        const pi = y * bw + x;
        const fi = ((y0 + y) * cw + (x0 + x)) * 3;
        const r = cdata[fi];
        const g = cdata[fi + 1];
        const b = cdata[fi + 2];

        const r1 = f1Raw.data[fi];
        const g1 = f1Raw.data[fi + 1];
        const b1 = f1Raw.data[fi + 2];

        // Also explicitly catch any lingering pure-white pixel belonging to the old drifting airplane wing
        const isInOldPlaneZone =
          y0 + y >= 210 && y0 + y <= 278 && x0 + x >= 790 && x0 + x <= 1015;
        const isDriftedOldPlaneWhite =
          isInOldPlaneZone && r > 170 && g > 175 && b > 180 && Math.abs(r - b) < 28;

        // Genuine saturated foreground elements ONLY (never neutral white/gray old logo/plane!)
        const isRedRibbon = r > g + 45 && r > b + 45 && r > 85;
        const isGoldConfettiOrFirework = r > b + 40 && g > b + 24 && r > 125;
        const isBrightFireworkCore =
          !isFrame1 && !isInOldPlaneZone && r > 215 && g > 195 && r - b > 26;
        const isTealBalloon = g > r + 26 && b > r + 15 && g > 90;
        const isPinkBalloon = r > g + 35 && b > g + 10 && r > 110;
        const isForeground =
          !isFrame1 &&
          (isRedRibbon || isGoldConfettiOrFirework || isBrightFireworkCore || isTealBalloon || isPinkBalloon);

        // If a pixel changed strongly from neutral old logo to dark night-sky + firework glow
        // inside a dark frame (e.g. frame 160-192), keep true golden/warm streak glow only when warm.
        if (isForeground) {
          fgMask[(y0 + y) * cw + (x0 + x)] = 1;
          continue;
        }

        if (dilated[pi] || isDriftedOldPlaneWhite) {
          // Replace static old-logo/plane/shadow pixel with ambient-adjusted clean blue patch
          out[fi] = Math.max(0, Math.min(255, bg[pi * 3] + shiftR));
          out[fi + 1] = Math.max(0, Math.min(255, bg[pi * 3 + 1] + shiftG));
          out[fi + 2] = Math.max(0, Math.min(255, bg[pi * 3 + 2] + shiftB));
        }

        // Suppress unused warning on reference channels
        void r1; void g1; void b1;
      }
    }

    // Composite soft shadow + crisp official logo on top of the cleaned 3-channel RGB frame
    const composited = await sharp(out, { raw: { width: cw, height: cH, channels: 3 } })
      .composite([
        { input: softShadow, left: logoLeft, top: logoTop + 3 },
        { input: logoResizedPng, left: logoLeft, top: logoTop },
      ])
      .removeAlpha()
      .raw()
      .toBuffer();

    // Re-layer ONLY genuine foreground animation pixels (ribbon bow, balloons, confetti, bright sparks)
    if (!isFrame1) {
      for (let y = y0; y < y0 + bh; y++) {
        for (let x = x0; x < x0 + bw; x++) {
          const p = y * cw + x;
          if (fgMask[p]) {
            const fi = p * 3;
            composited[fi] = cdata[fi];
            composited[fi + 1] = cdata[fi + 1];
            composited[fi + 2] = cdata[fi + 2];
          }
        }
      }
    }

    return sharp(composited, { raw: { width: cw, height: cH, channels: 3 } });
  }

  if (mode === "preview") {
    for (const num of [1, 64, 192]) {
      const entry = zip.getEntry(`frame-${String(num).padStart(4, "0")}.png`);
      const res = await compositeLogoOnFrame(entry.getData(), num === 1);
      await res
        .extract({ left: 540, top: 185, width: 840, height: 270 })
        .png()
        .toFile(path.join(SCRATCH, `logo-after-frame-${num}.png`));
      console.log(`Saved preview logo-after-frame-${num}.png`);
    }
    return;
  }

  console.log("Applying official Ntravel logo to all 192 frames...");
  const OUT_DIR = path.join(ROOT, "public", "frames");
  const entries = zip
    .getEntries()
    .filter((e) => !e.isDirectory && /\.(png|jpe?g|webp)$/i.test(e.entryName))
    .sort((a, b) => a.entryName.localeCompare(b.entryName, undefined, { numeric: true }));

  const start = Date.now();
  let totalBytes = 0;
  const CONCURRENCY = 4;

  for (let i = 0; i < entries.length; i += CONCURRENCY) {
    const batch = entries.slice(i, i + CONCURRENCY);
    await Promise.all(
      batch.map(async (entry, offset) => {
        const idx = i + offset;
        const isHero = idx === 0 || idx === entries.length - 1;
        const comp = await compositeLogoOnFrame(entry.getData(), idx === 0);
        const buf = await comp
          .resize({ width: isHero ? 1920 : 1440, withoutEnlargement: true })
          .webp({ quality: isHero ? 88 : 80, effort: 4 })
          .toBuffer();
        const outPath = path.join(OUT_DIR, `frame-${String(idx + 1).padStart(4, "0")}.webp`);
        fs.writeFileSync(outPath, buf);
        totalBytes += buf.length;
      }),
    );
    const done = Math.min(entries.length, i + CONCURRENCY);
    if (done % 24 === 0 || done === entries.length) {
      console.log(`  [${Math.round((done / entries.length) * 100)}%] ${done}/${entries.length} frames`);
    }
  }
  console.log(`Done in ${((Date.now() - start) / 1000).toFixed(1)}s -> ${(totalBytes / 1024 / 1024).toFixed(1)} MB`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
