#!/usr/bin/env node
/**
 * Converts all credit card PNGs in `public/cards/` to optimized WebP assets,
 * rewrites matching `/cards/*.png` paths to `.webp` in source files, and
 * pauses with a [y/N] confirmation prompt before deleting original PNGs.
 *
 * Usage:
 *   node scripts/convert-cards-to-webp.mjs                # convert, update code, prompt [y/N] to delete PNGs
 *   node scripts/convert-cards-to-webp.mjs --dry-run      # preview savings without modifying files
 *   node scripts/convert-cards-to-webp.mjs --keep-png     # keep original PNGs alongside WebP
 *   node scripts/convert-cards-to-webp.mjs --yes          # delete PNGs without prompting
 *   node scripts/convert-cards-to-webp.mjs --width=640 --quality=86
 */

import fs from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import readline from "node:readline/promises";

const ROOT_DIR = process.cwd();
const CARDS_DIR = path.join(ROOT_DIR, "public", "cards");

const FILES_TO_REWRITE = [
  path.join(ROOT_DIR, "components", "cards", "card-artwork.tsx"),
  path.join(ROOT_DIR, "lib", "seed-data.ts"),
];

function parseArgs(argv) {
  const options = {
    dryRun: false,
    keepPng: false,
    yes: false,
    maxWidth: 640,
    quality: 86,
    alphaQuality: 95,
  };

  for (const arg of argv) {
    if (arg === "--dry-run") {
      options.dryRun = true;
    } else if (arg === "--keep-png") {
      options.keepPng = true;
    } else if (arg === "--yes" || arg === "-y") {
      options.yes = true;
    } else if (arg.startsWith("--width=")) {
      const parsed = Number(arg.slice("--width=".length));
      if (Number.isFinite(parsed) && parsed >= 100 && parsed <= 2000) {
        options.maxWidth = Math.round(parsed);
      }
    } else if (arg.startsWith("--quality=")) {
      const parsed = Number(arg.slice("--quality=".length));
      if (Number.isFinite(parsed) && parsed >= 40 && parsed <= 100) {
        options.quality = Math.round(parsed);
      }
    }
  }

  return options;
}

function formatBytes(bytes) {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }
  return `${(bytes / 1024).toFixed(1)} KB`;
}

async function loadSharp() {
  try {
    const mod = await import("sharp");
    return mod.default ?? mod;
  } catch {
    console.error(
      [
        "Error: Could not load 'sharp'.",
        "Install it as a devDependency first:",
        "  pnpm add -D sharp",
      ].join("\n")
    );
    process.exit(1);
  }
}

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

async function promptYesNo(question) {
  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    return null;
  }

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  try {
    const answer = await rl.question(question);
    const normalized = answer.trim().toLowerCase();
    return normalized === "y" || normalized === "yes";
  } finally {
    rl.close();
  }
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  const sharp = await loadSharp();

  let entries;
  try {
    entries = await fs.readdir(CARDS_DIR, { withFileTypes: true });
  } catch (err) {
    console.error(`Error: Could not read ${CARDS_DIR}:`, err);
    process.exit(1);
  }

  const pngFiles = entries
    .filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith(".png"))
    .map((entry) => entry.name)
    .sort();

  if (pngFiles.length === 0) {
    console.log("No PNG files found in public/cards/. Nothing to convert.");
    return;
  }

  console.log(
    `Found ${pngFiles.length} PNGs in public/cards/ (maxWidth=${options.maxWidth}px, quality=${options.quality}${options.dryRun ? ", DRY RUN" : ""}${options.keepPng ? ", KEEP PNG" : ""})`
  );

  let totalBeforeBytes = 0;
  let totalAfterBytes = 0;
  const convertedBaseNames = [];
  const pngPathsToDelete = [];
  const failures = [];

  for (const filename of pngFiles) {
    const baseName = filename.slice(0, -4);
    const pngPath = path.join(CARDS_DIR, filename);
    const webpPath = path.join(CARDS_DIR, `${baseName}.webp`);

    try {
      const beforeStat = await fs.stat(pngPath);
      totalBeforeBytes += beforeStat.size;

      const outputBuffer = await sharp(pngPath)
        .resize({
          width: options.maxWidth,
          withoutEnlargement: true,
        })
        .webp({
          quality: options.quality,
          alphaQuality: options.alphaQuality,
          effort: 6,
        })
        .toBuffer();

      totalAfterBytes += outputBuffer.length;

      if (!options.dryRun) {
        await fs.writeFile(webpPath, outputBuffer);
        const afterStat = await fs.stat(webpPath);
        if (afterStat.size === 0) {
          throw new Error(`Generated empty WebP for ${filename}`);
        }
        pngPathsToDelete.push(pngPath);
      }

      convertedBaseNames.push(baseName);
      const savedPct = ((1 - outputBuffer.length / beforeStat.size) * 100).toFixed(1);
      console.log(
        `  ✓ ${filename.padEnd(40)} ${formatBytes(beforeStat.size).padStart(9)} -> ${formatBytes(outputBuffer.length).padStart(8)} (-${savedPct}%)`
      );
    } catch (err) {
      failures.push({ filename, error: err instanceof Error ? err.message : String(err) });
      console.error(`  ✗ Failed to convert ${filename}:`, err);
    }
  }

  if (failures.length > 0) {
    console.error(`\nAborted code rewrite because ${failures.length} file(s) failed to convert.`);
    process.exit(1);
  }

  const rewrittenSummary = [];
  for (const targetFile of FILES_TO_REWRITE) {
    try {
      const original = await fs.readFile(targetFile, "utf8");
      let updated = original;
      let replacements = 0;

      for (const baseName of convertedBaseNames) {
        const pattern = new RegExp(`/cards/${escapeRegExp(baseName)}\\.png`, "g");
        updated = updated.replace(pattern, () => {
          replacements++;
          return `/cards/${baseName}.webp`;
        });
      }

      if (replacements > 0) {
        if (!options.dryRun) {
          await fs.writeFile(targetFile, updated, "utf8");
        }
        rewrittenSummary.push({
          file: path.relative(ROOT_DIR, targetFile),
          replacements,
        });
      }
    } catch (err) {
      console.error(`Failed to rewrite references in ${targetFile}:`, err);
      process.exit(1);
    }
  }

  const totalSavedBytes = totalBeforeBytes - totalAfterBytes;
  const totalSavedPct =
    totalBeforeBytes > 0 ? ((totalSavedBytes / totalBeforeBytes) * 100).toFixed(1) : "0.0";

  console.log("\n=== Conversion Summary ===");
  console.log(`Cards converted : ${convertedBaseNames.length}`);
  console.log(`Before total    : ${formatBytes(totalBeforeBytes)}`);
  console.log(`After total     : ${formatBytes(totalAfterBytes)}`);
  console.log(`Total saved     : ${formatBytes(totalSavedBytes)} (-${totalSavedPct}%)`);

  if (rewrittenSummary.length > 0) {
    console.log("\nReference updates:");
    for (const item of rewrittenSummary) {
      console.log(`  - ${item.file}: ${item.replacements} path(s) updated to .webp`);
    }
  }

  if (options.dryRun) {
    console.log("\nDry run complete — no files were written or deleted.");
    return;
  }

  if (options.keepPng) {
    console.log(`\nKept ${pngPathsToDelete.length} original PNG file(s) (--keep-png).`);
    return;
  }

  if (pngPathsToDelete.length > 0) {
    let shouldDelete = options.yes;
    if (!shouldDelete) {
      const response = await promptYesNo(
        `\nDelete ${pngPathsToDelete.length} original PNG file(s) in public/cards/ (saving ${formatBytes(totalBeforeBytes)})? [y/N] `
      );

      if (response === null) {
        console.log(
          "\nNon-interactive terminal detected — original PNGs were kept. Inspect the WebPs, then re-run `node scripts/convert-cards-to-webp.mjs` in an interactive terminal or pass `--yes`."
        );
        return;
      }
      shouldDelete = response;
    }

    if (!shouldDelete) {
      console.log(`Kept ${pngPathsToDelete.length} original PNG file(s) in public/cards/.`);
      return;
    }

    let deletedCount = 0;
    for (const pngPath of pngPathsToDelete) {
      try {
        await fs.unlink(pngPath);
        deletedCount++;
      } catch (err) {
        console.error(`  ✗ Failed to delete ${path.basename(pngPath)}:`, err);
      }
    }
    console.log(`Deleted ${deletedCount} of ${pngPathsToDelete.length} original PNG file(s).`);
  }
}

main().catch((err) => {
  console.error("Unexpected conversion error:", err);
  process.exit(1);
});
