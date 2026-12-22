# Agent instructions — BMAD Lite
Read README, PRODUCT_BRIEF, DOMAIN_AND_DATA, PRD, ARCHITECTURE, TECHNICAL_SPEC, DECISION_LOG, PRODUCT_TEST_PLAN, STORY_INDEX, SPRINTS and relevant skills before implementation.
1. Plan one sprint: list stories, dependencies, acceptance checks, assumptions and files to change.
2. Build vertical slices; do not scaffold every module before one useful workflow operates.
3. Maintain distinct boundaries: official published inventory != electricity consumption-derived demonstration. Never add estimates to inventory totals.
4. Preserve original input bytes, checksums, source URL and observation scope, estimates/missing status, units, factor version and audit records. Never turn missing into zero.
5. Use exact decimal arithmetic; explicit units and region/year. No factor fallback. No hidden data fabrication or claims of verified regulatory compliance.
6. Do not introduce AI, queues, microservices or cloud deployment unless a story explicitly requires them. No real credentials or confidential government data.
7. Write tests before closing stories; run lint/typecheck/unit/integration/E2E gates relevant to changes. Report unrun tests and blockers.
8. Update story status with actual evidence and decision log with changed assumptions. Do not mark planned work complete.
9. Commit in logical increments (only if user requests commits), keep README commands reproducible. Do not replace existing valid work.
