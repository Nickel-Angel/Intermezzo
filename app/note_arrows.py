"""棋盘箭头和 PGN 彩色箭头标记。与 src/core.ts 的 splitNote、noteText 共用格式。"""
from __future__ import annotations

import re

import chess

COLORS = {"B": "蓝", "R": "红", "Y": "黄", "G": "绿"}
_CODE = r"[RGBY][a-h][1-8][a-h][1-8]"
_TAG = re.compile(rf"\[%cal\s+({_CODE}(?:,\s*{_CODE})*)\]")


def split_note(raw: str) -> tuple[str, list[str]]:
    arrows = [code.strip() for tag in _TAG.findall(raw) for code in tag.split(",")]
    return _TAG.sub("", raw).strip(), arrows


def format_note(text: str, arrows: list[str]) -> str:
    tag = f"[%cal {','.join(arrows)}]" if arrows else ""
    return "\n".join(part for part in (text.strip(), tag) if part)


def resolve_arrows(board: chess.Board, specs: list[str]) -> list[str]:
    """带冒号的着法均从同一局面验证。裸坐标也可表示威胁、控制线和远期计划。"""
    arrows = []
    seen = set()
    for spec in specs:
        if not isinstance(spec, str):
            raise ValueError("每支箭头都应为字符串，例如 G:Nf3 或 Bc4f7。")
        spec = spec.strip()
        if len(spec) > 2 and spec[0] in COLORS and spec[1] == ":":
            try:
                move = board.parse_san(spec[2:].strip())
            except ValueError as exc:
                raise ValueError(f"箭头 {spec!r} 不是当前局面的合法着法。") from exc
            if not move:
                raise ValueError("箭头不能表示空着。")
            code = spec[0] + move.uci()[:4]
        elif re.fullmatch(_CODE, spec):
            code = spec
        else:
            raise ValueError(f"无效箭头 {spec!r}，请用 B/R/Y/G 加合法着法或坐标，例如 G:Nf3 或 Bc4f7。")
        if code[1:3] == code[3:]:
            raise ValueError(f"箭头 {spec!r} 的起点和终点相同。")
        if code[1:] in seen:
            raise ValueError(f"箭头 {code[1:]} 重复，请为同一方向只选一种颜色。")
        seen.add(code[1:])
        arrows.append(code)
    return arrows
