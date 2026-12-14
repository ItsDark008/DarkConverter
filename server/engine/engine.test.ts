// @vitest-environment node
import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import JSZip from "jszip";
import sharp from "sharp";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ConversionManager } from "./manager.ts";
import { sanitizeFilename } from "./validation.ts";

const execFileAsync = promisify(execFile);

async function waitForJob(manager: ConversionManager, id: string, timeoutMs = 30_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const jobs = await manager.listJobs();
    const job = jobs.find((j) => j.id === id);
    if (job && (job.state === "completed" || job.state === "failed" || job.state === "cancelled")) {
      return job;
    }
    await new Promise((r) => setTimeout(r, 80));
  }
  throw new Error(`Timed out waiting for job ${id}`);
}

describe("DarkConverter real conversion engine", () => {
  let workDir: string;
  let manager: ConversionManager;

  beforeAll(async () => {
    workDir = await fs.mkdtemp(path.join(os.tmpdir(), "dc-test-"));
    manager = new ConversionManager(path.join(workDir, "data"));
    await manager.init();
  });

  afterAll(async () => {
    await fs.rm(workDir, { recursive: true, force: true }).catch(() => undefined);
  });

  it("converts images across PNG, WEBP, JPG, AVIF, GIF, ICO, SVG", async () => {
    const pngBuf = await sharp({
      create: { width: 64, height: 64, channels: 4, background: { r: 139, g: 92, b: 246, alpha: 1 } },
    })
      .png()
      .toBuffer();

    for (const target of ["webp", "jpg", "avif", "gif", "ico", "svg"]) {
      const queued = await manager.enqueueConversion({
        buffer: pngBuf,
        originalName: "sample.png",
        mimeType: "image/png",
        category: "images",
        targetFormat: target,
        options: { quality: 80, width: 32, height: 32, maintainAspect: true },
      });
      const done = await waitForJob(manager, queued.id);
      expect(done.state, `PNG -> ${target} error: ${done.error}`).toBe("completed");
      expect(done.outputSize).toBeGreaterThan(0);

      const resolved = await manager.resolveDownload(done.id);
      expect(resolved).not.toBeNull();
      const outBuf = await fs.readFile(resolved!.filePath);

      if (target === "ico") {
        // Verify ICO header (0, 1)
        expect(outBuf.readUInt16LE(0)).toBe(0);
        expect(outBuf.readUInt16LE(2)).toBe(1);
        // Round-trip ICO -> PNG
        const rt = await manager.enqueueConversion({
          buffer: outBuf,
          originalName: "icon.ico",
          mimeType: "image/x-icon",
          category: "images",
          targetFormat: "png",
          options: {},
        });
        const rtDone = await waitForJob(manager, rt.id);
        expect(rtDone.state).toBe("completed");
      } else if (target === "svg") {
        expect(outBuf.toString("utf8")).toContain("<svg");
      } else {
        const meta = await sharp(outBuf).metadata();
        expect(meta.width).toBe(32);
      }
    }
  });

  it("converts structured data across JSON, YAML, TOML, XML and CSV", async () => {
    const jsonBuf = Buffer.from(
      JSON.stringify([
        { name: "Alpha", version: "1.4.2" },
        { name: "DarkConverter", version: "1.0.0" },
      ]),
      "utf8",
    );

    const toYaml = await manager.enqueueConversion({
      buffer: jsonBuf,
      originalName: "apps.json",
      mimeType: "application/json",
      category: "data",
      targetFormat: "yaml",
      options: { pretty: true, indent: 2 },
    });
    const yamlDone = await waitForJob(manager, toYaml.id);
    expect(yamlDone.state).toBe("completed");
    const yamlOut = await fs.readFile((await manager.resolveDownload(yamlDone.id))!.filePath, "utf8");
    expect(yamlOut).toContain("DarkConverter");

    const toCsv = await manager.enqueueConversion({
      buffer: jsonBuf,
      originalName: "apps.json",
      mimeType: "application/json",
      category: "data",
      targetFormat: "csv",
      options: { csvDelimiter: "," },
    });
    const csvDone = await waitForJob(manager, toCsv.id);
    expect(csvDone.state).toBe("completed");
    const csvOut = await fs.readFile((await manager.resolveDownload(csvDone.id))!.filePath, "utf8");
    expect(csvOut).toContain("name,version");
    expect(csvOut).toContain("DarkConverter,1.0.0");

    const toXml = await manager.enqueueConversion({
      buffer: jsonBuf,
      originalName: "apps.json",
      mimeType: "application/json",
      category: "data",
      targetFormat: "xml",
      options: { pretty: true, indent: 2 },
    });
    const xmlDone = await waitForJob(manager, toXml.id);
    expect(xmlDone.state).toBe("completed");
    const xmlOut = await fs.readFile((await manager.resolveDownload(xmlDone.id))!.filePath, "utf8");
    expect(xmlOut).toContain("<?xml");

    const toToml = await manager.enqueueConversion({
      buffer: Buffer.from(JSON.stringify({ app: { name: "DarkConverter", local: true } }), "utf8"),
      originalName: "config.json",
      mimeType: "application/json",
      category: "data",
      targetFormat: "toml",
      options: {},
    });
    const tomlDone = await waitForJob(manager, toToml.id);
    expect(tomlDone.state).toBe("completed");
    const tomlOut = await fs.readFile((await manager.resolveDownload(tomlDone.id))!.filePath, "utf8");
    expect(tomlOut).toContain('name = "DarkConverter"');
  });

  it("converts documents across TXT, PDF, DOCX, RTF and ODT", async () => {
    const sampleText = "DarkConverter Document Test\nSecond line of local conversion.";
    const txtBuf = Buffer.from(sampleText, "utf8");

    for (const target of ["pdf", "docx", "rtf", "odt"]) {
      const job = await manager.enqueueConversion({
        buffer: txtBuf,
        originalName: "notes.txt",
        mimeType: "text/plain",
        category: "documents",
        targetFormat: target,
        options: { pageSize: "A4", fontSize: 11 },
      });
      const done = await waitForJob(manager, job.id);
      expect(done.state, `TXT -> ${target} error: ${done.error}`).toBe("completed");
      const outPath = (await manager.resolveDownload(done.id))!.filePath;
      const outBuf = await fs.readFile(outPath);

      // Round-trip back to TXT and verify text content survived
      const rt = await manager.enqueueConversion({
        buffer: outBuf,
        originalName: `notes.${target}`,
        mimeType: null,
        category: "documents",
        targetFormat: "txt",
        options: {},
      });
      const rtDone = await waitForJob(manager, rt.id);
      expect(rtDone.state, `${target} -> TXT error: ${rtDone.error}`).toBe("completed");
      const extracted = await fs.readFile((await manager.resolveDownload(rtDone.id))!.filePath, "utf8");
      expect(extracted).toContain("DarkConverter Document Test");
    }
  });

  it("converts archives across ZIP, TAR, GZ and 7Z", async () => {
    const zip = new JSZip();
    zip.file("hello.txt", "DarkConverter archive payload");
    const zipBuf = await zip.generateAsync({ type: "nodebuffer" });

    let currentBuf = zipBuf;
    let currentName = "bundle.zip";

    for (const target of ["tar", "gz", "7z", "zip"]) {
      const job = await manager.enqueueConversion({
        buffer: currentBuf,
        originalName: currentName,
        mimeType: null,
        category: "archives",
        targetFormat: target,
        options: { compressionLevel: "normal" },
      });
      const done = await waitForJob(manager, job.id);
      expect(done.state, `${currentName} -> ${target} error: ${done.error}`).toBe("completed");
      const resolved = (await manager.resolveDownload(done.id))!;
      currentBuf = await fs.readFile(resolved.filePath);
      currentName = resolved.fileName;
    }

    const finalZip = await JSZip.loadAsync(currentBuf);
    const content = await finalZip.file("hello.txt")?.async("string");
    expect(content).toBe("DarkConverter archive payload");
  });

  it("converts audio and video with FFmpeg", async () => {
    const wavPath = path.join(workDir, "tone.wav");
    await execFileAsync("ffmpeg", ["-y", "-f", "lavfi", "-i", "sine=frequency=440:duration=0.6", wavPath]);
    const wavBuf = await fs.readFile(wavPath);

    for (const target of ["mp3", "flac", "ogg"]) {
      const job = await manager.enqueueConversion({
        buffer: wavBuf,
        originalName: "tone.wav",
        mimeType: "audio/wav",
        category: "audio",
        targetFormat: target,
        options: { bitrateKbps: 128 },
      });
      const done = await waitForJob(manager, job.id);
      expect(done.state, `WAV -> ${target} error: ${done.error}`).toBe("completed");
      expect(done.outputSize).toBeGreaterThan(500);
    }

    const mp4Path = path.join(workDir, "clip.mp4");
    await execFileAsync("ffmpeg", [
      "-y",
      "-f",
      "lavfi",
      "-i",
      "color=c=0x8b5cf6:s=160x120:d=0.5",
      "-f",
      "lavfi",
      "-i",
      "sine=frequency=440:duration=0.5",
      "-c:v",
      "libx264",
      "-c:a",
      "aac",
      "-shortest",
      mp4Path,
    ]);
    const mp4Buf = await fs.readFile(mp4Path);

    const mkvJob = await manager.enqueueConversion({
      buffer: mp4Buf,
      originalName: "clip.mp4",
      mimeType: "video/mp4",
      category: "video",
      targetFormat: "mkv",
      options: { videoCodec: "copy", audioCodec: "copy" },
    });
    const mkvDone = await waitForJob(manager, mkvJob.id);
    expect(mkvDone.state, `MP4 -> MKV remux error: ${mkvDone.error}`).toBe("completed");
    expect(mkvDone.outputSize).toBeGreaterThan(1000);

    // Video -> MP3 audio extraction
    const v2a = await manager.enqueueConversion({
      buffer: mp4Buf,
      originalName: "clip.mp4",
      mimeType: "video/mp4",
      category: "video",
      targetFormat: "mp3",
      options: { bitrateKbps: 128 },
    });
    const v2aDone = await waitForJob(manager, v2a.id);
    expect(v2aDone.state, `MP4 -> MP3 error: ${v2aDone.error}`).toBe("completed");
    expect(v2aDone.outputSize).toBeGreaterThan(500);

    // Video -> GIF animated export
    const v2gif = await manager.enqueueConversion({
      buffer: mp4Buf,
      originalName: "clip.mp4",
      mimeType: "video/mp4",
      category: "video",
      targetFormat: "gif",
      options: { fps: "24" },
    });
    const v2gifDone = await waitForJob(manager, v2gif.id);
    expect(v2gifDone.state, `MP4 -> GIF error: ${v2gifDone.error}`).toBe("completed");
    expect(v2gifDone.outputSize).toBeGreaterThan(500);

    // Audio normalize + trim
    const normJob = await manager.enqueueConversion({
      buffer: wavBuf,
      originalName: "tone.wav",
      mimeType: "audio/wav",
      category: "audio",
      targetFormat: "mp3",
      options: { bitrateKbps: 128, normalize: true, trimStart: "0", trimEnd: "0.4" },
    });
    const normDone = await waitForJob(manager, normJob.id);
    expect(normDone.state, `Audio normalize error: ${normDone.error}`).toBe("completed");

    // Image rotate + PNG -> PDF
    const pngBuf = await sharp({
      create: { width: 80, height: 40, channels: 4, background: { r: 139, g: 92, b: 246, alpha: 1 } },
    })
      .png()
      .toBuffer();
    const img2pdf = await manager.enqueueConversion({
      buffer: pngBuf,
      originalName: "banner.png",
      mimeType: "image/png",
      category: "images",
      targetFormat: "pdf",
      options: { rotate: 90, flipH: true },
    });
    const img2pdfDone = await waitForJob(manager, img2pdf.id);
    expect(img2pdfDone.state, `PNG -> PDF error: ${img2pdfDone.error}`).toBe("completed");
    expect(img2pdfDone.outputSize).toBeGreaterThan(500);

    // Markdown -> HTML -> TXT
    const mdJob = await manager.enqueueConversion({
      buffer: Buffer.from("# DarkConverter\n\n**Fast** local conversion.", "utf8"),
      originalName: "readme.md",
      mimeType: "text/markdown",
      category: "documents",
      targetFormat: "html",
      options: {},
    });
    const mdDone = await waitForJob(manager, mdJob.id);
    expect(mdDone.state, `MD -> HTML error: ${mdDone.error}`).toBe("completed");
    const htmlContent = await fs.readFile((await manager.resolveDownload(mdDone.id))!.filePath, "utf8");
    expect(htmlContent).toContain("DarkConverter");
  });

  it("rejects invalid magic bytes, empty files and sanitizes filenames", async () => {
    expect(sanitizeFilename("../../etc/passwd")).toBe("passwd");

    await expect(
      manager.enqueueConversion({
        buffer: Buffer.from("<html>not a png</html>"),
        originalName: "fake.png",
        mimeType: "image/png",
        category: "images",
        targetFormat: "webp",
        options: {},
      }),
    ).rejects.toThrow(/PNG signature/i);

    await expect(
      manager.enqueueConversion({
        buffer: Buffer.alloc(0),
        originalName: "empty.txt",
        mimeType: "text/plain",
        category: "documents",
        targetFormat: "pdf",
        options: {},
      }),
    ).rejects.toThrow(/empty/i);
  });

  it("converts pptx slides to markdown and pdf", async () => {
    const JSZip = (await import("jszip")).default;
    const zip = new JSZip();
    zip.file(
      "ppt/slides/slide1.xml",
      `<p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><p:cSld><p:spTree><p:sp><p:txBody><a:p><a:r><a:t>Hello PPTX</a:t></a:r></a:p></p:txBody></p:sp></p:spTree></p:cSld></p:sld>`,
    );
    const pptxBuf = await zip.generateAsync({ type: "nodebuffer" });

    const mdJob = await manager.enqueueConversion({
      buffer: pptxBuf,
      originalName: "deck.pptx",
      mimeType: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      category: "documents",
      targetFormat: "md",
      options: {},
    });
    await waitForJob(manager, mdJob.id);
    const mdOut = await fs.readFile((await manager.resolveDownload(mdJob.id))!.filePath, "utf8");
    expect(mdOut).toContain("## Slide 1");
    expect(mdOut).toContain("Hello PPTX");
  });
});
