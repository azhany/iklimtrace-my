#!/bin/sh
# Operates only on the disposable test Compose project, never the normal database.
set -eu
project=iklim-sprint02-test
restore_db="iklim_restore_$$"
tmpdir=$(mktemp -d)
created=0
cleanup() {
  if [ "$created" = 1 ]; then docker compose -p "$project" -f compose.test.yaml exec -T db dropdb -U iklim --if-exists "$restore_db" >/dev/null 2>&1 || true; fi
  rm -rf "$tmpdir"
}
trap cleanup EXIT HUP INT TERM
docker compose -p "$project" -f compose.test.yaml exec -T db pg_dump -U iklim -Fc iklimtrace > "$tmpdir/backup.dump"
docker compose -p "$project" -f compose.test.yaml exec -T db createdb -U iklim "$restore_db"
created=1
docker compose -p "$project" -f compose.test.yaml exec -T db pg_restore -U iklim --no-owner --exit-on-error -d "$restore_db" < "$tmpdir/backup.dump"
query="SELECT count(*)::text||':'||coalesce(string_agg(sha256||':'||encode(sha256(raw_bytes),'hex'),',' ORDER BY id),'') FROM snapshot; SELECT (SELECT count(*) FROM observation)::text||':'||(SELECT count(*) FROM electricity_estimate)::text||':'||(SELECT count(*) FROM active_snapshot)::text;"
before=$(docker compose -p "$project" -f compose.test.yaml exec -T db psql -U iklim -d iklimtrace -At -v ON_ERROR_STOP=1 -c "$query")
after=$(docker compose -p "$project" -f compose.test.yaml exec -T db psql -U iklim -d "$restore_db" -At -v ON_ERROR_STOP=1 -c "$query")
[ "$before" = "$after" ]
docker compose -p "$project" -f compose.test.yaml exec -T db psql -U iklim -d "$restore_db" -At -v ON_ERROR_STOP=1 -c "SELECT NOT EXISTS (SELECT 1 FROM snapshot WHERE sha256 <> encode(sha256(raw_bytes),'hex'));" | grep -qx t
printf '%s\n' 'Disposable backup/restore passed: snapshot hashes, observations, estimates and active pointer counts match'
