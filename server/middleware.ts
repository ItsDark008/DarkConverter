import fs from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { Readable } from "node:stream";
import type { ConversionCategory, ConversionOptions, HistorySort, Settings } from "../src/types/api.ts";
import { ConversionManager } from "./engine/manager.ts";

function sendJson(res: ServerResponse, status: number, payload: unknown): void {
  const body = JSON.stringify(payload);
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(body);
}

async function readJsonBody<T>(req: IncomingMessage): Promise<T> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : (chunk as Buffer));
  }
  const text = Buffer.concat(chunks).toString("utf8");
  return (text ? JSON.parse(text) : {}) as T;
}

async function readMultipart(req: IncomingMessage): Promise<FormData> {
  const contentType = req.headers["content-type"] ?? "";
  const webStream = Readable.toWeb(req) as unknown as ReadableStream;
  const webReq = new Request("http://localhost/api/convert", {
    method: "POST",
    headers: { "content-type": contentType },
    body: webStream,
    duplex: "half",
  });
  return webReq.formData();
}

export function createApiMiddleware(managerInstance?: ConversionManager) {
  const manager = managerInstance ?? new ConversionManager();
  void manager.init();

  return async function darkConverterApiMiddleware(
    req: IncomingMessage,
    res: ServerResponse,
    next: () => void,
  ): Promise<void> {
    const rawUrl = req.url ?? "/";
    if (!rawUrl.startsWith("/api/")) {
      next();
      return;
    }

    const origin = req.headers.origin;
    res.setHeader("Access-Control-Allow-Origin", origin || "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");

    const url = new URL(rawUrl, "http://localhost");
    const pathname = url.pathname;
    const method = (req.method ?? "GET").toUpperCase();

    if (method === "OPTIONS") {
      res.statusCode = 204;
      res.end();
      return;
    }

    try {
      // SSE live updates
      if (method === "GET" && pathname === "/api/events") {
        res.statusCode = 200;
        res.setHeader("Content-Type", "text/event-stream");
        res.setHeader("Cache-Control", "no-cache");
        res.setHeader("Connection", "keep-alive");
        res.flushHeaders?.();
        res.write(": connected\n\n");

        const sendEvent = (event: string, data: unknown) => {
          res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
        };

        const onJob = (job: unknown) => sendEvent("job", job);
        const onJobs = (jobs: unknown) => sendEvent("jobs", jobs);
        const onHistory = () => sendEvent("history", { ts: Date.now() });
        const onSettings = (settings: unknown) => sendEvent("settings", settings);
        const onInstallProgress = (p: unknown) => sendEvent("installProgress", p);
        const onCapabilities = (c: unknown) => sendEvent("capabilities", c);

        manager.on("job", onJob);
        manager.on("jobs", onJobs);
        manager.on("history", onHistory);
        manager.on("settings", onSettings);
        manager.on("installProgress", onInstallProgress);
        manager.on("capabilities", onCapabilities);

        const heartbeat = setInterval(() => {
          res.write(": ping\n\n");
        }, 20_000);

        req.on("close", () => {
          clearInterval(heartbeat);
          manager.off("job", onJob);
          manager.off("jobs", onJobs);
          manager.off("history", onHistory);
          manager.off("settings", onSettings);
          manager.off("installProgress", onInstallProgress);
          manager.off("capabilities", onCapabilities);
        });
        return;
      }

      if (method === "GET" && pathname === "/api/info") {
        sendJson(res, 200, manager.getInfo());
        return;
      }

      if (method === "GET" && pathname === "/api/capabilities") {
        sendJson(res, 200, await manager.getCapabilities(false));
        return;
      }

      if (method === "POST" && pathname === "/api/capabilities/refresh") {
        sendJson(res, 200, await manager.getCapabilities(true));
        return;
      }

      if (method === "GET" && pathname === "/api/capabilities/install-status") {
        sendJson(res, 200, manager.getInstallStatus());
        return;
      }

      if (method === "POST" && pathname === "/api/capabilities/install") {
        const body = await readJsonBody<{ tools?: string[] }>(req);
        sendJson(res, 200, await manager.installTools(body.tools));
        return;
      }

      if (method === "GET" && pathname === "/api/settings") {
        sendJson(res, 200, await manager.getSettings());
        return;
      }

      if (method === "PATCH" && pathname === "/api/settings") {
        const patch = await readJsonBody<Partial<Settings>>(req);
        sendJson(res, 200, await manager.updateSettings(patch));
        return;
      }

      if (method === "POST" && pathname === "/api/settings/reset") {
        sendJson(res, 200, await manager.resetSettings());
        return;
      }

      if (method === "GET" && pathname === "/api/jobs") {
        sendJson(res, 200, await manager.listJobs());
        return;
      }

      if (method === "POST" && pathname === "/api/jobs/clear-finished") {
        const removed = await manager.clearFinishedJobs();
        sendJson(res, 200, { removed });
        return;
      }

      if (method === "POST" && pathname === "/api/convert") {
        const form = await readMultipart(req);
        const fileEntry = form.get("file");
        const category = String(form.get("category") ?? "") as ConversionCategory;
        const targetFormat = String(form.get("targetFormat") ?? "");
        const optionsRaw = String(form.get("options") ?? "{}");

        if (!(fileEntry instanceof File)) {
          sendJson(res, 400, { error: "No file was uploaded." });
          return;
        }
        if (!category || !targetFormat) {
          sendJson(res, 400, { error: "Category and target format are required." });
          return;
        }

        let options: ConversionOptions = {};
        try {
          options = JSON.parse(optionsRaw) as ConversionOptions;
        } catch {
          sendJson(res, 400, { error: "Invalid conversion options payload." });
          return;
        }

        const buffer = Buffer.from(await fileEntry.arrayBuffer());
        const job = await manager.enqueueConversion({
          buffer,
          originalName: fileEntry.name,
          mimeType: fileEntry.type || null,
          category,
          targetFormat,
          options,
        });
        sendJson(res, 201, job);
        return;
      }

      const cancelMatch = /^\/api\/jobs\/([^/]+)\/cancel$/.exec(pathname);
      if (method === "POST" && cancelMatch?.[1]) {
        const ok = await manager.cancelJob(decodeURIComponent(cancelMatch[1]));
        sendJson(res, 200, { ok });
        return;
      }

      const jobMatch = /^\/api\/jobs\/([^/]+)$/.exec(pathname);
      if (method === "DELETE" && jobMatch?.[1]) {
        const ok = await manager.removeJob(decodeURIComponent(jobMatch[1]));
        sendJson(res, 200, { ok });
        return;
      }

      const openMatch = /^\/api\/files\/([^/]+)\/open$/.exec(pathname);
      if (method === "POST" && openMatch?.[1]) {
        await manager.openFile(decodeURIComponent(openMatch[1]));
        sendJson(res, 200, { ok: true });
        return;
      }

      const revealMatch = /^\/api\/files\/([^/]+)\/reveal$/.exec(pathname);
      if (method === "POST" && revealMatch?.[1]) {
        await manager.revealFile(decodeURIComponent(revealMatch[1]));
        sendJson(res, 200, { ok: true });
        return;
      }

      if (method === "POST" && pathname === "/api/storage/open-output-folder") {
        await manager.openOutputFolder();
        sendJson(res, 200, { ok: true });
        return;
      }

      const dlMatch = /^\/api\/files\/([^/]+)\/download$/.exec(pathname);
      if (method === "GET" && dlMatch?.[1]) {
        const resolved = await manager.resolveDownload(decodeURIComponent(dlMatch[1]));
        if (!resolved) {
          sendJson(res, 404, { error: "Converted file is no longer available on disk." });
          return;
        }
        const stat = fs.statSync(resolved.filePath);
        res.statusCode = 200;
        res.setHeader("Content-Type", "application/octet-stream");
        res.setHeader("Content-Length", String(stat.size));
        res.setHeader("Content-Disposition", `attachment; filename="${resolved.fileName.replace(/"/g, "")}"`);
        fs.createReadStream(resolved.filePath).pipe(res);
        return;
      }

      if (method === "GET" && pathname === "/api/history/stats") {
        sendJson(res, 200, await manager.getHistoryStats());
        return;
      }

      if (method === "GET" && pathname === "/api/history") {
        const page = await manager.queryHistory({
          search: url.searchParams.get("search"),
          category: (url.searchParams.get("category") as ConversionCategory | null) || null,
          status: url.searchParams.get("status"),
          sort: (url.searchParams.get("sort") as HistorySort | null) ?? "newest",
          limit: url.searchParams.has("limit") ? Number(url.searchParams.get("limit")) : 100,
          offset: url.searchParams.has("offset") ? Number(url.searchParams.get("offset")) : 0,
        });
        sendJson(res, 200, page);
        return;
      }

      if (method === "POST" && pathname === "/api/history/delete") {
        const body = await readJsonBody<{ ids?: string[]; deleteFiles?: boolean }>(req);
        const result = await manager.deleteHistory(body.ids ?? [], Boolean(body.deleteFiles));
        sendJson(res, 200, result);
        return;
      }

      if (method === "POST" && pathname === "/api/history/clear") {
        await manager.clearHistory();
        sendJson(res, 200, { ok: true });
        return;
      }

      if (method === "POST" && pathname === "/api/storage/clear-temp") {
        const freedBytes = await manager.clearTempFiles();
        sendJson(res, 200, { freedBytes });
        return;
      }

      sendJson(res, 404, { error: `Unknown API endpoint: ${method} ${pathname}` });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unexpected server error";
      sendJson(res, 400, { error: message });
    }
  };
}
