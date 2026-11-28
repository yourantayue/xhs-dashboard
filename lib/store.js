import { readFile, writeFile, rename, mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DATA_DIR = join(ROOT, "data");
const STORE_PATH = join(DATA_DIR, "store.json");

export const DEFAULT_KEYWORDS = [
  "小红书运营",
  "小红书起号",
  "小红书爆款",
  "小红书涨粉",
  "小红书变现",
  "小红书选题",
];

function emptyStore() {
  return {
    meta: {
      lastRun: null,
      lastRunStatus: "never",
      keywords: [...DEFAULT_KEYWORDS],
      source: "demo",
      version: 1,
    },
    notes: [],
    searchDemand: [],
    scripts: { titles: [], hooks: [], sellingPoints: [] },
    runs: [],
  };
}

let cache = null;
let writeChain = Promise.resolve();

export async function loadStore() {
  if (cache) return cache;
  try {
    if (!existsSync(STORE_PATH)) {
      cache = emptyStore();
      await saveStore(cache);
      return cache;
    }
    const raw = await readFile(STORE_PATH, "utf8");
    const parsed = JSON.parse(raw);
    cache = { ...emptyStore(), ...parsed };
    cache.meta = { ...emptyStore().meta, ...(parsed.meta || {}) };
    return cache;
  } catch (err) {
    console.error("[store] 读取失败，使用空数据:", err.message);
    cache = emptyStore();
    return cache;
  }
}

export function saveStore(store) {
  cache = store;
  writeChain = writeChain.then(async () => {
    await mkdir(DATA_DIR, { recursive: true });
    const tmp = join(DATA_DIR, `.store.${Date.now()}.tmp`);
    await writeFile(tmp, JSON.stringify(store, null, 2), "utf8");
    await rename(tmp, STORE_PATH);
  }).catch((err) => {
    console.error("[store] 写入失败:", err.message);
  });
  return writeChain;
}

export const storePath = STORE_PATH;
export const rootDir = ROOT;
