import fs from "node:fs/promises";
import { PDFDocument } from "pdf-lib";
import sharp from "sharp";
import type { ConvertContext } from "./types.ts";

/**
 * Extracts the largest embedded PNG image from an ICO file (standard Vista+ PNG-in-ICO),
 * or falls back to passing the buffer directly if not a standard ICO.
 */
function extractPngFromIco(buf: Buffer): Buffer | null {
  if (buf.length < 22) return null;
  const reserved = buf.readUInt16LE(0);
  const type = buf.readUInt16LE(2);
  const count = buf.readUInt16LE(4);
  if (reserved !== 0 || type !== 1 || count === 0) return null;

  let bestPng: Buffer | null = null;
  let bestArea = -1;

  for (let i = 0; i < count; i++) {
    const offset = 6 + i * 16;
    if (offset + 16 > buf.length) break;
    const w = buf[offset] === 0 ? 256 : (buf[offset] ?? 0);
    const h = buf[offset + 1] === 0 ? 256 : (buf[offset + 1] ?? 0);
    const bytesInRes = buf.readUInt32LE(offset + 8);
    const imageOffset = buf.readUInt32LE(offset + 12);
    if (imageOffset + bytesInRes > buf.length) continue;
    const slice = buf.subarray(imageOffset, imageOffset + bytesInRes);
    // Check PNG signature
    if (slice.length >= 8 && slice[0] === 0x89 && slice[1] === 0x50 && slice[2] === 0x4e && slice[3] === 0x47) {
      if (w * h > bestArea) {
        bestArea = w * h;
        bestPng = slice;
      }
    }
  }
  return bestPng;
}

/**
 * Packs one or more PNG buffers into a standards-compliant Windows ICO binary container.
 */
function packIcoFromPngs(entries: { size: number; data: Buffer }[]): Buffer {
  const headerSize = 6;
  const dirEntrySize = 16;
  const dataStart = headerSize + entries.length * dirEntrySize;
  const totalBytes = dataStart + entries.reduce((sum, e) => sum + e.data.length, 0);
  const out = Buffer.alloc(totalBytes);

  out.writeUInt16LE(0, 0); // Reserved
  out.writeUInt16LE(1, 2); // Icon type
  out.writeUInt16LE(entries.length, 4);

  let cursor = dataStart;
  entries.forEach((entry, idx) => {
    const pos = headerSize + idx * dirEntrySize;
    const dim = entry.size >= 256 ? 0 : entry.size;
    out[pos] = dim;
    out[pos + 1] = dim;
    out[pos + 2] = 0; // Color palette
    out[pos + 3] = 0; // Reserved
    out.writeUInt16LE(1, pos + 4); // Color planes
    out.writeUInt16LE(32, pos + 6); // Bits per pixel
    out.writeUInt32LE(entry.data.length, pos + 8);
    out.writeUInt32LE(cursor, pos + 12);
    entry.data.copy(out, cursor);
    cursor += entry.data.length;
  });

  return out;
}

export async function convertImage(ctx: ConvertContext): Promise<void> {
  if (ctx.signal.aborted) throw new Error("Conversion cancelled");
  ctx.onProgress(0.15, "Loading image");

  let inputSource: string | Buffer = ctx.inputPath;
  if (ctx.sourceFormat === "ico") {
    const raw = await fs.readFile(ctx.inputPath);
    const png = extractPngFromIco(raw);
    if (!png) {
      throw new Error("Only PNG-encoded ICO files are supported as input.");
    }
    inputSource = png;
  }

  const quality = Math.max(10, Math.min(100, Math.round(ctx.options.quality ?? 85)));
  const width = ctx.options.width && ctx.options.width > 0 ? Math.round(ctx.options.width) : undefined;
  const height = ctx.options.height && ctx.options.height > 0 ? Math.round(ctx.options.height) : undefined;
  const maintainAspect = ctx.options.maintainAspect ?? true;
  const lossless = ctx.options.lossless ?? false;
  const stripMetadata = ctx.options.stripMetadata ?? true;

  let pipeline = sharp(inputSource, { animated: ctx.sourceFormat === "gif" || ctx.sourceFormat === "webp" });

  if (ctx.options.rotate && [90, 180, 270].includes(ctx.options.rotate)) {
    pipeline = pipeline.rotate(ctx.options.rotate);
  }
  if (ctx.options.flipH) {
    pipeline = pipeline.flop();
  }
  if (ctx.options.flipV) {
    pipeline = pipeline.flip();
  }

  if (width || height) {
    pipeline = pipeline.resize({
      width,
      height,
      fit: maintainAspect ? "inside" : "fill",
      withoutEnlargement: false,
    });
  }

  if (!stripMetadata) {
    pipeline = pipeline.keepMetadata();
  }

  if (ctx.signal.aborted) throw new Error("Conversion cancelled");
  ctx.onProgress(0.55, `Encoding ${ctx.targetFormat.toUpperCase()}`);

  switch (ctx.targetFormat) {
    case "png":
      await pipeline.png({ compressionLevel: 8 }).toFile(ctx.outputPath);
      break;
    case "jpg":
    case "jpeg":
      await pipeline.flatten({ background: "#ffffff" }).jpeg({ quality, mozjpeg: true }).toFile(ctx.outputPath);
      break;
    case "webp":
      await pipeline.webp({ quality, lossless, effort: 4 }).toFile(ctx.outputPath);
      break;
    case "avif":
      await pipeline.avif({ quality, lossless, effort: 4 }).toFile(ctx.outputPath);
      break;
    case "gif":
      await pipeline.gif({ effort: 5 }).toFile(ctx.outputPath);
      break;
    case "ico": {
      const sizes = [16, 32, 48, 256];
      const frames: { size: number; data: Buffer }[] = [];
      for (const size of sizes) {
        const data = await sharp(inputSource)
          .resize(size, size, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
          .png()
          .toBuffer();
        frames.push({ size, data });
      }
      const ico = packIcoFromPngs(frames);
      await fs.writeFile(ctx.outputPath, ico);
      break;
    }
    case "svg": {
      // Embed lossless PNG inside a clean scalable SVG container with exact viewBox dimensions.
      const { data, info } = await pipeline.png().toBuffer({ resolveWithObject: true });
      const b64 = data.toString("base64");
      const svg = [
        `<?xml version="1.0" encoding="UTF-8"?>`,
        `<svg xmlns="http://www.w3.org/2000/svg" width="${info.width}" height="${info.height}" viewBox="0 0 ${info.width} ${info.height}">`,
        `  <image width="${info.width}" height="${info.height}" href="data:image/png;base64,${b64}" />`,
        `</svg>`,
      ].join("\n");
      await fs.writeFile(ctx.outputPath, svg, "utf8");
      break;
    }
    case "pdf": {
      const { data, info } = await pipeline.png().toBuffer({ resolveWithObject: true });
      const pdf = await PDFDocument.create();
      const embedded = await pdf.embedPng(data);
      const page = pdf.addPage([info.width, info.height]);
      page.drawImage(embedded, { x: 0, y: 0, width: info.width, height: info.height });
      const bytes = await pdf.save({ useObjectStreams: false });
      await fs.writeFile(ctx.outputPath, bytes);
      break;
    }
    default:
      throw new Error(`Unsupported target image format: ${ctx.targetFormat}`);
  }

  ctx.onProgress(1, "Done");
}
