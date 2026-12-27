"""Desktop session storage and PGN operations independent of Stockfish."""
import io
import json
import os
from pathlib import Path
from tempfile import NamedTemporaryFile
from typing import Any

import chess.pgn
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from .config import BASE_DIR
from .library_store import extract_notes_from_pgn_comments, export_annotated_pgn

router = APIRouter(prefix="/api")
SESSION = BASE_DIR / ".local" / "session.json"


@router.get("/session")
def session():
    if not SESSION.exists():
        return None
    return json.loads(SESSION.read_text(encoding="utf-8"))


@router.put("/session")
def save_session(payload: dict[str, Any]):
    SESSION.parent.mkdir(exist_ok=True)
    with NamedTemporaryFile(mode="w", dir=SESSION.parent, encoding="utf-8", delete=False) as f:
        json.dump(payload, f, ensure_ascii=False)
    os.replace(f.name, SESSION)
    return {"ok": True}


class PGN(BaseModel):
    pgn: str


@router.post("/parse-pgn")
def parse_pgn(req: PGN):
    try:
        game = chess.pgn.read_game(io.StringIO(req.pgn.strip().lstrip("\ufeff")))
        if not game or game.errors or not game.variations:
            raise ValueError("棋谱为空或包含非法走法，请检查 PGN。")
        board = game.board()
        initial = board.fen()
        moves = []
        for move in game.mainline_moves():
            item = {"uci": move.uci(), "san": board.san(move), "fen_before": board.fen()}
            board.push(move)
            moves.append({**item, "fen_after": board.fen()})
        return dict(headers=dict(game.headers), initial_fen=initial, moves=moves,
                    embedded_notes=extract_notes_from_pgn_comments(req.pgn))
    except ValueError as exc:
        raise HTTPException(400, str(exc)) from exc


class Export(PGN):
    notes: dict[str, str]


@router.post("/export")
def export_file(req: Export):
    try:
        text = export_annotated_pgn(req.pgn, req.notes)
    except ValueError as exc:
        raise HTTPException(400, str(exc)) from exc
    dest = BASE_DIR / "exports"
    dest.mkdir(exist_ok=True)
    with NamedTemporaryFile(mode="w", prefix="review-", suffix=".pgn",
                            dir=dest, encoding="utf-8", delete=False) as f:
        f.write(text)
    return {"path": str(Path(f.name).relative_to(BASE_DIR)), "pgn": text}
