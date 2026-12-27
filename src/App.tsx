import React, { useEffect } from "react";
import {
  View,
  Text,
  Pressable,
  ScrollView,
  StyleSheet,
  Platform,
  useWindowDimensions,
  ActivityIndicator,
} from "react-native";
import { createTheme, ThemeProvider } from "@rneui/themed";
import { Board } from "./Board";
import { Library } from "./Library";
import { Journal, SettingsPanel, Bot } from "./Journal";
import { Review, Lines } from "./Analysis";
import { useStudio } from "./useStudio";
import { useDropdown, DropdownContext } from "./Dropdown";
import { c, s, Picture, Btn, Line, IconButton } from "./ui";
const theme = createTheme({
  mode: "dark",
  darkColors: { primary: c.mint, background: c.bg },
});
type Shortcut = {
  key?: string;
  code?: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
};
function Workspace() {
  const x = useStudio();
  const { g, board, a, tab, draft, cfg, notice, busy, health } = x;
  const windowSize = useWindowDimensions();
  const [content, setContent] = React.useState<{
    width: number;
    height: number;
  }>();
  const { width, height } = content ?? windowSize,
    compact = width < 860 || height < 600;
  const size = Math.floor(
    compact
      ? Math.max(160, Math.min(600, width - 52))
      : Math.min(840, width - 505, height - 278),
  );
  const menu = useDropdown(width, height);
  const controls = { g, go: x.go };
  const blocked = !!(draft || busy || x.confirm);
  const jump = (d: number) => x.travel(d);
  function shortcut(e: Shortcut, input = false) {
    const key = e.key || e.code;
    if (menu.handleKey(key || "")) return;
    if (busy) return;
    if (key === "Escape") {
      if (x.confirm) x.ask("");
      else if (x.drawer) x.draw(false);
      else if (draft) x.edit(undefined);
      else if (g.branch) x.go(g.index);
    }
    if (x.drawer || x.confirm) return;
    if (draft && key === "Enter" && (e.ctrlKey || e.metaKey)) {
      x.save(draft);
      return;
    }
    if (!input && !draft && !x.drawer) {
      if (key === "ArrowLeft") jump(-1);
      if (key === "ArrowRight") jump(1);
    }
  }
  useEffect(() => {
    if (Platform.OS !== "web") return;
    const listener = (e: KeyboardEvent) => {
      const input = ["INPUT", "TEXTAREA"].includes(
        (e.target as HTMLElement)?.tagName,
      );
      if (draft && e.key === "Enter" && (e.ctrlKey || e.metaKey))
        e.preventDefault();
      if (menu.provider.current && e.key !== "Tab") e.preventDefault();
      shortcut(e, input);
    };
    document.addEventListener("keydown", listener, true);
    return () => document.removeEventListener("keydown", listener, true);
  });
  const nativeKeys =
    Platform.OS === "web"
      ? {}
      : {
          focusable: true,
          onKeyDown: (e: { nativeEvent: Shortcut }) => shortcut(e.nativeEvent),
        };
  const continuing = g.branch && g.branch.step < g.branch.moves.length;
  const nav = (
    <View style={{ gap: 9, width: size + 24 }}>
      <View style={[s.row, { gap: 7 }]}>
        <IconButton
          large
          name="first"
          label="回到开头"
          disabled={blocked}
          on={() => x.go(0)}
        />
        <IconButton
          large
          name="back"
          label="上一步"
          disabled={blocked}
          on={() => jump(-1)}
        />
        <IconButton
          large
          active
          name={continuing ? "play" : "best"}
          label={continuing ? "继续演示" : "演示最佳"}
          disabled={blocked}
          on={() => x.demonstrate()}
        />
        <IconButton
          large
          name="next"
          label="下一步"
          disabled={blocked}
          on={() => jump(1)}
        />
        <IconButton
          large
          name="last"
          label="跳到末尾"
          disabled={blocked}
          on={() => x.go(g.main.length)}
        />
      </View>
      <View style={s.spread}>
        {g.branch ? (
          <Btn active title="返回主线" on={() => x.go(g.index)} />
        ) : (
          <Text style={s.dim}>
            主线　{g.index} / {g.main.length}
          </Text>
        )}
        <View style={s.row}>
          {g.report && size > 380 && (
            <Btn title="上一重点" disabled={blocked} on={() => x.key(-1)} />
          )}
          {g.report && (
            <Btn title="下一重点" disabled={blocked} on={() => x.key(1)} />
          )}
          {!g.report && (
            <Btn
              title="全局复盘"
              disabled={blocked || !g.main.length}
              on={x.review}
            />
          )}
        </View>
      </View>
    </View>
  );
  const left = (
    <View style={{ alignItems: "center", gap: 8 }}>
      <Board
        game={g}
        size={size}
        board={board}
        analysis={a}
        locked={!board || !!busy}
        color={x.color}
        hint={cfg.hint}
        draft={draft}
        change={x.edit}
        move={x.move}
      />
      {nav}
    </View>
  );
  const right = (
    <View style={{ gap: 14, paddingBottom: 18 }}>
      {g.branch && (
        <View
          style={[
            s.spread,
            { padding: 10, borderRadius: 10, backgroundColor: c.green },
          ]}
        >
          <Text style={s.label}>
            变化　{g.branch.step} / {g.branch.moves.length}
          </Text>
          <Btn title="返回主线" on={() => x.go(g.index)} />
        </View>
      )}
      <Journal x={x} />
      <View style={[s.card, { paddingHorizontal: compact ? 12 : 17 }]}>
        <View style={s.row}>
          {["分析", "复盘", "陪练", "棋谱库"].map((t) => (
            <Pressable
              key={t}
              accessibilityRole="tab"
              accessibilityState={{ selected: tab === t }}
              onPress={() => x.page(t)}
              style={{
                flex: 1,
                alignItems: "center",
                paddingBottom: 12,
                borderBottomWidth: 2,
                borderColor: t === tab ? c.mint : c.line,
              }}
            >
              <Text
                style={{
                  color: t === tab ? c.mint : c.dim,
                  fontWeight: "700",
                  fontSize: 15,
                }}
              >
                {t}
              </Text>
            </Pressable>
          ))}
        </View>
        <View
          pointerEvents={draft ? "none" : "auto"}
          style={{ opacity: draft ? 0.55 : 1 }}
        >
          {tab === "分析" ? (
            <Lines
              {...controls}
              a={a}
              show={x.demonstrate}
              error={x.engineError}
              refresh={x.rerun}
            />
          ) : tab === "复盘" ? (
            <Review
              {...controls}
              review={x.review}
              library={() => x.page("棋谱库")}
            />
          ) : tab === "陪练" ? (
            <Bot x={x} />
          ) : (
            <Library
              g={g}
              pgn={x.pgn}
              setGame={x.setGame}
              run={x.run}
              open={x.open}
              clear={() => x.ask("清空全部缓存")}
            />
          )}
        </View>
      </View>
    </View>
  );
  return (
    <DropdownContext.Provider value={menu.provider}>
      <View
        {...nativeKeys}
        onLayout={(event) => {
          const { width, height } = event.nativeEvent.layout;
          if (width > 0 && height > 0)
            setContent((old) =>
              old?.width === width && old.height === height
                ? old
                : { width, height },
            );
        }}
        style={{ flex: 1, backgroundColor: c.bg }}
      >
        <View
          style={{
            backgroundColor: "#1c221f",
            borderBottomColor: c.line,
            borderBottomWidth: 1,
          }}
        >
          <View
            style={[
              s.row,
              {
                width: "100%",
                maxWidth: 1440,
                alignSelf: "center",
                paddingHorizontal: compact ? 12 : 28,
                height: 65,
              },
            ]}
          >
            <View
              style={{ backgroundColor: c.mint, padding: 4, borderRadius: 10 }}
            >
              <Picture name="n" size={28} />
            </View>
            <Text
              numberOfLines={1}
              style={[s.title, { flex: 1, fontSize: width < 540 ? 16 : 19 }]}
            >
              {width < 540 ? "国际象棋教练" : "Local Chess Coach"}
            </Text>
            {width > 675 && (
              <View style={[s.row, { gap: 18, marginRight: 16 }]}>
                <Text
                  style={{ color: health?.stockfish_ready ? c.mint : c.dim }}
                >
                  ●　Stockfish
                </Text>
                <Text style={{ color: health?.ollama.online ? c.mint : c.dim }}>
                  ●　Ollama
                </Text>
              </View>
            )}
            <IconButton
              name="flip"
              label="翻转棋盘"
              on={() => x.setGame({ ...g, flipped: !g.flipped })}
            />
            <IconButton name="settings" label="设置" on={() => x.draw(true)} />
          </View>
        </View>
        {x.ready ? (
          compact ? (
            <ScrollView contentContainerStyle={{ padding: 12, gap: 18 }}>
              {left}
              {right}
            </ScrollView>
          ) : (
            <View
              style={{
                flex: 1,
                flexDirection: "row",
                gap: 26,
                paddingHorizontal: 22,
                width: "100%",
                maxWidth: size + 635,
                alignSelf: "center",
                justifyContent: "center",
              }}
            >
              <View style={{ justifyContent: "center" }}>{left}</View>
              <ScrollView style={{ flex: 1, maxWidth: 540, marginTop: 18 }}>
                {right}
              </ScrollView>
            </View>
          )
        ) : (
          <View
            style={{ flex: 1, justifyContent: "center", alignItems: "center" }}
          >
            <Btn
              title="重新连接本地服务"
              on={() => x.run("连接服务", x.restore)}
            />
          </View>
        )}
        {x.drawer && (
          <View style={[StyleSheet.absoluteFill, { backgroundColor: "#0008" }]}>
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={() => x.draw(false)}
            />
            <ScrollView
              style={{ backgroundColor: c.panel, width: Math.min(width, 380) }}
              contentContainerStyle={{ padding: 22 }}
            >
              <SettingsPanel x={x} />
            </ScrollView>
          </View>
        )}
        {!!x.confirm && (
          <View
            style={[
              StyleSheet.absoluteFill,
              {
                backgroundColor: "#0009",
                alignItems: "center",
                justifyContent: "center",
              },
            ]}
          >
            <View style={[s.card, { maxWidth: 364 }]}>
              <Text style={s.title}>{x.confirm}？</Text>
              <Line />
              <Text style={s.body}>
                {x.confirm === "清空本步笔记"
                  ? "本步的正文和箭头将一起删除。"
                  : "当前临时棋局与未保存内容将丢失。棋谱库文件会保留。"}
              </Text>
              <View style={s.row}>
                <Btn title="取消" on={() => x.ask("")} />
                <Btn
                  danger
                  title="确认"
                  on={() => {
                    if (x.confirm === "清空本步笔记") {
                      x.ask("");
                      x.save({ text: "", arrows: [] });
                    } else x.reset();
                  }}
                />
              </View>
            </View>
          </View>
        )}
        {!!notice && (
          <Pressable
            onPress={() => x.notify("")}
            style={{
              position: "absolute",
              bottom: 12,
              alignSelf: "center",
              maxWidth: "95%",
              backgroundColor: "#593831",
              borderRadius: 12,
              padding: 13,
            }}
          >
            <Text style={s.body}>{notice}　×</Text>
          </Pressable>
        )}
        {!!busy && (
          <View
            style={[
              StyleSheet.absoluteFill,
              {
                backgroundColor: "#12181377",
                alignItems: "center",
                justifyContent: "center",
              },
            ]}
          >
            <View style={[s.row, s.card]}>
              <ActivityIndicator color={c.mint} />
              <Text style={s.body}>{busy}…</Text>
            </View>
          </View>
        )}
        {menu.overlay}
      </View>
    </DropdownContext.Provider>
  );
}
export default function App() {
  return (
    <ThemeProvider theme={theme}>
      <Workspace />
    </ThemeProvider>
  );
}
