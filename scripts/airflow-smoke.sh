#!/bin/sh
# Exercise only the disposable Compose project's Airflow and DB.
set -eu
project=iklim-sprint02-test
for attempt in $(seq 1 60); do
  if docker compose -p "$project" -f compose.test.yaml exec -T airflow airflow db check >/dev/null 2>&1; then break; fi
  if [ "$attempt" = 60 ]; then printf '%s\n' 'Airflow metadata database did not become ready' >&2; exit 1; fi
  sleep 2
done
docker compose -p "$project" -f compose.test.yaml exec -T airflow airflow dags list-import-errors --output json | python3 -c 'import json,sys; errors=json.load(sys.stdin); assert not errors, errors'
before=$(docker compose -p "$project" -f compose.test.yaml exec -T db psql -U iklim -d iklimtrace -Atc "SELECT count(*) FROM snapshot WHERE mode='synthetic'")
run_count=$(docker compose -p "$project" -f compose.test.yaml exec -T db psql -U iklim -d iklimtrace -Atc "SELECT count(*) FROM import_run")
missing_log=$(mktemp)
trap 'rm -f "$missing_log"' EXIT HUP INT TERM
if docker compose -p "$project" -f compose.test.yaml exec -T airflow airflow dags test iklim_inventory_import 2026-12-18T00:00:03+00:00 --conf '{}' > "$missing_log" 2>&1; then
  printf '%s\n' 'Airflow unexpectedly accepted a missing mode' >&2; exit 1
fi
python3 -c 'import pathlib,sys; assert "Explicit mode published or synthetic is required" in pathlib.Path(sys.argv[1]).read_text()' "$missing_log"
[ "$run_count" = "$(docker compose -p "$project" -f compose.test.yaml exec -T db psql -U iklim -d iklimtrace -Atc 'SELECT count(*) FROM import_run')" ]
docker compose -p "$project" -f compose.test.yaml exec -T airflow airflow dags test iklim_inventory_import 2026-12-18T00:00:01+00:00 --conf '{"mode":"synthetic"}'
docker compose -p "$project" -f compose.test.yaml exec -T airflow airflow dags test iklim_inventory_import 2026-12-18T00:00:02+00:00 --conf '{"mode":"synthetic"}'
after=$(docker compose -p "$project" -f compose.test.yaml exec -T db psql -U iklim -d iklimtrace -Atc "SELECT count(*) FROM snapshot WHERE mode='synthetic'")
[ "$before" = "$after" ]
runs=$(docker compose -p "$project" -f compose.test.yaml exec -T db psql -U iklim -d iklimtrace -Atc "SELECT count(*) FROM import_run WHERE mode='synthetic' AND state='SUCCEEDED' AND correlation_id LIKE 'airflow:%'")
[ "$runs" -ge 2 ]
printf '%s\n' 'Airflow smoke passed: missing mode rejected, two explicit synthetic runs, recorded correlations, no duplicate snapshot'
