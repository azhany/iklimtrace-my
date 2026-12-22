# Interview demo and rehearsal

This is an independent portfolio demonstrator, not an official government platform, certified report or claim of project affiliation. The 0.10 Gg reconciliation tolerance is a demo assumption. The official national inventory and the electricity estimate are separate boundaries.

## Prepare

- Run `docker compose up --build -d` and open http://127.0.0.1:5174. Local demo accounts/passwords are in README. The default fixture is synthetic and all its numbers are fabricated.
- For a clean, repeatable rehearsal that does not change existing data, use the disposable Compose test stack and commands in README. `npm run e2e` generates `artifacts/sprint04-demo.png` from synthetic/sample data.
- Optionally run `python3 scripts/live-source-smoke.py` when online. This reads the official CSV, validates it and reports the checksum; it does not write to the application database or switch to a fixture on failure. A successful live check reflects only that retrieved revision.
- A repeated import of previously published identical bytes reuses that snapshot. To demonstrate a complete submit/approve flow, use a fresh disposable test database; a published snapshot cannot be submitted again.

## Five-to-eight-minute narrative

1. **Positioning:** Explain that OpenDOSM already publishes national GHG inventory values in Gg CO2e; this demo preserves provenance and checks consistency rather than recalculating the inventory.
2. **Import:** Sign in as officer and select the explicitly labelled synthetic fixture, or choose published OpenDOSM only if online. Import, show mode, rows, SHA-256, quality findings and repeat import reuse. Synthetic values are not Malaysian statistics.
3. **Review:** Submit a valid snapshot. Sign out; as reviewer, inspect findings and approve. Explain that blocked snapshots cannot submit, the reviewer must be a different actor, and audit plus the mode-specific pointer change are transactional. The UI does not support arbitrary CSV uploads; the invalid fixture case is exercised by the isolated integration tests.
4. **Inventory:** As analyst, choose synthetic mode and year 2023. Show total excluding LULUCF, unavailable net, source row lineage and the pinned filtered CSV. No missing value is treated as zero.
5. **Separate estimator:** Select 2024, Peninsular, provisional version and 1000 kWh. Show 740.000 kg / 0.740 t CO2e, the factor and downloadable JSON receipt. Sabah yields 539.000 kg for the same activity. These are site-level illustrative estimates, not additions to the national inventory or market-based certified reports.
6. **Orchestration and evidence:** If prepared, show the optional Airflow DAG and a synthetic run, with correlation ID, import ID and snapshot ID. The DAG is manual and never approves or publishes. Show `VALIDATION.md`, the local CI checks and the decision log.

## Discussion points

- Why not just a dashboard? A credible display needs traceable snapshots, units, missing-data rules, provenance and review.
- What if the source changes? Different bytes create a new snapshot; past approved snapshots and pinned exports remain available.
- What if a factor is missing? An exact year/region/version lookup fails; no interpolation or fallback.
- Why Airflow? It demonstrates manual orchestration and observability, but is optional for a small annual dataset. The profile uses local SQLite/SequentialExecutor and demo credentials and is not production infrastructure.
- What remains? Production identity, operational secrets, security assessment, fuller accessibility and reliability testing, deployment policy and domain approval of methodologies.

## Interview preflight

Open http://127.0.0.1:5174 in a fresh tab and use the same tab for the three accounts. The selected mode persists in that tab across sign-outs. For the most predictable rehearsal, use the synthetic fixture. The reviewer sees pending reviews first. Check the short ID against the officer's selection before approving. For a blocked example, show the reconciliation difference and disabled submit control. Return to the valid snapshot before continuing.

The analyst initially sees an empty inventory until a reviewer publishes in that mode. Choose Net in the category menu with all years visible to show the 2022 and 2023 gaps. Apply 2023, then select energy to demonstrate the filtered export. Switch back to all categories to show the complete available breakdown.

For an optional online rehearsal run `node scripts/rehearse-live.cjs` after the README test suites and before removing the disposable stack. This imports and approves the checked OpenDOSM revision only in the test application on port 15174. It expects a fresh official mode, 234 observations and five estimates in 2023. If the source changes, inspect its metadata and findings before changing those expectations. The capture is saved in `artifacts/opendosm.png`.

[OpenDOSM rehearsal](../artifacts/opendosm.png) · [Synthetic inventory](../artifacts/inventory.png) · [Electricity receipt](../artifacts/sprint04-demo.png)
