import * as THREE from "three";
import { toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";
import { strToU8, zipSync } from "fflate";
import { addAreas, addSlider, addToggle, connectWorker, createGenerator, esc, toGeometry } from "3d-generator";
import { writeSTL } from "3d-generator/stl";
import { gridOf } from "./base.js";
import { KINDS } from "./kinds.js";
import { changes, findPlace, formatItems, free, itemName, itemSettings, parseItems } from "./layout.js";
import { createPicker } from "./picker.js";
import { createPlan } from "./plan.js";
import { arrange, printMesh } from "./print.js";
import { build3MF } from "./threemf.js";
import { BED, mm, outerSize, plural } from "./spec.js";
import { version } from "../package.json";

const call = connectWorker(new Worker(new URL("./worker.js", import.meta.url), { type: "module" }));
const STORE = "gridfinity-generator";
let app, last = null; // last = { kind, P, r }

// ------------------------------------------------------------ 3D view
const material = (color, more = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0, ...more });
const MATS = {
  box: material(0xd9661a), round: material(0x2f8f83), cells: material(0x4a7fb5), plate: material(0x8d8d92, { roughness: 0.75 }),
  key: material(0xe0b020), lid: material(0xf0c9a8), extra: material(0xe9d8c5), objects: material(0xb9bcc2, { roughness: 0.35, metalness: 0.35 }),
};
const picked = Object.fromEntries(["box", "round", "cells"].map((k) => [k, material(MATS[k].color, { emissive: MATS[k].color, emissiveIntensity: 0.55 })]));
const root = new THREE.Group(), drawer = new THREE.Group();
const lineMat = new THREE.LineBasicMaterial({ transparent: true, opacity: 0.7 });
const view = { objects: true, plate: true, drawer: true, print: false, apart: 0 };
const options = {}; // their inputs in the corner of the view
const UP = { plate: 0, key: -0.35, box: 1, extra: 2.2, objects: 2.2, lid: 3.4 }; // order when taken apart

const outlineBox = (x, y, z, cx, cy, cz) => {
  const box = new THREE.BoxGeometry(x, y, z), lines = new THREE.LineSegments(new THREE.EdgesGeometry(box), lineMat);
  box.dispose();
  lines.position.set(cx, cy, cz);
  return lines;
};
function clear(group) {
  const seen = new Set();
  group.traverse((o) => o.geometry && seen.add(o.geometry));
  for (const g of seen) g.dispose();
  group.clear();
}
const geometry = (m) => {
  const g = toGeometry(m), sharp = toCreasedNormals(g, 0.6);
  g.dispose();
  return sharp;
};

/** Puts the parts into a group the way they are used; matOf(part, item) → material. */
function assemble(group, parts, matOf) {
  for (const p of parts) {
    const g = geometry(p.mesh);
    p.places.forEach(([x, y, z, turn = 0], k) => {
      const m = new THREE.Mesh(g, matOf(p, p.items?.[k]));
      m.position.set(x, y, z);
      m.rotation.z = turn * Math.PI / 180;
      m.userData = { role: p.role, z, item: p.items?.[k] ?? -1 };
      group.add(m);
    });
  }
}
/** Material of a part; kindOf(item) → kind of a box in a drawer. */
const materialOf = (kind, kindOf) => (p, item) => (p.role !== "box" ? MATS[p.role] : MATS[kind === "layout" ? kindOf(item) : kind]) ?? MATS.box;

/** The parts in use, or lying on the print beds. */
function show() {
  clear(root);
  clear(drawer);
  if (!last) return;
  const { kind, P, r } = last, base = kind === "base", whole = kind === "layout";
  const has = { objects: r.parts.some((p) => p.role === "objects"), plate: whole && !!P.plate, drawer: whole || (base && !!P.drawer), apart: r.parts.length > 1 };
  for (const [k, input] of Object.entries(options)) input.parentElement.hidden = !has[k] || view.print;
  const matOf = materialOf(kind, (item) => plan.item(item)?.kind);
  if (view.print) {
    const { printed, meshes, plan: beds, bed } = printPlan(last);
    printed.forEach((p, i) => {
      const g = geometry(meshes[i]);
      beds.places[i].forEach(([x, y], k) => {
        const m = new THREE.Mesh(g, matOf(p, p.items?.[k]));
        m.position.set(x, y, 0);
        root.add(m);
      });
    });
    for (const [x, y] of beds.beds) drawer.add(outlineBox(bed.x, bed.y, 0.01, x + bed.x / 2, y + bed.y / 2, 0));
    drawer.visible = true;
    return;
  }
  assemble(root, r.parts, matOf);
  if (has.drawer) {
    const h = P.dh || 40, full = gridOf(P); // the origin is the middle of the cells
    drawer.add(outlineBox(P.dw, P.dd, h, (full.r - full.l) / 2, (full.b - full.f) / 2, h / 2));
  }
  sync();
}
/** Applies the options in the corner of the view without building again. */
function sync() {
  if (view.print) return;
  for (const m of root.children) {
    const { role, z, item } = m.userData;
    m.visible = role === "objects" ? view.objects : role === "plate" || role === "key" ? view.plate || last.kind === "base" : true;
    m.position.z = z + view.apart * 45 * UP[role];
    if (role === "box" && last.kind === "layout") {
      const k = plan.item(item)?.kind ?? "box";
      m.material = item === plan.selected ? picked[k] : MATS[k];
    }
  }
  drawer.visible = view.drawer;
}

function setup({ page, viewer, refresh }) {
  viewer.scene.add(root, drawer);
  viewer.onScheme((dark) => lineMat.color.set(dark ? 0x9a9aa2 : 0x77736a));
  options.objects = addToggle(page.toggles, "Show objects", true, (on) => { view.objects = on; sync(); });
  options.plate = addToggle(page.toggles, "Show base plate", true, (on) => { view.plate = on; sync(); });
  options.drawer = addToggle(page.toggles, "Show drawer", true, (on) => { view.drawer = on; sync(); });
  addToggle(page.toggles, "Print layout", false, (on) => {
    view.print = on;
    show();
    viewer.frame(on ? drawer : root);
  });
  options.apart = addSlider(page.toggles, "Take apart", 0, (v) => { view.apart = v; sync(); });

  // the form is made anew for each kind and each preset
  let part = "box"; // the single part shown last
  const showArea = addAreas(page.form, [
    { label: "Single part", onClick: () => app.form.open(part) },
    { label: "Drawer planner", onClick: () => app.form.open("layout") },
  ]);
  const arrange = () => {
    const { kind } = app.form, own = page.form.querySelector("fieldset:has(> .to-drawer)");
    if (kind !== "layout") part = kind;
    page.form.dataset.kind = kind;
    showArea(kind === "layout" ? 1 : 0);
    // buttons for the drawer: below everything, but at the top for a box that came from there
    if (own && !own.classList.contains("own")) {
      own.classList.add("own");
      if (editing < 0) page.form.append(own); else page.form.prepend(own);
    }
    const select = page.form.querySelector("#presets");
    if (select) attachPicker(select, (v) => (v === "" ? null : { kind, P: { ...KINDS[kind].defaults, ...KINDS[kind].presets[v].values } }));
  };
  arrange();
  new MutationObserver(arrange).observe(page.form, { childList: true });
  let known = !!location.hash;
  try { known ||= !!localStorage.getItem(STORE); } catch { /* no storage */ }
  if (!known) app.form.open("box"); // the first visit starts with a single box

  // a click on a box in the drawer selects it in the plan
  const ray = new THREE.Raycaster(), dom = viewer.renderer.domElement;
  let start = null;
  dom.addEventListener("pointerdown", (e) => { start = [e.clientX, e.clientY]; });
  dom.addEventListener("pointerup", (e) => {
    if (!start || Math.hypot(e.clientX - start[0], e.clientY - start[1]) > 4 || last?.kind !== "layout" || app.form.kind !== "layout" || view.print) return;
    const b = dom.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(2 * (e.clientX - b.left) / b.width - 1, 1 - 2 * (e.clientY - b.top) / b.height), viewer.camera);
    const hit = ray.intersectObjects(root.children.filter((m) => m.visible))[0];
    plan.select(hit?.object.userData.item ?? -1);
  });
}

// ------------------------------------------------------------ pictures of the samples
const pictures = new Map(); // by design, for as long as the page is open
let studio = null; // small second 3D view, made for the first picture

function createStudio() {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setSize(560, 420, false); // twice the size it is shown at
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 4 / 3, 1, 10000);
  camera.up.set(0, 0, 1);
  const light = (strength, x, y, z) => {
    const l = new THREE.DirectionalLight(0xffffff, strength);
    l.position.set(x, y, z);
    return l;
  };
  scene.add(new THREE.HemisphereLight(0xffffff, 0x777777, 1.6), light(1.8, 150, -250, 300), light(0.6, -200, 100, 100)); // as in the 3D view
  return (object) => {
    scene.add(object);
    object.updateMatrixWorld(true);
    const { center, radius } = new THREE.Box3().setFromObject(object).getBoundingSphere(new THREE.Sphere());
    camera.position.set(0.5, -1, 0.85).setLength(radius * 3.5).add(center);
    camera.lookAt(center);
    renderer.render(scene, camera);
    scene.remove(object);
    return renderer.domElement.toDataURL();
  };
}

/** Picture and key facts of a design: { image, lines, warnings }. */
async function draw({ kind, P }) {
  const key = `${kind} ${JSON.stringify(P)}`;
  if (pictures.has(key)) return pictures.get(key);
  const r = await call({ type: "build", kind, params: P });
  studio ??= createStudio();
  const items = kind === "layout" ? parseItems(P.items) : [], group = new THREE.Group();
  assemble(group, r.parts, materialOf(kind, (i) => items[i]?.kind));
  const picture = { image: studio(group), lines: facts({ kind, P, r }), warnings: r.warnings };
  clear(group);
  pictures.set(key, picture);
  return picture;
}
const attachPicker = createPicker(draw);

// ------------------------------------------------------------ drawer plan and single boxes
let editing = -1; // item of the drawer that is open as a single box
const plan = createPlan({
  attachPicker,
  onSelect: () => last && sync(),
  onEdit: (i) => {
    const it = plan.item(i);
    editing = i;
    app.form.open(it.kind, itemSettings(it));
  },
});

/** Row below a single design that puts it into the drawer. */
function toDrawer(p, _value, _onChange, kind) {
  const row = document.createElement("div");
  row.className = "row to-drawer";
  const note = document.createElement("div");
  note.className = "hint";
  note.setAttribute("role", "status");
  const items = () => parseItems(app.form.valuesOf("layout").items);
  const make = () => {
    const P = app.form.params(), size = P.fit === 0 && last?.kind === kind ? last.r.info : P;
    return { w: size.w, d: size.d, kind, values: changes(kind, P) };
  };
  const open = (list, i) => {
    editing = -1;
    app.form.open("layout", { ...app.form.valuesOf("layout"), items: formatItems(list) });
    plan.select(i);
  };
  const button = (text, primary, onClick) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = text;
    if (primary) b.className = "primary";
    b.addEventListener("click", onClick);
    row.append(b);
  };
  const place = (list, it, at = null) => {
    const g = gridOf(app.form.valuesOf("layout"));
    if (at && free({ ...it, ...at }, list, g.nx, g.ny)) return { ...it, ...at };
    const found = findPlace(list, g.nx, g.ny, it.w, it.d, kind !== "box");
    if (!found) note.textContent = `No free place for ${it.w} × ${it.d} cells in the drawer`;
    return found && { ...it, ...found };
  };
  const old = editing < 0 ? null : items()[editing]; // (the form does not exist yet when the page opens)
  if (old?.kind === kind) {
    const text = document.createElement("div");
    text.textContent = "You are editing a box of the drawer.";
    row.append(text);
    button("Update it in the drawer", true, () => {
      const list = items(), rest = list.filter((_, i) => i !== editing), it = place(rest, make(), { x: old.x, y: old.y });
      if (it) { list[editing] = it; open(list, editing); }
    });
    button("Back without changes", false, () => open(items(), editing));
  } else {
    editing = -1;
    button("Add to the drawer", false, () => {
      const list = items(), it = place(list, make());
      if (it) open([...list, it], list.length);
    });
  }
  row.append(note);
  return { row, get: () => 0, set: () => {} };
}
const TO_DRAWER = { group: "Whole drawer", main: true, key: "to_drawer", label: "Whole drawer", type: "to_drawer", value: 0 };
const withDrawer = (k) => ({ ...KINDS[k], params: [...KINDS[k].params, TO_DRAWER], defaults: { ...KINDS[k].defaults, to_drawer: 0 } });
const kinds = { layout: KINDS.layout, box: withDrawer("box"), round: withDrawer("round"), cells: withDrawer("cells"), base: KINDS.base };

// ------------------------------------------------------------ build
async function build({ kind, P }) {
  const { to_drawer: _, ...params } = P;
  if (kind === "layout" && !location.hash) history.replaceState(null, "", "#kind=layout"); // a link without anything opens a box
  const r = await call({ type: "build", kind, params });
  last = { kind, P: params, r };
  show();
  const p = printPlan(last);
  const warnings = [...r.warnings, ...p.plan.tooBig.map((i) => `${p.printed[i].name} is bigger than the print bed`)];
  return { model: view.print ? drawer : root, warnings, message: `Built in ${(r.ms / 1000).toFixed(1)} s`, summary: summary(last, p), r: last };
}

const weigh = (parts) => Math.round(parts.reduce((a, p) => a + p.mesh.grams * p.places.length, 0));
/** What is printed and how it lies on the beds; made once per build. */
function printPlan(build) {
  if (build.print) return build.print;
  const { P, r } = build, printed = r.parts.filter((p) => p.role !== "objects"), meshes = printed.map(printMesh);
  const bed = P.bed_x ? { x: P.bed_x, y: P.bed_y } : BED;
  return (build.print = { printed, meshes, bed, plan: arrange(meshes.map((m) => m.size), printed.map((p) => p.places.length), bed) });
}

/** What a design is, in short lines of HTML. */
function facts({ kind, P, r }) {
  const i = r.info, lines = [], strong = (t) => `<strong>${esc(t)}</strong>`;
  if (kind === "layout") {
    lines.push(`Grid ${strong(`${i.nx} × ${i.ny}`)} cells with ${strong(plural(i.boxes, "box", "boxes"))}, ${i.free ? `${plural(i.free, "cell")} free` : "no cell free"}.`);
    if (i.boxes) lines.push(`Highest point ${strong(`${mm(i.highest)} mm`)}${P.dh ? ` of ${mm(P.dh)} mm` : ""}.`);
    if (i.held.length) lines.push(`Holds ${esc(i.held.join("; "))}.`);
  } else if (kind === "base") {
    lines.push(`${strong(`${i.nx} × ${i.ny}`)} cells, ${strong(`${mm(i.W)} × ${mm(i.D)} × ${mm(i.top)} mm`)}${i.pieces > 1 ? ` in ${i.pieces} pieces` : ""}.`);
  } else {
    const w = i.w ?? P.w, d = i.d ?? P.d;
    lines.push(`${strong(`${w} × ${d}`)} cells, ${strong(`${mm(outerSize(w))} × ${mm(outerSize(d))} × ${mm(i.top)} mm`)}.`);
    if (i.what) lines.push(`Holds ${esc(i.what)}.`);
    else if (P.sep === 3) lines.push(`${plural(i.slots, "slot")} for separators, ${mm(i.inner)} mm high inside.`);
    else lines.push(i.rooms > 1 ? `${plural(i.rooms, "compartment")}, the first ${mm(i.room.x1 - i.room.x0)} × ${mm(i.room.y1 - i.room.y0)} × ${mm(i.inner)} mm.` : `Inside ${mm(i.room.x1 - i.room.x0)} × ${mm(i.room.y1 - i.room.y0)} × ${mm(i.inner)} mm.`);
  }
  return lines;
}
function summary(build, { printed, plan: beds }) {
  const lines = facts(build);
  if (printed.length) lines.push(`About ${weigh(printed)} g of PLA on ${plural(beds.beds.length, "print bed")}.`);
  return lines.join("<br>");
}

// ------------------------------------------------------------ downloads
const stl = (build, i) => writeSTL("Gridfinity Generator", [printPlan(build).meshes[i]]);

function partsList({ kind, P, r }, printed) {
  const out = ["Gridfinity Generator: parts to print", location.href, ""];
  printed.forEach((p) => out.push(`${String(p.places.length).padStart(3)} x ${p.file}.stl  (${p.name})`));
  if (kind === "layout") {
    out.push("", `Drawer ${mm(P.dw)} x ${mm(P.dd)} mm, ${r.info.nx} x ${r.info.ny} cells; column and row count from the front left`, "");
    for (const it of parseItems(P.items)) out.push(`column ${it.x + 1}, row ${it.y + 1}: ${itemName(it)}`);
  }
  return out.join("\n") + "\n";
}

function exports({ kind, P, result }) {
  if (!result) return [];
  const b = result.r, { printed, meshes, plan: beds } = printPlan(b);
  if (!printed.length) return [];
  const base = `gridfinity_${kind === "layout" ? `drawer_${b.r.info.nx}x${b.r.info.ny}` : kind === "base" ? `baseplate_${b.r.info.nx}x${b.r.info.ny}` : printed[0].file}`;
  const n = printed.reduce((a, p) => a + p.places.length, 0);
  const all = { label: `${n > 1 ? `All ${n} parts` : "Print file"} (.3mf)`, primary: true, file: `${base}.3mf`,
    make: () => build3MF(printed.map((p, i) => ({ name: p.name, ...meshes[i], places: beds.places[i] }))) };
  if (printed.length > 4) {
    return [all, { label: "All as STL (.zip)", file: `${base}_stl.zip`, make: () => zipSync({
      ...Object.fromEntries(printed.map((p, i) => [`${p.file}${p.places.length > 1 ? `_print_${p.places.length}x` : ""}.stl`, new Uint8Array(stl(b, i))])),
      "parts.txt": strToU8(partsList(b, printed)),
    }) }, { label: "Parts list (.txt)", file: `${base}_parts.txt`, make: () => partsList(b, printed) }];
  }
  return [all, ...printed.map((p, i) => ({ label: `${{ box: "Box", plate: "Plate", lid: "Lid", extra: "Separator", key: "Key" }[p.role]}${printed.filter((q) => q.role === p.role).length > 1 ? ` ${i + 1}` : ""} (.stl)`,
    file: `gridfinity_${p.file}.stl`, make: () => stl(b, i) }))];
}

const link = (href, text) => `<a href="${href}" target="_blank" rel="noopener">${text}</a>`;
createGenerator({
  page: {
    title: "Gridfinity Generator",
    sub: "Design a single part or plan a whole drawer. All values in mm.",
    repo: "gridfinity-generator",
    version,
    credits: `Gridfinity was invented by ${link("https://www.youtube.com/watch?v=ra_9zU-mnl8", "Zack Freedman")} · ${link("https://gridfinity.xyz/specification/", "Specification")}`,
  },
  store: STORE,
  kinds,
  types: { items: (...args) => { editing = -1; return plan.editor(...args); }, to_drawer: toDrawer },
  view: { grid: 840 },
  setup(a) { app = a; setup(a); },
  build, exports,
});
