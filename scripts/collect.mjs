#!/usr/bin/env node
/**
 * 命令行采集
 *
 * 用途：
 *   1. 不想开网页时，定时任务里跑一次（launchd / cron）
 *   2. GitHub Actions 每天自动采集，把结果提交回仓库 → Pages 自动更新
 *
 * 用法：
 *   node scripts/collect.mjs                  # 用 store.json 里的关键词
 *   node scripts/collect.mjs 露营装备 咖啡    # 临时指定关键词
 *   TIKHUB_API_KEY=xxx node scripts/collect.mjs
 */

import { loadStore } from "../lib/store.js";
import { getApiKey } from "../lib/collector.js";
import { runCollect } from "../lib/run-collect.js";

const keywords = process.argv.slice(2).filter((a) => !a.startsWith("-")).map((s) => s.trim()).filter(Boolean);

if (!(await getApiKey())) {
  console.log("未配置 TikHub API Key，跳过采集。");
  console.log("方式一：在网页「任务设置」里填入");
  console.log("方式二：设置环境变量 TIKHUB_API_KEY");
  process.exit(0);
}

const store = await loadStore();
const list = keywords.length ? keywords : store.meta.keywords;

if (!list.length) {
  console.log("没有关键词可采，先在网页里加几个。");
  process.exit(0);
}

console.log(`开始采集：${list.join("、")}`);
const t0 = Date.now();
const res = await runCollect(list);

console.log(`\n完成 · 新增 ${res.added} 条 · 更新 ${res.updated} 条 · 库内共 ${res.total} 条`);
console.log(`耗时 ${((Date.now() - t0) / 1000).toFixed(1)}s`);

if (res.errors.length) {
  console.log(`\n有 ${res.errors.length} 个关键词失败：`);
  for (const e of res.errors.slice(0, 5)) {
    console.log(`  · ${e.keyword}: ${e.error}`);
  }
  // 采集全挂时用非零退出码，让 CI 能发现问题
  if (!res.added && !res.updated) process.exit(1);
}
