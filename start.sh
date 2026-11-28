#!/bin/bash
# 前台启动（命令行用）：能看到实时日志，Ctrl+C 停止
#   ./start.sh          → http://127.0.0.1:4174
#   PORT=5000 ./start.sh

cd "$(dirname "$0")" || exit 1
PORT="${PORT:-4174}"
export PORT

if curl -fsS "http://127.0.0.1:$PORT/api/health" >/dev/null 2>&1; then
  echo "端口 $PORT 上已经有工作台在跑 → http://127.0.0.1:$PORT"
  open "http://127.0.0.1:$PORT"
  exit 0
fi

( sleep 1; open "http://127.0.0.1:$PORT" ) >/dev/null 2>&1 &
exec node server.js
