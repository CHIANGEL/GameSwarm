#!/usr/bin/env python3
"""
GameSwarm Interactive Greenlight Pitch Deck Generator (`scripts/build_pitch_html.py`)

Renders `ideation/pitches/<slug>/pitch.json` + generated concept art (`assets/*.png`)
into a studio-grade interactive HTML Greenlight Pitch Deck (`pitch.html`) for boss review.

Usage:
  python3 scripts/build_pitch_html.py ideation/pitches/<slug>
"""

import argparse
import html
import json
import os
import sys
from typing import Dict, List


def esc(v) -> str:
    return html.escape(str(v or ""))


def render_pitch_html(pitch_dir: str) -> str:
    with open(os.path.join(pitch_dir, "pitch.json"), "r", encoding="utf-8") as f:
        p: Dict = json.load(f)

    status = p.get("greenlight_status", "PENDING_REVIEW")
    status_cls = {
        "APPROVED": "st-approved",
        "REVISE": "st-revise",
        "KILLED": "st-killed",
    }.get(status, "st-pending")

    scores = p.get("scores", {})
    score_items = [
        ("目标平台空缺", scores.get("platform_whitespace", "-")),
        ("3秒易懂度", scores.get("clarity_3s", "-")),
        ("解压爽感上限", scores.get("juice_ceiling", "-")),
        ("防抄袭距离", scores.get("anti_clone_distance", "-")),
        ("H5程序化友好", scores.get("h5_procedural_fit", "-")),
        ("海外变现适配", scores.get("crazygames_fit", "-")),
    ]
    score_pills = "".join(
        f'<div class="sc-item"><div class="sc-val">{esc(val)}<span>/5</span></div><div class="sc-lbl">{esc(lbl)}</div></div>'
        for lbl, val in score_items
    )

    assets = p.get("assets", {})
    hero_img = assets.get("key_art", "assets/key_art.png")
    gallery_cards = []
    for key, title, desc in [
        ("key_art", "平台主视觉封面 (16:9 Key Art)", "用于 CrazyGames / Poki / itch.io 列表缩略图与首屏点击率测试"),
        ("mockup_gameplay", "核心对局实机概念图 (Gameplay Mockup)", "展示棋盘布局、HUD、核心爽感反馈瞬间与手势引导"),
        ("asset_sheet", "核心元件与色板规范表 (Asset & Palette Sheet)", "指导程序化 Canvas / Three.js 保持高统一美术质感"),
    ]:
        rel = assets.get(key, "")
        if rel and os.path.isfile(os.path.join(pitch_dir, rel)):
            gallery_cards.append(
                f"""
            <figure class="art-card">
              <img class="zoomable" src="{esc(rel)}" alt="{esc(title)}" />
              <figcaption>
                <strong>{esc(title)}</strong>
                <span>{esc(desc)}</span>
              </figcaption>
            </figure>"""
            )

    swatches = "".join(
        f'<div class="swatch"><span class="dot" style="background:{esc(c.get("hex", "#fff"))}"></span>'
        f'<div><strong>{esc(c.get("name", ""))}</strong><small>{esc(c.get("role", ""))} · {esc(c.get("hex", ""))}</small></div></div>'
        for c in p.get("visual_direction", {}).get("palette", [])
    )

    ws = p.get("whitespace_thesis", {})
    ws_rows = "".join(
        f"<tr><td><strong>{esc(r.get('platform', ''))}</strong></td>"
        f"<td><span class='sat-tag'>{esc(r.get('status', ''))}</span></td>"
        f"<td>{esc(r.get('existing', ''))}</td>"
        f"<td>{esc(r.get('our_edge', ''))}</td></tr>"
        for r in ws.get("platform_comparison", [])
    )

    formula = p.get("formula", {})
    diffs = "".join(f"<li>{esc(d)}</li>" for d in p.get("anti_clone_diffs", []))

    storyboard = "".join(
        f"""
        <div class="sb-step">
          <div class="sb-time">{esc(s.get("time", ""))}</div>
          <div class="sb-title">{esc(s.get("stage", ""))}</div>
          <p>{esc(s.get("player_action", ""))}</p>
          <div class="sb-juice">⚡ {esc(s.get("feedback", ""))}</div>
        </div>"""
        for s in p.get("storyboard_30s", [])
    )

    level_rows = "".join(
        f"<tr><td><strong>{esc(l.get('range', ''))}</strong></td><td>{esc(l.get('goal', ''))}</td>"
        f"<td>{esc(l.get('new_twist', ''))}</td><td>{esc(l.get('target_clear_rate', ''))}</td></tr>"
        for l in p.get("economy_and_split", {}).get("level_pacing", [])
    )

    monetization_rows = "".join(
        f"<tr><td><strong>{esc(m.get('channel_or_hook', ''))}</strong></td><td>{esc(m.get('trigger', ''))}</td>"
        f"<td>{esc(m.get('guardrail', ''))}</td><td>{esc(m.get('expected_impact', ''))}</td></tr>"
        for m in p.get("economy_and_split", {}).get("monetization_split", [])
    )

    budget_rows = "".join(
        f"<tr><td><strong>{esc(b.get('module', ''))}</strong></td><td>{esc(b.get('owner', ''))}</td>"
        f"<td>{esc(b.get('estimate', ''))}</td><td>{esc(b.get('risk_and_mitigation', ''))}</td></tr>"
        for b in p.get("economy_and_split", {}).get("dev_cost_split", [])
    )

    questions = "".join(f"<li>{esc(q)}</li>" for q in p.get("greenlight_questions", []))

    return f"""<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Greenlight 立项书 · {esc(p.get("working_title", ""))}</title>
  <style>
    :root {{
      --bg: #070d1a; --surface: #111b2e; --surface2: #17243d; --border: #253654;
      --text: #f1f5f9; --muted: #94a3b8; --accent: #38bdf8; --green: #34d399;
      --amber: #fbbf24; --rose: #fb7185;
    }}
    * {{ box-sizing: border-box; }}
    body {{ margin: 0; font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: var(--bg); color: var(--text); line-height: 1.6; }}
    .wrap {{ max-width: 1200px; margin: 0 auto; padding: 24px 20px 80px; }}
    .hero {{ display: grid; grid-template-columns: 1.15fr 1fr; gap: 24px; background: var(--surface); border: 1px solid var(--border); border-radius: 20px; overflow: hidden; margin-bottom: 32px; }}
    .hero-art {{ position: relative; min-height: 300px; background: #09101f; }}
    .hero-art img {{ width: 100%; height: 100%; object-fit: cover; display: block; cursor: zoom-in; }}
    .hero-info {{ padding: 26px 26px 24px 4px; display: flex; flex-direction: column; justify-content: center; }}
    .top-badges {{ display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 12px; }}
    .pill {{ padding: 4px 10px; border-radius: 999px; font-size: 0.76rem; font-weight: 800; letter-spacing: 0.03em; }}
    .st-pending {{ background: rgba(251, 191, 36, 0.2); color: var(--amber); border: 1px solid rgba(251, 191, 36, 0.45); }}
    .st-approved {{ background: rgba(52, 211, 153, 0.2); color: var(--green); border: 1px solid rgba(52, 211, 153, 0.45); }}
    .st-revise {{ background: rgba(56, 189, 248, 0.2); color: var(--accent); }}
    .st-killed {{ background: rgba(251, 113, 133, 0.2); color: var(--rose); }}
    .pill-slug {{ background: var(--surface2); color: var(--accent); }}
    h1 {{ margin: 0 0 10px; font-size: 1.85rem; line-height: 1.2; }}
    .pitch-lead {{ margin: 0 0 18px; color: #cbd5e1; font-size: 0.96rem; }}
    .score-grid {{ display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }}
    .sc-item {{ background: var(--surface2); border: 1px solid var(--border); border-radius: 10px; padding: 8px 10px; text-align: center; }}
    .sc-val {{ font-size: 1.15rem; font-weight: 800; color: var(--green); }}
    .sc-val span {{ font-size: 0.75rem; color: var(--muted); }}
    .sc-lbl {{ font-size: 0.73rem; color: var(--muted); }}
    section {{ margin-bottom: 36px; }}
    h2 {{ font-size: 1.32rem; margin: 0 0 14px; border-left: 4px solid var(--accent); padding-left: 12px; }}
    .card {{ background: var(--surface); border: 1px solid var(--border); border-radius: 16px; padding: 20px; }}
    .formula-box {{ display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; margin-bottom: 16px; }}
    .f-node {{ background: var(--surface2); border: 1px solid var(--border); border-radius: 12px; padding: 14px; }}
    .f-tag {{ font-size: 0.72rem; font-weight: 800; color: var(--accent); text-transform: uppercase; margin-bottom: 4px; }}
    .f-node h3 {{ margin: 0 0 6px; font-size: 1rem; }}
    .f-node p {{ margin: 0; font-size: 0.85rem; color: #cbd5e1; }}
    .art-grid {{ display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 18px; margin-bottom: 18px; }}
    .art-card {{ margin: 0; background: var(--surface); border: 1px solid var(--border); border-radius: 14px; overflow: hidden; }}
    .art-card img {{ width: 100%; height: 240px; object-fit: cover; display: block; cursor: zoom-in; }}
    .art-card figcaption {{ padding: 12px 14px; display: flex; flex-direction: column; gap: 3px; }}
    .art-card figcaption strong {{ font-size: 0.94rem; }}
    .art-card figcaption span {{ font-size: 0.8rem; color: var(--muted); }}
    .swatch-row {{ display: flex; flex-wrap: wrap; gap: 12px; }}
    .swatch {{ display: flex; align-items: center; gap: 10px; background: var(--surface2); border: 1px solid var(--border); border-radius: 10px; padding: 8px 12px; }}
    .dot {{ width: 26px; height: 26px; border-radius: 7px; border: 1px solid rgba(255,255,255,0.2); flex-shrink: 0; }}
    .swatch strong {{ display: block; font-size: 0.82rem; }}
    .swatch small {{ color: var(--muted); font-size: 0.74rem; }}
    .sb-grid {{ display: grid; grid-template-columns: repeat(4, 1fr); gap: 14px; }}
    .sb-step {{ background: var(--surface); border: 1px solid var(--border); border-radius: 14px; padding: 16px; display: flex; flex-direction: column; }}
    .sb-time {{ font-size: 0.82rem; font-weight: 800; color: var(--accent); }}
    .sb-title {{ font-size: 1rem; font-weight: 700; margin: 4px 0 8px; }}
    .sb-step p {{ margin: 0 0 10px; font-size: 0.84rem; color: #cbd5e1; }}
    .sb-juice {{ margin-top: auto; font-size: 0.8rem; color: var(--green); background: rgba(52, 211, 153, 0.1); padding: 7px 9px; border-radius: 8px; }}
    table {{ width: 100%; border-collapse: collapse; font-size: 0.86rem; background: var(--surface); border-radius: 12px; overflow: hidden; }}
    th, td {{ padding: 11px 14px; border-bottom: 1px solid var(--border); text-align: left; vertical-align: top; }}
    th {{ background: var(--surface2); color: var(--muted); font-weight: 700; }}
    .sat-tag {{ display: inline-block; padding: 2px 8px; border-radius: 999px; font-size: 0.74rem; font-weight: 700; background: rgba(52, 211, 153, 0.16); color: var(--green); }}
    .split-stack {{ display: flex; flex-direction: column; gap: 18px; }}
    .gate-box {{ background: linear-gradient(145deg, #10203a, #111b2e); border: 1px solid rgba(56, 189, 248, 0.45); border-radius: 16px; padding: 22px; }}
    .gate-box ul {{ margin: 10px 0 0; padding-left: 20px; }}
    .gate-box li {{ margin-bottom: 6px; }}
    .modal {{ position: fixed; inset: 0; background: rgba(0,0,0,0.88); display: none; align-items: center; justify-content: center; z-index: 999; padding: 20px; }}
    .modal.open {{ display: flex; }}
    .modal img {{ max-width: 92vw; max-height: 90vh; border-radius: 12px; }}
    @media (max-width: 900px) {{
      .hero {{ grid-template-columns: 1fr; }}
      .hero-info {{ padding: 20px; }}
      .formula-box, .sb-grid {{ grid-template-columns: 1fr; }}
    }}
  </style>
</head>
<body>
  <div class="wrap">
    <div class="hero">
      <div class="hero-art">
        <img class="zoomable" src="{esc(hero_img)}" alt="Key Art" />
      </div>
      <div class="hero-info">
        <div class="top-badges">
          <span class="pill {status_cls}">GREENLIGHT: {esc(status)}</span>
          <span class="pill pill-slug">{esc(p.get("slug", ""))} · 总分 {esc(scores.get("total", "-"))}/30</span>
        </div>
        <h1>{esc(p.get("working_title", ""))}</h1>
        <p class="pitch-lead">{esc(p.get("one_line_pitch", ""))}</p>
        <div class="score-grid">{score_pills}</div>
      </div>
    </div>

    <section>
      <h2>1. 目标平台生态空缺论证（Why Now &amp; White-Space Opportunity）</h2>
      <div class="card">
        <p style="margin-top:0"><strong>核心机会论断：</strong>{esc(ws.get("headline", ""))}</p>
        <p style="color:#fbbf24;font-size:0.9rem"><strong>避开的红海陷阱：</strong>{esc(ws.get("red_ocean_avoided", ""))}</p>
        <table>
          <thead><tr><th>目标平台</th><th>当前供给状态</th><th>现有代表作</th><th>我们的错位切入优势</th></tr></thead>
          <tbody>{ws_rows}</tbody>
        </table>
      </div>
    </section>

    <section>
      <h2>2. 组合式创新与机制耦合拆解（Combinatorial Blueprint）</h2>
      <div class="card">
        <div class="formula-box">
          <div class="f-node">
            <div class="f-tag">原子机制 A · 核心约束</div>
            <h3>{esc(formula.get("mechanic_a_title", ""))}</h3>
            <p>{esc(formula.get("mechanic_a_role", ""))}</p>
          </div>
          <div class="f-node">
            <div class="f-tag">原子机制 B · 爽感/变数引擎</div>
            <h3>{esc(formula.get("mechanic_b_title", ""))}</h3>
            <p>{esc(formula.get("mechanic_b_role", ""))}</p>
          </div>
          <div class="f-node">
            <div class="f-tag">原创皮囊 · 全球视觉定位</div>
            <h3>{esc(formula.get("skin_title", ""))}</h3>
            <p>{esc(formula.get("skin_role", ""))}</p>
          </div>
        </div>
        <p><strong>核心因果耦合循环：</strong>{esc(p.get("coupling_loop", ""))}</p>
        <p style="margin-bottom:6px"><strong>防抄袭结构性差异（Inspired vs Clone 审查线）：</strong></p>
        <ul style="margin-top:0">{diffs}</ul>
      </div>
    </section>

    <section>
      <h2>3. 概念视觉、实机模拟与素材规范（AI Concept Art Pack · 点击大图）</h2>
      <div class="art-grid">{"".join(gallery_cards)}</div>
      <div class="card">
        <p style="margin-top:0"><strong>程序化美术落地策略（包体 &lt; 5MB）：</strong>{esc(p.get("visual_direction", {}).get("procedural_strategy", ""))}</p>
        <div class="swatch-row">{swatches}</div>
      </div>
    </section>

    <section>
      <h2>4. 前 30 秒无文字上手分镜（0s → 30s Instant-Play Storyboard）</h2>
      <div class="sb-grid">{storyboard}</div>
    </section>

    <section>
      <h2>5. 关卡节奏、商业化与研发投入拆账（Economy, Monetization &amp; ROI Split）</h2>
      <div class="split-stack">
        <div class="card">
          <h3 style="margin-top:0">5.1 20 关渐进难度与求解器验收曲线</h3>
          <table>
            <thead><tr><th>关卡区间</th><th>玩家心理目标</th><th>新增变数/卡点</th><th>500x 求解器目标通关率</th></tr></thead>
            <tbody>{level_rows}</tbody>
          </table>
        </div>
        <div class="card">
          <h3 style="margin-top:0">5.2 渠道漏斗与变现点位拆账（CrazyGames 为主）</h3>
          <table>
            <thead><tr><th>渠道 / 广告点位</th><th>自然触发时机</th><th>防劝退护栏</th><th>留存 / 变现贡献</th></tr></thead>
            <tbody>{monetization_rows}</tbody>
          </table>
        </div>
        <div class="card">
          <h3 style="margin-top:0">5.3 研发工期、AI Token 分工与风险拆账</h3>
          <table>
            <thead><tr><th>研发模块</th><th>负责角色</th><th>预估周期 / 预算占比</th><th>核心风险与兜底方案</th></tr></thead>
            <tbody>{budget_rows}</tbody>
          </table>
        </div>
      </div>
    </section>

    <section>
      <h2>6. 老板 Greenlight 立项裁决闸门</h2>
      <div class="gate-box">
        <p style="margin:0"><strong>当前状态：</strong>等待创始人拍板（回复 <code>APPROVED</code> 立项下发子工作区 / <code>REVISE</code> 调整方向或美术 / <code>KILL</code> 淘汰）。未经批准，<code>dispatch_project.py</code> 严禁启动开发。</p>
        <ul>{questions}</ul>
      </div>
    </section>
  </div>

  <div class="modal" id="img-modal">
    <img id="img-modal-src" src="" alt="" />
  </div>
  <script>
    const m = document.getElementById('img-modal');
    const ms = document.getElementById('img-modal-src');
    document.querySelectorAll('.zoomable').forEach(el => el.addEventListener('click', () => {{
      ms.src = el.src;
      m.classList.add('open');
    }}));
    m.addEventListener('click', () => m.classList.remove('open'));
    document.addEventListener('keydown', (e) => {{ if (e.key === 'Escape') m.classList.remove('open'); }});
  </script>
</body>
</html>
"""


def main() -> int:
    parser = argparse.ArgumentParser(description="Build interactive Greenlight pitch.html")
    parser.add_argument("pitch_dir", help="Path to ideation/pitches/<slug>")
    args = parser.parse_args()

    pitch_dir = os.path.abspath(args.pitch_dir)
    out_path = os.path.join(pitch_dir, "pitch.html")
    html_str = render_pitch_html(pitch_dir)
    with open(out_path, "w", encoding="utf-8") as f:
        f.write(html_str)
    print(f"Generated interactive Greenlight pitch deck: {out_path} ({len(html_str):,} bytes)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
