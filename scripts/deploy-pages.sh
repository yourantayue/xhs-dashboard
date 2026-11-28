#!/bin/bash
#
# 一键发布到 GitHub Pages（不走 Actions 的备用方案）
#
#   ./scripts/deploy-pages.sh
#   GH_REPO=git@github.com:me/my-dashboard.git ./scripts/deploy-pages.sh
#
# 做的事：
#   1. 导出静态快照到 dist/
#   2. 在 dist/ 里建一个干净的 gh-pages 分支
#   3. 强推上去，并尝试自动开启 Pages
#
# 注意：gh-pages 分支只含编译产物，源码仍在 main 分支。

set -euo pipefail
cd "$(dirname "$0")/.."

if ! command -v node >/dev/null 2>&1; then
  echo "需要 Node.js 20+，先装：https://nodejs.org"
  exit 1
fi

echo ""
echo "1/4  导出静态快照"
node scripts/build-static.mjs

ROOT=$(pwd)
REPO="${GH_REPO:-}"

# 优先用项目自己的 origin
if [ -z "$REPO" ] && git rev-parse --git-dir >/dev/null 2>&1; then
  REPO=$(git remote get-url origin 2>/dev/null || true)
fi

# 没有远端：有 gh 就建仓，没有就让用户粘贴地址
if [ -z "$REPO" ]; then
  NAME=$(basename "$ROOT")
  if command -v gh >/dev/null 2>&1; then
    echo ""
    echo "2/4  本地还没有远端仓库，将创建公开仓库 $NAME 并推送源码"
    read -r -p "     回车继续（Ctrl+C 取消）… " _
    git init -q 2>/dev/null || true
    git add -A
    git -c user.name="${GIT_AUTHOR_NAME:-dashboard}" -c user.email="${GIT_AUTHOR_EMAIL:-dashboard@local}" \
      commit -q -m "init: 小红书爆款工作台" 2>/dev/null || true
    gh repo create "$NAME" --public --source=. --remote=origin --push
    REPO=$(git remote get-url origin)
  else
    echo ""
    echo "2/4  还没有远端仓库。先在 GitHub 网页建一个空仓库（不要勾 README），"
    echo "     然后把地址粘到这里（回车跳过则退出）："
    echo "     例：git@github.com:你的用户名/$NAME.git"
    read -r REPO || true
    if [ -z "${REPO:-}" ]; then
      echo ""
      echo "已取消。也可以装 gh 让脚本自动建仓：brew install gh && gh auth login"
      exit 1
    fi
    git init -q 2>/dev/null || true
    git add -A
    git -c user.name="${GIT_AUTHOR_NAME:-dashboard}" -c user.email="${GIT_AUTHOR_EMAIL:-dashboard@local}" \
      commit -q -m "init: 小红书爆款工作台" 2>/dev/null || true
    git branch -M main
    git remote add origin "$REPO" 2>/dev/null || git remote set-url origin "$REPO"
    if ! git push -u origin main; then
      echo ""
      echo "推送源码失败，检查仓库地址和权限后重跑。"
      exit 1
    fi
  fi
fi

echo ""
echo "3/4  推送到 gh-pages"
cd dist
rm -rf .git
git init -q -b gh-pages
git add -A
git -c user.name="${GIT_AUTHOR_NAME:-dashboard}" -c user.email="${GIT_AUTHOR_EMAIL:-dashboard@local}" \
  commit -q -m "deploy: $(date '+%Y-%m-%d %H:%M:%S')"

if ! git push -f "$REPO" HEAD:gh-pages; then
  echo ""
  echo "推送失败，多半是认证问题。试一下："
  echo "  gh auth setup-git        # 用 gh 的凭据接管 git"
  echo "  或在 GitHub 建 Personal Access Token 当密码用"
  exit 1
fi
cd "$ROOT"

echo ""
echo "4/4  开启 GitHub Pages"
if command -v gh >/dev/null 2>&1; then
  SLUG=$(gh repo view --json nameWithOwner -q .nameWithOwner 2>/dev/null || true)
  if [ -n "$SLUG" ]; then
    gh api -X POST "repos/$SLUG/pages" \
      -f "source[branch]=gh-pages" -f "source[path]=/" >/dev/null 2>&1 ||
    gh api -X PUT "repos/$SLUG/pages" \
      -f "source[branch]=gh-pages" -f "source[path]=/" >/dev/null 2>&1 || true

    URL=$(gh api "repos/$SLUG/pages" -q .html_url 2>/dev/null || true)
    echo ""
    if [ -n "$URL" ]; then
      echo "已上线 → $URL"
      echo "（首次部署要等 1-2 分钟；如果 404，去 Settings → Pages 确认分支是 gh-pages）"
      open "$URL" 2>/dev/null || true
    else
      echo "已推送。去仓库 Settings → Pages，Source 选「Deploy from a branch」+ gh-pages/(root)"
    fi
  fi
else
  echo "已推送。去仓库 Settings → Pages，Source 选「Deploy from a branch」+ gh-pages/(root)"
fi

echo ""
