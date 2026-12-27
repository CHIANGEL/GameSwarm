#!/usr/bin/env python3
"""
GameSwarm Vault Deduplication Engine (`scripts/vault_dedup.py`)

Checks whether a newly scouted game is a duplicate, a minor variant, or a genuinely
new hit/mechanic relative to `library/index.json`.

Usage:
  python3 scripts/vault_dedup.py \
    --title "Parking Bus Rush" \
    --mechanics M001 \
    --tags "color-match,limited-slots,spatial-unblock" \
    --summary "点击无遮挡彩色车辆驶入有限槽位接乘客清空场地"
"""

import argparse
import json
import os
import re
import sys
from difflib import SequenceMatcher
from typing import Dict, List, Set, Tuple

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
INDEX_PATH = os.path.join(ROOT_DIR, "library", "index.json")


def normalize_text(text: str) -> str:
    text = text.lower().strip()
    text = re.sub(r"[\s_\-!?,.:;()\[\]{}'\"/\\|]+", " ", text)
    return text.strip()


def char_ngrams(text: str, n: int = 2) -> Set[str]:
    compact = re.sub(r"\s+", "", text.lower())
    if not compact:
        return set()
    if len(compact) < n:
        return {compact}
    return {compact[i : i + n] for i in range(len(compact) - n + 1)}


def word_tokens(text: str) -> Set[str]:
    en = set(re.findall(r"[a-z0-9]+", text.lower()))
    zh_bigrams = char_ngrams("".join(re.findall(r"[\u4e00-\u9fff]+", text)), 2)
    return en | zh_bigrams


def jaccard(a: Set[str], b: Set[str]) -> float:
    if not a and not b:
        return 0.0
    union = a | b
    return len(a & b) / len(union) if union else 0.0


def title_similarity(candidate_title: str, hit: Dict) -> float:
    c_norm = normalize_text(candidate_title)
    names = [hit.get("title", ""), hit.get("slug", "")] + hit.get("aliases", [])
    best = 0.0
    for name in names:
        n_norm = normalize_text(name)
        if not n_norm:
            continue
        if c_norm == n_norm:
            return 1.0
        ratio = SequenceMatcher(None, c_norm, n_norm).ratio()
        if c_norm in n_norm or n_norm in c_norm:
            ratio = max(ratio, 0.85)
        best = max(best, ratio)
    return best


def score_against_hit(
    title: str,
    mechanics: Set[str],
    tags: Set[str],
    summary: str,
    hit: Dict,
) -> Dict:
    t_sim = title_similarity(title, hit)
    hit_mechs = {m.upper() for m in hit.get("mechanics", [])}
    m_sim = jaccard(mechanics, hit_mechs) if mechanics else 0.0

    hit_tags = {t.lower().strip() for t in hit.get("tags", [])}
    tag_sim = jaccard(tags, hit_tags) if tags else 0.0

    cand_tokens = word_tokens(summary + " " + title)
    hit_text = " ".join(
        [
            hit.get("title", ""),
            hit.get("core_loop_fingerprint", ""),
            " ".join(hit.get("juice_hooks", [])),
            " ".join(hit.get("tension_hooks", [])),
        ]
    )
    hit_tokens = word_tokens(hit_text)
    text_sim = jaccard(cand_tokens, hit_tokens)

    # Weighted composite focusing heavily on structural mechanics & tags, not just skin/name
    composite = 0.25 * t_sim + 0.35 * m_sim + 0.25 * tag_sim + 0.15 * text_sim
    # Exact/near-exact title or identical mechanic+high tag match should elevate immediately
    if t_sim >= 0.90:
        composite = max(composite, 0.90)
    if mechanics and mechanics == hit_mechs and tag_sim >= 0.50:
        composite = max(composite, 0.72)
    elif mechanics and mechanics.issubset(hit_mechs) and tag_sim >= 0.35:
        composite = max(composite, 0.50)

    return {
        "hit_id": hit["id"],
        "hit_title": hit["title"],
        "composite_score": round(composite, 3),
        "breakdown": {
            "title_sim": round(t_sim, 3),
            "mechanic_jaccard": round(m_sim, 3),
            "tag_jaccard": round(tag_sim, 3),
            "text_jaccard": round(text_sim, 3),
        },
    }


def decide(best_score: float) -> Tuple[str, str]:
    if best_score >= 0.65:
        return (
            "REJECT",
            "高相似度重复/纯换皮嫌疑 (>= 0.65)：禁止新建独立 Hit 档案；如确有高价值微创新，仅可作为对应 Hit 的 variant 记录。",
        )
    if best_score >= 0.35:
        return (
            "MERGE_VARIANT",
            "中等结构相似 (0.35 ~ 0.65)：底层骨架高度相关，建议合并为已有 Hit 的 Notable Variant，除非引入了全新原子机制。",
        )
    return (
        "ACCEPT_NEW",
        "低相似度 (< 0.35)：具备独立新骨架/新机制潜力，允许分配新编号 Hxxx 入库。",
    )


def main() -> int:
    parser = argparse.ArgumentParser(description="Deduplicate a candidate viral game against the GameSwarm Vault.")
    parser.add_argument("--title", required=True, help="Candidate game title")
    parser.add_argument("--mechanics", default="", help="Comma-separated mechanic IDs (e.g. M001,M003)")
    parser.add_argument("--tags", default="", help="Comma-separated normalized gameplay tags")
    parser.add_argument("--summary", default="", help="One-line core loop summary")
    parser.add_argument("--index", default=INDEX_PATH, help="Path to library/index.json")
    parser.add_argument("--json", action="store_true", help="Output JSON")
    args = parser.parse_args()

    if not os.path.exists(args.index):
        print(f"ERROR: Vault index not found at {args.index}", file=sys.stderr)
        return 2

    with open(args.index, "r", encoding="utf-8") as f:
        index = json.load(f)

    cand_mechs = {m.strip().upper() for m in args.mechanics.split(",") if m.strip()}
    cand_tags = {t.strip().lower() for t in args.tags.split(",") if t.strip()}

    matches: List[Dict] = []
    for hit in index.get("hits", []):
        matches.append(score_against_hit(args.title, cand_mechs, cand_tags, args.summary, hit))

    matches.sort(key=lambda x: x["composite_score"], reverse=True)
    top_score = matches[0]["composite_score"] if matches else 0.0
    verdict, reason = decide(top_score)

    result = {
        "candidate": {
            "title": args.title,
            "mechanics": sorted(cand_mechs),
            "tags": sorted(cand_tags),
            "summary": args.summary,
        },
        "verdict": verdict,
        "top_score": top_score,
        "reason": reason,
        "top_matches": matches[:3],
    }

    if args.json:
        print(json.dumps(result, ensure_ascii=False, indent=2))
    else:
        print(f"=== GameSwarm Vault Dedup Check ===")
        print(f"Candidate : {args.title}")
        print(f"Verdict   : {verdict} (top_score={top_score})")
        print(f"Guidance  : {reason}")
        print("Top matches:")
        for m in matches[:3]:
            b = m["breakdown"]
            print(
                f"  - [{m['hit_id']}] {m['hit_title']} | score={m['composite_score']} "
                f"(title={b['title_sim']}, mech={b['mechanic_jaccard']}, tag={b['tag_jaccard']}, text={b['text_jaccard']})"
            )

    return 0


if __name__ == "__main__":
    sys.exit(main())
