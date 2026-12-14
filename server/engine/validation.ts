import fs from "node:fs/promises";
import path from "node:path";
import type { ConversionCategory, FormatSupport } from "../../src/types/api.ts";

export const MAX_UPLOAD_BYTES = 512 * 1024 * 1024; // 512 MB

export function sanitizeFilename(name: string): string {
  const base = Array.from(path.basename(name).replace(/[<>:"/\\|?*]/g, "_"))
    .map((ch) => (ch.charCodeAt(0) < 32 ? "_" : ch))
    .join("")
    .trim();
  return base || "file";
}

export function normalizeFormat(filename: string): string {
  const lower = filename.toLowerCase();
  if (lower.endsWith(".tar.gz") || lower.endsWith(".tgz")) return "gz";
  const dot = lower.lastIndexOf(".");
  if (dot < 0) return "";
  const ext = lower.slice(dot + 1);
  if (ext === "yml") return "yaml";
  if (ext === "markdown") return "md";
  if (ext === "htm") return "html";
  return ext;
}

export function stripExtension(filename: string): string {
  const lower = filename.toLowerCase();
  if (lower.endsWith(".tar.gz")) return filename.slice(0, -7);
  const dot = filename.lastIndexOf(".");
  return dot > 0 ? filename.slice(0, dot) : filename;
}

export function outputExtensionFor(targetFormat: string): string {
  if (targetFormat === "gz") return "tar.gz";
  return targetFormat;
}

/**
 * Inspects file header magic bytes to catch obviously mismatched/corrupt binary inputs
 * (e.g., an empty file or HTML error page renamed to .png).
 */
export async function validateMagicBytes(filePath: string, expectedFormat: string): Promise<string | null> {
  const stat = await fs.stat(filePath);
  if (stat.size === 0) return "The uploaded file is empty (0 bytes).";
  if (stat.size > MAX_UPLOAD_BYTES) return "File exceeds the 512 MB safety limit.";

  const fd = await fs.open(filePath, "r");
  try {
    const header = Buffer.alloc(Math.min(32, stat.size));
    await fd.read(header, 0, header.length, 0);

    switch (expectedFormat) {
      case "png":
        if (header.length < 8 || header[0] !== 0x89 || header[1] !== 0x50 || header[2] !== 0x4e || header[3] !== 0x47) {
          return "File does not have a valid PNG signature.";
        }
        break;
      case "jpg":
      case "jpeg":
        if (header.length < 3 || header[0] !== 0xff || header[1] !== 0xd8 || header[2] !== 0xff) {
          return "File does not have a valid JPEG signature.";
        }
        break;
      case "gif":
        if (!header.subarray(0, 6).toString("ascii").startsWith("GIF8")) {
          return "File does not have a valid GIF signature.";
        }
        break;
      case "webp":
        if (header.subarray(0, 4).toString("ascii") !== "RIFF" || header.subarray(8, 12).toString("ascii") !== "WEBP") {
          return "File does not have a valid WebP signature.";
        }
        break;
      case "pdf":
        if (header.subarray(0, 5).toString("ascii") !== "%PDF-") {
          return "File does not have a valid PDF signature.";
        }
        break;
      case "zip":
      case "docx":
      case "pptx":
      case "odt":
        if (header[0] !== 0x50 || header[1] !== 0x4b) {
          return `File does not have a valid ${expectedFormat.toUpperCase()} archive signature.`;
        }
        break;
      case "7z":
        if (header.length < 6 || header[0] !== 0x37 || header[1] !== 0x7a || header[2] !== 0xbc || header[3] !== 0xaf) {
          return "File does not have a valid 7-Zip signature.";
        }
        break;
      case "gz":
        if (header.length < 2 || header[0] !== 0x1f || header[1] !== 0x8b) {
          return "File does not have a valid GZIP signature.";
        }
        break;
      default:
        break;
    }
    return null;
  } finally {
    await fd.close();
  }
}

export function validateConversionPair(
  category: ConversionCategory,
  sourceFormat: string,
  targetFormat: string,
  formats: FormatSupport[],
): string | null {
  const src = formats.find((f) => f.category === category && f.format === sourceFormat);
  const dst = formats.find((f) => f.category === category && f.format === targetFormat);

  if (!src) return `Unsupported source format .${sourceFormat.toUpperCase()} for ${category}.`;
  if (!dst) return `Unsupported target format .${targetFormat.toUpperCase()} for ${category}.`;
  if (!src.canRead) {
    return src.requiresDependency
      ? `Reading .${sourceFormat.toUpperCase()} requires ${src.requiresDependency}, which is not installed.`
      : `Reading .${sourceFormat.toUpperCase()} is not supported.`;
  }
  if (!dst.canWrite) {
    return dst.requiresDependency
      ? `Writing .${targetFormat.toUpperCase()} requires ${dst.requiresDependency}, which is not installed.`
      : `Writing .${targetFormat.toUpperCase()} is not supported.`;
  }
  return null;
}
