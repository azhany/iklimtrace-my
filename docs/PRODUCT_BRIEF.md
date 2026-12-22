# Product brief — CBIT interview demonstrator
## Context
Based on the supplied low-resolution project scope photo: climate data systems, React UI, NestJS backend, data processing and GHG calculations, system integration/QA, documentation, deployment and support. Some fine print is unreadable. Treat it as project context, not a complete contractual specification.

## Problem
A public inventory CSV is useful, but its consumers also need evidence of where a value came from, its units, revisions and caveats, a repeatable validation path and a way to distinguish published inventory data from new calculations. Demonstrate a narrow solution to those problems.

## Outcomes
- Make published national values searchable and exportable by year/source, with source snapshot provenance.
- Detect missing, duplicate, invalid or inconsistent records before publishing.
- Show sector contributions, total excluding LULUCF, and net where available without double-counting.
- Separately calculate purchased-grid electricity emissions for a sample activity input with the exact regional/year factor.
- Demonstrate inspectable quality, repeatability, traceability, access workflow and release readiness.

## Personas (assumptions)
Data officer: imports a snapshot and reviews quality. Reviewer: approves or rejects a snapshot and sees issues. Analyst: compares years and exports published facts. Administrator: manages roles and reference data. Interviewer: assesses engineering trade-offs and ability to deliver.

## MVP boundaries
IN: one authoritative inventory adapter, snapshot validation, review/publication, 2-3 UI screens plus calculator, audit and reproducible CSV export, offline fixture fallback explicitly selected. OUT: full national inventory compilation, all IPCC categories, submissions to UNFCCC, real government integrations, mobile app, commercial ESG compliance, production SSO, LLM automation. 
Secondary energy/electricity datasets remain optional contextual sources; never force incompatible joins.

## Success indicators (demo targets, not measured)
- Exact repeated snapshot yields no duplicate published observations.
- Every value can be traced to source snapshot + row + validation rule version.
- 100% of seeded invalid fixtures detected, missing values not zero-filled.
- Deterministic calculation: 1000 kWh × 0.740 kgCO2e/kWh = 740.000 kgCO2e using 2024 Peninsular provisional factor.
- Publish/approve gate enforced server-side; export carries snapshot ID and units.
- Demonstrate end-to-end in 5–8 minutes and run an offline fallback without claiming synthetic values are official.
