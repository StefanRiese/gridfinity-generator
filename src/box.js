// A box: open inside, with separators, scoops, label shelves, wall pattern and lid.
import { PITCH, FOOT, FLOOR, LIP_IN, R_BOX, SOCKET, UNIT_H, mm } from "./spec.js";
import { M, C, alongX, block, body, cells, cube, footHoles, meshOf, outer, room, tapered, union } from "./solids.js";
import { letters } from "./text.js";

const EVEN = 1, COLUMNS = 2, SLIDING = 3;
export const MAGNETS = [{ v: 0, label: "None" }, { v: 1, label: "Magnets" }, { v: 2, label: "+ screws" }];
export const MAGNET_PARAMS = [
  { group: "Magnets", key: "magnet_d", label: "Hole diameter", value: 6.5, min: 3, max: 10, step: 0.1, when: (P) => !!P.magnet,
    hint: "For 6 × 2 mm magnets that are glued in" },
  { group: "Magnets", key: "magnet_h", label: "Hole depth", value: 2.4, min: 1, max: 4, step: 0.1, when: (P) => !!P.magnet },
];

export const BOX_PARAMS = [
  { group: "Size", main: true, key: "w", label: "Width (cells)", value: 2, min: 1, max: 8, step: 1 },
  { group: "Size", main: true, key: "d", label: "Depth (cells)", value: 2, min: 1, max: 8, step: 1, hint: "One cell is 42 × 42 mm" },
  { group: "Size", main: true, key: "h", label: "Height (× 7)", value: 6, min: 2, max: 24, step: 1, hint: "Units of 7 mm, foot and floor included" },
  { group: "Separators", main: true, key: "sep", label: "Kind", type: "select", value: EVEN, options: [
    { v: 0, label: "None" }, { v: EVEN, label: "Even grid" }, { v: COLUMNS, label: "Columns, each its own" }, { v: SLIDING, label: "Loose, to slide in" }] },
  { group: "Separators", main: true, key: "div_x", label: "Side by side", value: 2, min: 1, max: 12, step: 1, when: (P) => P.sep === EVEN },
  { group: "Separators", main: true, key: "div_y", label: "Front to back", value: 1, min: 1, max: 12, step: 1, when: (P) => P.sep === EVEN },
  { group: "Separators", main: true, key: "columns", type: "list", value: "2:1;1:3", when: (P) => P.sep === COLUMNS,
    itemLabel: "column", newItem: { share: 1, rows: 2 },
    columns: [{ f: "share", label: "Width share", min: 0.1, max: 20, step: 0.5 }, { f: "rows", label: "Compartments", min: 1, max: 12, step: 1 }],
    hint: "From left to right. Shares 2 and 1: the first column is twice as wide" },
  { group: "Separators", main: true, key: "loose", label: "Separators to print", value: 2, min: 1, max: 20, step: 1, when: (P) => P.sep === SLIDING },
  { group: "Separators", main: true, key: "slot_pitch", label: "Slot every", value: 14, min: 6, max: 60, step: 1, when: (P) => P.sep === SLIDING },
  { group: "Comfort", main: true, key: "scoop", label: "Front scoop", value: 10, min: 0, max: 40, step: 1, when: (P) => P.sep !== SLIDING,
    hint: "Radius of the slope that lets small parts slide out; 0 = none" },
  { group: "Comfort", main: true, key: "label", label: "Label shelf", type: "choice", value: 0, when: (P) => P.sep !== SLIDING,
    options: [{ v: 0, label: "None" }, { v: 1, label: "Back row" }, { v: 2, label: "All" }] },
  { group: "Comfort", main: true, key: "labels", label: "Label text", type: "text", value: "", placeholder: "M3, M4, Nuts …", when: (P) => P.sep !== SLIDING && P.label > 0,
    hint: "Engraved, separated by commas; from left to right, back row first" },
  { group: "Comfort", main: true, key: "lid", label: "Lid", type: "choice", value: 0, when: (P) => !!P.lip,
    options: [{ v: 0, label: "None" }, { v: 1, label: "Flat" }, { v: 2, label: "Stackable" }] },
  { group: "Comfort", main: true, key: "lid_text", label: "Text on the lid", type: "text", value: "", when: (P) => !!P.lip && P.lid === 1 },
  { group: "Walls", key: "lip", label: "Stacking lip", type: "checkbox", value: 1, hint: "Another box can stand on top; adds 3.8 mm" },
  { group: "Walls", key: "wall", label: "Outer walls", value: 1.2, min: 0.8, max: 2.6, step: 0.1 },
  { group: "Walls", key: "div_t", label: "Separators", value: 1.2, min: 0.8, max: 4, step: 0.1, when: (P) => P.sep > 0 },
  { group: "Walls", key: "div_drop", label: "Separators lower by", value: 0, min: 0, max: 60, step: 1, when: (P) => P.sep > 0 },
  { group: "Walls", key: "label_depth", label: "Label shelf depth", value: 12, min: 8, max: 20, step: 1, when: (P) => P.sep !== SLIDING && P.label > 0 },
  { group: "Walls", key: "comb", label: "Honeycomb walls", type: "checkbox", value: 0, hint: "Saves filament; not for parts smaller than 7 mm" },
  { group: "Magnets", key: "magnet", label: "In the feet", type: "choice", value: 0, options: MAGNETS },
  ...MAGNET_PARAMS,
  { group: "Magnets", key: "lite", label: "Hollow feet", type: "checkbox", value: 0, when: (P) => !P.magnet,
    hint: "Less filament and more room, but no flat floor" },
];

/** Compartments and the separators between them, seen from above. */
export function divide(P) {
  const x0 = -outer(P.w) / 2 + P.wall, y0 = -outer(P.d) / 2 + P.wall, x1 = -x0, y1 = -y0, t = P.div_t;
  let columns = [{ share: 1, rows: 1 }];
  if (P.sep === EVEN) columns = Array.from({ length: P.div_x }, () => ({ share: 1, rows: P.div_y }));
  if (P.sep === COLUMNS) {
    const list = P.columns.split(";").map((e) => e.split(":").map(Number)).filter(([s, r]) => s > 0 && r >= 1).slice(0, 12);
    if (list.length) columns = list.map(([share, rows]) => ({ share: Math.min(share, 100), rows: Math.min(12, Math.round(rows)) }));
  }
  const rooms = [], walls = [];
  const free = x1 - x0 - t * (columns.length - 1), sum = columns.reduce((a, c) => a + c.share, 0);
  let x = x0;
  columns.forEach((c, i) => {
    const cw = free * c.share / sum, dep = (y1 - y0 - t * (c.rows - 1)) / c.rows;
    const first = i === 0, last = i === columns.length - 1;
    for (let j = 0; j < c.rows; j++) {
      const y = y0 + j * (dep + t);
      rooms.push({ x0: x, x1: x + cw, y0: y, y1: y + dep, col: i, row: j, front: j === 0, back: j === c.rows - 1 });
      if (j) walls.push([x - (first ? 1 : 0.1), y - t, x + cw + (last ? 1 : 0.1), y]);
    }
    if (!last) walls.push([x + cw, y0 - 1, x + cw + t, y1 + 1]);
    x += cw + t;
  });
  return { rooms, walls };
}

export function buildBox(P) {
  const { w, d } = P, H = P.h * UNIT_H, W = outer(w), D = outer(d), warnings = [];
  const shape = { w, d, H, lip: !!P.lip, wall: P.wall };
  const { rooms, walls } = divide(P);
  const top = Math.max(FLOOR + 1, H - P.div_drop);

  // the empty space: the room, less everything that stands in it
  let space = room(shape);
  if (P.lite && !P.magnet) {
    const t = Math.max(1.2, P.wall);
    const hollow = tapered(PITCH - 0.5, PITCH - 0.5, R_BOX, [[1.2, 3.35], [3.1, 3.35], [6.45 - t, t], [FLOOR + 0.05, t]]);
    space = union([space, ...cells(w, d).map(([x, y]) => hollow.translate([x, y, 0]))]);
  }
  const inside = walls.map(([a, b, c, e]) => cube(a, b, 0, c, e, top));
  const engraved = [], extra = [];
  let small = false;

  if (P.sep !== SLIDING) {
    const texts = String(P.labels).split(",").map((t) => t.trim());
    // labels are read like a page: back row first
    const order = [...rooms].sort((a, b) => b.y1 - a.y1 || a.x0 - b.x0);
    let n = 0;
    for (const r of order) {
      const r0 = Math.min(P.scoop, (r.front ? H - 1.5 - (P.lip ? 1.4 : 0) : top) - FLOOR, (r.y1 - r.y0) * 0.6);
      if (r0 > 1) {
        const p = [[r.y0 - 0.5, 0.5], [r.y0 + r0, 0.5]];
        for (let i = 0; i <= 12; i++) {
          const a = (270 - 90 * i / 12) * Math.PI / 180;
          p.push([r.y0 + r0 + r0 * Math.cos(a), FLOOR + r0 + r0 * Math.sin(a)]);
        }
        p.push([r.y0 - 0.5, FLOOR + r0]);
        extra.push(alongX(p, r.x0 - 0.3, r.x1 + 0.3));
      }
      if (P.label === 2 || (P.label === 1 && r.back)) {
        const text = texts[n++], z = r.back ? H : top;
        const edge = r.back && P.lip ? D / 2 - LIP_IN : r.y1, y = edge - P.label_depth;
        if (y < r.y0 + 6 || z - 2 < FLOOR) { small = true; continue; }
        const under = z - 1 - (r.y1 - y);
        extra.push(alongX([[r.y1 + 0.4, under - 0.4], [r.y1 + 0.4, z], [y, z], [y, z - 1]], r.x0 - 0.3, r.x1 + 0.3)
          .intersect(cube(-W, -D, 0.5, W, D, H)));
        if (text) {
          const l = Math.max(r.x0, -W / 2 + (P.lip ? LIP_IN : P.wall)), m = Math.min(r.x1, W / 2 - (P.lip ? LIP_IN : P.wall));
          const solid = letters(text, P.label_depth * 0.5, 1, m - l - 2);
          if (solid) engraved.push(solid.translate([(l + m) / 2, y + P.label_depth / 2, z - 0.5]));
          else warnings.push(`no room for the label "${text}"`);
        }
      }
    }
    if (P.label && texts.filter(Boolean).length > n) warnings.push("more label texts than label shelves");
  }
  if (small) warnings.push("some compartments are too small for a label shelf");

  const parts = [];
  let slots = 0;
  if (P.sep === SLIDING) {
    // a pair of rails for every slot, deep enough to hold a plate that passes the lip
    const edge = P.lip ? LIP_IN : P.wall, play = 0.2, half = W / 2 - R_BOX - 2 - P.div_t / 2;
    const k = Math.floor(half / P.slot_pitch), xs = [];
    for (let i = -k; i <= k; i++) xs.push(i * P.slot_pitch);
    for (const x of xs) {
      for (const s of [-1, 1]) {
        const a = x + s * (P.div_t / 2 + play), b = a + s * 1.2;
        for (const [ya, yb] of [[-D / 2, -D / 2 + edge + 1.6], [D / 2 - edge - 1.6, D / 2]]) {
          inside.push(cube(Math.min(a, b), ya, 0, Math.max(a, b), yb, H - 0.6));
        }
      }
    }
    slots = xs.length;
    const n = Math.min(P.loose, slots);
    if (n < P.loose) warnings.push(`only ${n} loose separators fit`);
    const tall = top - 0.6 - FLOOR - 0.2, long = D - 2 * edge - 0.5;
    if (n && tall > 2) {
      const plate = cube(-P.div_t / 2, -long / 2, 0, P.div_t / 2, long / 2, tall);
      parts.push({ name: "Separator", file: `separator_${mm(long)}x${mm(tall)}`, role: "extra", pose: "flat", mesh: meshOf(plate),
        places: Array.from({ length: n }, (_, i) => [xs[Math.floor((i + 0.5) * slots / n)], 0, FLOOR + 0.1]) });
    }
  }

  const solid = body(shape), kept = [...inside, ...extra];
  let s = solid.subtract(kept.length ? space.subtract(union(kept)) : space);
  if (P.comb) {
    let holes = honeycomb(W, D, FLOOR + 1.5, H - (P.lip ? 2.5 + LIP_IN - P.wall : 1.5), P.wall);
    if (holes) {
      if (kept.length) holes = holes.subtract(union(kept));
      s = s.subtract(holes);
    } else warnings.push("the box is too low for honeycomb walls");
  }
  const cuts = [...engraved, ...footHoles(w, d, P)];
  if (cuts.length) s = s.subtract(union(cuts));

  const size = `${w}x${d}x${P.h}`;
  parts.unshift({ name: `Box ${w} × ${d} × ${P.h}`, file: `box_${size}`, role: "box", mesh: meshOf(s), places: [[0, 0, 0]] });
  if (P.lid && P.lip) parts.push(lid(P, H, warnings));
  const least = Math.min(...rooms.map((r) => Math.min(r.x1 - r.x0, r.y1 - r.y0)));
  if (least < 5) warnings.push(`the compartments are only ${mm(least)} mm wide`);
  return { parts, warnings, info: { H, top: H + (P.lip ? 3.8 : 0), rooms: rooms.length, slots, room: rooms[0], inner: H - FLOOR } };
}

/** Hexagonal holes through the four walls, clear of floor, lip and corners. */
function honeycomb(W, D, z0, z1, wall) {
  const af = 7, web = 1.8, step = af + web, row = step * Math.sqrt(3) / 2, r = af / Math.sqrt(3);
  const rows = Math.floor((z1 - z0 - 2 * r) / row) + 1;
  if (z1 - z0 < 2 * r) return null;
  const hex = Array.from({ length: 6 }, (_, i) => [r * Math.sin(i * Math.PI / 3), r * Math.cos(i * Math.PI / 3)]).reverse();
  const side = (len) => {
    const out = [], n = Math.floor((len - 2 * R_BOX - af) / step) + 1, z = (z0 + z1 - (rows - 1) * row) / 2;
    for (let j = 0; j < rows; j++) {
      const m = j % 2 ? n - 1 : n;
      for (let i = 0; i < m; i++) out.push(hex.map(([x, y]) => [x + (i - (m - 1) / 2) * step, y + z + j * row]));
    }
    return out;
  };
  const out = [];
  for (const [len, dist, turn] of [[W, D, 0], [D, W, 90]]) {
    const list = side(len);
    if (!list.length) continue;
    // stands on edge: extruded along y through one wall, then on the opposite one
    const wallCut = M.extrude(C.ofPolygons(list), wall + 1).rotate([90, 0, 0]);
    out.push(wallCut.translate([0, -dist / 2 + wall + 0.5, 0]).rotate([0, 0, turn]),
      wallCut.translate([0, dist / 2 + 0.5, 0]).rotate([0, 0, turn]));
  }
  return out.length ? union(out) : null;
}

/** Lid that sits in the stacking lip; z = 0 is the top of the box. */
function lid(P, H, warnings) {
  const W = outer(P.w), D = outer(P.d), size = `${P.w}x${P.d}`, REST = 4; // the plate starts just above the lip
  const plug = tapered(W, D, R_BOX, [FOOT[0], FOOT[1], FOOT[2], [REST, 0.75]]);
  if (P.lid === 1) {
    let s = plug.add(block(W, D, 2, R_BOX, REST))
      .subtract(tapered(W, D, R_BOX, [[-0.01, 4.7], [0.8, 3.9], [2.6, 3.9], [REST, 2.5]]));
    if (P.lid_text.trim()) {
      const text = letters(P.lid_text, Math.min(14, D * 0.4), 1, W - 10);
      if (text) s = s.subtract(text.translate([0, 0, REST + 1.5]));
      else warnings.push("no room for the text on the lid");
    }
    return { name: `Lid ${P.w} × ${P.d}`, file: `lid_${size}`, role: "lid", pose: "flip", mesh: meshOf(s), places: [[0, 0, H]] };
  }
  const z = REST + 1.5, socket = tapered(PITCH, PITCH, 4, SOCKET, z);
  const s = plug.add(block(W, D, 1.5 + 4, R_BOX, REST)).subtract(union(cells(P.w, P.d).map(([x, y]) => socket.translate([x, y, 0]))));
  return { name: `Stackable lid ${P.w} × ${P.d}`, file: `lid_stackable_${size}`, role: "lid", mesh: meshOf(s), places: [[0, 0, H]] };
}
