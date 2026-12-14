import { execFile, spawn } from "node:child_process";
import { promisify } from "node:util";
import type { ConvertContext } from "./types.ts";

const execFileAsync = promisify(execFile);
const AUDIO_TARGETS = new Set(["mp3", "wav", "flac", "aac", "ogg", "m4a"]);

async function probeDurationSeconds(ffprobeBin: string, inputPath: string): Promise<number | null> {
  try {
    const { stdout } = await execFileAsync(
      ffprobeBin,
      ["-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", inputPath],
      { timeout: 8000, windowsHide: true },
    );
    const secs = Number(stdout.trim());
    return Number.isFinite(secs) && secs > 0 ? secs : null;
  } catch {
    return null;
  }
}

function resolutionHeight(res: string | undefined): number | null {
  switch (res) {
    case "2160p":
      return 2160;
    case "1440p":
      return 1440;
    case "1080p":
      return 1080;
    case "720p":
      return 720;
    case "480p":
      return 480;
    default:
      return null;
  }
}

function cleanTimestamp(val: string | undefined): string | null {
  const s = val?.trim();
  if (!s) return null;
  if (/^\d+(\.\d+)?$/.test(s) || /^\d{1,2}:\d{2}(:\d{2}(\.\d+)?)?$/.test(s)) {
    return s;
  }
  return null;
}

function appendTrimArgs(args: string[], ctx: ConvertContext): void {
  const start = cleanTimestamp(ctx.options.trimStart);
  const end = cleanTimestamp(ctx.options.trimEnd);
  if (start) args.push("-ss", start);
  if (end) args.push("-to", end);
}

function buildVideoArgs(ctx: ConvertContext): string[] {
  // Video -> Audio extraction
  if (AUDIO_TARGETS.has(ctx.targetFormat)) {
    return buildAudioArgs(ctx);
  }

  const args = ["-y"];
  appendTrimArgs(args, ctx);
  args.push("-i", ctx.inputPath, "-progress", "pipe:1", "-nostats");

  // Video -> Animated GIF with palette generation
  if (ctx.targetFormat === "gif") {
    const fps = ctx.options.fps && ctx.options.fps !== "original" ? Math.min(20, Number(ctx.options.fps)) : 12;
    const height = resolutionHeight(ctx.options.resolution);
    const scale = height ? `scale=-2:${Math.min(720, height)}:flags=lanczos` : "scale='min(640,iw)':-2:flags=lanczos";
    args.push("-vf", `fps=${fps},${scale},split[s0][s1];[s0]palettegen=stats_mode=diff[p];[s1][p]paletteuse`, "-loop", "0", ctx.outputPath);
    return args;
  }

  const crf = Math.max(14, Math.min(35, Math.round(ctx.options.crf ?? 23)));
  const speed = ctx.options.speedPreset ?? "medium";
  const requestedCodec = ctx.options.videoCodec ?? "auto";
  const height = resolutionHeight(ctx.options.resolution);

  // Instant remux (no video re-encode)
  if (requestedCodec === "copy") {
    args.push("-c:v", "copy");
  } else {
    if (height) args.push("-vf", `scale=-2:${height}`);
    if (ctx.options.fps && ctx.options.fps !== "original") args.push("-r", ctx.options.fps);

    const effectiveCodec =
      requestedCodec !== "auto"
        ? requestedCodec
        : ctx.targetFormat === "webm"
          ? "vp9"
          : ctx.targetFormat === "avi"
            ? "mpeg4"
            : "h264";

    switch (effectiveCodec) {
      case "h264":
        args.push("-c:v", "libx264", "-preset", speed, "-crf", String(crf), "-pix_fmt", "yuv420p");
        break;
      case "h265":
        args.push("-c:v", "libx265", "-preset", speed, "-crf", String(Math.min(35, crf + 2)), "-pix_fmt", "yuv420p");
        if (ctx.targetFormat === "mp4" || ctx.targetFormat === "mov") {
          args.push("-tag:v", "hvc1");
        }
        break;
      case "vp9": {
        const cpuUsed = speed === "fast" ? "5" : speed === "slow" ? "1" : "3";
        args.push("-c:v", "libvpx-vp9", "-crf", String(crf), "-b:v", "0", "-deadline", "good", "-cpu-used", cpuUsed);
        break;
      }
      case "av1": {
        const svtPreset = speed === "fast" ? "10" : speed === "slow" ? "5" : "8";
        args.push("-c:v", "libsvtav1", "-preset", svtPreset, "-crf", String(Math.min(45, crf + 6)), "-pix_fmt", "yuv420p");
        break;
      }
      case "mpeg4":
        args.push("-c:v", "mpeg4", "-q:v", String(Math.max(2, Math.min(15, Math.round((crf - 10) / 2)))));
        break;
      default:
        throw new Error(`Unsupported video codec: ${effectiveCodec}`);
    }
  }

  if (ctx.targetFormat === "mp4") {
    args.push("-movflags", "+faststart");
  }

  const audioCodec = ctx.options.audioCodec ?? (ctx.targetFormat === "webm" ? "opus" : "aac");
  if (audioCodec === "none") {
    args.push("-an");
  } else if (audioCodec === "copy") {
    args.push("-c:a", "copy");
  } else if (audioCodec === "opus" || ctx.targetFormat === "webm") {
    args.push("-c:a", "libopus", "-b:a", "128k");
  } else {
    args.push("-c:a", "aac", "-b:a", "192k");
  }

  args.push(ctx.outputPath);
  return args;
}

function buildAudioArgs(ctx: ConvertContext): string[] {
  const args = ["-y"];
  appendTrimArgs(args, ctx);
  args.push("-i", ctx.inputPath, "-vn", "-progress", "pipe:1", "-nostats");
  const bitrate = Math.max(64, Math.min(320, Math.round(ctx.options.bitrateKbps ?? 192)));

  if (ctx.options.normalize) {
    args.push("-af", "loudnorm=I=-14:TP=-1.5:LRA=11");
  }
  if (ctx.options.sampleRate && ctx.options.sampleRate !== "original") {
    args.push("-ar", ctx.options.sampleRate);
  }
  if (ctx.options.channels && ctx.options.channels !== "original") {
    args.push("-ac", ctx.options.channels);
  }

  switch (ctx.targetFormat) {
    case "mp3":
      args.push("-c:a", "libmp3lame", "-b:a", `${bitrate}k`);
      break;
    case "wav":
      args.push("-c:a", "pcm_s16le");
      break;
    case "flac":
      args.push("-c:a", "flac", "-compression_level", "5");
      break;
    case "aac":
      args.push("-c:a", "aac", "-b:a", `${bitrate}k`, "-f", "adts");
      break;
    case "m4a":
      args.push("-c:a", "aac", "-b:a", `${bitrate}k`, "-movflags", "+faststart");
      break;
    case "ogg":
      args.push("-c:a", "libvorbis", "-b:a", `${bitrate}k`);
      break;
    default:
      throw new Error(`Unsupported target audio format: ${ctx.targetFormat}`);
  }

  args.push(ctx.outputPath);
  return args;
}

export async function convertMedia(ctx: ConvertContext): Promise<void> {
  if (ctx.signal.aborted) throw new Error("Conversion cancelled");
  const ffmpegBin = ctx.ffmpegBin ?? "ffmpeg";
  const ffprobeBin = ctx.ffprobeBin ?? "ffprobe";
  ctx.onProgress(null, "Probing media stream");
  const totalSecs = await probeDurationSeconds(ffprobeBin, ctx.inputPath);

  const args = ctx.category === "video" ? buildVideoArgs(ctx) : buildAudioArgs(ctx);
  ctx.onProgress(totalSecs ? 0.02 : null, `Transcoding to ${ctx.targetFormat.toUpperCase()}`);

  await new Promise<void>((resolve, reject) => {
    const child = spawn(ffmpegBin, args, { stdio: ["ignore", "pipe", "pipe"], windowsHide: true });
    let stderrTail = "";
    let stdoutBuf = "";

    const onAbort = () => {
      child.kill("SIGTERM");
      setTimeout(() => {
        if (!child.killed) child.kill("SIGKILL");
      }, 2000);
    };

    if (ctx.signal.aborted) {
      onAbort();
      reject(new Error("Conversion cancelled"));
      return;
    }
    ctx.signal.addEventListener("abort", onAbort, { once: true });

    child.stdout.on("data", (chunk: Buffer) => {
      stdoutBuf += chunk.toString("utf8");
      const lines = stdoutBuf.split(/\r?\n/);
      stdoutBuf = lines.pop() ?? "";
      for (const line of lines) {
        if (line.startsWith("out_time_us=") || line.startsWith("out_time_ms=")) {
          const us = Number(line.split("=")[1]);
          if (totalSecs && Number.isFinite(us) && us >= 0) {
            const frac = Math.min(0.99, Math.max(0.01, us / 1_000_000 / totalSecs));
            ctx.onProgress(frac, `Transcoding to ${ctx.targetFormat.toUpperCase()}`);
          }
        }
      }
    });

    child.stderr.on("data", (chunk: Buffer) => {
      stderrTail = (stderrTail + chunk.toString("utf8")).slice(-2000);
    });

    child.on("error", (err) => {
      ctx.signal.removeEventListener("abort", onAbort);
      reject(new Error(`FFmpeg failed to start: ${err.message}`));
    });

    child.on("close", (code, signal) => {
      ctx.signal.removeEventListener("abort", onAbort);
      if (ctx.signal.aborted || signal === "SIGTERM" || signal === "SIGKILL") {
        reject(new Error("Conversion cancelled"));
        return;
      }
      if (code === 0) {
        ctx.onProgress(1, "Done");
        resolve();
      } else {
        const lastLine =
          stderrTail
            .split(/\r?\n/)
            .map((l) => l.trim())
            .filter(Boolean)
            .slice(-2)
            .join(" — ") || `FFmpeg exited with code ${code}`;
        reject(new Error(lastLine));
      }
    });
  });
}
