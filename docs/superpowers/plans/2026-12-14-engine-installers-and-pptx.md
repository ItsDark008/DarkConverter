# Engine Auto-Installers, Windows LibreOffice Fix & PPTX Converter Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make every external engine in Settings -> Engine auto-installable (including `tar`), fix LibreOffice automatic download/install on Windows, and add `.pptx` input conversion to all supported document formats (`pdf`, `docx`, `md`, `html`, `txt`, `rtf`, `odt`).

**Architecture:**
1. Extend `server/engine/installer.ts` and `server/engine/capabilities.ts` so `libreoffice` supports Windows (`win32/x64`) via official MSI administrative extraction (`msiexec /a`) and `tar` becomes a managed `installable: true` tool.
2. Wire `tar` installation into `server/engine/manager.ts` (`installTools`).
3. Add `.pptx` parsing (slide text/structure extraction from OOXML `ppt/slides/slide*.xml` with optional LibreOffice high-fidelity `pdf` rendering) in `server/engine/documents.ts`, and expose `pptx` in `capabilities.ts`, `validation.ts`, `src/lib/formats.ts`, and `src/i18n/it.ts`.

**Tech Stack:** TypeScript, Node.js, React, `pdf-lib`, `docx`, LibreOffice (`soffice`), Windows `msiexec`, Vitest.

---

### Task 1: Fix LibreOffice Automatic Download & Install on Windows

**Files:**
- Modify: `server/engine/installer.ts:233-297`
- Modify: `server/engine/capabilities.ts:201-214`

- [ ] **Step 1: Update `installManagedLibreOffice` in `server/engine/installer.ts` to support `win32` (`x64`)**
  - Keep the existing Linux `x64` AppImage flow.
  - On `win32` (`x64`):
    - Resolve the latest Windows x64 LibreOffice `.msi` URL (from `https://download.documentfoundation.org/libreoffice/stable/` or a known stable mirror/version).
    - Stream-download the `.msi` to `workDir` while reporting `onProgress({ toolId: "libreoffice", stage: "downloading", downloaded, total })`.
    - Extract the `.msi` into `path.join(binDir, "libreoffice")` using `msiexec /a <msiPath> /qn TARGETDIR=<targetDir>` (no admin rights or GUI required).
    - Validate `managedBinPath(binDir, "libreoffice")` (`binDir/libreoffice/program/soffice.exe`) with `--version`.
- [ ] **Step 2: Update `capabilities.ts` metadata**
  - Set `downloadUrl: "https://www.libreoffice.org/download/download-libreoffice/"` on the `libreoffice` tool entry.
- [ ] **Step 3: Run typecheck / unit tests**
  - Run `pnpm test` or `npx tsc --noEmit` to verify no TypeScript errors.

---

### Task 2: Make `tar` (GNU tar & gzip) Auto-Installable in Settings -> Engine

**Files:**
- Modify: `server/engine/installer.ts`
- Modify: `server/engine/capabilities.ts:58-87,187-199`
- Modify: `server/engine/manager.ts:224-233`

- [ ] **Step 1: Add `tar` to `managedBinPath` and `findManagedBinary` in `server/engine/installer.ts`**
  - Support `"tar"` alongside `"ffmpeg" | "ffprobe" | "7z" | "libreoffice"`.
- [ ] **Step 2: Implement `installManagedTar(binDir, onProgress)` in `server/engine/installer.ts`**
  - Download a standalone portable `tar` (e.g. `bsdtar` / `libarchive` release for Windows, or static `tar` for Linux) into `binDir` with progress events (`resolving`, `downloading`, `validating`, `done`, `failed`).
  - Validate with `--version`.
- [ ] **Step 3: Update `server/engine/capabilities.ts` and `server/engine/manager.ts`**
  - In `capabilities.ts`, resolve `tar` via `resolveBinary(binDir, "tar", allowSystem)` and set `installable: true` with a helpful `note` when missing.
  - In `manager.ts` (`installTools`), add `if (targets.includes("tar")) { await installManagedTar(this.binDir, emit); }`.
- [ ] **Step 4: Verify all non-bundled tools in `capabilities.ts` have `installable: true`**
  - Confirm `ffmpeg`, `ffprobe`, `7z`, `tar`, `libreoffice` all have `installable: true`.

---

### Task 3: Add `.pptx` Converter (PPTX to PDF, DOCX, MD, HTML, TXT, RTF, ODT)

**Files:**
- Modify: `server/engine/documents.ts`
- Modify: `server/engine/capabilities.ts`
- Modify: `server/engine/validation.ts` (if format allowlist exists)
- Modify: `src/lib/formats.ts`
- Modify: `src/i18n/it.ts` (if needed)
- Test: `server/engine/engine.test.ts`

- [ ] **Step 1: Add `.pptx` extraction in `server/engine/documents.ts`**
  - Add a helper `extractPptxText(inputPath: string)` that opens the `.pptx` ZIP archive, reads `ppt/slides/slide*.xml` in numeric slide order, extracts text runs (`<a:t>`), and formats them per slide (`Slide 1`, `Slide 2`, ...).
  - Integrate `.pptx` into the document input switch in `documents.ts` so it can convert to `txt`, `md`, `html`, `pdf`, `docx`, `rtf`, `odt`.
  - When `ctx.libreofficeBin` is available and target is `pdf`, use LibreOffice headless (`--convert-to pdf`) for full visual slide fidelity, falling back to built-in `pdf-lib` rendering if LibreOffice is not installed.
- [ ] **Step 2: Expose `pptx` in `capabilities.ts`, `validation.ts`, and `src/lib/formats.ts`**
  - Add `pptx` (`canRead: true`, `canWrite: false`, `requiresDependency: null`) to `buildFormatSupport` in `server/engine/capabilities.ts`.
  - Add `"pptx"` to `documents.formats` and `.pptx` to `documents.accept` in `src/lib/formats.ts`, plus EN/IT format descriptions.
- [ ] **Step 3: Add unit test in `server/engine/engine.test.ts`**
  - Create a minimal `.pptx` buffer (ZIP with `ppt/slides/slide1.xml`) and test converting `.pptx` -> `.txt` and `.pptx` -> `.md` (and `.pdf`).
  - Run `pnpm test` to verify all tests pass.
