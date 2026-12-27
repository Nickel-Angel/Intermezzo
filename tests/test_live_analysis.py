import unittest
from unittest.mock import patch

import chess
from fastapi import HTTPException

from app.chess_engine import engine_service, format_score_values
from app.main import AnalyzeRequest, MoveRequest, analyze


def search_result(move, white_cp):
    return move, [{
        "first_move_uci": move, "first_move_san": move,
        "score": format_score_values("cp", white_cp, chess.WHITE),
    }]


def request_for(*moves):
    board = chess.Board()
    for san in moves:
        fen = board.fen()
        move = board.push_san(san)
    return AnalyzeRequest(fen=board.fen(), previous_move=MoveRequest(fen=fen, uci=move.uci()))


class LiveAnalysisTests(unittest.TestCase):
    def test_mover_perspective_and_refresh(self):
        for moves, cp in [(("f3",), -700), (("e4", "f6"), 700)]:
            req = request_for(*moves)
            responses = [
                search_result("d2d4" if cp < 0 else "e7e5", 0), search_result("e2e4", cp),
                search_result(req.previous_move.uci, 0), search_result("e2e4", 0),
            ]
            with self.subTest(moves=moves), patch.object(engine_service, "_run_search", side_effect=responses) as search:
                self.assertEqual(analyze(req)["move_grade"], "blunder")
                self.assertEqual(analyze(req)["move_grade"], "book")
                self.assertEqual(search.call_count, 4)
                self.assertEqual([c.kwargs["multipv"] for c in search.call_args_list], [1, 3, 1, 3])

    def test_mate_needs_no_search_after_move(self):
        req = request_for("f3", "e5", "g4", "Qh4#")
        with patch.object(engine_service, "_run_search", return_value=search_result("d8h4", -10000)) as search:
            result = analyze(req)
            search.assert_called_once()
        self.assertEqual(result["move_grade"], "best")
        self.assertEqual(result["score"]["text"], "0-1")
        self.assertEqual(result["lines"], [])

    def test_inconsistent_previous_move_is_rejected(self):
        req = request_for("e4")
        req.previous_move.uci = "d2d4"
        with patch.object(engine_service, "_run_search") as search:
            with self.assertRaises(HTTPException) as error:
                analyze(req)
            self.assertEqual(error.exception.status_code, 400)
            search.assert_not_called()

    def test_plain_position_and_missing_scores_have_no_rating(self):
        with patch.object(engine_service, "_run_search", return_value=(None, [])) as search:
            self.assertNotIn("move_grade", analyze(AnalyzeRequest(fen=chess.STARTING_FEN)))
            search.assert_called_once()
            self.assertNotIn("move_grade", analyze(request_for("e4")))
