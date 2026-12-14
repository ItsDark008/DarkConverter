import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import sharp from "sharp";
import type { EngineCapabilities, EngineToolStatus, FormatSupport } from "../../src/types/api.ts";
import { findManagedBinary } from "./installer.ts";

const execFileAsync = promisify(execFile);

async function which(bin: string): Promise<string | null> {
  try {
    const cmd = process.platform === "win32" ? "where" : "which";
    const { stdout } = await execFileAsync(cmd, [bin], { timeout: 3000, windowsHide: true });
    const found = stdout.trim().split(/\r?\n/)[0]?.trim();
    return found || null;
  } catch {
    return null;
  }
}

async function preferSofficeCom(binPath: string): Promise<string> {
  if (process.platform === "win32" && binPath.toLowerCase().endsWith("soffice.exe")) {
    const comPath = `${binPath.slice(0, -4)}.com`;
    try {
      await fs.access(comPath);
      return comPath;
    } catch {
      return binPath;
    }
  }
  return binPath;
}

async function readVersion(binPath: string, args: string[], matcher?: (out: string) => string): Promise<string | null> {
  // On Windows, soffice.exe --version calls AllocConsole() and blocks on "Press Enter to continue..."
  if (process.platform === "win32" && binPath.toLowerCase().endsWith("soffice.exe")) {
    return null;
  }
  try {
    const { stdout, stderr } = await execFileAsync(binPath, args, { timeout: 4000, windowsHide: true });
    const combined = `${stdout}\n${stderr}`.trim();
    const first = combined.split("\n").find((l) => l.trim().length > 0)?.trim() ?? null;
    if (!first) return null;
    return matcher ? matcher(first) : first;
  } catch {
    return null;
  }
}

export async function dirSizeBytes(dir: string): Promise<number> {
  try {
    const entries = await fs.readdir(dir, { withFileTypes: true });
    let total = 0;
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        total += await dirSizeBytes(full);
      } else if (entry.isFile()) {
        const stat = await fs.stat(full).catch(() => null);
        if (stat) total += stat.size;
      }
    }
    return total;
  } catch {
    return 0;
  }
}

let cachedTools: EngineToolStatus[] | null = null;
let cachedAllowSystem = true;

export async function resolveBinary(
  binDir: string,
  name: "ffmpeg" | "ffprobe" | "7z" | "tar" | "libreoffice",
  allowSystem: boolean,
): Promise<{ path: string; source: "managed" | "system" } | null> {
  const managed = await findManagedBinary(binDir, name);
  if (managed) return { path: managed, source: "managed" };
  if (!allowSystem) return null;
  if (name === "7z") {
    const sys = (await which("7z")) ?? (await which("7za"));
    return sys ? { path: sys, source: "system" } : null;
  }
  if (name === "libreoffice") {
    const sys = (await which("soffice")) ?? (await which("libreoffice"));
    return sys ? { path: await preferSofficeCom(sys), source: "system" } : null;
  }
  const sys = await which(name);
  return sys ? { path: sys, source: "system" } : null;
}

export async function probeTools(binDir: string, allowSystem = true, forceRefresh = false): Promise<EngineToolStatus[]> {
  if (cachedTools && cachedAllowSystem === allowSystem && !forceRefresh) return cachedTools;

  const [ffmpegRes, ffprobeRes, sevenZipRes, tarRes, sofficeRes] = await Promise.all([
    resolveBinary(binDir, "ffmpeg", allowSystem),
    resolveBinary(binDir, "ffprobe", allowSystem),
    resolveBinary(binDir, "7z", allowSystem),
    resolveBinary(binDir, "tar", allowSystem),
    resolveBinary(binDir, "libreoffice", allowSystem),
  ]);

  const ffmpegPath = ffmpegRes?.path ?? null;
  const ffprobePath = ffprobeRes?.path ?? null;
  const sevenZipPath = sevenZipRes?.path ?? null;
  const tarPath = tarRes?.path ?? null;
  const sofficePath = sofficeRes?.path ?? null;

  const [ffmpegVer, ffprobeVer, sevenZipVer, tarVer, sofficeVer] = await Promise.all([
    ffmpegPath ? readVersion(ffmpegPath, ["-version"], (l) => l.replace(/^ffmpeg version\s+/i, "").split(" ")[0] ?? l) : Promise.resolve(null),
    ffprobePath ? readVersion(ffprobePath, ["-version"], (l) => l.replace(/^ffprobe version\s+/i, "").split(" ")[0] ?? l) : Promise.resolve(null),
    sevenZipPath ? readVersion(sevenZipPath, ["--help"], (l) => /\d+\.\d+/.exec(l)?.[0] ?? l.slice(0, 16)) : Promise.resolve(null),
    tarPath ? readVersion(tarPath, ["--version"], (l) => l.replace(/^tar\s*\(GNU tar\)\s*/i, "").trim()) : Promise.resolve(null),
    sofficePath ? readVersion(sofficePath, ["--version"], (l) => l.replace(/^LibreOffice\s+/i, "").split(" ")[0] ?? l) : Promise.resolve(null),
  ]);

  const tools: EngineToolStatus[] = [
    {
      id: "sharp",
      name: "Sharp (libvips)",
      description: "High-speed local image processing for PNG, JPG, WEBP, AVIF, GIF, SVG and ICO.",
      category: "images",
      available: true,
      required: true,
      installable: false,
      downloadUrl: null,
      source: "bundled",
      version: `sharp ${sharp.versions.sharp} · vips ${sharp.versions.vips}`,
      path: null,
      note: null,
    },
    {
      id: "ffmpeg",
      name: "FFmpeg",
      description: "Local video and audio transcoding (MP4, MKV, MOV, WEBM, AVI, MP3, WAV, FLAC, AAC, OGG, M4A).",
      category: "video",
      available: Boolean(ffmpegPath),
      required: true,
      installable: true,
      downloadUrl: "https://github.com/yt-dlp/FFmpeg-Builds/releases",
      source: ffmpegRes?.source ?? "missing",
      version: ffmpegVer,
      path: ffmpegPath,
      note: ffmpegPath ? null : "Click Install missing above to download FFmpeg automatically into DarkConverter.",
    },
    {
      id: "ffprobe",
      name: "FFprobe",
      description: "Reads media duration and stream metadata for accurate conversion progress.",
      category: "video",
      available: Boolean(ffprobePath),
      required: false,
      installable: true,
      downloadUrl: "https://github.com/yt-dlp/FFmpeg-Builds/releases",
      source: ffprobeRes?.source ?? "missing",
      version: ffprobeVer,
      path: ffprobePath,
      note: null,
    },
    {
      id: "documents",
      name: "Document Engine",
      description: "Local PDF, DOCX, PPTX, TXT, RTF and ODT conversion powered by pdf-lib, docx, mammoth, jszip and pdf-parse.",
      category: "documents",
      available: true,
      required: true,
      installable: false,
      downloadUrl: null,
      source: "bundled",
      version: "Built-in",
      path: null,
      note: null,
    },
    {
      id: "data",
      name: "Data Engine",
      description: "Local structured data conversion for JSON, XML, CSV, YAML and TOML.",
      category: "data",
      available: true,
      required: true,
      installable: false,
      downloadUrl: null,
      source: "bundled",
      version: "Built-in",
      path: null,
      note: null,
    },
    {
      id: "7z",
      name: "7-Zip",
      description: "Handles 7Z archive extraction and creation alongside ZIP/TAR/GZ.",
      category: "archives",
      available: Boolean(sevenZipPath),
      required: false,
      installable: true,
      downloadUrl: "https://github.com/ip7z/7zip/releases",
      source: sevenZipRes?.source ?? "missing",
      version: sevenZipVer,
      path: sevenZipPath,
      note: sevenZipPath ? null : "Click Install missing above to download standalone 7-Zip automatically into DarkConverter.",
    },
    {
      id: "tar",
      name: "GNU tar & gzip",
      description: "Handles TAR and GZ (.tar.gz) archive extraction and creation.",
      category: "archives",
      available: Boolean(tarPath),
      required: false,
      installable: true,
      downloadUrl: null,
      source: tarRes?.source ?? "missing",
      version: tarVer,
      path: tarPath,
      note: tarPath ? null : "Click Install to provision tar into DarkConverter.",
    },
    {
      id: "libreoffice",
      name: "LibreOffice (soffice)",
      description: "Optional backend for legacy binary Microsoft Word (.doc) documents and high-fidelity PPTX to PDF rendering.",
      category: "documents",
      available: Boolean(sofficePath),
      required: false,
      installable: true,
      downloadUrl: "https://www.libreoffice.org/download/download-libreoffice/",
      source: sofficeRes?.source ?? "missing",
      version: sofficeVer,
      path: sofficePath,
      note: sofficePath ? null : "Only needed for legacy .DOC files. PDF, DOCX, TXT, RTF and ODT work built-in without LibreOffice.",
    },
  ];

  cachedTools = tools;
  cachedAllowSystem = allowSystem;
  return tools;
}

export function buildFormatSupport(tools: EngineToolStatus[]): FormatSupport[] {
  const has = (id: string) => tools.some((t) => t.id === id && t.available);
  const hasFfmpeg = has("ffmpeg");
  const has7z = has("7z");
  const hasTar = has("tar");
  const hasOffice = has("libreoffice");

  return [
    // Images
    ...["png", "jpg", "jpeg", "webp", "avif", "gif", "svg", "ico"].map((format) => ({
      format,
      category: "images" as const,
      canRead: true,
      canWrite: true,
      requiresDependency: null,
    })),
    {
      format: "pdf",
      category: "images" as const,
      canRead: false,
      canWrite: true,
      requiresDependency: null,
    },
    // Video (containers + GIF & audio extraction targets)
    ...["mp4", "mkv", "mov", "webm", "avi"].map((format) => ({
      format,
      category: "video" as const,
      canRead: hasFfmpeg,
      canWrite: hasFfmpeg,
      requiresDependency: hasFfmpeg ? null : "FFmpeg",
    })),
    ...["gif", "mp3", "wav", "flac", "m4a"].map((format) => ({
      format,
      category: "video" as const,
      canRead: false,
      canWrite: hasFfmpeg,
      requiresDependency: hasFfmpeg ? null : "FFmpeg",
    })),
    // Audio
    ...["mp3", "wav", "flac", "aac", "ogg", "m4a"].map((format) => ({
      format,
      category: "audio" as const,
      canRead: hasFfmpeg,
      canWrite: hasFfmpeg,
      requiresDependency: hasFfmpeg ? null : "FFmpeg",
    })),
    // Documents
    ...["pdf", "docx", "md", "html", "txt", "rtf", "odt"].map((format) => ({
      format,
      category: "documents" as const,
      canRead: true,
      canWrite: true,
      requiresDependency: null,
    })),
    {
      format: "pptx",
      category: "documents" as const,
      canRead: true,
      canWrite: false,
      requiresDependency: null,
    },
    {
      format: "doc",
      category: "documents",
      canRead: hasOffice,
      canWrite: hasOffice,
      requiresDependency: hasOffice ? null : "LibreOffice",
    },
    // Data
    ...["json", "xml", "csv", "yaml", "toml"].map((format) => ({
      format,
      category: "data" as const,
      canRead: true,
      canWrite: true,
      requiresDependency: null,
    })),
    // Archives
    {
      format: "zip",
      category: "archives",
      canRead: true,
      canWrite: true,
      requiresDependency: null,
    },
    {
      format: "tar",
      category: "archives",
      canRead: hasTar,
      canWrite: hasTar,
      requiresDependency: hasTar ? null : "tar",
    },
    {
      format: "gz",
      category: "archives",
      canRead: hasTar,
      canWrite: hasTar,
      requiresDependency: hasTar ? null : "tar & gzip",
    },
    {
      format: "7z",
      category: "archives",
      canRead: has7z,
      canWrite: has7z,
      requiresDependency: has7z ? null : "7-Zip",
    },
  ];
}

export async function getCapabilities(
  binDir: string,
  tempDir: string,
  outputDir: string,
  allowSystem = true,
  forceRefresh = false,
): Promise<EngineCapabilities> {
  const [tools, tempBytes, outputBytes] = await Promise.all([
    probeTools(binDir, allowSystem, forceRefresh),
    dirSizeBytes(tempDir),
    dirSizeBytes(outputDir),
  ]);
  return {
    tools,
    formats: buildFormatSupport(tools),
    tempBytes,
    outputBytes,
  };
}
