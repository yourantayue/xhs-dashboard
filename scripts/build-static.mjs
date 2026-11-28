#!/usr/bin/env node
/**
 * 导出静态快照 → dist/
 *
 * GitHub Pages、Vercel、Cloudflare Pages、对象存储、甚至直接双击 dist/index.html
 * 都能打开。导出的页面是只读的：数据在构建时被内联进 HTML，不再请求 /api。
 *
 * 用法：
 *   npm run build:static
 *   node scripts/build-static.mjs
 */

import { mkdir, rm, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { loadStore, rootDir } from "../lib/store.js";
import { buildState } from "../lib/state.js";
import { demoNotes, demoSuggestions, demoScripts } from "../lib/demo.js";

const PUBLIC_DIR = join(rootDir, "public");
const DIST_DIR = join(rootDir, "dist");
const BUILD_AT = new Date().toISOString();

function log(msg) {
  console.log(`  ${msg}`);
}

function inlineJson(value) {
  // </script> 会截断内联脚本，其次是 U+2028/2029 在部分环境里是非法换行
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

async function main() {
  console.log("\n导出静态快照…\n");

  const store = await loadStore();

  // 空库时用示例数据兜底，避免导出一个空白页面（不写回 store.json）
  if (!store.notes || store.notes.length === 0) {
    store.notes = demoNotes();
    store.searchDemand = demoSuggestions();
    store.scripts = demoScripts();
    store.meta = { ...store.meta, source: "demo" };
    log("库内无数据，本次使用示例数据导出");
  }

  const state = buildState(store, { hasKey: false });

  await rm(DIST_DIR, { recursive: true, force: true });
  await mkdir(DIST_DIR, { recursive: true });

  // 1. 静态资源原样复制
  const css = await readFile(join(PUBLIC_DIR, "styles.css"), "utf8");
  const js = await readFile(join(PUBLIC_DIR, "app.js"), "utf8");
  await writeFile(join(DIST_DIR, "styles.css"), css, "utf8");
  await writeFile(join(DIST_DIR, "app.js"), js, "utf8");

  // 2. index.html：绝对路径改相对路径 + 注入数据快照
  let html = await readFile(join(PUBLIC_DIR, "index.html"), "utf8");

  const bootScript = [
    "<script>",
    `window.__STATIC_BUILT_AT__ = ${inlineJson(BUILD_AT)};`,
    `window.__STATIC_DATA__ = ${inlineJson(state)};`,
    "</script>",
    '<script src="./app.js"></script>',
  ].join("");

  if (!html.includes('href="/styles.css"') || !html.includes('<script src="/app.js"></script>')) {
    throw new Error("index.html 结构变化：找不到 /styles.css 或 /app.js 引用，请同步修改构建脚本");
  }

  html = html
    .replace('href="/styles.css"', 'href="./styles.css"')
    .replace('<script src="/app.js"></script>', bootScript)
    .replace("<title>", '<!-- 由 scripts/build-static.mjs 生成，请勿直接编辑 -->\n<title>');

  await writeFile(join(DIST_DIR, "index.html"), html, "utf8");

  // 3. 纯数据文件：方便别的页面 fetch，也方便一眼核对导出了什么
  await writeFile(join(DIST_DIR, "data.json"), JSON.stringify(state, null, 2), "utf8");

  // 4. 关掉 Jekyll，避免 GitHub Pages 处理下划线开头的文件
  await writeFile(join(DIST_DIR, ".nojekyll"), "", "utf8");

  const kb = (Buffer.byteLength(html) / 1024).toFixed(0);
  console.log(`\n完成 → ${DIST_DIR}`);
  log(`笔记 ${state.stats.total} 条 · 爆款 ${state.stats.viral} 条 · 关键词 ${state.stats.keywordCount} 个`);
  log(`index.html ${kb} KB（数据已内联，无需服务器）`);
  log(`构建时间 ${BUILD_AT}`);
  console.log("\n预览：open dist/index.html   或   npx serve dist\n");
}

main().catch((err) => {
  console.error("\n导出失败:", err.message, "\n");
  process.exit(1);
});
