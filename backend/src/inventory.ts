import { BadRequestException, NotFoundException } from "@nestjs/common";
import { pool } from "./db";
import { uuid } from "./review";
type Query = {
  mode?: string;
  fromYear?: string;
  toYear?: string;
  snapshotId?: string;
  category?: string;
};
export async function inventory(q: Query) {
  if (Object.values(q).some((v) => typeof v !== "string"))
    throw new BadRequestException("Supply each filter once");
  if (q.mode !== "synthetic" && q.mode !== "published")
    throw new BadRequestException("Select published or synthetic mode");
  const year = (v: string | undefined, fallback: number) => {
    if (v === undefined || v === "") return fallback;
    if (!/^[1-9]\d{3}$/.test(v))
      throw new BadRequestException("Years must be between 1000 and 9999");
    return Number(v);
  };
  if (
    q.category &&
    ![
      "total",
      "net",
      "energy",
      "industrial_processes",
      "agriculture",
      "waste",
      "lulucf",
    ].includes(q.category)
  )
    throw new BadRequestException("Unknown category");
  const from = year(q.fromYear, 1000),
    to = year(q.toYear, 9999);
  if (from > to) throw new BadRequestException("Invalid year range");
  let id = q.snapshotId;
  if (id !== undefined) uuid(id);
  else {
    const active = await pool.query(
      "SELECT snapshot_id FROM active_snapshot WHERE source_id='dosm_ghg' AND mode=$1",
      [q.mode],
    );
    if (!active.rowCount)
      return { snapshot: null, observations: [], fromYear: from, toYear: to };
    id = active.rows[0].snapshot_id;
  }
  const snapshot = await pool.query(
    "SELECT id,source_id,mode,sha256,retrieved_at,source_url,metadata,rule_version,tolerance_gg,state FROM snapshot WHERE id=$1 AND mode=$2 AND state='PUBLISHED'",
    [id, q.mode],
  );
  if (!snapshot.rowCount)
    throw new NotFoundException("Published snapshot not found for mode");
  const obs = await pool.query(
    "SELECT to_char(period,'YYYY-MM-DD') AS date,source,value_gg::text AS value,raw_value,status,unit,row_no FROM observation WHERE snapshot_id=$1 AND period >= make_date($2,1,1) AND period <= make_date($3,12,31) AND ($4::text IS NULL OR source=$4) ORDER BY period,source",
    [id, from, to, q.category || null],
  );
  return {
    snapshot: snapshot.rows[0],
    observations: obs.rows,
    fromYear: from,
    toYear: to,
  };
}
function cell(value: unknown) {
  let s = String(value ?? "");
  if (/^[\s]*[=+@-]/.test(s)) s = "'" + s;
  return '"' + s.replace(/"/g, '""') + '"';
}
export function csv(data: Awaited<ReturnType<typeof inventory>>) {
  if (!data.snapshot) throw new NotFoundException("No published snapshot");
  const s = data.snapshot;
  const header = [
    "snapshot_id",
    "source_id",
    "mode",
    "sha256",
    "source_url",
    "retrieved_at",
    "rule_version",
    "row",
    "date",
    "category",
    "value_gg",
    "unit",
    "status",
  ];
  const lines = data.observations.map((o) =>
    [
      s.id,
      s.source_id,
      s.mode,
      s.sha256,
      s.source_url,
      new Date(s.retrieved_at).toISOString(),
      s.rule_version,
      o.row_no,
      o.date,
      o.source,
      o.value,
      o.unit,
      o.status,
    ]
      .map((v, i) => (i === 10 ? `"${v}"` : cell(v)))
      .join(","),
  );
  return [header.join(","), ...lines].join("\r\n") + "\r\n";
}
