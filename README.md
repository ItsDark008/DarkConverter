<p align="center">
  <img src="public/darkconverter.svg" alt="DarkConverter — Any file. Local speed." width="120">
</p>

<h1 align="center">DarkConverter</h1>

<p align="center">
  <strong>Any file. Local speed.</strong><br>
  A fast, privacy-focused desktop file converter for images, video, audio, documents, structured data and archives — running 100% locally on your computer.
</p>

<p align="center">
  <a href="../../releases/latest"><strong>Download</strong></a> ·
  <a href="#features">Features</a> ·
  <a href="#supported-formats">Formats</a> ·
  <a href="docs/DEVELOPMENT.md">Development</a> ·
  <a href="CHANGELOG.md">Changelog</a>
</p>

---

## Why DarkConverter

Online converters force you to upload private files, wait in queues, and hit arbitrary size limits. **DarkConverter** runs every conversion directly on your machine using native libraries and local tools, saving results straight to your chosen output folder with zero telemetry, no accounts, and no cloud servers.

Built with **Tauri**, **Rust**, **React**, and **TypeScript**, DarkConverter features a pure-black OLED desktop interface with clear explanations and practical comparisons on every setting.

## Features

**Images**
- Convert between `PNG`, `JPG`, `JPEG`, `WEBP`, `AVIF`, `GIF`, `SVG`, `ICO` and export to `PDF`.
- Quality slider, width/height resizing, aspect-ratio lock, rotation (`90° / 180° / 270°`), horizontal/vertical flip, lossless encoding and EXIF metadata stripping.
- Quick presets (*Balanced*, *Web light*, *Max quality*) and instant space-savings percentage badges.

**Video**
- Convert between `MP4`, `MKV`, `MOV`, `WEBM` and `AVI`, export animated `GIF`, or extract audio directly to `MP3`, `WAV`, `FLAC` and `M4A`.
- Selectable video encoders: **Auto**, **H.264**, **H.265/HEVC**, **VP9**, **AV1**, and **Copy (Instant Remux)** without re-encoding.
- Encoding speed presets (`Fast`, `Balanced`, `Slow`), CRF quality, resolution scaling (`4K` down to `480p`), frame rate (`60/30/24 fps`), audio codec selection, and start/end clip trimming.

**Audio**
- Convert between `MP3`, `WAV`, `FLAC`, `AAC`, `OGG` and `M4A`.
- Bitrate (`64–320 kbps`), sample rate (`48 / 44.1 / 22.05 kHz`), Stereo/Mono channels, loudness normalization (`-14 LUFS`), and start/end trimming.

**Documents, Data & Archives**
- **Documents**: `PDF`, `DOCX`, `PPTX` (input), `Markdown (.md)`, `HTML`, `TXT`, `RTF`, `ODT` (plus optional LibreOffice support for legacy `.doc` and high-fidelity `PPTX → PDF`).
- **Data**: `JSON`, `XML`, `CSV`, `YAML`, `TOML` with pretty-print, indentation and CSV delimiter controls (`,`, `;`, `Tab`).
- **Archives**: `ZIP`, `TAR`, `GZ` (`.tar.gz`), `7Z` with compression levels (`Store`, `Fast`, `Normal`, `Maximum`) and zip-slip path-traversal protection.

**Desktop Experience**
- Direct output folder workflow (`Open`, `Show in folder`, configurable default folder, safe rename or overwrite).
- One-click in-app engine downloads (FFmpeg, FFprobe, 7-Zip, tar and LibreOffice for Linux/Windows) with live progress bars.
- Signed automatic application updates (`Download and install`, `Only notify me`, or `Off`).
- Pure-black OLED theme (with customizable base tint) and Dark theme, custom accent colors, comfortable/compact density, collapsible sidebar, and full **English & Italian** localization.

## Supported formats

| Category | Input formats | Output formats |
| --- | --- | --- |
| **Images** | `PNG`, `JPG`, `JPEG`, `WEBP`, `AVIF`, `GIF`, `SVG`, `ICO` | `PNG`, `JPG`, `JPEG`, `WEBP`, `AVIF`, `GIF`, `SVG`, `ICO`, `PDF` |
| **Video** | `MP4`, `MKV`, `MOV`, `WEBM`, `AVI` | `MP4`, `MKV`, `MOV`, `WEBM`, `AVI`, `GIF`, `MP3`, `WAV`, `FLAC`, `M4A` |
| **Audio** | `MP3`, `WAV`, `FLAC`, `AAC`, `OGG`, `M4A` | `MP3`, `WAV`, `FLAC`, `AAC`, `OGG`, `M4A` |
| **Documents** | `PDF`, `DOCX`, `PPTX`, `MD`, `HTML`, `TXT`, `RTF`, `ODT`, `DOC`* | `PDF`, `DOCX`, `MD`, `HTML`, `TXT`, `RTF`, `ODT`, `DOC`* |
| **Data** | `JSON`, `XML`, `CSV`, `YAML`, `TOML` | `JSON`, `XML`, `CSV`, `YAML`, `TOML` |
| **Archives** | `ZIP`, `TAR`, `GZ`, `7Z` | `ZIP`, `TAR`, `GZ`, `7Z` |

*\*Legacy `.doc` requires LibreOffice, installable directly from **Settings → Engine**.*

## Development

```bash
pnpm install
pnpm tauri dev
```

See [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) for prerequisites, testing and build instructions, and [docs/RELEASING.md](docs/RELEASING.md) for the signed release process.

## Privacy

DarkConverter has no telemetry, analytics, tracking, advertisements or cloud synchronization. All files are processed locally on your device. Network requests are only made when you explicitly install an engine component or check for signed application updates from GitHub Releases.

## License

DarkConverter is released under the [MIT License](LICENSE). Created by **ItsDark008**.
