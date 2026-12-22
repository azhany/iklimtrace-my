# Sprint 01 validation evidence — 18 December 2026

- `npm run lint`, `npm run typecheck`, `npm test` (3 tests), `npm run build`: passed after framework update.
- `python3 -m unittest discover -s tests -v`: 15 reference tests passed, including malformed input, duplicates, sign, missing values and reconciliation.
- `docker compose up -d --no-build --wait` started healthy database, API and frontend after image build. The frontend HTML and Compose API were reachable.
- PostgreSQL 16 migration applied to a fresh database. A locally running NestJS API against that database passed `python3 scripts/integration.py` and `DATABASE_URL=postgres://iklim:iklim@localhost:55432/iklimtrace_test node scripts/integration-db.cjs`: registry/readiness, request validation, synthetic replay, findings, raw byte equality, signed source value, synthetic status and separate import runs checked.
- A deliberately inconsistent synthetic fixture was imported by `DATABASE_URL=postgres://iklim:iklim@localhost:55432/iklimtrace npx tsx scripts/integration-blocked.ts`; the stored snapshot was BLOCKED, retained its exact bytes and carried a reconciliation finding.
- Official catalogue and CSV fetched on 18 Dec 2026. The application imported the live 6,968-byte revision, SHA-256 `1a7bcf80538a356a11c186fd6f5fa746beea8cd4350cb48ab872483d42946520`: 238 rows, 234 valid observations, four informational missing findings, zero blocking errors, READY_FOR_REVIEW. This state is not approval or certification.
- `npm audit --omit=dev` reported zero production dependency vulnerabilities at the time of the check. The full audit still reported eight low/moderate findings in development dependencies; recheck before wider use.
- Reference electricity example: 1000 kWh, Peninsular 2024, provisional factor 0.740 gives 740.000 kg CO2e / 0.740 t. It is separate from inventory.

The validation tolerance is an explicit 0.10 Gg demonstration assumption. No review/publication, identity, browser E2E, Airflow, production security assessment, or certified methodology is claimed. The original engineering pack arrived already extracted in the workspace; no ZIP was present with the request.

## Sprint 02 evidence — 18 December 2026

- Lint, TypeScript checks, production build, four Node tests and the 15 Python reference tests passed.
- Playwright Chromium exercised officer import and submission, reviewer approval, analyst year selection, unavailable net, lineage and CSV download against an isolated fresh Compose database.
- Isolated PostgreSQL/API integration exercised anonymous and role denial, submitter/reviewer separation, concurrent approval (one success and one conflict), blocked snapshots, mode isolation, stable filtered CSV, and reading an older published snapshot after the active pointer moved. The Sprint 01 authenticated import/replay checks also passed.
- Demo credentials and cookies are intentionally for localhost only. Production identity, TLS, penetration testing and security hardening were not assessed. Airflow, the electricity estimator, full CI and a comprehensive accessibility audit remain future work.
- Re-ran the final browser and integration suites after the category-export and audit changes. The browser verified that the downloaded year/category CSV excludes other categories; integration also checked required rejection reasons and reviewer-only audit access.
- Applied `002_review.sql` to the existing local Sprint 01 database: snapshot count remained three before and after migration. The normal Compose services returned healthy. The separate disposable test stack was removed after testing.

## Sprint 03 evidence — 18 December 2026

- `npm run lint`, `npm run typecheck`, `npm test` (5 tests), `npm run build` and the 15 Python reference tests passed.
- On a fresh isolated Compose database, both Playwright Chromium journeys passed: inventory review/export and the separate analyst estimator, including factor preview, 1000 kWh receipt, JSON download, receipt retrieval and invalid input.
- `python3 scripts/integration-sprint3.py` verified the nine seeded values against the fixture, all three 2024 regional results, exact `0.1 × 0.740 = 0.0740`, half-up ties for kg and tonnes, input limits, missing factor/version rejection, role and owner access, immutable factor/estimate rows, a separately inserted test revision leaving an old receipt unchanged, audit records and unchanged inventory rows/pointers. Sprint 01 and Sprint 02 integration checks passed too.
- The Energy Commission provisional publication was accessed and its nine values matched the fixture. No production identity, production security or comprehensive accessibility assessment is claimed; electricity estimates are not national inventory or certified/market-based reports.
- Applied `003_electricity.sql` to the existing local database and restarted Compose: three snapshots and 268 observations remained unchanged; nine factor rows were present and services were healthy. The disposable test stack was removed after testing.

## Sprint 04 evidence — 18 December 2026

- `npm run lint`, `npm run typecheck`, `npm test` (5 Node tests), `npm run build` and `python3 -m unittest discover -s tests -v` (19 tests, including four Airflow adapter tests) passed.
- A fresh disposable Compose stack passed both Chromium tests. The complete browser rehearsal covered synthetic import, review, publication, filtered inventory/export and the separate 1000 kWh estimator, producing `artifacts/sprint04-demo.png`.
- Sprint 01–03 integration suites, focused API/secret-pattern checks and `scripts/backup-restore-test.sh` passed. The restore was to a separate temporary test database; snapshot original bytes matched their SHA-256 and source/restored counts matched.
- Airflow 2.10.5 was run on the isolated stack. DAG import errors were empty; an unspecified mode failed without creating an import run; two explicitly synthetic DAG tests succeeded with distinct stored correlation IDs and the same snapshot. The default optional Compose profile also started, its metadata DB check passed and DAG import errors were empty; it was stopped afterwards. Blocked-snapshot and transport exception classification were unit-tested. An actual scheduled transport retry was not fault-injected.
- `npm audit --omit=dev --audit-level=high` reported zero vulnerabilities. Full audit reported one low and seven moderate development-dependency findings. The narrow checks do not constitute a full security assessment or container-image scan.
- Read-only live source smoke retrieved 6,968 bytes, SHA-256 `1a7bcf80538a356a11c186fd6f5fa746beea8cd4350cb48ab872483d42946520`, 238 rows, 234 valid observations and zero blocking errors. No live dataset was imported into the normal database during this check.
- Applied `004_orchestration.sql` to the existing local database: snapshot/observation/estimate counts remained 3/268/0 and the normal Compose services were healthy. The disposable test stack was removed. The hosted GitHub Actions workflow was not run because this workspace has no Git repository; production identity, production security, comprehensive accessibility and recovery testing remain open.

## Interview readiness review · 18 December 2026

Lint, typecheck, production build, 5 Node tests, 19 Python tests and both Playwright journeys passed. The disposable stack passed Sprint 01–03 integration, fixture byte equality after publication, focused security checks, Airflow missing-mode and replay checks and PostgreSQL restore. Production npm audit reported zero findings. Hosted Actions remains unverified.

The additional live Chromium rehearsal imported and approved the official revision in the isolated database, checked 234 observations, five 2023 estimates and unavailable net, then switched back to synthetic. The read-only CSV smoke reported the Sprint 04 hash and zero errors. A 390px Chromium check of the normal officer view verified two synthetic choices, one official choice, four distinct official missing pairs and no horizontal page overflow. The normal database retained its original blocked and two review-ready snapshots. The test stack was removed.
