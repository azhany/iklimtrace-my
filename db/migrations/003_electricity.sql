-- The nine values transcribe the Energy Commission's provisional publication.
CREATE TABLE grid_factor (
 id uuid PRIMARY KEY, year integer NOT NULL, region text NOT NULL CHECK(region IN ('peninsular','sabah','sarawak')),
 version text NOT NULL, kg_per_kwh numeric NOT NULL CHECK(kg_per_kwh > 0 AND kg_per_kwh::text NOT IN ('NaN','Infinity','-Infinity')),
 source_url text NOT NULL, provisional boolean NOT NULL, UNIQUE(year,region,version)
);
INSERT INTO grid_factor(id,year,region,version,kg_per_kwh,source_url,provisional) VALUES
('00000000-0000-4000-8000-000000002201',2022,'peninsular','st-2022-2024-provisional',0.769,'https://myenergystats.st.gov.my/documents/d/guest/grid-emission-factor-gef-in-malaysia-2022-2024-provisional-',true),
('00000000-0000-4000-8000-000000002202',2022,'sabah','st-2022-2024-provisional',0.531,'https://myenergystats.st.gov.my/documents/d/guest/grid-emission-factor-gef-in-malaysia-2022-2024-provisional-',true),
('00000000-0000-4000-8000-000000002203',2022,'sarawak','st-2022-2024-provisional',0.199,'https://myenergystats.st.gov.my/documents/d/guest/grid-emission-factor-gef-in-malaysia-2022-2024-provisional-',true),
('00000000-0000-4000-8000-000000002301',2023,'peninsular','st-2022-2024-provisional',0.760,'https://myenergystats.st.gov.my/documents/d/guest/grid-emission-factor-gef-in-malaysia-2022-2024-provisional-',true),
('00000000-0000-4000-8000-000000002302',2023,'sabah','st-2022-2024-provisional',0.545,'https://myenergystats.st.gov.my/documents/d/guest/grid-emission-factor-gef-in-malaysia-2022-2024-provisional-',true),
('00000000-0000-4000-8000-000000002303',2023,'sarawak','st-2022-2024-provisional',0.206,'https://myenergystats.st.gov.my/documents/d/guest/grid-emission-factor-gef-in-malaysia-2022-2024-provisional-',true),
('00000000-0000-4000-8000-000000002401',2024,'peninsular','st-2022-2024-provisional',0.740,'https://myenergystats.st.gov.my/documents/d/guest/grid-emission-factor-gef-in-malaysia-2022-2024-provisional-',true),
('00000000-0000-4000-8000-000000002402',2024,'sabah','st-2022-2024-provisional',0.539,'https://myenergystats.st.gov.my/documents/d/guest/grid-emission-factor-gef-in-malaysia-2022-2024-provisional-',true),
('00000000-0000-4000-8000-000000002403',2024,'sarawak','st-2022-2024-provisional',0.199,'https://myenergystats.st.gov.my/documents/d/guest/grid-emission-factor-gef-in-malaysia-2022-2024-provisional-',true);
CREATE TABLE electricity_estimate (
 id uuid PRIMARY KEY, actor text NOT NULL, factor_id uuid NOT NULL REFERENCES grid_factor(id),
 kwh numeric NOT NULL CHECK(kwh >= 0 AND kwh <= 1000000000 AND kwh::text NOT IN ('NaN','Infinity','-Infinity')),
 input_kwh text NOT NULL, result_kg numeric NOT NULL CHECK(result_kg >= 0), formula_version text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE FUNCTION prevent_electricity_record_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'Electricity factors and estimates are immutable; create a new version'; END $$;
CREATE TRIGGER grid_factor_immutable BEFORE UPDATE OR DELETE ON grid_factor FOR EACH ROW EXECUTE FUNCTION prevent_electricity_record_change();
CREATE TRIGGER electricity_estimate_immutable BEFORE UPDATE OR DELETE ON electricity_estimate FOR EACH ROW EXECUTE FUNCTION prevent_electricity_record_change();
