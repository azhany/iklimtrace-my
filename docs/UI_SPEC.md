# UI / interaction specification
Design for desktop interview demo and responsive use; simple neutral surfaces, clear status labels, no decorative clutter. Real published vs synthetic status persists across every screen.

1. Inventory overview — source + snapshot SHA short, retrieval time, units, source link; selected-year total excluding LULUCF, net (unavailable where missing), sector composition (components only), annual chart with estimates dashed/marked individually and gaps. Filters for year, source category, data mode. Click value to open lineage drawer (original row, snapshot, validation details). Export selected snapshot.
2. Import & quality — start official import or explicit offline synthetic run, job progress, counts and found issues, dataset version details, reconciliation table with exact differences, review/approve/reject controls limited by role; blocked publication explanation.
3. Electricity estimator — region, year, decimal kWh input, factor version/source/notice, calculation preview, kg and t result, save/receipt, empty/error handling. Label “Illustrative electricity estimate — separate from national inventory.” No implicit regional/year defaults without showing them.
4. Audit and settings — simple read-only audit table for reviewers; demo role selector should use distinct authenticated demo accounts, not client-side privilege toggle. Source registry visible; no arbitrary URL field.

Accessibility: keyboard inputs, explicit labels, focused errors, sufficient contrast, no color-only status, responsive tables or horizontal scroll, empty and loading states.
