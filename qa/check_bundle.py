#!/usr/bin/env python3
"""
GameSwarm Static & Bundle Preflight Checker (`qa/check_bundle.py`)

Validates CrazyGames / Poki / GitHub Pages technical iron rules against a game project folder.
Works with zero third-party dependencies (Python 3 stdlib only).

Usage:
  python3 qa/check_bundle.py games/<slug>
  python3 qa/check_bundle.py templates/h5-game-starter --source-only
"""

import argparse
import os
import re
import sys
from typing import List, Tuple

CDN_PATTERNS = [
    r"https?://fonts\.googleapis\.com",
    r"https?://fonts\.gstatic\.com",
    r"https?://cdn\.jsdelivr\.net",
    r"https?://unpkg\.com",
    r"https?://cdnjs\.cloudflare\.com",
    r"https?://esm\.sh",
]


def read_text(path: str) -> str:
    with open(path, "r", encoding="utf-8", errors="ignore") as f:
        return f.read()


def walk_files(root: str, exts: Tuple[str, ...]) -> List[str]:
    result = []
    for dirpath, dirnames, filenames in os.walk(root):
        dirnames[:] = [d for d in dirnames if d not in ("node_modules", ".git", "qa_report")]
        for fn in filenames:
            if fn.endswith(exts):
                result.append(os.path.join(dirpath, fn))
    return result


def check_project(project_dir: str, source_only: bool) -> Tuple[List[str], List[str]]:
    errors: List[str] = []
    warnings: List[str] = []

    project_dir = os.path.abspath(project_dir)
    if not os.path.isdir(project_dir):
        return [f"Directory does not exist: {project_dir}"], []

    # 1. vite.config.ts base: './'
    vite_cfg = os.path.join(project_dir, "vite.config.ts")
    if not os.path.isfile(vite_cfg):
        errors.append("Missing vite.config.ts")
    else:
        cfg_txt = read_text(vite_cfg)
        if not re.search(r"base\s*:\s*['\"]\./['\"]", cfg_txt):
            errors.append("vite.config.ts must explicitly set `base: './'` for subpath/iframe hosting")

    # 2. Source checks: CDN, debug bridge, visibility auto-mute, decoupled core
    src_dir = os.path.join(project_dir, "src")
    index_html = os.path.join(project_dir, "index.html")
    source_files = walk_files(src_dir, (".ts", ".tsx", ".js", ".mjs", ".css")) if os.path.isdir(src_dir) else []
    if os.path.isfile(index_html):
        source_files.append(index_html)

    combined_src = ""
    for fpath in source_files:
        txt = read_text(fpath)
        combined_src += "\n" + txt
        rel = os.path.relpath(fpath, project_dir)
        for pat in CDN_PATTERNS:
            if re.search(pat, txt):
                errors.append(f"External CDN detected in {rel} (matches {pat}); must be 100% offline")
        if fpath.endswith("index.html"):
            if re.search(r'(src|href)\s*=\s*["\']/(?!/)', txt):
                errors.append("Absolute root path (src/href='/...') found in index.html; use relative './'")

    if "__GAME_DEBUG__" not in combined_src:
        errors.append("Missing `window.__GAME_DEBUG__` debug bridge in source")
    if "visibilitychange" not in combined_src:
        warnings.append("No `visibilitychange` listener found; verify auto-mute on background/blur")
    if "requestAnimationFrame" in combined_src and "performance.now" not in combined_src and "dt" not in combined_src:
        warnings.append("Could not detect explicit deltaTime calculation alongside requestAnimationFrame")

    # 3. Core decoupling check
    core_dir = os.path.join(src_dir, "core")
    if os.path.isdir(core_dir):
        for fpath in walk_files(core_dir, (".ts", ".js")):
            txt = read_text(fpath)
            rel = os.path.relpath(fpath, project_dir)
            if re.search(r"\b(window|document|HTMLCanvasElement|AudioContext)\b", txt):
                errors.append(f"DOM/Browser global referenced inside decoupled core module: {rel}")
    else:
        warnings.append("Missing `src/core/` directory for decoupled headless simulation")

    # 4. Built dist/ checks
    dist_dir = os.path.join(project_dir, "dist")
    if not source_only:
        if not os.path.isdir(dist_dir):
            errors.append("Missing `dist/` build output (run `npm run build` first, or pass --source-only)")
        else:
            total_bytes = 0
            file_count = 0
            for dirpath, _, filenames in os.walk(dist_dir):
                for fn in filenames:
                    fp = os.path.join(dirpath, fn)
                    file_count += 1
                    total_bytes += os.path.getsize(fp)
            mb = total_bytes / (1024 * 1024)
            if mb > 10.0:
                errors.append(f"Bundle size {mb:.2f} MB exceeds 10 MB hard limit")
            elif mb > 5.0:
                warnings.append(f"Bundle size {mb:.2f} MB exceeds 5 MB target")
            if file_count > 300:
                warnings.append(f"Bundle file count {file_count} exceeds recommended 300 files")

            dist_index = os.path.join(dist_dir, "index.html")
            if not os.path.isfile(dist_index):
                errors.append("dist/index.html missing")
            else:
                d_txt = read_text(dist_index)
                if re.search(r'(src|href)\s*=\s*["\']/(?!/)', d_txt):
                    errors.append("Absolute root asset path found in dist/index.html; verify Vite `base: './'`")
                for pat in CDN_PATTERNS:
                    if re.search(pat, d_txt):
                        errors.append(f"External CDN found in dist/index.html ({pat})")

    return errors, warnings


def main() -> int:
    parser = argparse.ArgumentParser(description="Preflight validator for GameSwarm H5 projects.")
    parser.add_argument("project_dir", help="Path to game project directory")
    parser.add_argument("--source-only", action="store_true", help="Skip dist/ checks")
    args = parser.parse_args()

    errors, warnings = check_project(args.project_dir, args.source_only)
    print(f"=== GameSwarm Preflight Check: {args.project_dir} ===")
    for w in warnings:
        print(f"  [WARN]  {w}")
    for e in errors:
        print(f"  [ERROR] {e}")

    if errors:
        print(f"RESULT: FAILED ({len(errors)} error(s), {len(warnings)} warning(s))")
        return 1
    print(f"RESULT: PASSED (0 errors, {len(warnings)} warning(s))")
    return 0


if __name__ == "__main__":
    sys.exit(main())
