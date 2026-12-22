// Everything the page can make: settings, samples and the function that builds it.
import { BASE_PARAMS, buildBase } from "./base.js";
import { DESIGNS, LAYOUT_PARAMS, buildLayout, uniqueFiles } from "./layout.js";
import { DEFAULT_ITEMS, PRESETS } from "./presets.js";

const defaults = (params) => Object.fromEntries(params.map((p) => [p.key, p.value]));
export const KINDS = {
  layout: { label: "Whole drawer", params: LAYOUT_PARAMS, defaults: { ...defaults(LAYOUT_PARAMS), items: DEFAULT_ITEMS }, presets: PRESETS.layout, build: buildLayout },
  box: { ...DESIGNS.box, presets: PRESETS.box },
  round: { ...DESIGNS.round, presets: PRESETS.round },
  cells: { ...DESIGNS.cells, presets: PRESETS.cells },
  base: { label: "Base plate", params: BASE_PARAMS, defaults: defaults(BASE_PARAMS), presets: PRESETS.base, build: buildBase },
};
/** { parts: [{ name, file, role, mesh, pose, places, items? }], warnings, info } */
export function buildKind(kind, P, cached) {
  const r = KINDS[kind].build(P, cached);
  return { ...r, parts: uniqueFiles(r.parts) };
}
