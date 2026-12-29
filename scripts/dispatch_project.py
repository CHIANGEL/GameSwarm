#!/usr/bin/env python3
"""
GameSwarm Project Dispatcher (`scripts/dispatch_project.py`)

Scaffolds a new game sub-project inside `games/<slug>/` from `templates/h5-game-starter/`,
injects the approved Brief, records the dispatch in `ops/ledger.json`, and optionally
creates a dedicated Orca workspace + launches a Gemini Neon (`antigravity`) Sub-Project Lead.

Usage:
  python3 scripts/dispatch_project.py \
    --slug 001-alchemy-cannon-jam \
    --title "Alchemy Cannon Jam" \
    --brief ideation/briefs/001-alchemy-cannon-jam.md \
    --dry-run
"""

import argparse
import datetime
import json
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path
from typing import Dict, List, Optional

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
TEMPLATE_DIR = os.path.join(ROOT_DIR, "templates", "h5-game-starter")
GAMES_DIR = os.path.join(ROOT_DIR, "games")
LEDGER_PATH = os.path.join(ROOT_DIR, "ops", "ledger.json")
ORCA_BIN = os.environ.get("ORCA_CLI_COMMAND", "/home/chiangel/.orca/cli/bin/orca")
TEMPLATE_GAME_ID = "h5-game-starter"


def validate_slug(slug: str) -> bool:
    # Match the SDK's namespace rules and reserve the starter's own save slot.
    return (
        slug != TEMPLATE_GAME_ID
        and 3 <= len(slug) <= 49
        and re.fullmatch(r"[0-9a-z]+(?:-[0-9a-z]+)*", slug) is not None
    )


def copy_starter(slug: str, target_dir: str) -> None:
    # Check before creating the destination, so a renamed or duplicated field
    # cannot silently ship a second game using the starter's save key.
    entry = os.path.join("src", "main.ts")
    with open(os.path.join(TEMPLATE_DIR, entry), encoding="utf-8") as f:
        source = f.read()
    marker = rf"(?m)^([ \t]*)gameId: '{re.escape(TEMPLATE_GAME_ID)}',"
    source, count = re.subn(marker, rf"\g<1>gameId: '{slug}',", source)
    if count != 1:
        raise ValueError(f"Expected one gameId set to '{TEMPLATE_GAME_ID}' in template {entry}")

    shutil.copytree(
        TEMPLATE_DIR, target_dir,
        ignore=shutil.ignore_patterns("node_modules", "dist", "dist-crazygames", ".vite", "*.tsbuildinfo"),
    )
    with open(os.path.join(target_dir, entry), "w", encoding="utf-8") as f:
        f.write(source)


def pitch_cover(assets_dir: Path, pitch: Dict) -> Optional[Path]:
    """Only select local pitch assets, including custom names declared in pitch.json."""
    if not assets_dir.is_dir():
        return None
    images = sorted(p for p in assets_dir.iterdir() if not p.is_symlink() and p.is_file()
                    and p.suffix.lower() in (".jpg", ".jpeg", ".png", ".webp"))
    assets = pitch.get("assets") or {}
    for role in ("key_art", "mockup_gameplay"):
        declared = assets.get(role) if isinstance(assets, dict) else None
        if isinstance(declared, str):
            for image in images:
                if image.name == Path(declared).name:
                    return image
        for image in images:
            if image.stem.lower() == role:
                return image
    return images[0] if images else None


def cover_jpeg(art: Path) -> bytes:
    data = art.read_bytes()
    if art.suffix.lower() in (".jpg", ".jpeg"):
        return data

    # Non-JPEG pitches reuse the local QA Chromium. No external requests or build assets.
    convert = """
    (async () => {
      const browser = await require('playwright').chromium.launch();
      try {
        const page = await browser.newPage();
        const data = require('node:fs').readFileSync(0, 'base64');
        await page.setContent('<img src="data:image/' + process.argv[1] + ';base64,' + data + '">');
        const img = page.locator('img');
        await img.evaluate(el => el.decode());
        process.stdout.write(await img.screenshot({ type: 'jpeg', quality: 94 }));
      } finally { await browser.close(); }
    })();
    """
    setup = ('source scripts/env.sh && '
             'export npm_config_cache="/NAS2020/Workspaces/DMGroup/chiangel/.gameswarm-toolchain/npm-cache-hq" && '
             'exec node -e "$1" "$2"')
    return subprocess.run(
        ["bash", "-c", setup, "cover", convert, art.suffix.lower()[1:]],
        cwd=ROOT_DIR, input=data, stdout=subprocess.PIPE, check=True, timeout=45,
    ).stdout


def portal_fields(pitch: Dict) -> Dict:
    working_title = pitch.get("working_title") or ""
    cn = re.search(r"[(（]([^()（）]*[\u3400-\u9fff][^()（）]*)[)）]", working_title)
    return {
        "cover": "cover.jpg",
        "cn_title": pitch.get("cn_title") or (cn.group(1).strip() if cn else ""),
        "tagline": pitch.get("tagline") or pitch.get("one_line_pitch") or "",
        "genre": pitch.get("genre") or "Arcade",
    }


def detect_orca_repo_kind() -> Optional[Dict]:
    if not os.path.exists(ORCA_BIN):
        return None
    try:
        proc = subprocess.run(
            [ORCA_BIN, "repo", "list", "--json"],
            capture_output=True,
            text=True,
            timeout=15,
            check=False,
        )
        if proc.returncode != 0:
            return None
        data = json.loads(proc.stdout)
        for repo in data.get("result", {}).get("repos", []):
            if os.path.realpath(repo.get("path", "")) == os.path.realpath(ROOT_DIR):
                return repo
    except Exception:
        return None
    return None


def build_sublead_prompt(slug: str, title: str, hq_session: str) -> str:
    rel_game = f"games/{slug}"
    lines = [
        f"你是 GameSwarm 子游戏项目「{title}」({slug}) 的 Sub-Project Lead（Gemini Neon）。",
        f"请先阅读以下文件：{rel_game}/BRIEF.md、{rel_game}/AGENTS.md、docs/SOP_SUBPROJECT_LEAD.md、docs/CRAZYGAMES_QA_CHECKLIST.md、docs/INTERNAL_PLAYTEST_PROTOCOL.md，并查看 {rel_game}/concept_art/ 中的全部概念视觉参考图。",
        f"请按 docs/SAVE_SYSTEM_GUIDE.md 保留共享存档接入（gameId 为 {slug}），完成双目标构建、预检与持久化验收。",
        f"文件边界与调度铁律：你和你的 Codex (gpt-6.3-astra) 工人仅允许修改 {rel_game}/ 目录内的文件；所有 Codex 工人严禁终端模式，必须通过 `{ORCA_BIN} agent launch --agent codex --worktree current --surface chat --model gpt-6.3-astra --effort ultra`（或 `max`）以非终端聊天模式启动。",
        "请按照 SOP_SUBPROJECT_LEAD.md 的流水线，组织 Codex 工人并行实现：核心解耦逻辑(src/core/) + 精确无头关卡求解器验证 + 严格对标概念图的程序化高质感渲染、Web Audio 合成音效与分级震动引擎(src/audio/haptics.ts) + 首关分步交互式新手引导与顶栏常驻 ? 图解规则书弹窗(How-to-Play，AGENTS.md 铁律 #9) + window.__GAME_DEBUG__ 调试桥 + 静态预检(check_bundle.py)。",
        f"强制内测认证门禁：严禁交付毛坯原型！在向 HQ 提交 merge_ready 前，必须严格执行 docs/INTERNAL_PLAYTEST_PROTOCOL.md，派发独立非研发 Codex 认证官通过 Playwright 直接操作编译后的 dist/ 网页模拟 4 类真实人群（1280x720 与 390x844），直至 28/28 单项全 >= 8.5/10、P0=0、P1=0 且产出 {rel_game}/qa_report/INTERNAL_PLAYTEST_REPORT.md（PLAYTEST_CERTIFIED）与 {rel_game}/DELIVERY_REPORT.md（临时大量 QA 过程 PNG 请勿塞入 Git，仅保留代表图与完整 markdown/json 证据），再提交当前分支。",
    ]
    if hq_session:
        lines.append(
            f"里程碑完成后请用 `{ORCA_BIN} orchestration send --to {hq_session} --type merge_ready --subject '[{slug}] Playable Prototype Ready' --body '<摘要与报告路径>' --json` 通知 HQ。"
        )
    return " ".join(lines)


def update_ledger(entry: Dict) -> None:
    if os.path.isfile(LEDGER_PATH):
        with open(LEDGER_PATH, "r", encoding="utf-8") as f:
            ledger = json.load(f)
    else:
        ledger = {"schema_version": "1.0", "scout_runs": [], "projects": []}

    ledger.setdefault("projects", [])
    ledger["projects"] = [p for p in ledger["projects"] if p.get("slug") != entry["slug"]]
    ledger["projects"].append(entry)
    ledger["updated_at"] = datetime.datetime.utcnow().strftime("%Y-%m-%dT%H:%M:%SZ")

    with open(LEDGER_PATH, "w", encoding="utf-8") as f:
        json.dump(ledger, f, ensure_ascii=False, indent=2)
        f.write("\n")


def main() -> int:
    parser = argparse.ArgumentParser(description="Dispatch a new GameSwarm sub-project.")
    parser.add_argument("--slug", required=True, help="Project slug (e.g. 001-alchemy-cannon-jam)")
    parser.add_argument("--title", required=True, help="Human-readable game title")
    parser.add_argument("--brief", default="", help="Path to approved Brief markdown file (or auto-resolved from --pitch-dir)")
    parser.add_argument("--pitch-dir", default="", help="Path to approved Greenlight pitch folder (ideation/pitches/<slug>)")
    parser.add_argument("--hq-session", default="", help="Optional HQ orca_session_id:<uuid> for merge_ready callback")
    parser.add_argument(
        "--workspace-mode",
        choices=["auto", "worktree", "folder"],
        default="auto",
        help="Orca workspace strategy for the sub-project",
    )
    parser.add_argument("--launch-orca", action="store_true", help="Actually execute Orca workspace creation & launch")
    parser.add_argument("--dry-run", action="store_true", help="Preview actions without modifying files")
    args = parser.parse_args()

    if not validate_slug(args.slug):
        print(
            f"ERROR: Invalid slug '{args.slug}'. Use 3–49 lowercase letters/digits with single internal "
            f"hyphens (e.g. 001-voxel-jam). '{TEMPLATE_GAME_ID}' is reserved.",
            file=sys.stderr,
        )
        return 2

    # Enforce Greenlight Gate (unless dry-run explicitly inspecting a template)
    pitch_dir = ""
    if args.pitch_dir:
        pitch_dir = args.pitch_dir if os.path.isabs(args.pitch_dir) else os.path.join(ROOT_DIR, args.pitch_dir)
    else:
        default_pitch = os.path.join(ROOT_DIR, "ideation", "pitches", args.slug)
        if os.path.isdir(default_pitch):
            pitch_dir = default_pitch

    if not args.dry_run:
        if not pitch_dir or not os.path.isfile(os.path.join(pitch_dir, "pitch.json")):
            print(
                f"ERROR: Greenlight Gate blocked! Missing approved pitch package at ideation/pitches/{args.slug}/pitch.json. "
                "Complete Greenlight Pitch + concept art + boss approval first (see docs/SOP_IDEATION_DISPATCH.md).",
                file=sys.stderr,
            )
            return 3
        with open(os.path.join(pitch_dir, "pitch.json"), "r", encoding="utf-8") as f:
            pitch_meta = json.load(f)
        if pitch_meta.get("greenlight_status") != "APPROVED":
            print(
                f"ERROR: Greenlight Gate blocked! greenlight_status is '{pitch_meta.get('greenlight_status')}', must be 'APPROVED' by boss.",
                file=sys.stderr,
            )
            return 3
        if not os.path.isfile(os.path.join(pitch_dir, "pitch.html")):
            print("ERROR: Greenlight Gate blocked! Missing visual pitch.html.", file=sys.stderr)
            return 3
        cover = pitch_cover(Path(pitch_dir) / "assets", pitch_meta)
        if cover is None:
            print("ERROR: Greenlight Gate blocked! Missing generated concept art in pitch assets/.", file=sys.stderr)
            return 3

    if args.brief:
        brief_path = args.brief if os.path.isabs(args.brief) else os.path.join(ROOT_DIR, args.brief)
    elif pitch_dir and os.path.isfile(os.path.join(pitch_dir, "PITCH.md")):
        brief_path = os.path.join(pitch_dir, "PITCH.md")
    else:
        print("ERROR: Provide --brief or --pitch-dir containing PITCH.md", file=sys.stderr)
        return 2
    if not os.path.isfile(brief_path):
        print(f"ERROR: Brief file not found: {brief_path}", file=sys.stderr)
        return 2

    target_dir = os.path.join(GAMES_DIR, args.slug)
    if os.path.exists(target_dir):
        print(f"ERROR: Target game directory already exists: {target_dir}", file=sys.stderr)
        return 1

    repo_info = detect_orca_repo_kind()
    mode = args.workspace_mode
    if mode == "auto":
        mode = "worktree" if (repo_info and repo_info.get("kind") == "git") else "folder"

    sublead_prompt = build_sublead_prompt(args.slug, args.title, args.hq_session)

    if mode == "worktree":
        repo_sel = f"id:{repo_info['id']}" if repo_info else f"path:{ROOT_DIR}"
        orca_cmds: List[List[str]] = [
            [
                ORCA_BIN,
                "worktree",
                "create",
                "--repo",
                repo_sel,
                "--name",
                args.slug,
                "--branch",
                f"game/{args.slug}",
                "--agent",
                "antigravity",
                "--surface",
                "chat",
                "--comment",
                f"Sub-Project Lead: {args.title}",
                "--prompt",
                sublead_prompt,
                "--json",
            ]
        ]
    else:
        orca_cmds = [
            [ORCA_BIN, "repo", "add", "--path", target_dir, "--kind", "folder", "--json"],
            [
                ORCA_BIN,
                "agent",
                "launch",
                "--agent",
                "antigravity",
                "--surface",
                "chat",
                "--worktree",
                f"path:{target_dir}",
                "--prompt",
                sublead_prompt,
                "--json",
            ],
        ]

    print("=== GameSwarm Project Dispatch Plan ===")
    print(f"Slug           : {args.slug}")
    print(f"Title          : {args.title}")
    print(f"Brief          : {os.path.relpath(brief_path, ROOT_DIR)}")
    print(f"Target Dir     : {os.path.relpath(target_dir, ROOT_DIR)}")
    print(f"Workspace Mode : {mode}")
    print(f"Dry Run        : {args.dry_run}")
    print("Planned Orca Commands:")
    for cmd in orca_cmds:
        print("  $", " ".join(repr(c) if " " in c else c for c in cmd))

    if args.dry_run:
        return 0

    # 1. Prepare the cover before creating a project so a conversion failure is retryable.
    try:
        jpeg = cover_jpeg(cover)
        copy_starter(args.slug, target_dir)
        (Path(target_dir) / "cover.jpg").write_bytes(jpeg)
    except (ValueError, OSError, subprocess.SubprocessError) as exc:
        print(f"ERROR: Cannot scaffold starter: {exc}", file=sys.stderr)
        return 1

    # 2. Inject BRIEF.md and reference concept art (if pitch_dir exists)
    shutil.copyfile(brief_path, os.path.join(target_dir, "BRIEF.md"))
    if pitch_dir and os.path.isdir(os.path.join(pitch_dir, "assets")):
        shutil.copytree(os.path.join(pitch_dir, "assets"), os.path.join(target_dir, "concept_art"))

    # 3. Update package.json & index.html
    pkg_path = os.path.join(target_dir, "package.json")
    with open(pkg_path, "r", encoding="utf-8") as f:
        pkg = json.load(f)
    pkg["name"] = f"gameswarm-{args.slug}"
    with open(pkg_path, "w", encoding="utf-8") as f:
        json.dump(pkg, f, ensure_ascii=False, indent=2)
        f.write("\n")

    html_path = os.path.join(target_dir, "index.html")
    with open(html_path, "r", encoding="utf-8") as f:
        html = f.read()
    html = re.sub(r"<title>.*?</title>", f"<title>{args.title}</title>", html)
    with open(html_path, "w", encoding="utf-8") as f:
        f.write(html)

    # 4. Write GAME_META.json for portal builder
    meta = {
        "slug": args.slug,
        "title": args.title,
        **portal_fields(pitch_meta),
        "status": "dispatched",
        "created_at": datetime.datetime.utcnow().strftime("%Y-%m-%d"),
        "brief": os.path.relpath(brief_path, ROOT_DIR),
        "verdict": "PENDING",
    }
    with open(os.path.join(target_dir, "GAME_META.json"), "w", encoding="utf-8") as f:
        json.dump(meta, f, ensure_ascii=False, indent=2)
        f.write("\n")

    # 5. Update ops/ledger.json
    ledger_entry = {
        "slug": args.slug,
        "title": args.title,
        "path": f"games/{args.slug}",
        "brief": os.path.relpath(brief_path, ROOT_DIR),
        "workspace_mode": mode,
        "status": "dispatched",
        "verdict": "PENDING",
        "dispatched_at": datetime.datetime.utcnow().strftime("%Y-%m-%dT%H:%M:%SZ"),
    }
    update_ledger(ledger_entry)
    print(f"\nScaffolded games/{args.slug}/ and updated ops/ledger.json.")

    if args.launch_orca:
        if mode == "worktree":
            # Ensure scaffolded files are committed on current branch before branching a Git worktree
            print("\nCommitting scaffolded project files before creating Git worktree...")
            subprocess.run(["git", "-C", ROOT_DIR, "add", f"games/{args.slug}", "ops/ledger.json"], check=True)
            subprocess.run(
                ["git", "-C", ROOT_DIR, "commit", "-m", f"[dispatch] scaffold games/{args.slug} for sub-project worktree"],
                check=False,
            )
        print("\nExecuting Orca workspace provisioning...")
        for cmd in orca_cmds:
            proc = subprocess.run(cmd, capture_output=True, text=True, check=False)
            print(proc.stdout)
            if proc.returncode != 0:
                print(proc.stderr, file=sys.stderr)
                return proc.returncode

    return 0


if __name__ == "__main__":
    sys.exit(main())
