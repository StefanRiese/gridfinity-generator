// Building blocks on top of Manifold (WASM). Runs in the worker and in Node, no DOM.
import { PITCH, GAP, R_BOX, FOOT, FOOT_H, LIP, LIP_H, LIP_IN, FLOOR, MAGNET_AT, DENSITY, outerSize as outer } from "./spec.js";

export { outer };
export let M, C; // Manifold and CrossSection
let Mesh;

// Objects of the WASM module are not freed on their own: everything made since
// the last cleanup() is remembered here. Results leave as plain meshes.
let made = [];
function track(target, names) {
  for (const name of names) {
    const fn = target[name];
    target[name] = function (...args) {
      const r = fn.apply(this, args);
      made.push(r);
      return r;
    };
  }
}
export function cleanup() {
  for (const x of made) x.delete();
  made = [];
}
export function setWasm(w) {
  M = w.Manifold;
  C = w.CrossSection;
  Mesh = w.Mesh;
  track(M, ["cube", "cylinder", "extrude", "union"]);
  track(M.prototype, ["add", "subtract", "intersect", "translate", "rotate"]);
  track(C, ["ofPolygons"]);
}

/** Outline of a rounded rectangle around the origin. */
export function outline(w, d, r, seg = 8) {
  const R = Math.max(0.01, Math.min(r, w / 2 - 0.01, d / 2 - 0.01)), pts = [];
  for (const [sx, sy, a0] of [[1, 1, 0], [-1, 1, 90], [-1, -1, 180], [1, -1, 270]]) {
    for (let i = 0; i <= seg; i++) {
      const a = (a0 + 90 * i / seg) * Math.PI / 180;
      pts.push([sx * (w / 2 - R) + R * Math.cos(a), sy * (d / 2 - R) + R * Math.sin(a)]);
    }
  }
  return pts;
}

/** Rounded box standing on z0. */
export const block = (w, d, h, r, z0 = 0) => M.extrude(C.ofPolygons([outline(w, d, r)]), h).translate([0, 0, z0]);
/** Plain box from its corners. */
export const cube = (x0, y0, z0, x1, y1, z1) => M.cube([x1 - x0, y1 - y0, z1 - z0]).translate([x0, y0, z0]);
export const cyl = (d, h, z0 = 0, seg = 48) => M.cylinder(h, d / 2, d / 2, seg).translate([0, 0, z0]);
export const union = (list) => (list.length === 1 ? list[0] : M.union(list));

/**
 * Solid through rings of points, from bottom to top: [[z, outline], …]. The
 * outlines are convex and have the same number of points. Made as one mesh,
 * which is a lot faster than joining hulls.
 */
export function loft(rings) {
  const n = rings[0][1].length, v = [], t = [];
  for (const [z, pts] of rings) for (const [x, y] of pts) v.push(x, y, z);
  for (let i = 1; i < n - 1; i++) t.push(0, i + 1, i);
  const last = (rings.length - 1) * n;
  for (let i = 1; i < n - 1; i++) t.push(last, last + i, last + i + 1);
  for (let k = 0; k < last; k += n) {
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      t.push(k + i, k + j, k + n + j, k + i, k + n + j, k + n + i);
    }
  }
  const m = new M(new Mesh({ numProp: 3, vertProperties: Float32Array.from(v), triVerts: Uint32Array.from(t) }));
  made.push(m);
  return m;
}

/** Rounded rectangle w × d whose sides move in with the height: steps = [[z, inset], …]. */
export const tapered = (w, d, r, steps, z0 = 0) => loft(steps.map(([z, inset]) => [z0 + z, outline(w - 2 * inset, d - 2 * inset, r - inset)]));

/** Prism along x from the profile [[y, z], …] (counterclockwise). */
export const alongX = (profile, x0, x1) =>
  M.extrude(C.ofPolygons([profile]), x1 - x0).rotate([90, 0, 90]).translate([x0, 0, 0]);

/** Middles of the cells of a w × d box around the origin. */
export function cells(w, d) {
  const out = [];
  for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) out.push([(i - (w - 1) / 2) * PITCH, (j - (d - 1) / 2) * PITCH]);
  return out;
}

/** Holes for magnets (1) or magnets and screws (2), from below at z = 0. */
export function footHoles(w, d, { magnet, magnet_d, magnet_h }) {
  if (!magnet) return [];
  const one = [cyl(magnet_d, magnet_h + 0.1, -0.1)];
  if (magnet === 2) one.push(cyl(3, 6.1, -0.1, 24));
  const hole = union(one), out = [];
  for (const [x, y] of cells(w, d)) {
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) out.push(hole.translate([x + sx * MAGNET_AT, y + sy * MAGNET_AT, 0]));
  }
  return out;
}

/**
 * Solid body with feet, up to H, with the stacking lip on top if wanted.
 * Everything else (compartments, pockets) is cut out of it.
 */
export function body({ w, d, H, lip }) {
  const W = outer(w), D = outer(d);
  const foot = tapered(PITCH - GAP, PITCH - GAP, R_BOX, FOOT);
  // the feet reach a little into the body, so that they are joined by more than a face
  const parts = cells(w, d).map(([x, y]) => foot.translate([x, y, 0]));
  parts.push(block(W, D, H + (lip ? LIP_H : 0) - FOOT_H, R_BOX, FOOT_H));
  let s = M.union(parts);
  if (lip) s = s.subtract(lipOpening(W, D, H));
  return s;
}
const lipOpening = (W, D, H) => tapered(W, D, R_BOX, [...LIP, [LIP_H + 1, 0.6]], H);

/** Room inside the walls from z0 to H; below the lip the walls get thicker at 45°. */
export function room({ w, d, H, lip, wall }, z0 = FLOOR) {
  const W = outer(w), D = outer(d);
  const bulge = lip ? Math.max(0, LIP_IN - wall) : 0;
  const z1 = H - 0.8 - bulge;
  if (!bulge || z1 <= z0 + 0.2) return block(W - 2 * Math.max(wall, wall + bulge), D - 2 * (wall + bulge), H + 0.01 - z0, R_BOX - wall - bulge, z0);
  return tapered(W, D, R_BOX, [[z0, wall], [z1, wall], [H - 0.8, LIP_IN], [H + 0.01, LIP_IN]]);
}

/** Mesh as plain data: { vertices (xyz…), triangles (abc…) }, with size and material use. */
export function meshOf(man) {
  if (man.status() !== "NoError") throw new Error(`the shape could not be built (${man.status()})`);
  const { numProp, vertProperties, triVerts } = man.getMesh();
  const n = vertProperties.length / numProp, vertices = new Float32Array(3 * n);
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) vertices[3 * i + k] = vertProperties[i * numProp + k];
  const { min, max } = man.boundingBox();
  return { vertices, triangles: Uint32Array.from(triVerts), min: [...min], max: [...max], grams: grams(man.volume(), man.surfaceArea()) };
}

/** Rough weight in PLA: 0.8 mm of solid skin and 15 % infill. */
function grams(volume, area) {
  const skin = Math.min(volume, 0.8 * area);
  return DENSITY * (skin + 0.15 * (volume - skin));
}

/** One mesh from solids that stay separate, for the preview only. */
export function joined(solids) {
  const meshes = solids.map(meshOf), v = [], t = [];
  for (const m of meshes) {
    const n = v.length / 3;
    for (const x of m.vertices) v.push(x);
    for (const i of m.triangles) t.push(n + i);
  }
  const over = (k, f) => [0, 1, 2].map((i) => f(...meshes.map((m) => m[k][i])));
  return { vertices: Float32Array.from(v), triangles: Uint32Array.from(t), min: over("min", Math.min), max: over("max", Math.max), grams: 0 };
}
