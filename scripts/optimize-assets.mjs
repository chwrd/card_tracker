#!/usr/bin/env node
/**
 * Optimizes static PNG icon assets in `public/` using sharp palette quantization
 * and high-level PNG compression while preserving alpha transparency and exact filenames.
 *
 * Usage:
 *   node scripts/optimize-assets.mjs            # optimize public/787fav.png and public/icon-512.png
 *   node scripts/optimize-assets.mjs --dry-run  # preview byte savings without writing files
 */

import fs from "node:fs/promises";
import path from "node:path";
import process from "node:process";

const ROOT_DIR = process.cwd();

const ASSET_TARGETS = [
  {
    relativePath: "public/787fav.png",
    width: 256,
    height: 256,
    maxBytes: 30 * 1024,
    pngOptions: {
      palette: true,
      colours: 128,
      quality: 85,
      compressionLevel: 9,
      effort: 10,
    },
  },
  {
    relativePath: "public/icon-512.png",
    width: 512,
    height: 512,
    maxBytes: 50 * 1024,
    pngOptions: {
      palette: true,
      colours: 128,
      quality: 80,
      compressionLevel: 9,
      effort: 10,
    },
  },
];

function formatBytes(bytes) {
  return `${(bytes / 1024).toFixed(2)} KB (${bytes} bytes)`;
}

async function loadSharp() {
  try {
    const mod = await import("sharp");
    return mod.default ?? mod;
  } catch {
    console.error("Error: Could not load 'sharp'. Run `pnpm install` first.");
    process.exit(1);
  }
}

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  const sharp = await loadSharp();

  let hasFailure = false;

  for (const target of ASSET_TARGETS) {
    const filePath = path.join(ROOT_DIR, target.relativePath);
    const inputBuffer = await fs.readFile(filePath);
    const beforeBytes = inputBuffer.length;
    const beforeMeta = await sharp(inputBuffer).metadata();
    const beforeStats = beforeMeta.hasAlpha ? await sharp(inputBuffer).stats() : null;
    const hasTransparentPixels = Boolean(
      beforeStats?.channels?.[3] && beforeStats.channels[3].min < 255
    );

    const outputBuffer = await sharp(inputBuffer)
      .resize(target.width, target.height, {
        fit: "inside",
        withoutEnlargement: true,
      })
      .png(target.pngOptions)
      .toBuffer();

    const afterBytes = outputBuffer.length;
    const afterMeta = await sharp(outputBuffer).metadata();

    if (afterMeta.format !== "png" || afterBytes === 0) {
      console.error(`✗ ${target.relativePath}: invalid PNG output generated`);
      hasFailure = true;
      continue;
    }

    if (hasTransparentPixels && !afterMeta.hasAlpha) {
      console.error(`✗ ${target.relativePath}: alpha transparency was lost`);
      hasFailure = true;
      continue;
    }

    if (afterBytes > target.maxBytes) {
      console.error(
        `✗ ${target.relativePath}: optimized size ${formatBytes(afterBytes)} exceeds target ${formatBytes(target.maxBytes)}`
      );
      hasFailure = true;
      continue;
    }

    if (!dryRun) {
      await fs.writeFile(filePath, outputBuffer);
    }

    const savedPct = (((beforeBytes - afterBytes) / beforeBytes) * 100).toFixed(1);
    console.log(
      `✓ ${target.relativePath}: ${beforeMeta.width}x${beforeMeta.height} ${formatBytes(beforeBytes)} -> ${afterMeta.width}x${afterMeta.height} ${formatBytes(afterBytes)} (-${savedPct}%)${dryRun ? " [dry-run]" : ""}`
    );
  }

  if (hasFailure) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("Unexpected asset optimization error:", err);
  process.exit(1);
});
