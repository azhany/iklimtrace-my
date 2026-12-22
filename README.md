# IklimTrace MY

An independent climate-data portfolio demonstrator. It is not a government platform or a certified climate report. Sprint 04 adds optional Airflow orchestration, CI checks and an end-to-end rehearsal alongside the reviewed national-inventory workflow and separate electricity calculator. Electricity estimates must never be added to inventory totals.

## Start and use the application

Install Docker Engine and Docker Compose, then run:

```sh
docker compose up --build -d
docker compose ps
curl http://127.0.0.1:3000/health
curl http://127.0.0.1:3000/ready
```

Open [http://127.0.0.1:5174](http://127.0.0.1:5174). The database is on localhost port 55432; migrations run at API startup and preserve existing Sprint 01 snapshots. `docker compose down` stops the application without deleting its data volume.

Sign in with one of these **local demo accounts**:

| Account | Password | Capability |
|---|---|---|
| officer | demo-officer | Import and submit validated snapshots |
| reviewer | demo-reviewer | Inspect findings, approve or reject, inspect audit |
| analyst | demo-analyst | View and export published snapshots; calculate and retrieve own electricity estimates |

These public demonstration credentials and HTTP-only demo sessions are **not production authentication**. The Compose ports are bound to localhost; do not expose this demonstrator to a network. Production identity, TLS, access policy, security testing and retention are deferred.

1. As officer, choose **Synthetic fixture**, import, inspect the findings and submit. The fixture is fabricated, not Malaysian statistics. Choose **Published OpenDOSM** explicitly for a network import; failure never switches to the fixture.
2. Sign out, then sign in as reviewer. Inspect the snapshot and approve it or reject it with a reason. An invalid snapshot cannot be submitted; the reviewer must differ from the submitter. Approval atomically moves the active pointer for that mode only.
3. Sign in as analyst to inspect inventory, year/category filters and value lineage. The export pins the displayed snapshot and applies the year and category filters. Missing values are not zero-filled. Values are Gg CO2e; estimated 2022–23 source values are marked as such.

4. As analyst, open **Electricity estimator**. Select a year, grid region and factor version explicitly, then enter kWh as a decimal string. The provisional factor is previewed before saving. Save or retrieve the receipt by ID, or download its JSON. Estimates are stored independently of national inventory data.

The application stores original bytes, source URL, retrieval timestamp, SHA-256, observations, findings, run history and audit events. Re-importing the same bytes for a source and mode reuses its snapshot. The 0.10 Gg reconciliation tolerance is a documented **demo assumption**, not an approved methodology. Historical approved snapshots remain queryable by ID after a later approval.

The factor registry contains the nine provisional 2022–2024 values transcribed from the Energy Commission publication. Exact year, region and version must match; no fallback is applied. Calculations use PostgreSQL exact numeric arithmetic and retain the unrounded product; kg and tonnes are rounded half-up to three decimal places for display. The source includes generation that may issue RECs, so this is not a market-based contractual measure or certified report.

## API example

Sessions use an HTTP-only cookie. The following creates a local officer session and imports the synthetic fixture:

```sh
curl -c /tmp/iklim-cookie -X POST http://127.0.0.1:3000/api/v1/session \
  -H 'Content-Type: application/json' \
  -d '{"username":"officer","password":"demo-officer"}'
curl -b /tmp/iklim-cookie -X POST http://127.0.0.1:3000/api/v1/imports \
  -H 'Content-Type: application/json' \
  -d '{"sourceId":"dosm_ghg","mode":"synthetic"}'
```

Use `mode: published` for the registered official source. Imports are synchronous in this demo. API endpoints include `/api/v1/snapshots`, `/api/v1/snapshots/<id>/findings`, `/submit`, `/approve`, `/reject`, `/inventory` and `/inventory/export`; server-side role checks apply. Inventory and export accept `mode`, optional `snapshotId`, `fromYear`, `toYear` and `category`. Findings are paged in batches of 100 using `offset`. `GET /api/v1/factors?year=2024&region=peninsular&factorVersion=st-2022-2024-provisional` previews a factor; an analyst can `POST /api/v1/estimates` with `{ "year": 2024, "region": "peninsular", "factorVersion": "st-2022-2024-provisional", "kwh": "1000" }`. `GET /api/v1/estimates/<id>` is limited to the owner or a reviewer.

## Optional Airflow profile

Airflow is **off by default**. To start the local-only manual orchestration profile:

```sh
docker compose --profile airflow up -d airflow
docker compose exec -T airflow airflow dags list-import-errors
docker compose exec -T airflow airflow dags test iklim_inventory_import 2026-12-18T00:00:01+00:00 --conf '{"mode":"synthetic"}'
docker compose --profile airflow stop airflow
```

The test command above creates an import run in the normal application database. Use the isolated smoke test below to avoid changing normal data. For the Airflow UI, open http://127.0.0.1:8088 after startup; the local standalone username is `admin` and its generated password is stored inside the container at `/opt/airflow/standalone_admin_password.txt`. Keep it private. Unpause the DAG and trigger it with `{"mode":"synthetic"}` or explicitly use `{"mode":"published"}` for an online official import. Missing mode fails; no automatic publication or fallback occurs.

The DAG calls the existing authenticated import API and logs its Airflow, import and snapshot identifiers. A hashed Airflow correlation ID is stored with the import run and audit event. It retries backend transport failures twice at most; API errors and blocked/rejected snapshots fail fast because the API does not distinguish transient source failures from deterministic errors. The image is pinned, but its standalone SQLite/SequentialExecutor setup and demo credentials are for localhost only, not production. Airflow metadata is persisted in the separate `airflow_data` volume; `docker compose down` retains it.

## Tests

Node 22 and Python 3 are used in the image. With Node and Python installed locally:

```sh
npm ci
npm run lint
npm run typecheck
npm test
npm run build
python3 -m unittest discover -s tests -v
```

The browser and Sprint 02–03 integration tests use a **separate, disposable** Compose project and synthetic data. They do not modify the normal application database. Run them in this order on a fresh test stack:

```sh
npx playwright install chromium
docker compose -p iklim-sprint02-test -f compose.test.yaml up --build -d --wait
npm run e2e
python3 scripts/integration-sprint2.py
python3 scripts/integration-sprint3.py
python3 scripts/security-check.py
scripts/backup-restore-test.sh
docker compose -p iklim-sprint02-test -f compose.test.yaml --profile airflow up -d airflow
scripts/airflow-smoke.sh
IKLIM_TEST_API=http://127.0.0.1:13000 python3 scripts/integration.py
docker compose -p iklim-sprint02-test -f compose.test.yaml --profile airflow down -v
```

The browser rehearsal saves `artifacts/sprint04-demo.png` using synthetic and sample data. The browser test creates the first published synthetic snapshot; the integration test then checks a new revision and pinned access to the first. The test stack uses ports 15174, 13000 and 15432. The normal database can also be checked after an import with `node scripts/integration-db.cjs`.

The GitHub Actions workflow in `.github/workflows/ci.yml` encodes these offline gates, production-dependency audit and Airflow smoke; it has not been run on a hosted GitHub runner in this workspace. `python3 scripts/live-source-smoke.py` is an opt-in read-only online check, not part of CI. The security pattern check is focused and does not establish the absence of all secrets or vulnerabilities. See `docs/INTERVIEW_DEMO.md` for the rehearsal and `docs/SECURITY_OPERATIONS.md` for remaining production work.

Reference CLI examples remain available:

```sh
python3 reference/climate.py ingest fixtures/inventory_synthetic.csv --mode synthetic --out /tmp/iklimtrace-inventory.json
python3 reference/climate.py calculate --year 2024 --region peninsular --kwh 1000
```

See `VALIDATION.md`, `docs/STORY_INDEX.md`, `docs/SPRINTS.md` and `docs/DECISION_LOG.md` for evidence and limitations. Published-source attribution: Ministry of Natural Resources and Environmental Sustainability / Department of Statistics Malaysia, [OpenDOSM Greenhouse Gas Emissions](https://open.dosm.gov.my/data-catalogue/ghg_emissions), CC BY 4.0. Synthetic data has no official attribution.
