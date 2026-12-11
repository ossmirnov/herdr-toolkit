#!/bin/sh
# The LiteLLM proxy between Claude Code and Venice, on 127.0.0.1:4747.
#   proxy.sh [start]   start it unless it's already up (Claude Code runs this
#                      as a SessionStart hook from glm-5-3-flash.json)
#   proxy.sh stop      stop it
#   proxy.sh status    say whether it's up
# .env next to this file holds VENICE_API_KEY and LITELLM_MASTER_KEY (the
# proxy's own password, which Claude Code sends); the log goes to proxy.log.
set -eu
DIR=$(cd "$(dirname "$0")" && pwd)
PORT=4747

up() { curl -fsS -m 2 "http://127.0.0.1:$PORT/health/liveliness" >/dev/null 2>&1; }

case "${1:-start}" in
start)
  up && exit 0
  . "$DIR/.env"
  export VENICE_API_KEY LITELLM_MASTER_KEY
  export LITELLM_LOCAL_MODEL_COST_MAP=True # don't fetch the price list from GitHub
  nohup "$DIR/.venv/bin/litellm" --config "$DIR/litellm.yaml" \
    --host 127.0.0.1 --port "$PORT" >"$DIR/proxy.log" 2>&1 </dev/null &
  i=0
  until up; do
    i=$((i + 1))
    if [ "$i" -ge 120 ]; then
      echo "LiteLLM didn't come up on port $PORT; see $DIR/proxy.log" >&2
      exit 1
    fi
    sleep 0.5
  done
  ;;
stop)
  pids=$(lsof -ti "tcp:$PORT" -sTCP:LISTEN || true)
  [ -n "$pids" ] && kill $pids
  ;;
status)
  if up; then echo "up on 127.0.0.1:$PORT"; else echo "down"; exit 1; fi
  ;;
*)
  echo "usage: $0 [start|stop|status]" >&2
  exit 2
  ;;
esac
