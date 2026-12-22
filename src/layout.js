// A drawer full of boxes: the items on the grid, and everything built and checked together.
import { BOX_PARAMS, buildBox } from "./box.js";
import { CELL_PARAMS, ROUND_PARAMS, buildHolder } from "./holder.js";
import { BED_PARAMS, PLATE_PARAMS, buildBase, floorOf, gridOf } from "./base.js";
import { PITCH, mm, plural } from "./spec.js";

const defaultsOf = (params) => Object.fromEntries(params.map((p) => [p.key, p.value]));
/** What can stand in a drawer. */
export const DESIGNS = {
  box: { label: "Box", params: BOX_PARAMS, defaults: defaultsOf(BOX_PARAMS), build: buildBox },
  round: { label: "Round objects", params: ROUND_PARAMS, defaults: defaultsOf(ROUND_PARAMS), build: (P) => buildHolder("round", P) },
  cells: { label: "Batteries & co", params: CELL_PARAMS, defaults: defaultsOf(CELL_PARAMS), build: (P) => buildHolder("cells", P) },
};

/** Settings of a design from what differs from its defaults; numbers stay in their range. */
export function settings(kind, values) {
  const { params, defaults } = DESIGNS[kind], out = { ...defaults };
  for (const p of params) {
    const v = values[p.key];
    if (v === undefined || v === null || v === "") continue;
    if (typeof p.value === "string") out[p.key] = String(v);
    else if (!Number.isFinite(Number(v))) continue;
    else if (p.options) { if (p.options.some((o) => o.v === Number(v))) out[p.key] = Number(v); }
    else out[p.key] = Math.min(p.max ?? 1, Math.max(p.min ?? 0, Number(v)));
  }
  return out;
}
const HOLDERS = new Set(["round", "cells"]);

/** An item is { x, y, w, d, kind, values }; x and y count cells from the front left corner. */
export function parseItems(text) {
  const out = [];
  for (const e of String(text ?? "").split(";")) {
    const [x, y, w, d, kind, query = ""] = e.split(":");
    const n = [x, y, w, d].map(Number);
    if (!Object.hasOwn(DESIGNS, kind) || !n.every(Number.isInteger) || n[0] < 0 || n[1] < 0 || n[2] < 1 || n[3] < 1 || n[2] > 8 || n[3] > 8) continue;
    out.push({ x: n[0], y: n[1], w: n[2], d: n[3], kind, values: Object.fromEntries(new URLSearchParams(query)) });
  }
  return out.slice(0, 200);
}
export function formatItems(items) {
  return items.map(({ x, y, w, d, kind, values }) => `${x}:${y}:${w}:${d}:${kind}:${new URLSearchParams(changes(kind, values))}`).join(";");
}
/** Only the settings that differ from the defaults; the size is the item's own. */
export function changes(kind, values) {
  const def = DESIGNS[kind].defaults;
  return Object.fromEntries(Object.entries(values).filter(([k, v]) => k in def && !["w", "d", "fit", "count"].includes(k) && String(v) !== String(def[k])));
}
/** All settings of an item. Holders fill the size they are given. */
export function itemSettings(it) {
  return { ...settings(it.kind, it.values), w: it.w, d: it.d, ...(HOLDERS.has(it.kind) ? { fit: 1 } : {}) };
}

export const overlaps = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.d && b.y < a.y + a.d;
export const inside = (a, nx, ny) => a.x >= 0 && a.y >= 0 && a.x + a.w <= nx && a.y + a.d <= ny;
export const free = (a, items, nx, ny, self = null) => inside(a, nx, ny) && !items.some((b) => b !== self && overlaps(a, b));

/** First free place for w × d, from the back left; also turned by 90° if allowed. */
export function findPlace(items, nx, ny, w, d, turn = false) {
  for (const [a, b] of turn && w !== d ? [[w, d], [d, w]] : [[w, d]]) {
    for (let y = ny - b; y >= 0; y--) for (let x = 0; x + a <= nx; x++) if (free({ x, y, w: a, d: b }, items, nx, ny)) return { x, y, w: a, d: b };
  }
  return null;
}
/** Fills the free cells with boxes up to max × max cells. */
export function fillFree(items, nx, ny, values, max = 2) {
  const out = [...items];
  const sizes = [];
  for (let w = max; w >= 1; w--) for (let d = max; d >= 1; d--) sizes.push([w, d]);
  sizes.sort((a, b) => b[0] * b[1] - a[0] * a[1] || a[0] - b[0]);
  for (const [w, d] of sizes) for (let p; (p = findPlace(out, nx, ny, w, d));) out.push({ ...p, kind: "box", values: { ...values } });
  return out;
}
/** Free cells of the grid. */
export function freeCells(items, nx, ny) {
  let n = 0;
  for (let x = 0; x < nx; x++) for (let y = 0; y < ny; y++) if (free({ x, y, w: 1, d: 1 }, items, nx, ny)) n++;
  return n;
}

export const LAYOUT_PARAMS = [
  { group: "Drawer, inside", main: true, key: "dw", label: "Width", value: 345, min: 42, max: 850, step: 1 },
  { group: "Drawer, inside", main: true, key: "dd", label: "Depth", value: 260, min: 42, max: 850, step: 1 },
  { group: "Drawer, inside", main: true, key: "dh", label: "Height", value: 80, min: 0, max: 300, step: 1, hint: "To check that everything fits below the top; 0 = no check" },
  { group: "Boxes", main: true, key: "items", label: "Boxes", type: "items", value: "" },
  { group: "Magnets", key: "magnets", label: "Magnets in all boxes", type: "checkbox", value: 0, hint: "Goes with the base plate style Floor + magnets" },
  { group: "Base plate", key: "plate", label: "Make the base plate", type: "checkbox", value: 1 },
  ...PLATE_PARAMS.map((p) => ({ ...p, when: (P) => !!P.plate || p.key.startsWith("align") || p.key === "play" })),
  ...BED_PARAMS,
];

/** Name of an item for messages and lists. */
export const itemName = (it) => `${DESIGNS[it.kind].label} ${it.w} × ${it.d}`;

/** cached(key, make) keeps the parts of designs that did not change since the last build. */
export function buildLayout(P, cached = (_, make) => make()) {
  const g = gridOf(P), warnings = [], items = parseItems(P.items);
  const z0 = P.plate ? floorOf(P.style) : 0;
  const parts = [];
  if (P.plate) {
    const { items: _, dh, magnets, ...key } = P;
    const base = cached(`base ${JSON.stringify(key)}`, () => buildBase(P));
    parts.push(...base.parts);
    warnings.push(...base.warnings);
  }
  const groups = new Map(), stand = [];
  let outsideN = 0, highest = 0;
  const notes = new Map(), held = [];
  items.forEach((it, i) => {
    if (!inside(it, g.nx, g.ny) || stand.some((b) => overlaps(it, b))) { outsideN++; return; }
    stand.push(it);
    const S = itemSettings(it);
    if (P.magnets && !S.magnet) S.magnet = 1;
    const key = `${it.kind} ${JSON.stringify(S)}`;
    let r;
    try {
      r = cached(key, () => DESIGNS[it.kind].build(S));
    } catch (e) {
      notes.set(`${itemName(it)}: ${e.message}`, 1);
      return;
    }
    const lidH = S.lid && S.lip ? r.info.H + (S.lid === 1 ? 6 : 9.5) : 0, top = z0 + Math.max(r.info.top, lidH);
    highest = Math.max(highest, top);
    if (P.dh && top > P.dh) notes.set(`${itemName(it)} is ${mm(top - P.dh)} mm too high for the drawer`, 1);
    for (const w of r.warnings) notes.set(`${itemName(it)}: ${w}`, 1);
    if (r.info.what) held.push(r.info.what);
    if (!groups.has(key)) groups.set(key, { r, at: [] });
    groups.get(key).at.push({ i, x: (it.x + it.w / 2 - g.nx / 2) * PITCH, y: (it.y + it.d / 2 - g.ny / 2) * PITCH });
  });
  for (const { r, at } of groups.values()) {
    for (const p of r.parts) {
      const places = [], of = [];
      for (const a of at) for (const [x, y, z] of p.places) { places.push([x + a.x, y + a.y, z + z0]); of.push(a.i); }
      parts.push({ ...p, places, items: of });
    }
  }
  if (outsideN) warnings.push(`${plural(outsideN, "box does", "boxes do")} not fit on the grid and ${outsideN === 1 ? "was" : "were"} left out`);
  warnings.push(...notes.keys());
  return { parts, warnings, info: { ...g, z0, boxes: stand.length, free: freeCells(stand, g.nx, g.ny), highest, held } };
}

/** Copies of the parts; different parts of the same size get different file names. */
export function uniqueFiles(parts) {
  const seen = new Map();
  return parts.map((p) => {
    if (!p.file) return p;
    const n = (seen.get(p.file) ?? 0) + 1;
    seen.set(p.file, n);
    return n > 1 ? { ...p, file: `${p.file}_v${n}` } : p;
  });
}
