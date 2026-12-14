import { spawn } from "node:child_process";
import crypto from "node:crypto";
import { EventEmitter } from "node:events";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import type {
  AppInfo,
  ConversionCategory,
  ConversionJob,
  ConversionOptions,
  EngineCapabilities,
  HistoryEntry,
  HistoryPage,
  HistorySort,
  HistoryStats,
  InstallProgress,
  Settings,
} from "../../src/types/api.ts";
import { convertArchive } from "./archives.ts";
import { dirSizeBytes, getCapabilities, resolveBinary } from "./capabilities.ts";
import { convertData } from "./data.ts";
import { convertDocument } from "./documents.ts";
import { convertImage } from "./images.ts";
import { installManaged7z, installManagedFfmpeg, installManagedLibreOffice, installManagedTar } from "./installer.ts";
import { convertMedia } from "./media.ts";
import { normalizeFormat, outputExtensionFor, sanitizeFilename, stripExtension, validateConversionPair, validateMagicBytes } from "./validation.ts";

export function defaultOutputDir(): string {
  return path.join(os.homedir(), "Downloads", "DarkConverter");
}

export const DEFAULT_SETTINGS: Settings = {
  outputDir: defaultOutputDir(),
  language: "system",
  updateMode: "auto",
  allowSystemBinaries: true,
  theme: "oled",
  oledBackground: "#000000",
  accentColor: "#8B5CF6",
  density: "comfortable",
  animations: true,
  sidebarBehavior: "remember",
  sidebarCollapsed: false,
  nativeWindowFrame: false,
  maxConcurrentConversions: 2,
  defaultImageQuality: 85,
  defaultVideoCrf: 23,
  defaultAudioBitrate: 192,
  defaultArchiveLevel: "normal",
  duplicatePolicy: "rename",
  autoClearTempOnComplete: true,
  confirmExitWithActiveJobs: true,
};

interface InternalJob extends ConversionJob {
  inputPath: string;
  outputPath: string;
  controller?: AbortController;
}

interface StoredHistoryEntry extends HistoryEntry {
  outputPath: string | null;
}

async function fileExists(p: string | null): Promise<boolean> {
  if (!p) return false;
  try {
    await fs.access(p);
    return true;
  } catch {
    return false;
  }
}

function openInOs(targetPath: string): void {
  const platform = os.platform();
  let cmd: string;
  let args: string[];
  if (platform === "darwin") {
    cmd = "open";
    args = [targetPath];
  } else if (platform === "win32") {
    cmd = "cmd";
    args = ["/c", "start", "", targetPath];
  } else {
    cmd = "xdg-open";
    args = [targetPath];
  }
  const child = spawn(cmd, args, { detached: true, stdio: "ignore" });
  child.unref();
}

async function resolveUniqueOutputPath(dir: string, baseName: string, ext: string, duplicatePolicy: "rename" | "overwrite"): Promise<{ outputName: string; outputPath: string }> {
  await fs.mkdir(dir, { recursive: true });
  const initialName = `${baseName}.${ext}`;
  const initialPath = path.join(dir, initialName);
  if (duplicatePolicy === "overwrite" || !(await fileExists(initialPath))) {
    return { outputName: initialName, outputPath: initialPath };
  }
  for (let i = 1; i < 10_000; i++) {
    const candidateName = `${baseName} (${i}).${ext}`;
    const candidatePath = path.join(dir, candidateName);
    if (!(await fileExists(candidatePath))) {
      return { outputName: candidateName, outputPath: candidatePath };
    }
  }
  const fallbackName = `${baseName}-${Date.now()}.${ext}`;
  return { outputName: fallbackName, outputPath: path.join(dir, fallbackName) };
}

export class ConversionManager extends EventEmitter {
  readonly dataDir: string;
  readonly binDir: string;
  readonly tempDir: string;
  readonly outputDir: string;
  private readonly settingsPath: string;
  private readonly historyPath: string;
  private installingTools = false;
  private installProgressMap: Record<string, InstallProgress> = {};

  private settings: Settings = { ...DEFAULT_SETTINGS };
  private jobs = new Map<string, InternalJob>();
  private queue: string[] = [];
  private activeCount = 0;
  private history: StoredHistoryEntry[] = [];
  private initialized = false;

  constructor(dataDir?: string) {
    super();
    const envDataDir = process.env.DARKCONVERTER_DATA_DIR?.trim();
    this.dataDir = dataDir ?? (envDataDir || path.join(process.cwd(), ".darkconverter-data"));
    this.binDir = path.join(this.dataDir, "bin");
    this.tempDir = path.join(this.dataDir, "temp");
    this.outputDir = dataDir ? path.join(this.dataDir, "outputs") : defaultOutputDir();
    this.settings = { ...DEFAULT_SETTINGS, outputDir: this.outputDir };
    this.settingsPath = path.join(this.dataDir, "settings.json");
    this.historyPath = path.join(this.dataDir, "history.json");
  }

  async init(): Promise<void> {
    if (this.initialized) return;
    await fs.mkdir(this.binDir, { recursive: true });
    await fs.mkdir(this.tempDir, { recursive: true });
    await fs.mkdir(this.outputDir, { recursive: true });

    try {
      const raw = await fs.readFile(this.settingsPath, "utf8");
      this.settings = { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<Settings>) };
    } catch {
      await this.persistSettings();
    }

    try {
      const raw = await fs.readFile(this.historyPath, "utf8");
      const parsed = JSON.parse(raw) as StoredHistoryEntry[];
      if (Array.isArray(parsed)) this.history = parsed;
    } catch {
      this.history = [];
    }

    this.initialized = true;
  }

  private async persistSettings(): Promise<void> {
    await fs.writeFile(this.settingsPath, JSON.stringify(this.settings, null, 2), "utf8");
  }

  private async persistHistory(): Promise<void> {
    await fs.writeFile(this.historyPath, JSON.stringify(this.history, null, 2), "utf8");
  }

  getInfo(): AppInfo {
    return {
      name: "DarkConverter",
      version: "1.0.0",
      tauriVersion: "2.13",
      repository: process.env.DARKCONVERTER_REPOSITORY ?? "ItsDark008/DarkConverter",
      runtime: "tauri",
      os: os.platform(),
      arch: os.arch(),
      nodeVersion: process.version,
      changelog: [
        "## 1.0.0",
        "### Added",
        "- Local image conversion for PNG, JPG, JPEG, WEBP, AVIF, GIF, SVG and ICO with quality, resize and metadata controls.",
        "- Local video and audio transcoding via FFmpeg and FFprobe with live progress and cancellation.",
        "- Local document conversion across PDF, DOCX, TXT, RTF and ODT (plus optional LibreOffice support for legacy DOC).",
        "- Local structured data conversion across JSON, XML, CSV, YAML and TOML.",
        "- Local archive repacking across ZIP, TAR, GZ and 7Z with compression levels and path-traversal protection.",
        "- Desktop output folder workflow with Open file and Show in folder actions, virtualized conversion history, and OLED/Dark themes.",
      ].join("\n"),
    };
  }

  async getCapabilities(forceRefresh = false): Promise<EngineCapabilities> {
    await this.init();
    return getCapabilities(this.binDir, this.tempDir, this.settings.outputDir, this.settings.allowSystemBinaries, forceRefresh);
  }

  getInstallStatus(): { installing: boolean; progress: Record<string, InstallProgress> } {
    return { installing: this.installingTools, progress: { ...this.installProgressMap } };
  }

  async installTools(requested?: string[]): Promise<EngineCapabilities> {
    await this.init();
    if (this.installingTools) {
      throw new Error("An engine installation is already in progress.");
    }
    this.installingTools = true;
    this.installProgressMap = {};
    try {
      const capsBefore = await this.getCapabilities(true);
      const targets =
        requested && requested.length > 0
          ? requested
          : capsBefore.tools.filter((t) => t.installable && !t.available).map((t) => t.id);

      const emit = (p: InstallProgress) => {
        this.installProgressMap[p.toolId] = p;
        this.emit("installProgress", p);
      };

      if (targets.includes("ffmpeg") || targets.includes("ffprobe")) {
        await installManagedFfmpeg(this.binDir, emit);
      }
      if (targets.includes("7z")) {
        await installManaged7z(this.binDir, emit);
      }
      if (targets.includes("tar")) {
        await installManagedTar(this.binDir, emit);
      }
      if (targets.includes("libreoffice")) {
        await installManagedLibreOffice(this.binDir, emit);
      }

      const caps = await this.getCapabilities(true);
      this.emit("capabilities", caps);
      return caps;
    } finally {
      this.installingTools = false;
    }
  }

  async getSettings(): Promise<Settings> {
    await this.init();
    return { ...this.settings };
  }

  async updateSettings(patch: Partial<Settings>): Promise<Settings> {
    await this.init();
    this.settings = { ...this.settings, ...patch };
    await this.persistSettings();
    this.emit("settings", this.settings);
    this.drainQueue();
    return { ...this.settings };
  }

  async resetSettings(): Promise<Settings> {
    await this.init();
    this.settings = { ...DEFAULT_SETTINGS };
    await this.persistSettings();
    this.emit("settings", this.settings);
    return { ...this.settings };
  }

  private toPublicJob(job: InternalJob): ConversionJob {
    return {
      id: job.id,
      category: job.category,
      sourceName: job.sourceName,
      sourceFormat: job.sourceFormat,
      sourceSize: job.sourceSize,
      sourceMime: job.sourceMime,
      targetFormat: job.targetFormat,
      outputName: job.outputName,
      outputPath: job.fileExists ? job.outputPath : null,
      outputSize: job.outputSize,
      state: job.state,
      progress: job.progress,
      stage: job.stage,
      error: job.error,
      options: job.options,
      createdAt: job.createdAt,
      completedAt: job.completedAt,
      durationMs: job.durationMs,
      downloadUrl: job.downloadUrl,
      fileExists: job.fileExists,
    };
  }

  async listJobs(): Promise<ConversionJob[]> {
    await this.init();
    return Array.from(this.jobs.values())
      .sort((a, b) => b.createdAt - a.createdAt)
      .map((j) => this.toPublicJob(j));
  }

  async enqueueConversion(params: {
    buffer: Buffer;
    originalName: string;
    mimeType: string | null;
    category: ConversionCategory;
    targetFormat: string;
    options: ConversionOptions;
  }): Promise<ConversionJob> {
    await this.init();
    const safeName = sanitizeFilename(params.originalName);
    const sourceFormat = normalizeFormat(safeName);
    const targetFormat = params.targetFormat.toLowerCase().trim();

    const caps = await this.getCapabilities();
    const pairError = validateConversionPair(params.category, sourceFormat, targetFormat, caps.formats);
    if (pairError) {
      throw new Error(pairError);
    }

    const id = crypto.randomUUID();
    const inputPath = path.join(this.tempDir, `${id}-${safeName}`);
    await fs.writeFile(inputPath, params.buffer);

    const magicError = await validateMagicBytes(inputPath, sourceFormat);
    if (magicError) {
      await fs.rm(inputPath, { force: true }).catch(() => undefined);
      throw new Error(magicError);
    }

    const baseName = stripExtension(safeName);
    const outExt = outputExtensionFor(targetFormat);
    const targetDir = this.settings.outputDir || this.outputDir;
    const { outputName, outputPath } = await resolveUniqueOutputPath(targetDir, baseName, outExt, this.settings.duplicatePolicy);

    const job: InternalJob = {
      id,
      category: params.category,
      sourceName: safeName,
      sourceFormat,
      sourceSize: params.buffer.length,
      sourceMime: params.mimeType,
      targetFormat,
      outputName,
      outputSize: null,
      state: "queued",
      progress: 0,
      stage: "Queued",
      error: null,
      options: params.options,
      createdAt: Date.now(),
      completedAt: null,
      durationMs: null,
      downloadUrl: null,
      fileExists: false,
      inputPath,
      outputPath,
    };

    this.jobs.set(id, job);
    this.queue.push(id);
    const snapshot = this.toPublicJob(job);
    this.emit("job", snapshot);
    setImmediate(() => this.drainQueue());

    return snapshot;
  }

  private drainQueue(): void {
    const limit = Math.max(1, this.settings.maxConcurrentConversions);
    while (this.activeCount < limit && this.queue.length > 0) {
      const nextId = this.queue.shift();
      if (!nextId) break;
      const job = this.jobs.get(nextId);
      if (!job || job.state !== "queued") continue;
      this.activeCount++;
      void this.runJob(job).finally(() => {
        this.activeCount--;
        this.drainQueue();
      });
    }
  }

  private async runJob(job: InternalJob): Promise<void> {
    const controller = new AbortController();
    job.controller = controller;
    job.state = "converting";
    job.progress = 0.05;
    job.stage = "Starting";
    this.emit("job", this.toPublicJob(job));

    const startedAt = Date.now();
    let lastEmit = 0;

    const onProgress = (progress: number | null, stage?: string) => {
      job.progress = progress;
      if (stage) job.stage = stage;
      const now = Date.now();
      if (now - lastEmit >= 120 || progress === 1) {
        lastEmit = now;
        this.emit("job", this.toPublicJob(job));
      }
    };

    try {
      const ffmpegResolved = await resolveBinary(this.binDir, "ffmpeg", this.settings.allowSystemBinaries);
      const ffprobeResolved = await resolveBinary(this.binDir, "ffprobe", this.settings.allowSystemBinaries);
      const sevenZipResolved = await resolveBinary(this.binDir, "7z", this.settings.allowSystemBinaries);
      const libreofficeResolved = await resolveBinary(this.binDir, "libreoffice", this.settings.allowSystemBinaries);
      const ctx = {
        inputPath: job.inputPath,
        outputPath: job.outputPath,
        sourceFormat: job.sourceFormat,
        targetFormat: job.targetFormat,
        category: job.category,
        options: job.options,
        signal: controller.signal,
        ffmpegBin: ffmpegResolved?.path,
        ffprobeBin: ffprobeResolved?.path,
        sevenZipBin: sevenZipResolved?.path,
        libreofficeBin: libreofficeResolved?.path,
        onProgress,
      };

      switch (job.category) {
        case "images":
          await convertImage(ctx);
          break;
        case "video":
        case "audio":
          await convertMedia(ctx);
          break;
        case "documents":
          await convertDocument(ctx);
          break;
        case "data":
          await convertData(ctx);
          break;
        case "archives":
          await convertArchive(ctx);
          break;
      }

      if (controller.signal.aborted) {
        throw new Error("Conversion cancelled");
      }

      const stat = await fs.stat(job.outputPath);
      job.state = "completed";
      job.progress = 1;
      job.stage = "Completed";
      job.outputSize = stat.size;
      job.completedAt = Date.now();
      job.durationMs = job.completedAt - startedAt;
      job.fileExists = true;
      job.downloadUrl = `/api/files/${encodeURIComponent(job.id)}/download`;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      await fs.rm(job.outputPath, { force: true }).catch(() => undefined);
      job.completedAt = Date.now();
      job.durationMs = job.completedAt - startedAt;
      job.fileExists = false;
      job.downloadUrl = null;
      if (controller.signal.aborted || msg === "Conversion cancelled") {
        job.state = "cancelled";
        job.stage = "Cancelled";
        job.error = null;
      } else {
        job.state = "failed";
        job.stage = "Failed";
        job.error = msg;
      }
    } finally {
      job.controller = undefined;
      if (this.settings.autoClearTempOnComplete) {
        await fs.rm(job.inputPath, { force: true }).catch(() => undefined);
      }
    }

    this.emit("job", this.toPublicJob(job));

    // Record in history
    const entry: StoredHistoryEntry = {
      id: job.id,
      category: job.category,
      sourceName: job.sourceName,
      sourceFormat: job.sourceFormat,
      sourceSize: job.sourceSize,
      targetFormat: job.targetFormat,
      outputName: job.outputName,
      outputPath: job.fileExists ? job.outputPath : null,
      outputSize: job.outputSize,
      status: job.state === "completed" ? "completed" : job.state === "cancelled" ? "cancelled" : "failed",
      error: job.error,
      createdAt: job.createdAt,
      durationMs: job.durationMs,
      downloadUrl: job.downloadUrl,
      fileExists: job.fileExists,
    };

    this.history.unshift(entry);
    if (this.history.length > 2000) this.history = this.history.slice(0, 2000);
    await this.persistHistory();
    this.emit("history");
  }

  async cancelJob(id: string): Promise<boolean> {
    await this.init();
    const job = this.jobs.get(id);
    if (!job) return false;
    if (job.state === "queued") {
      this.queue = this.queue.filter((q) => q !== id);
      job.state = "cancelled";
      job.stage = "Cancelled";
      job.completedAt = Date.now();
      await fs.rm(job.inputPath, { force: true }).catch(() => undefined);
      this.emit("job", this.toPublicJob(job));
      return true;
    }
    if (job.state === "converting" && job.controller) {
      job.controller.abort();
      return true;
    }
    return false;
  }

  async removeJob(id: string): Promise<boolean> {
    await this.init();
    const job = this.jobs.get(id);
    if (!job) return false;
    if (job.state === "queued" || job.state === "converting") {
      await this.cancelJob(id);
    }
    this.jobs.delete(id);
    this.emit("jobs", await this.listJobs());
    return true;
  }

  async clearFinishedJobs(): Promise<number> {
    await this.init();
    let removed = 0;
    for (const [id, job] of this.jobs.entries()) {
      if (job.state === "completed" || job.state === "failed" || job.state === "cancelled") {
        this.jobs.delete(id);
        removed++;
      }
    }
    if (removed > 0) this.emit("jobs", await this.listJobs());
    return removed;
  }

  async resolveDownload(id: string): Promise<{ filePath: string; fileName: string } | null> {
    await this.init();
    const job = this.jobs.get(id);
    if (job && job.outputName && (await fileExists(job.outputPath))) {
      return { filePath: job.outputPath, fileName: job.outputName };
    }
    const hist = this.history.find((h) => h.id === id);
    if (hist && hist.outputPath && hist.outputName && (await fileExists(hist.outputPath))) {
      return { filePath: hist.outputPath, fileName: hist.outputName };
    }
    return null;
  }

  async openFile(id: string): Promise<void> {
    const resolved = await this.resolveDownload(id);
    if (!resolved) throw new Error("Converted file is no longer available on disk.");
    openInOs(resolved.filePath);
  }

  async revealFile(id: string): Promise<void> {
    const resolved = await this.resolveDownload(id);
    if (!resolved) throw new Error("Converted file is no longer available on disk.");
    openInOs(path.dirname(resolved.filePath));
  }

  async openOutputFolder(): Promise<void> {
    await this.init();
    const targetDir = this.settings.outputDir || this.outputDir;
    await fs.mkdir(targetDir, { recursive: true });
    openInOs(targetDir);
  }

  async getHistoryStats(): Promise<HistoryStats> {
    await this.init();
    let completed = 0;
    let failed = 0;
    let cancelled = 0;
    let totalOutputBytes = 0;
    const catCounts = new Map<ConversionCategory, number>();

    for (const item of this.history) {
      if (item.status === "completed") {
        completed++;
        totalOutputBytes += item.outputSize ?? 0;
        catCounts.set(item.category, (catCounts.get(item.category) ?? 0) + 1);
      } else if (item.status === "failed") {
        failed++;
      } else {
        cancelled++;
      }
    }

    const recent: HistoryEntry[] = await Promise.all(
      this.history.slice(0, 6).map(async (item) => ({
        id: item.id,
        category: item.category,
        sourceName: item.sourceName,
        sourceFormat: item.sourceFormat,
        sourceSize: item.sourceSize,
        targetFormat: item.targetFormat,
        outputName: item.outputName,
        outputPath: item.outputPath,
        outputSize: item.outputSize,
        status: item.status,
        error: item.error,
        createdAt: item.createdAt,
        durationMs: item.durationMs,
        downloadUrl: item.downloadUrl,
        fileExists: await fileExists(item.outputPath),
      })),
    );

    return {
      completed,
      failed,
      cancelled,
      totalOutputBytes,
      byCategory: Array.from(catCounts.entries()).map(([category, count]) => ({ category, count })),
      recent,
    };
  }

  async queryHistory(params: {
    search?: string | null;
    category?: ConversionCategory | null;
    status?: string | null;
    sort?: HistorySort;
    limit?: number;
    offset?: number;
  }): Promise<HistoryPage> {
    await this.init();
    const q = params.search?.trim().toLowerCase() ?? "";
    let filtered = this.history.filter((item) => {
      if (params.category && item.category !== params.category) return false;
      if (params.status && item.status !== params.status) return false;
      if (q) {
        const hay = `${item.sourceName} ${item.outputName ?? ""} ${item.sourceFormat} ${item.targetFormat}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sort = params.sort ?? "newest";
    filtered = filtered.slice().sort((a, b) => {
      switch (sort) {
        case "oldest":
          return a.createdAt - b.createdAt;
        case "name":
          return (a.outputName ?? a.sourceName).localeCompare(b.outputName ?? b.sourceName);
        case "size":
          return (b.outputSize ?? b.sourceSize) - (a.outputSize ?? a.sourceSize);
        default:
          return b.createdAt - a.createdAt;
      }
    });

    const total = filtered.length;
    const offset = Math.max(0, params.offset ?? 0);
    const limit = Math.max(1, Math.min(200, params.limit ?? 100));
    const slice = filtered.slice(offset, offset + limit);

    const items: HistoryEntry[] = await Promise.all(
      slice.map(async (item) => ({
        id: item.id,
        category: item.category,
        sourceName: item.sourceName,
        sourceFormat: item.sourceFormat,
        sourceSize: item.sourceSize,
        targetFormat: item.targetFormat,
        outputName: item.outputName,
        outputPath: item.outputPath,
        outputSize: item.outputSize,
        status: item.status,
        error: item.error,
        createdAt: item.createdAt,
        durationMs: item.durationMs,
        downloadUrl: item.downloadUrl,
        fileExists: await fileExists(item.outputPath),
      })),
    );

    return { items, total };
  }

  async deleteHistory(ids: string[], deleteFiles: boolean): Promise<{ entries: number; files: number }> {
    await this.init();
    const idSet = new Set(ids);
    let entries = 0;
    let files = 0;
    const kept: StoredHistoryEntry[] = [];

    for (const item of this.history) {
      if (idSet.has(item.id)) {
        entries++;
        if (deleteFiles && item.outputPath) {
          try {
            await fs.rm(item.outputPath, { force: true });
            files++;
          } catch {
            // Ignore missing files
          }
        }
      } else {
        kept.push(item);
      }
    }

    this.history = kept;
    await this.persistHistory();
    this.emit("history");
    return { entries, files };
  }

  async clearHistory(): Promise<void> {
    await this.init();
    this.history = [];
    await this.persistHistory();
    this.emit("history");
  }

  async clearTempFiles(): Promise<number> {
    await this.init();
    const activeInputs = new Set(
      Array.from(this.jobs.values())
        .filter((j) => j.state === "queued" || j.state === "converting")
        .map((j) => path.resolve(j.inputPath)),
    );
    const before = await dirSizeBytes(this.tempDir);
    const entries = await fs.readdir(this.tempDir).catch(() => [] as string[]);
    for (const name of entries) {
      const full = path.resolve(this.tempDir, name);
      if (!activeInputs.has(full)) {
        await fs.rm(full, { recursive: true, force: true }).catch(() => undefined);
      }
    }
    const after = await dirSizeBytes(this.tempDir);
    return Math.max(0, before - after);
  }
}
