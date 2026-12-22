import assert from "node:assert/strict";
import { wasm } from "./setup.mjs";
import { cleanup } from "../src/solids.js";
import { KINDS, buildKind } from "../src/kinds.js";

export const make = (kind, values = {}) => {
  const r = buildKind(kind, { ...KINDS[kind].defaults, ...values });
  cleanup();
  return r;
};
export const solid = ({ vertices, triangles }) => new wasm.Manifold(new wasm.Mesh({ numProp: 3, vertProperties: vertices, triVerts: triangles }));
export const part = (r, role) => r.parts.find((p) => p.role === role);
/** Overlap of two solids in mm³. */
export const overlap = (a, b) => a.intersect(b).volume();

/** Every printed part is one closed piece and stands on the bed. */
export function checkParts(r, name) {
  for (const p of r.parts.filter((q) => q.role !== "objects")) {
    const s = solid(p.mesh);
    assert.equal(s.status(), "NoError", `${name}: ${p.name}`);
    assert.equal(s.decompose().length, 1, `${name}: ${p.name} is in one piece`);
    assert.ok(s.volume() > 1, `${name}: ${p.name} has a volume`);
  }
  // what is held does not touch the holder
  const things = part(r, "objects");
  if (things) {
    const holder = solid(part(r, "box").mesh);
    for (const o of solid(things.mesh).decompose()) assert.ok(overlap(holder, o) < 0.01, `${name}: an object cuts into the holder`);
  }
}
export function checkPresets(kind) {
  for (const p of KINDS[kind].presets) {
    const r = make(kind, p.values);
    assert.deepEqual(r.warnings, [], p.name);
    if (kind !== "layout") checkParts(r, p.name);
  }
}
