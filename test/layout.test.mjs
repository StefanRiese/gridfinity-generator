import test from "node:test";
import assert from "node:assert/strict";
import { checkPresets, make, solid, overlap } from "./helpers.mjs";
import { fillFree, findPlace, formatItems, freeCells, itemSettings, parseItems, settings } from "../src/layout.js";
import { arrange, printMesh } from "../src/print.js";
import { build3MF } from "../src/threemf.js";
import { KINDS } from "../src/kinds.js";
import { SAMPLES } from "../src/presets.js";
import { strFromU8, unzipSync } from "fflate";

test("every sample drawer is full of fitting boxes", () => checkPresets("layout"));

test("items survive the way through a link, bad ones are dropped", () => {
  const items = parseItems(KINDS.layout.defaults.items);
  assert.deepEqual(parseItems(new URLSearchParams(new URLSearchParams({ items: formatItems(items) }).toString()).get("items")), items);
  assert.deepEqual(parseItems("1:1:1:1:toString:;x:0:1:1:box:;0:0:99:1:box:;-1:0:1:1:box:;;"), []);
  const s = settings("box", { h: "999", label: "7", wall: "x", labels: "<b>" });
  assert.deepEqual([s.h, s.label, s.wall, s.labels], [24, 0, 1.2, "<b>"]);
});

test("samples keep to the known settings", () => {
  for (const [k, list] of Object.entries(SAMPLES)) for (const s of list) for (const [key, v] of Object.entries(s.values)) {
    assert.ok(key in KINDS[k].defaults, `${s.name}: ${key}`);
    assert.equal(settings(k, { [key]: v })[key], v, `${s.name}: ${key}`);
  }
});

test("free places are found and filled", () => {
  const items = parseItems("0:0:2:2:box:");
  assert.equal(freeCells(items, 4, 3), 8);
  assert.deepEqual(findPlace(items, 4, 3, 3, 2, true), { x: 2, y: 0, w: 2, d: 3 });
  assert.equal(findPlace(items, 4, 3, 4, 2), null);
  assert.equal(freeCells(fillFree(items, 4, 3, {}), 4, 3), 0);
});

test("neighbours in the drawer do not touch, wrong places are reported", () => {
  const r = make("layout", { items: "0:0:2:1:box:;2:0:1:1:box:;0:1:1:1:cells:;0:0:1:1:box:;30:0:1:1:box:" });
  assert.match(r.warnings.join(), /2 boxes do not fit/);
  const all = r.parts.filter((p) => p.role !== "objects").flatMap((p) => p.places.map((at) => solid(p.mesh).rotate([0, 0, at[3] ?? 0]).translate(at.slice(0, 3))));
  all.forEach((a, i) => all.slice(i + 1).forEach((b) => assert.ok(overlap(a, b) < 0.05)));
  assert.match(make("layout", { items: "0:0:1:1:box:h=20", dh: 80 }).warnings.join(), /too high/);
});

test("holders in the drawer fill their size", () => assert.equal(itemSettings(parseItems("0:0:3:2:cells:cell=2")[0]).fit, 1));

test("print layout: parts stay on their bed and apart; the 3MF has them all", () => {
  const r = make("layout"), printed = r.parts.filter((p) => p.role !== "objects"), meshes = printed.map(printMesh);
  const a = arrange(meshes.map((m) => m.size), printed.map((p) => p.places.length));
  assert.deepEqual(a.tooBig, []);
  const boxes = a.places.flatMap((list, i) => list.map(([x, y]) => [x, y, x + meshes[i].size[0], y + meshes[i].size[1]]));
  assert.equal(boxes.length, printed.reduce((n, p) => n + p.places.length, 0));
  boxes.forEach((b, i) => {
    assert.ok(a.beds.some(([x, y]) => b[0] >= x - 0.01 && b[1] >= y - 0.01 && b[2] <= x + 250.02 && b[3] <= y + 210.02));
    boxes.slice(i + 1).forEach((c) => assert.ok(b[2] <= c[0] || c[2] <= b[0] || b[3] <= c[1] || c[3] <= b[1]));
  });
  const xml = strFromU8(unzipSync(build3MF(printed.map((p, i) => ({ name: p.name, ...meshes[i], places: a.places[i] }))))["3D/3dmodel.model"]);
  assert.equal(xml.match(/<item /g).length, boxes.length);
  assert.ok(!/NaN|undefined/.test(xml));
});

test("a flat lid prints upside down, a separator lying", () => {
  const lid = make("box", { lid: 1 }).parts.find((p) => p.role === "lid"), m = printMesh(lid);
  const area = (z) => solid(m).slice(z).area();
  assert.ok(area(0.5) > area(5.5), "the closed side is at the bottom");
  assert.ok(Math.abs(printMesh(make("box", { sep: 3 }).parts.find((p) => p.role === "extra")).size[2] - 1.2) < 1e-5);
});
