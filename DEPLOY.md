# 部署到 GitHub Pages

> 想要"照着点就行"的分步教程（从装 gh 到拿到网址、含每一步该看到什么、报错对照表），
> 看 [部署步骤.md](部署步骤.md)。本文讲的是原理和方案对比。

## 先说清楚一件事

GitHub Pages 是**纯静态托管**：它只把仓库里的文件（HTML / CSS / JS / 图片）通过 CDN 发出去，
没有 Node 进程、不能执行 `server.js`、不能写文件、不能存 Key。

所以这里做了个取舍：

| 能力 | 本地版 `node server.js` | Pages 静态版 |
|---|---|---|
| 看数据、排序、筛选、搜索 | ✅ | ✅ |
| 手机 / 别人打开链接 | ❌ | ✅ |
| 点按钮实时采集 | ✅ | ❌ |
| 删除 / 手动添加 / 改关键词 | ✅ | ❌ |
| 保存 API Key | ✅ | ❌（不该放在公网） |

导出的原理很简单：构建时把 `/api/state` 的结果直接**内联进 HTML**，
前端发现 `window.__STATIC_DATA__` 存在，就不再请求接口，同时隐藏所有写操作按钮。
一份代码，两种运行方式。

导出命令：

```bash
node scripts/build-static.mjs      # 或 npm run build:static
```

产物在 `dist/`，双击 `dist/index.html` 就能看，不需要任何服务器。

---

## 方式一：GitHub Actions 自动部署（推荐）

配置一次，之后每次 push 自动上线，还能顺便定时采集。

### 1. 推到 GitHub

```bash
cd xhs-dashboard
git init
git add -A
git commit -m "init"
gh repo create xhs-dashboard --public --source=. --remote=origin --push
```

没有 `gh` 就在网页上建仓库，然后 `git remote add origin ... && git push -u origin main`。

> 免费版 Pages 要求仓库 public。源码公开没关系——`data/config.json`（你的 Key）
> 已经被 `.gitignore` 排除，不会被提交。

### 2. 打开 Pages

仓库 → **Settings → Pages → Build and deployment → Source** 选 **GitHub Actions**。

（不要选 "Deploy from a branch"，那种方式是给纯静态仓库用的，不会帮你构建。）

### 3. 让 Actions 有权提交数据（可选）

**Settings → Actions → General → Workflow permissions** 选 **Read and write permissions**。
这一步是为了让定时采集把新数据 commit 回仓库。

### 4. 配上 Key（可选）

**Settings → Secrets and variables → Actions → New repository secret**
名字填 `TIKHUB_API_KEY`，值填你的 TikHub token。

不配也能部署，只是每天定时任务会跳过采集，页面一直显示现有数据。

### 5. 触发

- 改代码 push 到 `main` → 自动构建部署
- 想立刻采集一次：**Actions → 构建并部署工作台 → Run workflow**
- 每天北京时间 09:10 自动采集（改 `.github/workflows/pages.yml` 里的 `cron` 可调）

上线地址形如 `https://你的用户名.github.io/xhs-dashboard/`。

---

## 方式二：本地脚本一键推

不想用 Actions，就在本机导出后强推到 `gh-pages` 分支：

```bash
./scripts/deploy-pages.sh
```

脚本会：导出 `dist/` → 在 `dist` 里建一个干净的 `gh-pages` 分支 → 强推 → 尝试自动开启 Pages。

首次需要确认 Pages 来源：**Settings → Pages → Source** 选 **Deploy from a branch**，
分支选 `gh-pages`，目录选 `/ (root)`。

以后想更新，重新跑一次这个脚本即可。

---

## 方式三：纯手动

```bash
npm run build:static
```

把 `dist/` 里的 5 个文件（`index.html`、`app.js`、`styles.css`、`data.json`、`.nojekyll`）
拖到仓库的 `gh-pages` 分支根目录，commit + push。

---

## GitHub Pages 能不能做成"动态"？

严格说：**不能真动态**，因为页面打开后没有任何服务端可以调用。
但下面三条路能让它"看起来是动态的"，或者干脆换掉 Pages。

### 路线 1：GitHub Actions 当"定时后端"（零成本，本方案默认）

```
每天 09:10  GitHub Actions 跑 node scripts/collect.mjs
          → 把 data/store.json 的变化 commit 回仓库
          → 触发 Pages 重新构建
          → 用户打开链接看到的是今天的数据
```

效果上接近动态：每天自动更新，你不用开电脑。
限制：

- 不是实时，最快也就每 5 分钟一次（cron 高峰期还会延迟十几分钟到半小时）
- 只能写进仓库，不能响应用户点击
- 数据更新会留下 git 提交记录（有人觉得是优点，有人觉得吵）

### 路线 2：Pages + 一个外部小后端

页面留在 Pages，采集和存储放到别处，前端 `fetch` 那个接口：

- **Cloudflare Workers + D1/KV**：免费额度够个人用，冷启动快，最贴近"Pages 变动态"
- **Vercel / Netlify Functions**：和 Pages 同类，但自带 Serverless 函数
- **Railway / Render / Fly.io**：能跑完整 Node 进程，把 `server.js` 直接搬上去
- **自己的 VPS**：完全可控，要自己管证书和运维

前端只需把 `public/app.js` 里的 `api()` 改成指向那个后端域名（记得配 CORS）。

### 路线 3：把这套东西换成 Cloudflare Pages

Cloudflare Pages 的 **Functions** 目录就是"同一个项目 + 后端"，免费额度比 GitHub Actions 宽松，
还带 KV 存储。改造量大概是把 `server.js` 的路由拆成 `functions/api/*.js`，
`lib/` 里的逻辑可以整块复用。

> 什么时候值得升级？当你需要"我点一下按钮，别人也立刻看到"或者多人协作时。
> 只是自己每天看数据，路线 1 就够了。

---

## 检查清单

- [ ] `data/config.json` 没有被提交（`git status` 里看不到它）
- [ ] Pages 的 Source 选的是 **GitHub Actions**（方式一）或 **gh-pages 分支**（方式二）
- [ ] 首次部署等 1–2 分钟，期间 404 是正常的
- [ ] 页面左上角出现"只读快照"提示条 = 静态模式生效
- [ ] 想更新数据：本地采集完重跑导出脚本，或等 Actions 定时任务

## 常见问题

**页面空白 / 一直"加载中"**
看浏览器控制台。多半是 `index.html` 里的数据没注入成功——重新跑一次 `build-static.mjs`。

**卡片封面图裂了**
小红书图床有防盗链，从 `github.io` 域名请求会被拒。
图片加载失败时前端会自动隐藏，不影响文字数据。想彻底解决就下载封面存本地。

**首页 404**
仓库名和路径要对上：项目页是 `https://用户名.github.io/仓库名/`。
构建脚本已经把 `/styles.css` 改成了相对路径 `./styles.css`，子路径部署没问题。

**Actions 报 `Permission denied`**
去 **Settings → Actions → General → Workflow permissions** 打开读写权限。
