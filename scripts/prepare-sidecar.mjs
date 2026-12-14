#!/usr/bin/env node
// Prepares the standalone Node.js sidecar runtime and bundled conversion server
// for a given Rust target triple before `tauri build`.
//
// Outputs:
//   src-tauri/binaries/darkconverter-node-<target>[.exe]
//   src-tauri/server-bundle/server.cjs
//   src-tauri/server-bundle/node_modules/ (sharp + pdf-parse for the target platform)

import { execFileSync } from "node:child_process";
import { chmodSync, copyFileSync, createWriteStream, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { parseArgs } from "node:util";
import { build as esbuild } from "esbuild";

const NODE_VERSION = "22.15.0";

const TARGETS = {
  "x86_64-unknown-linux-gnu": {
    nodeDist: `node-v${NODE_VERSION}-linux-x64`,
    ext: "tar.xz",
    binRel: "bin/node",
    binSuffix: "",
    npmOs: "linux",
    npmCpu: "x64",
    npmLibc: "glibc",
  },
  "aarch64-unknown-linux-gnu": {
    nodeDist: `node-v${NODE_VERSION}-linux-arm64`,
    ext: "tar.xz",
    binRel: "bin/node",
    binSuffix: "",
    npmOs: "linux",
    npmCpu: "arm64",
    npmLibc: "glibc",
  },
  "x86_64-pc-windows-msvc": {
    nodeDist: `node-v${NODE_VERSION}-win-x64`,
    ext: "zip",
    binRel: "node.exe",
    binSuffix: ".exe",
    npmOs: "win32",
    npmCpu: "x64",
    npmLibc: null,
  },
  "aarch64-pc-windows-msvc": {
    nodeDist: `node-v${NODE_VERSION}-win-arm64`,
    ext: "zip",
    binRel: "node.exe",
    binSuffix: ".exe",
    npmOs: "win32",
    npmCpu: "arm64",
    npmLibc: null,
  },
};

function hostTarget() {
  const plat = os.platform();
  const arch = os.arch();
  if (plat === "linux" && arch === "x64") return "x86_64-unknown-linux-gnu";
  if (plat === "linux" && arch === "arm64") return "aarch64-unknown-linux-gnu";
  if (plat === "win32" && arch === "x64") return "x86_64-pc-windows-msvc";
  if (plat === "win32" && arch === "arm64") return "aarch64-pc-windows-msvc";
  throw new Error(`Unsupported host platform/arch: ${plat}/${arch}`);
}

const { values } = parseArgs({
  options: {
    target: { type: "string" },
  },
});

const target = values.target || hostTarget();
const spec = TARGETS[target];
if (!spec) {
  console.error(`Unsupported target triple: ${target}`);
  console.error(`Supported: ${Object.keys(TARGETS).join(", ")}`);
  process.exit(1);
}

const rootDir = process.cwd();
const binariesDir = path.join(rootDir, "src-tauri", "binaries");
const bundleDir = path.join(rootDir, "src-tauri", "server-bundle");
const sidecarPath = path.join(binariesDir, `darkconverter-node-${target}${spec.binSuffix}`);

mkdirSync(binariesDir, { recursive: true });

// 1. Download Node.js LTS runtime for target triple (cached locally if present)
if (!existsSync(sidecarPath)) {
  const archiveName = `${spec.nodeDist}.${spec.ext}`;
  const url = `https://nodejs.org/dist/v${NODE_VERSION}/${archiveName}`;
  const tmpDir = path.join(os.tmpdir(), `darkconverter-node-${Date.now()}`);
  const archivePath = path.join(tmpDir, archiveName);
  mkdirSync(tmpDir, { recursive: true });

  console.log(`Downloading Node.js v${NODE_VERSION} for ${target}...`);
  const res = await fetch(url);
  if (!res.ok || !res.body) {
    throw new Error(`Failed to download ${url}: HTTP ${res.status}`);
  }
  await pipeline(Readable.fromWeb(res.body), createWriteStream(archivePath));

  const member = `${spec.nodeDist}/${spec.binRel}`;
  console.log(`Extracting ${member}...`);
  execFileSync("tar", ["-xf", archivePath, "-C", tmpDir, member], { stdio: "inherit" });

  copyFileSync(path.join(tmpDir, member), sidecarPath);
  if (!spec.binSuffix) {
    chmodSync(sidecarPath, 0o755);
  }
  rmSync(tmpDir, { recursive: true, force: true });
  console.log(`Prepared sidecar: ${path.relative(rootDir, sidecarPath)}`);
} else {
  console.log(`Using cached sidecar: ${path.relative(rootDir, sidecarPath)}`);
}

// 2. Bundle server/standalone.ts into src-tauri/server-bundle/server.cjs
rmSync(bundleDir, { recursive: true, force: true });
mkdirSync(bundleDir, { recursive: true });

console.log("Bundling conversion server...");
const bundledChangelog = existsSync(path.join(rootDir, "CHANGELOG.md"))
  ? readFileSync(path.join(rootDir, "CHANGELOG.md"), "utf8")
  : "";
await esbuild({
  entryPoints: [path.join(rootDir, "server", "standalone.ts")],
  outfile: path.join(bundleDir, "server.cjs"),
  bundle: true,
  platform: "node",
  format: "cjs",
  target: "node22",
  external: ["sharp", "pdf-parse"],
  define: {
    __BUNDLED_CHANGELOG__: JSON.stringify(bundledChangelog),
  },
  sourcemap: false,
  minify: false,
});

// 3. Install target-specific native/dynamic runtime dependencies (sharp, pdf-parse)
const rootPkg = JSON.parse(readFileSync(path.join(rootDir, "package.json"), "utf8"));
const bundlePkg = {
  name: "darkconverter-server-bundle",
  private: true,
  version: rootPkg.version,
  dependencies: {
    sharp: rootPkg.dependencies.sharp,
    "pdf-parse": rootPkg.dependencies["pdf-parse"],
  },
};
writeFileSync(path.join(bundleDir, "package.json"), `${JSON.stringify(bundlePkg, null, 2)}\n`);

const npmCmd = os.platform() === "win32" ? "npm.cmd" : "npm";
const npmArgs = [
  "install",
  "--omit=dev",
  "--no-audit",
  "--no-fund",
  "--prefer-offline",
  `--os=${spec.npmOs}`,
  `--cpu=${spec.npmCpu}`,
];
if (spec.npmLibc) {
  npmArgs.push(`--libc=${spec.npmLibc}`);
}

console.log(`Installing native server dependencies for ${spec.npmOs}/${spec.npmCpu}...`);
execFileSync(npmCmd, npmArgs, { cwd: bundleDir, stdio: "inherit", shell: os.platform() === "win32" });

// Remove lockfile to keep bundle tidy
rmSync(path.join(bundleDir, "package-lock.json"), { force: true });

console.log("Sidecar and server bundle ready.");
