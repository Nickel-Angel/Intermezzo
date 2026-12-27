from __future__ import annotations

from contextlib import asynccontextmanager
from typing import Any

import chess
from fastapi import FastAPI, HTTPException
from .desktop import router
from starlette.middleware.trustedhost import TrustedHostMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from .chess_engine import (
    engine_service,
    extract_tactical_facts,
    get_board_state,
)
from .coach_llm import ask_coach, check_ollama_status
from .config import DEFAULT_OLLAMA_MODEL, WEB_DIR
from .library_store import (
    create_directory,
    delete_library_item,
    ensure_library_root,
    export_annotated_pgn,
    extract_notes_from_pgn_comments,
    list_directory,
    read_library_file,
    save_library_file,
    update_library_notes,
)


@asynccontextmanager
async def lifespan(_: FastAPI):
    ensure_library_root()
    yield
    engine_service.close()


app = FastAPI(
    title="Local Chess Coach",
    description="基于 Stockfish + python-chess + Ollama 本地大模型的中文国际象棋复盘、演绎与教学工具",
    version="0.1.0",
    lifespan=lifespan,
)


class StateRequest(BaseModel):
    fen: str = Field(default=chess.STARTING_FEN, description="标准 FEN 字符串")


class MoveRequest(BaseModel):
    fen: str = Field(description="行棋前的 FEN")
    uci: str = Field(description="UCI 着法字符串，例如 e2e4 或 e7e8q")


class AnalyzeRequest(BaseModel):
    fen: str = Field(description="待分析局面的 FEN")
    time_limit: float = Field(default=0.5, ge=0.1, le=5.0, description="引擎思考时间（秒）")
    multipv: int = Field(default=3, ge=1, le=5, description="返回候选变例数量")
    previous_move: MoveRequest | None = Field(default=None, description="可选的走棋前局面及着法，用于实时评级")


class BotMoveRequest(BaseModel):
    fen: str = Field(description="当前局面 FEN")
    elo: int = Field(default=1200, ge=600, le=3000, description="陪练目标 Elo 强度")
    time_limit: float = Field(default=0.35, ge=0.1, le=2.0)


class ReviewPgnRequest(BaseModel):
    pgn: str = Field(description="标准 PGN 棋谱文本")
    time_per_move: float = Field(default=0.16, ge=0.05, le=1.0, description="每步评估时间（秒）")


class CoachRequest(BaseModel):
    fen: str = Field(description="当前局面 FEN")
    question: str | None = Field(default=None, description="可选：学员自由提问")
    last_move_info: dict[str, Any] | None = Field(
        default=None, description="可选：刚走一步的复盘信息（用于精准点评）"
    )
    model: str = Field(default=DEFAULT_OLLAMA_MODEL, description="Ollama 模型名称")
    enable_thinking: bool = Field(default=False, description="是否开启模型深度思考模式")


class MkdirRequest(BaseModel):
    path: str = Field(description="相对于 library/ 的新子目录路径")


class SaveLibraryRequest(BaseModel):
    path: str = Field(description="相对于 library/ 的保存路径，如 openings/italian.pgn")
    pgn: str = Field(description="标准 PGN 内容")
    notes: dict[str, str] = Field(default_factory=dict, description="稀疏节点笔记字典")


class UpdateNotesRequest(BaseModel):
    path: str = Field(description="相对于 library/ 的 .pgn 文件路径")
    notes: dict[str, str] = Field(default_factory=dict, description="稀疏节点笔记字典")


class ExportPgnRequest(BaseModel):
    pgn: str = Field(description="原始 PGN 文本")
    notes: dict[str, str] = Field(default_factory=dict, description="稀疏节点笔记字典")


@app.get("/api/health")
async def health():
    ollama_info = await check_ollama_status(DEFAULT_OLLAMA_MODEL)
    return {
        "status": "ok",
        "stockfish_ready": engine_service.available,
        "stockfish_path": engine_service.binary_path,
        "ollama": ollama_info,
    }


@app.post("/api/state")
def board_state(req: StateRequest):
    try:
        board = chess.Board(req.fen)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=f"无效 FEN: {exc}") from exc
    return get_board_state(board)


@app.post("/api/move")
def make_move(req: MoveRequest):
    try:
        board = chess.Board(req.fen)
        move = chess.Move.from_uci(req.uci)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=f"参数错误: {exc}") from exc

    if move not in board.legal_moves:
        raise HTTPException(status_code=400, detail=f"非法着法: {req.uci}")

    san = board.san(move)
    facts = extract_tactical_facts(board, move)
    fen_before = board.fen()
    board.push(move)

    return {
        "uci": move.uci(),
        "san": san,
        "from": chess.square_name(move.from_square),
        "to": chess.square_name(move.to_square),
        "fen_before": fen_before,
        "facts": facts,
        "state": get_board_state(board),
    }


@app.post("/api/analyze")
def analyze(req: AnalyzeRequest):
    try:
        return engine_service.analyze_position(
            fen=req.fen,
            time_limit=req.time_limit,
            multipv=req.multipv,
            fen_before=req.previous_move.fen if req.previous_move else None,
            move_uci=req.previous_move.uci if req.previous_move else None,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=f"无效分析参数: {exc}") from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc


@app.post("/api/bot-move")
def bot_move(req: BotMoveRequest):
    try:
        return engine_service.play_bot_move(
            fen=req.fen,
            elo=req.elo,
            time_limit=req.time_limit,
        )
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc


@app.post("/api/review-pgn")
def review_pgn(req: ReviewPgnRequest):
    try:
        res = engine_service.review_pgn(
            pgn_text=req.pgn,
            time_per_move=req.time_per_move,
        )
        res["embedded_notes"] = extract_notes_from_pgn_comments(req.pgn)
        return res
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=f"解析失败: {exc}") from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc


@app.get("/api/library/list")
def api_library_list(dir: str = ""):
    try:
        return list_directory(dir)
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/api/library/mkdir")
def api_library_mkdir(req: MkdirRequest):
    try:
        return create_directory(req.path)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.get("/api/library/file")
def api_library_file(path: str):
    try:
        return read_library_file(path)
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/api/library/save")
def api_library_save(req: SaveLibraryRequest):
    try:
        return save_library_file(req.path, req.pgn, req.notes)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc


@app.put("/api/library/notes")
def api_library_notes(req: UpdateNotesRequest):
    try:
        return update_library_notes(req.path, req.notes)
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.delete("/api/library/delete")
def api_library_delete(path: str):
    try:
        return delete_library_item(path)
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/api/library/export-pgn")
def api_library_export_pgn(req: ExportPgnRequest):
    try:
        return {"pgn": export_annotated_pgn(req.pgn, req.notes)}
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/api/coach")
async def coach(req: CoachRequest):
    try:
        return await ask_coach(
            engine=engine_service,
            fen=req.fen,
            question=req.question,
            last_move_info=req.last_move_info,
            model=req.model,
            enable_thinking=req.enable_thinking,
        )
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"调用本地 Ollama 失败: {exc}") from exc


app.add_middleware(TrustedHostMiddleware, allowed_hosts=["127.0.0.1", "localhost", "testserver"])
app.include_router(router)
if WEB_DIR.exists():
    app.mount("/", StaticFiles(directory=str(WEB_DIR), html=True), name="desktop")
