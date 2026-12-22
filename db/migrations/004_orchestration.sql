ALTER TABLE import_run ADD COLUMN correlation_id text;
CREATE INDEX import_run_correlation_idx ON import_run(correlation_id) WHERE correlation_id IS NOT NULL;
