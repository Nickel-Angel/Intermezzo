"""棋谱库稀疏笔记工具，支持 Markdown 正文与 PGN 彩色箭头。

在项目根目录用 .venv\\Scripts\\python.exe scripts/chess_notes.py 执行子命令。
  list
  inspect "openings/01 意大利开局｜缓攻.pgn" --moves "1. e4 e5" --engine
  set-note "openings/01 意大利开局｜缓攻.pgn" --moves "1. e4 e5" --arrows G:Nf3 --dry-run
  batch-set "openings/01 意大利开局｜缓攻.pgn" --json notes_input.json --dry-run
  export-pgn "openings/01 意大利开局｜缓攻.pgn" --out annotated.pgn
"""
from __future__ import annotations

import argparse
import io
import json
import re
import sys
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

import chess
import chess.pgn

from app.chess_engine import engine_service
from app.library_store import (
    ensure_library_root,
    export_annotated_pgn,
    extract_notes_from_pgn_comments,
    load_notes_file,
    resolve_library_path,
    save_notes_file,
)
from app.note_arrows import COLORS, format_note, resolve_arrows, split_note


def parse_position(board_init: chess.Board, moves_str: str) -> tuple[str, chess.Board]:
    """解析完整 SAN/UCI 路径，返回规范路径和走完后的局面。"""
    raw = (moves_str or "").strip()
    if not raw or raw.lower() in ("root", "start", "init"):
        return "", board_init.copy()

    # 去除 PGN 回合编号（如 "1."、"2..."）与评注符号（如 "!"、"?"）
    tokens = re.split(r"\s+", raw)
    board = board_init.copy()
    uci_tokens: list[str] = []

    for tok in tokens:
        t = tok.strip()
        if not t:
            continue
        if re.match(r"^\d+\.+$", t) or t in ("*", "1-0", "0-1", "1/2-1/2"):
            continue
        # 去掉前缀回合号如 "1.e4" 或 "2...Nf6"
        t = re.sub(r"^\d+\.+", "", t)
        if not t:
            continue
        # 优先按 UCI 解析，失败再按 SAN 解析
        move = None
        try:
            cand = chess.Move.from_uci(t.lower())
            if cand in board.legal_moves:
                move = cand
        except ValueError:
            pass

        if move is None:
            cleaned_san = t.rstrip("!?")
            try:
                move = board.parse_san(cleaned_san)
            except ValueError as exc:
                raise ValueError(
                    f"着法 '{tok}' 在当前局面不合法（已解析路径：{' '.join(uci_tokens) or '开局'}）：{exc}"
                ) from exc

        if not move:
            raise ValueError("节点路径中不能包含空着。")
        board.push(move)
        uci_tokens.append(move.uci())

    return " ".join(uci_tokens), board


def parse_move_sequence_to_uci_path(board_init: chess.Board, moves_str: str) -> str:
    return parse_position(board_init, moves_str)[0]


def cmd_list(_: argparse.Namespace) -> None:
    root = ensure_library_root().resolve()
    files = sorted(root.rglob("*.pgn"))
    if not files:
        print("library/ 下暂无 .pgn 棋谱文件。")
        return
    for pgn_file in files:
        rel = pgn_file.resolve().relative_to(root).as_posix()
        notes = load_notes_file(pgn_file)
        print(f"{rel}  [notes: {len(notes)}]")


def load_game(path: str) -> tuple[Path, chess.pgn.Game, dict[str, str]]:
    pgn_file = resolve_library_path(path, must_be_pgn=True)
    if not pgn_file.is_file():
        raise FileNotFoundError(f"未找到棋谱文件：{path}")
    pgn_text = pgn_file.read_text(encoding="utf-8-sig")
    game = chess.pgn.read_game(io.StringIO(pgn_text))
    if game is None or game.errors:
        raise ValueError("PGN 解析失败，请先检查主线和变化的合法性。")
    notes = load_notes_file(pgn_file, strict=True)
    if not notes:
        notes = extract_notes_from_pgn_comments(pgn_text)
    return pgn_file, game, notes


def describe_note(raw: str) -> str:
    text, codes = split_note(raw)
    parts = [text] if text else []
    if codes:
        parts.append("箭头 " + ", ".join(f"{COLORS[c[0]]} {c[1:3]}->{c[3:]}" for c in codes))
    return " | ".join(parts) or "无笔记"


def cmd_inspect(args: argparse.Namespace) -> None:
    _, game, notes = load_game(args.pgn)
    if args.engine and not engine_service.available:
        raise ValueError("找不到 Stockfish。请检查 engines/ 或 STOCKFISH_PATH。")

    def evaluation(board: chess.Board) -> str:
        if not args.engine:
            return ""
        info = engine_service.analyze_position(board.fen(), time_limit=args.time, multipv=1)
        return f" | eval={info['score']['text']} best_reply={info.get('best_move_san') or '-'}"

    print(f"=== 文件: {args.pgn} ===")
    if args.moves is not None:
        key, board = parse_position(game.board(), args.moves)
        print(f"[{key or '开局'}] {board.fen()}{evaluation(board)}")
        print(describe_note(notes.get(key, "")))
        return

    for k, v in game.headers.items():
        print(f'  [{k} "{v}"]')
    print(f"现有笔记总数: {len(notes)}\n")
    if "" in notes:
        print(f"[第 0 步 / 开局] {describe_note(notes[''])}\n")

    board = game.board()
    uci_path = []
    mainline_keys = {""}
    for move in game.mainline_moves():
        side = "白" if board.turn == chess.WHITE else "黑"
        move_no = board.fullmove_number
        san = board.san(move)
        uci_path.append(move.uci())
        key = " ".join(uci_path)
        mainline_keys.add(key)
        board.push(move)
        preview = f" | {describe_note(notes[key])}" if key in notes else ""
        print(f"{move_no:>2}.({side}) {san:<7} [{key}]{evaluation(board)}{preview}")

    variation_keys = notes.keys() - mainline_keys
    if variation_keys:
        print("\n=== 已有变化分支笔记 ===")
        for k in sorted(variation_keys):
            print(f"  [{k}] -> {describe_note(notes[k])}")


def edit_note(board: chess.Board, previous: str, entry: object) -> str:
    """字符串沿用旧版删除语义。对象只修改显式提供的字段。"""
    if isinstance(entry, str):
        if not entry.strip():
            return ""
        entry = {"text": entry}
    if not isinstance(entry, dict) or not entry or entry.keys() - {"text", "arrows"}:
        raise ValueError("笔记须为字符串或仅含 text、arrows 中至少一项的对象。")
    text, arrows = split_note(previous)
    if "text" in entry:
        if not isinstance(entry["text"], str):
            raise ValueError("text 必须是字符串。")
        text, embedded = split_note(entry["text"])
        if "[%cal" in text.lower():
            raise ValueError("无法解析 [%cal ...] 标记，请检查颜色和坐标。")
        if embedded:
            if "arrows" in entry:
                raise ValueError("请勿同时提供 [%cal ...] 标记和 arrows。")
            arrows = resolve_arrows(board, embedded)
    if "arrows" in entry:
        if not isinstance(entry["arrows"], list):
            raise ValueError("arrows 必须是字符串数组，传 [] 可清空箭头。")
        arrows = resolve_arrows(board, entry["arrows"])
    return format_note(text, arrows)


def apply_entries(args: argparse.Namespace, entries: dict, replace: bool = False) -> None:
    pgn_file, game, existing = load_game(args.pgn)
    notes = {} if replace else existing.copy()
    mainline = {""}
    path = []
    for move in game.mainline_moves():
        path.append(move.uci())
        mainline.add(" ".join(path))

    seen = set()
    for moves, entry in entries.items():
        try:
            key, board = parse_position(game.board(), moves)
            if key in seen:
                raise ValueError("该节点在本批次中已出现，请合并同一局面的写入。")
            seen.add(key)
            note = edit_note(board, notes.get(key, ""), entry)
        except ValueError as exc:
            raise ValueError(f"节点 [{moves or '开局'}]：{exc}") from exc
        if note:
            notes[key] = note
        else:
            notes.pop(key, None)
        if args.dry_run or len(entries) == 1:
            print(f"[{key or '开局'}] {describe_note(note)}")

    if not args.dry_run:
        save_notes_file(pgn_file, notes)
    action = "预览，未写入" if args.dry_run else "已保存"
    print(f"{action}。主线 {len(seen & mainline)} 个节点，变化 {len(seen - mainline)} 个节点，"
          f"共保留 {len(notes)} 条笔记，移除 {len(existing.keys() - notes.keys())} 条。")


def cmd_set_note(args: argparse.Namespace) -> None:
    fields = {}
    if args.text is not None:
        fields["text"] = args.text
    if args.clear_text:
        fields["text"] = ""
    if args.arrows is not None:
        fields["arrows"] = [code for group in args.arrows for code in group.split(",")]
    if args.clear_arrows:
        fields["arrows"] = []
    if args.delete and fields:
        raise ValueError("--delete 不能与其他编辑选项一起使用。")
    if not args.delete and not fields:
        raise ValueError("请提供正文、箭头、清除选项或 --delete。")
    # 兼容旧命令单独传 --text "" 删除节点的行为。
    delete = args.delete or (args.text is not None and not args.text.strip() and "arrows" not in fields)
    apply_entries(args, {args.moves: "" if delete else fields})


def cmd_batch_set(args: argparse.Namespace) -> None:
    def unique_keys(pairs: list[tuple[str, object]]) -> dict:
        result = {}
        for name, value in pairs:
            if name in result:
                raise ValueError(f"JSON 中有重复的键 {name!r}，请合并后再写入。")
            result[name] = value
        return result

    raw = json.loads(Path(args.json).read_text(encoding="utf-8-sig"), object_pairs_hook=unique_keys)
    entries = raw.get("notes", raw) if isinstance(raw, dict) else raw
    if not isinstance(entries, dict):
        raise ValueError("批量输入须为从 SAN/UCI 着法序列到笔记的 JSON 对象。")
    apply_entries(args, entries, replace=args.replace)


def cmd_export_pgn(args: argparse.Namespace) -> None:
    pgn_file = resolve_library_path(args.pgn, must_be_pgn=True)
    if not pgn_file.is_file():
        raise FileNotFoundError(f"未找到棋谱文件：{args.pgn}")
    pgn_text = pgn_file.read_text(encoding="utf-8-sig")
    notes = load_notes_file(pgn_file, strict=True)
    exported = export_annotated_pgn(pgn_text, notes)
    if args.out:
        Path(args.out).write_text(exported, encoding="utf-8")
        print(f"已导出带注释 PGN 到：{args.out}")
    else:
        print(exported)


def main() -> None:
    parser = argparse.ArgumentParser(description="Local Chess Coach 棋谱库与稀疏笔记校验工具")
    sub = parser.add_subparsers(dest="command", required=True)

    p_list = sub.add_parser("list", help="列出 library/ 下全部棋谱文件")
    p_list.set_defaults(func=cmd_list)

    p_insp = sub.add_parser("inspect", help="查看棋谱每步路径、现有笔记与可选 Stockfish 评估")
    p_insp.add_argument("pgn", help="相对于 library/ 的 PGN 路径，可用 list 查看")
    p_insp.add_argument("--moves", help="只查看走完此路径的局面，可指定未写笔记的变化，开局用 root")
    p_insp.add_argument("--engine", action="store_true", help="同时使用本地 Stockfish 计算每步评分与最佳应对")
    p_insp.add_argument("--time", type=float, default=0.15, help="每步评估耗时（秒）")
    p_insp.set_defaults(func=cmd_inspect)

    p_set = sub.add_parser("set-note", help="为指定主线或变化节点写入/删除单条笔记")
    p_set.add_argument("pgn", help="相对于 library/ 的 PGN 路径")
    p_set.add_argument("--moves", required=True, help="完整 SAN 或 UCI 着法序列，开局用 root")
    text_options = p_set.add_mutually_exclusive_group()
    text_options.add_argument("--text", help="更新 Markdown 正文，单独传空字符串删除整条笔记")
    text_options.add_argument("--clear-text", action="store_true", help="清空正文，保留箭头")
    arrow_options = p_set.add_mutually_exclusive_group()
    arrow_options.add_argument("--arrows", "--arrow", nargs="+", action="extend", metavar="ARROW",
                               help="替换箭头，空格或逗号分隔。例 G:Nf3 Rc4f7，支持 B蓝 R红 Y黄 G绿")
    arrow_options.add_argument("--clear-arrows", action="store_true", help="清空箭头，保留正文")
    p_set.add_argument("--delete", action="store_true", help="删除该节点的正文和箭头")
    p_set.add_argument("--dry-run", action="store_true", help="校验并预览，不写文件")
    p_set.set_defaults(func=cmd_set_note)

    p_batch = sub.add_parser("batch-set", help="通过 JSON 批量写入主线与变化分支笔记")
    p_batch.add_argument("pgn", help="相对于 library/ 的 PGN 路径")
    p_batch.add_argument("--json", required=True, help="路径到笔记字符串或 {text, arrows} 对象的 JSON 文件")
    p_batch.add_argument("--dry-run", action="store_true", help="校验并预览，不写文件")
    p_batch.add_argument("--replace", action="store_true", help="清空原有笔记后整份覆盖写入")
    p_batch.set_defaults(func=cmd_batch_set)

    p_exp = sub.add_parser("export-pgn", help="导出合并注释与分支的标准 PGN")
    p_exp.add_argument("pgn", help="相对于 library/ 的 PGN 路径")
    p_exp.add_argument("--out", help="输出文件路径（省略则打印到标准输出）")
    p_exp.set_defaults(func=cmd_export_pgn)

    args = parser.parse_args()
    try:
        args.func(args)
    except (ValueError, OSError) as exc:
        parser.error(str(exc))
    finally:
        if getattr(args, "engine", False):
            engine_service.close()


if __name__ == "__main__":
    main()
