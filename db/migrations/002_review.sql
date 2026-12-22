ALTER TABLE snapshot DROP CONSTRAINT snapshot_state_check;
ALTER TABLE snapshot ADD CONSTRAINT snapshot_state_check CHECK (state IN ('READY_FOR_REVIEW','BLOCKED','IN_REVIEW','PUBLISHED','REJECTED'));
ALTER TABLE snapshot ADD COLUMN submitted_by text, ADD COLUMN reviewed_by text, ADD COLUMN review_reason text;
ALTER TABLE snapshot ADD CONSTRAINT distinct_reviewer CHECK (reviewed_by IS NULL OR submitted_by IS NULL OR reviewed_by <> submitted_by);
CREATE TABLE active_snapshot (source_id text NOT NULL REFERENCES data_source(id), mode text NOT NULL CHECK(mode IN ('published','synthetic')), snapshot_id uuid NOT NULL REFERENCES snapshot(id), PRIMARY KEY(source_id,mode));
CREATE TABLE demo_session (token_hash text PRIMARY KEY, actor text NOT NULL, role text NOT NULL CHECK(role IN ('officer','reviewer','analyst')), expires_at timestamptz NOT NULL);
CREATE INDEX session_expiry_idx ON demo_session(expires_at);
