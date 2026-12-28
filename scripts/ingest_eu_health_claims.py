#!/usr/bin/env python3
"""Ingest the official EU Register of health claims (FIP backend export) into the core tables.

Raw source kept in data/imports/eu_health_claims_fip_policy_items.json with its URL and SHA-256.
Every Non-Authorised claim of the register is written to eu_rejected_health_claims_v2.json with a
light aggregate summary. Nothing is synthesised: fields come from the register export.
"""
from __future__ import annotations

import collections
import datetime as dt
import hashlib
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "imports" / "eu_health_claims_fip_policy_items.json"
CORE_SITE = ROOT / "src" / "data" / "core"
CORE_MCP = ROOT.parent / "acta-probata-mcp" / "src" / "acta_probata_mcp" / "data" / "core"
SOURCE_URL = "https://ec.europa.eu/food/food-feed-portal/backend/api/policy-items?foodDomain=nut&authorisationType=nut_auth"


def strip_html(text: str) -> str:
    value = re.sub(r"<[^>]+>", " ", str(text or ""))
    return re.sub(r"\s+", " ", value).strip()


def collect(node: dict, acc: dict) -> dict:
    for child in node.get("childrenValues") or []:
        if child.get("value") is not None:
            acc.setdefault(child.get("valueIdentifier"), []).append(child["value"])
        collect(child, acc)
    return acc


def main() -> int:
    raw = json.loads(RAW.read_text(encoding="utf-8"))
    digest = hashlib.sha256(RAW.read_bytes()).hexdigest()
    fetched = dt.datetime.fromtimestamp(RAW.stat().st_mtime, dt.timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")
    items = [collect(node, {}) for node in raw]
    statuses = collections.Counter((item.get("hcClaimStatus") or [""])[0] for item in items)
    rejected = []
    for item in items:
        if (item.get("hcClaimStatus") or [""])[0] != "HCCS_NON_AUTHORISED":
            continue
        claim_id = (item.get("policyItemCode") or [None])[0]
        entry = {
            "claim_id": claim_id,
            "nutrient_substance": (item.get("hcNutSubFoodCat") or [None])[0],
            "claim_text": strip_html((item.get("hcClaim") or [""])[0]),
            "status": "non_authorised",
            "claim_type": (item.get("hcClaimType") or [None])[0],
            "efsa_opinion_ref": (item.get("hcEfsaQuestionUrl") or [None])[0],
            "efsa_question_number": (item.get("hcEfsaQuestionNbr") or [None])[0],
            "regulation_ref": (item.get("hcLegislation") or [None])[0],
            "eurlex_url": (item.get("hcEurLexUrl") or [None])[0],
            "reason": (item.get("hcReasonsForNonAuth") or [None])[0],
            "health_relationship": (item.get("hcHealthRelationship") or [None])[0],
            "source_url": SOURCE_URL,
            "source_sha256": digest,
            "fetched_at": fetched,
        }
        rejected.append(entry)

    table = {
        "core_version": "2.0.0",
        "table": "eu_rejected_health_claims",
        "licence": "CC BY 4.0",
        "generated_utc": dt.datetime.now(dt.timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z"),
        "generator": "scripts/ingest_eu_health_claims.py",
        "status": "ingested",
        "source_url": SOURCE_URL,
        "source_sha256": digest,
        "fetched_at": fetched,
        "register_items_total": len(items),
        "register_status_counts": dict(statuses),
        "total_entries": len(rejected),
        "claims": rejected,
    }
    reasons = collections.Counter(claim["reason"] for claim in rejected)
    substances = collections.Counter(claim["nutrient_substance"] for claim in rejected if claim["nutrient_substance"])
    summary = {
        "core_version": "2.0.0",
        "table": "eu_rejected_health_claims_summary",
        "licence": "CC BY 4.0",
        "generated_utc": table["generated_utc"],
        "source_url": SOURCE_URL,
        "source_sha256": digest,
        "fetched_at": fetched,
        "register_items_total": len(items),
        "register_status_counts": dict(statuses),
        "total_rejected_claims": len(rejected),
        "by_reason": dict(reasons.most_common()),
        "top_substances": [{"substance": name, "claims": count} for name, count in substances.most_common(40)],
        "distinct_substances": len(substances),
        "detail": "/api/v1/core/eu_rejected_health_claims_v2.json",
    }
    compact_claims = [
        {key: value for key, value in claim.items() if value is not None and value != ""}
        for claim in table["claims"]
    ]
    table["claims"] = compact_claims
    for name, payload in (("eu_rejected_health_claims_v2.json", table), ("eu_rejected_claims_summary_v2.json", summary)):
        text = (json.dumps(payload, separators=(",", ":"), ensure_ascii=False) + "\n") if name == "eu_rejected_health_claims_v2.json" else (json.dumps(payload, indent=1, ensure_ascii=False) + "\n")
        for target in (CORE_SITE, CORE_MCP):
            (target / name).write_text(text, encoding="utf-8")
    print("register items", len(items), dict(statuses))
    print("rejected claims ingested", len(rejected), "reasons", len(reasons), "substances", len(substances))
    print("sha256", digest)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
