/**
 * 小红书数据采集适配层
 *
 * 目前实现 TikHub 适配器（https://api.tikhub.io）。
 * 换数据源时只需要实现 collectByKeyword / fetchSuggestions 两个函数，
 * 上层（server.js）不用改。
 */

import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { rootDir } from "./store.js";

const API_ROOT = "https://api.tikhub.io";
const CONFIG_PATH = join(rootDir, "data", "config.json");

/** Key 优先级：环境变量 > data/config.json > macOS 钥匙串 */
export async function getApiKey() {
  if (process.env.TIKHUB_API_KEY) return process.env.TIKHUB_API_KEY.trim();
  try {
    if (existsSync(CONFIG_PATH)) {
      const cfg = JSON.parse(await readFile(CONFIG_PATH, "utf8"));
      if (cfg.tikhubKey) return String(cfg.tikhubKey).trim();
    }
  } catch {
    /* 配置损坏则忽略 */
  }
  return null;
}

export async function hasApiKey() {
  return Boolean(await getApiKey());
}

/** 解析 "1.2万" "10万+" "3456" 这类计数 */
export function parseCount(v) {
  if (typeof v === "number") return Number.isFinite(v) ? Math.round(v) : 0;
  if (!v) return 0;
  const s = String(v).replace(/[,+\s]/g, "");
  const m = s.match(/([\d.]+)\s*(万|亿|w|k|千)?/i);
  if (!m) return 0;
  let n = Number.parseFloat(m[1]);
  if (!Number.isFinite(n)) return 0;
  const unit = (m[2] || "").toLowerCase();
  if (unit === "万" || unit === "w") n *= 1e4;
  else if (unit === "亿") n *= 1e8;
  else if (unit === "千" || unit === "k") n *= 1e3;
  return Math.round(n);
}

/** 递归找出所有含 note_card 的节点，兼容上游结构变动 */
function findNoteCards(node, out = [], depth = 0) {
  if (!node || typeof node !== "object" || depth > 9) return out;
  if (Array.isArray(node)) {
    for (const item of node) findNoteCards(item, out, depth + 1);
    return out;
  }
  if (node.note_card && typeof node.note_card === "object") {
    out.push({ wrapper: node, card: node.note_card });
  }
  for (const key of Object.keys(node)) {
    if (key === "note_card") continue;
    findNoteCards(node[key], out, depth + 1);
  }
  return out;
}

function pick(...vals) {
  for (const v of vals) {
    if (v !== undefined && v !== null && v !== "") return v;
  }
  return "";
}

function normalizeNote({ wrapper, card }, keyword) {
  const info = card.interact_info || card.interactInfo || wrapper.interact_info || {};
  const user = card.user || {};
  const cover = card.cover || {};
  const noteId = pick(wrapper.id, card.note_id, card.noteId, card.id);
  const token = pick(wrapper.xsec_token, card.xsec_token, card.xsecToken);
  const typeRaw = String(pick(card.type, wrapper.model_type, "")).toLowerCase();

  return {
    id: String(noteId || `${keyword}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`),
    title: pick(card.display_title, card.displayTitle, card.title).trim(),
    desc: pick(card.desc, card.description).trim(),
    author: pick(user.nickname, user.nick_name, user.nickName, user.name),
    avatar: pick(user.avatar, user.image),
    cover: pick(cover.url_default, cover.urlDefault, cover.url_pre, cover.urlPre, card.image),
    type: typeRaw.includes("video") ? "video" : "normal",
    liked: parseCount(pick(info.liked_count, info.likedCount, card.liked_count)),
    collected: parseCount(pick(info.collected_count, info.collectedCount, card.collected_count)),
    comment: parseCount(pick(info.comment_count, info.commentCount, card.comment_count)),
    share: parseCount(pick(info.share_count, info.shareCount, card.share_count)),
    keyword,
    xsecToken: token,
    url: noteId
      ? `https://www.xiaohongshu.com/explore/${noteId}${token ? `?xsec_token=${encodeURIComponent(token)}&xsec_source=pc_search` : ""}`
      : "",
  };
}

async function tikhub(path, params = {}) {
  const key = await getApiKey();
  if (!key) {
    const err = new Error("未配置 TikHub API Key");
    err.code = "NO_KEY";
    throw err;
  }
  const qs = new URLSearchParams(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== "")
  );
  const url = `${API_ROOT}${path}${qs.toString() ? `?${qs}` : ""}`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${key}`, Accept: "application/json" },
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    const err = new Error(`TikHub ${res.status}: ${text.slice(0, 200)}`);
    err.code = res.status === 401 || res.status === 403 ? "BAD_KEY" : "UPSTREAM";
    throw err;
  }
  return res.json();
}

/** 按关键词搜索笔记 */
export async function collectByKeyword(keyword, { page = 1, sortType = "popularity_descending", noteType = "不限" } = {}) {
  const json = await tikhub("/api/v1/xiaohongshu/app_v2/search_notes", {
    keyword,
    page,
    sort_type: sortType,
    note_type: noteType,
    ai_mode: 0,
  });
  const cards = findNoteCards(json);
  return cards.map((c) => normalizeNote(c, keyword)).filter((n) => n.title || n.desc);
}

/** 搜索联想词，用于「搜索需求机会」模块 */
export async function fetchSuggestions(keyword) {
  const json = await tikhub("/api/v1/xiaohongshu/web_v3/fetch_search_suggest", { keyword });
  const texts = new Set();
  const walk = (node, depth = 0) => {
    if (!node || typeof node !== "object" || depth > 8) return;
    if (Array.isArray(node)) return node.forEach((x) => walk(x, depth + 1));
    for (const [k, v] of Object.entries(node)) {
      if (typeof v === "string" && /suggest|text|name|title/i.test(k) && v.length < 40 && v !== keyword) {
        texts.add(v.trim());
      } else {
        walk(v, depth + 1);
      }
    }
  };
  walk(json);
  return [...texts].filter(Boolean).slice(0, 12);
}
