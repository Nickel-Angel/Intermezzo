"""用独立临时棋谱库验证命令行、伴生文件和 PGN 的往返。"""
import io
import json
import sys
import tempfile
import unittest
from contextlib import redirect_stderr, redirect_stdout
from pathlib import Path
from unittest.mock import patch

import chess.pgn

from app import library_store as store
from app.note_arrows import resolve_arrows
from scripts import chess_notes as cli


class NoteArrowTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        library = patch.object(store, "LIBRARY_DIR", self.root)
        library.start()
        self.addCleanup(library.stop)
        self.pgn = self.root / "test.pgn"
        self.pgn.write_text("1. e4 e5 2. Nf3 Nc6 *\n", encoding="utf-8")
        self.sidecar = store.notes_path_for(self.pgn)
        self.batch = self.root / "input.json"

    def command(self, action, *args):
        output = io.StringIO()
        with patch.object(sys, "argv", ["chess_notes.py", action, self.pgn.name, *args]):
            with redirect_stdout(output), redirect_stderr(output):
                cli.main()
        return output.getvalue()

    def test_single_edits_and_sparse_cleanup(self):
        def edit(*args):
            self.command("set-note", "--moves", "1. e4 e5", *args)
            return store.load_notes_file(self.pgn).get("e2e4 e7e5")

        self.assertIsNone(edit("--arrows", "G:Nf3", "--dry-run"))
        self.assertEqual(edit("--arrows", "G:Nf3", "B:Bc4"), "[%cal Gg1f3,Bf1c4]")
        self.assertEqual(edit("--text", "计划"), "计划\n[%cal Gg1f3,Bf1c4]")
        self.assertEqual(edit("--arrow", "Yd1h5"), "计划\n[%cal Yd1h5]")
        self.assertEqual(edit("--clear-arrows"), "计划")
        self.assertEqual(edit("--text", "更新 [%cal Rf1c4]"), "更新\n[%cal Rf1c4]")
        self.assertEqual(edit("--clear-text"), "[%cal Rf1c4]")
        self.assertIsNone(edit("--delete"))
        self.assertFalse(self.sidecar.exists())

    def test_batch_and_export(self):
        original = self.pgn.read_bytes()
        data = {
            "root": {"arrows": ["G:e4", "B:d2d4"]},
            "1. e4": "旧格式",
            "1. e4 e5 2. Nf3 f6": {"text": "诱离", "arrows": ["G:Nxe5", "Yd1h5"]},
        }
        self.batch.write_text(json.dumps(data), encoding="utf-8-sig")
        self.command("batch-set", "--json", str(self.batch))
        notes = json.loads(self.sidecar.read_text(encoding="utf-8"))["notes"]
        self.assertEqual(notes[""], "[%cal Ge2e4,Bd2d4]")
        self.assertEqual(notes["e2e4 e7e5 g1f3 f7f6"], "诱离\n[%cal Gf3e5,Yd1h5]")
        self.assertIn("绿 f3->e5", self.command("inspect", "--moves", "e4 e5 Nf3 f6"))
        out = self.root / "annotated.pgn"
        self.command("export-pgn", "--out", str(out))
        exported = out.read_text(encoding="utf-8")
        self.assertEqual(store.extract_notes_from_pgn_comments(exported), notes)
        game = chess.pgn.read_game(io.StringIO(exported))
        self.assertEqual([a.pgn() for a in game[0][0][0][1].arrows()], ["Gf3e5", "Yd1h5"])
        self.assertEqual(self.pgn.read_bytes(), original)

        self.batch.write_text('{"root":{"arrows":[]},"e4":{"arrows":["R:c5"]}}', encoding="utf-8")
        self.command("batch-set", "--json", str(self.batch))
        merged = store.load_notes_file(self.pgn)
        self.assertNotIn("", merged)
        self.assertEqual(merged["e2e4"], "旧格式\n[%cal Rc7c5]")
        self.command("batch-set", "--json", str(self.batch), "--replace")
        self.assertEqual(store.load_notes_file(self.pgn), {"e2e4": "[%cal Rc7c5]"})

    def test_invalid_batch_never_overwrites_notes(self):
        self.command("set-note", "--moves", "root", "--text", "保留")
        before = self.sidecar.read_bytes()
        for invalid in [
            {"arrows": ["G:Nf3"]}, {"arrows": ["Ga1a1"]}, {"arrows": ["Rx1a2"]},
            {"arrows": ["G:e5", "Be7e5"]}, {"arrows": ["Ze7e5"]}, {"arrows": "Ge7e5"},
            {"text": "[%cal Be7e5]", "arrows": []}, "[%cal Ge7e9]", {"arrow": []},
        ]:
            with self.subTest(invalid=invalid):
                self.batch.write_text(json.dumps({"root": "改动", "e4": invalid}), encoding="utf-8")
                with self.assertRaises(SystemExit):
                    self.command("batch-set", "--json", str(self.batch), "--replace")
                self.assertEqual(self.sidecar.read_bytes(), before)

    def test_duplicate_paths_and_corrupt_file(self):
        for raw in ['{"e4":"a","e4":"b"}', '{"e4":"a","e2e4":"b"}', '{"e4 e4":"a"}']:
            self.batch.write_text(raw, encoding="utf-8")
            with self.assertRaises(SystemExit):
                self.command("batch-set", "--json", str(self.batch))
            self.assertFalse(self.sidecar.exists())
        self.sidecar.write_bytes(b"{")
        with self.assertRaises(SystemExit):
            self.command("set-note", "--moves", "root", "--arrows", "G:e4")
        self.assertEqual(self.sidecar.read_bytes(), b"{")

    def test_custom_setup_and_promotion(self):
        board = chess.Board("7k/P7/8/8/8/8/8/4K3 w - - 0 1")
        self.assertEqual(resolve_arrows(board, ["B:a8=Q+", "Rh8h1"]), ["Ba7a8", "Rh8h1"])
        with self.assertRaises(ValueError):
            resolve_arrows(board, ["R:h8h1"])
