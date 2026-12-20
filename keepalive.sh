#!/bin/bash
# ============================================================
# Comboni School OS — keep-alive watchdog
#
# Mission: the preview must run no matter what.
#  - Pings the dev server every INTERVAL seconds.
#  - If the server dies or hangs for MAX_FAILS consecutive
#    pings (~60s), it is killed and restarted automatically.
#  - A single successful ping resets the failure counter, so
#    transient blips never cause a restart.
#  - Restarts are logged to keepalive.log for transparency.
# ============================================================
cd /home/z/my-project

FAILS=0
MAX_FAILS=3
INTERVAL=20

log() { echo "[$(date '+%Y-%m-%d %H:%M:%S')] $1" >> /home/z/my-project/keepalive.log; }

log "watchdog started (pid $$, ping every ${INTERVAL}s, restart after ${MAX_FAILS} consecutive failures)"

while true; do
  code=$(curl -s -o /dev/null -m 10 -w "%{http_code}" http://localhost:3000/ 2>/dev/null)
  if [ "$code" = "200" ] || [ "$code" = "307" ] || [ "$code" = "308" ]; then
    if [ "$FAILS" -gt 0 ]; then
      log "server healthy again (http $code)"
    fi
    FAILS=0
  else
    FAILS=$((FAILS+1))
    log "ping failed (http=${code:-none}) — $FAILS/$MAX_FAILS"
    if [ "$FAILS" -ge "$MAX_FAILS" ]; then
      log "server considered dead — restarting..."
      # kill anything holding port 3000 (twice, with a settle gap)
      lsof -t -i:3000 2>/dev/null | xargs -r kill -9 2>/dev/null
      sleep 1
      lsof -t -i:3000 2>/dev/null | xargs -r kill -9 2>/dev/null
      pkill -9 -f "next dev -p 3000" 2>/dev/null
      sleep 2
      nohup bun run dev >/dev/null 2>&1 &
      log "dev server restarted (pid $!)"
      FAILS=0
      # let it boot before the next ping cycle
      sleep 15
    fi
  fi
  sleep $INTERVAL
done
