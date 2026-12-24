import { h, iconButton, sheet, closeAllSheets, swipeRow, swipeX, reduced, playful, toast, countTo, pop, slide } from "./ui.js";
import { touched } from "./snow.js";
import { icon, logo } from "./icons.js";
import { store, CLOUD, INVITE, checkCredentials, shrinkPhoto, USERNAME_RE, PASSWORD_MIN } from "./store.js";
import { parseFood } from "./foods.js";
import { startFx, celebrate, setPreview, getPreview, setTheme, getTheme, newIcon } from "./fx.js";
import { widgetStudio } from "./widgets.js";
import { openAssistant } from "./assistant.js";
import { canSpeak, germanVoices, chosenVoice, chooseVoice, speak } from "./voice.js";

// Schutz gegen Einbetten in fremde Seiten (GitHub Pages erlaubt keine eigenen Sicherheits-Header)
if (window.top !== window.self) { document.documentElement.replaceChildren(); throw new Error("frame"); }

const root = document.getElementById("app");
const MEALS = [["fruehstueck", "Frühstück", "sunrise"], ["mittag", "Mittagessen", "sun"], ["abend", "Abendessen", "moon"], ["snack", "Snack", "apple"]];
const GOAL_MIN = 1400, GOAL_MAX = 4500;

let user = null, goal = 2000, day = key(new Date()), entries = [], week = [], tab = "today", els = null, loadSeq = 0;

function key(d) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; }
const fromKey = (k) => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d, 12); };
const shift = (k, n) => { const d = fromKey(k); d.setDate(d.getDate() + n); return key(d); };
const sum = (list, f = "kcal") => Math.round(list.reduce((a, e) => a + (+e[f] || 0), 0));
const mealNow = () => { const h_ = new Date().getHours(); return h_ < 11 ? "fruehstueck" : h_ < 15 ? "mittag" : h_ < 17 ? "snack" : h_ < 22 ? "abend" : "snack"; };
const dayName = (k) => k === key(new Date()) ? "Heute" : k === shift(key(new Date()), -1) ? "Gestern" : fromKey(k).toLocaleDateString("de-DE", { weekday: "long" });

const guard = (fn) => async (...a) => { try { return await fn(...a); } catch (e) { console.warn(e); toast(e.message || "Das hat nicht geklappt."); } };

/* ---------- Anmeldung ---------- */
function authView() {
  let signup = false;
  const name = h("input", { type: "text", name: "username", autocomplete: "username", autocapitalize: "none", spellcheck: "false", maxlength: "20", required: true, placeholder: "Benutzername", "aria-label": "Benutzername" });
  const pass = h("input", { type: "password", name: "password", autocomplete: "current-password", maxlength: "72", required: true, placeholder: "Passwort", "aria-label": "Passwort" });
  const pass2 = h("input", { type: "password", autocomplete: "new-password", maxlength: "72", placeholder: "Passwort wiederholen", "aria-label": "Passwort wiederholen", hidden: true });
  const invite = h("input", { type: "text", autocapitalize: "none", placeholder: "Einladungscode", "aria-label": "Einladungscode", hidden: true });
  const error = h("p", { class: "error", role: "alert" });
  const note = h("p", { class: "fine", hidden: true, text: `Mindestens ${PASSWORD_MIN} Zeichen. Es gibt keine E-Mail, also auch kein „Passwort vergessen“. Merk es dir gut.` });
  const submit = h("button", { type: "submit", class: "primary", text: "Anmelden" });
  const seg = h("div", { class: "seg", role: "tablist" });
  const tabs = ["Anmelden", "Neues Konto"].map((t, i) => h("button", { type: "button", role: "tab", text: t, "aria-selected": String(i === 0), onclick: () => mode(i === 1) }));
  seg.append(h("i"), ...tabs);
  function mode(v) {
    signup = v; seg.classList.toggle("second", v);
    tabs.forEach((b, i) => b.setAttribute("aria-selected", String(i === (v ? 1 : 0))));
    pass2.hidden = note.hidden = !v; invite.hidden = !(v && INVITE);
    pass.autocomplete = v ? "new-password" : "current-password";
    submit.textContent = v ? "Konto erstellen" : "Anmelden";
    error.textContent = "";
  }
  const form = h("form", { class: "auth-form" }, name, pass, pass2, invite, note, error, submit);
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const u = name.value.trim().toLowerCase(), p = pass.value;
    error.textContent = "";
    if (signup) {
      const bad = checkCredentials(u, p) || (p !== pass2.value ? "Die Passwörter sind nicht gleich." : "");
      if (bad) return void (error.textContent = bad);
    } else if (!USERNAME_RE.test(u)) return void (error.textContent = "Benutzername oder Passwort stimmt nicht.");
    submit.disabled = true; submit.textContent = "Einen Moment";
    try {
      user = signup ? await store.signup(u, p, invite.value.trim()) : await store.login(u, p);
      await enter();
      celebrate();
    } catch (err) {
      error.textContent = err.message;
      submit.disabled = false; submit.textContent = signup ? "Konto erstellen" : "Anmelden";
    }
  });
  swipeX(form, (dir) => mode(dir > 0));
  swipeX(seg, (dir) => mode(dir > 0));
  root.className = "auth";
  root.replaceChildren(
    h("div", { class: "auth-hero" }, logo(newIcon()), h("h1", { text: "Happen" }), h("p", { text: "Sag, was auf dem Teller liegt. Happen zählt mit." })),
    h("div", { class: "glass auth-card" }, seg, form),
    h("button", { type: "button", class: "secondary", text: "QR-Code anzeigen", onclick: qrSheet }),
    CLOUD ? null : h("p", { class: "fine center", text: "Gerätemodus: Dein Konto und deine Daten bleiben verschlüsselt auf diesem Gerät." }),
  );
  [...root.children].forEach((c, i) => pop(c, i * 90));
}

/* ---------- Grundgerüst ---------- */
function shell() {
  const nav = h("nav", { class: "tabbar glass", "aria-label": "Bereiche" });
  const items = [["today", "Heute", "plate"], ["week", "Verlauf", "chart"], ["me", "Profil", "person"]];
  const buttons = items.map(([id, label, ic]) => h("button", { type: "button", onclick: () => go(id) }, icon(ic), h("span", { text: label })));
  nav.append(h("i", { class: "tab-pill" }), ...buttons);
  const view = h("div", { class: "view" });
  const orb = h("button", { type: "button", class: "orb fab-orb", "aria-label": "Assistent öffnen", onclick: () => openAssistant(assistantContext) }, h("i"), h("i"), h("i"));
  const add = h("button", { type: "button", class: "fab-add", "aria-label": "Essen eintragen", onclick: () => addSheet() }, icon("plus"));
  root.className = "shell";
  root.replaceChildren(view, h("div", { class: "dock" }, orb, nav, add));
  els = { nav, buttons, view, items };
  // Seite zur Seite wischen wechselt den Bereich
  swipeX(view, (dir) => { const n = items.findIndex(([x]) => x === tab) + dir; if (items[n]) go(items[n][0]); }, ".stage, .row, input, textarea");
  // Finger über die untere Leiste ziehen
  let start = null, dragging = false;
  const at = (e) => { const r = nav.getBoundingClientRect(); return Math.max(0, Math.min(2, Math.floor((e.clientX - r.left) / r.width * 3))); };
  nav.addEventListener("pointerdown", (e) => { start = e.clientX; dragging = false; });
  nav.addEventListener("pointermove", (e) => {
    if (start === null) return;
    if (!dragging && Math.abs(e.clientX - start) > 8) { dragging = true; nav.setPointerCapture(e.pointerId); }
    if (dragging) nav.dataset.i = at(e);
  });
  const drop = (e) => { if (start === null) return; start = null; if (dragging) go(items[at(e)][0]); };
  nav.addEventListener("pointerup", drop); nav.addEventListener("pointercancel", drop);
}

function go(id) {
  const from = els.items.findIndex(([x]) => x === tab), to = els.items.findIndex(([x]) => x === id);
  tab = id;
  render();
  if (from !== to) slide(els.view, to > from ? 1 : -1);
  scrollTo({ top: 0 });
}

async function load() {
  const seq = ++loadSeq, d = day;
  const [g, list] = await Promise.all([store.getGoal(), store.list(shift(d, -6), shift(d, 1))]);
  if (seq !== loadSeq) return;
  goal = g; week = list; entries = list.filter((e) => e.day === d);
}

async function enter() {
  shell(); tab = "today"; day = key(new Date());
  await load(); render();
}

function render() {
  if (!els) return;
  const i = els.items.findIndex(([x]) => x === tab);
  els.nav.dataset.i = i;
  els.buttons.forEach((b, n) => b.setAttribute("aria-current", n === i ? "page" : "false"));
  if (tab === "today") todayView(); else if (tab === "week") weekView(); else profileView();
}

/* ---------- Heute ---------- */
let lastTotal = 0, ringFrom = 0;
function ringSvg(share) {
  const t = document.createElement("template");
  t.innerHTML = `<svg viewBox="0 0 240 240" class="ring" aria-hidden="true">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffd25e"/><stop offset=".55" stop-color="#ff8a3d"/><stop offset="1" stop-color="#e8456b"/></linearGradient></defs>
    <circle class="track" cx="120" cy="120" r="102"/><circle class="bar" cx="120" cy="120" r="102" stroke="url(#g)" pathLength="100"/></svg>`;
  const svg = t.content.firstChild;
  const bar = svg.querySelector(".bar");
  bar.style.strokeDasharray = "100";
  bar.classList.toggle("zero", share <= 0);
  bar.style.strokeDashoffset = String(100 - ringFrom);
  ringFrom = Math.min(100, share * 100);
  requestAnimationFrame(() => requestAnimationFrame(() => { bar.style.strokeDashoffset = String(100 - ringFrom); }));
  return svg;
}

function dial(total, ring) {
  const left = goal - total;
  const number = h("strong", { class: "num" });
  const plate = h("div", { class: "plate" }, ring,
    h("div", { class: "plate-center" }, number, h("span", { text: left >= 0 ? "kcal übrig" : "kcal über dem Ziel" }), h("small", { text: `${total.toLocaleString("de-DE")} von ${goal.toLocaleString("de-DE")}` })));
  return { plate, number };
}
// Ring eines Nachbartags: steht sofort richtig, ohne Animation
function ringStill(share) {
  const keep = ringFrom;
  ringFrom = Math.min(100, share * 100);
  const svg = ringSvg(share);
  ringFrom = keep;
  return svg;
}

function todayView() {
  const total = sum(entries), left = goal - total, isToday = day === key(new Date());
  const floats = h("div", { class: "floats" });
  const { plate, number } = dial(total, ringSvg(total / goal));
  number.dataset.v = lastTotal ? Math.abs(goal - lastTotal) : 0;
  // Schieber: links der Tag davor, in der Mitte dieser, rechts der Tag danach
  const side = (n) => {
    const t = sum(week.filter((e) => e.day === shift(day, n)));
    const d = dial(t, ringStill(t / goal));
    d.number.textContent = Math.abs(goal - t).toLocaleString("de-DE");
    return h("div", { class: `page side ${n < 0 ? "before" : "after"}`, "aria-hidden": "true" }, d.plate);
  };
  const pager = h("div", { class: "pager" }, side(-1), h("div", { class: "page" }, floats, plate), isToday ? null : side(1));
  const stage = h("div", { class: "stage" }, pager);
  countTo(number, Math.abs(left)); lastTotal = total;
  turnDay = daySwipe(stage, pager);

  const withPhoto = entries.filter((e) => e.photo || e.photoPath).slice(-6);
  const spots = [[2, 4], [76, 0], [80, 68], [0, 70], [40, -7], [39, 82]];
  withPhoto.forEach((e, i) => {
    const b = h("button", { type: "button", class: `float f${i}`, "aria-label": `${e.title} ansehen`, onclick: () => entrySheet(e) });
    b.style.left = `${spots[i][0]}%`; b.style.top = `${spots[i][1]}%`;
    store.photoUrl(e).then((url) => { if (url) { b.append(h("img", { src: url, alt: "", draggable: "false" })); pop(b, i * 70); } });
    playful(b);
    floats.append(b);
  });

  const macros = h("div", { class: "macros glass" }, [["protein", "Eiweiß", goal * 0.2 / 4], ["carbs", "Kohlenhydrate", goal * 0.5 / 4], ["fat", "Fett", goal * 0.3 / 9]].map(([f, label, max]) => {
    const v = sum(entries, f), fill = h("i");
    requestAnimationFrame(() => requestAnimationFrame(() => { fill.style.width = `${Math.min(100, v / max * 100)}%`; }));
    return h("div", { class: `macro ${f}` }, h("span", { text: label }), h("b", { text: `${v} g` }), h("em", {}, fill));
  }));

  const meals = MEALS.map(([id, label, ic]) => {
    const list = entries.filter((e) => e.meal === id);
    if (!list.length) return null;
    return h("section", { class: "meal" }, h("h3", {}, icon(ic), h("span", { text: label }), h("b", { text: `${sum(list)} kcal` })),
      h("ul", { class: "glass rows" }, list.map(entryRow)));
  });

  els.view.replaceChildren(
    h("header", { class: "top" },
      iconButton("left", "Tag zurück", () => changeDay(-1)),
      h("div", {}, h("h1", { text: dayName(day) }), h("p", { text: fromKey(day).toLocaleDateString("de-DE", { day: "numeric", month: "long" }) })),
      iconButton("right", "Tag vor", () => changeDay(1), isToday ? "off" : "")),
    h("div", { class: "cols" },
      h("div", { class: "col" }, stage, macros),
      h("div", { class: "col" }, entries.length ? meals : h("div", { class: "empty glass" },
        h("p", { text: isToday ? "Dein Teller ist noch leer." : "An diesem Tag wurde nichts eingetragen." }),
        h("button", { type: "button", class: "primary", text: "Essen eintragen", onclick: () => addSheet() })))),
  );
}

function entryRow(e) {
  const thumb = h("span", { class: "thumb" }, icon(MEALS.find((m) => m[0] === e.meal)?.[2] || "plate"));
  if (e.photo || e.photoPath) store.photoUrl(e).then((u) => u && thumb.replaceChildren(h("img", { src: u, alt: "" })));
  const content = h("button", { type: "button", class: "entry", onclick: () => entrySheet(e) }, thumb,
    h("span", { class: "entry-text" }, h("b", { text: e.title }), h("small", { text: e.items.map((i) => `${i.grams ? i.grams + " g " : ""}${i.name}`).join(", ") })),
    h("span", { class: "entry-kcal", text: `${e.kcal}` }));
  return swipeRow(content, guard(() => removeEntry(e)));
}

async function removeEntry(e) {
  await store.remove(e);
  await load(); render();
  let undone = false;
  toast("Gelöscht", "Rückgängig", guard(async () => { undone = true; await store.restore(e); await load(); render(); }));
  setTimeout(() => { if (!undone) store.purge(e).catch(() => {}); }, 6000);
}

function entrySheet(e) {
  sheet(e.title, (body, close) => {
    if (e.photo || e.photoPath) {
      const img = h("img", { class: "big-photo", alt: e.title });
      store.photoUrl(e).then((u) => { if (u) img.src = u; });
      body.append(img);
    }
    body.append(
      h("p", { class: "total", text: `${e.kcal} kcal` }),
      h("ul", { class: "facts" }, e.items.map((i) => h("li", {}, h("span", { text: `${i.name}${i.grams ? `, ${i.grams} g` : ""}` }), h("b", { text: `${i.kcal} kcal` })))),
      h("p", { class: "fine", text: `Eiweiß ${Math.round(e.protein)} g, Kohlenhydrate ${Math.round(e.carbs)} g, Fett ${Math.round(e.fat)} g. Alle Werte sind Schätzungen.` }),
      h("button", { type: "button", class: "secondary danger", text: "Eintrag löschen", onclick: guard(async () => { close(); await removeEntry(e); }) }),
    );
  });
}

let turnDay = null;
const changeDay = (n) => turnDay?.(n);
// Nach dem Schieben steht die Nachbar-Uhr schon richtig da: ohne Hochzählen und ohne zweite Animation neu zeichnen
const commitDay = guard(async (n) => {
  const next = shift(day, n);
  day = next; entries = week.filter((e) => e.day === day);
  lastTotal = sum(entries); ringFrom = Math.min(100, lastTotal / goal * 100);
  render();
  // Datum, Nährwerte und Mahlzeiten blenden weich um, die Uhr steht schon
  if (!reduced()) els.view.querySelectorAll(".top > div, .macros b, .cols > .col + .col").forEach((x) => x.animate([{ opacity: 0.15 }, { opacity: 1 }], { duration: 420, easing: "ease-out" }));
  await load();
  if (day === next && tab === "today") render();
});

// Die Uhr klebt am Finger; beim Loslassen gleitet sie zum Nachbartag oder federt zurück.
function daySwipe(el, pager) {
  let x0 = null, y0 = 0, dx = 0, axis = "", samples = [], dir = 0, turns = 0, mark = 0, busy = false;
  const newer = () => day < key(new Date());
  const step = () => el.offsetWidth + 28;
  const move = (x, ms) => {
    pager.style.transition = ms ? `transform ${ms}ms cubic-bezier(.32,.72,0,1)` : "none";
    pager.style.transform = x ? `translate3d(${x}px,0,0)` : "";
  };
  const rest = () => { pager.classList.remove("paging"); touched.swiping = false; };
  el.style.setProperty("--step", `${innerWidth}px`);
  requestAnimationFrame(() => el.style.setProperty("--step", `${step()}px`));
  const turn = (n, ms = 600) => {
    if (busy || (n > 0 && !newer())) return;
    busy = true; pager.classList.add("paging"); touched.swiping = true;
    pager.getBoundingClientRect();
    move(-n * step(), reduced() ? 0 : ms);
    setTimeout(() => { touched.swiping = false; commitDay(n); }, reduced() ? 0 : ms);
  };
  el.addEventListener("pointerdown", (e) => {
    if (busy || e.target.closest(".float")) return;
    x0 = e.clientX; y0 = e.clientY; dx = 0; axis = ""; dir = 0; turns = 0; mark = e.clientX; samples = [[e.timeStamp, e.clientX]];
  });
  el.addEventListener("pointermove", (e) => {
    if (x0 === null) return;
    dx = e.clientX - x0; const dy = e.clientY - y0;
    if (!axis && Math.hypot(dx, dy) > 6) {
      axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
      if (axis === "x") { el.setPointerCapture(e.pointerId); el.style.setProperty("--step", `${step()}px`); pager.classList.add("paging"); touched.swiping = true; }
    }
    if (axis !== "x") return;
    if (Math.abs(e.clientX - mark) > 30) { const d = Math.sign(e.clientX - mark); if (dir && d !== dir) turns++; dir = d; mark = e.clientX; }
    samples.push([e.timeStamp, e.clientX]);
    while (samples.length > 2 && e.timeStamp - samples[0][0] > 90) samples.shift();
    move(dx < 0 && !newer() ? dx * 0.25 : dx, 0); // in die Zukunft geht es nur gummiartig
  });
  const end = (e) => {
    if (x0 === null) return;
    x0 = null;
    if (axis !== "x") return;
    const [t, x] = samples[0];
    const speed = (e.clientX - x) / Math.max(16, e.timeStamp - t); // Pixel je Millisekunde kurz vor dem Loslassen
    const n = dx > 0 ? -1 : 1;
    const go = e.type === "pointerup" && turns < 2 && (n < 0 || newer()) // mehrmals hin und her = reiben, nicht blättern
      && (Math.abs(speed) > 0.3 ? Math.sign(speed) === Math.sign(dx) && Math.abs(dx) > 20 : Math.abs(dx) > el.offsetWidth * 0.3);
    // Dauer so, dass die Uhr mit dem Tempo des Fingers weiterläuft (die Kurve startet mit 2,25-fachem Durchschnitt)
    if (go) { turn(n, Math.round(Math.min(680, Math.max(460, 2.25 * (step() - Math.abs(dx)) / Math.max(0.1, Math.abs(speed)))))); return; }
    move(0, 560); touched.swiping = false;
    setTimeout(() => { if (x0 === null && !busy) rest(); }, 570);
  };
  el.addEventListener("pointerup", end); el.addEventListener("pointercancel", end);
  return turn;
}

/* ---------- Verlauf ---------- */
function weekView() {
  const days = Array.from({ length: 7 }, (_, i) => shift(day, i - 6));
  const totals = days.map((d) => sum(week.filter((e) => e.day === d)));
  const max = Math.max(goal * 1.25, ...totals);
  const used = totals.filter(Boolean);
  const line = h("i", { class: "goal-line" }); line.style.bottom = `${28 + goal / max * 190}px`;
  const bars = days.map((d, i) => {
    const fill = h("i");
    requestAnimationFrame(() => requestAnimationFrame(() => { fill.style.height = `${totals[i] / max * 190}px`; }));
    return h("button", { type: "button", class: "bar-day", "aria-label": `${fromKey(d).toLocaleDateString("de-DE")}: ${totals[i]} Kalorien`, onclick: guard(async () => { day = d; lastTotal = 0; await load(); go("today"); }) },
      h("small", { text: totals[i] ? String(totals[i]) : "" }), fill, h("span", { text: fromKey(d).toLocaleDateString("de-DE", { weekday: "short" }).replace(".", "") }));
  });
  els.view.replaceChildren(
    h("header", { class: "top solo" }, h("div", {}, h("h1", { text: "Verlauf" }), h("p", { text: "Die letzten 7 Tage" }))),
    h("div", { class: "glass chart" }, line, bars),
    h("p", { class: "fine", text: `Die gestrichelte Linie ist dein Ziel von ${goal} kcal. Tippe auf einen Tag, um ihn zu öffnen.` }),
    h("div", { class: "glass stat" }, h("span", { text: "Durchschnitt an eingetragenen Tagen" }), h("b", { text: used.length ? `${Math.round(used.reduce((a, b) => a + b, 0) / used.length)} kcal` : "noch keine Daten" })),
  );
}

/* ---------- Profil ---------- */
async function saveGoal(v) {
  goal = Math.min(GOAL_MAX, Math.max(GOAL_MIN, Math.round(v / 50) * 50));
  await store.setGoal(goal);
  return goal;
}

function profileView() {
  const value = h("b", { class: "goal-value", text: `${goal} kcal` });
  const step = (n) => guard(async () => { value.textContent = `${await saveGoal(goal + n)} kcal`; pop(value); });
  const row = (ic, label, onclick, cls = "") => h("button", { type: "button", class: `menu ${cls}`, onclick }, icon(ic), h("span", { text: label }), icon("right", "chev"));
  const seasons = [["", "Automatisch"], ["winter", "Winter"], ["midnight", "0 Uhr"], ["normal", "Normal"]];
  const chips = h("div", { class: "chips" }, seasons.map(([id, label]) => h("button", { type: "button", text: label, "aria-pressed": String(getPreview() === id), onclick: () => { setPreview(id); render(); } })));
  const themes = h("div", { class: "chips themes" }, [["dark", "Dunkel"], ["", "Blau"], ["white", "Weiß"]].map(([id, label]) => h("button", { type: "button", text: label, "aria-pressed": String(getTheme() === id), onclick: () => { setTheme(id); render(); } })));
  els.view.replaceChildren(
    h("header", { class: "top solo" }, h("div", {}, h("h1", { text: user }), h("p", { text: CLOUD ? "Online-Konto" : "Konto auf diesem Gerät" }))),
    h("div", { class: "glass block" }, h("h3", { text: "Tagesziel" }),
      h("div", { class: "stepper" }, iconButton("minus", "Ziel senken", step(-50)), value, iconButton("plus", "Ziel erhöhen", step(50))),
      h("p", { class: "fine", text: "Wie viel du brauchst, hängt von Alter, Größe und Bewegung ab. Im Zweifel frag eine Ärztin oder einen Arzt." })),
    h("div", { class: "glass block" }, h("h3", { text: "Aussehen" }), themes),
    h("div", { class: "glass menu-list" },
      row("share", "Zum Home-Bildschirm hinzufügen", installSheet),
      row("qr", "QR-Code zur Webseite", qrSheet),
      CLOUD ? null : row("spark", store.aiReady() ? "KI ist an" : "KI einschalten", aiSheet),
      canSpeak ? row("speaker", "Stimme wählen", voiceSheet) : null,
      row("widget", "Widgets und eigenes Design", guard(async () => { day = key(new Date()); await load(); widgetSheet(); })),
      row("lock", "Abmelden", guard(logout)),
      row("trash", "Konto und alle Daten löschen", deleteSheet, "danger")),
    h("div", { class: "glass block" }, h("h3", { text: "Jahreszeit ansehen" }), chips,
      h("p", { class: "fine", text: "Automatisch: Winter bis Silvester, um 0 Uhr Feuerwerk mit 2027 bis 3 Uhr, Feuerwerk bis Mitternacht danach, ab 2. Januar ohne Effekte. Ab 2027 gibt es ein neues App-Zeichen." })),
  );
}

async function logout() {
  closeAllSheets(); await store.logout();
  user = null; els = null; entries = []; week = []; lastTotal = ringFrom = 0; goal = 2000;
  setPreview(""); authView();
}

function deleteSheet() {
  sheet("Konto löschen", (body) => {
    const input = h("input", { type: "text", autocapitalize: "none", placeholder: "Benutzername eintippen", "aria-label": "Benutzername zur Bestätigung" });
    body.append(h("p", { text: `Alle Einträge und Fotos von „${user}“ werden endgültig gelöscht. Tippe deinen Benutzernamen, um zu bestätigen.` }), input,
      h("button", { type: "button", class: "primary danger", text: "Endgültig löschen", onclick: guard(async () => {
        if (input.value.trim().toLowerCase() !== user) return toast("Der Name stimmt nicht.");
        await store.deleteAccount(); closeAllSheets(); user = null; els = null; authView(); toast("Konto gelöscht");
      }) }));
  });
}

function installSheet() {
  sheet("Auf den Home-Bildschirm", (body) => body.append(
    h("ol", { class: "steps" },
      h("li", {}, "Öffne diese Seite in Safari."),
      h("li", {}, "Tippe auf Teilen ", icon("share", "inline"), " (ggf. erst auf die drei Punkte)."),
      h("li", {}, "Wähle „Zum Home-Bildschirm“ und tippe auf „Hinzufügen“.")),
    h("p", { class: "fine", text: "Danach startet Happen mit eigenem Icon im Vollbild." })));
}

// QR-Code wird direkt im Gerät erzeugt, mit dem App-Icon in der Mitte.
function qrCanvas(link) {
  const qr = window.qrcode(0, "H"); // höchste Fehlerkorrektur, damit das Logo nicht stört
  qr.addData(link); qr.make();
  const n = qr.getModuleCount(), quiet = 4, cell = Math.floor(960 / (n + quiet * 2)), size = cell * (n + quiet * 2);
  const c = h("canvas", { class: "qr", role: "img", "aria-label": `QR-Code für ${link}` });
  c.width = c.height = size;
  const g = c.getContext("2d");
  g.fillStyle = "#fff"; g.fillRect(0, 0, size, size);
  g.fillStyle = "#0e1b36";
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) g.fillRect((x + quiet) * cell, (y + quiet) * cell, cell, cell);
  const img = new Image();
  img.onload = () => {
    const s = Math.round(n * cell * 0.22), at = (size - s) / 2, pad = cell;
    const box = (x, w, r) => { g.beginPath(); g.moveTo(x + r, x); g.arcTo(x + w, x, x + w, x + w, r); g.arcTo(x + w, x + w, x, x + w, r); g.arcTo(x, x + w, x, x, r); g.arcTo(x, x, x + w, x, r); g.closePath(); };
    g.fillStyle = "#fff"; box(at - pad, s + pad * 2, s * 0.28); g.fill();
    g.save(); box(at, s, s * 0.22); g.clip(); g.drawImage(img, at, at, s, s); g.restore();
  };
  img.src = newIcon() ? "icons/icon-192-2027.png" : "icons/icon-192.png";
  return c;
}

// Ausdrucken: eigene Druckseite. Die App vom Home-Bildschirm kann auf dem iPhone oft nicht selbst drucken,
// dort geht es über das Teilen-Menü ("Drucken").
function printQr(canvas, link) {
  const png = canvas.toDataURL("image/png");
  if (navigator.standalone) {
    const bytes = Uint8Array.from(atob(png.split(",")[1]), (c) => c.charCodeAt(0));
    const file = new File([bytes], "Happen-QR-Code.png", { type: "image/png" });
    if (navigator.canShare?.({ files: [file] })) {
      toast("Wähle im Menü „Drucken“");
      return navigator.share({ files: [file] }).catch(() => {});
    }
  }
  document.getElementById("print")?.remove();
  const img = h("img", { src: png, alt: "QR-Code" });
  document.body.append(h("div", { id: "print" }, h("h1", { text: "Happen" }), h("p", { text: "Scanne den Code mit der Kamera." }), img, h("p", { text: link })));
  return img.decode().catch(() => {}).then(() => window.print());
}

function qrSheet() {
  const link = location.href.split(/[?#]/)[0].replace(/index\.html$/, "");
  sheet("QR-Code", (body) => {
    const code = qrCanvas(link);
    body.append(code,
      h("p", { class: "center", text: "Mit der Kamera scannen, um Happen zu öffnen." }),
      h("p", { class: "fine center", text: link }),
      h("button", { type: "button", class: "primary", text: "Ausdrucken", onclick: guard(() => printQr(code, link)) }),
      h("button", { type: "button", class: "secondary", text: "Link teilen", onclick: guard(async () => {
        if (navigator.share) await navigator.share({ title: "Happen", url: link }).catch(() => {});
        else { await navigator.clipboard.writeText(link); toast("Link kopiert"); }
      }) }));
    pop(code);
  });
}

function aiSheet() {
  sheet("KI", (body, close) => {
    const input = h("input", { type: "password", autocomplete: "off", spellcheck: "false", maxlength: "200", placeholder: "Gemini-Schlüssel einfügen", "aria-label": "Gemini-API-Schlüssel" });
    const done = (msg) => { close(); render(); toast(msg); };
    body.append(
      h("p", { text: "Mit einem eigenen Gemini-Schlüssel beantwortet der Assistent Fragen und erkennt Essen auf Fotos." }),
      h("ol", { class: "steps" },
        h("li", {}, h("a", { href: "https://aistudio.google.com/apikey", target: "_blank", rel: "noopener noreferrer", text: "aistudio.google.com/apikey" }), " öffnen und einen Schlüssel erstellen."),
        h("li", { text: "Hier einfügen und speichern. Zeig ihn niemandem." })),
      input,
      h("button", { type: "button", class: "primary", text: "Speichern", onclick: guard(async () => {
        const k = input.value.trim();
        if (!/^[\w.-]{20,200}$/.test(k)) return toast("Das sieht nicht nach einem Schlüssel aus.");
        await store.setAiKey(k); done("KI ist an");
      }) }),
      store.aiReady() ? h("button", { type: "button", class: "secondary danger", text: "Schlüssel entfernen", onclick: guard(async () => { await store.setAiKey(""); done("KI ist aus"); }) }) : "",
      h("p", { class: "fine", text: "Der Schlüssel bleibt verschlüsselt auf diesem Gerät. Fragen, Texte, Fotos und deine Tageswerte gehen an Google und dürfen in der Gratis-Stufe zur Verbesserung genutzt werden. Laut Google ist die Gemini-API ab 18 Jahren." }));
  });
}

function voiceSheet() {
  sheet("Stimme", (body) => {
    const draw = () => {
      const all = germanVoices(), current = chosenVoice();
      body.replaceChildren(
        h("p", { class: "fine", text: "Die echte Siri-Stimme gibt Apple Webseiten nicht. Hier stehen die deutschen Stimmen, die dein Gerät freigibt. Tippe eine an, um sie zu hören." }),
        all.length ? h("div", { class: "files" }, all.map((v) => h("button", { type: "button", class: "menu", "aria-pressed": String(v.voiceURI === current?.voiceURI), onclick: () => { chooseVoice(v.voiceURI); speak("Hallo, so klinge ich.", true); draw(); } }, icon(v.voiceURI === current?.voiceURI ? "check" : "speaker"), h("span", { text: v.name }))))
          : h("button", { type: "button", class: "secondary", text: "Stimmen laden", onclick: () => { speak("Hallo", true); setTimeout(draw, 500); } }));
    };
    draw();
  });
}

function widgetSheet() {
  const todays = week.filter((e) => e.day === key(new Date()));
  widgetStudio({ day: key(new Date()), goal, eaten: sum(todays), meals: todays.map((e) => ({ title: e.title.slice(0, 40), kcal: e.kcal })) },
    { cloud: CLOUD, url: (window.HAPPEN_CONFIG?.SUPABASE_URL ?? "").replace(/\/$/, ""), key: window.HAPPEN_CONFIG?.SUPABASE_PUBLISHABLE_KEY ?? "" });
}

/* ---------- Essen eintragen ---------- */
function addSheet(mode = "text", prefill = "", auto = false) {
  const target = day;
  sheet("Essen eintragen", (body, close) => {
    let photo = null, current = mode;
    const text = h("textarea", { rows: "3", maxlength: "2000", "aria-label": "Was hast du gegessen?" });
    const url = h("input", { type: "url", inputmode: "url", maxlength: "300", placeholder: "Link zum TikTok-Video", "aria-label": "TikTok-Link" });
    const file = h("input", { type: "file", accept: "image/*", class: "visually-hidden", id: "photo" });
    const drop = h("label", { class: "drop", for: "photo" }, icon("camera"), h("span", { text: "Foto aufnehmen oder auswählen" }));
    const link = prefill.match(/https:\/\/\S*tiktok\.com\/\S+/i)?.[0];
    if (link) url.value = link;
    text.value = prefill.replace(link || "", "").trim();
    const result = h("div", { class: "result" });
    const submit = h("button", { type: "submit", class: "primary", text: "Kalorien berechnen" });
    const seg = h("div", { class: "seg three", role: "tablist" });
    const modes = [["text", "Text", "text"], ["photo", "Foto", "camera"], ["tiktok", "TikTok", "link"]];
    const tabs = modes.map(([id, label, ic]) => h("button", { type: "button", role: "tab", onclick: () => setMode(id) }, icon(ic), h("span", { text: label })));
    seg.append(h("i"), ...tabs);
    function setMode(id) {
      current = id;
      const i = modes.findIndex((m) => m[0] === id);
      seg.dataset.i = i;
      tabs.forEach((b, n) => b.setAttribute("aria-selected", String(n === i)));
      drop.hidden = id !== "photo"; url.hidden = id !== "tiktok";
      text.placeholder = id === "text" ? "z. B. 200 g Nudeln mit Pesto und ein Apfel" : id === "photo" ? "Was ist auf dem Foto? (hilft beim Schätzen)" : "Zutaten aus dem Video, falls sie nicht in der Beschreibung stehen";
      result.replaceChildren();
    }
    file.addEventListener("change", guard(async () => {
      if (!file.files[0]) return;
      photo = await shrinkPhoto(file.files[0]);
      const img = h("img", { src: photo.dataUrl, alt: "Dein Foto" });
      drop.replaceChildren(img); drop.classList.add("has"); pop(img);
    }));
    const form = h("form", {}, url, file, drop, text, submit);
    form.addEventListener("submit", guard(async (e) => {
      e?.preventDefault();
      const t = text.value.trim(), u = url.value.trim();
      if (current === "tiktok" && u && !/^https:\/\/(www\.|vm\.|vt\.|m\.)?tiktok\.com\//i.test(u)) return toast("Das ist kein TikTok-Link.");
      if (current === "tiktok" && !u && !t) return toast("Füge den Link ein.");
      if (current === "photo" && !photo && !t) return toast("Wähle erst ein Foto.");
      if (current === "text" && !t) return toast("Schreib auf, was du gegessen hast.");
      submit.disabled = true; submit.textContent = "Rechne"; submit.classList.add("busy");
      try {
        let res = null, notice = "";
        if (store.aiReady()) {
          try {
            res = await store.analyze({ text: t, url: current === "tiktok" ? u : "", image: current === "photo" && photo ? photo.dataUrl.split(",")[1] : "" });
          } catch (err) { notice = err.message; }
        }
        if (!res) {
          const p = parseFood(t);
          res = { title: "", items: p.items, servings: 1 };
          if (p.unknown.length) notice += ` Nicht erkannt: ${p.unknown.join(", ")}.`;
          if (!store.aiReady() && current !== "text" && !p.items.length) notice += " Fotos erkennt erst die KI (Profil, KI einschalten). Schreib die Zutaten ins Feld oder trag die Kalorien selbst ein.";
        }
        review(res, notice.trim(), current === "tiktok" && u);
      } finally { submit.disabled = false; submit.textContent = "Kalorien berechnen"; submit.classList.remove("busy"); }
    }));

    function review(res, notice, fromTikTok) {
      const items = (res.items || []).map((i) => ({ ...i }));
      let share = 1 / Math.max(1, res.servings || 1), meal = mealNow();
      const title = h("input", { type: "text", maxlength: "80", placeholder: "Name der Mahlzeit", "aria-label": "Name der Mahlzeit" });
      title.value = res.title || items.map((i) => i.name).slice(0, 3).join(", ");
      const total = h("p", { class: "total" });
      const list = h("ul", { class: "facts edit" });
      const scaled = (i) => ({ name: i.name, grams: Math.round(i.grams * share), kcal: Math.round(i.kcal * share), protein: +(i.protein * share).toFixed(1), carbs: +(i.carbs * share).toFixed(1), fat: +(i.fat * share).toFixed(1) });
      const draw = () => {
        list.replaceChildren(...items.map((i, n) => {
          const s = scaled(i);
          const kcal = h("input", { type: "number", inputmode: "numeric", min: "0", max: "9999", "aria-label": `Kalorien für ${i.name}` }); kcal.value = s.kcal;
          kcal.addEventListener("change", () => { i.kcal = Math.max(0, Math.min(9999, +kcal.value || 0)) / share; draw(); });
          const scale = (f) => () => { for (const k of ["grams", "kcal", "protein", "carbs", "fat"]) i[k] *= f; draw(); };
          return h("li", {}, h("span", {}, h("b", { text: i.name }), s.grams ? h("small", { text: `${s.grams} g` }) : null),
            h("span", { class: "amount" }, iconButton("minus", "Weniger", scale(0.8)), kcal, iconButton("plus", "Mehr", scale(1.25)), iconButton("close", "Entfernen", () => { items.splice(n, 1); draw(); })));
        }));
        total.textContent = `${sum(items.map(scaled))} kcal`;
      };
      const own = h("input", { type: "number", inputmode: "numeric", min: "1", max: "9999", placeholder: "Eigene kcal", "aria-label": "Eigene Kalorienzahl" });
      const addOwn = () => {
        const v = +own.value; if (!(v > 0 && v < 10000)) return;
        items.push({ name: title.value.trim() || "Eigener Eintrag", grams: 0, kcal: v / share, protein: 0, carbs: 0, fat: 0 }); own.value = ""; draw();
      };
      const chips = h("div", { class: "chips" }, MEALS.map(([id, label]) => {
        const b = h("button", { type: "button", text: label, "aria-pressed": String(id === meal), onclick: () => { meal = id; [...chips.children].forEach((c) => c.setAttribute("aria-pressed", String(c === b))); } });
        return b;
      }));
      let servings = null;
      if (fromTikTok || (res.servings || 1) > 1) {
        const sv = h("input", { type: "number", inputmode: "numeric", min: "1", max: "24", "aria-label": "Portionen im Rezept" }); sv.value = Math.round(1 / share);
        sv.addEventListener("input", () => { share = 1 / Math.max(1, Math.min(24, +sv.value || 1)); draw(); });
        servings = h("label", { class: "servings" }, h("span", { text: "Das Rezept ergibt so viele Portionen (du isst eine)" }), sv);
      }
      const save = h("button", { type: "button", class: "primary", text: "Eintragen", onclick: guard(async () => {
        addOwn();
        if (!items.length) return toast("Noch nichts zum Eintragen.");
        const final = items.map(scaled);
        save.disabled = true;
        try {
          const before = sum(entries);
          await store.add({ day: target, meal, title: (title.value.trim() || "Mahlzeit").slice(0, 80), items: final, kcal: sum(final), protein: sum(final, "protein"), carbs: sum(final, "carbs"), fat: sum(final, "fat") }, photo);
          close(); day = target; await load(); tab = "today"; render(); toast("Eingetragen");
          if (before < goal * 0.9 && sum(entries) >= goal * 0.9 && sum(entries) <= goal * 1.1) celebrate();
        } finally { save.disabled = false; }
      }) });
      result.replaceChildren(
        notice ? h("p", { class: "notice", text: notice }) : "",
        title, total, list,
        h("div", { class: "own" }, own, iconButton("plus", "Eigene Kalorien hinzufügen", () => { addOwn(); })),
        servings || "", chips,
        h("p", { class: "fine", text: "Schätzwerte. Du kannst jede Zahl ändern." }), save);
      draw(); pop(result);
      result.scrollIntoView({ behavior: "smooth", block: "start" });
    }

    const step = (dir) => { const next = modes[modes.findIndex((m) => m[0] === current) + dir]; if (next) setMode(next[0]); };
    swipeX(seg, step);
    swipeX(form, step);
    body.append(seg, form, result);
    setMode(mode);
    if (auto) form.requestSubmit();
  });
}

const assistantContext = {
  icon,
  aiReady: () => store.aiReady(),
  ask: (...a) => store.ask(...a),
  meal: () => mealNow(),
  yesterday: () => { const d = shift(key(new Date()), -1); return store.list(d, d); },
  today: () => ({ goal, total: sum(entries), entries }),
  setGoal: async (v) => { const g = await saveGoal(v); render(); return g; },
  removeLast: async () => { const e = entries.at(-1); if (e) await removeEntry(e); return e; },
  add: addSheet,
};

/* ---------- Start ---------- */
// Tageswechsel um 0 Uhr, auch wenn die App offen bleibt
let today = key(new Date());
setInterval(guard(async () => {
  const now = key(new Date());
  if (now === today) return;
  const follow = day === today;
  today = now;
  if (follow && user) { day = now; lastTotal = 0; await load(); render(); }
}), 1000);
startFx();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
document.addEventListener("visibilitychange", guard(async () => {
  if (document.hidden || !user) return;
  if (tab === "today" && !document.querySelector(".sheet-wrap, .assist")) { await load(); render(); }
}));
(async () => {
  try {
    user = await store.init();
    if (user) await enter(); else authView();
  } catch (e) { console.warn(e); authView(); toast("Konnte nicht verbinden."); }
})();
