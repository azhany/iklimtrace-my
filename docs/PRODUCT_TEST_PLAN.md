# Product test plan and traceability
| ID | Requirement | Test | Expected |
|---|---|---|---|
| T01 | FR01 | Import identical bytes twice | same hash/snapshot, two runs, no duplicate facts |
| T02 | FR01 | Timeout / 404 / oversize | fail run; no publication, no silent fixture |
| T03 | FR02 | bad headers, date, category, NaN, Infinity, invalid sign | blocking finding |
| T04 | FR02 | duplicate date/source | blocked, no last-write wins |
| T05 | FR02 | signed LULUCF & net | accepted when valid; totals reconcile |
| T06 | FR02/04 | 2022–23 LULUCF/net absent | N/A and chart gap; estimate statuses |
| T07 | FR02 | sum mismatch > 0.10 Gg | blocking issue, original untouched |
| T08 | FR03 | reviewer approves valid snapshot | atomic pointer change + audit |
| T09 | FR03 | wrong actor/state/blocked/self-approve | denied; existing published snapshot remains |
| T10 | FR03 | concurrent imports/approvals | constraints and lock prevent inconsistent active pointer |
| T11 | FR04–05 | filters and export same snapshot | same facts, units, statuses, no double counting |
| T12 | FR06–07 | 1000 kWh 2024 Peninsular | 740 kg, 0.740 t, cited provisional factor |
| T13 | FR06–07 | same kWh in Sabah/Sarawak | 539/199 kg, not Peninsular fallback |
| T14 | FR06–07 | missing year/region/version, negative/NaN/excess | validation rejection |
| T15 | FR07 | revised factor | new version; old estimate unchanged |
| T16 | FR08–10 | unauthorized routes/access, logs | 403 and no leaked token |
| T17 | FR09 | network failure/retry then success | job run evidence, bounded attempts |
| T18 | NFR | boot, health, test export, restore | reproducible setup; measure, report gaps |
| T19 | FR01/04 | official/synthetic modes | separate pointers, visible labels; no mixing |
| T20 | all | browser E2E: import, approve, view, export, estimate | user-visible complete path |

Test tiers: pure unit (validation/calculation/state machine), integration with disposable PostgreSQL (constraints, transactions, auth), contract tests (CSV/API), E2E Playwright (3 users), optional Airflow DAG import/execution, smoke release and manual accessibility. Offline fixture tests run in CI; live fetch smoke explicitly opt-in to avoid flaky CI. 
Acceptance is not achieved until implementation tests pass. Reference tests only exercise pure validation/calculation operations; they do not establish API, database or frontend behaviour.

## Sprint 04 observed evidence
The browser rehearsal covers T08, T11, T12, T19 and T20 for synthetic data; API/integration tests cover role denial, invalid and repeated imports, distinct reviewers, concurrent approval, pinned revisions, factors and exact calculations. The isolated backup/restore checks snapshot byte hashes and selected record counts (T18). Airflow's manual DAG was run twice with synthetic mode and failed when mode was missing; adapter tests cover blocked state and transient/permanent exception classification. A real scheduled transport retry and a production recovery, security or accessibility assessment have not been performed. A read-only live-source smoke on 18 December 2026 returned zero blocking errors for the retrieved revision.
