// Samples to choose from. Each one lists only what differs from the defaults of its kind.
import { formatItems } from "./layout.js";

const box = [
  { name: "Two compartments", values: {} },
  { name: "Open box", values: { sep: 0, w: 1, d: 1 } },
  { name: "Small parts, 3 × 2 with scoops", values: { w: 3, div_x: 3, div_y: 2, h: 4 } },
  { name: "Screws, labelled", values: { w: 3, d: 1, h: 6, div_x: 3, label: 1, labels: "M3, M4, M5" } },
  { name: "Nuts and washers, 8 labels", values: { w: 4, d: 2, h: 5, div_x: 4, div_y: 2, label: 2, labels: "M3, M4, M5, M6, 3, 4, 5, 6", scoop: 8 } },
  { name: "Electronics, 5 × 4 tiny compartments", values: { w: 3, d: 2, h: 3, div_x: 5, div_y: 4, scoop: 6 } },
  { name: "One long side, three small", values: { sep: 2, columns: "2:1;1:3", w: 3, scoop: 6 } },
  { name: "Pens and rulers", values: { w: 2, d: 5, h: 5, sep: 2, columns: "2:1;1:2", scoop: 0 } },
  { name: "Loose separators to slide in", values: { w: 3, d: 2, sep: 3, loose: 3 } },
  { name: "Small box with lid", values: { w: 2, d: 1, h: 4, lid: 1, lid_text: "Fuses", scoop: 6 } },
  { name: "Travel box with stackable lid", values: { w: 2, d: 2, h: 5, div_y: 2, lid: 2 } },
  { name: "Honeycomb basket", values: { w: 2, d: 2, h: 9, sep: 0, scoop: 0, comb: 1 } },
  { name: "Light box, hollow feet", values: { w: 2, d: 2, h: 5, sep: 0, scoop: 0, lite: 1 } },
];
const EURO = "2 Euro:25.75:55:1;1 Euro:23.25:55:1;50 ct:24.25:55:1;20 ct:22.25:55:1;10 ct:19.75:55:1;5 ct:21.25:55:1;2 ct:18.75:55:1;1 ct:16.25:55:1";
const roundObjects = [
  { name: "Six bottles, 25 mm", values: {} },
  { name: "Paint bottles in steps", values: { dia: 26, len: 80, fit: 1, w: 3, d: 3, rise: 10 } },
  { name: "Socket wrench set", values: { same: 0, hold: 45 } },
  { name: "Router bits, 8 mm shank", values: { dia: 8, len: 32, hold: 80, gap: 14, count: 8, stagger: 0 } },
  { name: "Small mills and drills, 1/8 inch", values: { dia: 3.2, len: 38, hold: 50, gap: 4, count: 20, clear: 0.3 } },
  { name: "Glue sticks, lying", values: { lying: 1, dia: 27, len: 95, count: 3, hold: 45 } },
  { name: "Pens, lying", values: { lying: 1, dia: 12, len: 145, count: 6, hold: 45, gap: 1.2 } },
  { name: "Euro coins, one trough each", values: { lying: 1, same: 0, objects: EURO, hold: 50, clear: 1 } },
  { name: "Spice jars", values: { dia: 44, len: 95, count: 6, hold: 25, clear: 1 } },
  { name: "Tealights", values: { dia: 38, len: 16, count: 4, hold: 60, clear: 1 } },
  { name: "Tape rolls, high walls", values: { dia: 60, len: 25, count: 2, hold: 40, clear: 1, enclose: 1, lip: 1 } },
];
const cells = [
  { name: "12 × AA", values: {} },
  { name: "AAA, box filled", values: { cell: 2, fit: 1, w: 2, d: 1 } },
  { name: "Household mix", values: { same: 0 } },
  { name: "18650 cells", values: { cell: 7, count: 8 } },
  { name: "Button cells", values: { same: 0, cells: "11:6;12:4;14:2;15:4", hold: 50 } },
  { name: "Memory cards and USB sticks", values: { same: 0, cells: "16:6;17:6;18:3", hold: 50 } },
  { name: "Hex bits", values: { cell: 20, count: 20, gap: 3, hold: 50, clear: 0.4 } },
  { name: "AA, stackable with high walls", values: { fit: 1, w: 2, d: 2, enclose: 1, lip: 1 } },
];
const base = [
  { name: "4 × 3 frame", values: {} },
  { name: "With magnets", values: { style: 2 } },
  { name: "To screw down", values: { style: 3 } },
  { name: "Desk drawer, 330 × 240 mm", values: { drawer: 1 } },
  { name: "Workbench, 10 × 6, split", values: { nx: 10, ny: 6 } },
  { name: "Kitchen drawer, 500 × 450 mm", values: { drawer: 1, dw: 500, dd: 450 } },
];

export const SAMPLES = { box, round: roundObjects, cells };
const sample = (kind, name) => {
  const s = SAMPLES[kind].find((x) => x.name === name);
  if (!s) throw new Error(`no sample "${name}"`);
  return s.values;
};
// x, y, w, d, kind, sample, more settings
const items = (list) => formatItems(list.map(([x, y, w, d, kind, name, more = {}]) => ({ x, y, w, d, kind, values: { ...sample(kind, name), ...more } })));

const WORKSHOP = items([
  [0, 4, 3, 2, "box", "Small parts, 3 × 2 with scoops"],
  [3, 5, 3, 1, "box", "Screws, labelled"],
  [6, 4, 2, 2, "cells", "Household mix", { cells: "1:4;2:4;5:1;11:3" }],
  [3, 4, 3, 1, "cells", "Hex bits"],
  [0, 1, 2, 3, "round", "Socket wrench set", { objects: "Socket:28:35:2;Socket:22:32:3;Socket:17:28:4;Socket:13:25:5" }],
  [2, 2, 3, 2, "box", "One long side, three small"],
  [5, 2, 1, 2, "round", "Router bits, 8 mm shank"],
  [6, 2, 2, 2, "box", "Loose separators to slide in"],
  [2, 0, 4, 2, "round", "Pens, lying", { hold: 45, objects: "", len: 72 }],
  [6, 0, 2, 2, "box", "Small box with lid", { h: 6, lid_text: "Spare parts" }],
  [0, 0, 2, 1, "box", "Open box", { h: 4 }],
]);
const layout = [
  { name: "Workshop drawer", values: {} },
  { name: "Battery drawer", values: { dw: 300, dd: 215, items: items([
    [0, 3, 3, 2, "cells", "12 × AA"], [3, 3, 2, 2, "cells", "AAA, box filled"], [5, 3, 2, 2, "cells", "18650 cells"],
    [0, 1, 3, 2, "cells", "Household mix", { cells: "3:4;4:2;5:1" }], [3, 2, 2, 1, "cells", "Button cells"], [3, 1, 2, 1, "cells", "Memory cards and USB sticks"],
    [5, 1, 2, 2, "box", "Open box", { h: 6 }], [0, 0, 4, 1, "box", "Screws, labelled", { labels: "Chargers, Cables, Empty" }], [4, 0, 3, 1, "box", "Two compartments"]]) } },
  { name: "Desk drawer", values: { dw: 390, dd: 300, dh: 60, items: items([
    [0, 0, 2, 5, "box", "Pens and rulers"], [6, 4, 3, 3, "round", "Euro coins, one trough each"], [0, 5, 2, 2, "cells", "Memory cards and USB sticks"],
    [2, 1, 2, 4, "round", "Pens, lying"], [2, 5, 4, 2, "box", "Nuts and washers, 8 labels", { labels: "Clips, Pins, Stamps, Tape, Ink, Leads, Keys, Misc" }], [4, 3, 2, 2, "box", "Small parts, 3 × 2 with scoops", { div_x: 2 }], [4, 1, 2, 2, "box", "Loose separators to slide in", { h: 5 }],
    [6, 2, 3, 2, "box", "One long side, three small", { h: 5 }], [6, 0, 3, 2, "box", "Open box", { h: 5 }], [2, 0, 4, 1, "box", "Open box", { h: 3 }]]) } },
  { name: "Electronics drawer", values: { dw: 345, dd: 260, dh: 65, items: items([
    [0, 4, 4, 2, "box", "Nuts and washers, 8 labels", { labels: "100, 220, 1k, 4k7, 10k, 47k, 100k, 1M" }], [4, 4, 4, 2, "box", "Nuts and washers, 8 labels", { labels: "100n, 1u, 10u, 100u, LED, 1N4148, BC547, 555" }],
    [0, 2, 3, 2, "box", "Electronics, 5 × 4 tiny compartments"], [3, 2, 3, 2, "box", "Electronics, 5 × 4 tiny compartments"], [6, 2, 2, 2, "cells", "Household mix", { cells: "2:4;5:1;11:4;15:2" }],
    [0, 0, 4, 2, "box", "Loose separators to slide in"], [4, 0, 2, 2, "round", "Small mills and drills, 1/8 inch"], [6, 0, 2, 2, "box", "Light box, hollow feet"]]) } },
  { name: "Workbench with magnets", values: { dw: 258, dd: 174, dh: 0, style: 2, magnets: 1, items: items([
    [0, 2, 3, 2, "round", "Paint bottles in steps", { rise: 10, len: 70 }], [3, 3, 3, 1, "cells", "Hex bits"], [3, 2, 1, 1, "round", "Router bits, 8 mm shank"], [4, 2, 2, 1, "box", "Two compartments"],
    [0, 0, 2, 2, "box", "Honeycomb basket"], [2, 0, 2, 2, "round", "Tape rolls, high walls"], [4, 0, 2, 2, "box", "Travel box with stackable lid"]]) } },
  { name: "Empty drawer", values: { items: "" } },
];
export const DEFAULT_ITEMS = WORKSHOP;
export const PRESETS = { layout, box, round: roundObjects, cells, base };
