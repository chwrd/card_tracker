import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const rootDir = process.cwd();
const outDir = fs.mkdtempSync(path.join(os.tmpdir(), "howcard-tests-"));
const tscBin = path.join(
  rootDir,
  "node_modules",
  ".bin",
  process.platform === "win32" ? "tsc.cmd" : "tsc"
);

const toPosix = (p) => p.replace(/\\/g, "/");

try {
  const tsconfigPath = path.join(outDir, "tsconfig.test.json");
  fs.writeFileSync(
    tsconfigPath,
    JSON.stringify(
      {
        extends: toPosix(path.join(rootDir, "tsconfig.json")),
        compilerOptions: {
          noEmit: false,
          outDir: toPosix(outDir),
          rootDir: toPosix(rootDir),
          baseUrl: toPosix(rootDir),
          typeRoots: [toPosix(path.join(rootDir, "node_modules", "@types"))],
          module: "commonjs",
          moduleResolution: "node",
          target: "es2022",
          incremental: false,
        },
        include: [toPosix(path.join(rootDir, "tests", "*.test.ts"))],
      },
      null,
      2
    )
  );

  execFileSync(tscBin, ["-p", tsconfigPath], {
    cwd: rootDir,
    stdio: "inherit",
    shell: process.platform === "win32",
  });

  const testEntry = path.join(outDir, "tests", "core-invariants.test.js");
  execFileSync(process.execPath, ["--test", testEntry], {
    cwd: rootDir,
    stdio: "inherit",
    env: {
      ...process.env,
      NODE_PATH: path.join(rootDir, "node_modules"),
    },
  });
} finally {
  fs.rmSync(outDir, { recursive: true, force: true });
}
