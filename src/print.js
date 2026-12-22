// How the parts lie on the print bed, and how many beds they need.
import { BED } from "./spec.js";

const TURN = {
  flip: (x, y, z) => [x, -y, -z], // upside down
  flat: (x, y, z) => [z, y, -x], // a plate that stands across x lies down
};
/** Mesh turned for printing, with its lower left corner at the origin. */
export function printMesh({ mesh, pose }) {
  const turn = TURN[pose] ?? ((x, y, z) => [x, y, z]);
  const v = new Float32Array(mesh.vertices.length), min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < v.length; i += 3) {
    turn(mesh.vertices[i], mesh.vertices[i + 1], mesh.vertices[i + 2]).forEach((c, k) => {
      v[i + k] = c;
      min[k] = Math.min(min[k], c);
      max[k] = Math.max(max[k], c);
    });
  }
  for (let i = 0; i < v.length; i++) v[i] -= min[i % 3];
  return { vertices: v, triangles: mesh.triangles, size: max.map((c, k) => c - min[k]) };
}

export const SPACE = 30; // between two beds

/**
 * Lays the parts out on beds, in rows, the deepest first:
 * { places: [[[x, y, 0], …] per part], beds: [[x, y], …], tooBig: [part index] }. The beds stand in a square.
 */
export function arrange(sizes, counts, bed = BED, gap = 5) {
  const list = sizes.flatMap((s, i) => Array(counts[i]).fill(i)).sort((a, b) => sizes[b][1] - sizes[a][1] || sizes[b][0] - sizes[a][0]);
  const places = sizes.map(() => []), tooBig = new Set(), beds = [];
  for (const i of list) {
    const [w, d] = sizes[i];
    if (w > bed.x + 0.01 || d > bed.y + 0.01) tooBig.add(i);
    let spot = null;
    for (const [n, b] of beds.entries()) {
      const row = b.rows.find((r) => r.x + w <= bed.x + 0.01 && d <= r.d + 0.01);
      if (row) { spot = [n, row]; break; }
      if (b.y + d <= bed.y + 0.01) { b.rows.push({ x: 0, y: b.y, d }); b.y += d + gap; spot = [n, b.rows.at(-1)]; break; }
    }
    if (!spot) {
      const b = { rows: [{ x: 0, y: 0, d }], y: d + gap };
      beds.push(b);
      spot = [beds.length - 1, b.rows[0]];
    }
    const [n, row] = spot;
    places[i].push([row.x, row.y, n]);
    row.x += w + gap;
  }
  const cols = Math.ceil(Math.sqrt(beds.length)), at = beds.map((_, n) => [(n % cols) * (bed.x + SPACE), -Math.floor(n / cols) * (bed.y + SPACE)]);
  for (const list of places) for (const p of list) { const [x, y] = at[p[2]]; p[0] += x; p[1] += y; p[2] = 0; }
  return { places, beds: at, tooBig: [...tooBig] };
}
