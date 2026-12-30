#!/bin/sh
# accept.sh - acceptance test: run rtctl under load and judge the worst wake-up latency.
#   sudo ./accept.sh [seconds] [cpu] [limit_us]
SECS=${1:-60} CPU=${2:-3} LIMIT=${3:-140}
cd "$(dirname "$0")" || exit 2
[ -x ./rtctl ] || gcc -std=gnu11 -O2 -pthread rtctl.c -o rtctl -lm || exit 2

stress-ng --cpu 0 --vm 1 --vm-bytes 40% --hdd 1 --quiet --timeout $((SECS + 5))s &
sleep 2                                         # let the load build up
OUT=$(./rtctl "$SECS" "$CPU"); RC=$?
wait
echo "$OUT"

MAX=$(echo "$OUT" | sed -n 's/.*max \([0-9.]*\) us$/\1/p' | head -1)
awk -v m="$MAX" -v l="$LIMIT" -v rc="$RC" 'BEGIN {
    if (rc != 0) { print "FAIL: overruns or stall"; exit 1 }
    if (m > l)   { printf "FAIL: worst latency %.1f us > %d us\n", m, l; exit 1 }
    printf "PASS: worst latency %.1f us <= %d us\n", m, l
}'
