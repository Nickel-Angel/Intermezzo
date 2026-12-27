import React, { useEffect, useState } from "react";
import { Text, View, Pressable } from "react-native";
import { api, Listing } from "./api";
import { Game, Notes } from "./core";
import { IconButton, Btn, Field, Line, c, s } from "./ui";

export type Task = (label: string, work: () => Promise<void>) => void;
type Props = {
  g: Game;
  pgn: string;
  setGame: (g: Game) => void;
  open: (
    pgn: string,
    file?: string,
    notes?: Notes,
    review?: boolean,
  ) => Promise<void>;
  run: Task;
  clear: () => void;
};
type Source = { path: string; pgn: string; notes: Notes };
export function Library({ g, pgn, setGame, open, run, clear }: Props) {
  const [listing, list] = useState<Listing>(),
    [input, edit] = useState(""),
    [name, rename] = useState(""),
    [folder, make] = useState("");
  const [output, show] = useState(""),
    [confirm, ask] = useState("");
  const dir = listing?.current_dir || "";
  const join = (part: string) => [dir, part.trim()].filter(Boolean).join("/");
  const read = (path: string) =>
    api<Source>("library/file?path=" + encodeURIComponent(path));
  async function fetchDir(path: string) {
    list(await api<Listing>("library/list?dir=" + encodeURIComponent(path)));
    ask("");
  }
  const browse = (path: string) => run("读取棋谱库", () => fetchDir(path));
  useEffect(() => {
    browse(g.file.split("/").slice(0, -1).join("/"));
  }, []);
  function remove(path: string) {
    if (confirm !== path) return ask(path);
    run("删除棋谱或空目录", async () => {
      await api(
        "library/delete?path=" + encodeURIComponent(path),
        undefined,
        "DELETE",
      );
      if (g.file === path) setGame({ ...g, file: "" });
      await fetchDir(dir);
    });
  }
  function save() {
    if (!name.trim() || /[\\/]/.test(name))
      return show("请输入当前目录下的文件名。");
    const path = join(name.trim().replace(/\.pgn$/i, "") + ".pgn");
    if (
      listing?.files.some((f) => f.path.toLowerCase() === path.toLowerCase()) &&
      confirm !== "save:" + path
    )
      return ask("save:" + path);
    run("保存主线和笔记", async () => {
      const data = await api<Source>("library/save", {
        path,
        pgn,
        notes: g.notes,
      });
      setGame({ ...g, file: data.path, notes: data.notes });
      show("已保存到 " + data.path);
      rename("");
      await fetchDir(dir);
    });
  }
  function exportGame(path?: string) {
    run("导出带注释的 PGN", async () => {
      const data = path ? await read(path) : { pgn, notes: g.notes };
      const out = await api<Source>("export", data);
      show("已导出到 " + out.path);
      edit(out.pgn);
    });
  }
  return (
    <View style={{ gap: 13 }}>
      <View style={s.spread}>
        <Text style={[s.title, { flex: 1 }]}>棋谱库</Text>
        <IconButton
          name="up"
          label="上一级"
          disabled={!dir}
          on={() => browse(listing!.parent_dir)}
        />
        <IconButton name="refresh" label="刷新" on={() => browse(dir)} />
      </View>
      <Text style={s.label}>library / {dir.replaceAll("/", "  /  ")}</Text>
      {listing?.folders.map((f) => (
        <View key={f.path} style={s.row}>
          <Pressable
            style={{ flex: 1, paddingVertical: 6 }}
            onPress={() => browse(f.path)}
          >
            <Text style={s.body}>
              ▸　
              {f.name === "openings"
                ? "开局研习  openings"
                : f.name === "games"
                  ? "我的对局  games"
                  : f.name}
              　·　{f.pgn_count} 局
            </Text>
          </Pressable>
          {!f.is_default &&
            (confirm === f.path ? (
              <View style={s.row}>
                <Btn danger title="确认删除" on={() => remove(f.path)} />
                <IconButton name="close" label="取消删除" on={() => ask("")} />
              </View>
            ) : (
              <IconButton
                name="trash"
                label={"删除 " + f.name}
                on={() => remove(f.path)}
              />
            ))}
        </View>
      ))}
      {listing?.files.map((f) => (
        <View key={f.path} style={{ gap: 7 }}>
          <Line />
          <Pressable
            onPress={() =>
              run("打开棋谱并逐手复盘", async () => {
                const file = await read(f.path);
                await open(file.pgn, file.path, file.notes);
              })
            }
          >
            <Text style={s.body}>{f.name}</Text>
            <Text style={s.dim}>
              {f.note_count} 条笔记　·　{(f.size_bytes / 1024).toFixed(1)} KB　
              {f.meta?.result}
            </Text>
          </Pressable>
          <View style={s.wrap}>
            <IconButton
              name="open"
              label="快速打开"
              on={() =>
                run("打开棋谱", async () => {
                  const file = await read(f.path);
                  await open(file.pgn, file.path, file.notes, false);
                })
              }
            />
            <IconButton
              name="review"
              label="打开并复盘"
              active
              on={() =>
                run("正在逐手复盘", async () => {
                  const file = await read(f.path);
                  await open(file.pgn, file.path, file.notes);
                })
              }
            />
            <IconButton
              name="download"
              label="导出"
              on={() => exportGame(f.path)}
            />
            {confirm === f.path ? (
              <View style={s.row}>
                <Btn danger title="确认删除" on={() => remove(f.path)} />
                <IconButton name="close" label="取消删除" on={() => ask("")} />
              </View>
            ) : (
              <IconButton
                name="trash"
                label={"删除 " + f.name}
                on={() => remove(f.path)}
              />
            )}
          </View>
        </View>
      ))}
      {confirm.startsWith("save:") && (
        <View style={s.wrap}>
          <Text style={{ color: c.danger }}>
            将覆盖
            {confirm.replace(/^save:/, "")} 和相关笔记，再点一次确认。
          </Text>
          <Btn title="取消" on={() => ask("")} />
        </View>
      )}
      <Line />
      <View style={s.row}>
        <Field
          style={{ flex: 1 }}
          placeholder="子目录名"
          value={folder}
          onChangeText={make}
        />
        <IconButton
          name="folder"
          label="新建目录"
          disabled={!folder.trim()}
          on={() =>
            run("创建目录", async () => {
              await api("library/mkdir", { path: join(folder) });
              make("");
              await fetchDir(dir);
            })
          }
        />
      </View>
      <View style={s.row}>
        <Field
          style={{ flex: 1 }}
          placeholder="当前主线的文件名"
          value={name}
          onChangeText={(v) => {
            rename(v);
            ask("");
          }}
        />
        {confirm.startsWith("save:") ? (
          <Btn danger title="确认覆盖" on={save} />
        ) : (
          <IconButton
            name="save"
            label="保存到此处"
            disabled={!g.main.length || !listing}
            on={save}
          />
        )}
      </View>
      <Line />
      <View style={s.spread}>
        <Text style={s.title}>导入 PGN</Text>
        <IconButton
          name="download"
          label="导出当前注释谱"
          disabled={!g.main.length}
          on={() => exportGame()}
        />
      </View>
      {!!output && (
        <Text selectable style={s.label}>
          {output}
        </Text>
      )}
      <Field
        multiline
        placeholder="在此粘贴 PGN，支持变例、注释与自定义起始局面"
        value={input}
        onChangeText={edit}
      />
      <View style={s.wrap}>
        <Btn
          primary
          title="导入并复盘"
          disabled={!input.trim()}
          on={() => run("正在逐手复盘", () => open(input))}
        />
        <Btn
          title="仅导入"
          disabled={!input.trim()}
          on={() => run("解析棋谱", () => open(input, "", undefined, false))}
        />
        <IconButton name="trash" label="清空缓存" on={clear} />
      </View>
    </View>
  );
}
