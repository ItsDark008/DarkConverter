import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { Document, Packer, Paragraph, TextRun } from "docx";
import JSZip from "jszip";
import mammoth from "mammoth";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import type { ConvertContext } from "./types.ts";

const execFileAsync = promisify(execFile);

function xmlEscape(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function xmlUnescape(str: string): string {
  return str
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

/** Strips RTF control words and groups into readable UTF-8 plain text. */
function rtfToPlainText(rtf: string): string {
  let out = rtf
    .replace(/\r\n/g, "\n")
    .replace(/\\par[d]?/g, "\n")
    .replace(/\\line/g, "\n")
    .replace(/\\tab/g, "\t")
    .replace(/\\'([0-9a-fA-F]{2})/g, (_, hex: string) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/\\u(-?\d+)\??/g, (_, num: string) => {
      let code = parseInt(num, 10);
      if (code < 0) code += 65536;
      return String.fromCharCode(code);
    });

  // Remove header groups like fonttbl, colortbl, stylesheet, info
  out = out.replace(/\{\\\*?[a-z]+[^}]*\}/gi, "");
  // Remove remaining control words
  out = out.replace(/\\[a-z]+-?\d* ?/gi, "");
  // Remove braces and escaped chars
  out = out.replace(/[{}]/g, "").replace(/\\([\\{}])/g, "$1");
  return out
    .split("\n")
    .map((l) => l.trimEnd())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function plainTextToRtf(text: string): string {
  const escaped = text
    .replace(/\\/g, "\\\\")
    .replace(/\{/g, "\\{")
    .replace(/\}/g, "\\}")
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((line) =>
      Array.from(line)
        .map((ch) => {
          const code = ch.charCodeAt(0);
          return code > 127 ? `\\u${code}?` : ch;
        })
        .join(""),
    )
    .join("\\par\n");

  return `{\\rtf1\\ansi\\deff0{\\fonttbl{\\f0\\fswiss Helvetica;}}\\f0\\fs22 ${escaped}}`;
}

async function extractTextFromOdt(filePath: string): Promise<string> {
  const raw = await fs.readFile(filePath);
  const zip = await JSZip.loadAsync(raw);
  const contentXml = await zip.file("content.xml")?.async("string");
  if (!contentXml) throw new Error("ODT archive is missing content.xml");
  const paragraphs: string[] = [];
  const pRegex = /<text:(?:p|h)[^>]*>([\s\S]*?)<\/text:(?:p|h)>/g;
  let match: RegExpExecArray | null;
  while ((match = pRegex.exec(contentXml)) !== null) {
    const inner = (match[1] ?? "").replace(/<text:tab\s*\/>/g, "\t").replace(/<text:line-break\s*\/>/g, "\n").replace(/<[^>]+>/g, "");
    paragraphs.push(xmlUnescape(inner));
  }
  return paragraphs.join("\n");
}

async function writeOdtFromText(text: string, outputPath: string): Promise<void> {
  const zip = new JSZip();
  zip.file("mimetype", "application/vnd.oasis.opendocument.text", { compression: "STORE" });

  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const body = lines.map((line) => `<text:p text:style-name="Standard">${xmlEscape(line)}</text:p>`).join("\n      ");

  const contentXml = `<?xml version="1.0" encoding="UTF-8"?>
<office:document-content
  xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0"
  xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0"
  office:version="1.2">
  <office:body>
    <office:text>
      ${body}
    </office:text>
  </office:body>
</office:document-content>`;

  const manifestXml = `<?xml version="1.0" encoding="UTF-8"?>
<manifest:manifest xmlns:manifest="urn:oasis:names:tc:opendocument:xmlns:manifest:1.0" manifest:version="1.2">
  <manifest:file-entry manifest:full-path="/" manifest:media-type="application/vnd.oasis.opendocument.text"/>
  <manifest:file-entry manifest:full-path="content.xml" manifest:media-type="text/xml"/>
</manifest:manifest>`;

  zip.file("content.xml", contentXml);
  zip.file("META-INF/manifest.xml", manifestXml);
  const buf = await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
  await fs.writeFile(outputPath, buf);
}

/** Sanitizes characters unsupported by PDF WinAnsi standard fonts. */
function toWinAnsiSafe(line: string): string {
  return line
    .replace(/\t/g, "    ")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u2026/g, "...")
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, "?");
}

async function writePdfFromText(text: string, outputPath: string, pageSize: "A4" | "Letter", fontSize: number): Promise<void> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const [pageW, pageH] = pageSize === "Letter" ? [612, 792] : [595.28, 841.89];
  const margin = 50;
  const maxWidth = pageW - margin * 2;
  const lineHeight = fontSize * 1.45;

  let page = doc.addPage([pageW, pageH]);
  let y = pageH - margin;

  const paragraphs = text.replace(/\r\n/g, "\n").split("\n");
  for (const rawPara of paragraphs) {
    const safe = toWinAnsiSafe(rawPara);
    if (!safe.trim()) {
      y -= lineHeight;
      if (y < margin) {
        page = doc.addPage([pageW, pageH]);
        y = pageH - margin;
      }
      continue;
    }

    const words = safe.split(/\s+/);
    let currentLine = "";
    for (const word of words) {
      const candidate = currentLine ? `${currentLine} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
        currentLine = candidate;
      } else {
        if (currentLine) {
          page.drawText(currentLine, { x: margin, y, size: fontSize, font, color: rgb(0.08, 0.08, 0.08) });
          y -= lineHeight;
          if (y < margin) {
            page = doc.addPage([pageW, pageH]);
            y = pageH - margin;
          }
        }
        currentLine = word;
      }
    }
    if (currentLine) {
      page.drawText(currentLine, { x: margin, y, size: fontSize, font, color: rgb(0.08, 0.08, 0.08) });
      y -= lineHeight;
      if (y < margin) {
        page = doc.addPage([pageW, pageH]);
        y = pageH - margin;
      }
    }
  }

  const bytes = await doc.save({ useObjectStreams: false });
  await fs.writeFile(outputPath, bytes);
}

async function writeDocxFromText(text: string, outputPath: string, fontSize: number): Promise<void> {
  const paragraphs = text
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map(
      (line) =>
        new Paragraph({
          children: [new TextRun({ text: line, size: fontSize * 2 })],
        }),
    );

  const doc = new Document({
    sections: [{ children: paragraphs }],
  });

  const buffer = await Packer.toBuffer(doc);
  await fs.writeFile(outputPath, buffer);
}

function htmlToPlainText(html: string): string {
  return xmlUnescape(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, "")
      .replace(/<style[\s\S]*?<\/style>/gi, "")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/(?:p|div|h[1-6]|li|tr|blockquote)>/gi, "\n")
      .replace(/<[^>]+>/g, ""),
  )
    .replace(/\r\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function plainTextToHtml(text: string): string {
  const body = text
    .replace(/\r\n/g, "\n")
    .split(/\n{2,}/)
    .map((para) => {
      const trimmed = para.trim();
      if (!trimmed) return "";
      if (trimmed.startsWith("### ")) return `<h3>${xmlEscape(trimmed.slice(4))}</h3>`;
      if (trimmed.startsWith("## ")) return `<h2>${xmlEscape(trimmed.slice(3))}</h2>`;
      if (trimmed.startsWith("# ")) return `<h1>${xmlEscape(trimmed.slice(2))}</h1>`;
      return `<p>${xmlEscape(trimmed).replace(/\n/g, "<br/>")}</p>`;
    })
    .filter(Boolean)
    .join("\n    ");

  return [
    "<!doctype html>",
    '<html lang="en">',
    "  <head>",
    '    <meta charset="UTF-8" />',
    '    <meta name="viewport" content="width=device-width, initial-scale=1.0" />',
    "    <title>Converted Document</title>",
    "    <style>body{font-family:system-ui,sans-serif;max-width:760px;margin:40px auto;padding:0 20px;line-height:1.6;color:#111;}</style>",
    "  </head>",
    "  <body>",
    `    ${body}`,
    "  </body>",
    "</html>",
  ].join("\n");
}

function markdownToPlainText(md: string): string {
  return md
    .replace(/\r\n/g, "\n")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .trim();
}

function decodeXmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, "\"")
    .replace(/&apos;/g, "'");
}

async function extractPptxText(inputPath: string): Promise<string> {
  const raw = await fs.readFile(inputPath);
  const zip = await JSZip.loadAsync(raw);
  const slideFiles = Object.keys(zip.files)
    .filter((name) => /^ppt\/slides\/slide\d+\.xml$/i.test(name))
    .sort((a, b) => {
      const na = Number(/slide(\d+)\.xml/i.exec(a)?.[1] ?? 0);
      const nb = Number(/slide(\d+)\.xml/i.exec(b)?.[1] ?? 0);
      return na - nb;
    });

  if (slideFiles.length === 0) {
    throw new Error("Invalid PPTX: no slides found");
  }

  const slides: string[] = [];
  for (let i = 0; i < slideFiles.length; i++) {
    const xml = await zip.file(slideFiles[i])?.async("string");
    if (!xml) continue;
    const paragraphs = [...xml.matchAll(/<a:p\b[^>]*>([\s\S]*?)<\/a:p>/g)]
      .map((m) =>
        [...m[1].matchAll(/<a:t\b[^>]*>([\s\S]*?)<\/a:t>/g)]
          .map((t) => decodeXmlEntities(t[1]))
          .join(""),
      )
      .filter((line) => line.trim().length > 0);
    if (paragraphs.length > 0) {
      slides.push(`## Slide ${i + 1}\n\n${paragraphs.join("\n")}`);
    }
  }
  return slides.join("\n\n");
}

async function extractText(inputPath: string, sourceFormat: string): Promise<string> {
  switch (sourceFormat) {
    case "txt":
      return fs.readFile(inputPath, "utf8");
    case "md":
      return markdownToPlainText(await fs.readFile(inputPath, "utf8"));
    case "html":
      return htmlToPlainText(await fs.readFile(inputPath, "utf8"));
    case "rtf":
      return rtfToPlainText(await fs.readFile(inputPath, "utf8"));
    case "docx": {
      const result = await mammoth.extractRawText({ path: inputPath });
      return result.value;
    }
    case "odt":
      return extractTextFromOdt(inputPath);
    case "pptx":
      return extractPptxText(inputPath);
    case "pdf": {
      const buf = await fs.readFile(inputPath);
      const { PDFParse } = await import("pdf-parse");
      const parser = new PDFParse({ data: new Uint8Array(buf) });
      try {
        const result = await parser.getText();
        return result.text ?? "";
      } finally {
        await parser.destroy().catch(() => undefined);
      }
    }
    default:
      throw new Error(`Unsupported document input format: ${sourceFormat}`);
  }
}

async function convertViaLibreOffice(ctx: ConvertContext): Promise<void> {
  const outDir = path.dirname(ctx.outputPath);
  const bin = ctx.libreofficeBin ?? "soffice";
  const args = ["--headless", "--nologo", "--nofirststartwizard", "--convert-to", ctx.targetFormat, "--outdir", outDir, ctx.inputPath];
  try {
    await execFileAsync(bin, args, { timeout: 60_000, windowsHide: true });
  } catch (err) {
    if (bin.endsWith(".AppImage")) {
      await execFileAsync(bin, ["--appimage-extract-and-run", ...args], { timeout: 90_000, windowsHide: true });
    } else {
      throw err;
    }
  }
  const baseName = path.basename(ctx.inputPath, path.extname(ctx.inputPath));
  const produced = path.join(outDir, `${baseName}.${ctx.targetFormat}`);
  if (produced !== ctx.outputPath) {
    await fs.rename(produced, ctx.outputPath);
  }
}

export async function convertDocument(ctx: ConvertContext): Promise<void> {
  if (ctx.signal.aborted) throw new Error("Conversion cancelled");
  ctx.onProgress(0.2, `Reading ${ctx.sourceFormat.toUpperCase()}`);

  if (ctx.sourceFormat === "doc" || ctx.targetFormat === "doc") {
    ctx.onProgress(0.45, "Converting via LibreOffice");
    await convertViaLibreOffice(ctx);
    ctx.onProgress(1, "Done");
    return;
  }

  if (ctx.sourceFormat === "pptx" && ctx.targetFormat === "pdf" && ctx.libreofficeBin) {
    ctx.onProgress(0.45, "Converting via LibreOffice");
    await convertViaLibreOffice(ctx);
    ctx.onProgress(1, "Done");
    return;
  }

  const text = await extractText(ctx.inputPath, ctx.sourceFormat);
  if (ctx.signal.aborted) throw new Error("Conversion cancelled");

  ctx.onProgress(0.6, `Writing ${ctx.targetFormat.toUpperCase()}`);
  const pageSize = ctx.options.pageSize ?? "A4";
  const fontSize = Math.max(8, Math.min(24, Math.round(ctx.options.fontSize ?? 11)));

  switch (ctx.targetFormat) {
    case "txt":
      await fs.writeFile(ctx.outputPath, text, "utf8");
      break;
    case "md":
      await fs.writeFile(ctx.outputPath, text, "utf8");
      break;
    case "html":
      await fs.writeFile(ctx.outputPath, plainTextToHtml(text), "utf8");
      break;
    case "rtf":
      await fs.writeFile(ctx.outputPath, plainTextToRtf(text), "utf8");
      break;
    case "pdf":
      await writePdfFromText(text, ctx.outputPath, pageSize, fontSize);
      break;
    case "docx":
      await writeDocxFromText(text, ctx.outputPath, fontSize);
      break;
    case "odt":
      await writeOdtFromText(text, ctx.outputPath);
      break;
    default:
      throw new Error(`Unsupported target document format: ${ctx.targetFormat}`);
  }

  ctx.onProgress(1, "Done");
}
