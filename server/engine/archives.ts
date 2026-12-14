import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import JSZip from "jszip";
import type { ConvertContext } from "./types.ts";

const execFileAsync = promisify(execFile);

function compressionLevelNumber(level: string | undefined): number {
  switch (level) {
    case "store":
      return 0;
    case "fast":
      return 1;
    case "maximum":
      return 9;
    default:
      return 6;
  }
}

/** Recursively walks a directory returning relative paths. */
async function collectFiles(rootDir: string, currentDir = rootDir): Promise<string[]> {
  const entries = await fs.readdir(currentDir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const full = path.join(currentDir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await collectFiles(rootDir, full)));
    } else if (entry.isFile()) {
      files.push(path.relative(rootDir, full));
    }
  }
  return files;
}

/** Verifies extracted entries stay within the staging directory (zip-slip guard). */
function safeResolve(baseDir: string, relPath: string): string {
  const resolved = path.resolve(baseDir, relPath);
  if (!resolved.startsWith(path.resolve(baseDir) + path.sep) && resolved !== path.resolve(baseDir)) {
    throw new Error(`Archive contains unsafe path traversal entry: ${relPath}`);
  }
  return resolved;
}

async function extractArchive(inputPath: string, sourceFormat: string, extractDir: string, sevenZipBin: string): Promise<void> {
  switch (sourceFormat) {
    case "zip": {
      const raw = await fs.readFile(inputPath);
      const zip = await JSZip.loadAsync(raw);
      for (const [name, entry] of Object.entries(zip.files)) {
        const dest = safeResolve(extractDir, name);
        if (entry.dir) {
          await fs.mkdir(dest, { recursive: true });
        } else {
          await fs.mkdir(path.dirname(dest), { recursive: true });
          const content = await entry.async("nodebuffer");
          await fs.writeFile(dest, content);
        }
      }
      break;
    }
    case "tar":
      await execFileAsync("tar", ["-xf", inputPath, "-C", extractDir], { timeout: 120_000, windowsHide: true });
      break;
    case "gz":
      try {
        await execFileAsync("tar", ["-xzf", inputPath, "-C", extractDir], { timeout: 120_000, windowsHide: true });
      } catch {
        // Fallback: single gzipped file (not a tar.gz)
        const base = path.basename(inputPath).replace(/\.gz$/i, "") || "extracted";
        const out = safeResolve(extractDir, base);
        const { stdout } = await execFileAsync("gzip", ["-dc", inputPath], {
          encoding: "buffer",
          maxBuffer: 256 * 1024 * 1024,
          windowsHide: true,
        });
        await fs.writeFile(out, stdout);
      }
      break;
    case "7z":
      await execFileAsync(sevenZipBin, ["x", "-y", `-o${extractDir}`, inputPath], { timeout: 120_000, windowsHide: true });
      break;
    default:
      throw new Error(`Unsupported source archive format: ${sourceFormat}`);
  }
}

async function packArchive(extractDir: string, targetFormat: string, outputPath: string, level: string | undefined, sevenZipBin: string): Promise<void> {
  const num = compressionLevelNumber(level);
  const topEntries = await fs.readdir(extractDir);
  if (topEntries.length === 0) {
    throw new Error("Source archive contains no files to repack.");
  }

  switch (targetFormat) {
    case "zip": {
      const zip = new JSZip();
      const files = await collectFiles(extractDir);
      for (const rel of files) {
        const data = await fs.readFile(path.join(extractDir, rel));
        zip.file(rel, data, {
          compression: num === 0 ? "STORE" : "DEFLATE",
          compressionOptions: { level: Math.max(1, num) },
        });
      }
      const buf = await zip.generateAsync({ type: "nodebuffer" });
      await fs.writeFile(outputPath, buf);
      break;
    }
    case "tar":
      await execFileAsync("tar", ["-cf", outputPath, "-C", extractDir, "."], { timeout: 120_000, windowsHide: true });
      break;
    case "gz":
      await execFileAsync("tar", ["-czf", outputPath, "-C", extractDir, "."], {
        timeout: 120_000,
        env: { ...process.env, GZIP: `-${Math.max(1, num)}` },
        windowsHide: true,
      });
      break;
    case "7z":
      await execFileAsync(sevenZipBin, ["a", "-y", `-mx=${num}`, outputPath, "."], {
        cwd: extractDir,
        timeout: 120_000,
        windowsHide: true,
      });
      break;
    default:
      throw new Error(`Unsupported target archive format: ${targetFormat}`);
  }
}

export async function convertArchive(ctx: ConvertContext): Promise<void> {
  if (ctx.signal.aborted) throw new Error("Conversion cancelled");
  const sevenZipBin = ctx.sevenZipBin ?? "7z";
  const extractDir = await fs.mkdtemp(path.join(os.tmpdir(), "darkconverter-arc-"));

  try {
    ctx.onProgress(0.2, `Extracting ${ctx.sourceFormat.toUpperCase()}`);
    await extractArchive(ctx.inputPath, ctx.sourceFormat, extractDir, sevenZipBin);
    if (ctx.signal.aborted) throw new Error("Conversion cancelled");

    ctx.onProgress(0.65, `Packing ${ctx.targetFormat.toUpperCase()}`);
    await packArchive(extractDir, ctx.targetFormat, ctx.outputPath, ctx.options.compressionLevel, sevenZipBin);
    ctx.onProgress(1, "Done");
  } finally {
    await fs.rm(extractDir, { recursive: true, force: true }).catch(() => undefined);
  }
}
