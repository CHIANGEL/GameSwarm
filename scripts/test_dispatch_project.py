"""Run with python3 -m unittest scripts.test_dispatch_project."""

import io
import json
import tempfile
import unittest
from contextlib import redirect_stdout
from pathlib import Path
from unittest.mock import patch

if __package__:
    from . import dispatch_project as dispatch
else:
    import dispatch_project as dispatch


class SaveNamespaceTest(unittest.TestCase):
    def test_slug_validation(self):
        for slug in ("a-b", "001-voxel-jam", "a" * 49):
            self.assertTrue(dispatch.validate_slug(slug), slug)
        for slug in ("h5-game-starter", "ab", "a" * 50, "abc\n", "A-b", "-ab", "ab-", "a--b", "a:b", "a/b"):
            self.assertFalse(dispatch.validate_slug(slug), slug)

    def test_starter_copy(self):
        original = (Path(dispatch.TEMPLATE_DIR) / "src/main.ts").read_text(encoding="utf-8")
        with tempfile.TemporaryDirectory() as tmp:
            starter = Path(tmp) / "starter"
            entry = starter / "src/main.ts"
            entry.parent.mkdir(parents=True)
            entry.write_text(original, encoding="utf-8")
            for name in ("node_modules", "dist", "dist-crazygames"):
                (starter / name).mkdir()

            with patch.object(dispatch, "TEMPLATE_DIR", str(starter)):
                for slug in ("one-game", "two-game"):
                    target = Path(tmp) / slug
                    dispatch.copy_starter(slug, str(target))
                    self.assertEqual(list(target.iterdir()), [target / "src"])
                    source = (target / "src/main.ts").read_text(encoding="utf-8")
                    self.assertIn(f"gameId: '{slug}',", source)
                    self.assertNotIn("gameId: 'h5-game-starter',", source)
                self.assertEqual(entry.read_text(encoding="utf-8"), original)

                for invalid in ("// gameId: 'h5-game-starter',", original + "\n" + original):
                    entry.write_text(invalid, encoding="utf-8")
                    target = Path(tmp) / "mistake"
                    with self.assertRaisesRegex(ValueError, "gameId"):
                        dispatch.copy_starter("mistake", str(target))
                    self.assertFalse(target.exists())


class PortalDispatchTest(unittest.TestCase):
    def test_cover_priority_and_metadata(self):
        with tempfile.TemporaryDirectory() as tmp:
            assets = Path(tmp)
            self.assertIsNone(dispatch.pitch_cover(assets, {}))
            for name in ("asset_sheet.jpg", "mockup_gameplay.jpeg", "hero.webp"):
                (assets / name).touch()
            self.assertEqual(dispatch.pitch_cover(assets, {}).name, "mockup_gameplay.jpeg")
            (assets / "key_art.png").touch()
            self.assertEqual(dispatch.pitch_cover(assets, {}).name, "key_art.png")
            pitch = {
                "assets": {"key_art": "assets/hero.webp"},
                "working_title": "Old Name (旧名)", "one_line_pitch": "旧介绍",
                "cn_title": "新名", "tagline": "新介绍", "genre": "Puzzle",
            }
            self.assertEqual(dispatch.pitch_cover(assets, pitch).name, "hero.webp")
            self.assertEqual(dispatch.portal_fields(pitch), {
                "cover": "cover.jpg", "cn_title": "新名", "tagline": "新介绍", "genre": "Puzzle",
            })

    def test_staged_cover_is_outside_game_bundle(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            pitch = root / "pitch"
            (pitch / "assets").mkdir(parents=True)
            (pitch / "pitch.json").write_text(json.dumps({
                "greenlight_status": "APPROVED",
                "working_title": "Paper Planes（纸飞机）",
                "one_line_pitch": "掠过云海，穿越星环。",
            }), encoding="utf-8")
            (pitch / "pitch.html").touch()
            (pitch / "PITCH.md").touch()
            art = pitch / "assets" / "key_art.jpg"
            art.write_bytes(b"\xff\xd8\xff\xe0fixture\xff\xd9")
            argv = ["dispatch_project.py", "--slug", "paper-planes", "--title", "Paper Planes",
                    "--pitch-dir", str(pitch)]
            with patch.object(dispatch, "GAMES_DIR", str(root / "output")), \
                 patch.object(dispatch, "detect_orca_repo_kind", return_value=None), \
                 patch.object(dispatch, "update_ledger"), patch("sys.argv", argv), redirect_stdout(io.StringIO()):
                self.assertEqual(dispatch.main(), 0)
            project = root / "output" / "paper-planes"
            meta = json.loads((project / "GAME_META.json").read_text(encoding="utf-8"))
            self.assertEqual(meta["cover"], "cover.jpg")
            self.assertEqual((project / meta["cover"]).read_bytes(), art.read_bytes())
            self.assertEqual(meta["cn_title"], "纸飞机")
            self.assertEqual(meta["tagline"], "掠过云海，穿越星环。")
            self.assertEqual(meta["genre"], "Arcade")
            self.assertFalse((project / "dist").exists())
            self.assertFalse((project / "dist-crazygames").exists())


if __name__ == "__main__":
    unittest.main()
