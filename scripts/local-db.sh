#!/usr/bin/env bash
# Project-local PostgreSQL (data in .data/pg, port 54329). Any other PostgreSQL 15+ works via DATABASE_URL.
set -euo pipefail
cd "$(dirname "$0")/.."
BIN="${PG_BIN:-}"
for d in /opt/homebrew/opt/postgresql@17/bin /opt/homebrew/opt/postgresql@16/bin /usr/local/opt/postgresql@16/bin /usr/lib/postgresql/16/bin; do
  [ -z "$BIN" ] && [ -x "$d/pg_ctl" ] && BIN="$d"
done
[ -z "$BIN" ] && BIN="$(dirname "$(command -v pg_ctl)")"
DATA="$PWD/.data/pg"; PORT=54329
case "${1:-start}" in
  start)
    [ -d "$DATA" ] || "$BIN/initdb" -D "$DATA" -U yaglux --auth=trust --encoding=UTF8 --locale=C >/dev/null
    "$BIN/pg_ctl" -D "$DATA" status >/dev/null 2>&1 || "$BIN/pg_ctl" -D "$DATA" -l .data/pg.log -w -o "-p $PORT -c listen_addresses=127.0.0.1 -c unix_socket_directories=''" start >/dev/null
    for db in yaglux yaglux_test; do
      "$BIN/psql" -h 127.0.0.1 -p $PORT -U yaglux -d postgres -tAc "select 1 from pg_database where datname='$db'" | grep -q 1 || "$BIN/createdb" -h 127.0.0.1 -p $PORT -U yaglux "$db"
    done
    echo "PostgreSQL ready on 127.0.0.1:$PORT" ;;
  stop) "$BIN/pg_ctl" -D "$DATA" stop -m fast ;;
esac
