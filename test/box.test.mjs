import test from "node:test";
import assert from "node:assert/strict";
import { checkParts, checkPresets, make, overlap, part, solid } from "./helpers.mjs";
import { divide } from "../src/box.js";
import { KINDS } from "../src/kinds.js";

test("every sample is a closed part without warnings", () => checkPresets("box"));

test("outside size: 42 mm per cell less 0.5 mm, 7 mm per height unit plus lip", () => {
  const m = part(make("box", { w: 3, d: 2, h: 4 }), "box").mesh;
  assert.deepEqual(m.max.map((c, i) => Math.round((c - m.min[i]) * 100) / 100), [125.5, 83.5, 31.8]);
});

test("a box and both lids stack on a box without touching through", () => {
  const r = make("box", { w: 2, d: 1, h: 3, lid: 1 }), box = solid(part(r, "box").mesh);
  assert.ok(overlap(box, box.translate([0, 0, 21])) < 0.05, "box on box");
  assert.ok(overlap(box, box.translate([0, 0, 20])) > 5, "one millimetre lower they do overlap");
  assert.ok(overlap(box, solid(part(r, "lid").mesh).translate([0, 0, 21])) < 0.05, "flat lid");
  const lid = solid(part(make("box", { w: 2, d: 1, h: 3, lid: 2 }), "lid").mesh);
  assert.ok(overlap(box, lid.translate([0, 0, 21])) < 0.05, "stackable lid");
  assert.ok(overlap(lid, box.translate([0, 0, 5.5])) < 0.05, "box on the stackable lid");
});

test("compartments: even grid and own columns", () => {
  const P = KINDS.box.defaults;
  assert.equal(divide({ ...P, div_x: 3, div_y: 2 }).rooms.length, 6);
  const { rooms } = divide({ ...P, w: 3, sep: 2, columns: "2:1;1:3" });
  assert.equal(rooms.length, 4);
  assert.ok(Math.abs((rooms[0].x1 - rooms[0].x0) / (rooms[1].x1 - rooms[1].x0) - 2) < 1e-6);
  assert.equal(divide({ ...P, sep: 2, columns: "nonsense" }).rooms.length, 1);
});

test("loose separators fit between their rails and through the lip", () => {
  const r = make("box", { w: 2, d: 2, sep: 3, loose: 2 }), box = solid(part(r, "box").mesh), sep = part(r, "extra"), s = solid(sep.mesh);
  for (const [x, y, z] of sep.places) for (const up of [0, 10, 30]) assert.ok(overlap(box, s.translate([x, y, z + up])) < 0.01);
});

test("extreme settings", () => {
  for (const v of [{ w: 1, d: 1, h: 2, scoop: 40, label: 2 }, { h: 24, comb: 1, wall: 0.8 }, { wall: 2.6, lip: 0, div_x: 12, div_y: 12, w: 4, d: 4 },
    { magnet: 2, lite: 1 }, { lite: 1, w: 3, div_x: 5, scoop: 20 }, { lip: 0, h: 2, sep: 3 }, { div_drop: 60, label: 2, labels: "A,B,C,D" }]) checkParts(make("box", v), JSON.stringify(v));
});
