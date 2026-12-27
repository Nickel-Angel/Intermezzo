import React, { useState, useRef, useEffect } from "react";
import {
  Animated,
  Image,
  Platform,
  View,
  Text,
  StyleSheet,
} from "react-native";
import {
  Game,
  route,
  BoardState,
  Analysis,
  Note,
  indexOf,
  square,
  pieces,
  toggle,
  splitNote,
} from "./core";
import { c, s, Picture, Btn } from "./ui";

import arrowImages from "./arrows.json";

function Arrow({ code, u, flip }: { code: string; u: number; flip: boolean }) {
  const a = indexOf(code.slice(1, 3), flip),
    b = indexOf(code.slice(3), flip);
  const ax = a % 8,
    ay = Math.floor(a / 8),
    bx = b % 8,
    by = Math.floor(b / 8);
  const uri = (arrowImages as Record<string, string>)[
    [code[0], bx - ax, by - ay].join(",")
  ];
  if (!uri) return null;
  return (
    <Image
      source={{ uri }}
      resizeMode="stretch"
      style={{
        position: "absolute",
        left: Math.min(ax, bx) * u,
        top: Math.min(ay, by) * u,
        width: (Math.abs(bx - ax) + 1) * u,
        height: (Math.abs(by - ay) + 1) * u,
        opacity: 0.85,
      }}
    />
  );
}
type Props = {
  size: number;
  game: Game;
  board?: BoardState;
  analysis?: Analysis;
  hint: boolean;
  draft?: Note;
  color: string;
  change: (v: Note) => void;
  move: (uci: string) => void;
  locked: boolean;
};
type Point = {
  locationX: number;
  locationY: number;
  button?: number;
  buttons?: number;
};
export function Board({
  size,
  game: g,
  board,
  analysis,
  hint,
  draft,
  color,
  change,
  move,
  locked,
}: Props) {
  const { fen, last, path } = route(g),
    flip = g.flipped,
    u = size / 8,
    map = pieces(fen);
  const [selected, select] = useState(""),
    [temp, setTemp] = useState<string[]>([]),
    [marks, setMarks] = useState<string[]>([]);
  const [promotion, promote] = useState<string[]>([]);
  const [drag, setDrag] = useState<{ sq: string; x: number; y: number }>();
  const down = useRef<{ sq: string; right: boolean } | undefined>(undefined);
  const previous = useRef({ fen, last });
  const [motion, setMotion] = useState<{ from: string; to: string }[]>([]);
  const progress = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    const old = previous.current;
    previous.current = { fen, last };
    if (fen === old.fen) return;
    const forward = last?.fen_before === old.fen;
    const m = forward
      ? last
      : old.last?.fen_before === fen
        ? old.last
        : undefined;
    setMotion([]);
    if (!m) return;
    const a = m.uci.slice(0, 2),
      b = m.uci.slice(2, 4);
    const shifts = [[a, b]];
    if (m.san.startsWith("O-O"))
      shifts.push([
        b[0] === "g" ? "h" + b[1] : "a" + b[1],
        b[0] === "g" ? "f" + b[1] : "d" + b[1],
      ]);
    setMotion(
      shifts.map(([from, to]) =>
        forward ? { from, to } : { from: to, to: from },
      ),
    );
    progress.setValue(0);
    const anim = Animated.timing(progress, {
      toValue: 1,
      duration: 155,
      useNativeDriver: false,
    });
    anim.start(({ finished }) => {
      if (finished) setMotion([]);
    });
    return () => anim.stop();
  }, [fen]);
  useEffect(() => {
    select("");
    promote([]);
    setTemp([]);
    setMarks([]);
    down.current = undefined;
    setDrag(undefined);
  }, [fen, flip, !!draft]);
  const legal = board?.legal_moves || [];
  const point = (e: Point) =>
    e.locationX < 0 ||
    e.locationY < 0 ||
    e.locationX >= size ||
    e.locationY >= size
      ? ""
      : square(
          Math.floor(e.locationY / u) * 8 + Math.floor(e.locationX / u),
          flip,
        );
  function begin(e: Point) {
    down.current = { sq: point(e), right: e.button === 2 || e.buttons === 2 };
  }
  function track(e: Point) {
    const start = down.current;
    if (
      start &&
      !start.right &&
      !draft &&
      legal.some((m) => m.from === start.sq) &&
      point(e) !== start.sq
    )
      setDrag({ sq: start.sq, x: e.locationX, y: e.locationY });
  }
  function end(e: Point) {
    const start = down.current,
      to = point(e);
    down.current = undefined;
    setDrag(undefined);
    if (!start || !start.sq || !to || locked) return;
    const from = start.sq === to ? selected : start.sq;
    if (draft || start.right || e.button === 2) {
      if (start.right || e.button === 2) {
        if (start.sq === to) {
          if (!draft)
            setMarks(
              marks.includes(to)
                ? marks.filter((m) => m !== to)
                : marks.concat(to),
            );
          return;
        }
      } else if (!from || from === to) {
        select(from === to ? "" : to);
        return;
      }
      if (draft)
        change({ ...draft, arrows: toggle(draft.arrows, color + from + to) });
      else setTemp(toggle(temp, "Y" + start.sq + to));
      select("");
      return;
    }
    setMarks([]);
    setTemp([]);
    const candidates = legal.filter((m) => m.from === from && m.to === to);
    if (candidates.length > 1) promote(candidates.map((m) => m.uci));
    else if (candidates.length === 1) move(candidates[0].uci);
    select(
      candidates.length === 0 &&
        selected !== to &&
        legal.some((m) => m.from === to)
        ? to
        : "",
    );
  }
  type Mouse = {
    nativeEvent: {
      offsetX: number;
      offsetY: number;
      button: number;
      buttons: number;
    };
    preventDefault: () => void;
  };
  const mouse = (e: Mouse) => ({
    ...e.nativeEvent,
    locationX: e.nativeEvent.offsetX,
    locationY: e.nativeEvent.offsetY,
    button: e.nativeEvent.button,
    buttons: e.nativeEvent.buttons,
  });
  const handlers =
    Platform.OS === "web"
      ? {
          onPointerDown: (e: Mouse) => {
            e.preventDefault();
            begin(mouse(e));
          },
          onPointerMove: (e: Mouse) => track(mouse(e)),
          onPointerUp: (e: Mouse) => end(mouse(e)),
          onPointerLeave: () => {
            down.current = undefined;
            setDrag(undefined);
          },
          onContextMenu: (e: Mouse) => e.preventDefault(),
        }
      : {
          onPointerDown: (e: Mouse) => {
            if (e.nativeEvent.button === 2) begin(mouse(e));
          },
          onPointerUp: (e: Mouse) => {
            if (down.current?.right) end(mouse(e));
          },
          onStartShouldSetResponder: () => true,
          onResponderGrant: (e: { nativeEvent: Point }) => {
            if (!down.current?.right) begin(e.nativeEvent);
          },
          onResponderMove: (e: { nativeEvent: Point }) => track(e.nativeEvent),
          onResponderRelease: (e: { nativeEvent: Point }) => end(e.nativeEvent),
          onResponderTerminate: () => {
            down.current = undefined;
            setDrag(undefined);
          },
        };
  const result =
    board?.result ||
    (!g.branch && g.index === g.main.length ? g.headers.Result : "");
  const grade = last?.grade || analysis?.move_grade;
  const score = last?.eval_after || analysis?.score;
  const winner = result === "1-0" ? "K" : result === "0-1" ? "k" : "";
  const arrows = draft?.arrows ?? splitNote(g.notes[path]).arrows;
  const best =
    hint &&
    !draft &&
    analysis?.best_move &&
    !arrows.some((a) => a.slice(1) === analysis.best_move?.slice(0, 4))
      ? ["E" + analysis.best_move.slice(0, 4)]
      : [];
  function player(white: boolean) {
    const side = white ? "White" : "Black",
      elo = g.headers[side + "Elo"],
      name = g.headers[side];
    const playing =
      board?.turn === (white ? "w" : "b") &&
      !board.is_game_over &&
      (!result || result === "*");
    const mat = board?.material,
      diff = (white ? 1 : -1) * (mat?.diff || 0);
    return (
      <View style={[s.row, { height: 46, paddingLeft: 23, width: size + 24 }]}>
        <View
          style={{
            backgroundColor: white ? "#515e57" : "#a1b1a4",
            padding: 3,
            borderRadius: 8,
          }}
        >
          <Picture name={white ? "K" : "k"} size={24} />
        </View>
        <Text
          numberOfLines={1}
          style={{
            fontWeight: "600",
            fontSize: 15,
            color: c.text,
            flexShrink: 1,
          }}
        >
          {name && name !== "?" ? name : white ? "白方" : "黑方"}
          {elo && elo !== "?" ? "  " + elo : ""}
        </Text>
        {size > 410 && (
          <View style={{ flexDirection: "row" }}>
            {mat?.[white ? "captured_by_white" : "captured_by_black"].map(
              (p, i) => (
                <View key={i} style={{ marginRight: -5 }}>
                  <Picture name={p} size={16} />
                </View>
              ),
            )}
          </View>
        )}
        {diff > 0 && <Text style={s.label}>+{diff}</Text>}
        <View style={{ flex: 1 }} />
        <Text style={[s.label, { color: playing ? c.mint : c.dim }]}>
          {playing
            ? board?.is_check
              ? "被将军"
              : "●  行棋中"
            : result && result !== "*"
              ? result
              : white
                ? "WHITE"
                : "BLACK"}
        </Text>
      </View>
    );
  }
  return (
    <View>
      {player(flip)}
      <View style={s.row}>
        <View
          style={{
            height: size,
            width: 16,
            borderRadius: 6,
            overflow: "hidden",
            backgroundColor: "#414a46",
            justifyContent: flip ? "flex-start" : "flex-end",
          }}
        >
          <View
            style={{
              height: (size * (score?.win_pct ?? 50)) / 100,
              backgroundColor: "#f1f3e8",
            }}
          />
        </View>
        <View
          style={{
            width: size,
            height: size,
            overflow: "hidden",
            borderRadius: 8,
          }}
        >
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            {Array.from({ length: 64 }, (_, i) => {
              const sq = square(i, flip),
                p = map[sq],
                x = i % 8,
                y = Math.floor(i / 8),
                light = (x + y) % 2 === 0;
              const isKing = p?.toLowerCase() === "k";
              const badge =
                isKing && (winner || result === "1/2-1/2")
                  ? winner
                    ? winner === p
                      ? "winner"
                      : "checkmate"
                    : "draw"
                  : "";
              const isLast = last?.uci.slice(2, 4) === sq;
              const target =
                !draft &&
                legal.some(
                  (m) => m.from === (drag?.sq || selected) && m.to === sq,
                );
              const check =
                isKing &&
                board?.is_check &&
                p === (board.turn === "w" ? "K" : "k");
              const bg =
                check || marks.includes(sq)
                  ? "#d47162"
                  : selected === sq
                    ? "#f9d881"
                    : isLast || last?.uci.slice(0, 2) === sq
                      ? light
                        ? "#f4ea9f"
                        : "#c3c971"
                      : light
                        ? "#e6ebd6"
                        : "#719582";
              const label = {
                fontWeight: "700" as const,
                color: light ? "#517362" : "#f0f1de",
                fontSize: Math.max(9, u * 0.16),
              };
              return (
                <View
                  key={i}
                  style={{
                    position: "absolute",
                    left: x * u,
                    top: y * u,
                    width: u + 0.3,
                    height: u + 0.3,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: bg,
                  }}
                >
                  {x === 0 && (
                    <Text
                      style={[label, { position: "absolute", left: 3, top: 1 }]}
                    >
                      {sq[1]}
                    </Text>
                  )}
                  {y === 7 && (
                    <Text
                      style={[
                        label,
                        { position: "absolute", right: 3, bottom: 1 },
                      ]}
                    >
                      {sq[0]}
                    </Text>
                  )}
                  {p && drag?.sq !== sq && !motion.some((m) => m.to === sq) && (
                    <Picture name={p} size={u * 0.87} />
                  )}
                  {target && (
                    <View
                      style={{
                        position: "absolute",
                        width: p ? u * 0.94 : u * 0.26,
                        height: p ? u * 0.94 : u * 0.26,
                        borderRadius: u / 2,
                        backgroundColor: p ? "transparent" : "#193e3b60",
                        borderColor: "#193e3b60",
                        borderWidth: p ? 5 : 0,
                      }}
                    />
                  )}
                  {!!badge && (
                    <View style={{ position: "absolute", top: 1, right: 1 }}>
                      <Picture name={badge} size={u * 0.34} />
                    </View>
                  )}
                  {isLast && !!grade && (
                    <View
                      style={[
                        { position: "absolute", top: 1 },
                        badge ? { left: 1 } : { right: 1 },
                      ]}
                    >
                      <Picture name={grade} size={u * 0.34} />
                    </View>
                  )}
                </View>
              );
            })}
            {motion.map((m) => {
              const a = indexOf(m.from, flip),
                b = indexOf(m.to, flip);
              const coord = (i: number, j: number) =>
                progress.interpolate({
                  inputRange: [0, 1],
                  outputRange: [(i + 0.065) * u, (j + 0.065) * u],
                });
              return (
                <Animated.View
                  key={m.to}
                  style={{
                    position: "absolute",
                    left: coord(a % 8, b % 8),
                    top: coord(Math.floor(a / 8), Math.floor(b / 8)),
                  }}
                >
                  <Picture name={map[m.to]} size={u * 0.87} />
                </Animated.View>
              );
            })}
            {best.concat(arrows, temp).map((code, i) => (
              <Arrow key={i} code={code} u={u} flip={flip} />
            ))}
            {drag && (
              <View
                style={{
                  position: "absolute",
                  left: drag.x - u / 2,
                  top: drag.y - u / 2,
                }}
              >
                <Picture name={map[drag.sq]} size={u} />
              </View>
            )}
          </View>
          <View
            accessibilityLabel="棋盘"
            style={StyleSheet.absoluteFill}
            {...handlers}
          />
          {!!promotion.length && (
            <View
              style={[
                StyleSheet.absoluteFill,
                {
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: "#0009",
                },
              ]}
            >
              <View style={s.card}>
                <Text style={s.title}>选择升变棋子</Text>
                <View style={s.wrap}>
                  {promotion.map((m) => (
                    <Btn
                      key={m}
                      title={
                        (
                          { q: "后", n: "马", b: "象", r: "车" } as Record<
                            string,
                            string
                          >
                        )[m[4]]
                      }
                      on={() => {
                        promote([]);
                        move(m);
                      }}
                    />
                  ))}
                </View>
                <Btn title="取消" on={() => promote([])} />
              </View>
            </View>
          )}
        </View>
      </View>
      {player(!flip)}
    </View>
  );
}
