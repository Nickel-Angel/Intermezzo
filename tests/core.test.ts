import { test } from "node:test";
import assert from "node:assert/strict";
import {
  advance,
  blank,
  choices,
  imported,
  indexOf,
  mainPGN,
  noteText,
  route,
  splitNote,
  square,
  step,
  toggle,
  START,
} from "../src/core";

const e4 = {
  uci: "e2e4",
  san: "e4",
  fen_before: START,
  fen_after: "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1",
};
const e5 = {
  uci: "e7e5",
  san: "e5",
  fen_before: e4.fen_after,
  fen_after: "rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2",
};
const c5 = {
  ...e5,
  uci: "c7c5",
  san: "c5",
  fen_after: e5.fen_after.replace("pppp1ppp", "pp1ppppp").replace("4p3", "2p5"),
};
test("both orientations invert every square", () => {
  for (const flip of [true, false])
    for (let i = 0; i < 64; i++)
      assert.equal(indexOf(square(i, flip), flip), i);
  assert.equal(square(0, true), "h1");
});
test("CAL preserves markdown, recolors and toggles", () => {
  const n = splitNote("**中心**\n[%cal Be2e4, Rd2d4]");
  assert.equal(n.text, "**中心**");
  n.arrows = toggle(n.arrows, "Ge2e4");
  assert.equal(noteText(n), "**中心**\n[%cal Rd2d4,Ge2e4]");
  assert.deepEqual(toggle(n.arrows, "Ge2e4"), ["Rd2d4"]);
});
test("branch entry preserves the mainline and handles sparsely annotated descendants", () => {
  const g = step(advance(advance(blank(), e4), e5), -1);
  g.notes = { "e2e4 c7c5 g1f3": "[%cal Bd7d6]" };
  assert.deepEqual(
    choices(g).map((m) => m.uci),
    ["e7e5", "c7c5"],
  );
  const branch = advance(g, c5);
  assert.equal(route(branch).path, "e2e4 c7c5");
  assert.equal(choices(branch)[0].arrows[0], "Bd7d6");
  assert.equal(route(step(branch, -1)).path, "e2e4");
  assert.equal(route(step(g, 1)).fen, e5.fen_after);
  assert.match(mainPGN(branch), /1\. e4 e5 \*/);
});
test("black first and custom FEN survive export", () => {
  const start = e4.fen_after.replace("0 1", "0 24");
  const g = imported(
    {
      initial_fen: start,
      headers: { Black: " Nick ", White: "Amy", Result: "0-1" },
      moves: [{ ...e5, fen_before: start }],
      embedded_notes: {},
    },
    "nick",
  );
  assert.equal(g.flipped, true);
  assert.match(mainPGN(g), /\[SetUp "1"\]/);
  assert.match(mainPGN(g), /24\.\.\. e5 0-1/);
});
