#!/bin/bash
# 鲨鱼记账 - 本地启动脚本
DIR="$(cd "$(dirname "$0")" && pwd)"
PORT="${1:-8088}"
echo "🦈 鲨鱼记账 启动中... http://localhost:$PORT"
cd "$DIR"
python3 -m http.server "$PORT" 2>/dev/null || python -m http.server "$PORT"
