# Technical specification — implementation contract
## API (proposed)
Base /api/v1, JSON. Use decimal values as strings to avoid JS float drift, ISO dates/timestamps. Server-side request DTO validation; errors {code,message,correlationId}. Cursor or bounded pagination (max 100) for findings/audit. Return 400 malformed, 401 absent session, 403 insufficient role, 404 unknown, 409 conflicting state, 422 domain validation, 503 unavailable.
| Method/path | Role | Purpose |
|---|---|---|
| GET /sources | all | list known catalogues |
| POST /imports | officer | body {sourceId,mode}; 202 {runId}; no arbitrary URL |
| GET /imports/:runId | officer/reviewer | counts, duration, snapshot/state |
| GET /snapshots/:id/findings | officer/reviewer | quality findings |
| POST /snapshots/:id/submit | officer | submit only READY valid snapshot |
| POST /snapshots/:id/approve | reviewer | different actor; publish transaction |
| POST /snapshots/:id/reject | reviewer | reason required; audit |
| GET /inventory?mode=published&fromYear=1990&toYear=2023&snapshotId=optional | analyst+ | series, coverage/status, units, snapshot |
| GET /inventory/export | analyst+ | same filters; pin resolved snapshot |
| GET /factors?year=2024&region=peninsular | analyst+ | factor + source/version |
| POST /estimates | analyst+ | body {year,region,kwh,factorVersion}; persist immutable estimate |
| GET /estimates/:id | owner/reviewer | trace stored estimate |
| GET /audit | reviewer/admin | filtered events |
| GET /health, /ready | public or internal | minimal health only |

Roles: analyst reads published data & own estimates; officer adds imports/submissions; reviewer reviews and reads findings; admin manages identities; explicit capabilities, not unrestricted inheritance.
## Persistence
See db/001_draft.sql; source, snapshot, run, raw_row, observation, quality_finding, active_snapshot, factor, estimate and audit event. File stored under controlled storage key tied to SHA. Use NUMERIC; strict checks + uniqueness; audit state transitions in same transaction. Avoid changing an approved record; supersede with a new snapshot. Factor ID/version pinned; no cascading deletion for trace records.
## Import state machine
Run: QUEUED → RUNNING → SUCCEEDED/FAILED; snapshot: STAGED → READY or BLOCKED → IN_REVIEW → PUBLISHED or REJECTED. Identical content: existing snapshot + new run referencing it; no duplicate facts. Publishing updates active pointer atomically; superseded prior snapshot remains PUBLISHED for historical access. BLOCKED cannot submit; fix source or revised policy in separate validation release explicitly. Synthetic is separate mode, never auto-selected.
## Validation
Use domain rules in DOMAIN_AND_DATA and source version registry. DQ rule IDs SCHEMA, DATE, CATEGORY, DECIMAL, SIGN, DUPLICATE, MISSING, TOTAL_RECONCILE, NET_RECONCILE, STATUS_UNVERIFIED. Store severity (ERROR/WARN), row key, actual/expected delta when available. Reviewer only approves zero ERROR; warnings visible. Tolerance 0.10 Gg initially; exact value recorded in snapshot metadata. Missing required annual row is an ERROR; expected missing net/LULUCF for 2022–23 is informational, not a fabricated row. Missing years in full official release should block. Offline synthetic fixture intentionally covers only selected years.
## Calculator
Require explicit factor version. Use exact decimal multiplication, persist kWh, raw kg product, factor ID, provenance and formula ID electricity-gef-v1; convert to t by /1000, display rounded 3dp. Include provisional notice. Reject unknown key or excessive input, no extrapolation.
## Reporting
Use inventory source-coded categories; only selected total series on headline. Net series omitted when missing; chart gap rather than zero. CSV long-form with provenance on every row; stable sort date, source. No merging estimates; separate estimator receipt.
