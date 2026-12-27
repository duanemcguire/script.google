#!/usr/bin/env bash
# Appends the public IPv4 address to a log, only when it has changed.
# Run hourly by ip-log.timer. Usage: ip-log.sh [LOGFILE]
set -euo pipefail

LOG="${1:-$(dirname "$(readlink -f "$0")")/ip-log.csv}"

# On failure, exit without logging; the next hourly run tries again.
ip=$(curl -4 -fsS --max-time 12 --retry 3 --retry-delay 10 --retry-all-errors https://api.ipify.org)
if ! [[ $ip =~ ^([0-9]{1,3}\.){3}[0-9]{1,3}$ ]]; then
  echo "Unexpected response, not logged" >&2
  exit 1
fi

[ -s "$LOG" ] || echo "time,ip" > "$LOG"
last=$(tail -n 1 "$LOG" | cut -d, -f2)
if [ "$ip" != "$last" ]; then
  echo "$(date --iso-8601=seconds),$ip" >> "$LOG"
  echo "Logged new address"
fi
