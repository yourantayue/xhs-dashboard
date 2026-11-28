import http from "node:http";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join, extname, normalize, sep } from "node:path";
import { loadStore, saveStore, rootDir, DEFAULT_KEYWORDS } from "./lib/store.js";
import { hasApiKey, parseCount } from "./lib/collector.js";
import { decorate } from "./lib/scorer.js";
import { buildState } from "./lib/state.js";
import { runCollect } from "./lib/run-collect.js";
import { demoNotes, demoSuggestions, demoScripts } from "./lib/demo.js";

const PORT = Number(process.env.PORT || 4174);
const PUBLIC_DIR = join(rootDir, "public");
const CONFIG_PATH = join(rootDir, "data", "config.json");

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
};

async function ensureSeeded() {
  const store = await loadStore();
  if (store.notes.length === 0) {
    store.notes = demoNotes();
    store.searchDemand = demoSuggestions();
    store.scripts = demoScripts();
    store.meta.source = "demo";
    store.meta.lastRun = null;
    await saveStore(store);
  }
  return store;
}


function sendJson(res, code, data) {
  const body = JSON.stringify(data);
  res.writeHead(code, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    "Cache-Control": "no-store",
  });
  res.end(body);
}

async function readBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 2 * 1024 * 1024) throw new Error("请求体过大");
    chunks.push(chunk);
  }
  if (!chunks.length) return {};
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new Error("请求体不是合法 JSON");
  }
}

async function serveStatic(req, res, pathname) {
  let rel = pathname === "/" ? "/index.html" : pathname;
  const safe = normalize(rel).replace(/^(\.\.[/\\])+/, "").replace(/^[/\\]+/, "");
  const filePath = join(PUBLIC_DIR, safe);
  if (!filePath.startsWith(PUBLIC_DIR + sep)) {
    res.writeHead(403).end("Forbidden");
    return;
  }
  try {
    const buf = await readFile(filePath);
    res.writeHead(200, {
      "Content-Type": MIME[extname(filePath).toLowerCase()] || "application/octet-stream",
      "Content-Length": buf.length,
      "Cache-Control": extname(filePath) === ".html" ? "no-cache" : "max-age=60",
    });
    res.end(buf);
  } catch {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }).end("Not found");
  }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || "127.0.0.1"}`);
  const pathname = decodeURIComponent(url.pathname);

  try {
    if (pathname === "/api/health") {
      return sendJson(res, 200, { ok: true, port: PORT, time: new Date().toISOString() });
    }

    if (pathname === "/api/state" && req.method === "GET") {
      const store = await ensureSeeded();
      return sendJson(res, 200, buildState(store, { hasKey: await hasApiKey() }));
    }

    if (pathname === "/api/collect" && req.method === "POST") {
      const body = await readBody(req);
      const store = await ensureSeeded();
      const keywords = Array.isArray(body.keywords) && body.keywords.length
        ? body.keywords.map(String).map((s) => s.trim()).filter(Boolean)
        : store.meta.keywords;
      const result = await runCollect(keywords);
      const fresh = await loadStore();
      return sendJson(res, 200, { ok: true, ...result, state: buildState(fresh, { hasKey: await hasApiKey() }) });
    }

    if (pathname === "/api/config" && req.method === "POST") {
      const body = await readBody(req);
      await mkdir(join(rootDir, "data"), { recursive: true });
      let cfg = {};
      if (existsSync(CONFIG_PATH)) {
        try { cfg = JSON.parse(await readFile(CONFIG_PATH, "utf8")); } catch { cfg = {}; }
      }
      if (typeof body.tikhubKey === "string") cfg.tikhubKey = body.tikhubKey.trim();
      await writeFile(CONFIG_PATH, JSON.stringify(cfg, null, 2), "utf8");
      return sendJson(res, 200, { ok: true, hasKey: await hasApiKey() });
    }

    if (pathname === "/api/keywords" && req.method === "POST") {
      const body = await readBody(req);
      const list = (Array.isArray(body.keywords) ? body.keywords : [])
        .map(String).map((s) => s.trim()).filter(Boolean).slice(0, 12);
      const store = await ensureSeeded();
      store.meta.keywords = list.length ? list : DEFAULT_KEYWORDS;
      await saveStore(store);
      return sendJson(res, 200, { ok: true, keywords: store.meta.keywords });
    }

    if (pathname === "/api/notes" && req.method === "POST") {
      const body = await readBody(req);
      const store = await ensureSeeded();
      const now = new Date().toISOString();
      const note = {
        id: `manual-${Date.now()}`,
        title: String(body.title || "").trim() || "未命名笔记",
        desc: String(body.desc || "").trim(),
        author: String(body.author || "").trim() || "手动录入",
        avatar: "",
        cover: "",
        type: body.type === "video" ? "video" : "normal",
        liked: parseCount(body.liked),
        collected: parseCount(body.collected),
        comment: parseCount(body.comment),
        share: parseCount(body.share),
        keyword: String(body.keyword || "手动").trim(),
        url: String(body.url || "").trim(),
        collectedAt: now,
        updatedAt: now,
        source: "manual",
        snapshots: [],
      };
      store.notes.push(note);
      await saveStore(store);
      return sendJson(res, 200, { ok: true, note: decorate(note) });
    }

    const delMatch = pathname.match(/^\/api\/notes\/(.+)$/);
    if (delMatch && req.method === "DELETE") {
      const id = decodeURIComponent(delMatch[1]);
      const store = await ensureSeeded();
      const before = store.notes.length;
      store.notes = store.notes.filter((n) => n.id !== id);
      await saveStore(store);
      return sendJson(res, 200, { ok: true, removed: before - store.notes.length });
    }

    if (pathname === "/api/reset-demo" && req.method === "POST") {
      const store = await loadStore();
      store.notes = demoNotes();
      store.searchDemand = demoSuggestions();
      store.scripts = demoScripts();
      store.meta.source = "demo";
      await saveStore(store);
      return sendJson(res, 200, { ok: true });
    }

    if (pathname.startsWith("/api/")) {
      return sendJson(res, 404, { ok: false, error: "接口不存在" });
    }

    return serveStatic(req, res, pathname);
  } catch (err) {
    console.error("[server]", err);
    return sendJson(res, 500, { ok: false, error: err.message });
  }
});

await ensureSeeded();
server.listen(PORT, "127.0.0.1", () => {
  console.log(`小红书爆款工作台已启动 → http://127.0.0.1:${PORT}`);
  console.log(`数据目录: ${join(rootDir, "data")}`);
});
