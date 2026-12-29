const { chromium } = require("playwright-core");
const { spawn } = require("node:child_process");
const assert = require("node:assert/strict");
require("node:fs").mkdirSync(".local", { recursive: true });
const url = "http://127.0.0.1:18766";
async function smoke() {
  if (await fetch(url).catch(() => false))
    throw Error("Port 18766 already in use");
  const server = spawn(
    ".venv/Scripts/python.exe",
    [
      "-c",
      `
from pathlib import Path
from tempfile import TemporaryDirectory
import shutil
import uvicorn
import app.main, app.desktop, app.library_store
with TemporaryDirectory() as temp:
    app.desktop.SESSION=Path(temp)/'session.json'
    app.desktop.BASE_DIR=Path(temp)
    app.library_store.LIBRARY_DIR=Path(temp)/'library'
    shutil.copytree('library',app.library_store.LIBRARY_DIR)
    import sys, threading
    server=uvicorn.Server(uvicorn.Config(app.main.app,port=18766,log_level='warning'))
    def shutdown():
        sys.stdin.read()
        server.should_exit=True
    threading.Thread(target=shutdown,daemon=True).start()
    server.run()
`,
    ],
    { stdio: ["pipe", "inherit", "inherit"] },
  );
  let browser, page;
  try {
    for (let i = 0; i < 60; i++) {
      if (await fetch(url).catch(() => false)) break;
      await new Promise((r) => setTimeout(r, 150));
    }
    console.log(await (await fetch(url + "/api/health")).json());
    browser = await chromium.launch({
      channel: "msedge",
      headless: true,
      args: ["--disable-background-networking"],
    });
    page = await browser.newPage({ viewport: { width: 1366, height: 855 } });
    const errors = [];
    page.on("pageerror", (e) => {
      errors.push(e);
      console.error(e);
    });
    page.on("console", (e) => {
      if (e.type() === "error") console.error(e.text());
    });
    page.on("response", (r) => {
      if (r.status() >= 400) console.error(r.status(), r.url());
    });
    page.setDefaultTimeout(6000);
    await page.goto(url);
    const item = (text) => page.getByText(text, { exact: true }).first();
    const click = (text) => item(text).click();
    const board = page.locator('[aria-label="棋盘"]');
    await board.waitFor();
    await item("Intermezzo").waitFor();
    if (!(await page.title()).startsWith("Intermezzo"))
      throw Error("Unexpected title");
    const icon = await page.locator('link[rel="icon"]').getAttribute("href");
    if (!icon || !(await page.request.get(new URL(icon, url).href)).ok())
      throw Error("Missing favicon");
    await item("重新分析").waitFor();
    await page
      .getByText(/深度 \d/)
      .first()
      .waitFor();
    await page.screenshot({ path: ".local/desktop.png" });
    const button = (name) =>
      page.getByRole("button", { name, exact: true }).first();
    const select = (name) => page.getByRole("combobox", { name, exact: true });
    for (const name of [
      "回到开头",
      "上一步",
      "演示最佳",
      "下一步",
      "跳到末尾",
      "设置",
      "翻转棋盘",
    ]) {
      const control = button(name);
      assert.equal(await control.innerText(), "");
      if (name === "演示最佳")
        assert.ok((await control.boundingBox()).height >= 46);
    }
    await button("翻转棋盘").click();
    await button("翻转棋盘").click();
    await button("设置").click();
    await select("实时分析耗时").click();
    await button("0.25 秒").waitFor();
    await page.screenshot({ path: ".local/settings-ui.png" });
    await button("0.25 秒").click();
    await select("复盘每步耗时").click();
    await button("0.10 秒").click();
    await select("候选变化数").click();
    await button("2 条").click();
    await select("候选变化数").click();
    await button("5 条").waitFor();
    await page.keyboard.press("Escape");
    await button("关闭设置").click();
    await click("陪练");
    await select("陪练强度").click();
    await button("1500 Elo").waitFor();
    await page.screenshot({ path: ".local/bot-ui.png" });
    await button("1500 Elo").click();
    await click("分析");
    const b = await board.boundingBox();
    console.log(b);
    const sq = async (file, rank) =>
      page.mouse.click(
        b.x + (b.width * (file - 0.5)) / 8,
        b.y + (b.height * (8.5 - rank)) / 8,
      );
    await sq(5, 2);
    await sq(5, 4);
    await item("e4").waitFor();
    await click("编辑笔记");
    await page.locator("textarea").first().fill("**中心**");
    await sq(5, 7);
    await sq(5, 5);
    await page.keyboard.press("Control+Enter");
    await item("中心").waitFor();
    await page.waitForTimeout(350);
    const session = async () =>
      await (await fetch(url + "/api/session")).json();
    assert.match((await session()).game.notes.e2e4, /Be7e5/);
    const cfg = (await session()).settings;
    assert.deepEqual(
      [cfg.time, cfg.review, cfg.multi, cfg.elo],
      [0.25, 0.1, 2, 1500],
    );
    await page.reload();
    await item("中心").waitFor();
    await click("陪练");
    await item("1500 Elo").waitFor();
    await click("让 AI 走一步");
    await page.waitForTimeout(1450);
    assert.equal((await session()).game.main.length, 2);
    await click("棋谱库");
    await click("导入 PGN");
    await page
      .locator("textarea")
      .first()
      .fill(
        '[White "Amy"]\n[Black "Nick"]\n\n1. e4 e5 2. Nf3 Nc6 (2... f6 {弱点 [%cal Gf3e5]} 3. Nxe5 {吃兵}) 3. Bc4 *',
      );
    await click("导入并复盘");
    await item("白方精准度").waitFor();
    await item("Nf3").click();
    await page.getByText(/选择进入变化/).click();
    await click("f6");
    await item("弱点").waitFor();
    await page.waitForTimeout(300);
    await page.screenshot({ path: ".local/variation.png" });
    if (!(await item("Nxe5").isVisible()))
      await page.getByText(/选择进入变化/).click();
    await click("Nxe5");
    await item("吃兵").waitFor();
    await click("返回主线");
    await click("棋谱库");
    await page.getByPlaceholder("当前主线的文件名").fill("roundtrip");
    await button("保存到此处").click();
    await item("roundtrip.pgn").waitFor();
    await page.screenshot({ path: ".local/library-ui.png" });
    await button("导出当前注释谱").click();
    await page.getByText(/已导出到/).waitFor();
    assert.match(await page.locator("textarea").first().inputValue(), /Gf3e5/);
    await page.setViewportSize({ width: 430, height: 860 });
    await page.evaluate(() =>
      document.querySelector('[aria-label="棋盘"]').scrollIntoView(),
    );
    await page.screenshot({ path: ".local/narrow.png" });
    assert.equal(errors.length, 0);
    console.log("Smoke passed");
  } catch (e) {
    if (page) {
      console.error((await page.locator("body").innerText()).slice(0, 850));
      await page.screenshot({ path: ".local/failure.png" });
    }
    throw e;
  } finally {
    await browser?.close();
    server.stdin.end();
  }
}
smoke().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
