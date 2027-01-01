#!/usr/bin/env python3
"""Build a self-contained, responsive arcade from staged game folders."""

import argparse
import html
import json
from pathlib import Path
from typing import Dict, List

if __package__:
    from .portal_assets import EXTENSIONS, image_size, published_games
else:
    from portal_assets import EXTENSIONS, image_size, published_games

SCRIPTS = Path(__file__).resolve().parent
GAMES_DIR = SCRIPTS.parent / "games"


def read_meta(path: Path) -> Dict:
    if path.is_file() and not path.is_symlink():
        data = json.loads(path.read_text(encoding="utf-8"))
        if isinstance(data, dict):
            return data
    return {}


def collect_games(site_dir: str) -> List[Dict]:
    catalog = read_meta(SCRIPTS / "portal_catalog.json")
    site = Path(site_dir)
    items = []
    if not site.is_dir():
        return items
    for folder in published_games(site):
        slug = folder.name
        meta = read_meta(folder / "GAME_META.json") or read_meta(Path(GAMES_DIR) / slug / "GAME_META.json")
        # Existing releases predate the bilingual fields. New team metadata wins.
        fallback = catalog.get(slug, {})
        title = meta.get("title") or slug.replace("-", " ").title()
        short = fallback.get("display_title")
        if short and title.startswith(short + " (v"):
            title = short
        item = {
            "slug": slug, "title": title,
            "cn_title": meta.get("cn_title") or fallback.get("cn_title"),
            "tagline": meta.get("tagline") or fallback.get("tagline"),
            "genre": meta.get("genre") or fallback.get("genre") or "Arcade",
            "level_count": (meta.get("level_count") or meta.get("levels") or meta.get("max_levels")
                            or fallback.get("level_count")),
            "score": 0,
            "failed": (meta.get("portal_section") == "failed"
                       or meta.get("status") in ("archived_failed", "fired", "failed")),
        }
        for field in ("playtest_score", "internal_playtest_score", "rating", "score"):
            try:
                score = float(meta.get(field, 0))
            except (ValueError, TypeError):
                continue
            if 0 < score <= 10:
                item["score"] = score
                break
        for ext in EXTENSIONS:
            art = folder / ("cover" + ext)
            size = image_size(art)
            if size:
                item.update(cover=art.name, wide=abs(size[0] / size[1] - 16 / 9) < .01)
                break
        items.append(item)
    return items


# Local vector marks, with a shared symbol for each genre used by the filters and cards.
ICONS = {
    "All": '<path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z"/>',
    "Puzzle": '<path d="M4 4h5a3 3 0 1 1 6 0h5v5a3 3 0 1 0 0 6v5h-5a3 3 0 1 0-6 0H4v-5a3 3 0 1 1 0-6z"/>',
    "Action": '<path d="M12 2C14 8 3 9 5 17a8 8 0 0 0 15-5l-2-4c0 3-2 4-3 4 1-5-1-8-3-10Z"/><path d="m12 15-1 4 3-1"/>',
    "Defense": '<path d="m12 2 8 3v6q0 6-8 11-8-5-8-11V5Z"/><path d="M12 7v9m-3-6h6"/>',
    "Strategy": '<path d="M5 20h14l-2-4H7Zm2-4 2-7H6V4h3v2h3V4h1v2h3V4h2v5h-3l2 7M9 9h6"/>',
    "Arcade": '<path d="M4 14h16l2 4v3H2v-3l2-4Z M12 14V8m4 3h2"/><circle cx="12" cy="5" r="3"/>',
    "gamepad": '<path d="M7 5h10c3 0 4 5 5 12 .3 3-2 4-4 2l-3-3H9l-3 3c-2 2-4.3 1-4-2C3 10 4 5 7 5Z"/><path d="M6 11h4M8 9v4m7-2h.1M18 9h.1"/>',
    "levels": '<path d="m2 7 10-5 10 5-10 5Zm0 5 10 5 10-5M2 17l10 5 10-5"/>',
    "star": '<path fill="currentColor" d="m12 2 3 6.4 7 1-5 5 .9 7-5.9-3.3-6 3.3 1-7-5-5 7-1Z"/>',
    "play": '<path fill="currentColor" d="M6 4q0-2 2-1l13 8q1.5 1 0 2L8 21q-2 1-2-1Z"/>',
}

BEE = """<svg class="bee" viewBox="0 0 54 42" aria-hidden="true" fill="currentColor">
<path fill="#9aaaff" d="M8 12V6h4V3h10v3h4v8h-4v3H12v-5Zm22 0V5h4V2h9v4h3v6h-5v3h-8v-3Z"/>
<path fill="#e2ecff" d="M12 6h9v3h-6v4h-3ZM34 5h7v3h-5v4h-2Z"/>
<path fill="#ffc228" d="M13 16h5v-3h24v3h5v4h4v13h-5v4h-5v3H19v-3h-5v-5h-4v-5H3v-3h7v-4h3Z"/>
<path fill="#ffe564" d="M16 17h4v-2h20v3h6v4H13v-2h3Z"/>
<path fill="#1a1432" d="M17 13h6v6h-3v14h3v6h-6v-5h-3V19h3Zm13 9h4v6h-4Zm13 0h4v6h-4Zm-8 8h7v3h-7Z"/>
<path fill="#ff8f51" d="M26 29h6v3h-6Zm19 0h5v3h-5Z"/>
<path fill="#ffe564" d="M2 15h5v3H2Zm2 18h5v3H4Z"/></svg>"""


def icon(name: str) -> str:
    key = name if name in ICONS else "gamepad"
    return f'<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><use href="#i-{key}"/></svg>'


def text(value) -> str:
    return html.escape(str(value), quote=True)


def card(game: Dict, genre_id: int, rank: int) -> str:
    slug, title = text(game["slug"]), text(game["title"])
    genre = str(game.get("genre") or "Arcade")
    score = game.get("score")
    levels = game.get("level_count")
    failed = bool(game.get("failed"))
    if isinstance(levels, list):
        levels = len(levels)
    badges = ""
    if failed:
        badges += '<span class="failed-badge" lang="zh-CN">失败归档</span>'
    if score:
        badges += f'<span class="rating" title="Playtest score">{icon("star")}{score:.2f}</span>'
    if str(levels).isdecimal() and int(levels) > 0:
        badges += f'<span class="levels">{icon("levels")}{int(levels)} {"level" if int(levels) == 1 else "levels"}</span>'
    if game.get("cover"):
        src = f'./{slug}/{text(game["cover"])}'
        media = f'<img alt="" src="{src}" loading="lazy" decoding="async">'
        if not game.get("wide"):
            media = (f'<img class="backdrop" aria-hidden="true" alt="" src="{src}" loading="lazy">'
                     f'<span class="inset">{media}</span>')
    else:
        media = f'<span class="placeholder">{icon(genre)}</span>'
    cn = f'<span class="cn-title" lang="zh-CN">{text(game["cn_title"])}</span>' if game.get("cn_title") else ""
    tagline = f'<p class="tagline" lang="zh-CN">{text(game["tagline"])}</p>' if game.get("tagline") else ""
    cls = f'card g{genre_id}{" failed-card" if failed else ""}'
    play_label = "试玩归档" if failed else "Play"
    return f"""
    <a class="{cls}" href="./{slug}/" style="--rank:{rank}">
      <div class="cover">{media}{badges}</div>
      <div class="details">
        <div class="titles"><h2>{title}</h2>{cn}</div>
        {tagline}
        <div class="actions">
          <span class="genre">{icon(genre)}{text(genre)}</span>
          <span class="play">{icon("play")}{play_label}</span>
        </div>
      </div>
    </a>"""


def render_html(games: List[Dict]) -> str:
    genres = list(dict.fromkeys(str(g.get("genre") or "Arcade") for g in games))
    ranked = sorted(range(len(games)), key=lambda i: -games[i].get("score", 0))
    ranks = {i: pos for pos, i in enumerate(ranked)}
    colors = {"Puzzle": "#b199ff", "Action": "#ff8287", "Defense": "#52e3b1",
              "Strategy": "#76baff", "Arcade": "#ffa95e"}
    filters, rules = [], []
    active_cards, failed_cards = [], []
    for i, genre in enumerate(["All"] + genres):
        label = "All games" if not i else text(genre)
        filters.append(f'<label class="chip g{i}"><input type="radio" name="genre" value="{i}"'
                       f'{" checked" if not i else ""}>{icon(genre)}{label}</label>')
        if i:
            rules.append(f'.g{i}{{--tone:{colors.get(genre, "#96dcff")}}}'
                         f'body:has(.g{i} input:checked) .card:not(.g{i}){{display:none}}')
    for i, game in enumerate(games):
        rendered = card(game, 1 + genres.index(str(game.get("genre") or "Arcade")), ranks[i])
        if game.get("failed"):
            failed_cards.append(rendered)
        else:
            active_cards.append(rendered)
    symbols = "".join(f'<symbol id="i-{k}" viewBox="0 0 24 24">{v}</symbol>' for k, v in ICONS.items())
    style = (SCRIPTS / "portal.css").read_text(encoding="utf-8")
    empty = '<p class="empty">New games are on the way.</p>'
    if failed_cards:
        count = f'{len(active_cards)} active · {len(failed_cards)} archived'
        active_grid_cls = "grid grid-featured" if len(active_cards) == 1 else "grid"
        body_sections = f"""
    <section class="zone zone-active" aria-label="Active Flagship">
      <div class="zone-head">
        <span class="zone-pill zone-pill-active" lang="zh-CN">主力保留 · ACTIVE</span>
        <span class="zone-count">{len(active_cards)}</span>
      </div>
      <div class="{active_grid_cls}">{"".join(active_cards) or empty}</div>
    </section>
    <section class="zone zone-failed" aria-label="Failed Experiments Archive">
      <div class="zone-head zone-head-failed">
        <span class="zone-pill zone-pill-failed" lang="zh-CN">失败区 · 历史实验归档</span>
        <span class="zone-note" lang="zh-CN">已终止迭代，源码与试玩构建完整保留供复盘</span>
        <span class="zone-count">{len(failed_cards)}</span>
      </div>
      <div class="grid">{"".join(failed_cards)}</div>
    </section>"""
    else:
        count = f'{len(games)} {"games" if len(games) != 1 else "game"}'
        body_sections = f'<div class="grid">{"".join(active_cards) or empty}</div>'
    return f"""<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>GameSwarm Arcade</title>
  <style>{style}
  {"".join(rules)}</style>
</head>
<body>
  <svg width="0" height="0" style="position:absolute" aria-hidden="true">{symbols}</svg>
  <header><div class="wrap bar">
    <h1>{BEE}<span>Game<b>Swarm</b></span></h1>
    <div class="library">{icon("gamepad")}{count}</div>
    <label class="sort"><input type="checkbox" id="rated">{icon("star")}Top rated</label>
  </div></header>
  <main class="wrap">
    <div class="filters" role="radiogroup" aria-label="Game category">{"".join(filters)}</div>
    {body_sections}
  </main>
</body>
</html>
"""


def main() -> int:
    parser = argparse.ArgumentParser(description="Build an offline arcade index.html")
    parser.add_argument("--site-dir", required=True, help="Output directory containing built game folders")
    args = parser.parse_args()
    site = Path(args.site_dir)
    site.mkdir(parents=True, exist_ok=True)
    games = collect_games(args.site_dir)
    (site / "index.html").write_text(render_html(games), encoding="utf-8")
    print(f"Generated {site / 'index.html'} with {len(games)} game(s).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
