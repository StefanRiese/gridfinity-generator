import test from "node:test";
import assert from "node:assert/strict";
import { checkParts, checkPresets, make, overlap, part, solid } from "./helpers.mjs";
import { CELLS, pack } from "../src/holder.js";

test("every round sample holds its objects", () => checkPresets("round"));
test("every battery sample holds its objects", () => checkPresets("cells"));

test("the box is as big as needed for the number", () => {
  for (const count of [1, 12, 40]) assert.equal(make("cells", { count }).info.count, count);
});

test("pockets keep their distance", () => {
  const o = { shape: "round", dx: 15, dy: 15, n: Infinity };
  for (const stagger of [0, 1]) {
    const { placed } = pack([o], 120, 78, 1.6, stagger);
    placed.forEach((a, i) => placed.slice(i + 1).forEach((b) => assert.ok(Math.hypot(a.x - b.x, a.y - b.y) >= 16.6 - 1e-6)));
    for (const p of placed) assert.ok(Math.abs(p.x) <= 52.5 + 1e-6 && Math.abs(p.y) <= 31.5 + 1e-6);
  }
});

test("what does not fit is named", () => {
  assert.match(make("cells", { same: 0, cells: "4:9", fit: 1, w: 1, d: 1 }).warnings.join(), /8 × D did not fit/);
  assert.match(make("round", { fit: 1, w: 1, d: 1, dia: 80 }).warnings.join(), /too small/);
});

test("with high walls a box can stand on the full holder", () => {
  const r = make("cells", { fit: 1, w: 2, d: 1, enclose: 1, lip: 1 }), box = solid(part(make("box", { w: 2, d: 1, h: 2 }), "box").mesh).translate([0, 0, r.info.H]);
  assert.ok(overlap(box, solid(part(r, "objects").mesh)) < 0.01);
  assert.ok(overlap(box, solid(part(r, "box").mesh)) < 0.05);
});

test("every kind of cell, and extreme settings", () => {
  for (const c of Object.keys(CELLS)) checkParts(make("cells", { cell: Number(c), count: 2 }), CELLS[c].label);
  for (const v of [{ rise: 30, hold: 95 }, { gap: 0.8, clear: 0, dia: 2, len: 3, count: 150 }, { lying: 1, enclose: 1, lip: 1, count: 2 }, { magnet: 2, dia: 150, len: 300, count: 1 }]) {
    checkParts(make("round", v), JSON.stringify(v));
  }
});
