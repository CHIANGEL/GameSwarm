#!/usr/bin/env python3
"""
GameSwarm Static & Bundle Preflight Checker (`qa/check_bundle.py`)

Validates CrazyGames / Poki / GitHub Pages technical iron rules against a game project folder.
Works with zero third-party dependencies (Python 3 stdlib only).

Usage:
  python3 qa/check_bundle.py games/<slug>
  python3 qa/check_bundle.py games/<slug> --platform crazygames
  python3 qa/check_bundle.py templates/h5-game-starter --source-only
"""

import argparse
import os
import re
import sys
from html.parser import HTMLParser
from typing import List, Tuple

CRAZYGAMES_SDK = "https://sdk.crazygames.com/crazygames-sdk-v3.js"
MARKUP = (".html", ".htm", ".svg")
TEXT_ASSETS = (".js", ".mjs", ".cjs", ".css", ".json", ".webmanifest", ".xml")
# Treat these as identifiers only in namespace declarations and DOM namespace arguments.
# Never exempt the host, URL prefixes, or a whole chunk containing a namespace.
W3C_NS = r"https?://www\.w3\.org/(?:1999/(?:xhtml|xlink)|2000/svg)"
JS_NAMESPACE = re.compile(
    r"(?:\b(?:createElementNS|createAttributeNS|setAttributeNS|getAttributeNS|hasAttributeNS|"
    r"removeAttributeNS|getElementsByTagNameNS)\s*\(\s*|"
    r"(?:\b(?:const|let|var)\s+|,\s*)[\w$]+\s*=\s*)"
    rf"""(["'`]){W3C_NS}\1""" r"(?=\s*(?:[,;}]|$))"
)
CSS_NAMESPACE = re.compile(
    r"(?i:@namespace)\s+(?:[\w-]+\s+)?"
    rf"""(?:(?i:url)\(\s*(["']?){W3C_NS}\1\s*\)|(["']){W3C_NS}\2)\s*;"""
)
XML_NAMESPACE = re.compile(rf"""\bxmlns(?::[\w.-]+)?\s*=\s*(["']){W3C_NS}\1(?!\s*\+)""")
CDN_PATTERNS = [
    r"https?://fonts\.googleapis\.com",
    r"https?://fonts\.gstatic\.com",
    r"https?://cdn\.jsdelivr\.net",
    r"https?://unpkg\.com",
    r"https?://cdnjs\.cloudflare\.com",
    r"https?://esm\.sh",
]


class AssetParser(HTMLParser):
    """Allow the SDK only as a script src in the CrazyGames entry point."""

    INERT = {"template", "noscript", "textarea", "title", "iframe"}

    def __init__(self, rel: str, allow_sdk: bool):
        super().__init__()
        self.rel = rel
        self.allow_sdk = allow_sdk
        self.sdk_count = 0
        self.inert_depth = 0
        self.errors = set()

    def handle_starttag(self, tag, attrs):
        if tag in self.INERT:
            self.inert_depth += 1
        attributes = dict(attrs)
        script_type = (attributes.get("type") or "").strip().lower()
        is_sdk = (
            self.allow_sdk and not self.inert_depth and tag == "script"
            and attributes.get("src") == CRAZYGAMES_SDK
            and len(attrs) == len(attributes) and "nomodule" not in attributes
            and script_type in ("", "module", "text/javascript", "application/javascript")
        )
        if is_sdk:
            self.sdk_count += 1
        for name, value in attrs:
            if not value or (name == "src" and is_sdk):
                continue
            if name == "xmlns" or name.startswith("xmlns:"):
                continue  # Namespace identifiers are not network requests.
            if name in ("src", "href", "xlink:href", "poster", "data", "action", "srcset", "imagesrcset"):
                urls = value.split(",") if name.endswith("srcset") else [value]
                if any(url.lstrip().startswith(("/", "\\")) for url in urls):
                    self.errors.add(f"Absolute {name} path in {self.rel}; use relative './'")
            self.handle_data(value)

    def handle_endtag(self, tag):
        if tag in self.INERT and self.inert_depth:
            self.inert_depth -= 1

    def handle_data(self, value):
        # Scan inline scripts/styles and standalone chunks, including JSON-escaped URLs.
        value = value.replace(r"\/", "/")
        if "www.w3.org/" in value:
            name = self.rel.lower()
            if name.endswith((".js", ".mjs", ".cjs")) or self.cdata_elem == "script":
                value = JS_NAMESPACE.sub("", value)
                value = XML_NAMESPACE.sub("", value)
            elif name.endswith(".css") or self.cdata_elem == "style":
                value = CSS_NAMESPACE.sub("", value)
                value = XML_NAMESPACE.sub("", value)
        if re.search(r"""\b(?:https?|wss?|ftps?)://|(?:^|["'`(=])\s*//[\w\[]""", value, re.I):
            self.errors.add(f"External URL found in {self.rel}; bundle assets locally")
        if re.search(r"""(?:url\(|@import\s+)\s*['"]?/""", value, re.I):
            self.errors.add(f"Absolute CSS asset path in {self.rel}; use relative './'")

    def check(self, text: str) -> List[str]:
        if self.rel.lower().endswith(MARKUP):
            self.feed(text)
            self.close()
            if self.allow_sdk and self.sdk_count != 1:
                self.errors.add(f'{self.rel} must load exactly one <script src="{CRAZYGAMES_SDK}"></script>')
        else:
            self.handle_data(text)
        return sorted(self.errors)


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


def check_project(project_dir: str, source_only: bool, platform: str = "offline") -> Tuple[List[str], List[str]]:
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
        if fpath == index_html:
            # Platform scripts must be injected at build time only.
            errors.extend(AssetParser(rel, allow_sdk=False).check(txt))
        else:
            for pat in CDN_PATTERNS:
                if re.search(pat, txt):
                    errors.append(f"External CDN detected in {rel} (matches {pat}); must be 100% offline")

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

    # 4. Check only the selected output, including nested lazy-loaded chunks.
    crazygames = platform == "crazygames"
    dist = "dist-crazygames" if crazygames else "dist"
    dist_dir = os.path.join(project_dir, dist)
    if not source_only:
        if not os.path.isdir(dist_dir):
            build = "build:crazygames" if crazygames else "build"
            errors.append(f"Missing `{dist}/` build output (run `npm run {build}` first, or pass --source-only)")
        else:
            dist_index = os.path.join(dist_dir, "index.html")
            if not os.path.isfile(dist_index):
                errors.append(f"{dist}/index.html missing")
            total_bytes = 0
            file_count = 0
            for dirpath, _, filenames in os.walk(dist_dir):
                for fn in filenames:
                    fp = os.path.join(dirpath, fn)
                    file_count += 1
                    total_bytes += os.path.getsize(fp)
                    if fn.lower().endswith(MARKUP + TEXT_ASSETS):
                        rel = os.path.relpath(fp, project_dir)
                        parser = AssetParser(rel, crazygames and fp == dist_index)
                        errors.extend(parser.check(read_text(fp)))
            mb = total_bytes / (1024 * 1024)
            if mb > 10.0:
                errors.append(f"Bundle size {mb:.2f} MB exceeds 10 MB hard limit")
            elif mb > 5.0:
                warnings.append(f"Bundle size {mb:.2f} MB exceeds 5 MB target")
            if file_count > 300:
                warnings.append(f"Bundle file count {file_count} exceeds recommended 300 files")

    return errors, warnings


def main() -> int:
    parser = argparse.ArgumentParser(description="Preflight validator for GameSwarm H5 projects.")
    parser.add_argument("project_dir", help="Path to game project directory")
    parser.add_argument("--source-only", action="store_true", help="Skip build output checks")
    parser.add_argument("--platform", choices=("offline", "crazygames"), default="offline",
                        help="Check dist/ (default) or dist-crazygames/ with the official SDK v3")
    args = parser.parse_args()

    errors, warnings = check_project(args.project_dir, args.source_only, args.platform)
    print(f"=== GameSwarm Preflight Check: {args.project_dir} ({args.platform}) ===")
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
