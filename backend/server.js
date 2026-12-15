// backend/server.js
/* global process */
/**
 * File: backend/server.js
 * Lightweight HTTP API for the RPG project.
 * Em produção (container), também serve o build estático do front (`dist/`),
 * de modo que front e API vivem na mesma origem — sem CORS, num só serviço.
 */
import { createServer } from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { equipamentosRoutes } from "./routes/equipamentosRoutes.js";
import { personagensRoutes } from "./routes/personagensRoutes.js";
import { sendJson } from "./http-utils.js";
import "./database.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.RPG_API_PORT ?? 3001);

// Build estático do front (Vite). No container é /app/dist.
const STATIC_DIR = resolve(process.env.RPG_STATIC_DIR ?? join(__dirname, "..", "dist"));
const hasStatic = existsSync(STATIC_DIR);

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".mp3": "audio/mpeg",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
};

/** Serve um arquivo do build estático (com fallback de SPA para o index.html). */
function serveStatic(res, pathname) {
  let rel;
  try {
    rel = decodeURIComponent(pathname);
  } catch {
    rel = pathname;
  }

  let filePath = resolve(STATIC_DIR, "." + rel);
  // Confina na pasta estática (evita path traversal).
  if (filePath !== STATIC_DIR && !filePath.startsWith(STATIC_DIR + sep)) {
    filePath = join(STATIC_DIR, "index.html");
  }
  if (!existsSync(filePath) || statSync(filePath).isDirectory()) {
    filePath = join(STATIC_DIR, "index.html"); // fallback de SPA
  }
  if (!existsSync(filePath)) {
    return sendJson(res, 404, { erro: "Recurso não encontrado." });
  }

  const tipo = MIME[extname(filePath).toLowerCase()] ?? "application/octet-stream";
  res.writeHead(200, {
    "Content-Type": tipo,
    "Access-Control-Allow-Origin": "*",
  });
  res.end(readFileSync(filePath));
  return true;
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);

  if (req.method === "OPTIONS") {
    return sendJson(res, 204, {});
  }

  if (req.method === "GET" && url.pathname === "/api/health") {
    return sendJson(res, 200, {
      status: "online",
      projeto: "Crônicas do Chefão - Backend RPG",
    });
  }

  if (url.pathname.startsWith("/api/")) {
    const handled =
      (await personagensRoutes(req, res, url.pathname)) ||
      equipamentosRoutes(req, res, url.pathname);

    if (!handled) {
      return sendJson(res, 404, { erro: "Rota não encontrada." });
    }
    return;
  }

  // Front estático (produção)
  if (hasStatic && req.method === "GET") {
    return serveStatic(res, url.pathname);
  }

  return sendJson(res, 404, { erro: "Rota não encontrada." });
});

server.listen(PORT, () => {
  console.log(
    `Backend RPG rodando em http://localhost:${PORT}` +
      (hasStatic ? ` (servindo front de ${STATIC_DIR})` : "")
  );
});
