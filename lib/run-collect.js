/**
 * 采集主流程
 *
 * 网页上的「立即采集」和 scripts/collect.mjs（命令行 / GitHub Actions 定时任务）
 * 共用这一个实现，保证两种触发方式写进 store.json 的结果一致。
 */

import { loadStore, saveStore } from "./store.js";
import { collectByKeyword, fetchSuggestions } from "./collector.js";
import { passesRules } from "./scorer.js";

export async function runCollect(keywords) {
  const store = await loadStore();
  const startedAt = new Date().toISOString();
  const errors = [];
  const incoming = [];

  for (const kw of keywords.slice(0, 8)) {
    try {
      const notes = await collectByKeyword(kw);
      incoming.push(...notes);
    } catch (err) {
      errors.push({ keyword: kw, error: err.message, code: err.code || "ERR" });
      if (err.code === "NO_KEY" || err.code === "BAD_KEY") break;
    }
  }

  const nowIso = new Date().toISOString();
  let added = 0;
  let updated = 0;
  const byId = new Map(store.notes.map((n) => [n.id, n]));

  for (const raw of incoming) {
    if (!passesRules(raw)) continue;
    const existing = byId.get(raw.id);
    if (existing) {
      existing.liked = raw.liked;
      existing.collected = raw.collected;
      existing.comment = raw.comment;
      existing.share = raw.share;
      existing.updatedAt = nowIso;
      existing.snapshots = Array.isArray(existing.snapshots) ? existing.snapshots : [];
      existing.snapshots.push({
        at: nowIso,
        liked: raw.liked,
        collected: raw.collected,
        comment: raw.comment,
      });
      if (existing.snapshots.length > 30) existing.snapshots = existing.snapshots.slice(-30);
      updated += 1;
    } else {
      const note = {
        ...raw,
        collectedAt: nowIso,
        updatedAt: nowIso,
        snapshots: [{ at: nowIso, liked: raw.liked, collected: raw.collected, comment: raw.comment }],
      };
      store.notes.push(note);
      byId.set(note.id, note);
      added += 1;
    }
  }

  // 搜索联想词
  for (const kw of keywords.slice(0, 3)) {
    try {
      const list = await fetchSuggestions(kw);
      if (list.length) {
        const hit = store.searchDemand.find((d) => d.keyword === kw);
        if (hit) {
          hit.suggestions = list;
          hit.updatedAt = nowIso;
        } else {
          store.searchDemand.push({ keyword: kw, suggestions: list, updatedAt: nowIso });
        }
      }
    } catch (err) {
      errors.push({ keyword: `${kw}（联想词）`, error: err.message });
    }
  }

  if (added > 0 || updated > 0) {
    store.meta.source = "tikhub";
    store.meta.lastRunStatus = "ok";
  } else if (errors.length) {
    store.meta.lastRunStatus = errors[0].code === "NO_KEY" ? "no-key" : "error";
  }

  store.meta.lastRun = nowIso;
  store.meta.lastRunAdded = added;
  store.meta.lastRunUpdated = updated;
  store.runs = Array.isArray(store.runs) ? store.runs : [];
  store.runs.push({ at: nowIso, keywords, added, updated, errors: errors.length, ms: Date.now() - Date.parse(startedAt) });
  if (store.runs.length > 40) store.runs = store.runs.slice(-40);

  await saveStore(store);
  return { added, updated, errors, total: store.notes.length };
}
