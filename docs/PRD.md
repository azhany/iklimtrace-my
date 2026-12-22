# PRD v0.1
Alternative name: Malaysia Climate Data Engineering Lab. Independent portfolio case study, not official CBIT project.

## User journeys
J1 Officer selects official source → starts import → inspects snapshot, quality and exceptions → submits for review → reviewer approves → dashboard shows published dataset → analyst exports with provenance.
J2 Analyst chooses regional grid, year, kWh → previews factor and provisional notice → calculates → sees exact input, result, factor version, formula and source → exports independent record.

## Requirements with acceptance criteria
| ID | Requirement | Acceptance |
|---|---|---|
| FR01 | Source registry and ingestion | Allow only registered source URLs; store original bytes, observed retrieval time, SHA-256 and metadata; offline demo source marked synthetic; identical bytes for same source do not duplicate |
| FR02 | Validation | Reject malformed schema/date/numeric/key, duplicate, unsupported source and invalid sign; source-specific coverage and reconciliation issues queryable; no default zero |
| FR03 | Review and publish | Officer submits valid snapshot; reviewer (different actor) approves; publish atomically switches active snapshot for same source/mode; blocked data cannot publish, previous valid remains |
| FR04 | Inventory dashboard | Year filtering, series/source labels, Gg CO2e or clearly converted units; published vs estimated vs unavailable distinct; no double counting; synthetic banner |
| FR05 | Export | CSV of selected active or pinned approved snapshot; include source, mode, SHA, row/date/source, value/unit/status; deterministic ordering; avoid formulas/spreadsheet injection |
| FR06 | Factor registry | Nine provisional factor rows 2022–24; immutable version + cited source; reject unknown or mismatched lookup |
| FR07 | Calculator | Validate region/year/kWh; deterministic result; pin factor ID/version and kg/t units; separate output from national inventory |
| FR08 | Audit | Append event with actor, UTC, entity, action, outcome and correlation ID for import, validation, review, publish, estimate; no secret logging |
| FR09 | Observability | Import run status, rows received/rejected, quality counts, duration, source freshness; inspect failure and rerun |
| FR10 | Access / UX | Server-side officer/reviewer/analyst authorisation; navigation, loading/empty/error states; keyboard-accessible forms; no secret in client |

## NFR demo targets
Local Docker Compose boot with documented setup; health/readiness endpoints; repeatable offline run; no internet dependency for CI fixture checks; transactional publication and unique keys; bounded payload; request validation; deterministic report export; critical paths unit and integration tested. Target p95 <500 ms for small dashboard read on local test data (measure, do not promise). Preserve archived snapshots and audit.
## Explicitly deferred
Live identity provider, fine-grained org tenancy, authoritative emission calculation for all sectors, national submission formats, extensive data warehouse, real external client integration, cloud HA and disaster recovery, production penetration testing.
## Open decisions
Confirm actual platform maturity, approved sector schemas, retention policy, identity provider, calculation methodology ownership, expected source cadence, review workflow, reports and SLOs with project sponsor.
