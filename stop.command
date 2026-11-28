#!/bin/bash
# 双击运行：停止工作台

cd "$(dirname "$0")" || exit 1
PORT="${PORT:-4174}"
STOPPED=0

if [ -f data/server.pid ]; then
  PID=$(cat data/server.pid)
  if kill -0 "$PID" 2>/dev/null; then
    kill "$PID" 2>/dev/null && STOPPED=1
  fi
  rm -f data/server.pid
fi

# 兜底：按端口找残留进程
LEFT=$(lsof -ti "tcp:$PORT" 2>/dev/null)
if [ -n "$LEFT" ]; then
  echo "$LEFT" | xargs kill 2>/dev/null
  STOPPED=1
fi

if [ "$STOPPED" = "1" ]; then
  echo "已停止工作台（端口 $PORT 已释放）"
else
  echo "工作台当前没有在运行"
fi

sleep 0.8
exit 0
