const state = {
  data: null,
  type: "all",
  sort: "score",
  q: "",
};

/**
 * 静态模式：构建脚本会把数据快照注入到 window.__STATIC_DATA__。
 * 存在快照时不请求 /api，所有写操作隐藏 —— 供 GitHub Pages 这类纯静态托管使用。
 */
const SNAPSHOT = window.__STATIC_DATA__ || null;
const STATIC = !!SNAPSHOT;

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));

function esc(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function fmt(n) {
  if (!n && n !== 0) return "0";
  if (n >= 1e8) return (n / 1e8).toFixed(1).replace(/\.0$/, "") + "亿";
  if (n >= 1e4) return (n / 1e4).toFixed(1).replace(/\.0$/, "") + "万";
  return String(n);
}

function timeAgo(iso) {
  if (!iso) return "—";
  const diff = Date.now() - new Date(iso).getTime();
  if (Number.isNaN(diff)) return "—";
  const m = Math.floor(diff / 60000);
  if (m < 1) return "刚刚";
  if (m < 60) return `${m} 分钟前`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} 小时前`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d} 天前`;
  return new Date(iso).toLocaleDateString("zh-CN");
}

let toastTimer = null;
function toast(msg) {
  const el = $("#toast");
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 2600);
}

async function api(path, opts = {}) {
  if (STATIC) throw new Error("静态快照版不支持写操作，请在本地工作台操作");
  const res = await fetch(path, {
    headers: { "Content-Type": "application/json" },
    ...opts,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || `请求失败 ${res.status}`);
  return json;
}

/* ---------------- 静态模式适配 ---------------- */

function applyStaticMode() {
  if (!STATIC) return;
  document.body.classList.add("static-mode");

  // 所有会产生写入的控件直接隐藏
  const writeIds = ["#btnDemo", "#btnCollect", "#btnCollect2", "#btnSaveKey", "#btnAddKw", "#btnOpenAdd"];
  writeIds.forEach((sel) => {
    const el = $(sel);
    if (el) el.style.display = "none";
  });
  const kwInput = $("#kwInput");
  if (kwInput) kwInput.closest(".kw-add-row")?.style.setProperty("display", "none");

  // Key 输入、手动录入这两张卡片在静态版完全没意义，整块拿掉
  ["#keyInput", "#btnOpenAdd"].forEach((sel) => {
    const el = $(sel);
    if (el) el.closest(".card")?.style.setProperty("display", "none");
  });

  const kwSub = $("#kwSub");
  if (kwSub) kwSub.textContent = "这些是采集时使用的关键词。要改就在本地工作台改，重新导出后这里会跟着变。";

  // 顶部提示条：时间口径跟右上角徽章保持一致，都用「数据采集时间」，
  // 避免出现「构建 1 分钟前 / 数据 10 小时前」两个数字打架。
  const dataAt = state.data?.meta?.lastRun;
  const bar = document.createElement("div");
  bar.className = "static-bar";
  bar.innerHTML = `
    <span class="static-dot"></span>
    <span>只读快照 · ${dataAt ? "数据更新于 " + esc(timeAgo(dataAt)) : "示例数据"}</span>
    <span class="static-sep"></span>
    <span class="static-note">采集、删除、改关键词请在本地工作台操作，更新后重新导出即可</span>`;
  document.body.insertBefore(bar, document.body.firstChild);
}


/* ---------------- 渲染 ---------------- */

function renderKpi() {
  const { stats, meta } = state.data;
  $("#kpiToday").innerHTML = `${stats.todayCount}<small>条</small>`;
  $("#kpiViral").innerHTML = `${stats.viral}<small>条</small>`;
  $("#kpiKw").innerHTML = `${stats.keywordCount}<small>个</small>`;
  $("#kpiAvg").textContent = stats.avgScore || 0;
  $("#kpiAvgNote").textContent = `库存 ${stats.total} 条笔记 · 累计赞 ${fmt(stats.totalLiked)}`;

  const dot = $("#sourceDot");
  const txt = $("#sourceText");
  dot.className = "dot";
  if (STATIC) {
    dot.classList.add(meta.source === "tikhub" ? "live" : "demo");
    txt.textContent = `快照 · ${meta.lastRun ? timeAgo(meta.lastRun) : "示例数据"}`;
  } else if (meta.source === "tikhub") {
    dot.classList.add("live");
    txt.textContent = `实时数据 · ${timeAgo(meta.lastRun)}`;
  } else if (meta.hasKey) {
    dot.classList.add("demo");
    txt.textContent = "已配置 Key · 待采集";
  } else {
    dot.classList.add("demo");
    txt.textContent = "示例数据 · 未配置 Key";
  }
}

function visibleNotes() {
  let list = [...(state.data.notes || [])];
  if (state.type !== "all") list = list.filter((n) => n.type === state.type);
  if (state.q) {
    const q = state.q.toLowerCase();
    list = list.filter((n) =>
      `${n.title} ${n.desc} ${n.author} ${n.keyword}`.toLowerCase().includes(q)
    );
  }
  const key = { score: "score", liked: "liked", time: "collectedAt", velocity: "velocity" }[state.sort];
  list.sort((a, b) => {
    if (key === "collectedAt") return new Date(b.collectedAt) - new Date(a.collectedAt);
    return (b[key] || 0) - (a[key] || 0);
  });
  return list;
}

function noteCard(n) {
  const initial = (n.title || "?").trim().charAt(0);
  const cover = n.cover
    ? `<img src="${esc(n.cover)}" alt="" loading="lazy" onerror="this.style.display='none'">`
    : `<span>${esc(initial)}</span>`;
  const videoTag = n.type === "video" ? `<span class="tag video">视频</span>` : "";
  return `
  <article class="note">
    <div class="note-cover">${cover}</div>
    <div class="note-body">
      <div class="note-title">${esc(n.title || "（无标题）")}</div>
      ${n.desc ? `<div class="note-desc">${esc(n.desc)}</div>` : ""}
      <div class="note-meta">
        ${n.keyword ? `<span class="tag kw">${esc(n.keyword)}</span>` : ""}
        ${videoTag}
        ${n.author ? `<span class="tag">${esc(n.author)}</span>` : ""}
      </div>
      <div class="note-foot">
        <span class="stat">赞 ${fmt(n.liked)}</span>
        <span class="stat">藏 ${fmt(n.collected)}</span>
        <span class="stat">评 ${fmt(n.comment)}</span>
        <span class="score ${n.tone}">${n.score}<span class="grade-badge ${n.tone}">${n.grade}</span></span>
      </div>
    </div>
    <div class="note-actions">
      <button class="btn sm" data-open="${esc(n.url || "")}" ${n.url ? "" : "disabled"}>打开原帖</button>
      ${STATIC ? "" : `<button class="btn sm" data-del="${esc(n.id)}">删除</button>`}
    </div>
  </article>`;
}

function renderNotes() {
  const list = visibleNotes();
  const grid = $("#notesGrid");
  const empty = $("#notesEmpty");
  if (!list.length) {
    grid.innerHTML = "";
    empty.style.display = "block";
    return;
  }
  empty.style.display = "none";
  grid.innerHTML = list.map(noteCard).join("");
}

function renderDemand() {
  const list = state.data.searchDemand || [];
  const box = $("#demandList");
  if (!list.length) {
    box.innerHTML = `<div style="font-size:13px;color:var(--text-3)">采集后这里会显示核心词的搜索联想词。</div>`;
    return;
  }
  box.innerHTML = list
    .map(
      (d) => `
    <div class="demand-item">
      <div class="demand-kw">${esc(d.keyword)}</div>
      <div class="demand-words">${(d.suggestions || []).map((s) => `<span>${esc(s)}</span>`).join("")}</div>
    </div>`
    )
    .join("");
}

function renderScripts() {
  const s = state.data.scripts || {};
  const cols = [
    { title: "标题句式", items: s.titles || [] },
    { title: "开头钩子", items: s.hooks || [] },
    { title: "卖点表达", items: s.sellingPoints || [] },
  ];
  $("#scriptCols").innerHTML = cols
    .map(
      (c) => `
    <div class="script-col">
      <h3>${esc(c.title)}</h3>
      ${c.items.length ? `<ol>${c.items.map((x) => `<li>${esc(x)}</li>`).join("")}</ol>` : `<div style="font-size:12px;color:var(--text-3)">暂无</div>`}
    </div>`
    )
    .join("");
}

function renderRuns() {
  const runs = state.data.runs || [];
  const body = $("#runsBody");
  if (!runs.length) {
    body.innerHTML = `<tr><td colspan="6" style="color:var(--text-3);padding:20px 10px">还没有采集记录</td></tr>`;
    return;
  }
  body.innerHTML = runs
    .map(
      (r) => `
    <tr>
      <td>${new Date(r.at).toLocaleString("zh-CN", { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })}</td>
      <td>${esc((r.keywords || []).join("、"))}</td>
      <td class="num">${r.added}</td>
      <td class="num">${r.updated}</td>
      <td class="num">${r.errors || 0}</td>
      <td class="num">${r.ms ? (r.ms / 1000).toFixed(1) + "s" : "—"}</td>
    </tr>`
    )
    .join("");
}

function renderSettings() {
  const kws = state.data.meta.keywords || [];
  $("#kwList").innerHTML = kws
    .map(
      (k) =>
        `<span class="kw-tag">${esc(k)}${STATIC ? "" : `<button data-rmkw="${esc(k)}" title="移除">×</button>`}</span>`
    )
    .join("");
  const hasKey = state.data.meta.hasKey;
  if (STATIC) {
    $("#keyHint").textContent = "静态版不访问 Key，采集请在本地工作台运行后再导出";
  } else {
    $("#keyHint").textContent = hasKey
      ? "已配置 Key，点「立即采集」即可抓真实数据"
      : "尚未配置，当前展示的是示例数据";
  }
}

function renderAll() {
  renderKpi();
  renderNotes();
  renderDemand();
  renderScripts();
  renderRuns();
  renderSettings();
}

/* ---------------- 数据加载 ---------------- */

async function loadState() {
  try {
    if (STATIC) {
      state.data = SNAPSHOT;
      applyStaticMode();
      renderAll();
      return;
    }
    state.data = await api("/api/state");
    renderAll();
  } catch (err) {
    toast("加载失败：" + err.message);
  }
}

async function collect() {
  const btns = [$("#btnCollect"), $("#btnCollect2")].filter(Boolean);
  btns.forEach((b) => (b.disabled = true));
  const original = $("#btnCollect").textContent;
  $("#btnCollect").textContent = "采集中…";
  try {
    const res = await api("/api/collect", { method: "POST", body: JSON.stringify({}) });
    state.data = res.state;
    renderAll();
    if (res.added || res.updated) {
      toast(`采集完成：新增 ${res.added} 条，更新 ${res.updated} 条`);
    } else if (res.errors && res.errors.length) {
      const e = res.errors[0];
      toast(e.code === "NO_KEY" ? "还没配置 TikHub API Key，请先到「任务设置」填写" : `采集失败：${e.error}`);
    } else {
      toast("没有新的笔记，可能关键词太窄");
    }
  } catch (err) {
    toast("采集失败：" + err.message);
  } finally {
    btns.forEach((b) => (b.disabled = false));
    $("#btnCollect").textContent = original;
  }
}

/* ---------------- 事件 ---------------- */

$$(".tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    $$(".tab").forEach((t) => t.classList.remove("on"));
    $$(".panel").forEach((p) => p.classList.remove("on"));
    tab.classList.add("on");
    $("#panel-" + tab.dataset.panel).classList.add("on");
    // file:// 下 replaceState 会抛 SecurityError，忽略即可
    try {
      history.replaceState(null, "", `?tab=${tab.dataset.panel}`);
    } catch {
      /* 本地双击打开时正常现象 */
    }
  });
});

// 支持 ?tab=demand 直接打开指定面板
const initialTab = new URLSearchParams(location.search).get("tab");
if (initialTab) {
  const target = document.querySelector(`.tab[data-panel="${initialTab}"]`);
  if (target) target.click();
}

$("#typeFilter").addEventListener("click", (e) => {
  const btn = e.target.closest(".chip");
  if (!btn) return;
  $$("#typeFilter .chip").forEach((c) => c.classList.remove("on"));
  btn.classList.add("on");
  state.type = btn.dataset.type;
  renderNotes();
});

$("#sortFilter").addEventListener("click", (e) => {
  const btn = e.target.closest(".chip");
  if (!btn) return;
  $$("#sortFilter .chip").forEach((c) => c.classList.remove("on"));
  btn.classList.add("on");
  state.sort = btn.dataset.sort;
  renderNotes();
});

let searchTimer = null;
$("#searchInput").addEventListener("input", (e) => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    state.q = e.target.value.trim();
    renderNotes();
  }, 180);
});

$("#notesGrid").addEventListener("click", async (e) => {
  const openBtn = e.target.closest("[data-open]");
  if (openBtn) {
    const url = openBtn.dataset.open;
    if (url) window.open(url, "_blank", "noopener");
    return;
  }
  const delBtn = e.target.closest("[data-del]");
  if (delBtn) {
    const id = delBtn.dataset.del;
    if (!confirm("确定删除这条笔记？")) return;
    try {
      await api(`/api/notes/${encodeURIComponent(id)}`, { method: "DELETE" });
      state.data.notes = state.data.notes.filter((n) => n.id !== id);
      renderAll();
      toast("已删除");
    } catch (err) {
      toast("删除失败：" + err.message);
    }
  }
});

$("#btnCollect").addEventListener("click", collect);
$("#btnCollect2")?.addEventListener("click", collect);

$("#btnDemo").addEventListener("click", async () => {
  if (!confirm("用示例数据覆盖当前笔记库？")) return;
  try {
    await api("/api/reset-demo", { method: "POST" });
    await loadState();
    toast("已恢复示例数据");
  } catch (err) {
    toast("操作失败：" + err.message);
  }
});

$("#kwList").addEventListener("click", async (e) => {
  const btn = e.target.closest("[data-rmkw]");
  if (!btn) return;
  const kw = btn.dataset.rmkw;
  const kws = state.data.meta.keywords.filter((k) => k !== kw);
  await saveKeywords(kws);
});

async function saveKeywords(list) {
  try {
    const res = await api("/api/keywords", { method: "POST", body: JSON.stringify({ keywords: list }) });
    state.data.meta.keywords = res.keywords;
    renderAll();
    toast("关键词已保存");
  } catch (err) {
    toast("保存失败：" + err.message);
  }
}

$("#btnAddKw").addEventListener("click", () => {
  const input = $("#kwInput");
  const v = input.value.trim();
  if (!v) return;
  if (state.data.meta.keywords.includes(v)) return toast("这个词已经在列表里了");
  saveKeywords([...state.data.meta.keywords, v]);
  input.value = "";
});

$("#kwInput").addEventListener("keydown", (e) => {
  if (e.key === "Enter") $("#btnAddKw").click();
});

$("#btnSaveKey").addEventListener("click", async () => {
  const key = $("#keyInput").value.trim();
  if (!key) return toast("请先填入 Key");
  try {
    const res = await api("/api/config", { method: "POST", body: JSON.stringify({ tikhubKey: key }) });
    state.data.meta.hasKey = res.hasKey;
    $("#keyInput").value = "";
    renderAll();
    toast("Key 已保存到本机");
  } catch (err) {
    toast("保存失败：" + err.message);
  }
});

$("#btnOpenAdd").addEventListener("click", () => $("#modalMask").classList.add("show"));
$("#btnCancelAdd").addEventListener("click", () => $("#modalMask").classList.remove("show"));
$("#modalMask").addEventListener("click", (e) => {
  if (e.target.id === "modalMask") $("#modalMask").classList.remove("show");
});

$("#btnSubmitAdd").addEventListener("click", async () => {
  const payload = {
    title: $("#addTitle").value.trim(),
    author: $("#addAuthor").value.trim(),
    keyword: $("#addKeyword").value.trim(),
    liked: $("#addLiked").value.trim(),
    collected: $("#addCollected").value.trim(),
    url: $("#addUrl").value.trim(),
  };
  if (!payload.title) return toast("标题必填");
  try {
    await api("/api/notes", { method: "POST", body: JSON.stringify(payload) });
    $("#modalMask").classList.remove("show");
    ["#addTitle", "#addAuthor", "#addKeyword", "#addLiked", "#addCollected", "#addUrl"].forEach(
      (s) => ($(s).value = "")
    );
    await loadState();
    toast("已添加");
  } catch (err) {
    toast("添加失败：" + err.message);
  }
});

loadState();
