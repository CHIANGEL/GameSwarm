#!/usr/bin/env python3
"""
GameSwarm Vault CLI (`scripts/vault_cli.py`)

Subcommands:
  summary         Print vault statistics (hits, mechanics, skins, backlog)
  validate        Verify referential integrity & file existence across library/ and ideation/
  suggest-combos  Generate fresh Mechanic A + Mechanic B + Skin combinatorial prompts
"""

import argparse
import itertools
import json
import os
import re
import sys
from typing import Dict, List

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
INDEX_PATH = os.path.join(ROOT_DIR, "library", "index.json")
SKIN_BANK_PATH = os.path.join(ROOT_DIR, "library", "skins", "skin_bank.yaml")
BACKLOG_PATH = os.path.join(ROOT_DIR, "ideation", "backlog.json")


def load_json(path: str) -> Dict:
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


def parse_skin_bank_simple(path: str) -> List[Dict]:
    """Minimal dependency-free parser for library/skins/skin_bank.yaml."""
    if not os.path.exists(path):
        return []
    skins: List[Dict] = []
    current: Dict = {}
    with open(path, "r", encoding="utf-8") as f:
        for raw_line in f:
            line = raw_line.rstrip("\n")
            stripped = line.strip()
            if not stripped or stripped.startswith("#") or stripped == "skins:":
                continue
            if stripped.startswith("- id:"):
                if current:
                    skins.append(current)
                current = {"id": stripped.split(":", 1)[1].strip()}
            elif ":" in stripped and current:
                k, v = stripped.split(":", 1)
                current[k.strip()] = v.strip()
    if current:
        skins.append(current)
    return skins


def cmd_summary(_args: argparse.Namespace) -> int:
    idx = load_json(INDEX_PATH)
    skins = parse_skin_bank_simple(SKIN_BANK_PATH)
    backlog = load_json(BACKLOG_PATH) if os.path.exists(BACKLOG_PATH) else {"candidates": []}

    print("=== GameSwarm Vault Summary ===")
    print(f"Updated at : {idx.get('updated_at')}")
    print(f"Mechanics  : {len(idx.get('mechanics', []))}")
    for m in idx.get("mechanics", []):
        print(f"  - {m['id']} ({m['slug']}): {m['name']} [{m.get('h5_tech', '')}]")
    print(f"Hits       : {len(idx.get('hits', []))}")
    for h in idx.get("hits", []):
        print(f"  - {h['id']} ({h['slug']}): {h['title']} | mechs={','.join(h.get('mechanics', []))}")
    print(f"Skins      : {len(skins)} ({sum(1 for s in skins if s.get('target_market') == 'global')} global)")
    print(f"Backlog    : {len(backlog.get('candidates', []))} combinatorial candidates")
    return 0


def cmd_validate(_args: argparse.Namespace) -> int:
    errors: List[str] = []
    idx = load_json(INDEX_PATH)
    mech_ids = set()
    for m in idx.get("mechanics", []):
        mid = m.get("id")
        if not mid or not re.match(r"^M\d{3}$", mid):
            errors.append(f"Invalid mechanic id: {mid}")
        if mid in mech_ids:
            errors.append(f"Duplicate mechanic id: {mid}")
        mech_ids.add(mid)
        fpath = os.path.join(ROOT_DIR, m.get("file", ""))
        if not os.path.isfile(fpath):
            errors.append(f"Missing mechanic file for {mid}: {m.get('file')}")

    hit_ids = set()
    hit_slugs = set()
    for h in idx.get("hits", []):
        hid = h.get("id")
        slug = h.get("slug")
        if not hid or not re.match(r"^H\d{3}$", hid):
            errors.append(f"Invalid hit id: {hid}")
        if hid in hit_ids:
            errors.append(f"Duplicate hit id: {hid}")
        if slug in hit_slugs:
            errors.append(f"Duplicate hit slug: {slug}")
        hit_ids.add(hid)
        hit_slugs.add(slug)
        for ref_m in h.get("mechanics", []):
            if ref_m not in mech_ids:
                errors.append(f"Hit {hid} references unknown mechanic {ref_m}")
        fpath = os.path.join(ROOT_DIR, h.get("file", ""))
        if not os.path.isfile(fpath):
            errors.append(f"Missing hit dossier for {hid}: {h.get('file')}")
        if not h.get("core_loop_fingerprint"):
            errors.append(f"Hit {hid} missing core_loop_fingerprint")

    skins = parse_skin_bank_simple(SKIN_BANK_PATH)
    if not skins:
        errors.append("Skin bank is empty or unreadable.")

    if errors:
        print("VALIDATION FAILED:", file=sys.stderr)
        for e in errors:
            print(f"  - {e}", file=sys.stderr)
        return 1

    print(
        f"VALIDATION OK: {len(mech_ids)} mechanics, {len(hit_ids)} hits, {len(skins)} skins verified."
    )
    return 0


def cmd_suggest_combos(args: argparse.Namespace) -> int:
    idx = load_json(INDEX_PATH)
    mechs = idx.get("mechanics", [])
    skins = parse_skin_bank_simple(SKIN_BANK_PATH)
    if args.market != "all":
        skins = [s for s in skins if s.get("target_market") == args.market]

    if len(mechs) < 2:
        print("Need at least 2 mechanics in library/index.json to generate combinations.")
        return 1

    pairs = list(itertools.combinations(mechs, 2))
    combos = []
    for i, (m1, m2) in enumerate(pairs):
        for j, skin in enumerate(skins):
            combos.append((m1, m2, skin))

    # Deterministic spread across mechanic pairs and skins
    selected = combos[: args.count]
    print(f"=== Combinatorial Innovation Seeds (market={args.market}, showing {len(selected)}/{len(combos)}) ===")
    for k, (m1, m2, skin) in enumerate(selected, 1):
        print(f"\n[{k}] {m1['id']} ({m1['name']})  +  {m2['id']} ({m2['name']})")
        print(f"    Skin : {skin.get('id')} - {skin.get('name')} ({skin.get('target_market')})")
        print(f"    Style: {skin.get('visual_style')}")
        print(f"    Hook : 用 [{m1['slug']}] 作为核心决策约束，触发 [{m2['slug']}] 作为爆发爽感引擎，套用 [{skin.get('slug')}] 视觉皮囊。")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="GameSwarm Vault CLI")
    sub = parser.add_subparsers(dest="command", required=True)

    sub.add_parser("summary", help="Show vault summary")
    sub.add_parser("validate", help="Validate vault integrity")

    p_combo = sub.add_parser("suggest-combos", help="Generate combinatorial game seeds")
    p_combo.add_argument("--count", type=int, default=6, help="Number of suggestions")
    p_combo.add_argument("--market", default="global", choices=["global", "domestic_optional", "all"])

    args = parser.parse_args()
    if args.command == "summary":
        return cmd_summary(args)
    if args.command == "validate":
        return cmd_validate(args)
    if args.command == "suggest-combos":
        return cmd_suggest_combos(args)
    return 1


if __name__ == "__main__":
    sys.exit(main())
