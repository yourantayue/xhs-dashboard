#!/bin/bash
# 双击运行：启动小红书爆款工作台并打开浏览器
# 想改端口：PORT=5000 ./start.command

cd "$(dirname "$0")" || exit 1
PORT="${PORT:-4174}"
URL="http://127.0.0.1:$PORT"
mkdir -p data

# 已经在跑就直接开浏览器
if curl -fsS "$URL/api/health" >/dev/null 2>&1; then
  echo "工作台已经在运行 → $URL"
  open "$URL"
  sleep 0.8
  exit 0
fi

if ! command -v node >/dev/null 2>&1; then
  echo ""
  echo "没找到 Node.js。"
  echo "请先安装：https://nodejs.org（选 LTS），或用 brew install node"
  echo ""
  read -r -p "按回车关闭窗口…" _
  exit 1
fi

NODE_MAJOR=$(node -p "process.versions.node.split('.')[0]")
if [ "$NODE_MAJOR" -lt 20 ]; then
  echo "Node 版本过低（当前 $(node -v)），需要 20 以上。建议装最新的 LTS。"
  read -r -p "按回车关闭窗口…" _
  exit 1
fi

echo "启动中…"
: > data/server.log
nohup node server.js >>data/server.log 2>&1 &
SRV_PID=$!
disown "$SRV_PID" 2>/dev/null || true
echo "$SRV_PID" > data/server.pid

for _ in $(seq 1 40); do
  if curl -fsS "$URL/api/health" >/dev/null 2>&1; then
    open "$URL"
    echo ""
    echo "已启动 → $URL"
    echo "服务在后台运行，关闭本窗口不影响使用。"
    echo "要停止：双击 stop.command"
    echo ""
    sleep 1.2
    exit 0
  fi
  sleep 0.25
done

echo ""
echo "启动超时。最近日志："
tail -20 data/server.log
echo ""
read -r -p "按回车关闭窗口…" _
exit 1
