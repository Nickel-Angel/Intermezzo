import React, { useState } from "react";
import { Text, View, Pressable } from "react-native";
import { choices, colors, grades, route, splitNote, numberOf } from "./core";
import { Dropdown } from "./Dropdown";
import {
  IconButton,
  Btn,
  Field,
  Line,
  Markdown,
  Picture,
  Toggle,
  c,
  s,
} from "./ui";
import type { Studio } from "./useStudio";
export function Journal({ x }: { x: Studio }) {
  const {
    g,
    a,
    cfg,
    patch,
    board,
    reply,
    coach,
    draft,
    edit,
    paint,
    color,
    save,
  } = x;
  const { path, last } = route(g);
  const [branches, list] = useState(false),
    [question, type] = useState(""),
    [detail, view] = useState("");
  const note = splitNote(g.notes[path]),
    options = choices(g),
    grade = last?.grade || a?.move_grade;
  const score = last?.eval_after || a?.score;
  return (
    <View style={s.card}>
      <View style={s.row}>
        <Btn
          title={
            "棋局笔记" +
            (options.length
              ? "  " + options.length
              : note.text || note.arrows.length
                ? "  •"
                : "")
          }
          active={!cfg.ai}
          on={() => patch({ ai: false })}
        />
        <Btn
          title="AI 讲师"
          active={cfg.ai}
          disabled={!!draft}
          on={() => patch({ ai: true })}
        />
        <Text
          numberOfLines={1}
          style={[s.dim, { flex: 1, textAlign: "right" }]}
        >
          {g.file?.split("/").pop() || "临时棋局"}
        </Text>
      </View>
      <View style={s.row}>
        {grade && <Picture name={grade} size={26} />}
        <Text style={[s.title, { flex: 1 }]}>
          {last
            ? numberOf(last.fen_before) +
              " " +
              last.san +
              (grade ? "　" + grades[grade] : "")
            : "起始局面"}
        </Text>
        {!!score && (
          <Text style={[s.title, { color: c.mint }]}>{score.text}</Text>
        )}
      </View>
      {cfg.ai ? (
        <>
          {reply ? (
            <>
              <Markdown text={reply.reply} />
              <Text style={s.dim}>{reply.model}</Text>
              <View style={s.wrap}>
                <Btn
                  title="写入笔记"
                  on={() => {
                    patch({ ai: false });
                    edit({
                      ...note,
                      text: [note.text, reply.reply]
                        .filter(Boolean)
                        .join("\n\n"),
                    });
                  }}
                />
                {!!reply.thinking && (
                  <Btn
                    title="思考过程"
                    active={detail === "thinking"}
                    on={() => view(detail === "thinking" ? "" : "thinking")}
                  />
                )}
                <Btn
                  title="模型上下文"
                  active={detail === "prompt"}
                  on={() => view(detail === "prompt" ? "" : "prompt")}
                />
              </View>
              {!!detail && (
                <Text selectable style={s.dim}>
                  {detail === "thinking" ? reply.thinking : reply.debug_prompt}
                </Text>
              )}
            </>
          ) : (
            <Text style={s.dim}>
              {x.health?.ollama.online
                ? "由 " + cfg.model + " 结合当前局面及引擎变化进行讲解。"
                : "未连接 Ollama。请在本机启动服务、准备模型，然后在设置中刷新。"}
            </Text>
          )}
          <Toggle
            title="深度思考"
            value={cfg.thinking}
            on={() => patch({ thinking: !cfg.thinking })}
          />
          <Field
            placeholder="这一步的威胁是什么？"
            value={question}
            onChangeText={type}
            onSubmitEditing={() => coach(question)}
          />
          <View style={s.wrap}>
            <Btn title="讲师点评" primary on={() => coach("")} />
            <Btn
              title="提问"
              disabled={!question.trim()}
              on={() => coach(question)}
            />
            <IconButton
              active
              name="best"
              label="演示最佳"
              on={() => x.demonstrate()}
            />
          </View>
        </>
      ) : draft ? (
        <>
          <Field
            multiline
            autoFocus
            value={draft.text}
            onChangeText={(text) => edit({ ...draft, text })}
            placeholder="写下动机、风险或应对，支持 Markdown"
          />
          <Text style={s.dim}>
            选颜色后点起点和终点，或在棋盘上拖动。同色重画可移除。
          </Text>
          <View style={s.wrap}>
            {Object.entries(colors).map(([id, colour]) => (
              <Pressable
                key={id}
                accessibilityLabel={id}
                onPress={() => paint(id)}
                style={{
                  padding: 3,
                  borderWidth: 2,
                  borderColor: color === id ? c.text : "transparent",
                  borderRadius: 20,
                }}
              >
                <View
                  style={{
                    width: 21,
                    height: 21,
                    borderRadius: 12,
                    backgroundColor: colour,
                  }}
                />
              </Pressable>
            ))}
            <Btn title="清空箭头" on={() => edit({ ...draft, arrows: [] })} />
          </View>
          <View style={s.wrap}>
            <Btn title="保存笔记" primary on={() => save(draft)} />
            <Btn title="取消" on={() => edit(undefined)} />
            <Btn title="清空本步笔记" danger on={() => x.ask("清空本步笔记")} />
          </View>
        </>
      ) : (
        <>
          {note.text ? (
            <Markdown text={note.text} />
          ) : (
            <Text style={s.dim}>
              {note.arrows.length
                ? "本步有 " + note.arrows.length + " 支棋盘箭头。"
                : last
                  ? "还没有本步笔记。可以记录走法的意图或尝试其他变化。"
                  : "在棋盘上走第一步，或从棋谱库打开一局棋。"}
            </Text>
          )}
          <View style={s.wrap}>
            <Btn title="编辑笔记" primary on={() => edit(note)} />
            {!!options.length && (
              <Btn
                title={
                  "选择进入变化  " +
                  options.length +
                  "  " +
                  (branches ? "⌃" : "⌄")
                }
                on={() => list(!branches)}
              />
            )}
            {!last && !options.length && (
              <IconButton
                name="library"
                label="打开棋谱库"
                on={() => x.page("棋谱库")}
              />
            )}
          </View>
          {branches &&
            options.map((o) => (
              <Pressable
                key={o.uci}
                style={s.row}
                onPress={() => {
                  list(false);
                  x.move(o.uci, true);
                }}
              >
                <Text style={s.label}>
                  {board?.legal_moves.find((m) => m.uci === o.uci)?.san ||
                    o.uci}
                </Text>
                <Text numberOfLines={1} style={[s.dim, { flex: 1 }]}>
                  {o.current ? "当前路线　" : ""}
                  {o.later ? "后续 · " : ""}
                  {o.text.replace(/[*_#>\x60]/g, "") ||
                    (o.arrows.length
                      ? o.arrows.length + " 支箭头"
                      : "后续变化")}
                </Text>
                <Text style={s.dim}>›</Text>
              </Pressable>
            ))}
        </>
      )}
    </View>
  );
}

export function Bot({ x }: { x: Studio }) {
  return (
    <View style={{ gap: 14 }}>
      <Text style={s.title}>Stockfish 陪练</Text>
      <Toggle
        title="我执白，黑方自动应手"
        value={x.bot}
        on={() => x.auto(!x.bot)}
      />
      <View style={{ gap: 7 }}>
        <Text style={s.dim}>目标 Elo　·　低分段为近似强度</Text>
        <Dropdown
          label="陪练强度"
          value={x.cfg.elo}
          options={[
            600, 800, 1000, 1100, 1200, 1400, 1500, 1600, 1700, 1800, 2000,
            2200, 2400, 2600, 2800, 3000,
          ]}
          format={(v) => v + " Elo"}
          onChange={(elo) => x.patch({ elo })}
        />
      </View>
      <View style={s.wrap}>
        <Btn
          title="让 AI 走一步"
          primary
          disabled={!x.board || x.board.is_game_over}
          on={() => x.move()}
        />
        <Btn title="重新开局" on={() => x.ask("重新开局")} />
      </View>
    </View>
  );
}
export function SettingsPanel({ x }: { x: Studio }) {
  const { cfg, patch, health } = x;
  const models = health?.ollama.models ?? [];
  const custom = "手动输入模型名称";
  const [manual, setManual] = useState(false);
  const typing = manual || !models.includes(cfg.model);
  return (
    <View style={{ gap: 16 }}>
      <View style={s.spread}>
        <Text style={s.title}>设置</Text>
        <IconButton name="close" label="关闭设置" on={() => x.draw(false)} />
      </View>
      <Line />
      <Text style={s.label}>棋盘视角</Text>
      <Field
        value={cfg.username}
        placeholder="我的 PGN 用户名"
        onChangeText={(username) => patch({ username })}
      />
      <Text style={s.dim}>
        打开棋谱时自动将你放在下方。仅黑方匹配时翻转棋盘。
      </Text>
      <Line />
      <Text style={s.label}>Stockfish 分析</Text>
      <Toggle
        title="显示引擎最佳走法箭头"
        value={cfg.hint}
        on={() => patch({ hint: !cfg.hint })}
      />
      {(["time", "review", "multi"] as const).map((key, i) => {
        const label = ["实时分析耗时", "复盘每步耗时", "候选变化数"][i];
        return (
          <View key={key} style={[s.spread, { flexWrap: "wrap" }]}>
            <Text style={s.body}>{label}</Text>
            <View style={{ width: 148 }}>
              <Dropdown
                label={label}
                value={cfg[key]}
                options={
                  [
                    [0.25, 0.45, 1],
                    [0.1, 0.15, 0.3],
                    [1, 2, 3, 4, 5],
                  ][i]
                }
                format={(v) =>
                  key === "multi" ? v + " 条" : v.toFixed(2) + " 秒"
                }
                onChange={(value) => patch({ [key]: value })}
              />
            </View>
          </View>
        );
      })}
      <Line />
      <View style={s.spread}>
        <Text style={s.label}>Ollama 本地模型</Text>
        <IconButton
          name="refresh"
          label="刷新模型"
          on={() => x.run("扫描模型", x.scan)}
        />
      </View>
      {!!models.length && (
        <Dropdown
          label="本地模型"
          value={typing ? custom : cfg.model}
          options={[...models, custom]}
          onChange={(model) => {
            setManual(model === custom);
            if (model !== custom) patch({ model });
          }}
        />
      )}
      {typing && (
        <Field
          value={cfg.model}
          onChangeText={(model) => patch({ model })}
          placeholder="Ollama 模型名称"
        />
      )}
      <Toggle
        title="深度思考"
        value={cfg.thinking}
        on={() => patch({ thinking: !cfg.thinking })}
      />
      <Line />
      <View style={s.wrap}>
        <Btn title="新建对局" on={() => x.ask("重新开局")} />
        <Btn danger title="清空全部缓存" on={() => x.ask("清空全部缓存")} />
      </View>
    </View>
  );
}
