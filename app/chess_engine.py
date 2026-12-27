from __future__ import annotations

import io
import math
import subprocess
import threading
from dataclasses import dataclass
from typing import Any

import chess
import chess.pgn

from .config import (
    DEFAULT_ANALYSIS_TIME,
    DEFAULT_MULTIPV,
    ENGINE_HASH_MB,
    ENGINE_THREADS,
    find_stockfish_binary,
)

PIECE_NAMES_ZH = {
    chess.PAWN: "兵",
    chess.KNIGHT: "马",
    chess.BISHOP: "象",
    chess.ROOK: "车",
    chess.QUEEN: "后",
    chess.KING: "王",
}

PIECE_VALUES = {
    chess.PAWN: 1,
    chess.KNIGHT: 3,
    chess.BISHOP: 3,
    chess.ROOK: 5,
    chess.QUEEN: 9,
    chess.KING: 0,
}

STARTING_COUNTS = {
    chess.QUEEN: 1,
    chess.ROOK: 2,
    chess.BISHOP: 2,
    chess.KNIGHT: 2,
    chess.PAWN: 8,
}

GRADE_META = {
    "brilliant": {"label": "妙手", "symbol": "!!"},
    "great": {"label": "精彩", "symbol": "!"},
    "best": {"label": "最佳", "symbol": "★"},
    "excellent": {"label": "优秀", "symbol": "✓"},
    "good": {"label": "良好", "symbol": "○"},
    "book": {"label": "谱着", "symbol": "book"},
    "inaccuracy": {"label": "不精确", "symbol": "?!"},
    "mistake": {"label": "失误", "symbol": "?"},
    "blunder": {"label": "昏招", "symbol": "??"},
}


def cp_to_win_pct(cp: int) -> float:
    """白方视角 centipawn 转胜率百分比（0~100）。"""
    clamped = max(-2000, min(2000, cp))
    return 50.0 + 50.0 * (2.0 / (1.0 + math.exp(-0.00368208 * clamped)) - 1.0)


def move_accuracy(win_before: float, win_after: float) -> float:
    """根据行棋方视角的胜率损失计算单步精准度（0~100）。"""
    loss = max(0.0, win_before - win_after)
    acc = 103.1668 * math.exp(-0.04354 * loss) - 3.1669
    return max(0.0, min(100.0, acc))


def estimate_elo(accuracy: float) -> int:
    """基于整盘精准度粗略估算 Chess.com 风格本局表现分。"""
    acc = max(20.0, min(99.5, accuracy))
    elo = int(round(400 + (acc / 100.0) ** 2.2 * 2350))
    return max(400, min(2800, (elo // 50) * 50))


def format_score_values(score_type: str, score_val: int, turn: chess.Color) -> dict[str, Any]:
    """将 UCI（当前行棋方视角）的 score cp/mate 转换为白方视角统一结构。"""
    white_val = score_val if turn == chess.WHITE else -score_val
    if score_type == "mate":
        text = f"M{white_val}" if white_val > 0 else f"-M{abs(white_val)}"
        cp_equiv = 10000 if white_val > 0 else -10000
        win_pct = 100.0 if white_val > 0 else 0.0
        return {
            "type": "mate",
            "value": white_val,
            "cp_equiv": cp_equiv,
            "win_pct": win_pct,
            "text": text,
        }
    sign = "+" if white_val > 0 else ""
    return {
        "type": "cp",
        "value": white_val,
        "cp_equiv": white_val,
        "win_pct": round(cp_to_win_pct(white_val), 2),
        "text": f"{sign}{white_val / 100:.2f}",
    }


def classify_move_chesscom(
    ply: int,
    is_best_move: bool,
    win_loss: float,
    eval_loss_cp: int,
    is_sacrifice: bool = False,
    mover_win_after: float = 50.0,
    is_checkmate: bool = False,
) -> tuple[str, str, str]:
    """Chess.com 风格着法分级，返回 (code, label, symbol)。"""
    # 前 4 半回合且走得稳健视为开局书着法
    if is_checkmate:
        code = "best"
    elif ply <= 4 and win_loss <= 3.0 and eval_loss_cp <= 45:
        code = "book"
    elif is_best_move and is_sacrifice and mover_win_after >= 55.0:
        code = "brilliant"
    elif is_best_move and ply > 6 and win_loss <= 0.5 and eval_loss_cp == 0 and mover_win_after >= 65.0:
        code = "great"
    elif is_best_move or win_loss <= 1.2:
        code = "best"
    elif win_loss <= 3.2:
        code = "excellent"
    elif win_loss <= 6.5:
        code = "good"
    elif win_loss <= 12.5:
        code = "inaccuracy"
    elif win_loss <= 22.0:
        code = "mistake"
    else:
        code = "blunder"

    meta = GRADE_META[code]
    return code, meta["label"], meta["symbol"]


def terminal_score(outcome: chess.Outcome) -> dict[str, Any]:
    if outcome.winner is None:
        return format_score_values("cp", 0, chess.WHITE)
    white_won = outcome.winner == chess.WHITE
    return {
        "type": "mate", "value": 0, "cp_equiv": 10000 if white_won else -10000,
        "win_pct": 100.0 if white_won else 0.0, "text": outcome.result(),
    }


def evaluate_move(
    before: chess.Board, after: chess.Board, move: chess.Move,
    prev_score: dict[str, Any], curr_score: dict[str, Any],
    best_uci: str | None, ply: int,
) -> dict[str, Any]:
    """实时试走和整盘复盘共用同一套行棋方视角的评级规则。"""
    piece = before.piece_at(move.from_square)
    captured = before.piece_at(move.to_square)
    value = PIECE_VALUES[piece.piece_type] if piece else 0
    capture_value = PIECE_VALUES[captured.piece_type] if captured else 0
    sacrifice = value >= 3 and value > capture_value and after.is_attacked_by(after.turn, move.to_square)

    white = before.turn == chess.WHITE
    win_before = prev_score["win_pct"] if white else 100.0 - prev_score["win_pct"]
    win_after = curr_score["win_pct"] if white else 100.0 - curr_score["win_pct"]
    delta = prev_score["cp_equiv"] - curr_score["cp_equiv"]
    mate = after.is_checkmate()
    best = mate or best_uci == move.uci()
    eval_loss = 0 if best else max(0, delta if white else -delta)
    win_loss = 0.0 if best else max(0.0, win_before - win_after)
    code, label, symbol = classify_move_chesscom(
        ply=ply, is_best_move=best, win_loss=win_loss, eval_loss_cp=eval_loss,
        is_sacrifice=sacrifice, mover_win_after=win_after, is_checkmate=mate,
    )
    return {
        "grade": code, "grade_label": label, "grade_symbol": symbol,
        "eval_loss_cp": eval_loss, "win_loss": round(win_loss, 2),
        "accuracy": 100.0 if best else move_accuracy(win_before, win_after),
    }


def board_material_summary(board: chess.Board) -> dict[str, Any]:
    white_val = 0
    black_val = 0
    white_counts = {pt: 0 for pt in STARTING_COUNTS}
    black_counts = {pt: 0 for pt in STARTING_COUNTS}

    for _, piece in board.piece_map().items():
        val = PIECE_VALUES[piece.piece_type]
        if piece.color == chess.WHITE:
            white_val += val
            if piece.piece_type in white_counts:
                white_counts[piece.piece_type] += 1
        else:
            black_val += val
            if piece.piece_type in black_counts:
                black_counts[piece.piece_type] += 1

    # 白方吃掉的黑棋（用于显示在白方棋手栏）与黑方吃掉的白棋
    captured_by_white: list[str] = []
    captured_by_black: list[str] = []
    for pt in (chess.QUEEN, chess.ROOK, chess.BISHOP, chess.KNIGHT, chess.PAWN):
        missing_black = max(0, STARTING_COUNTS[pt] - black_counts[pt])
        missing_white = max(0, STARTING_COUNTS[pt] - white_counts[pt])
        captured_by_white.extend([chess.piece_symbol(pt).lower()] * missing_black)
        captured_by_black.extend([chess.piece_symbol(pt).upper()] * missing_white)

    diff = white_val - black_val
    return {
        "white": white_val,
        "black": black_val,
        "diff": diff,
        "captured_by_white": captured_by_white,
        "captured_by_black": captured_by_black,
        "diff_text": f"白方多 {diff} 分子力"
        if diff > 0
        else (f"黑方多 {abs(diff)} 分子力" if diff < 0 else "双方子力均等"),
    }


def extract_tactical_facts(
    board_before: chess.Board,
    move: chess.Move | None = None,
) -> list[str]:
    """使用 python-chess 精确提取局面与着法的客观事实，防止 LLM 幻觉。"""
    facts: list[str] = []
    if move is None:
        side = "白方" if board_before.turn == chess.WHITE else "黑方"
        facts.append(f"当前轮到{side}行棋。")
        if board_before.is_check():
            facts.append(f"{side}当前处于被将军状态。")
        facts.append(board_material_summary(board_before)["diff_text"] + "。")
        return facts

    mover_color = board_before.turn
    mover_side = "白方" if mover_color == chess.WHITE else "黑方"
    piece = board_before.piece_at(move.from_square)
    piece_name = PIECE_NAMES_ZH.get(piece.piece_type, "棋子") if piece else "棋子"
    from_sq = chess.square_name(move.from_square)
    to_sq = chess.square_name(move.to_square)
    san = board_before.san(move)

    facts.append(f"{mover_side}走了 {san}（{piece_name}从 {from_sq} 到 {to_sq}）。")

    if board_before.is_castling(move):
        castling_type = "王翼短易位" if board_before.is_kingside_castling(move) else "后翼长易位"
        facts.append(f"这是一步{castling_type}，有助于保护王并出动车。")

    if board_before.is_capture(move):
        captured = board_before.piece_at(move.to_square)
        if board_before.is_en_passant(move):
            facts.append("这是一步吃过路兵。")
        elif captured:
            facts.append(f"吃掉了对方在 {to_sq} 的{PIECE_NAMES_ZH[captured.piece_type]}。")

    if move.promotion:
        facts.append(f"兵在底线升变为{PIECE_NAMES_ZH[move.promotion]}。")

    board_after = board_before.copy()
    board_after.push(move)

    if board_after.is_checkmate():
        facts.append("这步棋直接将死对方！")
    elif board_after.is_check():
        facts.append("这步棋对对方形成了将军。")

    opp_attackers = board_after.attackers(not mover_color, move.to_square)
    own_defenders = board_after.attackers(mover_color, move.to_square)
    if opp_attackers and not own_defenders:
        facts.append(f"注意：{to_sq} 上的{piece_name}目前受到对方攻击且没有己方子力保护（悬空/白送风险）。")
    elif opp_attackers and own_defenders:
        facts.append(f"{to_sq} 格受到对方 {len(opp_attackers)} 个子力攻击，同时有己方 {len(own_defenders)} 个子力保护。")

    attacked_targets: list[str] = []
    for target_sq in board_after.attacks(move.to_square):
        target_piece = board_after.piece_at(target_sq)
        if target_piece and target_piece.color != mover_color and target_piece.piece_type != chess.PAWN:
            attacked_targets.append(f"{chess.square_name(target_sq)}的{PIECE_NAMES_ZH[target_piece.piece_type]}")
    if len(attacked_targets) >= 2:
        facts.append(f"这步棋同时攻击对方多个子力：{'、'.join(attacked_targets)}（形成捉双/多点攻击）。")
    elif len(attacked_targets) == 1:
        facts.append(f"这步棋直接威胁对方 {attacked_targets[0]}。")

    facts.append("走后子力对比：" + board_material_summary(board_after)["diff_text"] + "。")
    return facts


def get_board_state(board: chess.Board) -> dict[str, Any]:
    """生成前端棋盘渲染与合法走法校验所需的完整局面数据。"""
    legal_moves = []
    for move in board.legal_moves:
        legal_moves.append(
            {
                "uci": move.uci(),
                "san": board.san(move),
                "from": chess.square_name(move.from_square),
                "to": chess.square_name(move.to_square),
                "promotion": chess.piece_symbol(move.promotion) if move.promotion else None,
            }
        )

    outcome = board.outcome()
    status = "ongoing"
    result_text = None
    if outcome is not None:
        status = outcome.termination.name.lower()
        result_text = outcome.result()

    return {
        "fen": board.fen(),
        "turn": "w" if board.turn == chess.WHITE else "b",
        "fullmove_number": board.fullmove_number,
        "is_check": board.is_check(),
        "is_game_over": board.is_game_over(),
        "status": status,
        "result": result_text,
        "material": board_material_summary(board),
        "legal_moves": legal_moves,
    }


@dataclass
class EngineWrapper:
    """基于标准库 subprocess.Popen 的线程安全 Stockfish UCI 引擎封装。"""

    def __post_init__(self) -> None:
        self._lock = threading.Lock()
        self._proc: subprocess.Popen[str] | None = None
        self._binary_path = find_stockfish_binary()

    @property
    def available(self) -> bool:
        self._binary_path = find_stockfish_binary()
        return self._binary_path is not None

    @property
    def binary_path(self) -> str | None:
        return str(self._binary_path) if self._binary_path else None

    def _send(self, cmd: str) -> None:
        assert self._proc is not None and self._proc.stdin is not None
        self._proc.stdin.write(cmd + "\n")
        self._proc.stdin.flush()

    def _wait_for(self, token: str) -> list[str]:
        assert self._proc is not None and self._proc.stdout is not None
        lines: list[str] = []
        while True:
            line = self._proc.stdout.readline()
            if not line:
                break
            stripped = line.strip()
            lines.append(stripped)
            if stripped == token or stripped.startswith(token + " "):
                break
        return lines

    def _ensure_engine(self) -> None:
        if self._proc is not None and self._proc.poll() is None:
            return
        self._binary_path = find_stockfish_binary()
        if not self._binary_path:
            raise RuntimeError("未找到 Stockfish 引擎可执行文件，请检查 engines 目录。")
        creationflags = getattr(subprocess, "CREATE_NO_WINDOW", 0)
        self._proc = subprocess.Popen(
            [str(self._binary_path)],
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=subprocess.DEVNULL,
            text=True,
            bufsize=1,
            creationflags=creationflags,
        )
        self._send("uci")
        self._wait_for("uciok")
        self._send(f"setoption name Threads value {ENGINE_THREADS}")
        self._send(f"setoption name Hash value {ENGINE_HASH_MB}")
        self._send("isready")
        self._wait_for("readyok")

    def close(self) -> None:
        with self._lock:
            if self._proc is not None:
                try:
                    self._send("quit")
                    self._proc.wait(timeout=2)
                except Exception:
                    try:
                        self._proc.kill()
                    except Exception:
                        pass
                self._proc = None

    def _run_search(
        self,
        board: chess.Board,
        time_limit: float,
        multipv: int = 1,
        limit_elo: int | None = None,
    ) -> tuple[str | None, list[dict[str, Any]]]:
        """在持锁状态下执行一次 UCI 搜索并返回 (bestmove_uci, parsed_lines)。"""
        self._ensure_engine()
        if limit_elo is not None:
            if limit_elo < 1320:
                skill = max(0, min(5, (limit_elo - 600) // 140))
                self._send("setoption name UCI_LimitStrength value false")
                self._send(f"setoption name Skill Level value {skill}")
            else:
                clamped = max(1320, min(3190, limit_elo))
                self._send("setoption name Skill Level value 20")
                self._send("setoption name UCI_LimitStrength value true")
                self._send(f"setoption name UCI_Elo value {clamped}")
        else:
            self._send("setoption name UCI_LimitStrength value false")
            self._send("setoption name Skill Level value 20")

        self._send(f"setoption name MultiPV value {multipv}")
        self._send("isready")
        self._wait_for("readyok")

        self._send(f"position fen {board.fen()}")
        movetime_ms = max(50, int(time_limit * 1000))
        self._send(f"go movetime {movetime_ms}")
        raw_lines = self._wait_for("bestmove")

        bestmove_uci: str | None = None
        pv_by_rank: dict[int, dict[str, Any]] = {}

        for line in raw_lines:
            if line.startswith("bestmove "):
                parts = line.split()
                if len(parts) >= 2 and parts[1] != "(none)":
                    bestmove_uci = parts[1]
                continue
            if not line.startswith("info ") or " pv " not in line or " score " not in line:
                continue

            tokens = line.split()
            try:
                pv_idx = tokens.index("pv")
                score_idx = tokens.index("score")
            except ValueError:
                continue

            rank = 1
            if "multipv" in tokens:
                mpv_idx = tokens.index("multipv")
                if mpv_idx + 1 < len(tokens):
                    rank = int(tokens[mpv_idx + 1])

            depth = 0
            if "depth" in tokens:
                d_idx = tokens.index("depth")
                if d_idx + 1 < len(tokens):
                    depth = int(tokens[d_idx + 1])

            score_type = tokens[score_idx + 1]
            score_val = int(tokens[score_idx + 2])
            pv_tokens = tokens[pv_idx + 1 : pv_idx + 9]

            temp_board = board.copy()
            pv_san: list[str] = []
            pv_uci: list[str] = []
            for uci_str in pv_tokens:
                try:
                    mv = chess.Move.from_uci(uci_str)
                    if mv not in temp_board.legal_moves:
                        break
                    pv_san.append(temp_board.san(mv))
                    pv_uci.append(uci_str)
                    temp_board.push(mv)
                except ValueError:
                    break

            if not pv_uci:
                continue

            pv_by_rank[rank] = {
                "rank": rank,
                "score": format_score_values(score_type, score_val, board.turn),
                "depth": depth,
                "first_move_uci": pv_uci[0],
                "first_move_san": pv_san[0],
                "pv_san": pv_san,
                "pv_uci": pv_uci,
            }

        ordered_lines = [pv_by_rank[k] for k in sorted(pv_by_rank.keys())]
        return bestmove_uci, ordered_lines

    def analyze_position(
        self,
        fen: str,
        time_limit: float = DEFAULT_ANALYSIS_TIME,
        multipv: int = DEFAULT_MULTIPV,
        fen_before: str | None = None,
        move_uci: str | None = None,
    ) -> dict[str, Any]:
        board = chess.Board(fen)
        before = None
        if fen_before is not None or move_uci is not None:
            if not fen_before or not move_uci:
                raise ValueError("请同时提供走棋前的局面和着法。")
            before = chess.Board(fen_before)
            move = chess.Move.from_uci(move_uci)
            if move not in before.legal_moves:
                raise ValueError("上一着不合法。")
            expected = before.copy(stack=False)
            expected.push(move)
            if expected.fen() != board.fen():
                raise ValueError("上一着与待分析局面不匹配。")

        outcome = board.outcome()
        prev_lines = []
        bestmove_uci, lines = None, []
        # 试走时在两次搜索间分配单步分析时间，终局只需搜索走棋前的局面。
        search_time = time_limit / 2 if before is not None and outcome is None else time_limit
        with self._lock:
            if before is not None:
                _, prev_lines = self._run_search(before, time_limit=search_time, multipv=1)
            if outcome is None:
                bestmove_uci, lines = self._run_search(board, time_limit=search_time, multipv=multipv)

        if outcome is not None:
            top_score = terminal_score(outcome)
        elif lines:
            top_score = lines[0]["score"]
        else:
            top_score = format_score_values("cp", 0, chess.WHITE)
        result = {
            "fen": fen,
            "best_move": lines[0]["first_move_uci"] if lines else bestmove_uci,
            "best_move_san": lines[0]["first_move_san"] if lines else None,
            "score": top_score,
            "lines": lines,
            "facts": extract_tactical_facts(board),
        }
        if before is not None and prev_lines and (lines or outcome):
            rating = evaluate_move(
                before, board, move, prev_lines[0]["score"], top_score,
                prev_lines[0]["first_move_uci"], board.ply(),
            )
            result["move_grade"] = rating["grade"]
        return result

    def play_bot_move(self, fen: str, elo: int = 1200, time_limit: float = 0.4) -> dict[str, Any]:
        """让 Stockfish 以指定 Elo 强度陪练走一步。"""
        board = chess.Board(fen)
        if board.is_game_over():
            return {"move": None, "state": get_board_state(board)}

        with self._lock:
            bestmove_uci, _ = self._run_search(board, time_limit=time_limit, multipv=1, limit_elo=elo)

        if not bestmove_uci:
            return {"move": None, "state": get_board_state(board)}

        move = chess.Move.from_uci(bestmove_uci)
        san = board.san(move)
        facts = extract_tactical_facts(board, move)
        board.push(move)
        return {
            "uci": move.uci(),
            "san": san,
            "from": chess.square_name(move.from_square),
            "to": chess.square_name(move.to_square),
            "facts": facts,
            "state": get_board_state(board),
        }

    def review_pgn(self, pgn_text: str, time_per_move: float = 0.16) -> dict[str, Any]:
        """解析并逐手复盘整盘 PGN 棋谱，输出 Chess.com 风格精准度、估算表现分、分级与主变例。"""
        game = chess.pgn.read_game(io.StringIO(pgn_text.strip()))
        if game is None:
            raise ValueError("无法解析 PGN，请检查棋谱格式是否正确。")

        headers = dict(game.headers)
        board = game.board()
        initial_fen = board.fen()

        moves_list = list(game.mainline_moves())
        if not moves_list:
            raise ValueError("该 PGN 中没有包含任何着法。")

        analyzed_moves: list[dict[str, Any]] = []
        white_accs: list[float] = []
        black_accs: list[float] = []

        with self._lock:
            _, prev_lines = self._run_search(board, time_limit=time_per_move, multipv=1)
            prev_score = (
                prev_lines[0]["score"]
                if prev_lines
                else {"type": "cp", "value": 0, "cp_equiv": 0, "win_pct": 50.0, "text": "0.00"}
            )
            prev_pv_san = prev_lines[0]["pv_san"] if prev_lines else []
            prev_pv_uci = prev_lines[0]["pv_uci"] if prev_lines else []

            for ply, move in enumerate(moves_list, start=1):
                mover_is_white = board.turn == chess.WHITE
                fen_before = board.fen()
                san = board.san(move)
                before = board.copy(stack=False)

                best_uci = prev_pv_uci[0] if prev_pv_uci else None
                best_san = prev_pv_san[0] if prev_pv_san else None
                best_pv_san = prev_pv_san[:6]
                best_pv_uci = prev_pv_uci[:6]

                facts = extract_tactical_facts(board, move)
                board.push(move)
                fen_after = board.fen()

                outcome = board.outcome()
                if outcome is not None:
                    curr_score = terminal_score(outcome)
                    curr_pv_san, curr_pv_uci = [], []
                else:
                    _, curr_lines = self._run_search(board, time_limit=time_per_move, multipv=1)
                    curr_score = (
                        curr_lines[0]["score"]
                        if curr_lines
                        else {"type": "cp", "value": 0, "cp_equiv": 0, "win_pct": 50.0, "text": "0.00"}
                    )
                    curr_pv_san = curr_lines[0]["pv_san"] if curr_lines else []
                    curr_pv_uci = curr_lines[0]["pv_uci"] if curr_lines else []

                rating = evaluate_move(before, board, move, prev_score, curr_score, best_uci, ply)
                (white_accs if mover_is_white else black_accs).append(rating["accuracy"])
                rating["accuracy"] = round(rating["accuracy"], 1)

                analyzed_moves.append(
                    {
                        "ply": ply,
                        "move_number": (ply + 1) // 2,
                        "side": "w" if mover_is_white else "b",
                        "san": san,
                        "uci": move.uci(),
                        "from": chess.square_name(move.from_square),
                        "to": chess.square_name(move.to_square),
                        "fen_before": fen_before,
                        "fen_after": fen_after,
                        "eval_before": prev_score,
                        "eval_after": curr_score,
                        **rating,
                        "best_uci": best_uci,
                        "best_san": best_san,
                        "best_pv_san": best_pv_san,
                        "best_pv_uci": best_pv_uci,
                        "facts": facts,
                    }
                )

                prev_score = curr_score
                prev_pv_san = curr_pv_san
                prev_pv_uci = curr_pv_uci

        grade_keys = list(GRADE_META.keys())
        summary = {
            "white": {k: 0 for k in grade_keys},
            "black": {k: 0 for k in grade_keys},
        }
        for item in analyzed_moves:
            side_key = "white" if item["side"] == "w" else "black"
            if item["grade"] in summary[side_key]:
                summary[side_key][item["grade"]] += 1

        white_acc = round(sum(white_accs) / len(white_accs), 1) if white_accs else 0.0
        black_acc = round(sum(black_accs) / len(black_accs), 1) if black_accs else 0.0

        return {
            "headers": headers,
            "initial_fen": initial_fen,
            "total_plies": len(analyzed_moves),
            "accuracy": {"white": white_acc, "black": black_acc},
            "estimated_elo": {
                "white": estimate_elo(white_acc),
                "black": estimate_elo(black_acc),
            },
            "summary": summary,
            "moves": analyzed_moves,
        }


engine_service = EngineWrapper()
