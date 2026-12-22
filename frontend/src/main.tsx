import React, { useCallback, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "./style.css";
import Estimator from "./Estimator";
type User = { actor: string; role: "officer" | "reviewer" | "analyst" };
type Snapshot = {
  id: string;
  mode: string;
  state: string;
  sha256: string;
  retrieved_at: string;
  rows_received: number;
  valid_rows: number;
  errors: number;
  submitted_by: string | null;
  review_reason: string | null;
};
type AuditEvent = {
  id: string;
  at: string;
  actor: string;
  entity_type: string;
  entity_id: string;
  action: string;
  outcome: string;
};
type ImportRun = {
  id: string;
  correlation_id: string | null;
  mode: string;
  state: string;
  started_at: string;
  finished_at: string | null;
  error: string | null;
};
type Finding = {
  rule_id: string;
  severity: string;
  message: string;
  year?: number;
  period?: string;
  published?: string;
  expected?: string;
  row?: number;
  source?: string;
  delta?: string;
};
type Observation = {
  date: string;
  source: string;
  value: string;
  raw_value: string;
  status: string;
  unit: string;
  row_no: number;
};
type Inventory = {
  snapshot: null | {
    id: string;
    mode: string;
    sha256: string;
    retrieved_at: string;
    source_url: string;
    rule_version: string;
  };
  observations: Observation[];
};
async function api<T>(path: string, options?: RequestInit): Promise<T> {
  const r = await fetch("/api/v1" + path, {
    ...options,
    headers: { "Content-Type": "application/json", ...options?.headers },
  });
  if (!r.ok) {
    const error = await r.json().catch(() => ({}));
    throw new Error(error.message || `Request failed (${r.status})`);
  }
  return r.json() as Promise<T>;
}
const post = (body: unknown = {}) => ({
  method: "POST",
  body: JSON.stringify(body),
});
function App() {
  const [generation, reset] = useState(0);
  return <Workspace key={generation} reset={() => reset((n) => n + 1)} />;
}
function Workspace({ reset }: { reset: () => void }) {
  const [user, setUser] = useState<User | null>(null),
    [username, setUsername] = useState("officer"),
    [password, setPassword] = useState(""),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<"inventory" | "imports" | "estimator">(
      "inventory",
    ),
    [mode, setMode] = useState<"synthetic" | "published">(() =>
      sessionStorage.getItem("inventory-mode") === "published"
        ? "published"
        : "synthetic",
    ),
    [snapshots, setSnapshots] = useState<Snapshot[]>([]),
    [runs, setRuns] = useState<ImportRun[]>([]),
    [audit, setAudit] = useState<AuditEvent[]>([]),
    [choice, setSelected] = useState(""),
    [findings, setFindings] = useState<Finding[]>([]),
    [offset, setOffset] = useState(0),
    [reason, setReason] = useState("");
  const [data, setData] = useState<Inventory | null>(null),
    [year, setYear] = useState(""),
    [yearInput, setYearInput] = useState(""),
    [category, setCategory] = useState("all"),
    [lineage, setLineage] = useState<Observation | null>(null);
  const [reload, setReload] = useState(0);
  const [loading, setLoading] = useState(true);
  const [inventoryError, setInventoryError] = useState("");
  const available = snapshots.filter((s) => s.mode === mode);
  const priority = user?.role === "reviewer" ? "IN_REVIEW" : "READY_FOR_REVIEW";
  const selected =
    (
      available.find((s) => s.id === choice) ??
      available.find((s) => s.state === priority) ??
      available[0]
    )?.id || "";
  const refreshSnapshots = useCallback(async () => {
    if (user?.role === "officer" || user?.role === "reviewer") {
      const [records, history, events] = await Promise.all([
        api<Snapshot[]>("/snapshots"),
        api<ImportRun[]>("/imports"),
        user.role === "reviewer" ? api<AuditEvent[]>("/audit") : [],
      ]);
      setSnapshots(records);
      setRuns(history);
      setAudit(events);
    }
  }, [user]);
  useEffect(() => {
    let active = true;
    api<User>("/session")
      .then((u) => {
        if (active) setUser(u);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    if (tab === "imports")
      refreshSnapshots().catch((e) => setMessage(e.message));
  }, [tab, refreshSnapshots]);
  useEffect(() => {
    if (!user || tab !== "inventory") return;
    const controller = new AbortController();
    setData(null);
    setInventoryError("");
    setLineage(null);
    const q = new URLSearchParams({ mode });
    if (year) {
      q.set("fromYear", year);
      q.set("toYear", year);
    }
    api<Inventory>("/inventory?" + q, { signal: controller.signal })
      .then((result) => {
        if (!controller.signal.aborted) setData(result);
      })
      .catch((e) => {
        if (!controller.signal.aborted) setInventoryError(e.message);
      });
    return () => controller.abort();
  }, [user, tab, mode, year, reload]);
  useEffect(() => {
    let active = true;
    setFindings([]);
    if (selected && tab === "imports")
      api<Finding[]>(`/snapshots/${selected}/findings?offset=${offset}`)
        .then((rows) => {
          const seen = new Set<string>();
          const unique = rows.filter((f) => {
            if (f.rule_id !== "MISSING_EXPECTED" || f.severity !== "INFO")
              return true;
            const key = [f.year ?? f.period?.slice(0, 4), f.source].join("/");
            if (seen.has(key)) return false;
            seen.add(key);
            return true;
          });
          if (active) setFindings(unique);
        })
        .catch((e) => {
          if (active) setMessage(e.message);
        });
    return () => {
      active = false;
    };
  }, [selected, offset, tab]);
  if (loading) return <main className="login">Checking session…</main>;
  const perform = async (fn: () => Promise<void>) => {
    setMessage("");
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Something went wrong");
      if (user?.role === "officer" || user?.role === "reviewer")
        refreshSnapshots().catch(() => {});
    } finally {
      setBusy(false);
    }
  };
  const signIn = (e: React.FormEvent) => {
    e.preventDefault();
    void perform(async () => {
      const u = await api<User>("/session", post({ username, password }));
      setPassword("");
      setUser(u);
      setTab(u.role === "analyst" ? "inventory" : "imports");
    });
  };
  const signOut = () =>
    void perform(async () => {
      try {
        await api("/logout", post());
      } finally {
        reset();
      }
    });
  const importData = () =>
    void perform(async () => {
      const r = await api<{
        snapshotId: string;
        state: string;
        reused: boolean;
      }>("/imports", post({ sourceId: "dosm_ghg", mode }));
      await refreshSnapshots();
      setReason("");
      setSelected(r.snapshotId);
      setOffset(0);
      setMessage(
        `Import ${r.reused ? "reused a snapshot" : "complete"}: ${r.state}`,
      );
    });
  const act = (action: "submit" | "approve" | "reject") =>
    void perform(async () => {
      await api(
        `/snapshots/${selected}/${action}`,
        post(action === "reject" ? { reason } : {}),
      );
      setReason("");
      await refreshSnapshots();
      setReload((n) => n + 1);
      setMessage(
        `Snapshot ${action === "submit" ? "submitted" : action === "approve" ? "published" : "rejected"}.`,
      );
    });
  const current = snapshots.find((s) => s.id === selected);
  const shown =
    data?.observations.filter(
      (o) => category === "all" || o.source === category,
    ) || [];
  const summary = (source: string) => {
    const item = data?.observations.find((o) => o.source === source);
    return item ? (
      <>
        {item.value} <small>Gg CO₂e · {item.status}</small>
      </>
    ) : (
      "Not available"
    );
  };
  const exportQuery = new URLSearchParams({
    mode,
    snapshotId: data?.snapshot?.id || "",
  });
  if (year) {
    exportQuery.set("fromYear", year);
    exportQuery.set("toYear", year);
  }
  if (category !== "all") exportQuery.set("category", category);
  if (!user)
    return (
      <main className="login">
        <p className="eyebrow">INDEPENDENT PORTFOLIO DEMONSTRATOR</p>
        <h1>
          IklimTrace <span>MY</span>
        </h1>
        <p>Traceable greenhouse gas inventory data, from source to review.</p>
        <form onSubmit={signIn} className="card">
          <h2>Sign in to the local demo</h2>
          <label>
            Demo account
            <select
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            >
              <option>officer</option>
              <option>reviewer</option>
              <option>analyst</option>
            </select>
          </label>
          <label>
            Password
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="current-password"
            />
          </label>
          <button disabled={busy}>Sign in</button>
          <p className="muted">
            Local demo passwords: demo-officer, demo-reviewer, demo-analyst.
          </p>
        </form>
        {message && (
          <p role="alert" className="error">
            {message}
          </p>
        )}
        <Footer />
      </main>
    );
  return (
    <>
      <header>
        <div className="shell top">
          <div>
            <span className="eyebrow">INDEPENDENT PORTFOLIO DEMONSTRATOR</span>
            <h1>
              IklimTrace <span>MY</span>
            </h1>
          </div>
          <div className="account">
            Signed in as <strong>{user.actor}</strong> · {user.role}{" "}
            <button className="secondary" disabled={busy} onClick={signOut}>
              Sign out
            </button>
          </div>
        </div>
      </header>
      <main className="shell">
        <nav aria-label="Main navigation">
          <button
            className={tab === "inventory" ? "active" : "tab"}
            onClick={() => {
              setMessage("");
              setData(null);
              setTab("inventory");
              setReload((n) => n + 1);
            }}
          >
            Inventory
          </button>
          {user.role !== "analyst" && (
            <button
              className={tab === "imports" ? "active" : "tab"}
              onClick={() => {
                setMessage("");
                if (tab !== "imports") {
                  setTab("imports");
                  return;
                }
                void refreshSnapshots().catch((e) => setMessage(e.message));
              }}
            >
              Imports &amp; review
            </button>
          )}
          {user.role === "analyst" && (
            <button
              className={tab === "estimator" ? "active" : "tab"}
              onClick={() => {
                setMessage("");
                setTab("estimator");
              }}
            >
              Electricity estimator
            </button>
          )}
        </nav>
        {tab !== "estimator" && (
          <div className="modebar">
            <label>
              Data mode
              <select
                disabled={busy}
                aria-label="Data mode"
                value={mode}
                onChange={(e) => {
                  setData(null);
                  setMessage("");
                  setSelected("");
                  setReason("");
                  setFindings([]);
                  setOffset(0);
                  sessionStorage.setItem("inventory-mode", e.target.value);
                  setMode(e.target.value as "synthetic" | "published");
                  setLineage(null);
                }}
              >
                <option value="synthetic">Synthetic fixture</option>
                <option value="published">Published OpenDOSM</option>
              </select>
            </label>
            <p>
              {mode === "synthetic" ? (
                <strong>
                  Synthetic sample — fabricated values, not Malaysian
                  statistics.
                </strong>
              ) : (
                "Published inventory values from OpenDOSM; 2022–23 values are estimates."
              )}
            </p>
          </div>
        )}
        {message && (
          <p role="status" className="notice">
            {message}
          </p>
        )}
        {tab === "estimator" ? (
          <Estimator />
        ) : tab === "imports" && user.role !== "analyst" ? (
          <>
            <div className="heading">
              <div>
                <p className="eyebrow">DATA OPERATIONS</p>
                <h2>Imports &amp; review</h2>
                <p>
                  Inspect validation findings before submitting or publishing a
                  snapshot.
                </p>
              </div>
              {user.role === "officer" && (
                <button disabled={busy} onClick={importData}>
                  {busy ? "Importing…" : "Import selected mode"}
                </button>
              )}
            </div>
            <div className="grid">
              <section className="card">
                <h3>Snapshots</h3>
                {available.length === 0 ? (
                  <p>No imports in this mode.</p>
                ) : (
                  <label>
                    Select snapshot
                    <select
                      disabled={busy}
                      aria-label="Select snapshot"
                      value={selected}
                      onChange={(e) => {
                        setReason("");
                        setMessage("");
                        setFindings([]);
                        setSelected(e.target.value);
                        setOffset(0);
                      }}
                    >
                      {available.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.mode} · {s.state} · {s.id.slice(0, 8)}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                {current && (
                  <>
                    <dl>
                      <dt>Status</dt>
                      <dd>{current.state}</dd>
                      <dt>Mode</dt>
                      <dd>
                        {current.mode === "synthetic"
                          ? "Synthetic — fabricated"
                          : "Published OpenDOSM"}
                      </dd>
                      <dt>Rows / valid</dt>
                      <dd>
                        {current.rows_received} / {current.valid_rows}
                      </dd>
                      <dt>Blocking errors</dt>
                      <dd>{current.errors}</dd>
                      <dt>Retrieved</dt>
                      <dd>{new Date(current.retrieved_at).toLocaleString()}</dd>
                      <dt>SHA-256</dt>
                      <dd className="hash">{current.sha256}</dd>
                    </dl>
                    {current.review_reason && (
                      <p>Rejection reason: {current.review_reason}</p>
                    )}
                    {user.role === "officer" && (
                      <button
                        disabled={busy || current.state !== "READY_FOR_REVIEW"}
                        onClick={() => act("submit")}
                      >
                        Submit for review
                      </button>
                    )}
                    {user.role === "reviewer" && (
                      <>
                        <p>Submitted by: {current.submitted_by || "—"}</p>
                        <button
                          disabled={busy || current.state !== "IN_REVIEW"}
                          onClick={() => act("approve")}
                        >
                          Approve and publish
                        </button>
                        <label>
                          Rejection reason
                          <input
                            value={reason}
                            onChange={(e) => setReason(e.target.value)}
                            maxLength={500}
                          />
                        </label>
                        <button
                          className="secondary"
                          disabled={
                            busy ||
                            current.state !== "IN_REVIEW" ||
                            !reason.trim()
                          }
                          onClick={() => act("reject")}
                        >
                          Reject snapshot
                        </button>
                      </>
                    )}
                  </>
                )}
              </section>
              <section className="card">
                <h3>Quality findings</h3>
                <p className="muted">
                  Demo reconciliation tolerance: 0.10 Gg. A blocking error
                  prevents review.
                </p>
                {!current ? (
                  <p>Select a snapshot.</p>
                ) : findings.length === 0 ? (
                  <p>No findings on this page.</p>
                ) : (
                  <ul className="findings">
                    {findings.map((f, i) => (
                      <li key={i}>
                        <strong>
                          {f.severity} · {f.rule_id}
                        </strong>
                        <br />
                        {f.message}
                        {f.year || f.period
                          ? ` · ${f.year ?? f.period?.slice(0, 4)}`
                          : ""}
                        {f.row ? ` · row ${f.row}` : ""}
                        {f.source ? ` · ${f.source}` : ""}
                        {f.expected
                          ? ` · reported ${f.published}, expected ${f.expected}`
                          : ""}
                        {f.delta ? ` · difference ${f.delta} Gg` : ""}
                      </li>
                    ))}
                  </ul>
                )}
                <div className="pager">
                  <button
                    className="secondary"
                    disabled={offset === 0}
                    onClick={() => setOffset(Math.max(0, offset - 100))}
                  >
                    Previous
                  </button>
                  <button
                    className="secondary"
                    disabled={findings.length < 100}
                    onClick={() => setOffset(offset + 100)}
                  >
                    Next
                  </button>
                </div>
              </section>
            </div>
            <section className="card runlist">
              <h3>Recent import runs · all modes</h3>
              {runs.length === 0 ? (
                <p>No import runs yet.</p>
              ) : (
                <div className="tablewrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Started</th>
                        <th>Mode</th>
                        <th>Outcome</th>
                        <th>Duration</th>
                        <th>Details</th>
                      </tr>
                    </thead>
                    <tbody>
                      {runs.map((r) => (
                        <tr key={r.id}>
                          <td>{new Date(r.started_at).toLocaleString()}</td>
                          <td>{r.mode}</td>
                          <td>{r.state}</td>
                          <td>
                            {r.finished_at
                              ? `${((Date.parse(r.finished_at) - Date.parse(r.started_at)) / 1000).toFixed(2)} s`
                              : "In progress"}
                          </td>
                          <td>
                            {r.error || r.correlation_id || r.id.slice(0, 8)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
            {user.role === "reviewer" && (
              <section className="card runlist">
                <h3>Recent audit events · all modes</h3>
                {audit.length === 0 ? (
                  <p>No audit events yet.</p>
                ) : (
                  <div className="tablewrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Time</th>
                          <th>Actor</th>
                          <th>Action</th>
                          <th>Entity</th>
                          <th>Outcome</th>
                        </tr>
                      </thead>
                      <tbody>
                        {audit.map((a) => (
                          <tr key={a.id}>
                            <td>{new Date(a.at).toLocaleString()}</td>
                            <td>{a.actor}</td>
                            <td>{a.action}</td>
                            <td>
                              {a.entity_type} · {a.entity_id.slice(0, 8)}
                            </td>
                            <td>{a.outcome}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            )}
          </>
        ) : (
          <>
            <div className="heading">
              <div>
                <p className="eyebrow">NATIONAL INVENTORY</p>
                <h2>Inventory overview</h2>
                <p>
                  Explore a reviewed snapshot and trace each value to its source
                  row.
                </p>
              </div>
            </div>
            <section className="card">
              <div className="filters">
                <label>
                  Year (optional)
                  <input
                    type="number"
                    min="1000"
                    max="9999"
                    placeholder="All years"
                    value={yearInput}
                    onChange={(e) => setYearInput(e.target.value)}
                  />
                </label>
                <button
                  className="secondary"
                  onClick={() => {
                    if (yearInput && !/^[1-9]\d{3}$/.test(yearInput)) {
                      setMessage("Enter a four-digit year.");
                      return;
                    }
                    setMessage("");
                    if (yearInput !== year) setData(null);
                    setYear(yearInput);
                    setLineage(null);
                  }}
                >
                  Apply year
                </button>
                <label>
                  Category
                  <select
                    value={category}
                    onChange={(e) => {
                      setCategory(e.target.value);
                      setLineage(null);
                    }}
                  >
                    <option value="all">All categories</option>
                    {[
                      "total",
                      "net",
                      "energy",
                      "industrial_processes",
                      "agriculture",
                      "waste",
                      "lulucf",
                    ].map((x) => (
                      <option key={x} value={x}>
                        {x}
                      </option>
                    ))}
                  </select>
                </label>
                {data?.snapshot && shown.length > 0 && (
                  <a
                    className="button secondary"
                    href={"/api/v1/inventory/export?" + exportQuery}
                  >
                    Export pinned CSV
                  </a>
                )}
              </div>
              {inventoryError ? (
                <p role="alert" className="error">
                  {inventoryError}
                </p>
              ) : !data ? (
                <p role="status">Loading inventory…</p>
              ) : !data.snapshot ? (
                <p>
                  No published snapshot for this mode. An officer must submit a
                  valid import and a different reviewer must approve it.
                </p>
              ) : (
                <>
                  <p className="provenance">
                    Snapshot <code>{data.snapshot.id}</code> · SHA-256{" "}
                    <code>{data.snapshot.sha256}</code>
                    <br />
                    Retrieved{" "}
                    {new Date(data.snapshot.retrieved_at).toLocaleString()} ·
                    rule {data.snapshot.rule_version} ·{" "}
                    {data.snapshot.mode === "synthetic" ? (
                      "Fabricated sample · " + data.snapshot.source_url
                    ) : (
                      <a href="https://open.dosm.gov.my/data-catalogue/ghg_emissions">
                        OpenDOSM · NRES / DOSM · CC BY 4.0
                      </a>
                    )}
                  </p>
                  {year && (
                    <div className="stats">
                      <div>
                        <span>Total excluding LULUCF</span>
                        <strong>{summary("total")}</strong>
                      </div>
                      <div>
                        <span>Net including LULUCF</span>
                        <strong>{summary("net")}</strong>
                      </div>
                    </div>
                  )}
                  {!year && (
                    <AnnualChart
                      observations={data.observations}
                      category={category}
                    />
                  )}
                  <div className="tablewrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Year</th>
                          <th>Category</th>
                          <th>Value</th>
                          <th>Unit</th>
                          <th>Source status</th>
                          <th>Lineage</th>
                        </tr>
                      </thead>
                      <tbody>
                        {shown.map((o) => (
                          <tr key={o.date + o.source}>
                            <td>{o.date.slice(0, 4)}</td>
                            <td>{o.source}</td>
                            <td>{o.value}</td>
                            <td>{o.unit}</td>
                            <td>{o.status}</td>
                            <td>
                              <button
                                className="link"
                                onClick={() => setLineage(o)}
                              >
                                View row
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {shown.length === 0 && (
                      <p>
                        No observations for this filter; unavailable values are
                        never replaced with zero.
                      </p>
                    )}
                  </div>
                  {lineage && (
                    <aside className="lineage">
                      <button
                        className="link close"
                        onClick={() => setLineage(null)}
                      >
                        Close
                      </button>
                      <h3>Value lineage</h3>
                      <p>
                        Source row {lineage.row_no}: {lineage.date},{" "}
                        {lineage.source}, {lineage.raw_value} {lineage.unit}
                      </p>
                      <p>
                        Status: {lineage.status} · Snapshot {data.snapshot.id}
                      </p>
                      <p>
                        Validation rule: {data.snapshot.rule_version}. Original
                        source bytes are retained in the snapshot.
                      </p>
                    </aside>
                  )}
                </>
              )}
            </section>
          </>
        )}
        <Footer />
      </main>
    </>
  );
}
function AnnualChart({
  observations,
  category,
}: {
  observations: Observation[];
  category: string;
}) {
  const source = category === "all" ? "total" : category;
  const years = [...new Set(observations.map((o) => o.date))];
  const series = new Map(
    observations.filter((o) => o.source === source).map((o) => [o.date, o]),
  );
  const max = Math.max(
    ...Array.from(series.values(), (o) => Math.abs(Number(o.value))),
    1,
  );
  return (
    <div className="chart">
      <h3>
        {source === "total"
          ? "Annual total excluding LULUCF"
          : "Annual " + source.replace("_", " ")}
      </h3>
      <p className="muted">
        Gg CO₂e · Hatched bars indicate estimates. A minus sign indicates
        removals. N/A indicates missing data.
      </p>
      <div className="bars">
        {years.map((date) => {
          const o = series.get(date),
            year = date.slice(0, 4);
          const label =
            year +
            " · " +
            (o ? o.value + " Gg CO₂e (" + o.status + ")" : "Not available");
          return (
            <div
              key={date}
              className="barcol"
              role="img"
              aria-label={label}
              title={label}
            >
              {o ? (
                <>
                  {o.value.startsWith("-") && "−"}
                  <div
                    className={
                      "bar " + (o.status === "estimated" ? "estimate" : "")
                    }
                    style={{
                      height: (Math.abs(Number(o.value)) / max) * 72 + "%",
                    }}
                  />
                </>
              ) : (
                <span>N/A</span>
              )}
              <span>{year}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
function Footer() {
  return (
    <footer>
      Independent portfolio demonstrator, not an official government platform or
      certified report. Electricity estimates are separate from national
      inventory and are never added to its totals.
    </footer>
  );
}
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
