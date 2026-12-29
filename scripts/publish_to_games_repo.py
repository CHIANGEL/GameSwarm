#!/usr/bin/env python3
"""
GameSwarm Public Static Publisher (`scripts/publish_to_games_repo.py`)

Publishes compiled game builds (`dist/`), public card assets and the Arcade index
to the public repository `git@github.com:CHIANGEL/games.git`, which automatically
mounts under `https://linjianghao.com/games/` with ZERO changes to `chiangel.github.io`.

Usage:
  # Initialize CHIANGEL/games with landing arcade portal + Pages workflow
  python3 scripts/publish_to_games_repo.py --init-portal --push

  # Build & publish specific approved game(s)
  python3 scripts/publish_to_games_repo.py --slug 003-aurora-glasshouse --push

  # Refresh every staged card without rebuilding games
  python3 scripts/publish_to_games_repo.py --refresh-portal --push
"""

import argparse
import os
import shutil
import subprocess
import sys
from pathlib import Path

if __package__:
    from .portal_assets import SLUG, published_games, sync_card
else:
    from portal_assets import SLUG, published_games, sync_card

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
GAMES_SRC_DIR = os.path.join(ROOT_DIR, "games")
DEFAULT_PUBLISH_REPO = "git@github.com:CHIANGEL/games.git"
DEFAULT_STAGE_DIR = "/NAS2020/Workspaces/DMGroup/chiangel/.gameswarm-toolchain/games-publish-repo"

PAGES_WORKFLOW_YML = """name: Deploy GameSwarm Public Arcade to GitHub Pages

on:
  push:
    branches: ["main"]
  workflow_dispatch:

permissions:
  contents: read
  pages: write
  id-token: write

concurrency:
  group: "pages"
  cancel-in-progress: false

jobs:
  deploy:
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    runs-on: ubuntu-latest
    steps:
      - name: Checkout
        uses: actions/checkout@v4
      - name: Upload Pages artifact
        uses: actions/upload-pages-artifact@v3
        with:
          path: "."
      - name: Deploy to GitHub Pages
        id: deployment
        uses: actions/deploy-pages@v4
"""

GAMES_REPO_README = """# GameSwarm Public Playtest Arcade

Static compiled HTML5 builds published from the private `GameSwarm` AI game factory.

- Live Arcade URL (once GitHub Pages is enabled): `https://linjianghao.com/games/`
- Individual games mount at: `https://linjianghao.com/games/<slug>/`
- This repository contains compiled builds, arcade covers and game metadata. No game sources or HQ documents.
"""


def run(cmd, cwd=None, check=True):
    print(f"$ {' '.join(cmd)}")
    proc = subprocess.run(cmd, cwd=cwd, text=True, capture_output=True)
    if proc.stdout.strip():
        print(proc.stdout.strip())
    if proc.stderr.strip():
        print(proc.stderr.strip(), file=sys.stderr)
    if check and proc.returncode != 0:
        raise RuntimeError(f"Command failed ({proc.returncode}): {' '.join(cmd)}")
    return proc


def ensure_stage_repo(stage_dir: str, repo_url: str) -> None:
    run(["git", "config", "--global", "--add", "safe.directory", stage_dir], check=False)
    if not os.path.isdir(os.path.join(stage_dir, ".git")):
        os.makedirs(stage_dir, exist_ok=True)
        proc = run(["git", "clone", repo_url, stage_dir], check=False)
        if proc.returncode != 0:
            # Empty remote repo fallback
            run(["git", "init", stage_dir])
            run(["git", "symbolic-ref", "HEAD", "refs/heads/main"], cwd=stage_dir)
            run(["git", "remote", "add", "origin", repo_url], cwd=stage_dir)
        else:
            # Ensure main branch exists even if remote was empty
            head_chk = run(["git", "rev-parse", "--verify", "HEAD"], cwd=stage_dir, check=False)
            if head_chk.returncode != 0:
                run(["git", "symbolic-ref", "HEAD", "refs/heads/main"], cwd=stage_dir)
    else:
        run(["git", "fetch", "origin"], cwd=stage_dir, check=False)
        has_remote_main = run(["git", "rev-parse", "--verify", "origin/main"], cwd=stage_dir, check=False)
        if has_remote_main.returncode == 0:
            run(["git", "checkout", "-B", "main", "origin/main"], cwd=stage_dir)

    run(["git", "config", "user.name", "GameSwarm Publisher"], cwd=stage_dir)
    run(["git", "config", "user.email", "gameswarm@local"], cwd=stage_dir)


def write_scaffolding(stage_dir: str) -> None:
    wf_dir = os.path.join(stage_dir, ".github", "workflows")
    os.makedirs(wf_dir, exist_ok=True)
    with open(os.path.join(wf_dir, "deploy-pages.yml"), "w", encoding="utf-8") as f:
        f.write(PAGES_WORKFLOW_YML)
    with open(os.path.join(stage_dir, "README.md"), "w", encoding="utf-8") as f:
        f.write(GAMES_REPO_README)
    with open(os.path.join(stage_dir, ".nojekyll"), "w", encoding="utf-8") as f:
        f.write("")


def refresh_portal(stage_dir: str) -> None:
    for folder in published_games(Path(stage_dir)):
        sync_card(Path(GAMES_SRC_DIR) / folder.name, folder)
    run([sys.executable, os.path.join(ROOT_DIR, "scripts", "build_portal_index.py"), "--site-dir", stage_dir])


def main() -> int:
    parser = argparse.ArgumentParser(description="Publish compiled static games to CHIANGEL/games")
    parser.add_argument("--repo", default=DEFAULT_PUBLISH_REPO, help="Public publish git repo URL")
    parser.add_argument("--stage-dir", default=DEFAULT_STAGE_DIR, help="Local staging clone path")
    parser.add_argument("--slug", action="append", default=[], help="Game slug(s) under games/ to publish")
    parser.add_argument("--init-portal", action="store_true", help="Initialize portal index & Pages workflow")
    parser.add_argument("--refresh-portal", action="store_true",
                        help="Refresh covers, GAME_META.json and arcade index for already staged games")
    parser.add_argument("--push", action="store_true", help="Commit and push to origin main")
    args = parser.parse_args()

    stage = Path(args.stage_dir).resolve()
    games = Path(GAMES_SRC_DIR).resolve()
    if stage == games or games in stage.parents or stage == Path(ROOT_DIR):
        parser.error("Use a separate staging directory outside the source game tree")
    if any(not SLUG.fullmatch(slug) for slug in args.slug):
        parser.error("Invalid game slug")

    # A local refresh also works on a plain _site or a temporary QA copy with no Git or network.
    local_refresh = args.refresh_portal and not args.push and not args.init_portal
    if local_refresh:
        if not stage.is_dir():
            parser.error("Local refresh requires an existing --stage-dir")
    else:
        ensure_stage_repo(args.stage_dir, args.repo)
    if not args.refresh_portal or args.init_portal:
        write_scaffolding(args.stage_dir)

    for slug in args.slug:
        src_game = os.path.join(GAMES_SRC_DIR, slug)
        dist_dir = os.path.join(src_game, "dist")
        if not os.path.isdir(dist_dir):
            print(f"ERROR: Missing dist/ for {slug}. Build it first.", file=sys.stderr)
            return 1
        # Enforce CrazyGames/subpath static preflight before publishing
        run(["python3", os.path.join(ROOT_DIR, "qa", "check_bundle.py"), src_game])
        dest_dir = os.path.join(args.stage_dir, slug)
        if os.path.exists(dest_dir):
            shutil.rmtree(dest_dir)
        shutil.copytree(dist_dir, dest_dir)
        print(f"Staged compiled build: {slug} -> {dest_dir}")

    # Copy storefront files only after staging dist/. Do not publish unbuilt projects.
    refresh_portal(args.stage_dir)
    if local_refresh:
        print("Refreshed local arcade without pushing.")
        return 0

    status = run(["git", "status", "--porcelain"], cwd=args.stage_dir)
    if not status.stdout.strip():
        print("No changes to publish.")
        return 0

    if args.push:
        run(["git", "add", "-A"], cwd=args.stage_dir)
        msg = (
            f"[publish] update arcade portal ({', '.join(args.slug)})"
            if args.slug
            else "[publish] refresh GameSwarm arcade covers and metadata"
        )
        run(["git", "commit", "-m", msg], cwd=args.stage_dir)
        run(["git", "branch", "-M", "main"], cwd=args.stage_dir)
        run(["git", "push", "-u", "origin", "main"], cwd=args.stage_dir)
        print("Pushed to CHIANGEL/games. Verifying live HTTP status...")
        check_urls = ["https://linjianghao.com/games/"] + [
            f"https://linjianghao.com/games/{s}/" for s in args.slug
        ]
        all_ok = True
        for u in check_urls:
            chk = run(["curl", "-s", "-o", "/dev/null", "-w", "%{http_code}", "-L", u], check=False)
            code = chk.stdout.strip()
            print(f"  LIVE CHECK {u} -> HTTP {code}")
            if code != "200":
                all_ok = False
        if not all_ok:
            print(
                "WARNING: Live URL is not returning HTTP 200 yet! "
                "Verify GitHub Pages is enabled at https://github.com/CHIANGEL/games/settings/pages "
                "and wait 30-60s for deployment before handing URLs to the user.",
                file=sys.stderr,
            )
            return 2
        print("Verified HTTP 200 LIVE on https://linjianghao.com/games/.")
    else:
        print("Staged locally without pushing (pass --push to publish).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
