#!/usr/bin/env python3
"""
GameSwarm Interactive Visual Scout & Platform Gap HTML Generator (`scripts/build_scout_html.py`)

Reads structured vault data (`library/index.json`, `library/platform_landscape.json`, `ops/ledger.json`,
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
LEDGER_PATH = os.path.join(ROOT_DIR, "ops", "ledger.json")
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


def evidence_html(note: str) -> str:
    """Only recognize HTTPS citations in the plain-text matrix notes."""
    return re.sub(
        r"\[([^\]\n]+)\]\((https://[^\s)]+)\)",
        r'<a target="_blank" rel="noopener" href="\2">\1 ↗</a>',
        html.escape(note),
    )


def render_audit(run: Dict, out_path: str, backlog: Dict) -> str:
    audit = run.get("platform_audit", {})
    spot = audit.get("spot_check", {})
    lead = backlog.get("top_recommendation", {})
    candidate = next((c for c in backlog.get("candidates", []) if c["id"] == lead.get("id")), None)
    esc = html.escape
    sections = []
    brief = audit.get("brief")
    if brief:
        sections.append(f"""
          <div class="lead">
            <span class="badge-green">{esc(brief['label'])}</span>
            <h2>{esc(brief['title'])}</h2>
            <p>{esc(brief['finding'])}</p>
            <a href="#comparisons">查看竞品对照 →</a>
          </div>""")
    if candidate:
        sections.append(f"""
          <div class="lead">
            <span class="badge-green">TOP 1 · {esc(candidate['id'])} · {candidate['scores']['total']}/30</span>
            <h2>{esc(candidate['working_title'])}</h2>
            <p>{esc(lead['reason'])}</p>
            <a href="#candidates">建议进入{esc(lead['next_step'])} →</a>
            <p class="muted">仍为候选，尚未批准开发。</p>
          </div>""")
    if spot:
        figures = []
        for img in spot["images"]:
            caption = esc(img["caption"])
            if img.get("url", "").startswith("https://"):
                caption = f'<a href="{esc(img["url"])}" target="_blank" rel="noopener">{caption} ↗</a>'
            figures.append(
                f'<figure><img class="zoomable" src="{esc(rel_from_report(img["path"], out_path))}" '
                f'alt="{esc(img["caption"])}"><figcaption>{caption}</figcaption></figure>'
            )
        sections.append(f"""
          <div class="spot">
            <a href="{esc(spot['source'])}" target="_blank" rel="noopener">{esc(spot['title'])} ↗</a>
            <div class="pair">{"".join(figures)}</div>
            <p>{esc(spot['observation'])}</p>
          </div>""")
    return '<section class="audit">' + "".join(sections) + '</section>' if sections else ""


def render_comparisons(run: Dict, out_path: str) -> str:
    source = run.get("sample_log")
    if not source:
        return ""
    data = load_json(os.path.join(ROOT_DIR, source), {})
    figures = []
    for img in data.get("competitive_images", []):
        caption = html.escape(img["caption"])
        path = html.escape(rel_from_report(img["path"], out_path))
        figures.append(
            f'<figure><img class="zoomable" src="{path}" alt="{caption}" loading="lazy">'
            f'<figcaption><a href="{html.escape(img["url"])}" target="_blank" rel="noopener">'
            f'{caption} ↗</a></figcaption></figure>'
        )
    if not figures:
        return ""
    return ('<section id="comparisons"><h2>竞品对照</h2><p class="sec-note">'
            + html.escape(data.get("provenance", "")) + '</p><div class="pair comparisons">'
            + "".join(figures) + '</div></section>')


def render_dedup(run: Dict, out_path: str, hits: List[Dict]) -> str:
    if not run:
        return ""
    titles = {h["id"]: h["title"] for h in hits}
    rows = []
    for hid in run.get("accepted_hits", []):
        score = run.get("accepted_scores", {}).get(hid)
        rows.append((titles.get(hid, hid), "新收录", hid, f"{score:.3f}" if score is not None else "—"))
    for key, label in [("merged_variants", "合并变体"), ("rejected", "拦截"), ("screened", "观察，暂缓")]:
        for item in run.get(key, []):
            rows.append((item["title"], label, item.get("hit_id") or "—", f'{item["score"]:.3f}'))
    audit = load_json(os.path.join(ROOT_DIR, run.get("dedup_log", "")), {})
    reasons = {r["title"]: r["reason"] for r in audit.get("results", []) if r.get("reason")}
    review = {r["title"]: r for r in audit.get("results", []) if "rolling" in r}

    def title_link(name):
        url = next(iter(review.get(name, {}).get("sources", [])), "")
        if isinstance(url, str) and url.startswith("https://"):
            return f'<a target="_blank" rel="noopener" href="{html.escape(url)}">{html.escape(name)} ↗</a>'
        return html.escape(name)

    def score_cell(name, score):
        if name in review:
            score = f'{review[name]["baseline"]["top_score"]:.3f} → {score}'
        return f'<td>{score}</td>'

    body = "".join(
        f'<tr><td>{title_link(name)}</td><td>{label}</td><td>{html.escape(hid)}</td>{score_cell(name, score)}'
        + (f'<td>{html.escape(reasons.get(name, ""))}</td>' if reasons else "") + '</tr>'
        for name, label, hid, score in rows
    )
    report = html.escape(rel_from_report(run["report"], out_path))
    return f"""
    <section id="decisions">
      <h2>判重记录</h2>
      <p class="sec-note">本轮共核查 {len(rows)} 项。{html.escape(run.get("dedup_note", "补图沿用已有档案，未重复入库。"))}
        <a href="{report}">查阅原始评分、信源及判重依据 ↗</a></p>
      <div class="table-wrap"><table>
        <thead><tr><th>样本</th><th>处置</th><th>对应档案</th><th>{'基线 → 滚动' if review else '最高相似度'}</th>{'<th>依据</th>' if reasons else ''}</tr></thead>
        <tbody>{body}</tbody>
      </table></div>
    </section>"""


def build_html(out_path: str) -> str:
    index = load_json(INDEX_PATH, {"mechanics": [], "hits": []})
    landscape = load_json(LANDSCAPE_PATH, {})
    backlog = load_json(BACKLOG_PATH, {"candidates": []})
    skins = parse_skin_bank(SKIN_BANK_PATH)
    runs = load_json(LEDGER_PATH, {}).get("scout_runs", [])
    run = next((r for r in runs if r["id"] == os.path.splitext(os.path.basename(out_path))[0]), {})
    sampling_note = run.get("platform_audit", {}).get("sampling_note", "")

    hits = index.get("hits", [])
    mechs = index.get("mechanics", [])
    mech_map = {m["id"]: m for m in mechs}
    # A specialist run has its own shortlist. Keep the HQ-wide recommendation intact.
    focus = run.get("focus", {})
    observations = focus.get("observations", [])
    comparison_html = render_comparisons(run, out_path)
    excluded = set(run.get("platform_audit", {}).get("unscored_platforms", []))
    heading = html.escape(focus.get("title", "爆款侦察与平台空缺"))
    opportunities = landscape.get("top_whitespace_opportunities", [])
    variant_cards = []
    if focus:
        # An updated parent keeps its own media. Show only variants from this run.
        parents = {h["id"]: h for h in hits}
        for item in run.get("merged_variants", []):
            parent = parents.get(item["hit_id"], {})
            media = parent.get("media", {}).get("variant_media", {}).get(item["title"])
            if media:
                variant_cards.append({
                    **parent, "media": media, "title": item["title"],
                    "parent_title": parent["title"], "variants": [],
                    "core_loop_fingerprint": item.get("detail", parent["core_loop_fingerprint"]),
                    "juice_hooks": item.get("juice_hooks", []), "tension_hooks": item.get("tension_hooks", []),
                    "platforms": item.get("platforms", []), "region_origin": "variant",
                })
        hits = [h for h in hits if h["id"] in run["accepted_hits"]]
        mechs = [m for m in mechs if m["id"] in focus.get("matrix_mechanics", run["new_mechanics"])]
        skins = [s for s in skins if s["id"] in run["new_skins"]]
        candidates = {c["id"]: c for c in backlog["candidates"]}
        backlog = {"candidates": [candidates[cid] for cid in run["backlog_candidates"]],
                   "top_recommendation": focus.get("recommendation", {})}
        if "opportunity_ranks" in focus:
            opportunities = [o for o in opportunities if o["rank"] in focus["opportunity_ranks"]]
        else:
            opportunities = [o for o in opportunities if set(o["mechanics"]).intersection(run["new_mechanics"])]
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
            if sat == "WHITE_SPACE" and p not in excluded:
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
            if p in excluded:
                cls, label_cn = "sat-unknown", "观察 · 不计分"
            note = cell.get("evidence_note", "")
            examples = " · ".join(cell.get("top_existing_examples", []))
            tip = note.split(" [")[0] or "暂无记录"
            subject = f"{mid} · {platform_labels.get(p, p)} · {label_cn}"
            proof_links = "".join(
                f'<a href="{html.escape(rel_from_report(path, out_path))}" target="_blank" rel="noopener">'
                f'证据截图 {i} ↗</a>'
                for i, path in enumerate(cell.get("evidence_screenshots", []), 1)
            )
            cells.append(
                f'<td class="sat-cell {cls}"><button class="evidence" title="{html.escape(tip)}" '
                f'aria-label="{html.escape(subject)}，查看依据" aria-haspopup="dialog">'
                f'<span class="sat-pill">{label_cn}</span>'
                f'<span class="sat-sub">{html.escape(examples or ("低置信 · 待复核" if "低置信" in note else "未见同构样本"))}</span></button>'
                f'<template><div class="proof"><h3>{html.escape(subject)}</h3>'
                f'<strong>{html.escape(m.get("name", ""))}</strong><p>{html.escape(examples)}</p>'
                f'<div>{evidence_html(note)}</div>{proof_links}</div></template></td>'
            )
        fit = focus.get("matrix_notes", {}).get(mid, "")
        fit_html = f'<div class="matrix-note">{html.escape(fit)}</div>' if fit else ""
        heatmap_rows.append(
            f'<tr id="{html.escape(mid)}">'
            f'<td class="mech-col"><strong>{html.escape(mid)}</strong><div class="mech-name">{html.escape(m.get("name", ""))}</div>{fit_html}</td>'
            f'{"".join(cells)}'
            f'<td class="ws-score"><strong>{ws_count}/{len(set(platforms) - excluded)}</strong></td>'
            f"</tr>"
        )

    # Top White-Space Opportunity callouts
    ws_cards = []
    visible_ids = {m["id"] for m in mechs}
    mech_links = {mid: "#" + mid if mid in visible_ids else rel_from_report(m["file"], out_path)
                  for mid, m in mech_map.items()}
    for rank, opp in enumerate(opportunities, 1):
        ws_cards.append(
            f"""
        <div class="opp-card">
          <div class="opp-head">
            <span class="badge-green">机会 {rank if focus else opp["rank"]:02}</span>
            <span class="opp-mechs">{" · ".join(f'<a href="{html.escape(mech_links[mid])}">{html.escape(mid)}</a>' for mid in opp.get("mechanics", []))}</span>
          </div>
          <h3>{html.escape(opp.get("title", ""))}</h3>
          <p>{html.escape(opp.get("thesis", ""))}</p>
          <p class="trap">{html.escape(opp.get("avoid_trap", ""))}</p>
          <div class="opp-platforms">{html.escape(" · ".join(platform_labels.get(p, p) for p in opp.get("target_platforms", [])))}</div>
        </div>"""
        )

    # Rich Visual Hit Cards
    hit_cards = []
    for h in hits + variant_cards:
        hid = h["id"]
        parent = h.get("parent_title")
        card_id = f"{hid}-variant-{len(hit_cards)}" if parent else hid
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
                f'<img class="thumb zoomable" src="{html.escape(s)}" alt="{html.escape(h["title"])} · 图 {n}" loading="lazy" />'
                for n, s in enumerate(screenshots[:4], 1)
            )
            thumbs_html = f'<div class="thumb-strip">{imgs}</div>'

        actions = []
        if playable_url:
            label = "在线试玩" if any(p in h["platforms"] for p in ("poki", "playgama", "crazygames", "web")) else "原站 / 商店"
            label = html.escape(media.get("playable_label", label))
            actions.append(
                f'<a class="btn btn-play" href="{html.escape(playable_url)}" target="_blank" rel="noopener">{label} ↗</a>'
            )
        if video_url:
            if yt_id:
                actions.append(
                    f'<button class="btn btn-video" data-yt="{html.escape(yt_id)}" data-title="{html.escape(h["title"])}">▶ 页内播放</button>'
                )
            actions.append(
                f'<a class="btn btn-video" href="{html.escape(video_url)}" target="_blank" rel="noopener">演示原片 ↗</a>'
            )
        if parent:
            path = html.escape(rel_from_report(h["file"], out_path))
            actions.append(f'<a class="btn btn-ghost" href="{path}">并入 {hid} · {html.escape(parent)} ↗</a>')
        for src in media.get("sources", []):
            s_url = src.get("url", "")
            s_lbl = src.get("label", "信源")
            if s_url:
                actions.append(
                    f'<a class="btn btn-ghost" href="{html.escape(s_url)}" target="_blank" rel="noopener">{html.escape(s_lbl)} ↗</a>'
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
            if len(h["variants"]) > 2:
                variants_html = (f'<details class="variants"><summary>查看 {len(h["variants"])} 项合并变体</summary>'
                                 f'<ul>{v_items}</ul></details>')
            else:
                variants_html = f'<div class="variants"><strong>已合并微创新变体</strong><ul>{v_items}</ul></div>'

        region = h.get("region_origin", "global")
        data_plats = " ".join(h.get("platforms", []))
        hit_cards.append(
            f"""
        <article class="hit-card" id="{html.escape(card_id)}" data-region="{html.escape(region)}" data-platforms="{html.escape(data_plats)}">
          <div class="hit-media">
            {hero_html}
            <div class="hit-id-tag">{html.escape(hid)} · {"合并变体" if parent else html.escape(region.upper())}</div>
            {thumbs_html}
          </div>
          <div class="hit-body">
            <div class="chip-row">{mech_badges}{plat_badges}</div>
            <h3>{html.escape(h["title"])}</h3>
            <p class="loop">{html.escape(h.get("core_loop_fingerprint", ""))}</p>
            <div class="two-col">
              <div>
                <div class="mini-head juice">爽点</div>
                <ul>{juice_list}</ul>
              </div>
              <div>
                <div class="mini-head tension">卡点</div>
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
    for rank, c in enumerate(backlog.get("candidates", []), 1):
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
        <div class="cand-card" id="{html.escape(c["id"])}">
          <div class="cand-top">
            <span class="chip chip-mech">#{rank} · {html.escape(c.get("id", ""))}</span>
            <span class="score-pill">总分 {total}/{max_total} · 空缺分 {ws_val}</span>
          </div>
          <h3>{html.escape(c.get("working_title", ""))}</h3>
          <div class="formula">
            <span><strong>A:</strong> {html.escape(formula.get("mechanic_a", ""))}</span>
            <span><strong>+ B:</strong> {html.escape(formula.get("mechanic_b", ""))}</span>
            <span><strong>+ 皮:</strong> {html.escape(formula.get("skin", ""))}</span>
          </div>
          <small>易懂 {scores.get("clarity_3s", "-")} · 爽感 {scores.get("juice_ceiling", "-")} · 独创 {scores.get("anti_clone_distance", "-")} · H5 {scores.get("h5_procedural_fit", "-")} · 平台 {scores.get("crazygames_fit", "-")} · 空缺 {ws_val}</small>
          <p>{html.escape(c.get("pitch", ""))}</p>
          <p class="anti-clone">{html.escape(c.get("anti_clone_notes", ""))}</p>
          <div class="action-row">{pitch_btn}</div>
        </div>"""
        )

    if observations:
        cand_cards = [
            f'<article class="cand-card"><h3>{html.escape(o["title"])}</h3>'
            f'<p>{html.escape(o["text"])}</p></article>' for o in observations
        ]
    candidate_section = f"""
    <section id="candidates">
      <h2>{"机制互补与 H5 降维观察" if observations else "候选排名"}</h2>
      <p class="sec-note">{"供 HQ 筛选。以下为设计假设与性能目标，尚未立项或实测。" if observations else "保留初筛五项评分，补入平台空缺度，每项 5 分。同分优先考虑 H5 实现。竞品重合风险以本次复核说明为准。"}</p>
      <div class="cand-grid">
        {"".join(cand_cards)}
      </div>
    </section>"""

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

    updated = html.escape(run["date"] if focus else landscape.get("updated_at") or datetime.date.today().isoformat())
    plat_headers = "".join(f"<th>{html.escape(platform_labels.get(p, p))}</th>" for p in platforms)

    return f"""<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>GameSwarm {heading}可视化报告</title>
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
    a {{ color: var(--accent); text-underline-offset: 3px; }}
    button {{ font: inherit; }}
    :focus-visible {{ outline: 2px solid var(--amber); outline-offset: 2px; }}
    nav {{ display: flex; flex-wrap: wrap; gap: 10px 24px; margin: 0 0 18px; font-size: 0.9rem; }}
    nav a {{ text-decoration: none; }}
    .audit {{ display: grid; grid-template-columns: 1fr 1.3fr; gap: 24px; align-items: center;
      padding: 22px; border-radius: 16px; background: linear-gradient(120deg,#0d2e35,#111b2e 70%); border: 1px solid var(--border); margin-bottom: 28px; }}
    .audit h2 {{ margin: 12px 0 0; font-size: 1.55rem; }}
    .audit p {{ color: #d1ddeb; margin: 10px 0; }}
    .audit .muted, .spot p, figcaption {{ color: #aabbd1; font-size: .85rem; margin-bottom: 0; }}
    .pair {{ display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 10px; }}
    figure {{ margin: 0; }}
    .pair img {{ width: 100%; max-height: 320px; object-fit: contain; display: block; border-radius: 8px; cursor: zoom-in; }}
    .comparisons {{ grid-template-columns: repeat(auto-fit,minmax(min(100%,220px),1fr)); gap: 16px; }}
    .comparisons img {{ height: 215px; background: #090f1d; }}
    #decisions table {{ min-width: 690px; }}
    #decisions th:nth-child(5), #decisions td:nth-child(5) {{ min-width: 250px; }}
    #decisions td:nth-child(4) {{ white-space: nowrap; }}
    figcaption {{ margin-top: 5px; }}
    .lead, .spot, figure {{ min-width: 0; }}
    section {{ margin-bottom: 44px; }}
    h2 {{ font-size: 1.35rem; margin: 0 0 14px; display: flex; align-items: center; gap: 8px; }}
    .sec-note {{ color: var(--muted); font-size: 0.9rem; margin: -6px 0 16px; }}
    /* Heatmap */
    .table-wrap {{ overflow-x: auto; background: var(--surface); border: 1px solid var(--border); border-radius: 14px; }}
    table {{ width: 100%; border-collapse: collapse; font-size: 0.86rem; }}
    th, td {{ padding: 10px 12px; border-bottom: 1px solid var(--border); text-align: left; vertical-align: top; }}
    th {{ background: var(--surface2); color: var(--muted); font-weight: 600; white-space: nowrap; }}
    .mech-col, #whitespace th:first-child {{ width: 190px; min-width: 160px; position: sticky; left: 0; background: var(--surface2); }}
    .mech-name {{ color: var(--muted); font-size: 0.8rem; }}
    .matrix-note {{ color: var(--accent); font-size: .78rem; margin-top: 4px; }}
    .sat-cell {{ width: 16%; min-width: 142px; padding: 0; }}
    .evidence {{ display: block; padding: 10px; width: 100%; border: 0; background: transparent; text-align: left; cursor: pointer; -webkit-tap-highlight-color: transparent; }}
    .evidence:hover, .evidence:focus-visible {{ background: var(--surface2); }}
    .sat-pill::after {{ content: " ＋"; }}
    .proof {{ width: min(480px, 82vw); font-size: .95rem; line-height: 1.75; padding: 16px; }}
    .proof a {{ display: inline-block; padding: 4px 5px; }}
    .proof p {{ color: #c5d2e0; }}
    .sat-pill {{ display: inline-block; padding: 2px 8px; border-radius: 999px; font-size: 0.73rem; font-weight: 700; }}
    .sat-white .sat-pill {{ background: rgba(52, 211, 153, 0.18); color: var(--green); border: 1px solid rgba(52, 211, 153, 0.4); }}
    .sat-emerging .sat-pill {{ background: rgba(251, 191, 36, 0.16); color: var(--amber); border: 1px solid rgba(251, 191, 36, 0.35); }}
    .sat-saturated .sat-pill {{ background: rgba(251, 113, 133, 0.15); color: var(--rose); border: 1px solid rgba(251, 113, 133, 0.35); }}
    .sat-unknown .sat-pill {{ background: rgba(148, 163, 184, 0.15); color: var(--muted); }}
    .sat-sub {{ display: block; font-size: 0.78rem; color: #abbdd2; margin-top: 6px; overflow-wrap: anywhere; }}
    .ws-score {{ text-align: center; color: var(--green); font-size: 0.95rem; }}
    /* Opp cards */
    .opp-grid {{ display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr)); gap: 14px; margin-bottom: 20px; }}
    @media (min-width: 1000px) {{ .opp-grid:has(> :nth-child(6):last-child) {{ grid-template-columns: repeat(3, 1fr); }} }}
    .opp-card {{ display: flex; flex-direction: column; background: var(--surface); border: 1px solid var(--border); border-radius: 14px; padding: 16px; }}
    .opp-card .trap {{ margin-top: auto; color: #f5d192; }}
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
    .hit-media {{ position: relative; display: grid; grid-template-columns: 1fr 1.15fr; gap: 10px; padding: 12px; background: #090f1d; }}
    .hit-cover {{ width: 100%; height: 200px; object-fit: contain; display: block; cursor: zoom-in; }}
    .hit-cover.placeholder {{ display: flex; flex-direction: column; align-items: center; justify-content: center; color: var(--muted); background: linear-gradient(135deg, #16233d, #0d1629); cursor: default; }}
    .hit-cover.placeholder span {{ font-size: 1.8rem; font-weight: 800; color: var(--accent); }}
    .hit-id-tag {{ position: absolute; top: 10px; left: 10px; background: rgba(7, 13, 26, 0.82); backdrop-filter: blur(6px); padding: 3px 9px; border-radius: 8px; font-size: 0.74rem; font-weight: 700; border: 1px solid rgba(255,255,255,0.12); }}
    .thumb-strip {{ display: flex; gap: 6px; min-width: 0; }}
    .thumb {{ flex: 1; min-width: 0; width: 100%; height: 200px; object-fit: contain; cursor: zoom-in; }}
    .thumb-strip.wide {{ flex-direction: column; }}
    .wide .thumb {{ height: 0; min-height: 0; }}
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
    .variants summary {{ cursor: pointer; font-weight: 700; }}
    .action-row {{ margin-top: auto; display: flex; flex-wrap: wrap; gap: 8px; padding-top: 8px; }}
    .btn {{ display: inline-flex; align-items: center; gap: 5px; padding: 7px 12px; border-radius: 9px; text-decoration: none; font-size: 0.8rem; font-weight: 700; cursor: pointer; border: none; }}
    .btn-play {{ background: var(--accent); color: #041220; }}
    .btn-video {{ background: rgba(167, 139, 250, 0.2); color: #ddd6fe; border: 1px solid rgba(167, 139, 250, 0.45); }}
    .btn-ghost {{ width: 100%; color: #b4c7df; font-weight: 400; padding: 2px 0; }}
    /* Candidates & Skins */
    .cand-grid {{ display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 340px), 1fr)); gap: 16px; }}
    .cand-card p {{ margin: 5px 0; }}
    .cand-card small {{ color: #b8c8dd; }}
    .cand-card, .skin-card {{ background: var(--surface); border: 1px solid var(--border); border-radius: 14px; padding: 16px; display: flex; flex-direction: column; }}
    .cand-top {{ display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; }}
    .score-pill {{ font-size: 0.78rem; font-weight: 700; color: var(--green); background: rgba(52, 211, 153, 0.14); padding: 3px 9px; border-radius: 999px; }}
    .formula {{ display: flex; flex-direction: column; gap: 2px; font-size: 0.8rem; color: var(--accent); background: var(--surface2); padding: 8px 10px; border-radius: 9px; margin-bottom: 10px; }}
    .anti-clone {{ font-size: 0.82rem; color: var(--muted); }}
    .skin-grid {{ display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 14px; }}
    .skin-card h4 {{ margin: 0 0 6px; font-size: 0.98rem; }}
    .skin-card p {{ margin: 0 0 6px; font-size: 0.82rem; color: #cbd5e1; }}
    /* Modal */
    dialog {{ color: var(--text); background: var(--surface); padding: 10px; border: 1px solid var(--border); border-radius: 12px; }}
    dialog::backdrop {{ background: rgba(0,0,0,.85); }}
    dialog img {{ max-width: 86vw; max-height: 76vh; display: block; }}
    dialog iframe {{ width: min(900px, 86vw); aspect-ratio: 16/9; border: 0; display: block; margin-bottom: 10px; }}
    .modal-close {{ display: block; margin: 0 0 6px auto; width: auto; padding: 5px 12px; background: var(--surface2); color: var(--text); }}
    @media (max-width: 840px) {{ .audit {{ grid-template-columns: 1fr; gap: 16px; }} }}
    @media (max-width: 640px) {{
      .wrap {{ padding: 16px 12px 50px; }}
      .audit {{ padding: 14px; }}
      h1 {{ font-size: clamp(1rem, 5vw, 1.4rem); text-wrap: balance; }}
      nav {{ gap: 8px 12px; font-size: .78rem; }}
      .lead h2 {{ text-wrap: balance; }}
      h2, .audit h2 {{ font-size: 1.18rem; }}
      .hit-grid, .two-col {{ grid-template-columns: 1fr; }}
      .comparisons {{ grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }}
      .comparisons img {{ height: 155px; }}
      .hit-cover, .thumb {{ height: 156px; }}
      .kpi-row {{ display: grid; grid-template-columns: repeat(4, 1fr); gap: 5px; width: 100%; }}
      .kpi {{ min-width: 0; padding: 6px; }}
      .kpi .lbl {{ font-size: .69rem; }}
      .mech-col, #whitespace th:first-child {{ min-width: 104px; max-width: 110px; padding: 8px; }}
      .mech-name {{ font-size: .72rem; overflow-wrap: anywhere; }}
    }}
  </style>
</head>
<body>
  <div class="wrap">
    <header>
      <div>
        <h1>GameSwarm · {heading}</h1>
        <p class="subtitle">{updated} 调研快照 · {len(platforms)} 个目标平台 · {len(ws_cards)} 个优先机会</p>
      </div>
      <div class="kpi-row">
        <div class="kpi"><div class="num">{len(hits)}</div><div class="lbl">{'新增爆款档案' if variant_cards else '去重爆款档案'}</div></div>
        <div class="kpi"><div class="num">{len(mechs)}</div><div class="lbl">{'对照机制' if focus.get('matrix_mechanics') else '原子机制卡'}</div></div>
        <div class="kpi"><div class="num">{len(skins)}</div><div class="lbl">原创视觉皮囊</div></div>
        <div class="kpi"><div class="num">{run["candidate_count"] if observations else len(backlog.get("candidates", []))}</div><div class="lbl">{"判重样本" if observations else "组合立项候选"}</div></div>
      </div>
    </header>

    <nav aria-label="报告目录">
      <a href="#whitespace">平台空缺</a><a href="#candidates">{"降维观察" if observations else "候选排名"}</a>
      {'<a href="#comparisons">竞品对照</a>' if comparison_html else ''}
      <a href="#hits">实机与视频</a><a href="#skins">视觉主题</a>
      {'<a href="#decisions">判重记录</a>' if run else ''}
      {f'<a href="{html.escape(rel_from_report(run["report"], out_path))}">完整调研与信源 ↗</a>' if focus else ''}
    </nav>
    {render_audit(run, out_path, backlog)}
    <section id="whitespace">
      <h2>优先机会</h2>
      <div class="opp-grid">
        {"".join(ws_cards) if ws_cards else '<div class="opp-card"><h3>等待平台空缺数据填充</h3><p>运行平台空缺侦察后将在此展示高价值切入点。</p></div>'}
      </div>
      <h2>{html.escape(focus.get("matrix_title", "平台空缺矩阵"))}</h2>
      <p class="sec-note">点格子查看证据与原站。绿色表示样本中未核实完整机制，黄色表示已有少量作品或近邻，红色表示相近玩法反复出现。票数、启动量和下载档各自独立。</p>
      <p class="sec-note">{html.escape(sampling_note)}</p>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>原子机制</th>
              {plat_headers}
              <th>样本空缺</th>
            </tr>
          </thead>
          <tbody>
            {"".join(heatmap_rows)}
          </tbody>
        </table>
      </div>
    </section>

    <section id="hits">
      <h2>实机与视频</h2>
      {f'<p class="sec-note">本轮新增 {len(hits)} 档，合并 {len(run["merged_variants"])} 项变体，其中 {len(variant_cards)} 项另附图组。试玩版本见按钮，商店截图与网页原型可能不同。</p>' if variant_cards else ''}
      <p class="sec-note">点图放大。视频与原站需联网，页内播放受限时请点“演示原片”。图片仅供调研，商店版本与玩法变体的差异见各图来源。</p>
      <div class="filters" {'style="display:none"' if focus else ''}>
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

    {comparison_html}
    {'' if observations else candidate_section}

    <section id="skins">
      <h2>原创视觉主题</h2>
      <div class="skin-grid">
        {"".join(skin_cards)}
      </div>
    </section>
    {render_dedup(run, out_path, hits)}
    {candidate_section if observations else ''}
  </div>

  <dialog id="lightbox" aria-label="调研详情">
    <button class="btn btn-ghost modal-close" id="close-modal" autofocus>✕ 关闭</button>
    <div id="modal-content"></div>
  </dialog>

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
        else if (f === 'domestic') show = reg === 'domestic';
        else if (f === 'poki') show = plats.includes('poki') || plats.includes('crazygames');
        else if (f === 'steam') show = plats.includes('steam');
        c.style.display = show ? '' : 'none';
      }});
    }}));

    const modal = document.getElementById('lightbox');
    const modalContent = document.getElementById('modal-content');
    function openModal(...items) {{
      modalContent.replaceChildren(...items);
      modal.showModal();
    }}
    document.getElementById('close-modal').onclick = () => modal.close();
    modal.addEventListener('close', () => {{
      if (!modal.open) modalContent.replaceChildren();
    }});
    modal.addEventListener('click', (e) => {{ if (e.target === modal) modal.close(); }});
    document.querySelectorAll('.evidence').forEach(btn => {{
      btn.onclick = () => openModal(btn.nextElementSibling.content.cloneNode(true));
    }});

    document.querySelectorAll('.zoomable').forEach(img => {{
      if (img.classList.contains('thumb')) {{
        const orient = () => img.parentElement.classList.toggle('wide', img.naturalWidth > img.naturalHeight);
        if (img.complete) orient();
        else img.addEventListener('load', orient, {{once:true}});
      }}
      img.tabIndex = 0;
      img.setAttribute('role', 'button');
      img.onkeydown = e => {{
        if (e.key === 'Enter' || e.key === ' ') {{ e.preventDefault(); img.click(); }}
      }};
      img.onclick = () => {{
        const photo = new Image();
        photo.src = img.src;
        photo.alt = img.alt;
        openModal(photo);
      }};
    }});
    document.querySelectorAll('.btn-video[data-yt]').forEach(btn => {{
      btn.addEventListener('click', () => {{
        const player = document.createElement('iframe');
        player.src = 'https://www.youtube.com/embed/' + btn.dataset.yt + '?autoplay=1';
        player.title = btn.dataset.title;
        player.allow = 'autoplay; encrypted-media; fullscreen';
        openModal(player, btn.nextElementSibling.cloneNode(true));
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
    html_text = "\n".join(line.rstrip() for line in build_html(out_abs).splitlines()) + "\n"
    with open(out_abs, "w", encoding="utf-8") as f:
        f.write(html_text)
    print(f"Generated interactive visual scout report: {out_abs} ({len(html_text.encode('utf-8')):,} bytes)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
