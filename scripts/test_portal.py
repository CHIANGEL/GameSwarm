"""Arcade regression tests. Run with python3 -B -m unittest scripts.test_portal."""

import io
import json
import struct
import tempfile
import unittest
import zlib
from contextlib import redirect_stdout
from pathlib import Path
from unittest.mock import patch

if __package__:
    from . import build_portal_index as portal, publish_to_games_repo as publisher
    from .portal_assets import find_cover, image_size, sync_card
else:
    import build_portal_index as portal
    import publish_to_games_repo as publisher
    from portal_assets import find_cover, image_size, sync_card


def png(width=32, height=18):
    def chunk(kind, payload):
        return struct.pack(">I", len(payload)) + kind + payload + struct.pack(">I", zlib.crc32(kind + payload))

    header = struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0)
    pixels = (b"\x00" + b"\x73\x59\xfc" * width) * height
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", header) + chunk(b"IDAT", zlib.compress(pixels)) + chunk(b"IEND", b"")


def write(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(data)
    return path


class PortalTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.games = self.root / "sources"
        self.site = self.root / "stage"
        self.game = self.games / "test-arcade"
        self.dest = self.site / self.game.name
        self.meta = {"title": "Fire & Ice", "cn_title": "冰与火", "genre": "Puzzle",
                     "tagline": "找准时机，踏过冰面。", "internal_playtest_score": 8.86, "level_count": 32}
        write(self.game / "GAME_META.json", json.dumps(self.meta).encode())
        write(self.dest / "index.html", b"live game")

    def run_local(self, *args):
        argv = ["publish", "--refresh-portal", "--stage-dir", str(self.site), *args]
        with patch("sys.argv", argv), patch.object(publisher, "GAMES_SRC_DIR", str(self.games)), \
                patch.object(publisher, "ensure_stage_repo", side_effect=AssertionError("unexpected Git")), \
                redirect_stdout(io.StringIO()):
            self.assertEqual(publisher.main(), 0)
        return (self.site / "index.html").read_text(encoding="utf-8")

    def test_header_dimensions(self):
        # Synthetic headers exercise JPEG marker skipping and each WebP encoding.
        jpeg = b"\xff\xd8\xff\xe1\0\x06meta\xff\xc2\0\x11\x08\0\x12\0\x20"
        webp = b"RIFF" + bytes(4) + b"WEBP"
        for header in [
            jpeg, png(), webp + b"VP8 " + bytes(7) + b"\x9d\x01\x2a" + struct.pack("<HH", 32, 18),
            webp + b"VP8L" + bytes(4) + b"\x2f" + struct.pack("<I", 31 | (17 << 14)) + bytes(5),
            webp + b"VP8X" + bytes(8) + b"\x1f\0\0\x11\0\0",
        ]:
            with self.subTest(header=header[:16]):
                self.assertEqual(image_size(write(self.game / "sample", header)), (32, 18))
        self.assertIsNone(image_size(write(self.game / "sample", jpeg[:10])))

    def test_priority_and_first_landscape(self):
        write(self.game / "qa_report/00-mobile.png", png(18, 32))
        write(self.game / "qa_report/02-other.png", png())
        for name in ("qa_report/01-desktop.png", "concept_art/mockup_gameplay.png", "concept_art/key_art.png",
                     "cover.webp", "cover.png", "cover.jpeg", "cover.jpg"):
            expected = write(self.game / name, png())
            self.assertEqual(find_cover(self.game), expected)
        write(self.game / "cover.jpg", b"corrupt")
        self.assertEqual(find_cover(self.game).name, "cover.jpeg")

    def test_refresh_updates_only_already_published_games(self):
        write(self.game / "concept_art/key_art.png", png())
        write(self.games / "never-published/cover.png", png())
        write(self.dest / "cover.jpg", b"obsolete")
        write(self.dest / "assets/app.js", b"live build")
        write(self.site / "archived/index.html", b"other")
        write(self.site / "archived/cover.png", png(18, 32))
        write(self.site / "archived/GAME_META.json", b'{"title":"Archive","playtest_score":9}')
        html = self.run_local()
        self.assertEqual(html, self.run_local())
        self.assertEqual((self.dest / "cover.png").read_bytes(), png())
        self.assertEqual((self.dest / "index.html").read_bytes(), b"live game")
        self.assertEqual((self.dest / "assets/app.js").read_bytes(), b"live build")
        self.assertFalse((self.dest / "cover.jpg").exists())
        self.assertFalse((self.site / "never-published").exists())
        self.assertFalse((self.site / ".git").exists())
        self.assertIn("./archived/cover.png", html)
        self.assertIn("Archive", html)
        self.assertIn("9.00", html)
        self.assertIn('class="backdrop"', html)
        self.meta["title"] = "New name"
        write(self.game / "GAME_META.json", json.dumps(self.meta).encode())
        self.assertIn("New name", self.run_local())
        self.assertEqual(json.loads((self.dest / "GAME_META.json").read_text()), self.meta)

    def test_publish_preflights_and_keeps_both_bundles_untouched(self):
        write(self.game / "vite.config.ts", b"export default {base:'./'}")
        write(self.game / "src/core/state.ts", b"export const level = 1;")
        write(self.game / "src/main.ts", b"window.__GAME_DEBUG__ = {}; // visibilitychange")
        for folder in ("dist", "dist-crazygames"):
            write(self.game / folder / "index.html", folder.encode())
        write(self.game / "cover.png", png())
        html = self.run_local("--slug", self.game.name)
        self.assertIn('src="./test-arcade/cover.png" loading="lazy"', html)
        self.assertIn('href="./test-arcade/"', html)
        self.assertIn("8.86", html)
        self.assertIn("32 levels", html)
        self.assertIn("Fire &amp; Ice", html)
        self.assertIn(self.meta["cn_title"], html)
        self.assertIn(self.meta["tagline"], html)
        self.assertNotIn("https://", html)
        self.assertEqual((self.dest / "index.html").read_bytes(), b"dist")
        for folder in ("dist", "dist-crazygames"):
            self.assertEqual(list((self.game / folder).iterdir()), [self.game / folder / "index.html"])
            self.assertEqual((self.game / folder / "index.html").read_bytes(), folder.encode())

    def test_missing_or_untrusted_metadata_does_not_create_links_or_fake_scores(self):
        write(self.game / "GAME_META.json", json.dumps({
            "title": '<script src="x">', "genre": '"><img>', "cover": "https://example.com/cover.jpg",
            "tagline": "<b>unsafe</b>", "score": "NaN",
        }).encode())
        write(self.game / "qa_report/phone.png", png(18, 32))
        sync_card(self.game, self.dest)
        html = portal.render_html(portal.collect_games(str(self.site)))
        for forbidden in ("<script", "<img", "<b>unsafe", "https://", 'class="rating"', 'class="levels"'):
            self.assertNotIn(forbidden, html)
        self.assertIn('class="placeholder"', html)
        self.assertIn("&lt;script", html)
        self.assertIn("New games", portal.render_html([]))

    def test_catalog_fills_gaps_and_team_metadata_wins(self):
        slug = "015-pinwheel-pack-jam"
        write(self.site / slug / "index.html", b"")
        write(self.site / slug / "GAME_META.json", b'{"title":"Updated","genre":"Arcade","levels":45}')
        game = portal.collect_games(str(self.site))[0]
        self.assertEqual((game["title"], game["genre"], game["level_count"]), ("Updated", "Arcade", 45))
        self.assertTrue(game["cn_title"] and game["tagline"])


if __name__ == "__main__":
    unittest.main()
