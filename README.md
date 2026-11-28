# 小红书爆款内容工作台

本机运行的内容情报看板：按关键词采集小红书笔记，计算爆款分，沉淀可复用的话术结构。

零依赖，不需要 `npm install`，Node 20+ 直接跑。

## 启动

**双击 `start.command`** —— 会自动开浏览器，服务在后台跑，关掉终端窗口也不影响。
用完双击 `stop.command` 停止。

命令行方式：

```bash
./start.sh          # 前台运行，能看到日志，Ctrl+C 停止
PORT=5000 ./start.sh
```

或者最原始的：

```bash
node server.js
```

打开 <http://127.0.0.1:4174>

首次启动会自动写入示例数据，页面不会是空的。

## 发布到 GitHub Pages

```bash
npm run build:static     # 导出 dist/，双击 dist/index.html 就能看
./scripts/deploy-pages.sh   # 导出并推到 gh-pages 分支
```

静态版是只读快照：能看、能筛、能搜，不能采集。
仓库里还带了 `.github/workflows/pages.yml`，配一次就能 push 自动部署 + 每天定时采集。

- **保姆级部署步骤**（从装 gh 到拿到网址，含报错对照表）→ [部署步骤.md](部署步骤.md)
- 三种部署方式对比、"Pages 到底能不能动态"的解法 → [DEPLOY.md](DEPLOY.md)

## 接入真实数据

示例数据只是占位。要采真实笔记，需要一个 TikHub API Key：

1. 到 <https://tikhub.io> 注册，拿到 API Token
2. 打开工作台 →「任务设置」→ 填入 Key → 保存
3. 回到「爆款内容库」→ 点「立即采集」

Key 保存在 `data/config.json`，只在本地，不会上传。

也可以用环境变量：

```bash
TIKHUB_API_KEY=你的token node server.js
```

## 目录结构

```
xhs-dashboard/
├── start.command        双击启动（macOS）
├── stop.command         双击停止
├── start.sh             前台启动，看日志用
├── server.js            入口，原生 Node HTTP，无框架
├── lib/
│   ├── store.js         JSON 文件读写（原子写入）
│   ├── collector.js     TikHub 采集适配层
│   ├── scorer.js        爆款分算法 + 过滤规则
│   ├── state.js         组装 /api/state，本地与静态导出共用
│   ├── run-collect.js   采集主流程，网页和命令行共用
│   └── demo.js          首次启动的示例数据
├── public/
│   ├── index.html
│   ├── app.js           前端逻辑，原生 JS（同时支持动态/静态模式）
│   └── styles.css
├── scripts/
│   ├── build-static.mjs 导出静态快照到 dist/
│   ├── collect.mjs      命令行采集
│   └── deploy-pages.sh  导出并推 gh-pages
├── .github/workflows/
│   └── pages.yml        Actions：构建部署 + 每日定时采集
└── data/
    ├── store.json       所有笔记与配置（会提交到仓库）
    └── config.json      API Key（不进 git）
```

## 爆款分怎么算

```
加权互动 = 赞×1 + 藏×3 + 评×5 + 分享×8
爆款分   = log10(1 + 加权互动) / log10(1 + 2000000) × 100
```

用对数是为了压平长尾：100 赞和 10 万赞直接比较没有意义，取对数后差距才可比。收藏/评论权重高于点赞，因为点赞成本低，收藏和评论更能反映内容质量。

校准点：1 万赞 + 3 千收藏这一档约落在 75 分（真实小红书的中上水平）。

分数档位：≥80 爆款 · 65–80 潜力 · 45–65 普通 · <45 低效。

## 改造成自己的行业

**换关键词**：页面「任务设置」里直接改，或改 `lib/store.js` 的 `DEFAULT_KEYWORDS`。

**换过滤规则**：`lib/scorer.js` 里的 `DEFAULT_BLOCK` 是黑名单（默认过滤广告、代运营、加微信这类）。换成你行业不想看的词即可。

**换数据源**：`lib/collector.js` 只要实现 `collectByKeyword(keyword)` 和 `fetchSuggestions(keyword)` 两个函数，返回统一结构，上层不用动：

```js
{
  id, title, desc, author, cover, type: "normal" | "video",
  liked, collected, comment, share, keyword, url, xsecToken
}
```

## 接口

| 方法 | 路径 | 用途 |
|---|---|---|
| GET | `/api/state` | 全部数据 + 统计 |
| POST | `/api/collect` | 触发采集，body 可传 `{keywords:[...]}` |
| POST | `/api/config` | 保存 TikHub Key |
| POST | `/api/keywords` | 更新关键词列表 |
| POST | `/api/notes` | 手动添加一条笔记 |
| DELETE | `/api/notes/:id` | 删除笔记 |
| POST | `/api/reset-demo` | 恢复示例数据 |

## 定时采集

命令行跑一次（不需要开网页）：

```bash
node scripts/collect.mjs                  # 用页面里配好的关键词
node scripts/collect.mjs 露营 咖啡        # 临时换词
TIKHUB_API_KEY=xxx node scripts/collect.mjs
```

挂到本机 cron（每天 10:00）：

```bash
0 10 * * * cd /path/to/xhs-dashboard && /usr/local/bin/node scripts/collect.mjs >> data/cron.log 2>&1
```

想让它在云端每天自动跑、并把结果发布到线上，用仓库自带的
`.github/workflows/pages.yml`（见 [DEPLOY.md](DEPLOY.md)），不用开着电脑。

## 边界

- 采集能力取决于 TikHub 的上游接口，字段和可用性可能随时变化。
- 爆款分是相对指标，用于同一批数据内部排序，不能跨行业直接比较。
- 搜索结果受账号、地域、个性化推荐影响，不代表全平台榜单。
- 采集到的内容仅作分析参考，转载或商用需自行处理版权与合规。
