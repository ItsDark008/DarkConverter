export type ConversionCategory = "images" | "video" | "audio" | "documents" | "data" | "archives";

export type JobState = "queued" | "converting" | "completed" | "failed" | "cancelled";

export type ThemeMode = "oled" | "dark";
export type DensityMode = "comfortable" | "compact";
export type SidebarBehavior = "remember" | "auto";
export type DuplicatePolicy = "rename" | "overwrite";
export type LanguagePreference = "system" | "en" | "it";
export type UpdateMode = "auto" | "notify" | "off";

export interface UpdateInfo {
  available: boolean;
  currentVersion: string;
  version: string | null;
  notes: string | null;
  date: string | null;
  checked: boolean;
  ready: boolean;
  installable: boolean;
  configured: boolean;
}

export interface InstallProgress {
  toolId: string;
  stage: "resolving" | "downloading" | "extracting" | "validating" | "done" | "failed";
  downloaded: number;
  total: number | null;
  error?: string;
}

export interface ImageOptions {
  quality?: number; // 1-100
  width?: number | null;
  height?: number | null;
  maintainAspect?: boolean;
  lossless?: boolean;
  stripMetadata?: boolean;
  rotate?: 0 | 90 | 180 | 270;
  flipH?: boolean;
  flipV?: boolean;
}

export interface VideoOptions {
  videoCodec?: "auto" | "h264" | "h265" | "vp9" | "av1" | "copy";
  speedPreset?: "fast" | "medium" | "slow";
  crf?: number; // 14-35 (lower is better)
  resolution?: "original" | "2160p" | "1440p" | "1080p" | "720p" | "480p";
  fps?: "original" | "60" | "30" | "24";
  audioCodec?: "aac" | "opus" | "copy" | "none";
  trimStart?: string;
  trimEnd?: string;
}

export interface AudioOptions {
  bitrateKbps?: number; // 64..320
  sampleRate?: "original" | "48000" | "44100" | "22050";
  channels?: "original" | "2" | "1";
  normalize?: boolean;
  trimStart?: string;
  trimEnd?: string;
}

export interface DocumentOptions {
  pageSize?: "A4" | "Letter";
  fontSize?: number;
}

export interface DataOptions {
  pretty?: boolean;
  indent?: number;
  csvDelimiter?: "," | ";" | "\t";
}

export interface ArchiveOptions {
  compressionLevel?: "store" | "fast" | "normal" | "maximum";
}

export type ConversionOptions = ImageOptions &
  VideoOptions &
  AudioOptions &
  DocumentOptions &
  DataOptions &
  ArchiveOptions;

export interface ConversionJob {
  id: string;
  category: ConversionCategory;
  sourceName: string;
  sourceFormat: string;
  sourceSize: number;
  sourceMime: string | null;
  targetFormat: string;
  outputName: string | null;
  outputPath: string | null;
  outputSize: number | null;
  state: JobState;
  progress: number | null; // 0..1, null when indeterminate
  stage: string | null;
  error: string | null;
  options: ConversionOptions;
  createdAt: number;
  completedAt: number | null;
  durationMs: number | null;
  downloadUrl: string | null;
  fileExists: boolean;
}

export interface HistoryEntry {
  id: string;
  category: ConversionCategory;
  sourceName: string;
  sourceFormat: string;
  sourceSize: number;
  targetFormat: string;
  outputName: string | null;
  outputPath: string | null;
  outputSize: number | null;
  status: "completed" | "failed" | "cancelled";
  error: string | null;
  createdAt: number;
  durationMs: number | null;
  downloadUrl: string | null;
  fileExists: boolean;
}

export interface HistoryStats {
  completed: number;
  failed: number;
  cancelled: number;
  totalOutputBytes: number;
  byCategory: { category: ConversionCategory; count: number }[];
  recent: HistoryEntry[];
}

export interface HistoryPage {
  items: HistoryEntry[];
  total: number;
}

export type HistorySort = "newest" | "oldest" | "name" | "size";

export interface EngineToolStatus {
  id: string;
  name: string;
  description: string;
  category: string;
  available: boolean;
  required: boolean;
  installable: boolean;
  downloadUrl: string | null;
  source: "bundled" | "managed" | "system" | "missing";
  version: string | null;
  path: string | null;
  note: string | null;
}

export interface FormatSupport {
  format: string;
  category: ConversionCategory;
  canRead: boolean;
  canWrite: boolean;
  requiresDependency: string | null;
}

export interface EngineCapabilities {
  tools: EngineToolStatus[];
  formats: FormatSupport[];
  tempBytes: number;
  outputBytes: number;
}

export interface Settings {
  outputDir: string;
  language: LanguagePreference;
  updateMode: UpdateMode;
  allowSystemBinaries: boolean;
  theme: ThemeMode;
  oledBackground: string;
  accentColor: string;
  density: DensityMode;
  animations: boolean;
  sidebarBehavior: SidebarBehavior;
  sidebarCollapsed: boolean;
  nativeWindowFrame: boolean;
  maxConcurrentConversions: number;
  defaultImageQuality: number;
  defaultVideoCrf: number;
  defaultAudioBitrate: number;
  defaultArchiveLevel: "store" | "fast" | "normal" | "maximum";
  duplicatePolicy: DuplicatePolicy;
  autoClearTempOnComplete: boolean;
  confirmExitWithActiveJobs: boolean;
}

export interface AppInfo {
  name: string;
  version: string;
  tauriVersion: string;
  repository: string;
  runtime: "tauri" | "web";
  os: string;
  arch: string;
  nodeVersion: string;
  changelog: string;
}

export interface AppError {
  message: string;
  code?: string;
}
