#!/usr/bin/env python3
"""Enrich the Novel Food table from the consolidated Union list 02017R2470-20260810.

Presence and verbatim snippet are taken from the consolidated XHTML; the post-consolidation act
(EU) 2026/2732 (beta-NMN, applicable 2027-01-04) is merged explicitly with source_basis
"post_consolidation_amendment". Subustances that are not in the consolidated text are recorded as
such, never invented.
"""
from __future__ import annotations

import datetime as dt
import hashlib
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "imports" / "celex_02017R2470-20260810.xhtml"
CORE_SITE = ROOT / "src" / "data" / "core"
CORE_MCP = ROOT.parent / "acta-probata-mcp" / "src" / "acta_probata_mcp" / "data" / "core"
CELEX = "02017R2470-20260810"
SOURCE = f"https://publications.europa.eu/resource/celex/{CELEX}"

CANDIDATES = [
    ("nr_cl", ["nicotinamide riboside chloride", "nicotinamide riboside"]),
    ("astaxanthin", ["astaxanthin"]),
    ("l_ergothioneine", ["ergothioneine"]),
    ("pqq", ["pyrroloquinoline quinone"]),
    ("citicoline", ["citicoline"]),
    ("spermidine", ["spermidine"]),
    ("trans_resveratrol", ["trans-resveratrol", "resveratrol"]),
    ("mg_l_threonate", ["magnesium l-threonate", "magnesium l threonate"]),
    ("urolithin_a", ["urolithin a"]),
    ("fisetin", ["fisetin"]),
    ("pterostilbene", ["pterostilbene"]),
    ("berberine", ["berberine"]),
    ("cbd", ["cannabidiol"]),
    ("krill_oil", ["krill oil", "antarctic krill"]),
    ("schizochytrium_oil", ["schizochytrium"]),
    ("collagen", ["collagen"]),
    ("hyaluronic_acid", ["hyaluronic acid"]),
    ("lactoferrin", ["lactoferrin"]),
    ("taxifolin", ["taxifolin"]),
    ("hydroxytyrosol", ["hydroxytyrosol"]),
    ("beta_glucans", ["beta-glucan", "β-glucan"]),
    ("n_acetyl_neuraminic", ["n-acetyl-d-neuraminic acid", "n-acetylneuraminic acid"]),
    ("chitosan", ["chitosan"]),
    ("coenzyme_q10", ["coenzyme q10", "ubiquinone"]),
    ("curcumin", ["curcumin"]),
    ("lutein", ["lutein"]),
    ("lycopene", ["lycopene"]),
    ("zeaxanthin", ["zeaxanthin"]),
    ("melatonin", ["melatonin"]),
    ("zinc_l_carnosine", ["l-carnosine", "carnosine"]),
    ("sodium_hyaluronate", ["sodium hyaluronate"]),
    ("alpha_lipoic_acid", ["alpha-lipoic acid", "α-lipoic acid"]),
    ("tryptophan", ["l-tryptophan"]),
    ("theanine", ["l-theanine"]),
    ("ashwagandha", ["withania somnifera", "ashwagandha"]),
    ("bacopa", ["bacopa monnieri"]),
]


def norm(text: str) -> str:
    return text.lower().replace(" - ", "-").replace("  ", " ")


def main() -> int:
    raw = RAW.read_text(encoding="utf-8", errors="ignore")
    digest = hashlib.sha256(RAW.read_bytes()).hexdigest()
    text = re.sub(r"<[^>]+>", " ", raw)
    text = re.sub(r"\s+", " ", text)
    low = norm(text)
    previous = json.loads((CORE_SITE / "eu_annex_iii_and_novel_food_v2.json").read_text(encoding="utf-8"))
    wired = {row["id"]: row for row in previous.get("novel_foods", [])}
    entries = []
    for entry_id, names in CANDIDATES:
        hit = None
        for name in names:
            index = low.find(norm(name))
            if index >= 0:
                hit = (name, index)
                break
        if hit is None:
            entries.append({
                "id": entry_id, "label": names[0], "status": "not_in_consolidated_union_list",
                "source_basis": "consolidated_2026-08-10", "source_url": SOURCE, "source_sha256": digest,
            })
            continue
        start = max(0, hit[1] - 60)
        snippet = text[start:hit[1] + 260].strip()
        entries.append({
            "id": entry_id, "label": names[0], "status": "present_in_consolidated_union_list",
            "snippet": snippet, "source_basis": "consolidated_2026-08-10", "source_url": SOURCE, "source_sha256": digest,
        })
    # post-consolidation amendment kept from the repository (checked on EUR-Lex earlier)
    bn = wired.get("beta_nmn") or {"id": "beta_nmn", "label": "beta-Nicotinamide mononucleotide",
                                   "max_per_day": 300.0, "unit": "mg", "authorising": "(EU) 2026/2732",
                                   "effective": "2027-01-04", "data_protection_until": "2032-01-04"}
    entries.append({
        "id": "beta_nmn", "label": bn.get("label"), "status": "authorised_post_consolidation",
        "max_per_day": bn.get("max_per_day"), "unit": bn.get("unit"),
        "authorising_regulation": bn.get("authorising"), "effective": bn.get("effective"),
        "data_protection_until": bn.get("data_protection_until"),
        "source_basis": "post_consolidation_amendment",
        "source_url": "https://eur-lex.europa.eu/eli/reg_impl/2026/2732/oj",
    })
    previous["novel_food_entries_v2"] = entries
    previous["generated_utc"] = dt.datetime.now(dt.timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")
    previous["novel_food_source"] = {"celex": CELEX, "source_url": SOURCE, "source_sha256": digest,
                                    "consolidated_date": "2026-08-10",
                                    "note": "presence and verbatim snippet per molecule; beta-NMN from the post-consolidation act (EU) 2026/2732"}
    text_out = json.dumps(previous, indent=1, ensure_ascii=False) + "\n"
    for target in (CORE_SITE, CORE_MCP):
        (target / "eu_annex_iii_and_novel_food_v2.json").write_text(text_out, encoding="utf-8")
    present = [e for e in entries if e["status"].startswith("present") or e["status"].startswith("authorised")]
    absent = [e["id"] for e in entries if e["status"].startswith("not_")]
    print("entries", len(entries), "present", len(present), "absent", absent)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
