import { touched } from "./snow.js";
// Bausteine: DOM, Feder-Animationen, Sheets mit Wischgeste, Wisch-Zeilen, Toast.
import { icon } from "./icons.js";

export function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k === "class") el.className = v;
    else if (k === "text") el.textContent = v;
    else el.setAttribute(k, v === true ? "" : v);
  }
  el.append(...kids.flat().filter((c) => c != null && c !== false));
  return el;
}

export const iconButton = (name, label, onclick, cls = "") => h("button", { type: "button", class: `iconbtn ${cls}`, "aria-label": label, onclick }, icon(name));

export const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const SPRING = "cubic-bezier(.22,1.2,.36,1)";

let openSheets = [];
export function sheet(title, build) {
  const layer = document.getElementById("layer");
  const before = document.activeElement;
  const body = h("div", { class: "sheet-body" });
  const grab = h("div", { class: "sheet-head" }, h("i", { class: "grabber" }), h("h2", { text: title }));
  const panel = h("section", { class: "sheet", role: "dialog", "aria-modal": "true", "aria-label": title }, grab, body);
  const shade = h("div", { class: "shade" });
  const wrap = h("div", { class: "sheet-wrap" }, shade, panel);
  let closed = false;
  function close() {
    if (closed) return; closed = true;
    openSheets = openSheets.filter((c) => c !== close);
    wrap.classList.remove("open");
    panel.style.transform = "";
    setTimeout(() => { wrap.remove(); before?.focus?.(); }, reduced() ? 0 : 380);
    onclose.forEach((f) => f());
  }
  const onclose = [];
  grab.append(iconButton("close", "Schließen", close, "sheet-x"));
  shade.addEventListener("click", close);
  layer.append(wrap);
  build(body, close, (f) => onclose.push(f));
  pullToClose(body, panel, close);
  openSheets.push(close);
  panel.getBoundingClientRect();
  wrap.classList.add("open");

  // Nach unten ziehen zum Schließen
  let y0 = null, dy = 0, t0 = 0;
  grab.addEventListener("pointerdown", (e) => {
    if (e.target.closest("button")) return;
    y0 = e.clientY; t0 = e.timeStamp; dy = 0; grab.setPointerCapture(e.pointerId); panel.classList.add("dragging");
  });
  grab.addEventListener("pointermove", (e) => {
    if (y0 === null) return;
    dy = e.clientY - y0;
    panel.style.transform = `translateY(${dy > 0 ? dy : dy / 6}px)`;
  });
  const end = (e) => {
    if (y0 === null) return;
    const speed = dy / Math.max(1, e.timeStamp - t0);
    y0 = null; panel.classList.remove("dragging");
    if (dy > 130 || speed > 0.6) close(); else panel.style.transform = "";
  };
  grab.addEventListener("pointerup", end);
  grab.addEventListener("pointercancel", end);
  return close;
}
export const closeAllSheets = () => [...openSheets].forEach((c) => c());
addEventListener("keydown", (e) => { if (e.key === "Escape") openSheets.at(-1)?.(); });

// Nach einer Wischgeste darf kein versehentlicher Klick folgen.
function swallowClick(el) {
  const stop = (e) => { e.stopPropagation(); e.preventDefault(); };
  el.addEventListener("click", stop, { capture: true, once: true });
  setTimeout(() => el.removeEventListener("click", stop, { capture: true }), 60);
}

// Seitlich wischen: dir = 1 (nach links gewischt, weiter) oder -1 (zurück)
export function swipeX(el, onSwipe, ignore = "input, textarea", target = el) {
  let x0 = null, y0 = 0, t0 = 0, dx = 0, axis = "", peak = 0, rubbed = false;
  el.addEventListener("pointerdown", (e) => {
    if (e.target.closest(ignore)) return;
    x0 = e.clientX; y0 = e.clientY; t0 = e.timeStamp; dx = 0; axis = ""; peak = 0; rubbed = false;
  });
  el.addEventListener("pointermove", (e) => {
    if (x0 === null) return;
    dx = e.clientX - x0; const dy = e.clientY - y0;
    peak = Math.max(peak, Math.abs(dx));
    if (peak - Math.abs(dx) > 30) rubbed = true; // hin und her = Schnee wegreiben, nicht blättern
    if (!axis && Math.hypot(dx, dy) > 10) { axis = Math.abs(dx) > Math.abs(dy) * 1.3 ? "x" : "y"; if (axis === "x") el.setPointerCapture(e.pointerId); }
    if (axis === "x") { target.style.transition = "none"; target.style.transform = touched.snow ? "" : `translateX(${dx * 0.4}px)`; }
  });
  const end = (e) => {
    if (x0 === null) return;
    x0 = null;
    if (axis !== "x") return;
    target.style.transition = "transform .45s cubic-bezier(.22,1.2,.36,1)"; target.style.transform = "";
    swallowClick(el);
    if (e.type === "pointerup" && !rubbed && !touched.snow && (Math.abs(dx) > 70 || (Math.abs(dx) > 30 && Math.abs(dx) / (e.timeStamp - t0) > 0.5))) onSwipe(dx < 0 ? 1 : -1);
  };
  el.addEventListener("pointerup", end);
  el.addEventListener("pointercancel", end);
}

// Fenster auch am Inhalt nach unten wegziehen (nur wenn ganz oben gescrollt ist)
export function pullToClose(scroller, panel, close) {
  let y0 = null, x0 = 0, dy = 0, active = false;
  scroller.addEventListener("touchstart", (e) => {
    y0 = scroller.scrollTop <= 0 && e.touches.length === 1 && !e.target.closest("input, textarea") ? e.touches[0].clientY : null;
    x0 = e.touches[0].clientX; dy = 0; active = false;
  }, { passive: true });
  scroller.addEventListener("touchmove", (e) => {
    if (y0 === null) return;
    dy = e.touches[0].clientY - y0;
    if (!active) {
      if (Math.abs(e.touches[0].clientX - x0) > Math.abs(dy) || dy < 0) { y0 = null; return; }
      if (dy < 8) return;
      active = true;
    }
    e.preventDefault();
    panel.style.transition = "none";
    panel.style.transform = `translateY(${Math.max(0, dy)}px)`;
  }, { passive: false });
  const end = () => {
    if (y0 === null || !active) { y0 = null; return; }
    y0 = null; panel.style.transition = "";
    if (dy > 110) close(); else panel.style.transform = "";
  };
  scroller.addEventListener("touchend", end);
  scroller.addEventListener("touchcancel", end);
}

// Schwebendes Foto mit dem Finger herumschieben, es federt zurück
export function playful(el) {
  let x0 = null, y0 = 0, moved = false;
  el.addEventListener("pointerdown", (e) => { x0 = e.clientX; y0 = e.clientY; moved = false; el.setPointerCapture(e.pointerId); });
  el.addEventListener("pointermove", (e) => {
    if (x0 === null) return;
    const dx = e.clientX - x0, dy = e.clientY - y0;
    if (Math.hypot(dx, dy) > 8) moved = true;
    if (moved) { el.style.transition = "none"; el.style.transform = `translate(${dx}px, ${dy}px) scale(1.15)`; }
  });
  const end = () => {
    if (x0 === null) return;
    x0 = null; el.style.transition = "transform .7s cubic-bezier(.22,1.6,.36,1)"; el.style.transform = "";
    if (moved) swallowClick(el);
  };
  el.addEventListener("pointerup", end);
  el.addEventListener("pointercancel", end);
}

// Zeile nach links wischen, um zu löschen
export function swipeRow(content, onDelete) {
  const front = h("div", { class: "row-front" }, content);
  const del = h("button", { type: "button", class: "row-del", "aria-label": "Eintrag löschen" }, icon("trash"));
  const row = h("li", { class: "row" }, del, front);
  let x0 = null, y0 = 0, base = 0, x = 0, axis = "";
  const set = (v) => { x = v; front.style.transform = `translateX(${v}px)`; row.classList.toggle("revealed", v < -4); };
  const remove = () => {
    row.style.height = `${row.offsetHeight}px`; row.getBoundingClientRect();
    row.classList.add("gone"); row.style.height = "0px";
    setTimeout(onDelete, reduced() ? 0 : 320);
  };
  del.addEventListener("click", remove);
  del.addEventListener("focus", () => set(-84));
  front.addEventListener("pointerdown", (e) => { x0 = e.clientX; y0 = e.clientY; base = x; axis = ""; });
  front.addEventListener("pointermove", (e) => {
    if (x0 === null) return;
    const dx = e.clientX - x0, dy = e.clientY - y0;
    if (!axis && Math.hypot(dx, dy) > 8) {
      axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
      if (axis === "x") { front.setPointerCapture(e.pointerId); front.classList.add("dragging"); }
    }
    if (axis === "x") set(touched.snow ? 0 : Math.min(0, base + dx));
  });
  const end = () => {
    if (x0 === null) return;
    x0 = null; front.classList.remove("dragging");
    if (axis !== "x") return;
    if (touched.snow) set(0); else if (x < -row.offsetWidth * 0.55) remove(); else set(x < -44 ? -84 : 0);
  };
  front.addEventListener("pointerup", end);
  front.addEventListener("pointercancel", end);
  return row;
}

let toastTimer, toastY = null;
export function toast(message, actionLabel, action) {
  const t = document.getElementById("toast");
  // nach oben wegwischen
  t.onpointerdown = (e) => { toastY = e.clientY; };
  t.onpointermove = (e) => { if (toastY !== null && toastY - e.clientY > 14) { toastY = null; t.classList.remove("show"); } };
  t.replaceChildren(h("span", { text: message }));
  if (actionLabel) t.append(h("button", { type: "button", text: actionLabel, onclick: () => { t.classList.remove("show"); action(); } }));
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), actionLabel ? 5500 : 3200);
}

export function countTo(el, to) {
  const from = +el.dataset.v || 0;
  el.dataset.v = to;
  if (reduced() || document.hidden || from === to) { el.textContent = to.toLocaleString("de-DE"); return; }
  const t0 = performance.now();
  const step = (t) => {
    if (+el.dataset.v !== to) return;
    const k = Math.min(1, (t - t0) / 700), e = 1 - (1 - k) ** 4;
    el.textContent = Math.round(from + (to - from) * e).toLocaleString("de-DE");
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

export function pop(el, delay = 0) {
  if (reduced()) return;
  el.animate([{ opacity: 0, scale: "0.7" }, { opacity: 1, scale: "1" }], { duration: 520, delay, easing: SPRING, fill: "backwards" });
}
export function slide(el, dir) {
  if (reduced()) return;
  el.animate([{ opacity: 0, translate: `${dir * 48}px 0` }, { opacity: 1, translate: "0 0" }], { duration: 460, easing: SPRING });
}
