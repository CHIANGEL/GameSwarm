"""Run with python3 -m unittest scripts.test_dispatch_project."""

import tempfile
import unittest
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


if __name__ == "__main__":
    unittest.main()
