import { useState, useRef, useEffect } from "react";
import { api, Health, Reply } from "./api";
import {
  Analysis,
  blank,
  imported,
  step,
  defaults,
  route,
  mainPGN,
  advance,
  noteText,
  keyMove,
  Game,
  BoardState,
  Move,
  Parsed,
  Notes,
  Note,
  Settings,
  grades,
} from "./core";
import type { Task } from "./Library";

type Cache = { game: Game; settings: Settings; version: number };
type ResponseMove = Move & { state: BoardState };
export function useStudio() {
  const [g, setGame] = useState<Game>(blank),
    [cfg, settings] = useState(defaults),
    [ready, loaded] = useState(false);
  const [tab, page] = useState("分析"),
    [drawer, draw] = useState(false),
    [bot, auto] = useState(false);
  const [health, status] = useState<Health>(),
    [board, setBoard] = useState<BoardState>(),
    [analysis, setAnalysis] = useState<Analysis>();
  const [draft, edit] = useState<Note>(),
    [color, paint] = useState("B"),
    [responses, replies] = useState<Record<string, Reply>>({});
  const [busy, wait] = useState(""),
    [notice, notify] = useState(""),
    [engineError, fail] = useState(""),
    [version, refresh] = useState(0);
  const [confirm, ask] = useState("");
  const { path, last, fen } = route(g);
  const current = board?.fen === fen ? board : undefined;
  const a = analysis?.fen === fen ? analysis : undefined;
  const pgn = mainPGN(
    g,
    !g.branch && g.index === g.main.length
      ? current?.result || undefined
      : undefined,
  );
  const reply = responses[path];
  const locked = useRef(false);
  const run: Task = async (label, work) => {
    if (locked.current) return;
    locked.current = true;
    wait(label);
    notify("");
    try {
      await work();
    } catch (e) {
      notify((e as Error).message);
    } finally {
      locked.current = false;
      wait("");
    }
  };
  function patch(changes: Partial<Settings>) {
    settings((old) => ({ ...old, ...changes }));
  }
  async function scan() {
    const data = await api<Health>("health");
    status(data);
    const models = data.ollama.models;
    if (models.length)
      settings((old) =>
        models.includes(old.model) ? old : { ...old, model: models[0] },
      );
  }
  async function restore() {
    const cache = await api<Cache | null>("session");
    if (cache?.version === 1) {
      const game = cache.game;
      if (game.file) {
        try {
          const file = await api<{ notes: Notes; pgn: string }>(
            "library/file?path=" + encodeURIComponent(game.file),
          );
          const parsed = await api<Parsed>("parse-pgn", { pgn: file.pgn });
          if (
            game.start === parsed.initial_fen &&
            game.main.map((m) => m.uci).join(" ") ===
              parsed.moves.map((m) => m.uci).join(" ")
          )
            game.notes = file.notes;
          else {
            game.file = "";
            notify("原棋谱已更新。已将上次会话恢复为临时副本。");
          }
        } catch {
          game.file = "";
          notify("原棋谱不可用，已恢复临时副本。");
        }
      }
      setGame(game);
      settings({ ...defaults, ...cache.settings });
    }
    loaded(true);
    scan().catch((e) => notify(e.message));
  }
  useEffect(() => {
    run("正在连接本地服务", restore);
  }, []);
  const pending = useRef(Promise.resolve());
  useEffect(() => {
    if (!ready) return;
    const payload = { version: 1, game: g, settings: cfg };
    pending.current = pending.current
      .then(() => api<void>("session", payload, "PUT"))
      .catch((e) => notify("缓存失败 · " + e.message));
  }, [g, cfg, ready]);
  useEffect(() => {
    if (!ready) return;
    let alive = true;
    api<BoardState>("state", { fen })
      .then((b) => {
        if (alive) setBoard(b);
      })
      .catch((e) => {
        if (alive) notify(e.message);
      });
    return () => {
      alive = false;
    };
  }, [fen, ready, version]);
  useEffect(() => {
    if (!ready) return;
    let alive = true;
    setAnalysis(undefined);
    fail("");
    const timer = setTimeout(() => {
      api<Analysis>("analyze", {
        fen,
        time_limit: cfg.time,
        multipv: cfg.multi,
        previous_move:
          last && !last.grade
            ? { fen: last.fen_before, uci: last.uci }
            : undefined,
      })
        .then((data) => {
          if (alive) setAnalysis(data);
        })
        .catch((e) => {
          if (alive) fail(e.message);
        });
    }, 120);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [fen, path, cfg.time, cfg.multi, version, ready]);
  function navigate(next: Game) {
    if (busy || locked.current) return;
    if (draft) {
      notify("请先保存或取消本步笔记。");
      return;
    }
    notify("");
    setGame(next);
  }
  function go(index: number) {
    navigate({ ...g, index, branch: undefined });
  }
  function travel(delta: number) {
    navigate(step(g, delta));
  }
  function key(direction: number) {
    for (
      let i = g.index + direction;
      i >= 1 && i <= g.main.length;
      i += direction
    )
      if (keyMove(g.main[i - 1])) return go(i);
    go(direction === 1 ? g.main.length : 0);
  }
  async function open(text: string, file = "", notes?: Notes, review = true) {
    const source = { pgn: text.trim().replace(/^\uFEFF/, "") };
    let parsed = await api<Parsed>("parse-pgn", source);
    if (review && health?.stockfish_ready !== false)
      parsed = await api<Parsed>("review-pgn", {
        ...source,
        time_per_move: cfg.review,
      });
    else if (review)
      notify("未检测到 Stockfish，已打开棋谱。可在安装后重新复盘。");
    setGame(
      imported(parsed, cfg.username, file, notes ?? parsed.embedded_notes),
    );
    replies({});
    auto(false);
    edit(undefined);
    page(parsed.accuracy ? "复盘" : "分析");
  }
  function review() {
    run("正在逐手复盘", () => open(pgn, g.file, g.notes));
  }
  async function play(position: string, uci?: string) {
    const data = uci
      ? await api<ResponseMove>("move", { fen: position, uci })
      : await api<ResponseMove>("bot-move", { fen: position, elo: cfg.elo });
    if (!data.uci) throw Error("当前局面没有可执行的走法。");
    const { state, ...move } = data;
    return {
      move: { ...move, fen_before: position, fen_after: state.fen },
      state,
    };
  }
  function move(uci?: string, variation = false) {
    if (draft || !current || current.is_game_over) return;
    run(uci ? "" : "陪练思考中", async () => {
      const first = await play(fen, uci);
      const updated = advance(g, first.move, variation);
      setGame(updated);
      setBoard(first.state);
      if (
        uci &&
        bot &&
        !variation &&
        first.state.turn === "b" &&
        !first.state.is_game_over
      ) {
        wait("陪练思考中");
        const second = await play(first.state.fen);
        setGame(advance(updated, second.move));
        setBoard(second.state);
      }
    });
  }
  function demonstrate(pv?: string[]) {
    if (draft) return;
    if (!pv && g.branch && g.branch.step < g.branch.moves.length)
      return travel(1);
    run("准备演示", async () => {
      const alt = !pv && last;
      const line = route(g).moves.slice(0, alt ? -1 : undefined);
      const base = g.branch
        ? Math.min(line.length, g.branch.base)
        : line.length;
      const moves = line.slice(base);
      const start = moves.length;
      let pos = alt ? last.fen_before : fen;
      const ids =
        pv ||
        last?.best_pv_uci ||
        (
          await api<Analysis>("analyze", {
            fen: pos,
            multipv: 1,
            time_limit: cfg.time,
          })
        ).lines[0]?.pv_uci.slice(0, 6);
      if (!ids?.length) throw Error("此局面没有可演示的后续着法。");
      for (const id of ids) {
        const result = await play(pos, id);
        moves.push(result.move);
        pos = result.state.fen;
      }
      setGame({ ...g, branch: { base, moves, step: start + 1 } });
    });
  }
  function save(n: Note) {
    run("保存笔记", async () => {
      const notes = { ...g.notes },
        text = noteText(n);
      if (text) notes[path] = text;
      else delete notes[path];
      if (g.file) await api("library/notes", { path: g.file, notes }, "PUT");
      setGame({ ...g, notes });
      edit(undefined);
    });
  }
  function coach(question: string) {
    run("讲师正在分析局面", async () => {
      const grade = last?.grade || a?.move_grade;
      const data = await api<Reply>("coach", {
        fen,
        question,
        last_move_info: last
          ? { ...last, grade_label: grade ? grades[grade] : undefined }
          : undefined,
        model: cfg.model,
        enable_thinking: cfg.thinking,
      });
      replies((old) => ({ ...old, [path]: data }));
    });
  }
  function reset() {
    if (confirm === "清空全部缓存") settings(defaults);
    setGame(blank());
    edit(undefined);
    replies({});
    auto(false);
    draw(false);
    ask("");
    page("分析");
    notify("");
  }
  return {
    g,
    setGame,
    cfg,
    patch,
    board: current,
    a,
    reply,
    health,
    ready,
    restore,
    busy,
    notice,
    notify,
    engineError,
    rerun: () => refresh((v) => v + 1),
    scan,
    tab,
    page,
    drawer,
    draw,
    bot,
    auto,
    confirm,
    ask,
    reset,
    draft,
    edit,
    color,
    paint,
    run,
    go,
    travel,
    key,
    open,
    review,
    move,
    demonstrate,
    save,
    coach,
    pgn,
  };
}
export type Studio = ReturnType<typeof useStudio>;
