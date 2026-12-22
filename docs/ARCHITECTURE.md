# Architecture
## Context
Public OpenDOSM source → Airflow-managed fetch/validate/stage → PostgreSQL raw metadata & validated facts → NestJS review/publish/query → React dashboard/export.
Energy Commission factor registry → NestJS deterministic calculator → separate estimate records.
User browser → React → NestJS REST; no direct browser DB access. Airflow orchestrates batch stages, not customer-facing requests.

```mermaid
flowchart LR
  DOSM[OpenDOSM inventory CSV] --> DAG[Airflow: ingest / validate / stage]
  DAG --> RAW[Immutable raw snapshot bytes]
  DAG --> DB[(PostgreSQL)]
  GEF[ST factor reference] --> DB
  UI[React dashboard] --> API[NestJS modular API]
  API --> DB
  API --> ENGINE[Electricity calculation module]
  ENGINE --> DB
  API --> AUDIT[Audit and structured logs]
  DAG --> AUDIT
```

## Proposed topology
Docker Compose services: web, api, postgres, optional airflow profile (scheduler and UI/API per chosen version, separate metadata DB/schema and credentials), shared persistent raw snapshot volume accessible to ingestion worker. MVP local pipeline CLI can run before Airflow to prove functionality. Airflow worker has narrow staging privileges; API review/publish uses separate role. Postgres not exposed publicly. Raw ingest path server-controlled, unique content hash; storage local for demo, object storage later.
Use React + TypeScript, Vite, lightweight routing/query client, accessible tables/charts. NestJS modules: sources, ingestion, inventory, review, factors, estimates, auth, audit, health. PostgreSQL numeric, dates, constraints and transactions. Pick migration/ORM after compatibility check. Python stdlib prototype lives outside runtime services as independent oracle; actual orchestration Python, calculator implemented in NestJS with decimal library after selecting and pinning dependencies.

## Batch execution
Trigger only via authenticated API/controlled Airflow run (profile optional). DAG tasks: fetch → persist hash/raw → parse/validate → transactionally stage rows/findings → mark review ready/fail. Pass snapshot ID/path, not entire payload between tasks. Repeat same hash safely; retry network failure with bounded backoff; not repeat deterministic invalid file forever. Never auto-publish. Airflow failure alert and previous snapshot remains visible.
## Publication
Approval transaction locks source/mode or uses advisory lock, checks reviewer distinct from submitter, validates state and blockers, inserts audit event, and atomically moves published pointer. A snapshot is immutable post-validation; revision gets different content hash. Keep separate official and synthetic pointers. Readers pin one snapshot per request and export.
## Security
Role enforcement and actor from token/session server-side; demo identity setup explicitly non-production; separate DB roles; source allowlist to mitigate SSRF; raw CSV size cap; no untrusted file paths; no arbitrary URL input. See SECURITY_OPERATIONS.
## Trade-offs
Single database and modular API for low deployment cost; no distributed broker until task throughput requires it. Airflow selected to demonstrate professional skill, not because tiny annual dataset needs it. CLI-first avoids running heavy Airflow on a constrained laptop; optional deployment profile is enough.
