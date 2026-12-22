-- Proposed PostgreSQL schema; not executed. Application transaction and roles still required.
CREATE TABLE data_source (
  id text PRIMARY KEY, catalogue_url text NOT NULL, data_url text NOT NULL, license text
);
CREATE TABLE snapshot (
  id uuid PRIMARY KEY, source_id text NOT NULL REFERENCES data_source,
  mode text NOT NULL CHECK(mode IN ('published','synthetic')),
  sha256 char(64) NOT NULL CHECK(sha256 ~ '^[0-9a-f]{64}$'),
  raw_storage_key text NOT NULL, retrieved_at timestamptz NOT NULL,
  source_url text NOT NULL, metadata jsonb NOT NULL DEFAULT '{}',
  rule_version text NOT NULL, tolerance_gg numeric NOT NULL CHECK(tolerance_gg >= 0),
  state text NOT NULL CHECK(state IN ('STAGED','READY','BLOCKED','IN_REVIEW','PUBLISHED','REJECTED')),
  submitted_by text, reviewed_by text,
  CHECK (submitted_by IS NULL OR reviewed_by IS NULL OR submitted_by <> reviewed_by),
  UNIQUE (source_id,mode,sha256), UNIQUE(id,source_id,mode)
);
CREATE TABLE import_run (
  id uuid PRIMARY KEY, source_id text REFERENCES data_source, snapshot_id uuid REFERENCES snapshot,
  started_at timestamptz NOT NULL DEFAULT now(), finished_at timestamptz, state text NOT NULL CHECK(state IN('QUEUED','RUNNING','SUCCEEDED','FAILED')),
  counts jsonb NOT NULL DEFAULT '{}', correlation_id text NOT NULL UNIQUE
);
CREATE TABLE raw_row (
  snapshot_id uuid NOT NULL REFERENCES snapshot, row_no integer NOT NULL CHECK(row_no > 0), payload jsonb NOT NULL,
  PRIMARY KEY(snapshot_id,row_no)
);
CREATE TABLE observation (
  snapshot_id uuid NOT NULL, row_no integer NOT NULL,
  period date NOT NULL CHECK(extract(month from period)=1 AND extract(day from period)=1),
  source text NOT NULL CHECK(source IN ('total','net','energy','industrial_processes','agriculture','waste','lulucf')),
  value_gg numeric NOT NULL CHECK(value_gg::text NOT IN ('NaN','Infinity','-Infinity')),
  status text NOT NULL CHECK(status IN ('submitted','estimated','synthetic','unverified')),
  CHECK(source IN ('net','lulucf') OR value_gg >= 0),
  PRIMARY KEY(snapshot_id,period,source),
  FOREIGN KEY(snapshot_id,row_no) REFERENCES raw_row(snapshot_id,row_no)
);
CREATE TABLE quality_finding (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, snapshot_id uuid NOT NULL REFERENCES snapshot,
  rule_id text NOT NULL, severity text NOT NULL CHECK(severity IN('ERROR','WARN','INFO')),
  row_no integer, period date, source text, detail jsonb NOT NULL
);
CREATE TABLE active_snapshot (
  source_id text NOT NULL, mode text NOT NULL, snapshot_id uuid NOT NULL,
  PRIMARY KEY(source_id,mode), FOREIGN KEY(snapshot_id,source_id,mode) REFERENCES snapshot(id,source_id,mode)
);
CREATE TABLE factor (
  id uuid PRIMARY KEY, year integer NOT NULL, region text NOT NULL CHECK(region IN('peninsular','sabah','sarawak')),
  version text NOT NULL, kg_per_kwh numeric NOT NULL CHECK(kg_per_kwh > 0 AND kg_per_kwh::text NOT IN ('NaN','Infinity','-Infinity')),
  source_url text NOT NULL, provisional boolean NOT NULL, UNIQUE(year,region,version)
);
CREATE TABLE estimate (
  id uuid PRIMARY KEY, actor text NOT NULL, factor_id uuid NOT NULL REFERENCES factor,
  kwh numeric NOT NULL CHECK(kwh >= 0 AND kwh <= 1000000000),
  result_kg numeric NOT NULL CHECK(result_kg >= 0 AND result_kg::text NOT IN ('NaN','Infinity','-Infinity')),
  formula_version text NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE audit_event (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, actor text NOT NULL,
  at timestamptz NOT NULL DEFAULT now(), entity_type text NOT NULL, entity_id text NOT NULL,
  action text NOT NULL, outcome text NOT NULL, correlation_id text NOT NULL, context jsonb NOT NULL DEFAULT '{}'
);
-- Explicit review/publish check, lock and audit must be done transactionally in application.
CREATE INDEX observation_period_idx ON observation(snapshot_id,period);
CREATE INDEX findings_snapshot_idx ON quality_finding(snapshot_id,severity);
CREATE INDEX audit_time_idx ON audit_event(at DESC);
