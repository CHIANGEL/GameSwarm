"""Run with python3 -m unittest discover -s qa -p test_check_bundle.py."""

import tempfile
import unittest
from pathlib import Path

if __package__:
    from .check_bundle import check_project
else:
    from check_bundle import check_project


SDK_URL = "https://sdk.crazygames.com/crazygames-sdk-v3.js"
SDK = f'<script src="{SDK_URL}"></script>'
APP = '<script type="module" src="./assets/app.js"></script>'


class BundleCheck(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        (self.root / "src/core").mkdir(parents=True)
        (self.root / "src/main.ts").write_text("window.__GAME_DEBUG__ = {}; // visibilitychange")
        (self.root / "vite.config.ts").write_text("export default { base: './' }")
        self.offline = self.root / "dist/index.html"
        self.crazy = self.root / "dist-crazygames/index.html"
        for index in (self.offline, self.crazy):
            (index.parent / "assets").mkdir(parents=True)
            (index.parent / "assets/app.js").write_text("console.log('ok')")
        self.offline.write_text(APP)
        self.crazy.write_text(SDK + APP)

    def test_independent_outputs(self):
        self.assertEqual(check_project(self.root, False), ([], []))
        self.assertEqual(check_project(self.root, False, "crazygames"), ([], []))
        self.offline.write_text(SDK + APP)
        self.assertTrue(check_project(self.root, False)[0])
        self.assertEqual(check_project(self.root, False, "crazygames"), ([], []))
        self.crazy.unlink()
        self.assertTrue(check_project(self.root, False, "crazygames")[0])
        self.assertEqual(check_project(self.root, True), ([], []))

    def test_requires_one_executable_sdk_script(self):
        for markup in (
            "", f"<!-- {SDK} -->", f"<template>{SDK}</template>", SDK * 2, SDK.replace("v3.js", "v2.js"),
            SDK.replace("v3.js", "v3.js?cache=1"), SDK.replace("script ", "script nomodule "),
            SDK.replace("script ", 'script type="application/json" '), f'<img src="{SDK_URL}">',
        ):
            with self.subTest(markup=markup):
                self.crazy.write_text(markup + APP)
                self.assertTrue(check_project(self.root, False, "crazygames")[0])

    def test_sdk_cannot_be_hardcoded_in_source(self):
        (self.root / "index.html").write_text(SDK + APP)
        self.assertTrue(check_project(self.root, True)[0])
        self.assertTrue(check_project(self.root, False, "crazygames")[0])

    def test_no_other_links_even_with_sdk(self):
        for link in (
            '<script src="https://sdk.crazygames.com/other.js"></script>',
            '<img src=//new.cdn.example/logo.png>', '<link href="/styles.css">',
            '<img srcset="local.png 1x, //new.cdn.example/logo.png 2x">',
            '<style>@import "https://custom.example/font";</style>',
            '<script>fetch("https://other.example/")</script>',
        ):
            with self.subTest(link=link):
                self.crazy.write_text(SDK + APP + link)
                self.assertTrue(check_project(self.root, False, "crazygames")[0])

    def test_scan_built_chunks(self):
        for filename, contents in (
            ("other.html", SDK), ("lazy.js", f'const src = "{SDK_URL}"'),
            ("fonts.css", "a{background:url(//other.example/x)}"),
            ("assets.json", r'{"url":"https:\/\/other.example\/atlas.png"}'),
        ):
            for index, platform in ((self.offline, "offline"), (self.crazy, "crazygames")):
                with self.subTest(filename=filename, platform=platform):
                    asset = index.parent / "assets" / filename
                    asset.write_text(contents)
                    self.assertTrue(check_project(self.root, False, platform)[0])
                    asset.unlink()

    def test_local_svg_and_data_uri(self):
        self.offline.write_text(APP + '<svg xmlns="http://www.w3.org/2000/svg"></svg>'
                                '<img src="data:image/png;base64,AAAA">')
        self.assertEqual(check_project(self.root, False), ([], []))

    def test_threejs_and_css_namespace_constants(self):
        for index, platform in ((self.offline, "offline"), (self.crazy, "crazygames")):
            assets = index.parent / "assets"
            for scheme in ("http", "https"):
                with self.subTest(scheme=scheme, platform=platform):
                    base = f"{scheme}://www.w3.org"
                    (assets / "app.js").write_text(
                        f'function ha(n){{return document.createElementNS("{base}/1999/xhtml",n)}}'
                        f"const SVG_NS='{base}/2000/svg';"
                        f'el.setAttributeNS(`{base}/1999/xlink`,"href","#id");'
                    )
                    (assets / "vector.css").write_text(
                        f'@namespace url({base}/1999/xhtml); @namespace svg "{base}/2000/svg";'
                        f"@namespace xlink url('{base}/1999/xlink');"
                    )
                    self.assertEqual(check_project(self.root, False, platform), ([], []))

    def test_inline_and_escaped_namespaces(self):
        self.offline.write_text(APP + r"""
            <script>document.createElementNS("http:\/\/www.w3.org\/1999\/xhtml","canvas")</script>
            <style>@namespace svg url("https://www.w3.org/2000/svg");</style>""")
        (self.offline.parent / "assets/app.js").write_text(
            'const a="http://www.w3.org/2000/svg",b="https://www.w3.org/1999/xlink";'
            'document.createElementNS(a,"svg").setAttributeNS(b,"href","#local");'
            """const mark='<svg xmlns="http://www.w3.org/2000/svg"></svg>';"""
        )
        self.assertEqual(check_project(self.root, False), ([], []))

    def test_namespace_exception_does_not_allow_network_urls(self):
        ns = "https://www.w3.org/2000/svg"
        good = f'document.createElementNS("{ns}","svg");'
        for ext, contents in (
            ("js", good + 'import("https://cdn.example/app.js")'),
            ("js", f'const a="{ns}",b="https://cdn.example/x.js";'),
            ("mjs", good + 'fetch("//cdn.example/a")'),
            ("cjs", good + f'fetch("{ns}")'),
            ("js", f'script.src="{ns}"'),
            ("js", f'const ns="{ns}/extra.js";'),
            ("js", f'document.createElementNS("{ns}?query","svg")'),
            ("js", f'document.createElementNS("{ns}"+"/more","svg")'),
            ("js", good.replace("www.w3.org", "www.w3.org.example")),
            ("css", f'@namespace svg "{ns}";body{{background:url({ns})}}'),
            ("css", f'@import "{ns}";'),
            ("html", f'<script src="{ns}"></script>'),
            ("json", f'{{"src":"{ns}"}}'),
        ):
            with self.subTest(contents=contents):
                chunk = self.offline.parent / "assets" / ("chunk." + ext)
                chunk.write_text(contents)
                self.assertTrue(check_project(self.root, False)[0])
                chunk.unlink()


if __name__ == "__main__":
    unittest.main()
