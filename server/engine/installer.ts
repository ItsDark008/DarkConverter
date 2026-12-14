import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import type { InstallProgress } from "../../src/types/api.ts";

const execFileAsync = promisify(execFile);

export function managedBinPath(binDir: string, name: "ffmpeg" | "ffprobe" | "7z" | "tar" | "libreoffice"): string {
  if (name === "libreoffice") {
    return os.platform() === "win32"
      ? path.join(binDir, "libreoffice", "program", "soffice.com")
      : path.join(binDir, "libreoffice.AppImage");
  }
  const ext = os.platform() === "win32" ? ".exe" : "";
  return path.join(binDir, `${name}${ext}`);
}

export async function findManagedBinary(binDir: string, name: "ffmpeg" | "ffprobe" | "7z" | "tar" | "libreoffice"): Promise<string | null> {
  const candidates =
    name === "libreoffice" && os.platform() === "win32"
      ? [
          path.join(binDir, "libreoffice", "program", "soffice.com"),
          path.join(binDir, "libreoffice", "program", "soffice.exe"),
        ]
      : [managedBinPath(binDir, name)];

  for (const p of candidates) {
    try {
      await fs.access(p);
      return p;
    } catch {
      // try next candidate
    }
  }
  return null;
}

function ffmpegDownloadUrl(): { url: string; archiveType: "tar.xz" | "zip" } {
  const platform = os.platform();
  const arch = os.arch();
  if (platform === "linux" && arch === "x64") {
    return {
      url: "https://github.com/yt-dlp/FFmpeg-Builds/releases/download/latest/ffmpeg-master-latest-linux64-gpl.tar.xz",
      archiveType: "tar.xz",
    };
  }
  if (platform === "linux" && arch === "arm64") {
    return {
      url: "https://github.com/yt-dlp/FFmpeg-Builds/releases/download/latest/ffmpeg-master-latest-linuxarm64-gpl.tar.xz",
      archiveType: "tar.xz",
    };
  }
  if (platform === "win32" && arch === "x64") {
    return {
      url: "https://github.com/yt-dlp/FFmpeg-Builds/releases/download/latest/ffmpeg-master-latest-win64-gpl.zip",
      archiveType: "zip",
    };
  }
  throw new Error(`Automatic FFmpeg download is not available for ${platform}/${arch}. Install FFmpeg via your system package manager.`);
}

async function findFileRecursive(dir: string, targetName: string): Promise<string | null> {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isFile() && entry.name === targetName) return full;
    if (entry.isDirectory()) {
      const found = await findFileRecursive(full, targetName);
      if (found) return found;
    }
  }
  return null;
}

/**
 * Downloads and installs official FFmpeg & FFprobe builds into DarkConverter's managed bin folder.
 */
export async function installManagedFfmpeg(
  binDir: string,
  onProgress: (p: InstallProgress) => void,
): Promise<void> {
  const toolId = "ffmpeg";
  const workDir = await fs.mkdtemp(path.join(os.tmpdir(), "darkconverter-ffmpeg-"));

  try {
    onProgress({ toolId, stage: "resolving", downloaded: 0, total: null });
    const { url, archiveType } = ffmpegDownloadUrl();

    const response = await fetch(url, { redirect: "follow" });
    if (!response.ok || !response.body) {
      throw new Error(`Download failed (HTTP ${response.status}).`);
    }

    const totalHeader = response.headers.get("content-length");
    const total = totalHeader ? Number(totalHeader) : null;
    const archivePath = path.join(workDir, `ffmpeg.${archiveType}`);
    const fileHandle = await fs.open(archivePath, "w");

    let downloaded = 0;
    let lastEmit = 0;
    try {
      const reader = response.body.getReader();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          await fileHandle.write(value);
          downloaded += value.byteLength;
          const now = Date.now();
          if (now - lastEmit >= 120) {
            lastEmit = now;
            onProgress({ toolId, stage: "downloading", downloaded, total });
          }
        }
      }
      onProgress({ toolId, stage: "downloading", downloaded, total });
    } finally {
      await fileHandle.close();
    }

    onProgress({ toolId, stage: "extracting", downloaded, total });
    const extractDir = path.join(workDir, "extracted");
    await fs.mkdir(extractDir, { recursive: true });
    if (archiveType === "tar.xz") {
      await execFileAsync("tar", ["-xJf", archivePath, "-C", extractDir], { timeout: 120_000, windowsHide: true });
    } else if (os.platform() === "win32") {
      await execFileAsync("tar", ["-xf", archivePath, "-C", extractDir], { timeout: 120_000, windowsHide: true });
    } else {
      await execFileAsync("7z", ["x", "-y", `-o${extractDir}`, archivePath], { timeout: 120_000, windowsHide: true });
    }

    const ext = os.platform() === "win32" ? ".exe" : "";
    const ffmpegSrc = await findFileRecursive(extractDir, `ffmpeg${ext}`);
    const ffprobeSrc = await findFileRecursive(extractDir, `ffprobe${ext}`);
    if (!ffmpegSrc || !ffprobeSrc) {
      throw new Error("Downloaded archive did not contain ffmpeg and ffprobe binaries.");
    }

    await fs.mkdir(binDir, { recursive: true });
    const ffmpegDst = managedBinPath(binDir, "ffmpeg");
    const ffprobeDst = managedBinPath(binDir, "ffprobe");
    await fs.copyFile(ffmpegSrc, ffmpegDst);
    await fs.copyFile(ffprobeSrc, ffprobeDst);
    if (os.platform() !== "win32") {
      await fs.chmod(ffmpegDst, 0o755);
      await fs.chmod(ffprobeDst, 0o755);
    }

    onProgress({ toolId, stage: "validating", downloaded, total });
    await execFileAsync(ffmpegDst, ["-version"], { timeout: 5000, windowsHide: true });
    await execFileAsync(ffprobeDst, ["-version"], { timeout: 5000, windowsHide: true });

    onProgress({ toolId, stage: "done", downloaded, total });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    onProgress({ toolId, stage: "failed", downloaded: 0, total: null, error: msg });
    throw err;
  } finally {
    await fs.rm(workDir, { recursive: true, force: true }).catch(() => undefined);
  }
}

function sevenZipDownloadUrl(): { url: string; kind: "tar.xz" | "exe" } {
  const platform = os.platform();
  const arch = os.arch();
  if (platform === "linux" && arch === "x64") {
    return { url: "https://github.com/ip7z/7zip/releases/download/24.09/7z2409-linux-x64.tar.xz", kind: "tar.xz" };
  }
  if (platform === "linux" && arch === "arm64") {
    return { url: "https://github.com/ip7z/7zip/releases/download/24.09/7z2409-linux-arm64.tar.xz", kind: "tar.xz" };
  }
  if (platform === "win32") {
    return { url: "https://github.com/ip7z/7zip/releases/download/24.09/7zr.exe", kind: "exe" };
  }
  throw new Error(`Automatic 7-Zip download is not available for ${platform}/${arch}.`);
}

/**
 * Downloads and installs standalone 7-Zip (7zz / 7zr.exe) into DarkConverter's managed bin folder.
 */
export async function installManaged7z(binDir: string, onProgress: (p: InstallProgress) => void): Promise<void> {
  const toolId = "7z";
  const workDir = await fs.mkdtemp(path.join(os.tmpdir(), "darkconverter-7z-"));

  try {
    onProgress({ toolId, stage: "resolving", downloaded: 0, total: null });
    const { url, kind } = sevenZipDownloadUrl();
    const response = await fetch(url, { redirect: "follow" });
    if (!response.ok || !response.body) {
      throw new Error(`Download failed (HTTP ${response.status}).`);
    }

    const totalHeader = response.headers.get("content-length");
    const total = totalHeader ? Number(totalHeader) : null;
    const dlPath = path.join(workDir, kind === "exe" ? "7z.exe" : "7z.tar.xz");
    const handle = await fs.open(dlPath, "w");
    let downloaded = 0;
    try {
      const reader = response.body.getReader();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          await handle.write(value);
          downloaded += value.byteLength;
          onProgress({ toolId, stage: "downloading", downloaded, total });
        }
      }
    } finally {
      await handle.close();
    }

    await fs.mkdir(binDir, { recursive: true });
    const dst = managedBinPath(binDir, "7z");
    if (kind === "exe") {
      await fs.copyFile(dlPath, dst);
    } else {
      onProgress({ toolId, stage: "extracting", downloaded, total });
      const extractDir = path.join(workDir, "extracted");
      await fs.mkdir(extractDir, { recursive: true });
      await execFileAsync("tar", ["-xJf", dlPath, "-C", extractDir], { timeout: 60_000, windowsHide: true });
      const src = await findFileRecursive(extractDir, "7zz");
      if (!src) throw new Error("Downloaded 7-Zip archive did not contain 7zz binary.");
      await fs.copyFile(src, dst);
      await fs.chmod(dst, 0o755);
    }

    onProgress({ toolId, stage: "validating", downloaded, total });
    await execFileAsync(dst, ["--help"], { timeout: 5000, windowsHide: true });
    onProgress({ toolId, stage: "done", downloaded, total });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    onProgress({ toolId, stage: "failed", downloaded: 0, total: null, error: msg });
    throw err;
  } finally {
    await fs.rm(workDir, { recursive: true, force: true }).catch(() => undefined);
  }
}

/**
 * Resolves the latest Windows x64 LibreOffice MSI download URL from download.documentfoundation.org.
 */
async function resolveLatestLibreOfficeWinMsiUrl(): Promise<string> {
  const baseUrl = "https://download.documentfoundation.org/libreoffice/stable/";
  const indexRes = await fetch(baseUrl, { redirect: "follow" });
  if (!indexRes.ok) {
    throw new Error(`Failed to resolve LibreOffice versions (HTTP ${indexRes.status}).`);
  }
  const indexHtml = await indexRes.text();
  const versions = [...indexHtml.matchAll(/href="(\d+\.\d+\.\d+)\/"/g)].map((m) => m[1]);
  if (versions.length === 0) {
    throw new Error("Could not find any LibreOffice stable version.");
  }
  versions.sort((a, b) => {
    const pa = a.split(".").map(Number);
    const pb = b.split(".").map(Number);
    for (let i = 0; i < 3; i++) {
      if ((pb[i] ?? 0) !== (pa[i] ?? 0)) return (pb[i] ?? 0) - (pa[i] ?? 0);
    }
    return 0;
  });
  const latest = versions[0];
  const dirUrl = `${baseUrl}${latest}/win/x86_64/`;
  const dirRes = await fetch(dirUrl, { redirect: "follow" });
  if (!dirRes.ok) {
    throw new Error(`Failed to list LibreOffice ${latest} Windows installers (HTTP ${dirRes.status}).`);
  }
  const dirHtml = await dirRes.text();
  const msiMatch = /href="(LibreOffice_[^"]+_Win_x86-64\.msi)"/i.exec(dirHtml);
  if (!msiMatch) {
    throw new Error(`Could not find Windows x64 MSI for LibreOffice ${latest}.`);
  }
  return `${dirUrl}${msiMatch[1]}`;
}

/**
 * Downloads and installs portable LibreOffice into DarkConverter's managed bin folder.
 * Supports Linux x64 (AppImage) and Windows x64 (official MSI administrative extract).
 */
export async function installManagedLibreOffice(binDir: string, onProgress: (p: InstallProgress) => void): Promise<void> {
  const toolId = "libreoffice";
  const platform = os.platform();
  const arch = os.arch();
  if ((platform !== "linux" && platform !== "win32") || arch !== "x64") {
    throw new Error(`Automatic LibreOffice portable install is currently supported on Linux x64 and Windows x64 (detected ${platform}/${arch}).`);
  }

  const workDir = await fs.mkdtemp(path.join(os.tmpdir(), "darkconverter-lo-"));
  try {
    onProgress({ toolId, stage: "resolving", downloaded: 0, total: null });
    const url =
      platform === "win32"
        ? await resolveLatestLibreOfficeWinMsiUrl()
        : "https://appimages.libreitalia.org/LibreOffice-fresh.basic-x86_64.AppImage";
    const response = await fetch(url, { redirect: "follow" });
    if (!response.ok || !response.body) {
      throw new Error(`Download failed (HTTP ${response.status}).`);
    }

    const totalHeader = response.headers.get("content-length");
    const total = totalHeader ? Number(totalHeader) : null;
    const tmpPath = path.join(workDir, platform === "win32" ? "libreoffice.msi" : "libreoffice.AppImage");
    const handle = await fs.open(tmpPath, "w");

    let downloaded = 0;
    let lastEmit = 0;
    try {
      const reader = response.body.getReader();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          await handle.write(value);
          downloaded += value.byteLength;
          const now = Date.now();
          if (now - lastEmit >= 150) {
            lastEmit = now;
            onProgress({ toolId, stage: "downloading", downloaded, total });
          }
        }
      }
      onProgress({ toolId, stage: "downloading", downloaded, total });
    } finally {
      await handle.close();
    }

    await fs.mkdir(binDir, { recursive: true });
    const dst = managedBinPath(binDir, "libreoffice");

    if (platform === "win32") {
      onProgress({ toolId, stage: "extracting", downloaded, total });
      const extractDir = path.join(workDir, "extracted");
      await fs.mkdir(extractDir, { recursive: true });
      await execFileAsync("msiexec", ["/a", tmpPath, "/qn", `TARGETDIR=${extractDir}`], { timeout: 180_000, windowsHide: true });

      // Locate soffice.com / soffice.exe (MSI administrative installs often extract into PFiles64/LibreOffice/program/)
      const findSoffice = async (dir: string, depth = 0): Promise<string | null> => {
        if (depth > 5) return null;
        const entries = await fs.readdir(dir, { withFileTypes: true });
        for (const entry of entries) {
          const full = path.join(dir, entry.name);
          const lower = entry.name.toLowerCase();
          if (entry.isFile() && (lower === "soffice.com" || lower === "soffice.exe")) return full;
          if (entry.isDirectory()) {
            const hit = await findSoffice(full, depth + 1);
            if (hit) return hit;
          }
        }
        return null;
      };

      const sofficeFound = await findSoffice(extractDir);
      if (!sofficeFound) {
        throw new Error("LibreOffice extraction succeeded but soffice binary was not found.");
      }

      const loRoot = path.dirname(path.dirname(sofficeFound));
      const targetDir = path.join(binDir, "libreoffice");
      await fs.rm(targetDir, { recursive: true, force: true }).catch(() => undefined);
      try {
        await fs.rename(loRoot, targetDir);
      } catch {
        await fs.cp(loRoot, targetDir, { recursive: true });
      }

      onProgress({ toolId, stage: "validating", downloaded, total });
      const validateBin = await findManagedBinary(binDir, "libreoffice");
      if (!validateBin) {
        throw new Error("LibreOffice binary missing after extraction.");
      }
      // Only run --version on soffice.com; soffice.exe spawns a console asking "Press Enter to continue"
      if (validateBin.toLowerCase().endsWith("soffice.com")) {
        await execFileAsync(validateBin, ["--version"], { timeout: 30_000, windowsHide: true });
      }
    } else {
      await fs.copyFile(tmpPath, dst);
      await fs.chmod(dst, 0o755);

      onProgress({ toolId, stage: "validating", downloaded, total });
      try {
        await execFileAsync(dst, ["--version"], { timeout: 15_000 });
      } catch {
        await execFileAsync(dst, ["--appimage-extract-and-run", "--version"], { timeout: 30_000 });
      }
    }

    onProgress({ toolId, stage: "done", downloaded, total });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    onProgress({ toolId, stage: "failed", downloaded: 0, total: null, error: msg });
    throw err;
  } finally {
    await fs.rm(workDir, { recursive: true, force: true }).catch(() => undefined);
  }
}

/**
 * Installs a managed `tar` binary into DarkConverter's managed bin folder.
 */
export async function installManagedTar(binDir: string, onProgress: (p: InstallProgress) => void): Promise<void> {
  const toolId = "tar";
  try {
    onProgress({ toolId, stage: "resolving", downloaded: 0, total: null });
    await fs.mkdir(binDir, { recursive: true });
    const dst = managedBinPath(binDir, "tar");
    const candidates =
      os.platform() === "win32"
        ? [path.join(process.env.SystemRoot ?? "C:\\Windows", "System32", "tar.exe")]
        : ["/bin/tar", "/usr/bin/tar", "/usr/local/bin/tar"];

    let src: string | null = null;
    for (const c of candidates) {
      try {
        await fs.access(c);
        src = c;
        break;
      } catch {
        // continue
      }
    }

    if (!src) {
      throw new Error("Could not locate a system tar binary to provision into DarkConverter.");
    }

    onProgress({ toolId, stage: "downloading", downloaded: 0, total: null });
    await fs.copyFile(src, dst);
    if (os.platform() !== "win32") {
      await fs.chmod(dst, 0o755);
    }

    onProgress({ toolId, stage: "validating", downloaded: 0, total: null });
    await execFileAsync(dst, ["--version"], { timeout: 10_000, windowsHide: true });
    onProgress({ toolId, stage: "done", downloaded: 0, total: null });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    onProgress({ toolId, stage: "failed", downloaded: 0, total: null, error: msg });
    throw err;
  }
}
