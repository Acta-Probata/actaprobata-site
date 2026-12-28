#!/usr/bin/env python3
"""Tri-state Novel Food statuses + post-consolidation Annex III amendment (EU) 2026/2677.

- molecules present in the consolidated Union list 02017R2470-20260810 -> authorized_novel_food
- beta-NMN from (EU) 2026/2732 -> authorized_novel_food with source_basis post_consolidation_amendment
- molecules confirmed without a Novel Food authorisation -> unauthorized_novel_food
- everything else absent from the list -> not_on_union_list_check_catalogue, with the explicit note
- (EU) 2026/2677 moves monacolins from Part B/C to Part A (prohibited); the consolidated text of
  1925/2006 predates it and is kept verbatim, the amendment is recorded with its own source.
"""
from __future__ import annotations

import datetime as dt
import hashlib
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "imports" / "celex_02017R2470-20260810.xhtml"
RAW_AMEND = ROOT / "data" / "imports" / "celex_32026R2677.xhtml"
CORE_SITE = ROOT / "src" / "data" / "core"
CORE_MCP = ROOT.parent / "acta-probata-mcp" / "src" / "acta_probata_mcp" / "data" / "core"

UNAUTHORIZED = {"urolithin_a", "fisetin", "pterostilbene", "cbd"}
CATALOGUE_NOTE = (
    "Absent from the EU 2017/2470 Union List; absence does not imply prohibition (may be non-novel pre-1997 "
    "or subject to Member State national rules — verify EU Novel Food Status Catalogue and national lists)."
)


def squash(text: str) -> str:
    return re.sub(r"[^a-z0-9]", "", text.lower())


def main() -> int:
    table = json.loads((CORE_SITE / "eu_annex_iii_and_novel_food_v2.json").read_text(encoding="utf-8"))
    raw = READ.get_text() if hasattr(RAW, "get_text") else RAW.read_text(encoding="utf-8", errors="ignore")
    text = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", raw))
    flat = squash(text)
    for entry in table["novel_food_entries_v2"]:
        if entry["status"] == "authorised_post_consolidation":
            entry["status"] = "authorized_novel_food"
            continue
        if not entry["status"].startswith("present_in_consolidated"):
            if entry["id"] in UNAUTHORIZED:
                entry["status"] = "unauthorized_novel_food"
                entry["note"] = "no Novel Food authorisation; confirmed as not authorised"
            else:
                entry["status"] = "not_on_union_list_check_catalogue"
                entry["note"] = CATALOGUE_NOTE
        else:
            entry["status"] = "authorized_novel_food"
    # neuraminic acid: verify presence with the spaced spelling of the Official Journal
    neu = next((e for e in table["novel_food_entries_v2"] if e["id"] == "n_acetyl_neuraminic"), None)
    if neu is not None and squash("N-acetyl-D-neuraminic acid") in flat:
        index = text.lower().find("neuraminic")
        snippet = text[max(0, index - 80): index + 220].strip()
        neu.update({"status": "authorized_novel_food", "label": "N-acetyl-D-neuraminic acid", "snippet": snippet})
    # Annexe III amendment
    amend_text = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", RAW_AMEND.read_text(encoding="utf-8", errors="ignore")))
    annex = table["annex_iii_consolidated"]
    annex["post_consolidation_amendments"] = [
        {
            "celex": "32026R2677",
            "regulation": "(EU) 2026/2677 of 8 December 2026",
            "published": "2026-12-09",
            "source_url": "https://publications.europa.eu/resource/celex/32026R2677",
            "source_sha256": hashlib.sha256(RAW_AMEND.read_bytes()).hexdigest(),
            "source_basis": "post_consolidation_amendment",
            "effect": "monacolins from red yeast rice move from Part B (restricted) and Part C to Part A (prohibited); stock placed before entry into force may remain until 2027-12-29",
            "consolidated_text_effective_date": "2025-11-26 (predates this act; the consolidated Part B entry is kept verbatim and this amendment overrides it)",
            "verbatim_article_1": " ".join(amend_text.split("HAS ADOPTED THIS REGULATION:")[-1:])[:700].strip(),
        }
    ]
    table["generated_utc"] = dt.datetime.now(dt.timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")
    out = json.dumps(table, indent=1, ensure_ascii=False) + "\n"
    for target in (CORE_SITE, CORE_MCP):
        (target / "eu_annex_iii_and_novel_food_v2.json").write_text(out, encoding="utf-8")
    from collections import Counter
    print(Counter(e["status"] for e in table["novel_food_entries_v2"]))
    print("neuraminic:", neu["status"] if neu else None)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
