import type { ConversionCategory, ConversionOptions } from "../../src/types/api.ts";

export interface ConvertContext {
  inputPath: string;
  outputPath: string;
  sourceFormat: string;
  targetFormat: string;
  category: ConversionCategory;
  options: ConversionOptions;
  signal: AbortSignal;
  ffmpegBin?: string;
  ffprobeBin?: string;
  sevenZipBin?: string;
  libreofficeBin?: string;
  onProgress: (progress: number | null, stage?: string) => void;
}
