import test from "node:test";
import assert from "node:assert/strict";
import { checkPresets, make, overlap, part, solid } from "./helpers.mjs";
import { gridOf, split } from "../src/base.js";
import { KINDS } from "../src/kinds.js";

test("every sample is a closed part without warnings", () => checkPresets("base"));

test("a box sits in every style of plate", () => {
  const box = solid(part(make("box", { w: 2, d: 1, h: 2, magnet: 1 }), "box").mesh);
  for (const style of [0, 1, 2, 3]) {
    const r = make("base", { nx: 2, ny: 1, style }), plate = solid(part(r, "plate").mesh);
    assert.ok(overlap(plate, box.translate([0, 0, r.info.z0])) < 0.05, `style ${style}`);
    assert.ok(overlap(plate, box.translate([1, 0, r.info.z0])) > 1, `style ${style}: it cannot slide by 1 mm`);
  }
});

test("a drawer: as many cells as fit, the rest is the edge", () => {
  const P = { ...KINDS.base.defaults, drawer: 1, dw: 330, dd: 240, play: 1 }, g = gridOf(P);
  assert.deepEqual([g.nx, g.ny], [7, 5]);
  assert.equal(g.nx * 42 + g.l + g.r, 329);
  assert.equal(g.ny * 42 + g.f + g.b, 239);
});

test("pieces fit on the bed; pieces and keys do not overlap", () => {
  assert.deepEqual(split(10, 0, 0, 250), [5, 5]);
  assert.deepEqual(split(5, 10, 10, 250), [5]);
  assert.equal(split(3, 60, 0, 90), null);
  const r = make("base", { nx: 7, ny: 6 }), all = [];
  for (const p of r.parts) {
    const s = solid(p.mesh);
    if (p.role === "plate") assert.ok(p.mesh.max[0] - p.mesh.min[0] <= 250 && p.mesh.max[1] - p.mesh.min[1] <= 210);
    for (const [x, y, z, turn = 0] of p.places) all.push(s.rotate([0, 0, turn]).translate([x, y, z]));
  }
  assert.ok(part(r, "key").places.length >= 4);
  all.forEach((a, i) => all.slice(i + 1).forEach((b) => assert.ok(overlap(a, b) < 0.01)));
});
