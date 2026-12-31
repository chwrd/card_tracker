import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const rootDir = process.cwd();
const outDir = fs.mkdtempSync(path.join(os.tmpdir(), "howcard-tests-"));
const tscScript = path.join(rootDir, "node_modules", "typescript", "bin", "tsc");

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

  execFileSync(process.execPath, [tscScript, "-p", tsconfigPath], {
    cwd: rootDir,
    stdio: "inherit",
  });

  const compiledTestsDir = path.join(outDir, "tests");
  const testFiles = fs
    .readdirSync(compiledTestsDir)
    .filter((file) => file.endsWith(".test.js"))
    .sort()
    .map((file) => path.join(compiledTestsDir, file));

  if (testFiles.length === 0) {
    throw new Error(`No compiled *.test.js files found in ${compiledTestsDir}`);
  }

  const resolveAliasPath = path.join(outDir, "resolve-alias.cjs");
  fs.writeFileSync(
    resolveAliasPath,
    [
      'const Module = require("node:module");',
      'const path = require("node:path");',
      "const origResolve = Module._resolveFilename;",
      "const baseDir = __dirname;",
      "Module._resolveFilename = function (request, parent, isMain, options) {",
      '  if (typeof request === "string" && request.startsWith("@/")) {',
      "    return origResolve.call(this, path.join(baseDir, request.slice(2)), parent, isMain, options);",
      "  }",
      "  return origResolve.call(this, request, parent, isMain, options);",
      "};",
      "",
    ].join("\n")
  );

  execFileSync(process.execPath, ["--require", resolveAliasPath, "--test", ...testFiles], {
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
