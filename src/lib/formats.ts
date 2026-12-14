import type { ConversionCategory, JobState } from "@/types/api";

export interface CategoryMeta {
  id: ConversionCategory;
  label: string;
  shortLabel: string;
  description: string;
  formats: string[];
  targetFormats?: string[];
  accept: string;
}

export const CATEGORIES: CategoryMeta[] = [
  {
    id: "images",
    label: "Image Converter",
    shortLabel: "Images",
    description: "Convert raster and vector images with quality, resize, rotation and PDF export.",
    formats: ["png", "jpg", "jpeg", "webp", "avif", "gif", "svg", "ico"],
    targetFormats: ["png", "jpg", "jpeg", "webp", "avif", "gif", "svg", "ico", "pdf"],
    accept: ".png,.jpg,.jpeg,.webp,.avif,.gif,.svg,.ico,image/*",
  },
  {
    id: "video",
    label: "Video Converter",
    shortLabel: "Video",
    description: "Transcode video locally with codec selection, trim, GIF export and audio extraction.",
    formats: ["mp4", "mkv", "mov", "webm", "avi"],
    targetFormats: ["mp4", "mkv", "mov", "webm", "avi", "gif", "mp3", "wav", "flac", "m4a"],
    accept: ".mp4,.mkv,.mov,.webm,.avi,video/*",
  },
  {
    id: "audio",
    label: "Audio Converter",
    shortLabel: "Audio",
    description: "Convert audio tracks with bitrate, loudness normalization and trim controls.",
    formats: ["mp3", "wav", "flac", "aac", "ogg", "m4a"],
    accept: ".mp3,.wav,.flac,.aac,.ogg,.m4a,audio/*",
  },
  {
    id: "documents",
    label: "Document Converter",
    shortLabel: "Documents",
    description: "Convert documents between PDF, DOCX, PPTX, Markdown, HTML, TXT, RTF, ODT and DOC.",
    formats: ["pdf", "docx", "pptx", "md", "html", "txt", "rtf", "odt", "doc"],
    accept: ".pdf,.docx,.doc,.pptx,.md,.markdown,.html,.htm,.txt,.rtf,.odt",
  },
  {
    id: "data",
    label: "Data Converter",
    shortLabel: "Data",
    description: "Transform structured data cleanly between JSON, XML, CSV, YAML and TOML.",
    formats: ["json", "xml", "csv", "yaml", "toml"],
    accept: ".json,.xml,.csv,.yaml,.yml,.toml",
  },
  {
    id: "archives",
    label: "Archive Converter",
    shortLabel: "Archives",
    description: "Repack archives between ZIP, TAR, GZ and 7Z with configurable compression.",
    formats: ["zip", "tar", "gz", "7z"],
    accept: ".zip,.tar,.gz,.tgz,.7z",
  },
];

export const CATEGORY_MAP: Record<ConversionCategory, CategoryMeta> = Object.fromEntries(
  CATEGORIES.map((c) => [c.id, c]),
) as Record<ConversionCategory, CategoryMeta>;

export function normalizeExtension(filename: string): string {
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

export function detectCategoryFromFilename(filename: string): ConversionCategory | null {
  const ext = normalizeExtension(filename);
  if (!ext) return null;
  for (const cat of CATEGORIES) {
    if (cat.formats.includes(ext)) return cat.id;
  }
  return null;
}

export function defaultTargetFor(category: ConversionCategory, sourceExt: string): string {
  const preferred: Record<ConversionCategory, string[]> = {
    images: ["webp", "png", "jpg"],
    video: ["mp4", "mkv", "webm"],
    audio: ["mp3", "flac", "wav"],
    documents: ["pdf", "docx", "txt"],
    data: ["json", "yaml", "csv"],
    archives: ["zip", "7z", "tar"],
  };
  const norm = sourceExt.toLowerCase();
  for (const candidate of preferred[category]) {
    if (candidate !== norm && !(candidate === "jpg" && norm === "jpeg") && !(candidate === "jpeg" && norm === "jpg")) {
      return candidate;
    }
  }
  return CATEGORY_MAP[category].formats.find((f) => f !== norm) ?? CATEGORY_MAP[category].formats[0] ?? "png";
}

export function stateLabel(state: JobState): string {
  switch (state) {
    case "queued":
      return "Queued";
    case "converting":
      return "Converting";
    case "completed":
      return "Completed";
    case "failed":
      return "Failed";
    case "cancelled":
      return "Cancelled";
  }
}

export function isRunning(state: JobState): boolean {
  return state === "queued" || state === "converting";
}

export const AUDIO_BITRATES = [64, 96, 128, 192, 256, 320] as const;

const FORMAT_HINTS_EN: Record<string, string> = {
  // Images
  png: "Lossless + transparency · sharpest graphics, larger file than JPG/WEBP",
  jpg: "Universal photos · small file, no transparency",
  jpeg: "Same as JPG · universal photos, small file, no transparency",
  webp: "Modern web · 25–35% smaller than JPG/PNG, supports transparency",
  avif: "Smallest size (~50% smaller than JPG) · slower to encode",
  gif: "Simple 256-color graphics & loops · larger than WEBP",
  svg: "Scalable XML container · clean web embedding",
  ico: "Windows & browser favicon bundle (16–256 px)",
  // Video
  mp4: "Best compatibility everywhere (phones, TV, web) · H.264 + AAC",
  mkv: "Flexible container for archiving · H.264, widely supported on PC",
  mov: "Apple QuickTime standard · ideal for macOS & video editors",
  webm: "Web-optimized (VP9 + Opus) · smaller than MP4, slower encode",
  avi: "Legacy Windows container · larger files, older device support",
  // Audio
  mp3: "Universal music format · ~1.4 MB/min at 192 kbps",
  wav: "Uncompressed studio audio · 100% lossless, ~10 MB/min (5–7× MP3)",
  flac: "Compressed lossless · identical to WAV at ~50% of WAV size",
  aac: "More efficient than MP3 at the same bitrate · great for mobile",
  ogg: "Open-source Vorbis · smaller than MP3 at equal quality",
  m4a: "AAC audio in MP4 container · native on Apple & modern players",
  // Documents
  pdf: "Fixed-layout document · looks identical on every device",
  docx: "Editable Microsoft Word / LibreOffice document",
  pptx: "PowerPoint presentation (extracts slides to PDF, DOCX, MD, HTML, TXT, RTF, ODT)",
  md: "Markdown plain text · clean headings & lists for docs and GitHub",
  html: "Web page document · opens in any browser with clean typography",
  doc: "Legacy Word 97–2003 binary format · requires LibreOffice",
  txt: "Pure plain text · tiniest file, opens anywhere, no styling",
  rtf: "Rich Text · lightweight formatted text compatible with Word/WordPad",
  odt: "OpenDocument text · native open standard for LibreOffice",
  // Data
  json: "Standard web & API format · strict syntax, fast to parse",
  xml: "Tag-based hierarchical format · common in enterprise & config",
  csv: "Flat table for Excel & spreadsheets · one row per record",
  yaml: "Human-friendly config syntax · cleaner than JSON, no braces",
  toml: "Minimal config format · popular in Rust, Python and DevOps",
  // Archives
  zip: "Universal archive · opens natively on Windows, macOS and Linux",
  tar: "Uncompressed tape archive · instant bundling, no size reduction",
  gz: "Compressed .tar.gz · standard on Linux/servers, smaller than TAR",
  "7z": "Highest compression ratio · often 20–40% smaller than ZIP",
};

const FORMAT_HINTS_IT: Record<string, string> = {
  // Images
  png: "Senza perdita + trasparenza · grafica nitida, più pesante di JPG/WEBP",
  jpg: "Universale per foto · file leggero, senza trasparenza",
  jpeg: "Uguale a JPG · universale per foto, leggero, senza trasparenza",
  webp: "Moderno per il web · 25–35% più leggero di JPG/PNG, con trasparenza",
  avif: "Peso minimo (~50% meno di JPG) · codifica un po' più lenta",
  gif: "Grafica semplice a 256 colori · più pesante di WEBP",
  svg: "Contenitore XML scalabile · comodo per pagine web",
  ico: "Icona Windows e favicon (16–256 px)",
  // Video
  mp4: "Massima compatibilità ovunque (smartphone, TV, web) · H.264 + AAC",
  mkv: "Contenitore flessibile per archivio · ottimo su PC e player moderni",
  mov: "Standard Apple QuickTime · ideale per macOS ed editor video",
  webm: "Ottimizzato per il web (VP9 + Opus) · più leggero di MP4, più lento",
  avi: "Vecchio formato Windows · file più grandi, dispositivi datati",
  // Audio
  mp3: "Formato musicale universale · ~1,4 MB/min a 192 kbps",
  wav: "Audio studio non compresso · 100% lossless, ~10 MB/min (5–7× MP3)",
  flac: "Lossless compresso · identico al WAV ma occupa circa la metà",
  aac: "Più efficiente dell'MP3 a parità di bitrate · ottimo su smartphone",
  ogg: "Open-source Vorbis · più leggero dell'MP3 a pari qualità",
  m4a: "Audio AAC in contenitore MP4 · nativo su Apple e player moderni",
  // Documents
  pdf: "Impaginazione fissa · identico su qualsiasi dispositivo",
  docx: "Documento modificabile per Word e LibreOffice",
  pptx: "Presentazione PowerPoint (converte le slide in PDF, DOCX, MD, HTML, TXT, RTF, ODT)",
  md: "Testo Markdown · pulito per documentazione, appunti e GitHub",
  html: "Pagina web HTML · si apre in qualsiasi browser con stile pulito",
  doc: "Vecchio formato Word 97–2003 · richiede LibreOffice",
  txt: "Testo semplice · leggerissimo, si apre ovunque, senza stile",
  rtf: "Testo formattato leggero · compatibile con Word e WordPad",
  odt: "Standard aperto OpenDocument · formato nativo di LibreOffice",
  // Data
  json: "Standard web e API · sintassi rigorosa, velocissimo",
  xml: "Formato gerarchico a tag · usato in sistemi aziendali e config",
  csv: "Tabella per Excel e fogli di calcolo · una riga per record",
  yaml: "Configurazione leggibile · più pulito del JSON, senza parentesi",
  toml: "Configurazione essenziale · usato in Rust, Python e DevOps",
  // Archives
  zip: "Archivio universale · si apre nativamente su Windows, macOS e Linux",
  tar: "Raggruppamento non compresso · istantaneo, non riduce il peso",
  gz: "Archivio .tar.gz compresso · standard Linux/server, più leggero di TAR",
  "7z": "Compressione massima · spesso 20–40% più piccolo dello ZIP",
};

export function formatDescription(format: string, lang: "en" | "it"): string {
  const key = format.toLowerCase();
  return (lang === "it" ? FORMAT_HINTS_IT[key] : FORMAT_HINTS_EN[key]) ?? "";
}
