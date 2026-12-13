import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { createApiMiddleware } from "./middleware.ts";

const PORT = Number(process.env.PORT ?? 1422);
const DIST_DIR = path.resolve(process.cwd(), "dist");

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".json": "application/json",
};

const apiMiddleware = createApiMiddleware();

const server = http.createServer((req, res) => {
  void apiMiddleware(req, res, () => {
    const urlPath = (req.url ?? "/").split("?")[0] ?? "/";
    const safeRel = path.normalize(urlPath).replace(/^(\.\.[/\\])+/, "");
    let filePath = path.join(DIST_DIR, safeRel === "/" ? "index.html" : safeRel);

    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      filePath = path.join(DIST_DIR, "index.html");
    }

    if (!fs.existsSync(filePath)) {
      res.statusCode = 404;
      res.end("DarkConverter frontend build not found. Run `pnpm build` first.");
      return;
    }

    const ext = path.extname(filePath);
    res.statusCode = 200;
    res.setHeader("Content-Type", MIME[ext] ?? "application/octet-stream");
    fs.createReadStream(filePath).pipe(res);
  });
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`DarkConverter running at http://127.0.0.1:${PORT}`);
});
