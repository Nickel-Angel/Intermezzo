import unittest
from tempfile import TemporaryDirectory
from pathlib import Path
from unittest.mock import patch

from fastapi import HTTPException
from app import desktop
from app.library_store import extract_notes_from_pgn_comments


class DesktopTests(unittest.TestCase):
    def test_library_roundtrip(self):
        for pgn in Path("library").rglob("*.pgn"):
            with self.subTest(path=pgn):
                from app.library_store import read_library_file
                game = read_library_file(pgn.relative_to("library").as_posix())
                parsed = desktop.parse_pgn(desktop.PGN(pgn=game["pgn"]))
                self.assertTrue(parsed["moves"])
                with TemporaryDirectory() as tmp, patch.object(desktop, "BASE_DIR", Path(tmp)):
                    out = desktop.export_file(desktop.Export(**game))
                    self.assertTrue((Path(tmp) / out["path"]).is_file())
                    self.assertEqual(set(extract_notes_from_pgn_comments(out["pgn"])),set(game["notes"]))

    def test_caching(self):
        with TemporaryDirectory() as tmp, patch.object(desktop,"SESSION",Path(tmp)/"cache.json"):
            self.assertIsNone(desktop.session())
            desktop.save_session({"version":1,"name":"复盘"})
            self.assertEqual(desktop.session()["name"],"复盘")

    def test_empty(self):
        with self.assertRaises(HTTPException):
            desktop.parse_pgn(desktop.PGN(pgn=""))
