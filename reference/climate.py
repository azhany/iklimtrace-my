#!/usr/bin/env python3
"""Offline reference oracle; not a deployed inventory system."""
import argparse
import csv
import hashlib
import io
import json
import re
import sys
from collections import defaultdict
from datetime import date
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP, localcontext
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FACTORS = ROOT / "fixtures" / "grid_factors.csv"
FACTOR_SOURCE = "https://myenergystats.st.gov.my/documents/d/guest/grid-emission-factor-gef-in-malaysia-2022-2024-provisional-"
INVENTORY_SOURCE = "https://open.dosm.gov.my/data-catalogue/ghg_emissions"
VERSION = "st-2022-2024-provisional"
RULE_VERSION = "demo-inventory-v1"
REQUIRED = {"energy", "industrial_processes", "agriculture", "waste", "total"}
SECTORS = REQUIRED - {"total"}
SOURCES = REQUIRED | {"net", "lulucf"}
TOLERANCE = Decimal("0.10")
LIMIT = 10 * 1024 * 1024
NUMBER = re.compile(r"^[+-]?[0-9]{1,15}(?:\.[0-9]{1,12})?$")

def decimal_value(raw):
    value = str(raw).strip()
    if not NUMBER.fullmatch(value):
        raise ValueError("Expected a finite base-10 number (max 15 integer and 12 fractional digits)")
    try:
        result = Decimal(value)
    except InvalidOperation as exc:
        raise ValueError("Invalid decimal") from exc
    if not result.is_finite():
        raise ValueError("Nonfinite")
    return result

def decstr(value):
    return format(value, "f")

def validate_inventory(raw: bytes, mode: str) -> dict:
    if mode not in {"synthetic", "published"}:
        raise ValueError("Explicit synthetic or published mode required")
    if len(raw) > LIMIT:
        raise ValueError("Input exceeds 10 MiB")
    result = {
        "mode": mode, "source_catalogue": INVENTORY_SOURCE if mode == "published" else None,
        "acquisition_verified": False, "sha256": hashlib.sha256(raw).hexdigest(),
        "rule_version": RULE_VERSION, "tolerance_gg": decstr(TOLERANCE),
        "unit": "Gg CO2e", "findings": [], "observations": [], "rows_received": 0
    }
    def finding(rule, severity, message, **context):
        result["findings"].append({"rule_id": rule, "severity": severity, "message": message, **context})

    grouped = defaultdict(dict)
    seen = set()
    try:
        reader = csv.DictReader(io.StringIO(raw.decode("utf-8-sig"), newline=""), strict=True)
        if reader.fieldnames != ["date", "source", "emissions"]:
            finding("SCHEMA","ERROR","Expected exact header date,source,emissions")
        else:
            for row in reader:
                line = reader.line_num
                result["rows_received"] += 1
                if None in row or any(v is None for v in row.values()):
                    finding("SCHEMA","ERROR","Malformed row width",row=line)
                    continue
                period, source = row["date"], row["source"]
                try:
                    year = date.fromisoformat(period).year
                    if period != f"{year:04d}-01-01":
                        raise ValueError
                except ValueError:
                    finding("DATE","ERROR","Expected annual YYYY-01-01",row=line)
                    continue
                if source not in SOURCES:
                    finding("CATEGORY","ERROR","Unknown source",row=line,source=source)
                    continue
                key = (period,source)
                if key in seen:
                    finding("DUPLICATE","ERROR","Duplicate year/source",row=line,period=period,source=source)
                    continue
                seen.add(key)
                if mode == "published" and not 1990 <= year <= 2023:
                    finding("STATUS_UNVERIFIED","ERROR","Year outside reviewed catalogue metadata",period=period)
                unavailable = year in (2022,2023) and source in {"net","lulucf"}
                if unavailable and not row["emissions"].strip():
                    continue
                if unavailable:
                    finding("STATUS_UNVERIFIED","ERROR","Value now present for previously unavailable year/category; reverify source metadata",row=line,period=period,source=source)
                try:
                    value = decimal_value(row["emissions"])
                except ValueError as exc:
                    finding("DECIMAL","ERROR",str(exc),row=line)
                    continue
                if source not in {"net","lulucf"} and value < 0:
                    finding("SIGN","ERROR","Negative gross/component value",row=line)
                    continue
                grouped[year][source] = value
                status = "synthetic" if mode == "synthetic" else "estimated" if year in (2022,2023) else "submitted" if 1990 <= year <= 2021 else "unverified"
                result["observations"].append({"date":period,"source":source,"value_gg":decstr(value),"raw_value":row["emissions"],"status":status,"row":line})
    except (UnicodeError,csv.Error) as exc:
        finding("SCHEMA","ERROR",str(exc))

    if not grouped:
        finding("MISSING","ERROR","No valid observations")
    years = set(range(1990,2024)) if mode == "published" else set(grouped)
    with localcontext() as ctx:
        ctx.prec = 64
        for year in sorted(years):
            values = grouped.get(year,{})
            expected = REQUIRED if year in (2022,2023) else SOURCES
            for source in sorted(expected - values.keys()):
                finding("MISSING","ERROR","Expected observation missing",year=year,source=source)
            if year in (2022,2023):
                for source in sorted({"net","lulucf"} - values.keys()):
                    finding("MISSING_EXPECTED","INFO","Not available; never substitute zero",year=year,source=source)
            checks = []
            if REQUIRED <= values.keys():
                checks.append(("TOTAL_RECONCILE", values["total"], sum(values[s] for s in SECTORS)))
            if {"total","net","lulucf"} <= values.keys():
                checks.append(("NET_RECONCILE", values["net"], values["total"] + values["lulucf"]))
            for rule, published, expected_value in checks:
                delta = published - expected_value
                if abs(delta) > TOLERANCE:
                    finding(rule,"ERROR","Difference exceeds demo tolerance; preserve original",year=year,published=decstr(published),expected=decstr(expected_value),delta=decstr(delta))
    result["observations"].sort(key=lambda x:(x["date"],x["source"]))
    result["errors"] = sum(f["severity"] == "ERROR" for f in result["findings"])
    result["valid_rows"] = len(result["observations"])
    result["state"] = "BLOCKED" if result["errors"] else "READY_FOR_REVIEW"
    result["note"] = "Reference validator only; no publication or verification of claimed remote origin."
    return result

def calculate(year: int, region: str, kwh, version: str = VERSION) -> dict:
    amount = decimal_value(kwh)
    if not Decimal(0) <= amount <= Decimal("1000000000"):
        raise ValueError("kWh must be between 0 and 1,000,000,000")
    with FACTORS.open(newline="") as f:
        matches = [r for r in csv.DictReader(f) if r["year"] == str(year) and r["region"] == region and r["version"] == version]
    if len(matches) != 1:
        raise ValueError("Factor lookup must resolve to one exact year, region and version")
    factor = decimal_value(matches[0]["kg_per_kwh"])
    if factor <= 0 or matches[0]["provisional"] != "true":
        raise ValueError("Invalid reference factor")
    with localcontext() as ctx:
        ctx.prec = 64
        kg = amount * factor
        t = kg / Decimal(1000)
        fmt = lambda x: decstr(x.quantize(Decimal("0.001"),rounding=ROUND_HALF_UP))
        return {"boundary":"illustrative_grid_electricity","year":year,"region":region,
                "kwh":decstr(amount),"factor":decstr(factor),"factor_unit":"kg CO2e/kWh",
                "factor_version":version,"provisional":True,"formula_id":"electricity-gef-v1",
                "source":FACTOR_SOURCE,"kg_co2e_exact":decstr(kg),"kg_co2e":fmt(kg),
                "t_co2e":fmt(t),"notice":"Illustrative electricity estimate, not national inventory or market-based reporting."}

def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    subs = parser.add_subparsers(dest="command", required=True)
    ingest = subs.add_parser("ingest")
    ingest.add_argument("file", type=Path)
    ingest.add_argument("--mode", choices=["synthetic","published"], required=True)
    ingest.add_argument("--out",type=Path)
    calc = subs.add_parser("calculate")
    calc.add_argument("--year",type=int,required=True)
    calc.add_argument("--region",required=True,choices=["peninsular","sabah","sarawak"])
    calc.add_argument("--kwh",required=True)
    calc.add_argument("--version",default=VERSION,help="Pinned demonstrator release; printed in output")
    args = parser.parse_args(argv)
    try:
        if args.command == "ingest":
            with args.file.open("rb") as f:
                raw = f.read(LIMIT + 1)
            output = validate_inventory(raw,args.mode)
        else:
            output = calculate(args.year,args.region,args.kwh,args.version)
        data = json.dumps(output,indent=2)+"\n"
        if args.command == "ingest" and args.out:
            args.out.write_text(data,encoding="utf-8")
        print(data,end="")
        return 2 if output.get("errors",0) else 0
    except (OSError,ValueError) as exc:
        print(f"Error: {exc}",file=sys.stderr)
        return 2

if __name__ == "__main__":
    sys.exit(main())
