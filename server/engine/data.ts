import fs from "node:fs/promises";
import { parse as parseCsv } from "csv-parse/sync";
import { stringify as stringifyCsv } from "csv-stringify/sync";
import { XMLBuilder, XMLParser } from "fast-xml-parser";
import yaml from "js-yaml";
import * as TOML from "smol-toml";
import type { ConvertContext } from "./types.ts";

function parseData(raw: string, format: string, csvDelimiter: string): unknown {
  switch (format) {
    case "json":
      return JSON.parse(raw);
    case "yaml":
      return yaml.load(raw);
    case "toml":
      return TOML.parse(raw);
    case "xml": {
      const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "@_" });
      return parser.parse(raw);
    }
    case "csv":
      return parseCsv(raw, {
        columns: true,
        skip_empty_lines: true,
        delimiter: csvDelimiter,
        trim: true,
      });
    default:
      throw new Error(`Unsupported source data format: ${format}`);
  }
}

function normalizeRowsForCsv(data: unknown): Record<string, unknown>[] {
  if (Array.isArray(data)) {
    return data.map((item) => {
      if (item && typeof item === "object" && !Array.isArray(item)) {
        const flat: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(item as Record<string, unknown>)) {
          flat[k] = v != null && typeof v === "object" ? JSON.stringify(v) : v;
        }
        return flat;
      }
      return { value: item };
    });
  }
  if (data && typeof data === "object") {
    const obj = data as Record<string, unknown>;
    const entries = Object.entries(obj);
    // If single key wraps an array (common in XML/TOML), unwrap it
    if (entries.length === 1 && Array.isArray(entries[0]?.[1])) {
      return normalizeRowsForCsv(entries[0][1]);
    }
    const flat: Record<string, unknown> = {};
    for (const [k, v] of entries) {
      flat[k] = v != null && typeof v === "object" ? JSON.stringify(v) : v;
    }
    return [flat];
  }
  return [{ value: data }];
}

function sanitizeForToml(value: unknown): unknown {
  if (value === null || value === undefined) return "";
  if (Array.isArray(value)) return value.map(sanitizeForToml);
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) out[k] = sanitizeForToml(v);
    }
    return out;
  }
  return value;
}

function serializeData(data: unknown, format: string, pretty: boolean, indent: number, csvDelimiter: string): string {
  switch (format) {
    case "json":
      return pretty ? JSON.stringify(data, null, indent) + "\n" : JSON.stringify(data);
    case "yaml":
      return yaml.dump(data, { indent, noRefs: true, lineWidth: pretty ? 100 : -1 });
    case "toml": {
      const safe = sanitizeForToml(data);
      const root = safe && typeof safe === "object" && !Array.isArray(safe) ? (safe as Record<string, unknown>) : { items: safe };
      return TOML.stringify(root);
    }
    case "xml": {
      const builder = new XMLBuilder({
        ignoreAttributes: false,
        attributeNamePrefix: "@_",
        format: pretty,
        indentBy: " ".repeat(indent),
      });
      const wrapped = Array.isArray(data)
        ? { root: { item: data } }
        : data && typeof data === "object" && Object.keys(data as Record<string, unknown>).length === 1
          ? data
          : { root: data };
      return `<?xml version="1.0" encoding="UTF-8"?>\n${builder.build(wrapped)}`;
    }
    case "csv": {
      const rows = normalizeRowsForCsv(data);
      return stringifyCsv(rows, { header: true, delimiter: csvDelimiter });
    }
    default:
      throw new Error(`Unsupported target data format: ${format}`);
  }
}

export async function convertData(ctx: ConvertContext): Promise<void> {
  if (ctx.signal.aborted) throw new Error("Conversion cancelled");
  ctx.onProgress(0.25, `Parsing ${ctx.sourceFormat.toUpperCase()}`);

  const raw = await fs.readFile(ctx.inputPath, "utf8");
  const delimiter = ctx.options.csvDelimiter ?? ",";
  const pretty = ctx.options.pretty ?? true;
  const indent = ctx.options.indent ?? 2;

  const parsed = parseData(raw, ctx.sourceFormat, delimiter);
  if (ctx.signal.aborted) throw new Error("Conversion cancelled");

  ctx.onProgress(0.7, `Serializing ${ctx.targetFormat.toUpperCase()}`);
  const output = serializeData(parsed, ctx.targetFormat, pretty, indent, delimiter);

  await fs.writeFile(ctx.outputPath, output, "utf8");
  ctx.onProgress(1, "Done");
}
