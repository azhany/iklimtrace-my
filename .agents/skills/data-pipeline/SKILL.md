---
name: data-pipeline
description: Implement source ingestion, quality checks, metadata and orchestration.
---
Use registered sources, bounded fetch, immutable raw bytes and SHA. Idempotent by source/mode/content; stage in transactions; validate before review. Use distinct statuses, retries only for transient errors, structured metrics. Preserve row provenance and never silently switch fixtures. See TECHNICAL_SPEC, PRODUCT_TEST_PLAN.
