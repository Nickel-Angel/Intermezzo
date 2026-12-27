from __future__ import annotations

from typing import Any

import chess
import httpx

from .chess_engine import (
    PIECE_NAMES_ZH,
    PIECE_VALUES,
    EngineWrapper,
    board_material_summary,
    extract_tactical_facts,
)
from .config import DEFAULT_OLLAMA_MODEL, OLLAMA_BASE_URL

SYSTEM_PROMPT = """你是本地版 Chess.com Game Review 的中文国际象棋讲师。
必须严格遵守以下纪律：
1. 【绝对零脑补】你只能使用下方上下文中明确写出的棋子、格子坐标、评分结论和变例后果。严禁编造任何未提及的棋子、未提及的格子、不存在的“牵制/弃子/双象”等词汇。
2. 【主语清晰】严格区分“刚走的一方”和“当前轮到应对的一方”，绝不颠倒黑白双方谁占优。
3. 【简明易懂】使用清晰的 Markdown 格式（粗体、行内代码、简短要点列表），控制在 120~240 字：
   - 先用一句话定性刚走的这步棋（好在哪或错在哪）。
   - 如果这步是不精确/失误/昏招：分别说明“对手最强惩罚是什么（结合惩罚变例）”和“为什么引擎首选更好（结合替代变例）”。
   - 如果这步是最佳/优秀/谱着：说明这步棋的积极作用，并给出当前行棋方接下来 1 个核心思路。"""


async def check_ollama_status(model: str = DEFAULT_OLLAMA_MODEL) -> dict[str, Any]:
    """检测本机 Ollama 服务是否在线以及目标模型是否已就绪。"""
    try:
        async with httpx.AsyncClient(timeout=3.0) as client:
            resp = await client.get(f"{OLLAMA_BASE_URL}/api/tags")
            resp.raise_for_status()
            data = resp.json()
            models = [m.get("name", "") for m in data.get("models", [])]
            has_model = any(
                m == model or m.startswith(f"{model}:") or model == m.split(":")[0]
                for m in models
            )
            return {
                "online": True,
                "models": models,
                "target_model": model,
                "model_ready": has_model,
            }
    except Exception as exc:
        return {
            "online": False,
            "models": [],
            "target_model": model,
            "model_ready": False,
            "error": str(exc),
        }


def describe_score_zh(score: dict[str, Any] | None) -> str:
    """将白方视角评分直接翻译为明确中文结论，避免小模型把正负分说反。"""
    if not score:
        return "评估未知"
    if score.get("type") == "mate":
        val = score.get("value") or 0
        if val > 0:
            return f"白方将在 {val} 步内将死黑方（{score.get('text')}）"
        if val < 0:
            return f"黑方将在 {abs(val)} 步内将死白方（{score.get('text')}）"
        return f"已分出胜负（{score.get('text')}）"

    cp = int(score.get("cp_equiv", 0))
    txt = score.get("text", "0.00")
    if cp >= 300:
        return f"白方胜势（{txt}）"
    if cp >= 120:
        return f"白方明显占优（{txt}）"
    if cp >= 45:
        return f"白方略占优势（{txt}）"
    if cp > -45:
        return f"双方基本均势（{txt}）"
    if cp > -120:
        return f"黑方略占优势（{txt}）"
    if cp > -300:
        return f"黑方明显占优（{txt}）"
    return f"黑方胜势（{txt}）"


def describe_board_pieces_zh(board: chess.Board) -> list[str]:
    """明文列出当前棋盘大子坐标与无保护受攻子力（替代模型看不懂的裸 FEN）。"""
    white_major: list[str] = []
    black_major: list[str] = []
    hanging: list[str] = []

    order = [chess.KING, chess.QUEEN, chess.ROOK, chess.BISHOP, chess.KNIGHT]
    for pt in order:
        name = PIECE_NAMES_ZH[pt]
        for sq in sorted(board.pieces(pt, chess.WHITE)):
            white_major.append(f"{name}{chess.square_name(sq)}")
        for sq in sorted(board.pieces(pt, chess.BLACK)):
            black_major.append(f"{name}{chess.square_name(sq)}")

    for sq, piece in board.piece_map().items():
        if piece.piece_type == chess.KING:
            continue
        opp_att = board.attackers(not piece.color, sq)
        own_def = board.attackers(piece.color, sq)
        if opp_att and not own_def:
            side = "白方" if piece.color == chess.WHITE else "黑方"
            hanging.append(f"{side}{chess.square_name(sq)}的{PIECE_NAMES_ZH[piece.piece_type]}")

    lines = [
        f"白方大子：{'、'.join(white_major) if white_major else '无'}",
        f"黑方大子：{'、'.join(black_major) if black_major else '无'}",
        f"当前无保护且受攻击的悬空子力：{'、'.join(hanging) if hanging else '无'}",
        f"当前子力对比：{board_material_summary(board)['diff_text']}",
    ]
    return lines


def narrate_pv_zh(start_fen: str, uci_list: list[str], max_plies: int = 4) -> list[str]:
    """用 python-chess 逐手把引擎变例翻译成精确中文动作与战术后果。"""
    if not uci_list:
        return []
    try:
        board = chess.Board(start_fen)
    except ValueError:
        return []

    start_diff = board_material_summary(board)["diff"]
    steps: list[str] = []

    for idx, uci in enumerate(uci_list[:max_plies], start=1):
        try:
            move = chess.Move.from_uci(uci)
            if move not in board.legal_moves:
                break
        except ValueError:
            break

        mover_color = board.turn
        side = "白方" if mover_color == chess.WHITE else "黑方"
        piece = board.piece_at(move.from_square)
        p_name = PIECE_NAMES_ZH.get(piece.piece_type, "棋子") if piece else "棋子"
        from_sq = chess.square_name(move.from_square)
        to_sq = chess.square_name(move.to_square)
        san = board.san(move)

        details: list[str] = []
        if board.is_castling(move):
            details.append("王翼短易位" if board.is_kingside_castling(move) else "后翼长易位")
        else:
            details.append(f"{p_name}从{from_sq}到{to_sq}")

        if board.is_capture(move):
            captured = board.piece_at(move.to_square)
            if board.is_en_passant(move):
                details.append("吃过路兵")
            elif captured:
                details.append(f"吃掉{to_sq}的{PIECE_NAMES_ZH[captured.piece_type]}")

        if move.promotion:
            details.append(f"升变为{PIECE_NAMES_ZH[move.promotion]}")

        board.push(move)

        if board.is_checkmate():
            details.append("直接将死！")
        elif board.is_check():
            details.append("将军")

        # 统计落子后直接威胁的高价值/无保护目标
        threats: list[str] = []
        for t_sq in board.attacks(move.to_square):
            t_piece = board.piece_at(t_sq)
            if not t_piece or t_piece.color == mover_color or t_piece.piece_type == chess.KING:
                continue
            is_undefended = not board.attackers(t_piece.color, t_sq)
            if t_piece.piece_type != chess.PAWN or is_undefended:
                t_name = f"{chess.square_name(t_sq)}{PIECE_NAMES_ZH[t_piece.piece_type]}"
                if is_undefended and PIECE_VALUES[t_piece.piece_type] >= 1:
                    t_name += "(无保护)"
                threats.append(t_name)
        if threats:
            details.append(f"威胁对方{'、'.join(threats[:3])}")

        steps.append(f"  {idx}. {side}走 `{san}`（{'，'.join(details)}）")

    end_diff = board_material_summary(board)["diff"]
    delta = end_diff - start_diff
    if board.is_checkmate():
        winner = "白方" if board.turn == chess.BLACK else "黑方"
        steps.append(f"  → 该变化结果：{winner}将死获胜。")
    elif delta > 0:
        steps.append(f"  → 该变化走完后：白方净赚 {delta} 分子力。")
    elif delta < 0:
        steps.append(f"  → 该变化走完后：黑方净赚 {abs(delta)} 分子力。")
    else:
        steps.append("  → 该变化走完后：双方子力净变化持平。")

    return steps


def _build_coaching_prompt(
    fen: str,
    analysis: dict[str, Any],
    last_move_info: dict[str, Any] | None = None,
    question: str | None = None,
) -> str:
    board = chess.Board(fen)
    turn_text = "白方" if board.turn == chess.WHITE else "黑方"
    curr_score_zh = describe_score_zh(analysis.get("score"))

    parts = [
        f"【当前局面概况】\n- 当前第 {board.fullmove_number} 回合，轮到{turn_text}走棋。\n- Stockfish 评估：{curr_score_zh}\n- "
        + "\n- ".join(describe_board_pieces_zh(board)),
    ]

    if last_move_info:
        mover_side = "黑方" if board.turn == chess.WHITE else "白方"
        lm_lines = [
            f"- 刚走一方：{mover_side}走了 `{last_move_info.get('san')}`（评级：**{last_move_info.get('grade_label', '常规')}**）",
        ]
        if last_move_info.get("eval_before") and last_move_info.get("eval_after"):
            lm_lines.append(
                f"- 局面变化：{describe_score_zh(last_move_info['eval_before'])} → {describe_score_zh(last_move_info['eval_after'])}"
            )
        if last_move_info.get("facts"):
            lm_lines.append("- 刚走这步的直接事实：" + " ".join(last_move_info["facts"]))

        parts.append("【刚走的这一步】\n" + "\n".join(lm_lines))

        # 如果存在引擎首选替代着法，用中文逐手推演替代方案
        if (
            last_move_info.get("fen_before")
            and last_move_info.get("best_pv_uci")
            and last_move_info.get("best_uci") != last_move_info.get("uci")
        ):
            alt_steps = narrate_pv_zh(
                last_move_info["fen_before"],
                last_move_info["best_pv_uci"],
                max_plies=4,
            )
            if alt_steps:
                parts.append(
                    f"【{mover_side}刚才本该走的引擎首选替代方案（`{last_move_info.get('best_san')}`）】\n"
                    + "\n".join(alt_steps)
                )

    engine_lines = analysis.get("lines", [])
    if engine_lines:
        top_line = engine_lines[0]
        punish_steps = narrate_pv_zh(fen, top_line.get("pv_uci", []), max_plies=4)
        header_label = (
            f"【当前轮到{turn_text}的最强应对/惩罚变例（评估：{describe_score_zh(top_line.get('score'))}）】"
        )
        if punish_steps:
            parts.append(header_label + "\n" + "\n".join(punish_steps))

        if len(engine_lines) > 1:
            others = [
                f"- 备选 {line['rank']}：`{' '.join(line['pv_san'][:4])}`（{describe_score_zh(line.get('score'))}）"
                for line in engine_lines[1:3]
            ]
            parts.append("【其他备选思路】\n" + "\n".join(others))

    if question and question.strip():
        parts.append(
            f"【学员提问】\n{question.strip()}\n请严格依据上述已给出的中文事实和变例推演直接作答，禁止编造未提及的棋子或着法。"
        )
    else:
        parts.append(
            "【教学任务】\n请严格依据上述中文事实点评刚走的这一步（如果有），并用清晰简洁的中文说明理由和后续关注点，禁止编造任何未在上下文中出现的棋子、格子或战术名词。"
        )

    return "\n\n".join(parts)


async def ask_coach(
    engine: EngineWrapper,
    fen: str,
    question: str | None = None,
    last_move_info: dict[str, Any] | None = None,
    model: str = DEFAULT_OLLAMA_MODEL,
    enable_thinking: bool = False,
) -> dict[str, Any]:
    """结合 Stockfish 局面分析与本地 Ollama 模型生成中文教练回复。"""
    analysis = engine.analyze_position(fen, time_limit=0.45, multipv=3)

    if (
        last_move_info
        and last_move_info.get("fen_before")
        and last_move_info.get("uci")
        and not last_move_info.get("facts")
    ):
        try:
            b_before = chess.Board(last_move_info["fen_before"])
            mv = chess.Move.from_uci(last_move_info["uci"])
            if mv in b_before.legal_moves:
                last_move_info["facts"] = extract_tactical_facts(b_before, mv)
        except Exception:
            pass

    prompt = _build_coaching_prompt(
        fen=fen,
        analysis=analysis,
        last_move_info=last_move_info,
        question=question,
    )

    payload: dict[str, Any] = {
        "model": model,
        "messages": [
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": prompt},
        ],
        "stream": False,
        "think": enable_thinking,
        "options": {
            "temperature": 0.15,
            "top_p": 0.85,
            "num_predict": 512 if not enable_thinking else 1024,
        },
    }

    async with httpx.AsyncClient(timeout=120.0) as client:
        resp = await client.post(f"{OLLAMA_BASE_URL}/api/chat", json=payload)
        resp.raise_for_status()
        data = resp.json()

    message = data.get("message", {})
    content = message.get("content", "").strip()
    thinking = message.get("thinking", "").strip()

    return {
        "model": model,
        "reply": content,
        "thinking": thinking if enable_thinking else "",
        "debug_prompt": prompt,
        "analysis": analysis,
    }
