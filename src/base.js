// Base plate: a frame of sockets, by cells or to fill a drawer, split to fit the print bed.
import { BED, PITCH, R_CELL, SOCKET, SOCKET_H, MAGNET_AT } from "./spec.js";
import { M, C, block, cube, cyl, meshOf, tapered, union } from "./solids.js";

const SEAM = 0.1; // each piece is this much shorter at a seam
const DRAWER = (P) => !!P.drawer;
/** What the plate looks like; the drawer layout has these settings as well. */
export const PLATE_PARAMS = [
  { group: "Base plate", key: "style", label: "Style", type: "select", value: 0, options: [
    { v: 0, label: "Light frame" }, { v: 1, label: "With floor" }, { v: 2, label: "Floor + magnets" }, { v: 3, label: "Floor + screws" }] },
  { group: "Base plate", key: "edge", label: "Fill the drawer's edge", type: "checkbox", value: 1,
    hint: "Solid edge around the cells, so that the plate cannot slide" },
  { group: "Base plate", key: "align_x", label: "Spare width", type: "choice", value: 0,
    options: [{ v: 0, label: "Both" }, { v: -1, label: "Left" }, { v: 1, label: "Right" }] },
  { group: "Base plate", key: "align_y", label: "Spare depth", type: "choice", value: 1,
    options: [{ v: 0, label: "Both" }, { v: -1, label: "Front" }, { v: 1, label: "Back" }] },
  { group: "Base plate", key: "play", label: "Play in the drawer", value: 1, min: 0, max: 5, step: 0.5 },
];
export const BED_PARAMS = [
  { group: "Printer", key: "bed_x", label: "Bed width", value: BED.x, min: 90, max: 500, step: 5 },
  { group: "Printer", key: "bed_y", label: "Bed depth", value: BED.y, min: 90, max: 500, step: 5 },
];
export const BASE_PARAMS = [
  { group: "Size", main: true, key: "drawer", label: "Given by", type: "choice", value: 0, options: [{ v: 0, label: "Cells" }, { v: 1, label: "Drawer" }] },
  { group: "Size", main: true, key: "nx", label: "Width (cells)", value: 4, min: 1, max: 20, step: 1, when: (P) => !DRAWER(P) },
  { group: "Size", main: true, key: "ny", label: "Depth (cells)", value: 3, min: 1, max: 20, step: 1, when: (P) => !DRAWER(P) },
  { group: "Size", main: true, key: "dw", label: "Drawer width", value: 330, min: 42, max: 850, step: 1, when: DRAWER },
  { group: "Size", main: true, key: "dd", label: "Drawer depth", value: 240, min: 42, max: 850, step: 1, when: DRAWER },
  ...PLATE_PARAMS.map((p) => ({ ...p, main: p.key === "style", ...(p.key === "style" ? {} : { when: DRAWER }) })),
  { group: "Printer", key: "split", label: "Split to fit the bed", type: "checkbox", value: 1,
    hint: "The pieces are held together by small keys pushed in from below" },
  ...BED_PARAMS.map((p) => ({ ...p, when: (P) => !!P.split })),
];

/** Cells and solid edges (l, r, f, b) of a plate. */
export function gridOf(P) {
  if (P.drawer === 0) return { nx: P.nx, ny: P.ny, l: 0, r: 0, f: 0, b: 0 };
  const cellsIn = (len) => Math.min(20, Math.max(1, Math.floor((len - P.play) / PITCH + 1e-6)));
  const nx = cellsIn(P.dw), ny = cellsIn(P.dd);
  const share = (rest, align) => (align ? (align < 0 ? [rest, 0] : [0, rest]) : [rest / 2, rest / 2]);
  const [l, r] = share(Math.max(0, P.dw - P.play - nx * PITCH), P.align_x), [f, b] = share(Math.max(0, P.dd - P.play - ny * PITCH), P.align_y);
  return { nx, ny, l, r, f, b };
}

/** Even split of n cells into pieces that fit on the bed; before/after are the solid edges. */
export function split(n, before, after, bed) {
  for (let k = 1; k <= n; k++) {
    const sizes = Array.from({ length: k }, (_, i) => Math.floor(n / k) + (i < n % k ? 1 : 0)).reverse();
    if (sizes.every((s, i) => s * PITCH + (i ? 0 : before) + (i === k - 1 ? after : 0) <= bed + 1e-6)) return sizes;
  }
  return null;
}

export const floorOf = (style) => (style ? 3.2 : 0); // the boxes stand on this
export const plateHeight = (style) => floorOf(style) + SOCKET_H;

/** The plate's pieces; the origin is the middle of the cells. */
export function buildBase(P) {
  const warnings = [], g = gridOf(P);
  if (P.drawer !== 0 && !P.edge) g.l = g.r = g.f = g.b = 0;
  const { nx, ny } = g, z0 = floorOf(P.style), top = z0 + SOCKET_H;
  let cols = [nx], rows = [ny];
  if (P.split !== 0) {
    cols = split(nx, g.l, g.r, P.bed_x);
    rows = split(ny, g.f, g.b, P.bed_y);
    if (!cols || !rows) {
      warnings.push("the edge is too wide for the print bed");
      cols ??= Array(nx).fill(1);
      rows ??= Array(ny).fill(1);
    }
  }
  const X = (i) => (i - nx / 2) * PITCH, Y = (j) => (j - ny / 2) * PITCH;
  const W = nx * PITCH + g.l + g.r, D = ny * PITCH + g.f + g.b;
  const whole = block(W, D, top, R_CELL).translate([(g.r - g.l) / 2, (g.b - g.f) / 2, 0]);

  // what is cut out of every cell; a little higher and lower than the plate
  const cell = [tapered(PITCH, PITCH, R_CELL, z0 ? SOCKET : [[-0.1, SOCKET[0][1]], ...SOCKET], z0), cube(-PITCH / 2 + 3, -PITCH / 2 + 3, top - 0.5, PITCH / 2 - 3, PITCH / 2 - 3, top + 1)];
  if (z0 && P.style !== 3) {
    // open cross in the floor: less filament, and the corners stay for the magnets
    cell.push(block(15, 30, z0 + 0.2, 3, -0.1), block(30, 15, z0 + 0.2, 3, -0.1));
  }
  if (P.style === 2) for (const sx of [-1, 1]) for (const sy of [-1, 1]) cell.push(cyl(6.5, 2.5, z0 - 2.4).translate([sx * MAGNET_AT, sy * MAGNET_AT, 0]));
  if (P.style === 3) cell.push(cyl(3.6, z0 + 0.2, -0.1, 32), M.cylinder(2.01, 1.8, 3.8, 32).translate([0, 0, z0 - 2]));
  const cut = union(cell);

  // keys lie across a seam, inside the ribs between the cells
  const size = z0 ? { end: 3, waist: 1.6 } : { end: 1.4, waist: 0.7 }, KEY = 7, KEY_H = 2.2;
  const bow = (e) => [[-KEY - e, -size.end - e], [0, -size.waist - e], [KEY + e, -size.end - e], [KEY + e, size.end + e], [0, size.waist + e], [-KEY - e, size.end + e]];
  const slot = M.extrude(C.ofPolygons([bow(0.1)]), KEY_H + 0.3).translate([0, 0, -0.1]), slotY = slot.rotate([0, 0, 90]);
  const keys = [], parts = new Map();
  const inner = (from, n) => Array.from({ length: n - 1 }, (_, i) => from + i + 1);

  let i0 = 0;
  cols.forEach((cw, a) => {
    let j0 = 0;
    rows.forEach((cd, b) => {
      const first = { x: a === 0, y: b === 0 }, last = { x: a === cols.length - 1, y: b === rows.length - 1 };
      const box = [first.x ? X(0) - g.l - 1 : X(i0) + SEAM, first.y ? Y(0) - g.f - 1 : Y(j0) + SEAM,
        last.x ? X(nx) + g.r + 1 : X(i0 + cw) - SEAM, last.y ? Y(ny) + g.b + 1 : Y(j0 + cd) - SEAM];
      const cuts = [];
      for (let i = i0; i < i0 + cw; i++) for (let j = j0; j < j0 + cd; j++) cuts.push(cut.translate([X(i + 0.5), Y(j + 0.5), 0]));
      for (const j of inner(j0, cd)) {
        if (!first.x) cuts.push(slot.translate([X(i0), Y(j), 0]));
        if (!last.x) { cuts.push(slot.translate([X(i0 + cw), Y(j), 0])); keys.push([X(i0 + cw), Y(j), 0]); }
      }
      for (const i of inner(i0, cw)) {
        if (!first.y) cuts.push(slotY.translate([X(i), Y(j0), 0]));
        if (!last.y) { cuts.push(slotY.translate([X(i), Y(j0 + cd), 0])); keys.push([X(i), Y(j0 + cd), 0, 90]); }
      }
      const s = whole.intersect(cube(box[0], box[1], -1, box[2], box[3], top + 1)).subtract(union(cuts));
      // equal pieces are listed once, also those that are equal after half a turn
      const code = (l, r, f, b) => `${cw}x${cd} ${[l, r, f, b].map((e) => (e === null ? "seam" : e.toFixed(2)))}`;
      const e = [first.x ? g.l : null, last.x ? g.r : null, first.y ? g.f : null, last.y ? g.b : null];
      const cx = X(i0 + cw / 2), cy = Y(j0 + cd / 2), id = code(...e), turned = code(e[1], e[0], e[3], e[2]);
      if (parts.has(id)) parts.get(id).places.push([cx, cy, 0]);
      else if (parts.has(turned)) parts.get(turned).places.push([cx, cy, 0, 180]);
      else parts.set(id, { name: `Base plate ${cw} × ${cd}`, file: `baseplate_${cw}x${cd}`, role: "plate", mesh: meshOf(s.translate([-cx, -cy, 0])), places: [[cx, cy, 0]] });
      j0 += cd;
    });
    i0 += cw;
  });
  const list = [...parts.values()];
  if (keys.length) list.push({ name: "Key for the seams", file: "baseplate_key", role: "key", mesh: meshOf(M.extrude(C.ofPolygons([bow(0)]), KEY_H)), places: keys });
  return { parts: list, warnings, info: { ...g, W, D, z0, top, pieces: cols.length * rows.length } };
}
