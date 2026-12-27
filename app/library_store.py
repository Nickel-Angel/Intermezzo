from __future__ import annotations

import io
import json
import re
from pathlib import Path
from typing import Any

import chess
import chess.pgn

from .config import LIBRARY_DIR
from .note_arrows import format_note, split_note

DEFAULT_SUBDIRS = ("openings", "games")


def ensure_library_root() -> Path:
    """确保小型棋谱文件系统根目录及默认子目录（openings / games）存在。"""
    LIBRARY_DIR.mkdir(parents=True, exist_ok=True)
    for sub in DEFAULT_SUBDIRS:
        (LIBRARY_DIR / sub).mkdir(parents=True, exist_ok=True)
    return LIBRARY_DIR


def _normalize_rel_path(rel_path: str) -> str:
    cleaned = rel_path.replace("\\", "/").strip().strip("/")
    if not cleaned:
        return ""
    parts = [p for p in cleaned.split("/") if p not in ("", ".")]
    if any(p == ".." for p in parts):
        raise ValueError("非法的相对路径：不允许包含 '..'。")
    return "/".join(parts)


def resolve_library_path(rel_path: str, must_be_pgn: bool = False) -> Path:
    """将用户提供的相对路径安全解析为 library/ 下的绝对路径，防止路径穿越。"""
    root = ensure_library_root().resolve()
    norm = _normalize_rel_path(rel_path)
    target = (root / norm).resolve() if norm else root
    try:
        target.relative_to(root)
    except ValueError as exc:
        raise ValueError("路径越界，仅允许访问 library 目录内部。") from exc

    if must_be_pgn:
        if target == root:
            raise ValueError("请指定具体的 .pgn 棋谱文件名。")
        if target.suffix.lower() != ".pgn":
            target = target.with_suffix(".pgn")
    return target


def notes_path_for(pgn_file: Path) -> Path:
    """获取 .pgn 对应的伴生稀疏笔记文件路径（<stem>.notes.json）。"""
    return pgn_file.with_suffix(".notes.json")


def clean_sparse_notes(notes: dict[str, Any] | None) -> dict[str, str]:
    """清洗笔记字典：去除空白笔记与多余空格，只保留真正有内容的稀疏节点。"""
    if not notes:
        return {}
    cleaned: dict[str, str] = {}
    for raw_key, raw_val in notes.items():
        if raw_val is None:
            continue
        text = str(raw_val).strip()
        if not text:
            continue
        # 规范化路径 Key：空字符串表示开局第 0 步，其余为小写单空格分隔 UCI 串
        norm_key = " ".join(str(raw_key).strip().lower().split())
        cleaned[norm_key] = text
    return cleaned


def load_notes_file(pgn_file: Path, *, strict: bool = False) -> dict[str, str]:
    """读取伴生文件。增量编辑时用严格模式，避免把损坏的文件当作空笔记覆盖。"""
    n_path = notes_path_for(pgn_file)
    if not n_path.is_file():
        return {}
    try:
        data = json.loads(n_path.read_text(encoding="utf-8-sig"))
        if not isinstance(data, dict):
            raise ValueError("顶层必须是 JSON 对象")
        notes = data.get("notes", data)
        if not isinstance(notes, dict) or (strict and any(not isinstance(v, str) for v in notes.values())):
            raise ValueError("节点值须为笔记字符串")
        return clean_sparse_notes(notes)
    except (OSError, ValueError) as exc:
        if strict:
            raise ValueError(f"无法读取 {n_path.name}：{exc}") from exc
        return {}


def save_notes_file(pgn_file: Path, notes: dict[str, Any] | None) -> dict[str, str]:
    """写入稀疏伴生 .notes.json；若全部为空则自动删除伴生文件以保持目录整洁。"""
    cleaned = clean_sparse_notes(notes)
    n_path = notes_path_for(pgn_file)
    if not cleaned:
        if n_path.exists():
            n_path.unlink()
        return {}
    payload = {
        "version": 1,
        "notes": dict(sorted(cleaned.items(), key=lambda kv: (len(kv[0].split()), kv[0]))),
    }
    n_path.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return cleaned


def _extract_pgn_brief(pgn_file: Path) -> dict[str, str]:
    """快速读取 PGN 头部元信息用于目录列表展示。"""
    try:
        text = pgn_file.read_text(encoding="utf-8", errors="ignore")
        game = chess.pgn.read_game(io.StringIO(text))
        if game is None:
            return {}
        return {
            "event": game.headers.get("Event", ""),
            "white": game.headers.get("White", ""),
            "black": game.headers.get("Black", ""),
            "result": game.headers.get("Result", ""),
        }
    except Exception:
        return {}


def list_directory(rel_dir: str = "") -> dict[str, Any]:
    """列出 library/ 指定子目录下的文件夹与 .pgn 棋谱。"""
    root = ensure_library_root().resolve()
    target_dir = resolve_library_path(rel_dir, must_be_pgn=False)
    if not target_dir.exists() or not target_dir.is_dir():
        raise FileNotFoundError(f"目录不存在：{rel_dir}")

    norm_dir = _normalize_rel_path(rel_dir)
    folders: list[dict[str, Any]] = []
    files: list[dict[str, Any]] = []

    for entry in sorted(target_dir.iterdir(), key=lambda p: (not p.is_dir(), p.name.lower())):
        rel = entry.resolve().relative_to(root).as_posix()
        if entry.is_dir():
            pgn_count = sum(1 for _ in entry.rglob("*.pgn"))
            folders.append(
                {
                    "name": entry.name,
                    "path": rel,
                    "pgn_count": pgn_count,
                    "is_default": norm_dir == "" and entry.name in DEFAULT_SUBDIRS,
                }
            )
        elif entry.is_file() and entry.suffix.lower() == ".pgn":
            notes = load_notes_file(entry)
            files.append(
                {
                    "name": entry.name,
                    "stem": entry.stem,
                    "path": rel,
                    "size_bytes": entry.stat().st_size,
                    "mtime": int(entry.stat().st_mtime),
                    "note_count": len(notes),
                    "meta": _extract_pgn_brief(entry),
                }
            )

    parent_dir = ""
    if norm_dir:
        parts = norm_dir.split("/")
        parent_dir = "/".join(parts[:-1])

    return {
        "current_dir": norm_dir,
        "parent_dir": parent_dir,
        "folders": folders,
        "files": files,
    }


def create_directory(rel_dir: str) -> dict[str, Any]:
    norm = _normalize_rel_path(rel_dir)
    if not norm:
        raise ValueError("目录名不能为空。")
    # 校验文件夹名称不含非法字符
    for seg in norm.split("/"):
        if re.search(r'[<>:"|?*]', seg):
            raise ValueError(f"目录名包含非法字符：{seg}")
    target = resolve_library_path(norm, must_be_pgn=False)
    target.mkdir(parents=True, exist_ok=True)
    return {"path": norm, "created": True}


def read_library_file(rel_path: str) -> dict[str, Any]:
    pgn_file = resolve_library_path(rel_path, must_be_pgn=True)
    if not pgn_file.is_file():
        raise FileNotFoundError(f"棋谱文件不存在：{rel_path}")
    root = ensure_library_root().resolve()
    rel = pgn_file.resolve().relative_to(root).as_posix()
    pgn_text = pgn_file.read_text(encoding="utf-8")
    notes = load_notes_file(pgn_file)

    # 如果原 PGN 本身带有内嵌 {注释} 或 (...) 变例，而尚未生成 .notes.json，自动兼容提取
    if not notes:
        extracted = extract_notes_from_pgn_comments(pgn_text)
        if extracted:
            notes = extracted

    return {
        "path": rel,
        "name": pgn_file.name,
        "pgn": pgn_text,
        "notes": notes,
    }


def save_library_file(rel_path: str, pgn_text: str, notes: dict[str, Any] | None = None) -> dict[str, Any]:
    if not pgn_text or not pgn_text.strip():
        raise ValueError("PGN 内容不能为空。")
    # 校验 PGN 合法性
    game = chess.pgn.read_game(io.StringIO(pgn_text.strip()))
    if game is None:
        raise ValueError("无法解析该 PGN，请确认格式正确。")

    pgn_file = resolve_library_path(rel_path, must_be_pgn=True)
    for seg in pgn_file.name:
        if seg in '<>:"|?*':
            raise ValueError(f"文件名包含非法字符：{pgn_file.name}")

    pgn_file.parent.mkdir(parents=True, exist_ok=True)
    pgn_file.write_text(pgn_text.strip() + "\n", encoding="utf-8")
    saved_notes = save_notes_file(pgn_file, notes)

    root = ensure_library_root().resolve()
    rel = pgn_file.resolve().relative_to(root).as_posix()
    return {
        "path": rel,
        "name": pgn_file.name,
        "note_count": len(saved_notes),
        "notes": saved_notes,
    }


def update_library_notes(rel_path: str, notes: dict[str, Any]) -> dict[str, Any]:
    pgn_file = resolve_library_path(rel_path, must_be_pgn=True)
    if not pgn_file.is_file():
        raise FileNotFoundError(f"棋谱文件不存在：{rel_path}")
    saved_notes = save_notes_file(pgn_file, notes)
    root = ensure_library_root().resolve()
    return {
        "path": pgn_file.resolve().relative_to(root).as_posix(),
        "note_count": len(saved_notes),
        "notes": saved_notes,
    }


def delete_library_item(rel_path: str) -> dict[str, Any]:
    norm = _normalize_rel_path(rel_path)
    if not norm:
        raise ValueError("不允许删除 library 根目录。")
    if norm in DEFAULT_SUBDIRS:
        raise ValueError("默认目录（openings / games）不允许删除。")

    target = resolve_library_path(norm, must_be_pgn=False)
    if not target.exists():
        raise FileNotFoundError(f"目标不存在：{rel_path}")

    if target.is_dir():
        if any(target.iterdir()):
            raise ValueError("该文件夹非空，请先清空其中的棋谱或子目录后再删除。")
        target.rmdir()
        return {"deleted": norm, "type": "dir"}

    if target.is_file():
        target.unlink()
        n_path = notes_path_for(target)
        if n_path.exists():
            n_path.unlink()
        return {"deleted": norm, "type": "file"}

    raise ValueError("不支持的目标类型。")


def extract_notes_from_pgn_comments(pgn_text: str) -> dict[str, str]:
    """兼容外部带 {注释} 与 (...) 变例的 PGN，提取为稀疏 UCI 路径笔记字典。"""
    game = chess.pgn.read_game(io.StringIO(pgn_text.strip()))
    if game is None:
        return {}
    extracted: dict[str, str] = {}

    def walk(node: chess.pgn.GameNode, path_tokens: list[str]) -> None:
        comment = (node.comment or "").strip()
        if comment:
            extracted[" ".join(path_tokens)] = comment
        for child in node.variations:
            walk(child, path_tokens + [child.move.uci()])

    walk(game, [])
    return extracted


def export_annotated_pgn(pgn_text: str, notes: dict[str, Any] | None) -> str:
    """将原版 PGN 与稀疏笔记树合并导出为带 {注释} 与 (...) 变例的标准 PGN。"""
    game = chess.pgn.read_game(io.StringIO(pgn_text.strip()))
    if game is None:
        raise ValueError("无法解析原 PGN。")

    cleaned = clean_sparse_notes(notes)
    for path_key, text in cleaned.items():
        tokens = path_key.split()
        node: chess.pgn.GameNode = game
        board = game.board()
        valid = True
        for uci in tokens:
            try:
                mv = chess.Move.from_uci(uci)
                if mv not in board.legal_moves:
                    valid = False
                    break
            except ValueError:
                valid = False
                break
            next_node = node.variation(mv) if node.has_variation(mv) else node.add_variation(mv)
            board.push(mv)
            node = next_node
        if valid:
            # 根节点和变化采用相同规则。合并多段箭头，去掉码间空格以兼容 PGN 阅读器。
            body, arrows = split_note(text)
            node.comment = format_note(body.replace("{", "(").replace("}", ")"), arrows)

    exporter = chess.pgn.StringExporter(headers=True, variations=True, comments=True)
    return game.accept(exporter).strip() + "\n"
