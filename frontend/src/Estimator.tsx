import { useEffect, useState } from "react";
type Factor = {
  id: string;
  year: number;
  region: string;
  version: string;
  kg_per_kwh: string;
  source_url: string;
  provisional: boolean;
};
type Receipt = {
  id: string;
  actor: string;
  created_at: string;
  input_kwh: string;
  kwh: string;
  kg_co2e_exact: string;
  kg_co2e: string;
  t_co2e: string;
  formula_version: string;
  factor_id: string;
  year: number;
  region: string;
  factor_version: string;
  factor: string;
  source_url: string;
  provisional: boolean;
  boundary: string;
  input_unit: string;
  factor_unit: string;
  notice: string;
};
async function call<T>(path: string, options?: RequestInit): Promise<T> {
  const r = await fetch("/api/v1" + path, {
    ...options,
    headers: { "Content-Type": "application/json" },
  });
  if (!r.ok) {
    const e = await r.json().catch(() => ({}));
    throw new Error(e.message || `Request failed (${r.status})`);
  }
  return r.json() as Promise<T>;
}
export default function Estimator() {
  const [year, setYear] = useState(""),
    [region, setRegion] = useState(""),
    [version, setVersion] = useState(""),
    [kwh, setKwh] = useState("");
  const [factor, setFactor] = useState<Factor | null>(null),
    [receipt, setReceipt] = useState<Receipt | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [receiptId, setReceiptId] = useState("");
  useEffect(() => {
    let current = true;
    setFactor(null);
    setReceipt(null);
    setError("");
    if (!year || !region || !version) return;
    const params = new URLSearchParams({
      year,
      region,
      factorVersion: version,
    });
    call<Factor>("/factors?" + params)
      .then((f) => {
        if (current) setFactor(f);
      })
      .catch((e) => {
        if (current) setError(e.message);
      });
    return () => {
      current = false;
    };
  }, [year, region, version]);
  const calculate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setReceipt(null);
    setBusy(true);
    try {
      setReceipt(
        await call<Receipt>("/estimates", {
          method: "POST",
          body: JSON.stringify({
            year: Number(year),
            region,
            factorVersion: version,
            kwh,
          }),
        }),
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Calculation failed");
    } finally {
      setBusy(false);
    }
  };
  const load = async () => {
    setReceipt(null);
    setError("");
    setBusy(true);
    try {
      setReceipt(
        await call<Receipt>(
          "/estimates/" + encodeURIComponent(receiptId.trim()),
        ),
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Receipt unavailable");
    } finally {
      setBusy(false);
    }
  };
  const save = () => {
    if (!receipt) return;
    const blob = new Blob([JSON.stringify(receipt, null, 2) + "\n"], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `iklimtrace-estimate-${receipt.id}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return (
    <>
      <div className="heading">
        <div>
          <p className="eyebrow">SEPARATE DEMONSTRATOR</p>
          <h2>Electricity estimator</h2>
          <p>
            Illustrative purchased-grid electricity for one site, region and
            year.
          </p>
        </div>
      </div>
      <div className="modebar">
        <p>
          <strong>Separate from national inventory.</strong> This provisional
          estimate is not a certified or market-based report and must not be
          added to inventory totals.
        </p>
      </div>
      <div className="grid">
        <section className="card">
          <h3>Activity and factor</h3>
          <form onSubmit={calculate}>
            <fieldset disabled={busy}>
              <label>
                Year
                <select
                  required
                  value={year}
                  onChange={(e) => setYear(e.target.value)}
                >
                  <option value="">Select year</option>
                  <option>2022</option>
                  <option>2023</option>
                  <option>2024</option>
                </select>
              </label>
              <label>
                Grid region
                <select
                  required
                  value={region}
                  onChange={(e) => setRegion(e.target.value)}
                >
                  <option value="">Select region</option>
                  <option value="peninsular">Peninsular Malaysia</option>
                  <option value="sabah">Sabah</option>
                  <option value="sarawak">Sarawak</option>
                </select>
              </label>
              <label>
                Factor version
                <select
                  required
                  value={version}
                  onChange={(e) => setVersion(e.target.value)}
                >
                  <option value="">Select version</option>
                  <option value="st-2022-2024-provisional">
                    2022–2024 provisional
                  </option>
                </select>
              </label>
              <label>
                Electricity consumption (kWh)
                <input
                  type="text"
                  inputMode="decimal"
                  required
                  value={kwh}
                  onChange={(e) => {
                    setError("");
                    setKwh(e.target.value);
                    setReceipt(null);
                  }}
                  placeholder="e.g. 1000"
                />
              </label>
              {factor && (
                <p className="factor-preview">
                  Factor: <strong>{factor.kg_per_kwh} kg CO₂e/kWh</strong> ·{" "}
                  {factor.year}, {factor.region} · provisional
                  <br />
                  <a href={factor.source_url}>Energy Commission source</a>
                </p>
              )}
              <button disabled={busy || !factor}>Calculate and save</button>
            </fieldset>
          </form>
          <p className="muted">
            Enter a decimal between 0 and 1,000,000,000 kWh, with at most 12
            decimal places. No factor is inferred for another year or region.
          </p>
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
        </section>
        <section className="card">
          <h3>Estimate receipt</h3>
          {!receipt ? (
            <p>
              No estimate yet. Choose the year, region and factor version, then
              enter activity.
            </p>
          ) : (
            <>
              <div className="stats">
                <div>
                  <span>Emissions</span>
                  <strong>
                    {receipt.kg_co2e} <small>kg CO₂e</small>
                  </strong>
                </div>
                <div>
                  <span>Equivalent</span>
                  <strong>
                    {receipt.t_co2e} <small>t CO₂e</small>
                  </strong>
                </div>
              </div>
              <dl>
                <dt>Input</dt>
                <dd>{receipt.input_kwh} kWh</dd>
                <dt>Factor</dt>
                <dd>{receipt.factor} kg CO₂e/kWh</dd>
                <dt>Region / year</dt>
                <dd>
                  {receipt.region} / {receipt.year}
                </dd>
                <dt>Factor version</dt>
                <dd>{receipt.factor_version} · provisional</dd>
                <dt>Factor ID</dt>
                <dd className="hash">{receipt.factor_id}</dd>
                <dt>Exact product</dt>
                <dd>{receipt.kg_co2e_exact} kg CO₂e</dd>
                <dt>Formula</dt>
                <dd>{receipt.formula_version}: kWh × kg CO₂e/kWh</dd>
                <dt>Receipt ID</dt>
                <dd className="hash">{receipt.id}</dd>
                <dt>Created</dt>
                <dd>{new Date(receipt.created_at).toLocaleString()}</dd>
              </dl>
              <p className="muted">
                Rounded half-up to three decimal places for display.{" "}
                {receipt.notice}
              </p>
              <p>
                <a href={receipt.source_url}>
                  Energy Commission: Grid Emission Factor in Malaysia 2022–2024
                  (Provisional)
                </a>
              </p>
              <button className="secondary" onClick={save}>
                Download receipt JSON
              </button>
            </>
          )}
          <hr />
          <label>
            Retrieve an earlier receipt by ID
            <input
              disabled={busy}
              value={receiptId}
              onChange={(e) => setReceiptId(e.target.value)}
            />
          </label>
          <button
            className="secondary"
            disabled={busy || !receiptId.trim()}
            onClick={load}
          >
            Retrieve receipt
          </button>
        </section>
      </div>
    </>
  );
}
