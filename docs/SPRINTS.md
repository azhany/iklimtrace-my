# BMAD Lite execution roadmap
A sprint is a focused checkpoint, not assumed two weeks. Estimates are planning ranges only. Aim for demoable product before optional extensions.

## Sprint 01 — foundation + real first ingest (3–5 h)
S01: initialise React, NestJS, PostgreSQL, Compose and migration; health checks and documented boot. AC: clean checkout starts and readiness verifies DB; versions pinned.
S03: implement source registry, local fixture selection, official fetch, raw SHA and stage. AC: same hash twice => one snapshot; explicit mode visible; unreachable URL => failure not fake data.
S04: implement parser, validation, reconciliation and findings. AC: invalid fixture quarantined, 2022–23 status and missing net handled, threshold checked.
Exit: runnable pipeline, not yet user-facing; do not introduce Airflow until pipeline callable/tested.

## Sprint 02 — product vertical slice (5–8 h)
S02: seed distinct officer/reviewer/analyst demo accounts with server-side permission; unauthorized calls fail.
S05: import/run/finding UI; progress states, errors and explicit synthetic banner.
S06: review and publish with distinct reviewer; invalid blocked; pointer transaction and audit.
S07: inventory view chart, selected year, categories, lineage and gaps. 
S08: export pinned data, provenance, units and estimate status.
Exit: officer imports → reviewer approves → analyst explores + exports. This is the first interview-ready end-to-end slice.

## Sprint 03 — second bounded capability (3–5 h)
S09: versioned factor table, decimal lookup, deterministic calculate/persist, validation.
S10: separate estimator form and traceable receipt. 1000 kWh, 2024 Peninsular => 740 kg; invalid inputs show explicit error. 
Exit: coherent demo with separate analysis and computation.

## Sprint 04 — evidence and polish (3–6 h)
S11: optional Airflow DAG integrates existing tested ingestion stages; bounded retries, run IDs, observable counts. Local CLI remains usable.
S12: CI lint/typecheck/test/build; integration race/replay, snapshot revision, basic role/CSV security, backup/restore evidence if run.
S13: E2E workflow, screenshot, live-source check, offline fallback rehearsal, docs and interview pitch.
Exit: full demo reproducible; note what was not tested. If interview is imminent, prioritise sprints 01–03 and at least a focused E2E plus fast CI; defer S11 heavy runtime if necessary.

## Scope control
Timebox optional analytics and external frameworks. No unrelated AI assistant or broad sector calculator. Future epics are not committed until core flow works.

## Sprint 01 implementation plan and dependencies

- S01 → S03 → S04: Compose, migrations and health/readiness precede source import; validation gates the resulting snapshots.
- Acceptance checks: Compose boot and database readiness; explicit registered official/synthetic mode; immutable raw bytes and hash; identical bytes reuse a snapshot; no fallback on network failure; malformed/duplicate/sign/missing/reconciliation errors block; signed removals remain signed.
- Assumptions: 1990–2023 source metadata is the reviewed release, 0.10 Gg is only a demonstrator tolerance, and synthetic samples may contain a subset of years. Unknown future coverage requires review.
- Changed areas: `backend/`, `frontend/`, `db/migrations/`, `scripts/`, package lock and Compose/Docker configuration; README, testing evidence, source notes and decision log. Original reference code, fixtures, tests and draft SQL are retained.
- Deviations: the validator is the existing Python Decimal core called by NestJS, and the import request is synchronous. The Sprint 01 landing page labels synthetic data; the full import UI and review flow remain Sprint 02.

## Sprint 02 implementation plan and dependencies

- S02 supplies authenticated demo roles for S05 imports/findings, S06 review/publication, and S07/S08 inventory/export. S05 depends on S04 validation; S06 requires a valid submitted snapshot; S07 and S08 read only internally published snapshots.
- Acceptance checks: absent/wrong roles denied; officer imports and submits; blocking findings and self-review rejected; a different reviewer approves or rejects with reason; active pointers are atomic and mode-specific; prior approved snapshots remain pinned; missing values stay absent; exports reflect filters and include units, status and provenance.
- Assumptions: demo accounts and passwords are public and local only; internal approval is not government certification; the existing source status and demo tolerance remain unchanged. Imports remain synchronous.
- Changed files: `db/migrations/002_review.sql`, backend auth/review/inventory and routes, React UI/styles, browser and integration tests, isolated test Compose file, README and evidence/decision/status documentation.

## Sprint 03 implementation plan and dependencies

- S09 depends on S01 persistence and S02 role guards; S10 depends on the tested S09 registry and deterministic service.
- Acceptance checks: all nine 2022–2024 provisional factors match the source, exact year/region/version lookups have no fallback, invalid kWh and unknown factors fail, 2024 values yield 740/539/199 kg for 1000 kWh, and half-up display rounding preserves the exact stored product. Saved receipts pin factor, input, formula and provenance; a newer version cannot change an earlier receipt.
- The analyst estimator previews the factor and displays/downloads/retrieves a separate labelled receipt. Inventory values and active pointers must remain untouched. Reviewer access is limited to receipt reads.
- Assumptions: the published provisional factors are illustrative and can be revised; no estimate is a market-based contractual result or certified report. The nine factor values were checked against the linked source. No default year, region or version is inferred.
- Files: `db/migrations/003_electricity.sql`, `backend/src/electricity.ts` and API routes, `frontend/src/Estimator.tsx` and navigation, Node/integration/browser tests, and delivery/decision/evidence documentation. PostgreSQL `numeric` implements exact arithmetic instead of adding the proposed JavaScript decimal library.

## Sprint 04 implementation plan and dependencies

- S11 depends on the S03/S04 import and validation pipeline and S02 authorization. The Airflow DAG calls that pipeline and requires a selected mode; import and snapshot IDs plus a stored correlation ID trace each attempt.
- S12 depends on S01–S10: CI runs lint, typecheck, unit/reference tests, build, dependency/secret-pattern and API checks, browser/integration suites, a disposable backup/restore and an Airflow smoke. Live-source testing remains explicitly opt-in.
- S13 depends on the functioning workflow and test stack: rehearse officer import → distinct reviewer approval → analyst inventory/export → separate estimator, capture a synthetic screenshot, document exact commands, assumptions and observed evidence.
- Acceptance: repeated synthetic Airflow imports reuse a snapshot; missing mode and blocked snapshots fail; transport retries are bounded; no automatic publication, synthetic fallback or inventory/estimate mixing. Test data and restores remain confined to the isolated Compose project.
- Files: `airflow/dags/`, Compose profiles, migration 004 and import correlation, `.github/workflows/`, `scripts/`, Python/browser tests, README, runbook, status, validation and decisions. Airflow standalone is an optional local demo, not a production deployment.

## Interview readiness review

S05–S08 cover mode selection, reviewer priority, lineage, gaps and pinned CSV. S10 covers failed receipt lookups. S12–S13 exercise these flows in a disposable Compose build. The changes span the React workspace, inventory API, Compose test configuration, workflow, scripts and browser tests. Acceptance requires switching modes without carrying over records, selecting the correct pending snapshot, hiding empty exports and preserving the existing database. See VALIDATION.md for evidence.
