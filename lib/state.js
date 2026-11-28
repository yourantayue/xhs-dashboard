/**
 * 状态组装
 *
 * 本地服务（server.js 的 /api/state）和静态导出（scripts/build-static.mjs）
 * 都走这里，保证两边算出来的统计口径完全一致。
 */

import { decorate } from "./scorer.js";

function todayKey(d = new Date()) {
  return d.toISOString().slice(0, 10);
}

/**
 * @param {object} store  data/store.json 的内容
 * @param {{hasKey?: boolean}} opts
 */
export function buildState(store, opts = {}) {
  const notes = (store.notes || []).map(decorate);
  const today = todayKey();
  const todayCount = notes.filter((n) => String(n.collectedAt || "").slice(0, 10) === today).length;
  const viral = notes.filter((n) => n.score >= 80).length;
  const totalLiked = notes.reduce((s, n) => s + (n.liked || 0), 0);
  const keywords = (store.meta && store.meta.keywords) || [];

  return {
    meta: { ...(store.meta || {}), hasKey: !!opts.hasKey },
    stats: {
      todayCount,
      viral,
      keywordCount: keywords.length,
      lastRun: (store.meta || {}).lastRun || null,
      total: notes.length,
      totalLiked,
      avgScore: notes.length
        ? Math.round((notes.reduce((s, n) => s + n.score, 0) / notes.length) * 10) / 10
        : 0,
    },
    notes,
    searchDemand: store.searchDemand || [],
    scripts: store.scripts || { titles: [], hooks: [], sellingPoints: [] },
    runs: (store.runs || []).slice(-8).reverse(),
  };
}
