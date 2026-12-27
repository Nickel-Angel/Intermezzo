import { Platform } from "react-native";
export async function api<T>(
  path: string,
  data?: unknown,
  method = data === undefined ? "GET" : "POST",
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(
      (Platform.OS !== "web" ? "http://127.0.0.1:8766" : "") + "/api/" + path,
      {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      },
    );
  } catch {
    throw Error(
      "无法连接本地服务。请在项目目录运行 npm run server，然后重试。",
    );
  }
  const value = await res.json();
  if (!res.ok)
    throw Error(
      typeof value.detail === "string"
        ? value.detail
        : JSON.stringify(value.detail),
    );
  return value;
}
export type Health = {
  stockfish_ready: boolean;
  ollama: { online: boolean; models: string[]; target_model: string };
};
export type Reply = {
  model: string;
  thinking: string;
  reply: string;
  debug_prompt: string;
};
export type Folder = {
  path: string;
  name: string;
  is_default: boolean;
  pgn_count: number;
};
export type FileInfo = {
  path: string;
  name: string;
  note_count: number;
  size_bytes: number;
  meta: Record<string, string>;
};
export type Listing = {
  current_dir: string;
  parent_dir: string;
  folders: Folder[];
  files: FileInfo[];
};
