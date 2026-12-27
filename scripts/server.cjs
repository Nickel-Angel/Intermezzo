const { spawn } = require("node:child_process");
const { existsSync } = require("node:fs");
const python =
  process.platform === "win32"
    ? ".venv/Scripts/python.exe"
    : ".venv/bin/python";
if (!existsSync(python)) throw new Error("请先按 README 安装 Python 依赖");
const child = spawn(
  python,
  ["-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", "8766"],
  { stdio: "inherit" },
);
child.on("exit", (code) => process.exit(code ?? 0));
for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => child.kill(sig));
if (process.argv.includes("--open")) {
  const url = "http://127.0.0.1:8766/";
  const poll = setInterval(async () => {
    try {
      if (!(await fetch(url)).ok) return;
      clearInterval(poll);
      const win = process.platform === "win32";
      spawn(
        win ? "rundll32" : process.platform === "darwin" ? "open" : "xdg-open",
        win ? ["url.dll,FileProtocolHandler", url] : [url],
        { stdio: "ignore" },
      );
    } catch {}
  }, 500);
}
