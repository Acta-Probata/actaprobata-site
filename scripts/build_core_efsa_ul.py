#!/usr/bin/env python3
"""Build efsa_ul_and_national_limits_v2.json from the official EFSA DRV Finder export.

Source: https://multimedia.efsa.europa.eu/drvs/assets/data/languages/en/data.json
(EFSA DRV Finder, the machine-readable form of the EFSA Summary of Tolerable Upper Intake Levels).
Each nutrient row keeps the adult UL exactly as published ("ND" becomes null with status
ul_not_derived and the published note is kept), and the national columns already verified stay
untouched. A national value that has not been sourced yet is null with "not_compiled_yet".
"""
from __future__ import annotations

import datetime as dt
import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
IMPORT = ROOT / "data" / "imports" / "efsa_drv_finder_data.json"
CORE_SITE = ROOT / "src" / "data" / "core"
CORE_MCP = ROOT.parent / "acta-probata-mcp" / "src" / "acta_probata_mcp" / "data" / "core"
SOURCE_URL = "https://multimedia.efsa.europa.eu/drvs/assets/data/languages/en/data.json"

# id -> EFSA DRV Finder name. The two niacin forms are kept apart: nicotinic acid and nicotinamide
# carry different ULs and are never merged.
MAP = {
    "vitamin_a": "Vitamin A",
    "vitamin_d": "Vitamin D",
    "vitamin_e": "Vitamin E",
    "vitamin_k": "Vitamin K as phylloquinone",
    "vitamin_c": "Vitamin C",
    "vitamin_b1": "Thiamin",
    "vitamin_b2": "Riboflavin",
    "vitamin_b3_nicotinic_acid": "Niacin",
    "vitamin_b3_nicotinamide": "Niacin",
    "vitamin_b5": "Pantothenic acid",
    "vitamin_b6": "Vitamin B6",
    "vitamin_b8": "Biotin",
    "folate": "Folate",
    "vitamin_b12": "Cobalamin (vitamin B12)",
    "choline": "Choline",
    "calcium": "Calcium",
    "magnesium": "Magnesium",
    "iron": "Iron",
    "zinc": "Zinc",
    "copper": "Copper",
    "selenium": "Selenium",
    "manganese": "Manganese",
    "iodine": "Iodine",
    "chromium": "Chromium",
    "molybdenum": "Molybdenum",
    "boron": "Boron",
    "potassium": "Potassium",
    "sodium": "Sodium",
    "fluoride": "Fluoride",
    "phosphorus": "Phosphorus",
}
LABELS = {
    "vitamin_a": "Vitamin A (preformed retinol)",
    "vitamin_d": "Vitamin D",
    "vitamin_e": "Vitamin E",
    "vitamin_k": "Vitamin K (phylloquinone)",
    "vitamin_c": "Vitamin C",
    "vitamin_b1": "Vitamin B1 (thiamin)",
    "vitamin_b2": "Vitamin B2 (riboflavin)",
    "vitamin_b3_nicotinic_acid": "Vitamin B3, nicotinic acid",
    "vitamin_b3_nicotinamide": "Vitamin B3, nicotinamide",
    "vitamin_b5": "Vitamin B5 (pantothenic acid)",
    "vitamin_b6": "Vitamin B6",
    "vitamin_b8": "Vitamin B8 (biotin)",
    "folate": "Folate (folic acid, 5-MTHF)",
    "vitamin_b12": "Vitamin B12",
    "choline": "Choline",
    "calcium": "Calcium",
    "magnesium": "Magnesium (supplemental, readily dissociable salts)",
    "iron": "Iron",
    "zinc": "Zinc",
    "copper": "Copper",
    "selenium": "Selenium",
    "manganese": "Manganese",
    "iodine": "Iodine",
    "chromium": "Chromium",
    "molybdenum": "Molybdenum",
    "boron": "Boron",
    "potassium": "Potassium",
    "sodium": "Sodium",
    "fluoride": "Fluoride",
    "phosphorus": "Phosphorus",
    "beta_carotene": "Beta-carotene (provitamin A)",
}

UNITS = {"μg": "ug", "µg": "ug", "mg": "mg", "g": "mg"}


def parse_ul(raw_value, raw_unit) -> tuple[float | None, str | None, str]:
    """Return (value, unit, kind) from the EFSA UL value and its unit string ('μg RE/day')."""
    text = str(raw_value or "").strip()
    if not text or text.upper().startswith("ND"):
        return None, None, "ul_not_derived"
    try:
        value = float(text)
    except ValueError:
        return None, None, "ul_not_derived"
    unit_raw = str(raw_unit or "").replace("/day", "").strip().split()[0] if str(raw_unit or "").strip() else ""
    unit = UNITS.get(unit_raw, "mg" if unit_raw.startswith("mg") else (unit_raw or None))
    if unit_raw == "g":
        value *= 1000.0
    return value, unit, "ul_established"


def adult_rows(data: list[dict], name: str) -> list[dict]:
    return [r for r in data if r.get("Name") == name and "Adult" in str(r.get("Target population"))]


def build() -> dict:
    data = json.loads(IMPORT.read_text(encoding="utf-8"))
    previous = json.loads((CORE_SITE / "efsa_ul_and_national_limits_v2.json").read_text(encoding="utf-8"))
    existing = {row["id"]: row for row in previous.get("nutrients", [])}
    today = dt.date.today().isoformat()
    rows = []
    for nutrient_id, efsa_name in MAP.items():
        candidates = adult_rows(data, efsa_name)
        if not candidates:
            rows.append({
                "id": nutrient_id, "label": LABELS.get(nutrient_id, nutrient_id), "unit": None,
                "efsa_ul_adult": None, "efsa_status": "not_evaluated_by_efsa_drv_finder",
                "efsa_opinion_url": None, "efsa_note": None,
                "source_url": SOURCE_URL, "verified_at": today,
            })
            continue
        distinct = {}
        for row in candidates:
            distinct.setdefault((str(row.get("UL")), str(row.get("UL Unit"))), row)
        for (raw_ul, raw_unit), row in distinct.items():
            if efsa_name == "Niacin":
                if nutrient_id == "vitamin_b3_nicotinic_acid" and "nicotinic acid" not in raw_unit.lower():
                    continue
                if nutrient_id == "vitamin_b3_nicotinamide" and "nicotinic acid" in raw_unit.lower():
                    continue
            value, unit, kind = parse_ul(raw_ul, raw_unit)
            target_id = nutrient_id
            raw_ul = f"{raw_ul} {raw_unit}".strip()
            rows.append({
                "id": target_id,
                "label": LABELS.get(target_id, LABELS.get(nutrient_id, nutrient_id)),
                "unit": unit,
                "efsa_ul_adult": value,
                "efsa_status": kind,
                "efsa_ul_text": raw_ul,
                "efsa_opinion_url": row.get("Scientific Opinion UL LINK") or None,
                "efsa_note": (row.get("Additional information related to UL results") or "").strip() or None,
                "source_url": SOURCE_URL,
                "verified_at": today,
            })
    rows.append({
        "id": "beta_carotene", "label": LABELS["beta_carotene"], "unit": "mg",
        "efsa_ul_adult": None, "efsa_status": "no_ul_established",
        "efsa_ul_text": None, "efsa_opinion_url": None,
        "efsa_note": "Provitamin A carotenoids are excluded from the EFSA retinol UL; no UL is established for beta-carotene itself.",
        "source_url": SOURCE_URL, "verified_at": today,
    })
    for row in rows:
        prior = existing.get(row["id"], {})
        row["us_nam_ul_adult"] = prior.get("us_nam_ul_adult")
        row["france_dgccrf_max"] = prior.get("france_dgccrf_max")
        row["germany_bfr_reco"] = prior.get("germany_bfr_reco")
        row["switzerland_osav_max"] = prior.get("switzerland_osav_max")
        row["luxembourg_binding_max"] = prior.get("luxembourg_binding_max")
        row["national_status"] = "compiled" if any(row.get(k) is not None for k in (
            "us_nam_ul_adult", "france_dgccrf_max", "germany_bfr_reco", "switzerland_osav_max", "luxembourg_binding_max"
        )) else "not_compiled_yet"
    payload = json.loads(json.dumps(previous))
    payload.update({
        "core_version": "2.0.0",
        "generated_utc": dt.datetime.now(dt.timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z"),
        "generator": "scripts/build_core_efsa_ul.py",
        "source_url": SOURCE_URL,
        "source_sha256": hashlib.sha256(IMPORT.read_bytes()).hexdigest(),
        "source_retrieved_at": dt.date.fromtimestamp(IMPORT.stat().st_mtime).isoformat(),
        "source_note": "EFSA DRV Finder export, adult rows, UL fields mirrored verbatim (efsa_ul_text).",
        "coverage_note": (
            "Every vitamin and mineral class of the EFSA DRV Finder carries a row. Where EFSA did not derive an UL "
            "(ND) the value is null with status ul_not_derived and the published note is kept; where EFSA did not "
            "evaluate the nutrient the status is not_evaluated_by_efsa_drv_finder. National columns are filled only "
            "where already sourced (the eleven nutrients of the previous table); elsewhere null and not_compiled_yet."
        ),
        "nutrients": rows,
    })
    return payload


def main() -> int:
    payload = build()
    text = json.dumps(payload, indent=1, ensure_ascii=False) + "\n"
    for target in (CORE_SITE, CORE_MCP):
        (target / "efsa_ul_and_national_limits_v2.json").write_text(text, encoding="utf-8")
    established = sum(1 for row in payload["nutrients"] if row["efsa_status"] == "ul_established")
    print("nutrients:", len(payload["nutrients"]), "ul_established:", established,
          "not_derived:", sum(1 for r in payload["nutrients"] if r["efsa_status"] == "ul_derived" or r["efsa_status"] == "ul_not_derived"))
    print("ids:", ", ".join(row["id"] for row in payload["nutrients"]))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
