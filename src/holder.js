// A block with fitting pockets: round objects standing or lying, batteries, bits, cards.
import { FLOOR, LIP_H, R_BOX, UNIT_H, mm, plural } from "./spec.js";
import { M, C, body, cube, cyl, footHoles, joined, loft, meshOf, outer, outline, room, union } from "./solids.js";
import { letters } from "./text.js";
import { MAGNETS, MAGNET_PARAMS } from "./box.js";

const FIT = [{ v: 0, label: "As needed" }, { v: 1, label: "Fill a box" }];
const SAME = [{ v: 1, label: "All the same" }, { v: 0, label: "Mixed" }];
const number = (P) => !!P.same && !P.fit;
const standing = (P) => !P.lying;

/** Settings that round objects and batteries share; first and last part of the form. */
const sizeParams = (count) => [
  { group: "Size", main: true, key: "fit", label: "Box size", type: "choice", value: 0, options: FIT },
  { group: "Size", main: true, key: "w", label: "Width (cells)", value: 2, min: 1, max: 8, step: 1, when: (P) => !!P.fit },
  { group: "Size", main: true, key: "d", label: "Depth (cells)", value: 2, min: 1, max: 8, step: 1, when: (P) => !!P.fit },
  { group: "Size", main: true, key: "count", label: "Number", value: count, min: 1, max: 150, step: 1, when: number },
];
const moreParams = ({ hold, clear, lip }) => [
  { group: "Pockets", key: "hold", label: "Depth in %", value: hold, min: 15, max: 95, step: 5,
    hint: "Of the object's length; for lying objects of the diameter, at most 50 %" },
  { group: "Pockets", key: "clear", label: "Play", value: clear, min: 0, max: 3, step: 0.1, hint: "Added to the diameter" },
  { group: "Pockets", key: "gap", label: "Wall between", value: 1.6, min: 0.8, max: 20, step: 0.2 },
  { group: "Pockets", key: "stagger", label: "Staggered rows", type: "checkbox", value: 1, when: (P) => !!P.same && standing(P),
    hint: "Used for round pockets when more of them fit that way" },
  { group: "Body", key: "enclose", label: "High walls around", type: "checkbox", value: 0,
    hint: "As high as the objects, so that another box can stand on top" },
  { group: "Body", key: "rise", label: "Each row higher by", value: 0, min: 0, max: 30, step: 1, when: (P) => standing(P) && !P.enclose,
    hint: "Steps like in a stadium, to see the back rows; without stacking lip" },
  { group: "Body", key: "lip", label: "Stacking lip", type: "checkbox", value: lip, when: (P) => !P.rise || !!P.enclose || !standing(P) },
  { group: "Magnets", key: "magnet", label: "In the feet", type: "choice", value: 0, options: MAGNETS },
  ...MAGNET_PARAMS,
];

// ------------------------------------------------------------ round objects
export const ROUND_PARAMS = [
  { group: "Objects", main: true, key: "lying", label: "They are", type: "choice", value: 0,
    options: [{ v: 0, label: "Standing" }, { v: 1, label: "Lying" }], hint: "Lying: bottles, cans, pens, rolls of coins or washers" },
  { group: "Objects", main: true, key: "same", label: "Sizes", type: "choice", value: 1, options: SAME },
  { group: "Objects", main: true, key: "dia", label: "Diameter", value: 25, min: 2, max: 150, step: 0.5, when: (P) => !!P.same },
  { group: "Objects", main: true, key: "len", label: "Length / height", value: 60, min: 3, max: 300, step: 1, when: (P) => !!P.same },
  { group: "Objects", main: true, key: "objects", type: "list", value: "Socket:22:32:3;Socket:17:28:4;Socket:13:25:5", when: (P) => !P.same,
    itemLabel: "object", newItem: { name: "Object", d: 20, len: 40, n: 2 },
    columns: [{ f: "name", label: "Name", type: "text" }, { f: "d", label: "Ø", min: 1, max: 150, step: 0.5 },
      { f: "len", label: "Length", min: 3, max: 300, step: 1 }, { f: "n", label: "No.", min: 1, max: 100, step: 1 }] },
  ...sizeParams(6),
  { group: "Size", main: true, key: "text", label: "Text in front", type: "text", value: "", maxLength: 60 },
  ...moreParams({ hold: 40, clear: 0.6, lip: 0 }),
];

// ------------------------------------------------------------ batteries & co
const round = (label, a, len, look) => ({ label, shape: "round", a, b: a, len, look });
const coin = (label, a, t) => ({ label, shape: "rect", a, b: t, len: a, look: "coin" });
const card = (label, a, b, len) => ({ label, shape: "rect", a, b, len });
/** Largest sizes after the standards; the numbers are kept in links, so only add at the end. */
export const CELLS = {
  1: round("AA", 14.5, 50.5, "cell"), 2: round("AAA", 10.5, 44.5, "cell"), 3: round("C", 26.2, 50, "cell"), 4: round("D", 34.2, 61.5, "cell"),
  5: card("9V", 26.5, 17.5, 48.5), 6: round("CR123A", 17, 34.5, "cell"), 7: round("18650", 18.6, 65.2, "cell"), 8: round("21700", 21.2, 70.2, "cell"),
  9: round("26650", 26.5, 65.5, "cell"), 10: round("18350", 18.6, 35, "cell"),
  11: coin("CR2032", 20, 3.2), 12: coin("CR2025", 20, 2.5), 13: coin("CR2016", 20, 1.6), 14: coin("CR2450", 24.5, 5), 15: coin("LR44", 11.6, 5.4),
  16: card("SD card", 24, 2.1, 32), 17: card("microSD", 11, 1, 15), 18: card("USB stick", 12.2, 4.6, 24), 19: card("CF card", 42.8, 3.4, 36.4),
  20: { label: 'Hex bit 1/4"', shape: "hex", a: 6.35, b: 6.35, len: 25 }, 21: { label: 'Long bit 1/4"', shape: "hex", a: 6.35, b: 6.35, len: 50 },
};
const CELL_OPTIONS = Object.entries(CELLS).map(([v, c]) => ({ v: Number(v), label: c.label }));
export const CELL_PARAMS = [
  { group: "Objects", main: true, key: "same", label: "Kinds", type: "choice", value: 1, options: SAME },
  { group: "Objects", main: true, key: "cell", label: "Kind", type: "select", value: 1, options: CELL_OPTIONS, when: (P) => !!P.same },
  { group: "Objects", main: true, key: "cells", type: "list", value: "1:8;2:8;5:2;11:4", when: (P) => !P.same,
    itemLabel: "kind", newItem: { cell: 1, n: 4 },
    columns: [{ f: "cell", label: "Kind", type: "select", options: CELL_OPTIONS }, { f: "n", label: "Number", min: 1, max: 100, step: 1 }] },
  ...sizeParams(12),
  { group: "Size", main: true, key: "names", label: "Names on the front", type: "checkbox", value: 1 },
  ...moreParams({ hold: 45, clear: 0.6, lip: 0 }),
];

/** What is to be held: [{ name, shape, a, b, len, n, look }]. */
function objects(kind, P) {
  const n = P.fit ? Infinity : P.count;
  if (kind === "cells") {
    if (P.same) { const c = CELLS[P.cell] ?? CELLS[1]; return [{ ...c, name: c.label, n }]; }
    return P.cells.split(";").map((e) => e.split(":").map(Number)).filter(([c, k]) => CELLS[c] && k >= 1).slice(0, 30)
      .map(([c, k]) => ({ ...CELLS[c], name: CELLS[c].label, n: Math.min(100, Math.round(k)) }));
  }
  const make = (name, d, len, k) => ({ name, shape: "round", a: d, b: d, len, n: k });
  if (P.same) return [make("", P.dia, P.len, n)];
  return P.objects.split(";").map((e) => e.split(":")).filter((f) => f.length === 4 && f[1] >= 1 && f[2] >= 3 && f[3] >= 1).slice(0, 30)
    .map(([name, d, len, k]) => make(name, Math.min(200, Number(d)), Math.min(400, Number(len)), Math.min(100, Math.round(Number(k)))));
}

// ------------------------------------------------------------ where the pockets go
/** Places pockets on an area AW × AD: { placed: [{ o, x, y, row }], missing: [{ o, n }] }. */
export function pack(list, AW, AD, gap, stagger) {
  if (list.length === 1) return packSame(list[0], AW, AD, gap, stagger);
  // rows from the back to the front, the biggest objects first; smaller ones fill up what is left of a row
  const all = [...list].sort((a, b) => b.dy - a.dy || b.dx - a.dx).flatMap((o) => Array(o.n).fill(o));
  const rows = [], missing = new Map();
  let depth = 0;
  for (const o of all) {
    let r = rows.find((q) => q.w + gap + o.dx <= AW + 1e-6);
    if (!r) {
      const start = depth + (rows.length ? gap : 0);
      if (o.dx > AW + 1e-6 || start + o.dy > AD + 1e-6) { missing.set(o, (missing.get(o) ?? 0) + 1); continue; }
      r = { y: start, dy: o.dy, w: -gap, items: [] };
      rows.push(r);
      depth = start + o.dy;
    }
    r.items.push(o);
    r.w += gap + o.dx;
  }
  const slack = (AD - depth) / (rows.length + 1), placed = [];
  rows.forEach((r, j) => {
    const free = (AW - r.w) / (r.items.length + 1);
    let x = -AW / 2 + free;
    for (const o of r.items) {
      placed.push({ o, x: x + o.dx / 2, y: AD / 2 - r.y - r.dy / 2 - slack * (j + 1), row: rows.length - 1 - j });
      x += o.dx + gap + free;
    }
  });
  return { placed, missing: [...missing].map(([o, n]) => ({ o, n })) };
}

function packSame(o, AW, AD, gap, stagger) {
  const fit = (len, size, pitch) => Math.max(0, Math.floor((len - size) / pitch + 1 + 1e-6));
  const px = o.dx + gap, py = o.dy + gap, nx = fit(AW, o.dx, px), ny = fit(AD, o.dy, py);
  let spots = [];
  const spread = (len, size, n, pitch) => (n > 1 ? Math.min((len - size) / (n - 1), pitch + (len - n * size - (n - 1) * gap) / (n + 1)) : 0);
  const gx = spread(AW, o.dx, nx, px), gy = spread(AD, o.dy, ny, py);
  if (nx) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) spots.push({ x: (i - (nx - 1) / 2) * gx, y: (j - (ny - 1) / 2) * gy, row: j });
  if (stagger && o.shape === "round" && nx) {
    const ry = px * Math.sqrt(3) / 2, my = fit(AD, o.dy, ry);
    // every other row is shifted by half a step; it is as long as the others if there is room
    const wide = (nx - 1) * px + px / 2 + o.dx <= AW + 1e-6, other = wide ? nx : nx - 1;
    const total = Math.ceil(my / 2) * nx + Math.floor(my / 2) * other;
    if (total > spots.length) {
      const spanX = (nx - 1) * px + (wide ? px / 2 : 0), spanY = (my - 1) * ry;
      const k = Math.min(1.25, spanX ? (AW - o.dx) / spanX : 9, spanY ? (AD - o.dy) / spanY : 9);
      spots = [];
      for (let j = 0; j < my; j++) {
        for (let i = 0; i < (j % 2 ? other : nx); i++) spots.push({ x: k * (i * px + (j % 2 ? px / 2 : 0) - spanX / 2), y: k * (j * ry - spanY / 2), row: j });
      }
    }
  }
  const n = Math.min(o.n, spots.length);
  return { placed: spots.slice(0, n).map((s) => ({ o, ...s })), missing: o.n < Infinity && n < o.n ? [{ o, n: o.n - n }] : [] };
}

/** Smallest box that takes everything. */
function smallest(list, area, gap, stagger) {
  const sizes = [];
  for (let w = 1; w <= 8; w++) for (let d = 1; d <= 8; d++) sizes.push([w, d]);
  // few cells, but rather compact than long and thin; wide rather than deep
  const score = ([w, d]) => w * d * (1 + 0.15 * (Math.max(w, d) / Math.min(w, d) - 1)) + (d > w ? 0.01 : 0);
  sizes.sort((a, b) => score(a) - score(b));
  const need = list.reduce((a, o) => a + o.n * o.dx * o.dy * 0.75, 0);
  for (const [w, d] of sizes) {
    if (area(w) * area(d) < need) continue;
    const p = pack(list, area(w), area(d), gap, stagger);
    if (!p.missing.length) return { w, d, p };
  }
  return { w: 8, d: 8, p: pack(list, area(8), area(8), gap, stagger) };
}

// ------------------------------------------------------------ the part
export function buildHolder(kind, P) {
  const warnings = [], lying = kind === "round" && !!P.lying;
  const enclose = !!P.enclose, rise = lying || enclose ? 0 : P.rise, lip = !!P.lip && !rise;
  const list = objects(kind, P).map((o) => {
    const a = o.a + P.clear, b = o.b + P.clear;
    const hold = lying ? o.a * Math.min(P.hold, 50) / 100 : Math.max(2, o.len * P.hold / 100);
    const dx = o.shape === "hex" ? a * 2 / Math.sqrt(3) : a;
    return { ...o, A: a, B: b, hold, dx, dy: lying ? o.len + 2 * Math.max(P.clear, 0.5) : b };
  });
  if (!list.length) throw new Error("nothing to hold: add an object");

  const margin = lip ? 3 : 2, area = (n) => outer(n) - 2 * margin;
  const { w, d, p } = P.fit ? { w: P.w, d: P.d, p: pack(list, area(P.w), area(P.d), P.gap, P.stagger) } : smallest(list, area, P.gap, P.stagger);
  const { placed, missing } = p;
  for (const m of missing) warnings.push(`${m.n} × ${m.o.name || "object"} did not fit`);
  if (!placed.length) warnings.push(P.fit ? "the box is too small for this object" : "the object is too big for a box of 8 × 8");

  // heights: the pockets are level at the top
  const used = placed.length ? placed.map((q) => q.o) : list;
  const deepest = Math.max(...used.map((o) => o.hold)), size = (o) => (lying ? o.a : o.len);
  const up = (z) => UNIT_H * Math.max(2, Math.ceil(z / UNIT_H - 1e-6));
  const rows = 1 + Math.max(0, ...placed.map((q) => q.row));
  let top = FLOOR + deepest, H;
  if (enclose) H = up(Math.max(...used.map((o) => top - o.hold + size(o))) + 0.3);
  else if (rise) H = top + rise * (rows - 1);
  else H = top = up(top);
  const level = (row) => top + rise * row;

  const W = outer(w), D = outer(d), cuts = [], shown = [];
  if (enclose) cuts.push(room({ w, d, H, lip, wall: 1.2 }, top));
  if (rise) {
    // each step ends halfway to the next row
    const ys = Array.from({ length: rows }, (_, j) => placed.find((q) => q.row === j)).filter(Boolean);
    ys.slice(1).forEach((q, i) => {
      const before = ys[i], y = (before.y + before.o.dy / 2 + q.y - q.o.dy / 2) / 2;
      cuts.push(cube(-W, -D, level(before.row), W, y, H + 1));
    });
  }
  const chamfer = Math.min(0.6, P.gap * 0.3), cache = new Map();
  for (const { o, x, y, row } of placed) {
    if (!cache.has(o)) cache.set(o, { pocket: lying ? trough(o) : pocket(o, chamfer), look: lying ? cyl(o.a, o.len, -o.len / 2).rotate([90, 0, 0]).translate([0, 0, o.a / 2]) : look(o) });
    const { pocket: cut, look: thing } = cache.get(o), z = level(row) - o.hold;
    cuts.push(cut.translate([x, y, z]));
    shown.push(thing.translate([x, y, z + 0.05]));
  }
  if (lying) {
    // room for the fingers across every row of troughs
    for (let j = 0; j < rows; j++) {
      const row = placed.filter((q) => q.row === j);
      if (!row.length) continue;
      const long = Math.min(24, 0.35 * Math.min(...row.map((q) => q.o.len))), sink = Math.min(...row.map((q) => q.o.hold)) * 0.9;
      const l = Math.max(-area(w) / 2, Math.min(...row.map((q) => q.x - q.o.dx / 2)) - 6), r = Math.min(area(w) / 2, Math.max(...row.map((q) => q.x + q.o.dx / 2)) + 6);
      cuts.push(cube(l, row[0].y - long / 2, top - sink, r, row[0].y + long / 2, top + 0.1));
    }
  }
  const text = kind === "cells" ? (P.names ? [...new Set(used.map((o) => o.name))].join(" / ") : "") : P.text;
  if (text.trim()) {
    const front = rise ? level(0) : H, high = Math.min(8, front - 6.5 - 1);
    const solid = high >= 2.5 && letters(text, high, 1, W - 2 * R_BOX - 2);
    // stands on the front side, read from the front
    if (solid) cuts.push(solid.rotate([90, 0, 0]).translate([0, -D / 2 + 0.5, (5.5 + front) / 2]));
    else warnings.push("no room for the text on the front");
  }
  cuts.push(...footHoles(w, d, P));
  let s = body({ w, d, H, lip });
  if (cuts.length) s = s.subtract(union(cuts));

  const highest = Math.max(H + (lip ? LIP_H : 0), ...placed.map(({ o, row }) => level(row) - o.hold + size(o)));
  const counts = new Map();
  for (const { o } of placed) counts.set(o.name, (counts.get(o.name) ?? 0) + 1);
  const what = [...counts].map(([name, n]) => (name ? `${n} × ${name}` : plural(n, "object"))).join(", ");
  const label = kind === "cells" ? "Battery holder" : "Round holder";
  const first = kind === "cells" ? used[0].name : `d${mm(used[0].a)}`, slug = P.same ? `_${first.toLowerCase().replace(/[^a-z0-9.]+/g, "")}` : "_mixed";
  const parts = [{ name: `${label} ${w} × ${d}`, file: `holder_${w}x${d}${slug}`, role: "box", mesh: meshOf(s), places: [[0, 0, 0]] }];
  if (shown.length) parts.push({ name: "Objects", role: "objects", mesh: joined(shown), places: [[0, 0, 0]] });
  if (!enclose && lip && placed.some(({ o }) => size(o) > o.hold + 0.1)) warnings.push("the objects stick out, so nothing can be stacked on top while it is full (see High walls)");
  return { parts, warnings, info: { w, d, H, top: highest, count: placed.length, what } };
}

const HEX = (af) => Array.from({ length: 6 }, (_, i) => [af / Math.sqrt(3) * Math.cos(i * Math.PI / 3), af / Math.sqrt(3) * Math.sin(i * Math.PI / 3)]);
const seg = (d) => Math.max(24, Math.min(72, 4 * Math.round(d * 0.5)));

/** Outline of a standing object, grown by e on every side. */
function shapeOf(o, a, b, e) {
  if (o.shape === "rect") return outline(a + 2 * e, b + 2 * e, Math.min(1, b * 0.2) + e, 3);
  if (o.shape === "hex") return HEX(a + 2 * e);
  const n = seg(a), r = (a / 2 + e) / Math.cos(Math.PI / n); // the polygon is around the circle, not in it
  return Array.from({ length: n }, (_, i) => [r * Math.cos(2 * Math.PI * i / n), r * Math.sin(2 * Math.PI * i / n)]);
}

/** Pocket for a standing object, bottom at z = 0, with a chamfered edge and open above. */
function pocket(o, chamfer) {
  const at = (e) => shapeOf(o, o.A, o.B, e), h = o.hold;
  return loft([[0, at(0)], [h - chamfer, at(0)], [h, at(chamfer)], [h + 0.02, at(chamfer)]]);
}

/** Trough for an object lying along y, its lowest point at z = 0. */
function trough(o) {
  const r = o.A / 2, tube = cyl(o.A, o.dy, -o.dy / 2, seg(o.A)).rotate([90, 0, 0]).translate([0, 0, o.a / 2]);
  return o.hold > o.a / 2 - 0.5 ? tube.add(cube(-r, -o.dy / 2, o.a / 2, r, o.dy / 2, o.hold + 0.01)) : tube;
}

/** The object itself, for the preview. */
function look(o) {
  if (o.look === "cell") return cyl(o.a, o.len - 1.5, 0).add(cyl(o.a * 0.38, o.len, 0, 24));
  if (o.look === "coin") return cyl(o.a, o.b, -o.b / 2).rotate([90, 0, 0]).translate([0, 0, o.a / 2]);
  return M.extrude(C.ofPolygons([shapeOf(o, o.a, o.b, 0)]), o.len);
}
