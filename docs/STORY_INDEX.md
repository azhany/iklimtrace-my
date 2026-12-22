# Story index — Sprint 04 evidence
| Story | Epic | FR | Dependency | Status |
|---|---|---|---|---|
| S01 Repo, Compose, health, migration | E01 | NFR | none | implemented — Compose boot, migration and health/readiness verified |
| S02 Demo identities, role guards | E01 | FR10 | S01 | implemented — role denial and browser sign-in exercised |
| S03 Source registry/raw fetch/checksum/stage | E02 | FR01 | S01 | implemented — live and synthetic imports, replay and raw-byte DB check passed |
| S04 Validate and reconcile | E02 | FR02 | S03 | implemented — reference and adapter tests passed; live snapshot has zero errors |
| S05 Import UI/run and findings | E02 | FR09 | S02, S04 | implemented — browser import/findings and authenticated replay exercised |
| S06 Review/approve/audit/active pointer | E02 | FR03, FR08 | S02, S04 | implemented — approval, blocked, self-review and concurrency integration checks passed |
| S07 Inventory UI and lineage | E03 | FR04 | S06 | implemented — browser inventory, missing net and lineage exercised |
| S08 Pinned CSV export | E03 | FR05 | S06 | implemented — browser download, filtered deterministic export and pinned history exercised |
| S09 Factor registry and deterministic service | E04 | FR06–07 | S01 | implemented — source values, exact calculations, version immutability and access verified |
| S10 Estimator UI/receipt | E04 | FR07 | S02,S09 | implemented — browser calculation, receipt download/retrieval and input error verified |
| S11 Airflow orchestration profile | E05 | FR01,FR09 | S03,S04 | implemented — isolated DAG import, replay, correlation and missing-mode failure verified |
| S12 CI, security, failure/replay/backup notes | E05 | FR08,NFR | S06,S08,S10 | implemented — local CI-equivalent gates and disposable restore passed; hosted CI not yet run |
| S13 End-to-end rehearsal/demo and README | E05 | all | S07,S08,S10,S12 | implemented — full synthetic browser journey, screenshot, live-source smoke and runbook |
See VALIDATION.md for actual evidence and remaining production checks.

The interview readiness review rechecked S05–S08, S10 and S12–S13. See VALIDATION.md for the mixed-mode, receipt, browser, recovery and live-source results.
