import { describe, expect, it } from "vitest";
import { formatBytes, formatDurationMs, formatPercent } from "./format";
import { defaultTargetFor, detectCategoryFromFilename, normalizeExtension } from "./formats";
import { isValidOledBackground, oledPalette, readableTextOn } from "./utils";

describe("DarkConverter frontend utilities", () => {
  it("derives exact OLED palette surfaces from #000000", () => {
    const palette = oledPalette("#000000");
    expect(palette["--dl-bg"]).toBe("#000000");
    expect(palette["--dl-card"]).toBe("#080808");
    expect(palette["--dl-elevated"]).toBe("#101010");
    expect(palette["--dl-border"]).toBe("#1C1C1C");
    expect(palette["--dl-border-strong"]).toBe("#2A2A2A");
  });

  it("validates OLED background darkness and contrast text", () => {
    expect(isValidOledBackground("#000000")).toBe(true);
    expect(isValidOledBackground("#0A0510")).toBe(true);
    expect(isValidOledBackground("#FFFFFF")).toBe(false);
    expect(readableTextOn("#8B5CF6")).toBe("#FFFFFF");
    expect(readableTextOn("#EAB308")).toBe("#000000");
  });

  it("detects categories and default target formats accurately", () => {
    expect(detectCategoryFromFilename("photo.avif")).toBe("images");
    expect(detectCategoryFromFilename("archive.tar.gz")).toBe("archives");
    expect(normalizeExtension("config.yml")).toBe("yaml");
    expect(defaultTargetFor("images", "webp")).toBe("png");
    expect(defaultTargetFor("data", "json")).toBe("yaml");
  });

  it("formats bytes, duration and percentages cleanly", () => {
    expect(formatBytes(0)).toBe("0 B");
    expect(formatBytes(1536)).toBe("1.5 KB");
    expect(formatDurationMs(450)).toBe("450 ms");
    expect(formatDurationMs(2300)).toBe("2.3s");
    expect(formatPercent(0.754)).toBe("75%");
  });
});
