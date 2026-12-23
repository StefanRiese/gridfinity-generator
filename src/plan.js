// Editor for the boxes in a drawer: a plan of the grid, seen from above, front at the bottom.
import { gridOf } from "./base.js";
import { DESIGNS, changes, fillFree, findPlace, formatItems, free, freeCells, inside, itemName, itemSettings, parseItems } from "./layout.js";
import { SAMPLES } from "./presets.js";
import { CELLS } from "./holder.js";

const NEW = { kind: "box", values: changes("box", SAMPLES.box[1].values) };
const same = (a, b) => JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort());
const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
};
const button = (text, onClick, title) => {
  const b = el("button", "", text);
  b.type = "button";
  if (title) b.title = title;
  b.addEventListener("click", onClick);
  return b;
};

/** Short text on a box in the plan. */
function caption(it) {
  const S = itemSettings(it);
  if (it.kind === "cells") return S.same ? CELLS[S.cell]?.label ?? "" : "Mix";
  if (it.kind === "round") return S.same ? `Ø ${S.dia}` : "Ø mix";
  return `${S.h}`;
}

/**
 * plan = createPlan({ attachPicker, onSelect(index), onEdit(index) }); plan.editor is a setting type for the form.
 * attachPicker adds pictures to a list of samples, see createPicker.
 */
export function createPlan({ attachPicker, onSelect, onEdit }) {
  let items = [], selected = -1, nx = 1, ny = 1, brush = NEW;
  let view = null; // elements of the row that is shown

  function editor(p, value, onChange) {
    const row = el("div", "row items"), plan = el("div", "plan"), tools = el("div", "plan-tools");
    plan.setAttribute("role", "group");
    plan.setAttribute("aria-label", "Plan of the drawer, seen from above, front at the bottom");
    row.append(plan, tools);
    items = parseItems(value);
    selected = -1;
    view = { plan, tools, onChange };
    plan.addEventListener("pointerdown", down);
    plan.addEventListener("keydown", keys);
    return {
      row, get: () => formatItems(items),
      set: (v) => { items = parseItems(v); select(-1); },
      context: (P) => {
        const g = gridOf(P);
        if (g.nx === nx && g.ny === ny && plan.childElementCount) return;
        ({ nx, ny } = g);
        render();
      },
    };
  }

  const commit = () => { render(); view.onChange(); };
  function select(i, focus = false) {
    selected = items[i] ? i : -1;
    render();
    onSelect(selected);
    if (focus && selected >= 0) view.plan.querySelector(`[data-i="${selected}"]`)?.focus();
  }

  // ---------------------------------------------------------- drawing
  const put = (e, { x, y, w, d }) => {
    e.style.left = `${100 * x / nx}%`;
    e.style.bottom = `${100 * y / ny}%`;
    e.style.width = `${100 * w / nx}%`;
    e.style.height = `${100 * d / ny}%`;
  };
  function render() {
    const { plan } = view;
    const cell = Math.min(44, 316 / nx, 360 / ny);
    plan.style.width = `${cell * nx}px`;
    plan.style.height = `${cell * ny}px`;
    plan.style.backgroundSize = `${100 / nx}% ${100 / ny}%`;
    plan.style.backgroundSize = `${cell}px ${cell}px`;
    const had = plan.contains(document.activeElement) && document.activeElement.dataset.i;
    plan.replaceChildren(...items.map((it, i) => {
      const e = el("div", `item ${it.kind}`);
      e.dataset.i = i;
      e.tabIndex = 0;
      e.setAttribute("role", "button");
      e.setAttribute("aria-pressed", i === selected);
      e.setAttribute("aria-label", `${itemName(it)}, column ${it.x + 1}, row ${it.y + 1}`);
      e.classList.toggle("bad", !free(it, items, nx, ny, it));
      e.title = itemName(it);
      const inner = el("span", "", caption(it));
      e.append(inner);
      if (i === selected) e.append(el("i", "grip"));
      put(e, it);
      return e;
    }));
    if (had) plan.querySelector(`[data-i="${had}"]`)?.focus();
    tools();
  }

  /** Sample chooser; a design that is no sample shows as its own entry. With `it`, the pictures have the size of that box. */
  function chooser(kind, values, onPick, it = null) {
    const sel = el("select");
    const own = changes(kind, values);
    let found = false;
    for (const [k, list] of Object.entries(SAMPLES)) {
      const g = el("optgroup");
      g.label = { box: "Boxes", round: "Round objects", cells: "Batteries & co" }[k];
      list.forEach((s, i) => {
        const o = el("option", "", s.name);
        o.value = `${k}:${i}`;
        if (!found && k === kind && same(own, changes(k, s.values))) o.selected = found = true;
        g.append(o);
      });
      sel.append(g);
    }
    if (!found) {
      const o = el("option", "", `Own design (${DESIGNS[kind].label.toLowerCase()})`);
      o.value = "";
      o.selected = true;
      sel.prepend(o);
    }
    attachPicker(sel, (v) => {
      const [k, i] = v ? v.split(":") : [kind], own = v ? SAMPLES[k][Number(i)].values : values;
      return { kind: k, P: it ? itemSettings({ ...it, kind: k, values: changes(k, own) }) : { ...DESIGNS[k].defaults, ...own } };
    });
    sel.addEventListener("change", () => {
      if (!sel.value) return;
      const [k, i] = sel.value.split(":");
      onPick({ kind: k, values: changes(k, SAMPLES[k][Number(i)].values) });
    });
    return sel;
  }
  const line = (text, control) => {
    const l = el("label", "plan-line");
    l.append(el("span", "", text), control);
    return l;
  };

  function tools() {
    const { tools: box } = view, it = items[selected], bar = el("div", "plan-bar"), out = [];
    if (it) {
      out.push(el("strong", "", itemName(it)));
      out.push(line("Content", chooser(it.kind, it.values, (s) => { Object.assign(it, s); brush = s; commit(); }, it)));
      if (it.kind === "box") {
        const n = el("input");
        Object.assign(n, { type: "number", min: 2, max: 24, step: 1, value: itemSettings(it).h });
        n.addEventListener("change", () => {
          const h = Math.min(24, Math.max(2, Math.round(Number(n.value)) || 6));
          it.values = changes("box", { ...it.values, h });
          commit();
        });
        out.push(line("Height (× 7)", n));
      }
      bar.append(button("Edit…", () => onEdit(selected), "Open it with all its settings"), button("Turn", turn, "Swap width and depth"),
        button("Copy", copy), button("Remove", remove, "Delete key"));
    } else {
      out.push(line("New boxes", chooser(brush.kind, brush.values, (s) => { brush = s; })));
      out.push(el("div", "hint", "Drag over free cells to add a box. Drag a box to move it, its corner to resize it. Click it to change it."));
      const left = freeCells(items, nx, ny);
      const fill = button(left ? `Fill ${left} free cell${left > 1 ? "s" : ""}` : "Drawer is full", () => { items = fillFree(items, nx, ny, brush.kind === "box" ? brush.values : NEW.values); commit(); });
      fill.disabled = !left;
      const clear = button("Clear", () => { items = []; select(-1); view.onChange(); });
      clear.disabled = !items.length;
      bar.append(fill, clear);
    }
    out.push(bar);
    box.replaceChildren(...out);
  }

  // ---------------------------------------------------------- actions
  function remove() {
    items.splice(selected, 1);
    select(-1);
    view.onChange();
  }
  function copy() {
    const it = items[selected], at = findPlace(items, nx, ny, it.w, it.d, true);
    if (!at) return note("No free place for a copy");
    items.push({ ...it, ...at, values: { ...it.values } });
    select(items.length - 1);
    view.onChange();
  }
  function turn() {
    const it = items[selected], rest = items.filter((b) => b !== it);
    const t = { x: it.x, y: it.y, w: it.d, d: it.w };
    const at = free(t, rest, nx, ny) ? t : findPlace(rest, nx, ny, t.w, t.d);
    if (!at) return note("No room to turn it");
    Object.assign(it, at);
    if (it.kind === "box") {
      const S = itemSettings(it);
      if (S.sep === 1) it.values = changes("box", { ...it.values, div_x: S.div_y, div_y: S.div_x });
    }
    commit();
  }
  function note(text) {
    view.tools.querySelector(".plan-note")?.remove();
    const n = el("div", "hint plan-note", text);
    n.setAttribute("role", "status");
    view.tools.append(n);
  }

  function keys(e) {
    const i = Number(e.target.dataset.i), it = items[i];
    if (!it) return;
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); select(i, true); return; }
    if (e.key === "Escape") { select(-1); return; }
    if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); selected = i; remove(); return; }
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
    if (!step) return;
    e.preventDefault();
    const to = e.shiftKey ? { ...it, w: it.w + step[0], d: it.d - step[1], y: it.y + step[1] } : { ...it, x: it.x + step[0], y: it.y + step[1] };
    if (to.w < 1 || to.d < 1 || to.w > 8 || to.d > 8 || !free(to, items, nx, ny, it)) return;
    Object.assign(it, { x: to.x, y: to.y, w: to.w, d: to.d });
    commit();
  }

  // drag: on free cells a new box, on a box its place, on the grip its size
  function down(e) {
    if (e.button) return;
    const { plan } = view, r = plan.getBoundingClientRect();
    const at = (ev) => [
      Math.min(nx - 1, Math.max(0, Math.floor((ev.clientX - r.left) / r.width * nx))),
      Math.min(ny - 1, Math.max(0, Math.floor((r.bottom - ev.clientY) / r.height * ny))),
    ];
    const [cx, cy] = at(e), hit = e.target.closest(".item"), grip = e.target.classList.contains("grip");
    const i = hit ? Number(hit.dataset.i) : -1, it = items[i];
    e.preventDefault();
    let box = null, moved = false, shape;
    if (it) shape = hit;
    else {
      shape = el("div", `item new ${brush.kind}`);
      plan.append(shape);
    }
    const drag = (ev) => {
      const [x, y] = at(ev);
      let b;
      if (!it) {
        const w = Math.min(8, Math.abs(x - cx) + 1), d = Math.min(8, Math.abs(y - cy) + 1);
        b = { x: x < cx ? cx - w + 1 : cx, y: y < cy ? cy - d + 1 : cy, w, d };
      } else if (grip) {
        // the grip is at the lower right: the upper left corner stays
        const w = Math.min(8, Math.max(1, x - it.x + 1)), end = it.y + it.d, d = Math.min(8, Math.max(1, end - y));
        b = { x: it.x, y: end - d, w, d };
      } else b = { x: Math.min(nx - it.w, Math.max(0, it.x + x - cx)), y: Math.min(ny - it.d, Math.max(0, it.y + y - cy)), w: it.w, d: it.d };
      moved ||= !it || b.x !== it.x || b.y !== it.y || b.w !== it.w || b.d !== it.d;
      const ok = inside(b, nx, ny) && free(b, items, nx, ny, it);
      box = ok ? b : null;
      shape.classList.toggle("bad", !ok);
      put(shape, b);
    };
    const stop = (ev) => {
      window.removeEventListener("pointermove", drag);
      window.removeEventListener("pointerup", stop);
      window.removeEventListener("pointercancel", stop);
      if (ev.type === "pointercancel") box = null;
      if (it) {
        if (moved && box) { Object.assign(it, box); select(i, true); view.onChange(); } else select(i, true);
      } else if (selected >= 0 && box && box.w * box.d === 1) select(-1); // a click beside the boxes
      else if (box) {
        items.push({ ...box, kind: brush.kind, values: { ...brush.values } });
        select(items.length - 1, true);
        view.onChange();
      } else render();
    };
    window.addEventListener("pointermove", drag);
    window.addEventListener("pointerup", stop);
    window.addEventListener("pointercancel", stop);
    drag(e);
  }

  return { editor, select, item: (i) => items[i], get selected() { return selected; } };
}
