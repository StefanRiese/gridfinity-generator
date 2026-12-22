// Text as solid letters, for engraving. The font comes from outside: setFont(ArrayBuffer).
import * as opentype from "opentype.js";
import { C, M } from "./solids.js";

// a CommonJS module in Node, an ES module in the bundle
const parse = opentype.parse ?? opentype.default.parse;
let font;
export const setFont = (buffer) => { font = parse(buffer); };

/**
 * Letters lying flat, read from above, centred on the origin, from z = 0 to
 * `depth`. The text shrinks to fit into maxW; null if it would get too small.
 */
export function letters(text, size, depth, maxW) {
  const t = String(text).trim();
  if (!t || !font) return null;
  let s = size;
  const width = (k) => font.getAdvanceWidth(t, k * 1.4);
  if (width(s) > maxW) s *= maxW / width(s);
  if (s < 2.5) return null; // capitals lower than this do not print
  const polygons = contours(font.getPath(t, 0, 0, s * 1.4)); // capitals are 0.71 of the font size high
  if (!polygons.length) return null;
  const flat = C.ofPolygons(polygons, "NonZero");
  const { min, max } = flat.bounds();
  return M.extrude(flat, depth).translate([-(min[0] + max[0]) / 2, -s / 2, 0]);
}

/** Outlines with straight pieces; y up. */
function contours(path) {
  const out = [];
  let p = [], x = 0, y = 0;
  const to = (nx, ny) => { x = nx; y = ny; p.push([nx, -ny]); };
  const curve = (f) => { for (let i = 1; i <= 4; i++) p.push(f(i / 4)); };
  for (const c of path.commands) {
    if (c.type === "M") { p = []; out.push(p); to(c.x, c.y); } else if (c.type === "L") to(c.x, c.y);
    else if (c.type === "Q") {
      const [a, b] = [x, y];
      curve((t) => [(1 - t) ** 2 * a + 2 * t * (1 - t) * c.x1 + t * t * c.x, -((1 - t) ** 2 * b + 2 * t * (1 - t) * c.y1 + t * t * c.y)]);
      [x, y] = [c.x, c.y];
    } else if (c.type === "C") {
      const [a, b] = [x, y], u = (t) => 1 - t;
      curve((t) => [u(t) ** 3 * a + 3 * u(t) ** 2 * t * c.x1 + 3 * u(t) * t * t * c.x2 + t ** 3 * c.x,
        -(u(t) ** 3 * b + 3 * u(t) ** 2 * t * c.y1 + 3 * u(t) * t * t * c.y2 + t ** 3 * c.y)]);
      [x, y] = [c.x, c.y];
    }
  }
  // font outlines run the other way round once y points up
  return out.filter((q) => q.length > 2).map((q) => q.reverse());
}
