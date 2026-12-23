// The open list of a drop-down with samples, with a picture of the one under the pointer. Browsers do not tell
// which entry of their own list the pointer is on, so this one takes its place; the field itself stays a <select>.
// Touch screens have no hovering and keep the list of the system.

const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
};
const WAIT = 70; // ms the pointer has to rest on an entry

/**
 * draw(design) → Promise of { image, lines, warnings } for the picture; lines are HTML.
 * Returns attach(select, designOf); designOf(value) → design, or null for an entry without a picture.
 */
export function createPicker(draw) {
  const attached = new WeakSet();
  let close = null; // closes the open list

  function open(select, designOf) {
    close?.();
    const pop = el("div", "picker"), list = el("div", "picker-list"), card = el("div", "picker-card");
    const img = el("img"), name = el("strong"), text = el("div");
    img.alt = "";
    card.append(img, name, text);
    pop.append(list, card);
    list.tabIndex = -1;
    list.setAttribute("role", "listbox");
    list.setAttribute("aria-label", select.getAttribute("aria-label") ?? select.labels?.[0]?.querySelector("span")?.textContent ?? "Samples");

    const rows = [];
    const add = (o, parent) => {
      const row = el("div", "picker-option", o.textContent);
      row.id = `picker-${rows.length}`;
      row.setAttribute("role", "option");
      row.setAttribute("aria-selected", o.selected);
      rows.push({ row, option: o });
      parent.append(row);
    };
    for (const c of select.children) {
      if (c.tagName !== "OPTGROUP") { add(c, list); continue; }
      const g = el("div");
      g.setAttribute("role", "group");
      g.setAttribute("aria-label", c.label);
      g.append(el("div", "picker-group", c.label));
      for (const o of c.children) add(o, g);
      list.append(g);
    }

    // ---- picture: only the latest entry counts, and only one is drawn at a time
    let current = -1, timer, drawing = false;
    async function picture() {
      if (drawing) return;
      drawing = true;
      let done = -1;
      while (done !== current && pop.isConnected) {
        done = current;
        const design = designOf(rows[done].option.value);
        let r = null;
        if (design) try { r = await draw(design); } catch (e) { console.error(e); }
        if (done !== current) continue;
        card.classList.remove("busy");
        img.hidden = !r;
        if (r) img.src = r.image;
        text.innerHTML = r ? r.lines.join("<br>") : "No preview";
        if (r?.warnings.length) text.append(el("div", "picker-warning", r.warnings.join(", ")));
      }
      drawing = false;
    }
    function go(i, scroll) {
      if (i === current || !rows[i]) return;
      rows[current]?.row.classList.remove("on");
      current = i;
      const { row, option } = rows[i];
      row.classList.add("on");
      list.setAttribute("aria-activedescendant", row.id);
      if (scroll) row.scrollIntoView({ block: "nearest" });
      clearTimeout(timer);
      const has = !!designOf(option.value);
      card.classList.toggle("none", !has);
      if (!has) return;
      name.textContent = option.textContent;
      card.classList.add("busy");
      timer = setTimeout(picture, WAIT);
    }

    // ---- choosing and closing
    const outside = (e) => { if (!pop.contains(e.target) && e.target !== select) shut(); };
    const r = select.getBoundingClientRect();
    // a late scroll event from before the click must not close it: only when the field is elsewhere now
    const moved = () => { const n = select.getBoundingClientRect(); if (n.top !== r.top || n.left !== r.left) shut(); };
    const shutOnResize = () => shut();
    const shut = (focus = false) => {
      if (close !== shut) return;
      close = null;
      clearTimeout(timer);
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("scroll", moved, true);
      window.removeEventListener("resize", shutOnResize);
      select.removeAttribute("aria-expanded");
      pop.remove();
      if (focus) select.focus();
    };
    const pick = (i) => {
      const { option } = rows[i], changed = !option.selected;
      shut(true);
      if (!changed) return;
      option.selected = true;
      select.dispatchEvent(new Event("change", { bubbles: true }));
    };
    const at = (e) => rows.findIndex(({ row }) => row === e.target);
    list.addEventListener("pointermove", (e) => go(at(e), false));
    list.addEventListener("click", (e) => { if (at(e) >= 0) pick(at(e)); });
    let typed = "", typedAt = 0;
    list.addEventListener("keydown", (e) => {
      const to = { ArrowDown: current + 1, ArrowUp: current - 1, Home: 0, End: rows.length - 1, PageDown: current + 8, PageUp: current - 8 }[e.key];
      if (to !== undefined) go(Math.min(rows.length - 1, Math.max(0, to)), true);
      else if (e.key === "Enter" || (e.key === " " && !typed)) pick(current);
      else if (e.key === "Escape" || e.key === "Tab") shut(true);
      else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        typed = e.timeStamp - typedAt > 800 ? e.key : typed + e.key;
        typedAt = e.timeStamp;
        go(rows.findIndex(({ row }) => row.textContent.toLowerCase().startsWith(typed.toLowerCase())), true);
      } else return;
      e.preventDefault();
    });

    // ---- place: below the field, or above it if there is more room
    close = shut;
    document.body.append(pop);
    const below = innerHeight - r.bottom - 12, above = r.top - 12, up = below < 280 && above > below;
    pop.style.left = `${r.left}px`;
    pop.style[up ? "bottom" : "top"] = `${up ? innerHeight - r.top + 2 : r.bottom + 2}px`;
    pop.classList.toggle("up", up);
    list.style.minWidth = `${r.width}px`;
    pop.style.maxHeight = `${Math.min(460, up ? above : below)}px`;
    select.setAttribute("aria-expanded", "true");
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("scroll", moved, true);
    window.addEventListener("resize", shutOnResize);
    list.focus({ preventScroll: true });
    go(Math.max(0, rows.findIndex(({ option }) => option.selected)), true);
  }

  return function attach(select, designOf) {
    if (attached.has(select)) return;
    attached.add(select);
    let touch = false;
    select.addEventListener("pointerdown", (e) => { touch = e.pointerType === "touch"; });
    select.addEventListener("mousedown", (e) => {
      if (touch || e.button) return;
      e.preventDefault();
      if (select.hasAttribute("aria-expanded")) close?.(true);
      else open(select, designOf);
    });
    select.addEventListener("keydown", (e) => {
      if (!["Enter", " ", "ArrowDown", "ArrowUp"].includes(e.key)) return;
      e.preventDefault();
      open(select, designOf);
    });
  };
}
