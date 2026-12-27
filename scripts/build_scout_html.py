#!/usr/bin/env python3
"""
GameSwarm Interactive Visual Scout & Platform Gap HTML Generator (`scripts/build_scout_html.py`)

Reads structured vault data (`library/index.json`, `library/platform_landscape.json`,
`library/skins/skin_bank.yaml`, `ideation/backlog.json`, and local cached images under
`library/media/`) and compiles a magazine-grade interactive HTML dashboard for the founder.

Usage:
  python3 scripts/build_scout_html.py
  python3 scripts/build_scout_html.py --out library/reports/2026-12-27_scout_round1.html
"""

import argparse
import datetime
import html
import json
import os
import re
import sys
from typing import Dict, List, Optional

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
INDEX_PATH = os.path.join(ROOT_DIR, "library", "index.json")
LANDSCAPE_PATH = os.path.join(ROOT_DIR, "library", "platform_landscape.json")
BACKLOG_PATH = os.path.join(ROOT_DIR, "ideation", "backlog.json")
SKIN_BANK_PATH = os.path.join(ROOT_DIR, "library", "skins", "skin_bank.yaml")
DEFAULT_OUT = os.path.join(ROOT_DIR, "library", "reports", "2026-12-27_scout_round1.html")


def load_json(path: str, default=None):
    if not os.path.isfile(path):
        return default
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


def parse_skin_bank(path: str) -> List[Dict]:
    if not os.path.isfile(path):
        return []
    skins: List[Dict] = []
    cur: Dict = {}
    with open(path, "r", encoding="utf-8") as f:
        for raw in f:
            s = raw.strip()
            if not s or s.startswith("#") or s == "skins:":
                continue
            if s.startswith("- id:"):
                if cur:
                    skins.append(cur)
                cur = {"id": s.split(":", 1)[1].strip()}
            elif ":" in s and cur:
                k, v = s.split(":", 1)
                cur[k.strip()] = v.strip()
    if cur:
        skins.append(cur)
    return skins


def rel_from_report(asset_rel_to_root: str, out_html_path: str) -> str:
    if not asset_rel_to_root:
        return ""
    if asset_rel_to_root.startswith(("http://", "https://", "data:")):
        return asset_rel_to_root
    abs_asset = os.path.join(ROOT_DIR, asset_rel_to_root)
    return os.path.relpath(abs_asset, os.path.dirname(os.path.abspath(out_html_path))).replace("\\", "/")


def extract_youtube_id(url: str) -> Optional[str]:
    if not url:
        return None
    m = re.search(r"(?:youtube\.com/watch\?v=|youtu\.be/|youtube\.com/embed/|youtube\.com/shorts/)([A-Za-z0-9_-]{11})", url)
    return m.group(1) if m else None


def build_html(out_path: str) -> str:
    index = load_json(INDEX_PATH, {"mechanics": [], "hits": []})
    landscape = load_json(LANDSCAPE_PATH, {})
    backlog = load_json(BACKLOG_PATH, {"candidates": []})
    skins = parse_skin_bank(SKIN_BANK_PATH)

    hits = index.get("hits", [])
    mechs = index.get("mechanics", [])
    mech_map = {m["id"]: m for m in mechs}
    platforms = landscape.get(
        "target_platforms",
        ["crazygames", "poki", "itch", "youtube_playables", "tiktok_mini_games"],
    )
    platform_labels = {
        "crazygames": "CrazyGames",
        "poki": "Poki",
        "itch": "itch.io",
        "youtube_playables": "YouTube Playables",
        "tiktok_mini_games": "TikTok Mini Games",
    }

    # Platform Gap Heatmap rows
    matrix = landscape.get("mechanic_matrix", {})
    heatmap_rows = []
    for m in mechs:
        mid = m["id"]
        row_data = matrix.get(mid, {})
        cells = []
        ws_count = 0
        for p in platforms:
            cell = row_data.get(p, {})
            sat = (cell.get("saturation") or "UNKNOWN").upper()
            if sat == "WHITE_SPACE":
                ws_count += 1
            cls = {
                "WHITE_SPACE": "sat-white",
                "EMERGING": "sat-emerging",
                "SATURATED": "sat-saturated",
            }.get(sat, "sat-unknown")
            label_cn = {
                "WHITE_SPACE": "空缺机会",
                "EMERGING": "刚冒头",
                "SATURATED": "红海饱和",
            }.get(sat, "待核查")
            note = html.escape(cell.get("evidence_note", ""))
            examples = ", ".join(cell.get("top_existing_examples", [])[:2])
            tip = f"{examples} — {note}" if examples and note else (examples or note or "暂无记录")
            cells.append(
                f'<td class="sat-cell {cls}" title="{html.escape(tip)}">'
                f'<span class="sat-pill">{label_cn}</span>'
                f'<div class="sat-sub">{html.escape(examples or "无强竞品")}</div>'
                f"</td>"
            )
        heatmap_rows.append(
            f"<tr>"
            f'<td class="mech-col"><strong>{html.escape(mid)}</strong><div class="mech-name">{html.escape(m.get("name", ""))}</div></td>'
            f'{"".join(cells)}'
            f'<td class="ws-score"><strong>{ws_count}/{len(platforms)}</strong></td>'
            f"</tr>"
        )

    # Top White-Space Opportunity callouts
    ws_cards = []
    for opp in landscape.get("top_whitespace_opportunities", []):
        ws_cards.append(
            f"""
        <div class="opp-card">
          <div class="opp-head">
            <span class="badge-green">WHITE SPACE</span>
            <span class="opp-mechs">{html.escape(", ".join(opp.get("mechanics", [])))}</span>
          </div>
          <h3>{html.escape(opp.get("title", ""))}</h3>
          <p>{html.escape(opp.get("thesis", ""))}</p>
          <div class="opp-platforms">目标空缺平台：{html.escape(", ".join(platform_labels.get(p, p) for p in opp.get("target_platforms", [])))}</div>
        </div>"""
        )

    # Rich Visual Hit Cards
    hit_cards = []
    for h in hits:
        hid = h["id"]
        media = h.get("media", {})
        cover_rel = rel_from_report(media.get("cover_image", ""), out_path)
        screenshots = [rel_from_report(s, out_path) for s in media.get("screenshots", []) if s]
        playable_url = media.get("playable_url", "")
        video_url = media.get("demo_video_url", "")
        yt_id = extract_youtube_id(video_url)

        if cover_rel:
            hero_html = (
                f'<img class="hit-cover zoomable" src="{html.escape(cover_rel)}" '
                f'alt="{html.escape(h["title"])}" loading="lazy" />'
            )
        else:
            hero_html = f'<div class="hit-cover placeholder"><span>{html.escape(hid)}</span><small>No local cover yet</small></div>'

        thumbs_html = ""
        if screenshots:
            imgs = "".join(
                f'<img class="thumb zoomable" src="{html.escape(s)}" alt="screenshot" loading="lazy" />'
                for s in screenshots[:4]
            )
            thumbs_html = f'<div class="thumb-strip">{imgs}</div>'

        actions = []
        if playable_url:
            actions.append(
                f'<a class="btn btn-play" href="{html.escape(playable_url)}" target="_blank" rel="noopener">▶ 点开试玩 / 源站</a>'
            )
        if video_url:
            if yt_id:
                actions.append(
                    f'<button class="btn btn-video" data-yt="{html.escape(yt_id)}" data-title="{html.escape(h["title"])}">🎬 观看演示视频</button>'
                )
            else:
                actions.append(
                    f'<a class="btn btn-video" href="{html.escape(video_url)}" target="_blank" rel="noopener">🎬 实机视频</a>'
                )
        for src in media.get("sources", [])[:2]:
            s_url = src.get("url", "")
            s_lbl = src.get("label", "信源")
            if s_url:
                actions.append(
                    f'<a class="btn btn-ghost" href="{html.escape(s_url)}" target="_blank" rel="noopener">🔗 {html.escape(s_lbl)}</a>'
                )

        mech_badges = "".join(
            f'<span class="chip chip-mech" title="{html.escape(mech_map.get(mid, {}).get("name", mid))}">{html.escape(mid)}</span>'
            for mid in h.get("mechanics", [])
        )
        plat_badges = "".join(
            f'<span class="chip chip-plat">{html.escape(p)}</span>' for p in h.get("platforms", [])
        )
        juice_list = "".join(f"<li>{html.escape(j)}</li>" for j in h.get("juice_hooks", []))
        tension_list = "".join(f"<li>{html.escape(t)}</li>" for t in h.get("tension_hooks", []))
        variants_html = ""
        if h.get("variants"):
            v_items = "".join(f"<li>{html.escape(v)}</li>" for v in h["variants"])
            variants_html = f'<div class="variants"><strong>已合并微创新变体：</strong><ul>{v_items}</ul></div>'

        region = h.get("region_origin", "global")
        data_plats = " ".join(h.get("platforms", []))
        hit_cards.append(
            f"""
        <article class="hit-card" data-region="{html.escape(region)}" data-platforms="{html.escape(data_plats)}">
          <div class="hit-media">
            {hero_html}
            <div class="hit-id-tag">{html.escape(hid)} · {html.escape(region.upper())}</div>
            {thumbs_html}
          </div>
          <div class="hit-body">
            <div class="chip-row">{mech_badges}{plat_badges}</div>
            <h3>{html.escape(h["title"])}</h3>
            <p class="loop"><strong>核心循环：</strong>{html.escape(h.get("core_loop_fingerprint", ""))}</p>
            <div class="two-col">
              <div>
                <div class="mini-head juice">⚡ 爽点 (Juice)</div>
                <ul>{juice_list}</ul>
              </div>
              <div>
                <div class="mini-head tension">🔥 卡点 (Tension)</div>
                <ul>{tension_list}</ul>
              </div>
            </div>
            {variants_html}
            <div class="action-row">{"".join(actions)}</div>
          </div>
        </article>"""
        )

    # Candidate Backlog Cards (with link to pitch.html if exists)
    cand_cards = []
    for c in backlog.get("candidates", []):
        slug = c.get("slug", "")
        pitch_html_abs = os.path.join(ROOT_DIR, "ideation", "pitches", slug, "pitch.html")
        pitch_btn = ""
        if os.path.isfile(pitch_html_abs):
            p_rel = os.path.relpath(pitch_html_abs, os.path.dirname(os.path.abspath(out_path))).replace("\\", "/")
            pitch_btn = f'<a class="btn btn-play" href="{html.escape(p_rel)}">📑 查看完备立项书 & 概念图</a>'
        scores = c.get("scores", {})
        ws_val = scores.get("platform_whitespace", "-")
        total = scores.get("total", "-")
        max_total = 30 if "platform_whitespace" in scores else 25
        formula = c.get("formula", {})
        cand_cards.append(
            f"""
        <div class="cand-card">
          <div class="cand-top">
            <span class="chip chip-mech">{html.escape(c.get("id", ""))}</span>
            <span class="score-pill">总分 {total}/{max_total} · 空缺分 {ws_val}</span>
          </div>
          <h3>{html.escape(c.get("working_title", ""))}</h3>
          <div class="formula">
            <span><strong>A:</strong> {html.escape(formula.get("mechanic_a", ""))}</span>
            <span><strong>+ B:</strong> {html.escape(formula.get("mechanic_b", ""))}</span>
            <span><strong>+ 皮:</strong> {html.escape(formula.get("skin", ""))}</span>
          </div>
          <p>{html.escape(c.get("pitch", ""))}</p>
          <p class="anti-clone"><strong>防抄袭与空缺差异：</strong>{html.escape(c.get("anti_clone_notes", ""))}</p>
          <div class="action-row">{pitch_btn}</div>
        </div>"""
        )

    # Skin Bank strip
    skin_cards = []
    for s in skins:
        mkt = s.get("target_market", "global")
        skin_cards.append(
            f"""
        <div class="skin-card">
          <div class="cand-top">
            <span class="chip chip-mech">{html.escape(s.get("id", ""))}</span>
            <span class="chip chip-plat">{html.escape(mkt)}</span>
          </div>
          <h4>{html.escape(s.get("name", ""))}</h4>
          <p><strong>风格：</strong>{html.escape(s.get("visual_style", ""))}</p>
          <p><strong>卖点：</strong>{html.escape(s.get("why_it_works", ""))}</p>
        </div>"""
        )

    updated = datetime.datetime.utcnow().strftime("%Y-%m-%d %H:%M UTC")
    plat_headers = "".join(f"<th>{html.escape(platform_labels.get(p, p))}</th>" for p in platforms)

    return f"""<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>GameSwarm 爆款侦察与平台空缺可视化报告</title>
  <style>
    :root {{
      --bg: #070d1a; --surface: #111b2e; --surface2: #17233b; --border: #253554;
      --text: #f1f5f9; --muted: #94a3b8; --accent: #38bdf8; --green: #34d399;
      --amber: #fbbf24; --rose: #fb7185; --violet: #a78bfa;
    }}
    * {{ box-sizing: border-box; }}
    body {{ margin: 0; font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: var(--bg); color: var(--text); line-height: 1.55; }}
    .wrap {{ max-width: 1320px; margin: 0 auto; padding: 28px 20px 80px; }}
    header {{ display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-end; gap: 16px; border-bottom: 1px solid var(--border); padding-bottom: 20px; margin-bottom: 28px; }}
    h1 {{ margin: 0 0 6px; font-size: 1.9rem; letter-spacing: -0.02em; }}
    .subtitle {{ margin: 0; color: var(--muted); font-size: 0.95rem; }}
    .kpi-row {{ display: flex; flex-wrap: wrap; gap: 12px; }}
    .kpi {{ background: var(--surface); border: 1px solid var(--border); border-radius: 12px; padding: 10px 16px; min-width: 110px; }}
    .kpi .num {{ font-size: 1.4rem; font-weight: 800; color: var(--accent); }}
    .kpi .lbl {{ font-size: 0.78rem; color: var(--muted); }}
    section {{ margin-bottom: 44px; }}
    h2 {{ font-size: 1.35rem; margin: 0 0 14px; display: flex; align-items: center; gap: 8px; }}
    .sec-note {{ color: var(--muted); font-size: 0.9rem; margin: -6px 0 16px; }}
    /* Heatmap */
    .table-wrap {{ overflow-x: auto; background: var(--surface); border: 1px solid var(--border); border-radius: 14px; }}
    table {{ width: 100%; border-collapse: collapse; font-size: 0.86rem; }}
    th, td {{ padding: 10px 12px; border-bottom: 1px solid var(--border); text-align: left; vertical-align: top; }}
    th {{ background: var(--surface2); color: var(--muted); font-weight: 600; white-space: nowrap; }}
    .mech-col {{ min-width: 200px; }}
    .mech-name {{ color: var(--muted); font-size: 0.8rem; }}
    .sat-cell {{ min-width: 130px; }}
    .sat-pill {{ display: inline-block; padding: 2px 8px; border-radius: 999px; font-size: 0.73rem; font-weight: 700; }}
    .sat-white .sat-pill {{ background: rgba(52, 211, 153, 0.18); color: var(--green); border: 1px solid rgba(52, 211, 153, 0.4); }}
    .sat-emerging .sat-pill {{ background: rgba(251, 191, 36, 0.16); color: var(--amber); border: 1px solid rgba(251, 191, 36, 0.35); }}
    .sat-saturated .sat-pill {{ background: rgba(251, 113, 133, 0.15); color: var(--rose); border: 1px solid rgba(251, 113, 133, 0.35); }}
    .sat-unknown .sat-pill {{ background: rgba(148, 163, 184, 0.15); color: var(--muted); }}
    .sat-sub {{ font-size: 0.75rem; color: var(--muted); margin-top: 4px; }}
    .ws-score {{ text-align: center; color: var(--green); font-size: 0.95rem; }}
    /* Opp cards */
    .opp-grid {{ display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 14px; margin-bottom: 20px; }}
    .opp-card {{ background: linear-gradient(145deg, #10242c, #111b2e); border: 1px solid rgba(52, 211, 153, 0.35); border-radius: 14px; padding: 16px; }}
    .opp-head {{ display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; }}
    .badge-green {{ background: rgba(52, 211, 153, 0.2); color: var(--green); font-size: 0.72rem; font-weight: 800; padding: 2px 8px; border-radius: 999px; }}
    .opp-mechs {{ font-size: 0.78rem; color: var(--accent); font-weight: 700; }}
    .opp-card h3 {{ margin: 0 0 6px; font-size: 1.05rem; }}
    .opp-card p {{ margin: 0 0 10px; font-size: 0.87rem; color: #cbd5e1; }}
    .opp-platforms {{ font-size: 0.78rem; color: var(--green); }}
    /* Filter bar */
    .filters {{ display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 18px; }}
    .filter-btn {{ background: var(--surface); color: var(--muted); border: 1px solid var(--border); padding: 7px 14px; border-radius: 999px; cursor: pointer; font-size: 0.84rem; font-weight: 600; }}
    .filter-btn.active {{ background: var(--accent); color: #041220; border-color: var(--accent); }}
    /* Hit cards */
    .hit-grid {{ display: grid; grid-template-columns: repeat(auto-fill, minmax(390px, 1fr)); gap: 20px; }}
    .hit-card {{ background: var(--surface); border: 1px solid var(--border); border-radius: 16px; overflow: hidden; display: flex; flex-direction: column; }}
    .hit-media {{ position: relative; background: #090f1d; }}
    .hit-cover {{ width: 100%; height: 210px; object-fit: cover; display: block; cursor: zoom-in; }}
    .hit-cover.placeholder {{ display: flex; flex-direction: column; align-items: center; justify-content: center; color: var(--muted); background: linear-gradient(135deg, #16233d, #0d1629); cursor: default; }}
    .hit-cover.placeholder span {{ font-size: 1.8rem; font-weight: 800; color: var(--accent); }}
    .hit-id-tag {{ position: absolute; top: 10px; left: 10px; background: rgba(7, 13, 26, 0.82); backdrop-filter: blur(6px); padding: 3px 9px; border-radius: 8px; font-size: 0.74rem; font-weight: 700; border: 1px solid rgba(255,255,255,0.12); }}
    .thumb-strip {{ display: flex; gap: 6px; padding: 8px 10px; background: #0c1424; overflow-x: auto; }}
    .thumb {{ width: 76px; height: 48px; object-fit: cover; border-radius: 6px; border: 1px solid var(--border); cursor: zoom-in; flex-shrink: 0; }}
    .hit-body {{ padding: 16px; display: flex; flex-direction: column; flex: 1; }}
    .chip-row {{ display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 8px; }}
    .chip {{ font-size: 0.72rem; padding: 2px 8px; border-radius: 999px; font-weight: 600; }}
    .chip-mech {{ background: rgba(56, 189, 248, 0.16); color: var(--accent); }}
    .chip-plat {{ background: rgba(148, 163, 184, 0.14); color: #cbd5e1; }}
    .hit-body h3 {{ margin: 0 0 8px; font-size: 1.12rem; }}
    .loop {{ margin: 0 0 12px; font-size: 0.86rem; color: #cbd5e1; background: var(--surface2); padding: 10px 12px; border-radius: 10px; }}
    .two-col {{ display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 12px; font-size: 0.82rem; }}
    .two-col ul {{ margin: 4px 0 0; padding-left: 16px; color: #cbd5e1; }}
    .mini-head {{ font-weight: 700; font-size: 0.78rem; }}
    .mini-head.juice {{ color: var(--green); }}
    .mini-head.tension {{ color: var(--amber); }}
    .variants {{ font-size: 0.8rem; color: #cbd5e1; background: rgba(167, 139, 250, 0.08); border: 1px solid rgba(167, 139, 250, 0.25); padding: 8px 10px; border-radius: 10px; margin-bottom: 12px; }}
    .variants ul {{ margin: 4px 0 0; padding-left: 16px; }}
    .action-row {{ margin-top: auto; display: flex; flex-wrap: wrap; gap: 8px; padding-top: 8px; }}
    .btn {{ display: inline-flex; align-items: center; gap: 5px; padding: 7px 12px; border-radius: 9px; text-decoration: none; font-size: 0.8rem; font-weight: 700; cursor: pointer; border: none; }}
    .btn-play {{ background: var(--accent); color: #041220; }}
    .btn-video {{ background: rgba(167, 139, 250, 0.2); color: #ddd6fe; border: 1px solid rgba(167, 139, 250, 0.45); }}
    .btn-ghost {{ background: var(--surface2); color: #cbd5e1; border: 1px solid var(--border); }}
    /* Candidates & Skins */
    .cand-grid {{ display: grid; grid-template-columns: repeat(auto-fill, minmax(340px, 1fr)); gap: 16px; }}
    .cand-card, .skin-card {{ background: var(--surface); border: 1px solid var(--border); border-radius: 14px; padding: 16px; display: flex; flex-direction: column; }}
    .cand-top {{ display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; }}
    .score-pill {{ font-size: 0.78rem; font-weight: 700; color: var(--green); background: rgba(52, 211, 153, 0.14); padding: 3px 9px; border-radius: 999px; }}
    .formula {{ display: flex; flex-direction: column; gap: 2px; font-size: 0.8rem; color: var(--accent); background: var(--surface2); padding: 8px 10px; border-radius: 9px; margin-bottom: 10px; }}
    .anti-clone {{ font-size: 0.82rem; color: var(--muted); }}
    .skin-grid {{ display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 14px; }}
    .skin-card h4 {{ margin: 0 0 6px; font-size: 0.98rem; }}
    .skin-card p {{ margin: 0 0 6px; font-size: 0.82rem; color: #cbd5e1; }}
    /* Modal */
    .modal {{ position: fixed; inset: 0; background: rgba(0,0,0,0.85); display: none; align-items: center; justify-content: center; z-index: 999; padding: 20px; }}
    .modal.open {{ display: flex; }}
    .modal-inner {{ max-width: 92vw; max-height: 90vh; position: relative; }}
    .modal img {{ max-width: 90vw; max-height: 86vh; border-radius: 12px; display: block; }}
    .modal iframe {{ width: min(900px, 90vw); height: min(506px, 56vw); border: none; border-radius: 12px; background: #000; }}
    .modal-close {{ position: absolute; top: -38px; right: 0; background: #1e293b; color: #fff; border: 1px solid #475569; border-radius: 8px; padding: 4px 12px; cursor: pointer; font-weight: 700; }}
    @media (max-width: 640px) {{ .hit-grid {{ grid-template-columns: 1fr; }} .two-col {{ grid-template-columns: 1fr; }} }}
  </style>
</head>
<body>
  <div class="wrap">
    <header>
      <div>
        <h1>GameSwarm 爆款侦察 &amp; 目标平台空缺看板</h1>
        <p class="subtitle">结构化爆款库 · 图文与视频试玩直达 · CrazyGames / Poki / itch.io / YouTube / TikTok 空缺矩阵 · 更新于 {updated}</p>
      </div>
      <div class="kpi-row">
        <div class="kpi"><div class="num">{len(hits)}</div><div class="lbl">去重爆款档案</div></div>
        <div class="kpi"><div class="num">{len(mechs)}</div><div class="lbl">原子机制卡</div></div>
        <div class="kpi"><div class="num">{len(skins)}</div><div class="lbl">原创视觉皮囊</div></div>
        <div class="kpi"><div class="num">{len(backlog.get("candidates", []))}</div><div class="lbl">组合立项候选</div></div>
      </div>
    </header>

    <section id="whitespace">
      <h2>🎯 目标平台生态空缺分析（White-Space Opportunity Matrix）</h2>
      <p class="sec-note">拒绝盲目追红海热点：优先挖掘“移动端 / 国内小游戏 / Steam 已验证强成瘾，但海外 H5 目标站仍明显空缺”的结构性机会。悬停色块可查看代表竞品与证据。</p>
      <div class="opp-grid">
        {"".join(ws_cards) if ws_cards else '<div class="opp-card"><h3>等待平台空缺数据填充</h3><p>运行平台空缺侦察后将在此展示高价值切入点。</p></div>'}
      </div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>原子机制</th>
              {plat_headers}
              <th>空缺平台数</th>
            </tr>
          </thead>
          <tbody>
            {"".join(heatmap_rows)}
          </tbody>
        </table>
      </div>
    </section>

    <section id="hits">
      <h2>🔥 爆款游戏图文拆解库（点击图片放大 · 直达原站试玩 / 演示视频）</h2>
      <div class="filters">
        <button class="filter-btn active" data-filter="all">全部 ({len(hits)})</button>
        <button class="filter-btn" data-filter="overseas">海外原型</button>
        <button class="filter-btn" data-filter="domestic">国内小游戏</button>
        <button class="filter-btn" data-filter="poki">Poki / CrazyGames</button>
        <button class="filter-btn" data-filter="steam">Steam 降维源</button>
      </div>
      <div class="hit-grid">
        {"".join(hit_cards)}
      </div>
    </section>

    <section id="candidates">
      <h2>🧪 组合式创新候选池（进入 Greenlight 立项评审前）</h2>
      <div class="cand-grid">
        {"".join(cand_cards)}
      </div>
    </section>

    <section id="skins">
      <h2>🎨 原创视觉皮囊库（Skin Bank）</h2>
      <div class="skin-grid">
        {"".join(skin_cards)}
      </div>
    </section>
  </div>

  <div class="modal" id="lightbox">
    <div class="modal-inner" id="modal-content"></div>
  </div>

  <script>
    const btns = document.querySelectorAll('.filter-btn');
    const cards = document.querySelectorAll('.hit-card');
    btns.forEach(btn => btn.addEventListener('click', () => {{
      btns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const f = btn.dataset.filter;
      cards.forEach(c => {{
        const reg = c.dataset.region || '';
        const plats = c.dataset.platforms || '';
        let show = true;
        if (f === 'overseas') show = reg === 'overseas';
        else if (f === 'domestic') show = reg === 'domestic' || plats.includes('douyin') || plats.includes('wechat');
        else if (f === 'poki') show = plats.includes('poki') || plats.includes('crazygames');
        else if (f === 'steam') show = plats.includes('steam');
        c.style.display = show ? '' : 'none';
      }});
    }}));

    const modal = document.getElementById('lightbox');
    const modalContent = document.getElementById('modal-content');
    function openModal(innerHtml) {{
      modalContent.innerHTML = '<button class="modal-close" id="close-modal">✕ 关闭</button>' + innerHtml;
      modal.classList.add('open');
      document.getElementById('close-modal').onclick = closeModal;
    }}
    function closeModal() {{
      modal.classList.remove('open');
      modalContent.innerHTML = '';
    }}
    modal.addEventListener('click', (e) => {{ if (e.target === modal) closeModal(); }});
    document.addEventListener('keydown', (e) => {{ if (e.key === 'Escape') closeModal(); }});

    document.querySelectorAll('.zoomable').forEach(img => {{
      img.addEventListener('click', () => openModal('<img src="' + img.src + '" alt="" />'));
    }});
    document.querySelectorAll('.btn-video[data-yt]').forEach(btn => {{
      btn.addEventListener('click', () => {{
        const id = btn.dataset.yt;
        openModal('<iframe src="https://www.youtube.com/embed/' + id + '?autoplay=1" allowfullscreen allow="autoplay; encrypted-media"></iframe>');
      }});
    }});
  </script>
</body>
</html>
"""


def main() -> int:
    parser = argparse.ArgumentParser(description="Build interactive HTML Scout & Platform Gap report.")
    parser.add_argument("--out", default=DEFAULT_OUT, help="Output HTML file path")
    args = parser.parse_args()

    out_abs = args.out if os.path.isabs(args.out) else os.path.join(ROOT_DIR, args.out)
    os.makedirs(os.path.dirname(out_abs), exist_ok=True)
    html_text = build_html(out_abs)
    with open(out_abs, "w", encoding="utf-8") as f:
        f.write(html_text)
    print(f"Generated interactive visual scout report: {out_abs} ({len(html_text):,} bytes)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
