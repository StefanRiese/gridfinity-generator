// Web worker: builds the geometry with Manifold (WASM), so the page stays responsive.
import Module from "manifold-3d";
import wasmUrl from "manifold-3d/manifold.wasm?url";
import fontUrl from "@fontsource/roboto/files/roboto-latin-700-normal.woff?url";
import { serveWorker } from "3d-generator/worker";
import { cleanup, setWasm } from "./solids.js";
import { setFont } from "./text.js";
import { buildKind } from "./kinds.js";

const load = async (url) => {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`could not load ${url} (${r.status})`);
  return r.arrayBuffer();
};
const ready = Promise.all([Module({ locateFile: () => wasmUrl }), load(fontUrl)]).then(([wasm, font]) => {
  wasm.setup();
  setWasm(wasm);
  setFont(font);
});

// finished designs, so that moving one box in a drawer does not build the others again
const cache = new Map(), KEEP = 80;
function cached(key, make) {
  let r = cache.get(key);
  if (r) cache.delete(key); // back in as the latest
  else {
    try { r = make(); } finally { cleanup(); }
  }
  cache.set(key, r);
  if (cache.size > KEEP) cache.delete(cache.keys().next().value);
  return r;
}

serveWorker({
  build({ kind, params }) {
    const t0 = performance.now();
    const r = kind === "layout" ? buildKind(kind, params, cached) : cached(`${kind} ${JSON.stringify(params)}`, () => buildKind(kind, params));
    return { ...r, ms: performance.now() - t0 };
  },
}, ready);
