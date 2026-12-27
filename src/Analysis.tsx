import React from "react";
import { Text, View, Pressable } from "react-native";
import { Game, Analysis, grades, numberOf, route } from "./core";
import { c, s, Line, Picture, Btn, IconButton } from "./ui";
type Controls = { g: Game; go: (index: number) => void };
export function Moves({ g, go }: Controls) {
  let path = "";
  return (
    <View style={{ gap: 10 }}>
      <View style={s.spread}>
        <Text style={s.title}>走棋记录</Text>
        <Text style={s.dim}>{g.main.length} 手</Text>
      </View>
      {!g.main.length && (
        <Text style={s.dim}>点击或拖动棋子开始，右键拖动可临时画箭头。</Text>
      )}
      <View style={s.wrap}>
        {g.main.map((m, i) => {
          path = (path + " " + m.uci).trim();
          return (
            <Pressable
              key={i}
              onPress={() => go(i + 1)}
              style={[
                s.row,
                {
                  paddingHorizontal: 9,
                  paddingVertical: 6,
                  borderRadius: 7,
                  gap: 4,
                  backgroundColor: i + 1 === g.index ? c.green : c.raised,
                },
              ]}
            >
              <Text style={s.dim}>{numberOf(m.fen_before)}</Text>
              <Text style={{ color: c.text, fontWeight: "600" }}>{m.san}</Text>
              {m.grade && <Picture name={m.grade} size={16} />}
              {!!g.notes[path] && <Text style={{ color: c.gold }}>•</Text>}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
export function Review({
  g,
  go,
  review,
  library,
}: Controls & { review: () => void; library: () => void }) {
  const r = g.report,
    m = route(g).last;
  return (
    <View style={{ gap: 14 }}>
      <View style={s.spread}>
        <Text style={s.title}>全局复盘</Text>
        {g.main.length ? (
          <Btn title={r ? "重新复盘" : "开始复盘"} primary on={review} />
        ) : (
          <IconButton name="library" label="打开棋谱库" on={library} />
        )}
      </View>
      {r ? (
        <>
          <View
            style={{
              height: 96,
              flexDirection: "row",
              backgroundColor: "#131815",
              borderRadius: 7,
              overflow: "hidden",
            }}
          >
            {g.main.map((move, i) => (
              <Pressable
                key={i}
                accessibilityLabel={"第 " + (i + 1) + " 手 " + move.san}
                onPress={() => go(i + 1)}
                style={{ flex: 1, justifyContent: "flex-end" }}
              >
                <View
                  style={{
                    height: (move.eval_after?.win_pct ?? 50) * 0.96,
                    backgroundColor: i + 1 === g.index ? c.mint : "#c7d4cb",
                  }}
                />
                {i + 1 === g.index && (
                  <View
                    style={{
                      position: "absolute",
                      width: 2,
                      backgroundColor: "#f7ab46",
                      height: 96,
                    }}
                  />
                )}
              </Pressable>
            ))}
            <View
              pointerEvents="none"
              style={{
                position: "absolute",
                top: 48,
                width: "100%",
                height: 1,
                backgroundColor: "#84978e",
              }}
            />
          </View>
          <Text style={s.dim}>白方胜率走势　·　点击图表跳到对应着法</Text>
          <View style={s.row}>
            {(["white", "black"] as const).map((side) => (
              <View
                key={side}
                style={{
                  flex: 1,
                  backgroundColor: c.raised,
                  padding: 12,
                  gap: 6,
                  borderRadius: 10,
                }}
              >
                <Text style={s.dim}>
                  {side === "white" ? "白方" : "黑方"}精准度
                </Text>
                <Text style={[s.title, { fontSize: 26 }]}>
                  {r.accuracy[side]}%
                </Text>
                <Text style={s.dim}>估算表现分　{r.estimated_elo[side]}</Text>
              </View>
            ))}
          </View>
          {m?.grade && (
            <Text style={s.body}>
              本手精准度 {m.accuracy}%　首选 {m.best_san || "—"}
            </Text>
          )}
          {Object.entries(grades).map(([id, label]) => (
            <View key={id} style={s.spread}>
              <Text style={s.body}>{r.summary.white[id]}</Text>
              <View style={s.row}>
                <Picture name={id} />
                <Text style={s.dim}>{label}</Text>
              </View>
              <Text style={s.body}>{r.summary.black[id]}</Text>
            </View>
          ))}
        </>
      ) : (
        <Text style={s.dim}>
          导入 PGN 或走出一段主线，即可查看双方精准度、表现分和关键失误。
        </Text>
      )}
      <Line />
      <Moves g={g} go={go} />
    </View>
  );
}
export function Lines({
  g,
  go,
  a,
  refresh,
  show,
  error,
}: Controls & {
  a?: Analysis;
  refresh: () => void;
  show: (pv: string[]) => void;
  error: string;
}) {
  return (
    <View style={{ gap: 14 }}>
      <View style={s.spread}>
        <Text style={s.title}>候选走法</Text>
        <Text style={s.dim}>
          {a?.lines[0] ? "深度 " + a.lines[0].depth : ""}
        </Text>
        <Btn title="重新分析" on={refresh} />
      </View>
      {!a ? (
        <Text style={s.dim}>{error || "Stockfish 正在分析当前局面…"}</Text>
      ) : !a.lines.length ? (
        <Text style={s.dim}>已到终局</Text>
      ) : (
        a.lines.map((line, i) => (
          <Pressable
            key={i}
            style={s.row}
            onPress={() => show(line.pv_uci.slice(0, 8))}
          >
            <View
              style={{
                backgroundColor: i === 0 ? c.mint : c.raised,
                minWidth: 59,
                borderRadius: 6,
                paddingVertical: 7,
              }}
            >
              <Text
                style={{
                  color: i === 0 ? c.bg : c.text,
                  fontSize: 14,
                  textAlign: "center",
                  fontWeight: "700",
                }}
              >
                {line.score.text}
              </Text>
            </View>
            <Text style={[s.body, { flex: 1, fontSize: 14 }]} numberOfLines={1}>
              {line.pv_san.slice(0, 8).join("  ")}
            </Text>
            <Text style={s.dim}>›</Text>
          </Pressable>
        ))
      )}
      <Line />
      <Moves g={g} go={go} />
      {!!route(g).last?.facts?.length && (
        <Text style={s.dim}>{route(g).last?.facts?.join(" ")}</Text>
      )}
    </View>
  );
}
