# Developing DarkConverter

## Prerequisites

- **Node.js** `>= 20` and **pnpm**
- **Rust** `>= 1.85` (via `rustup`)
- **Linux system libraries** (for Tauri / WebKitGTK):
  - Debian/Ubuntu: `libwebkit2gtk-4.1-dev libayatana-appindicator3-dev librsvg2-dev libxdo-dev libssl-dev patchelf`
  - Arch: `webkit2gtk-4.1 libayatana-appindicator librsvg xdotool openssl patchelf`
- **Conversion binaries for tests**: `ffmpeg`, `ffprobe`, `7z` (`p7zip`), `tar`, `gzip` (or install managed copies from **Settings → Engine**).

## Commands

```bash
pnpm install        # Install frontend & engine dependencies
pnpm tauri dev      # Launch native desktop app with Vite HMR
pnpm dev            # Run frontend + local conversion engine at http://localhost:1422
pnpm build          # Typecheck and build production frontend bundle
pnpm typecheck      # Run TypeScript strict checks (app + server)
pnpm lint           # Run ESLint (--max-warnings 0)
pnpm test           # Run Vitest unit + real end-to-end conversion engine tests
```

## Rust checks

```bash
cd src-tauri
cargo fmt --all -- --check
cargo clippy --all-targets -- -D warnings
cargo test
```
