export const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
export const grades: Record<string, string> = {
  brilliant: "妙手",
  great: "精彩",
  best: "最佳",
  excellent: "优秀",
  good: "良好",
  book: "谱着",
  inaccuracy: "不精确",
  mistake: "失误",
  blunder: "昏招",
};
export const keyMove = (m: Move) =>
  ["brilliant", "great", "mistake", "blunder"].includes(m.grade || "");
export const colors: Record<string, string> = {
  B: "#368ff7",
  R: "#f25043",
  Y: "#ffc432",
  G: "#39b96a",
};
export type Notes = Record<string, string>;
export type Score = { text: string; win_pct: number };
export type Move = {
  fen_before: string;
  fen_after: string;
  uci: string;
  san: string;
  grade?: string;
  grade_label?: string;
  best_san?: string;
  best_pv_uci?: string[];
  eval_after?: Score;
  accuracy?: number;
  facts?: string[];
};
type Pair<T> = { white: T; black: T };
export type Report = {
  accuracy: Pair<number>;
  estimated_elo: Pair<number>;
  summary: Pair<Record<string, number>>;
};
export type Parsed = Partial<Report> & {
  headers: Notes;
  initial_fen: string;
  moves: Move[];
  embedded_notes: Notes;
};
export type Game = {
  start: string;
  headers: Notes;
  main: Move[];
  index: number;
  branch?: { base: number; moves: Move[]; step: number };
  notes: Notes;
  file: string;
  flipped: boolean;
  report?: Report;
};
export type BoardState = {
  fen: string;
  turn: "w" | "b";
  is_check: boolean;
  is_game_over: boolean;
  result: string | null;
  material: {
    diff: number;
    captured_by_white: string[];
    captured_by_black: string[];
  };
  legal_moves: { from: string; to: string; uci: string; san: string }[];
};
export type Analysis = {
  fen: string;
  score: Score;
  best_move?: string;
  move_grade?: string;
  lines: { depth: number; score: Score; pv_san: string[]; pv_uci: string[] }[];
};
export const defaults = {
  username: "",
  model: "qwen3.5:4b",
  thinking: false,
  hint: true,
  time: 0.45,
  review: 0.15,
  ai: false,
  elo: 1100,
  multi: 3,
};
export type Settings = typeof defaults;
export function blank(): Game {
  return {
    start: START,
    headers: {},
    main: [],
    index: 0,
    notes: {},
    file: "",
    flipped: false,
  };
}
export function imported(
  data: Parsed,
  username: string,
  file = "",
  notes = data.embedded_notes,
): Game {
  const {
    headers,
    initial_fen: start,
    moves: main,
    accuracy,
    estimated_elo,
    summary,
  } = data;
  const match = (name: string) =>
    !!username.trim() &&
    username.trim().toLowerCase() === name?.trim().toLowerCase();
  const first = main.findIndex(keyMove);
  const index = Object.keys(notes).length
    ? notes[""]
      ? 0
      : Math.min(1, main.length)
    : first < 0
      ? main.length
      : first + 1;
  return {
    start,
    headers,
    main,
    index,
    file,
    notes,
    flipped: match(headers.Black) && !match(headers.White),
    report:
      accuracy && estimated_elo && summary
        ? { accuracy, estimated_elo, summary }
        : undefined,
  };
}
export function route(g: Game) {
  const b = g.branch;
  const all = b ? g.main.slice(0, b.base).concat(b.moves) : g.main;
  const i = b ? b.base + b.step : g.index;
  const moves = all.slice(0, i),
    last: Move | undefined = moves[i - 1];
  return {
    moves,
    last,
    fen: last?.fen_after ?? g.start,
    path: moves.map((m) => m.uci).join(" "),
    next: all[i],
  };
}
export function step(g: Game, delta: number): Game {
  const b = g.branch;
  if (b) {
    const i = b.step + delta;
    return i <= 0 || i > b.moves.length
      ? { ...g, branch: undefined }
      : { ...g, branch: { ...b, step: i } };
  }
  return { ...g, index: Math.min(g.main.length, Math.max(0, g.index + delta)) };
}
export function advance(g: Game, m: Move, variation = false): Game {
  if (route(g).next?.uci === m.uci) return step(g, 1);
  const b = g.branch;
  if (b || variation || g.index < g.main.length || g.file || g.report) {
    const moves = b ? b.moves.slice(0, b.step).concat(m) : [m];
    return {
      ...g,
      branch: { base: b?.base ?? g.index, moves, step: moves.length },
    };
  }
  return { ...g, main: g.main.concat(m), index: g.index + 1 };
}
export function splitNote(raw = "") {
  const arrows: string[] = [];
  const text = raw
    .replace(
      /\[%cal\s+([RGBY][a-h][1-8][a-h][1-8](?:,\s*[RGBY][a-h][1-8][a-h][1-8])*)\]/g,
      (_, codes: string) => {
        arrows.push(...codes.split(/,\s*/));
        return "";
      },
    )
    .trim();
  return { text, arrows };
}
export type Note = ReturnType<typeof splitNote>;
export function noteText(n: Note) {
  return [
    n.text.trim(),
    n.arrows.length ? "[%cal " + n.arrows.join(",") + "]" : "",
  ]
    .filter(Boolean)
    .join("\n");
}
export function toggle(arrows: string[], code: string) {
  const rest = arrows.filter((a) => a.slice(1) !== code.slice(1));
  return arrows.includes(code) ? rest : rest.concat(code);
}
export function choices(g: Game) {
  const { path, next } = route(g);
  const prefix = path ? path + " " : "";
  const ids = new Set<string>();
  if (next) ids.add(next.uci);
  const nearest = new Map<string, string>();
  for (const key of Object.keys(g.notes)) {
    if (!key.startsWith(prefix) || key.length <= prefix.length) continue;
    const uci = key.slice(prefix.length).split(" ")[0];
    ids.add(uci);
    const previous = nearest.get(uci);
    if (!previous || previous.length > key.length) nearest.set(uci, key);
  }
  if (next && ids.size === 1 && !g.branch) return [];
  return Array.from(ids, (uci) => {
    const key = nearest.get(uci) || prefix + uci;
    return {
      uci,
      current: next?.uci === uci,
      later: key !== prefix + uci,
      ...splitNote(g.notes[key]),
    };
  });
}
export function numberOf(fen: string) {
  const parts = fen.split(" ");
  return parts[5] + (parts[1] === "w" ? "." : "...");
}
export function mainPGN(g: Game, result?: string) {
  const headers: Notes = {
    Event: "Local Chess Coach",
    White: "White",
    Black: "Black",
    ...g.headers,
  };
  if (g.start !== START) {
    headers.SetUp = "1";
    headers.FEN = g.start;
  }
  headers.Result = result || headers.Result || "*";
  const tags = Object.entries(headers)
    .map(([k, v]) => "[" + k + ' "' + v.replace(/["\\]/g, "\\$&") + '"]')
    .join("\n");
  const moves = g.main.map(
    (m, i) =>
      (i === 0 || m.fen_before.split(" ")[1] === "w"
        ? numberOf(m.fen_before) + " "
        : "") + m.san,
  );
  return tags + "\n\n" + moves.concat(headers.Result).join(" ");
}
export function square(i: number, flip: boolean) {
  const j = flip ? 63 - i : i;
  return "abcdefgh"[j % 8] + String(8 - Math.floor(j / 8));
}
export function indexOf(s: string, flip: boolean) {
  const j = (8 - Number(s[1])) * 8 + "abcdefgh".indexOf(s[0]);
  return flip ? 63 - j : j;
}
export function pieces(fen: string) {
  const map: Notes = {};
  const cells = fen
    .split(" ")[0]
    .replace(/\//g, "")
    .replace(/\d/g, (d) => " ".repeat(+d));
  Array.from(cells).forEach((p, i) => {
    if (p !== " ") map[square(i, false)] = p;
  });
  return map;
}
