# Changelog

All notable changes to DarkConverter are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.0.0] - 2026-12-13

### Added
- **Image Converter**: Local conversion across PNG, JPG, JPEG, WEBP, AVIF, GIF, SVG, ICO and PDF export, with quality, resize, aspect ratio, rotation/flip, lossless and EXIF stripping controls.
- **Video Converter**: Local FFmpeg transcoding across MP4, MKV, MOV, WEBM and AVI with selectable video encoders (H.264, H.265/HEVC, VP9, AV1, instant Remux copy), speed presets, CRF quality, resolution, FPS, trim, animated GIF export and direct audio extraction (MP3, WAV, FLAC, M4A).
- **Audio Converter**: Local conversion across MP3, WAV, FLAC, AAC, OGG and M4A with bitrate, sample rate, channels, loudness normalization (`loudnorm`) and trim controls.
- **Document Converter**: Local conversion across PDF, DOCX, Markdown, HTML, TXT, RTF, ODT and optional LibreOffice support for legacy DOC.
- **Data Converter**: Local structured data conversion across JSON, XML, CSV, YAML and TOML with pretty-print, indentation and CSV delimiter controls.
- **Archive Converter**: Local archive repacking across ZIP, TAR, GZ (`.tar.gz`) and 7Z with compression levels and path-traversal protection.
- **Managed Engine Installer**: One-click in-app downloads with live progress for FFmpeg, FFprobe, 7-Zip and LibreOffice (AppImage).
- **Signed Application Updates**: Background update checks, verification against the signing key, and automatic or on-demand installation through the Tauri updater.
- **Desktop Workflow**: Configurable output folder, Open file & Show in folder actions, virtualized conversion history, quick presets, space-savings badges, OLED/Dark themes, and full English & Italian localization.
