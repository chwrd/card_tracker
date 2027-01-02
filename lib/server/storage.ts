import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const BUNDLED_DATA_DIR = path.join(process.cwd(), "data");
const TEMP_DATA_DIR = path.join(os.tmpdir(), "howcard-data");

const READ_ONLY_FS_CODES = new Set(["ENOENT", "EROFS", "EACCES", "EPERM"]);

const globalStorageState = globalThis as unknown as {
  __howCardPreferTempDir?: boolean;
  __howCardMemoryFallback?: Map<string, string>;
};

function getMemoryFallbackStore(): Map<string, string> {
  if (!globalStorageState.__howCardMemoryFallback) {
    globalStorageState.__howCardMemoryFallback = new Map<string, string>();
  }
  return globalStorageState.__howCardMemoryFallback;
}

/**
 * Returns true when running in an ephemeral serverless environment (e.g. Vercel / AWS Lambda)
 * where process.cwd() (such as /var/task) is read-only and background timers do not stay alive.
 */
export function isServerlessRuntime(): boolean {
  return Boolean(
    process.env.VERCEL ||
      process.env.AWS_LAMBDA_FUNCTION_NAME ||
      process.env.LAMBDA_TASK_ROOT
  );
}

/**
 * Returns Next.js fetch cache options for upstream API requests.
 */
export function getUpstreamFetchCacheInit(
  revalidateSeconds?: number
): RequestInit & { next?: { revalidate: number } } {
  return revalidateSeconds
    ? { next: { revalidate: revalidateSeconds } }
    : { cache: "no-store" };
}

function getWritableDataDir(): string {
  if (isServerlessRuntime() || globalStorageState.__howCardPreferTempDir) {
    return TEMP_DATA_DIR;
  }
  return BUNDLED_DATA_DIR;
}

function isReadOnlyFsError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const code = (err as NodeJS.ErrnoException).code;
  return typeof code === "string" && READ_ONLY_FS_CODES.has(code);
}

function getCandidateDataDirs(): string[] {
  const runtimeDir = getWritableDataDir();
  return runtimeDir === BUNDLED_DATA_DIR
    ? [BUNDLED_DATA_DIR]
    : [runtimeDir, BUNDLED_DATA_DIR];
}

/**
 * Returns the modification timestamp (ms) of a JSON file in the runtime or bundled data directory.
 */
export async function getServerDataJsonMtimeMs(filename: string): Promise<number | null> {
  const candidateDirs = getCandidateDataDirs();

  for (const dir of candidateDirs) {
    try {
      const stats = await fs.stat(path.join(dir, filename));
      return stats.mtimeMs;
    } catch {
      // Missing or unreadable in this directory; try next candidate
    }
  }

  return null;
}

/**
 * Reads and parses a JSON file from the runtime cache directory, falling back
 * to the bundled data/ directory if present.
 */
export async function readServerDataJson<T>(filename: string): Promise<T | null> {
  const candidateDirs = getCandidateDataDirs();

  for (const dir of candidateDirs) {
    try {
      const raw = await fs.readFile(path.join(dir, filename), "utf8");
      return JSON.parse(raw) as T;
    } catch {
      // Missing or unreadable in this directory; try next candidate
    }
  }

  const memoryRaw = getMemoryFallbackStore().get(filename);
  if (memoryRaw) {
    try {
      return JSON.parse(memoryRaw) as T;
    } catch {
      // Ignore malformed in-memory entry
    }
  }

  return null;
}

async function writeJsonToDir(
  dir: string,
  filename: string,
  serialized: string
): Promise<void> {
  await fs.mkdir(dir, { recursive: true });
  const targetPath = path.join(dir, filename);
  const tempPath = `${targetPath}.${process.pid}.${Date.now()}.${randomUUID()}.tmp`;
  try {
    await fs.writeFile(tempPath, serialized, "utf8");
    await fs.rename(tempPath, targetPath);
  } catch (err) {
    await fs.rm(tempPath, { force: true }).catch(() => {
      // Ignore cleanup failure for temp file
    });
    throw err;
  }
}

/**
 * Writes JSON to a writable server cache directory. Uses os.tmpdir() in serverless
 * runtimes and falls back automatically if process.cwd()/data is mounted read-only.
 */
export async function writeServerDataJson(
  filename: string,
  data: unknown,
  options?: { pretty?: boolean; skipInServerless?: boolean }
): Promise<boolean> {
  if (options?.skipInServerless && isServerlessRuntime()) {
    return false;
  }

  const serialized = options?.pretty
    ? JSON.stringify(data, null, 2)
    : JSON.stringify(data);
  getMemoryFallbackStore().set(filename, serialized);
  const targetDir = getWritableDataDir();

  try {
    await writeJsonToDir(targetDir, filename, serialized);
    return true;
  } catch (err) {
    if (targetDir !== TEMP_DATA_DIR && isReadOnlyFsError(err)) {
      globalStorageState.__howCardPreferTempDir = true;
      try {
        await writeJsonToDir(TEMP_DATA_DIR, filename, serialized);
        return true;
      } catch (fallbackErr) {
        console.warn(
          `[server-storage] Unable to persist ${filename} to temp dir (using in-memory fallback):`,
          fallbackErr
        );
        return false;
      }
    }

    console.warn(`[server-storage] Unable to persist ${filename} (using in-memory fallback):`, err);
    return false;
  }
}
