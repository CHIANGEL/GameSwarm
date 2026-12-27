#!/usr/bin/env python3
"""
GameSwarm Playtest Portal Generator (`scripts/build_portal_index.py`)

Scans built game folders inside an output directory (e.g. `_site/`) and generates
a sleek, mobile-friendly, zero-CDN `index.html` arcade dashboard for GitHub Pages.
"""

import argparse
import datetime
import html
import json
import os
import sys
from typing import Dict, List

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
GAMES_DIR = os.path.join(ROOT_DIR, "games")


def collect_games(site_dir: str) -> List[Dict]:
    items: List[Dict] = []
    if not os.path.isdir(site_dir):
        return items
    for name in sorted(os.listdir(site_dir)):
        sub = os.path.join(site_dir, name)
        if not os.path.isdir(sub) or not os.path.isfile(os.path.join(sub, "index.html")):
            continue
        meta_path = os.path.join(GAMES_DIR, name, "GAME_META.json")
        meta = {}
        if os.path.isfile(meta_path):
            with open(meta_path, "r", encoding="utf-8") as f:
                meta = json.load(f)
        items.append(
            {
                "slug": name,
                "title": meta.get("title", name),
                "status": meta.get("status", "playable"),
                "verdict": meta.get("verdict", "PENDING"),
                "created_at": meta.get("created_at", ""),
            }
        )
    return items


def render_html(games: List[Dict]) -> str:
    updated = datetime.datetime.utcnow().strftime("%Y-%m-%d %H:%M UTC")
    cards = []
    for g in games:
        slug = html.escape(g["slug"])
        title = html.escape(g["title"])
        status = html.escape(g["status"])
        verdict = html.escape(g["verdict"])
        created = html.escape(g["created_at"])
        cards.append(
            f"""
        <a class="card" href="./{slug}/">
          <div class="card-top">
            <span class="badge">{status}</span>
            <span class="verdict">{verdict}</span>
          </div>
          <h2>{title}</h2>
          <p class="meta">{slug}{(' · ' + created) if created else ''}</p>
          <span class="cta">Play Now →</span>
        </a>"""
        )

    body_content = (
        "\n".join(cards)
        if cards
        else '<div class="empty">No built games yet. Dispatch your first prototype from GameSwarm HQ!</div>'
    )

    return f"""<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>GameSwarm Playtest Arcade</title>
  <style>
    :root {{ --bg: #0b1120; --card: #162033; --border: #26344d; --text: #f8fafc; --muted: #94a3b8; --accent: #38bdf8; }}
    * {{ box-sizing: border-box; }}
    body {{ margin: 0; font-family: system-ui, -apple-system, sans-serif; background: var(--bg); color: var(--text); padding: 24px 16px 48px; }}
    .wrap {{ max-width: 960px; margin: 0 auto; }}
    header {{ margin-bottom: 24px; }}
    h1 {{ margin: 0 0 6px; font-size: 1.75rem; }}
    .sub {{ color: var(--muted); font-size: 0.9rem; margin: 0; }}
    .grid {{ display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 16px; }}
    .card {{ display: flex; flex-direction: column; text-decoration: none; color: inherit; background: var(--card); border: 1px solid var(--border); border-radius: 14px; padding: 18px; transition: transform 0.15s ease, border-color 0.15s ease; }}
    .card:hover {{ transform: translateY(-2px); border-color: var(--accent); }}
    .card-top {{ display: flex; justify-content: space-between; margin-bottom: 10px; font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.04em; }}
    .badge {{ background: rgba(56, 189, 248, 0.15); color: var(--accent); padding: 3px 8px; border-radius: 999px; }}
    .verdict {{ color: var(--muted); }}
    h2 {{ margin: 0 0 6px; font-size: 1.15rem; }}
    .meta {{ margin: 0 0 16px; color: var(--muted); font-size: 0.85rem; }}
    .cta {{ margin-top: auto; color: var(--accent); font-weight: 600; font-size: 0.9rem; }}
    .empty {{ grid-column: 1 / -1; background: var(--card); border: 1px dashed var(--border); border-radius: 14px; padding: 32px; text-align: center; color: var(--muted); }}
  </style>
</head>
<body>
  <div class="wrap">
    <header>
      <h1>GameSwarm Playtest Arcade</h1>
      <p class="sub">AI Combinatorial H5 Game Factory · Updated {updated}</p>
    </header>
    <main class="grid">
      {body_content}
    </main>
  </div>
</body>
</html>
"""


def main() -> int:
    parser = argparse.ArgumentParser(description="Build GitHub Pages portal index.html")
    parser.add_argument("--site-dir", required=True, help="Output directory containing built game folders")
    args = parser.parse_args()

    os.makedirs(args.site_dir, exist_ok=True)
    games = collect_games(args.site_dir)
    out_file = os.path.join(args.site_dir, "index.html")
    with open(out_file, "w", encoding="utf-8") as f:
        f.write(render_html(games))
    print(f"Generated {out_file} with {len(games)} game(s).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
