# Domain and data model
## Two separate analytical boundaries
**A: National inventory snapshot.** Already calculated and published aggregate annual data. Import, validate, display, reconcile and export. Do not recalculate national emissions from unrelated open datasets.
**B: Electricity estimate.** User-entered demo activity for one site, one region, one year, kWh. Use published provisional GEF. Private illustrative consumption estimate, not an incremental national inventory item. No sum/join with A, no regulatory/compliance claim.

## Inventory data contract
Header: date,source,emissions. Date YYYY-01-01 (one annual period), source keys total, energy, industrial_processes, agriculture, waste, lulucf, net; emissions decimal Gg CO2e. Natural key within snapshot: (date,source). Source total excludes LULUCF; net includes signed LULUCF. For catalogue release reviewed, 2022–23 estimates for available values; LULUCF & net absent. Keep publication status distinct from operational approval.
- Validate header and date, supported source, finite decimals; disallow negative in emitting sectors and gross total. Allow signed LULUCF and net.
- Missing net/LULUCF neither zero nor inferred for display. Show not available; other missing fields are quality findings.
- Reconcile published total to energy + industrial_processes + agriculture + waste, and net to total + LULUCF when all fields exist. Tolerance 0.10 Gg is a demonstrator assumption (not official), configurable and reviewable. Above threshold blocks publication pending investigation; never overwrite published value.
- Flag unknown future coverage for human review; source metadata/version must be verified before assigning status.
- Never sum total alongside component sectors; never compare net and gross as equivalent. For display 1 Gg = 1000 t = 1,000,000 kg. Gg to Mt divide by 1000.
- Ingest raw bytes into immutable snapshot; row index and raw values preserved, metrics include counts, coverage and discrepancies. Invalid file retained quarantined. A new source revision creates new snapshot; old reports remain pinned.
- Validation approval is not official certification. In production domain owner determines acceptable thresholds and missing coverage.

## Grid electricity contract
Factor registry: year, region (peninsular/sabah/sarawak), factor_kg_per_kwh, version, source URL, provisional flag. Gg CO2e/GWh numerically equals kg CO2e/kWh (both numerator/denominator scaled by 10^6).
Formula: kg CO2e = kWh × kg CO2e/kWh; tonne = kg/1000. Use decimals, round half-up for display to 3 places; retain product precision. Require explicit year + region + factor version; reject missing matches, nonfinite, negative and > 1,000,000,000 kWh for demo input limit. No annual inference. 1000 kWh × 0.740 in 2024 Peninsular = 740 kg = 0.740 t. Provisional flag on all outputs. No assertion of market-based or regulatory reporting equivalence.
For future multi-site/monthly estimates, require spatial/time mapping and boundary review. For combustion, require appropriate activity data, energy conversions, factors, gas/GWP versions and validated methodology. Excluded for MVP.

## Quality and provenance
Transparency, accuracy, consistency, completeness, comparability guide checks; not evidence of formal compliance. Dataset owner publishes revisions; pipeline owner preserves provenance; domain reviewer adjudicates discrepancies. Monitor invalid count, missing expected pairs, duplicate count, reconciliation discrepancies and job duration.
