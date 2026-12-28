#!/usr/bin/env python3
"""Parse Annex III of Regulation (EC) No 1925/2006 from the consolidated CELEX XHTML into the core table.

Raw source: data/imports/celex_02006R1925-20251126.xhtml
(CELLAR, Accept: application/xhtml+xml, consolidated version of 26 November 2025).
Entries are split on the amendment markers (▼Mxx) that the Official Journal uses; each entry keeps
its verbatim condition text. Novel Food rows already sourced are kept; nothing is added by hand.
"""
from __future__ import annotations

import datetime as dt
import hashlib
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "imports" / "celex_02006R1925-20251126.xhtml"
CORE_SITE = ROOT / "src" / "data" / "core"
CORE_MCP = ROOT.parent / "acta-probata-mcp" / "src" / "acta_probata_mcp" / "data" / "core"
CELEX = "02006R1925-20251126"
SOURCE_URL = f"https://publications.europa.eu/resource/celex/{CELEX}"
MARKER = re.compile(r"▼(M\d+|B)\s*")


def plain_text(html: str) -> str:
    text = re.sub(r"<[^>]+>", " ", html)
    text = text.replace("&nbsp;", " ").replace("&amp;", "&").replace("&#8217;", "’")
    return re.sub(r"\s+", " ", text).strip()


def blocks(segment: str) -> list[tuple[str, str]]:
    """Split a part into (marker, text) blocks, one per ▼Mxx amendment introduction."""
    positions = [(m.start(), m.group(1)) for m in MARKER.finditer(segment)]
    out = []
    for index, (start, marker) in enumerate(positions):
        end = positions[index + 1][0] if index + 1 < len(positions) else len(segment)
        body = segment[start:end].replace(f"▼{marker}", " ", 1).strip()
        if body:
            out.append((marker, body))
    return out


def main() -> int:
    raw = RAW.read_text(encoding="utf-8", errors="ignore")
    digest = hashlib.sha256(RAW.read_bytes()).hexdigest()
    text = plain_text(raw)
    start = text.find("ANNEX III")
    end = text.find("▼B Part C", start)
    part_c_end = text.find("( 1 ) OJ L", end)
    if part_c_end < 0:
        part_c_end = end + 2500
    segment = text[start:part_c_end]
    part_a_start = re.search(r"Part A", segment, re.I).start()
    part_b_start = re.search(r"Part B", segment, re.I).start()
    part_c_start = re.search(r"Part C", segment, re.I).start()
    part_a = segment[part_a_start:part_b_start]
    part_b = segment[part_b_start:part_c_start]
    part_c = segment[part_c_start:]

    def part_a_entries(chunk: str) -> list[dict]:
        entries = []
        for marker, body in blocks(chunk.replace("Part A — Prohibited substances", "")):
            body = re.sub(r"^Prohibited substances", "", body).strip()
            for piece in re.split(r"(?<=substance is present)\s*", body):
                piece = piece.strip(" ;.")
                if len(piece) > 4:
                    entries.append({"part": "A", "status": "prohibited", "substance_text": piece, "amended_by": marker})
        return entries

    def part_b_entries(chunk: str) -> list[dict]:
        entries = []
        for marker, body in blocks(chunk.replace("PART B Restricted substances", "")):
            body = re.sub(r"^(Restricted substances|Restricted substance|Conditions of use|Additional requirements)\s*", "", body).strip()
            entries.append({"part": "B", "status": "restricted", "substance_text": body, "amended_by": marker})
        return entries

    def part_c_entries(chunk: str) -> list[dict]:
        entries = []
        cleaned = chunk.replace("Part C — Substances under Community scrutiny", "").replace("Substances under Community scrutiny", "")
        for marker, body in blocks(cleaned):
            for piece in re.split(r"(?<=hydroxyanthracene derivatives)\s*", body):
                piece = piece.strip(" ;.")
                if len(piece) > 4 and "—" not in piece:
                    entries.append({"part": "C", "status": "under_community_scrutiny", "substance_text": piece, "amended_by": marker})
        return entries

    annex = {
        "celex": CELEX,
        "regulation": "Regulation (EC) No 1925/2006, Annex III, consolidated 26 November 2025",
        "source_url": SOURCE_URL,
        "source_sha256": digest,
        "part_a": part_a_entries(part_a),
        "part_b": part_b_entries(part_b),
        "part_c": part_c_entries(part_c),
    }
    previous = json.loads((CORE_SITE / "eu_annex_iii_and_novel_food_v2.json").read_text(encoding="utf-8"))
    previous["annex_iii_consolidated"] = annex
    previous["annex_iii_legacy_rows"] = previous.get("annex_iii", [])
    previous["generated_utc"] = dt.datetime.now(dt.timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")
    previous["coverage_note"] = (
        "Annex III is parsed from the consolidated CELEX text 02006R1925-20251126 (Parts A, B and C, verbatim "
        "condition text, amendment marker per entry). Novel Food rows carry the nine substances wired in the MCP; "
        "the consolidated Union list 02017R2470-20260810 is downloaded under data/imports/ for the next ingestion."
    )
    text_out = json.dumps(previous, indent=1, ensure_ascii=False) + "\n"
    for target in (CORE_SITE, CORE_MCP):
        (target / "eu_annex_iii_and_novel_food_v2.json").write_text(text_out, encoding="utf-8")
    print("part A", len(annex["part_a"]), "part B", len(annex["part_b"]), "part C", len(annex["part_c"]))
    for row in annex["part_a"][:8]:
        print("  A", row["amended_by"], row["substance_text"][:90])
    for row in annex["part_b"][:3]:
        print("  B", row["amended_by"], row["substance_text"][:110])
    for row in annex["part_c"]:
        print("  C", row["amended_by"], row["substance_text"][:90])
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
