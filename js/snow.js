// Liegender Schnee: wird mit der Zeit mehr und lässt sich überall mit dem Finger wegreiben.
const canvas = document.createElement("canvas");
canvas.id = "snow"; canvas.setAttribute("aria-hidden", "true");
const ctx = canvas.getContext("2d");
// Der Schneehaufen am unteren Rand hängt fest unten, auch wenn die Browserleiste die Höhe ändert
const ground = document.createElement("canvas");
ground.id = "snow-floor"; ground.setAttribute("aria-hidden", "true");
const gtx = ground.getContext("2d"), GH = 60;
const root = document.documentElement;
// Oberkanten, auf denen sich Schnee sammelt: [Element, höchste Schneehöhe]
const SURFACES = [[".plate", 30], [".macros", 16], [".row", 11], [".glass.block", 16], [".glass.stat", 14], [".result", 14], [".assist-card", 14], [".sheet", 18]];
// Auf der unteren Leiste liegt bewusst kein Schnee: so bleiben Knöpfe und Schrift immer lesbar
const BIN = 4, WIPE = 40, MAX_SPECKS = 420;
const piles = new Map(); // bleibt erhalten, auch wenn die Ansicht neu gezeichnet wird
let dirty = true, painted = 0;
let W = 0, H = 0, floor, specks = [], puffs = [], last = 0, due = 0;

// weiche Höhenunterschiede statt Zacken
const noise = (i) => 0.82 + 0.12 * Math.sin(i * 0.29) + 0.06 * Math.sin(i * 0.83 + 2);
// Wurde beim laufenden Fingerzug Schnee weggewischt? Dann wird nicht geblättert.
export const touched = { snow: false, swiping: false };

function resize() {
  const d = Math.min(devicePixelRatio || 1, 2);
  if (innerWidth !== W) { floor = Float32Array.from({ length: Math.ceil(innerWidth / BIN) + 1 }, (_, i) => 5 * noise(i)); specks = []; }
  W = innerWidth; H = innerHeight;
  canvas.width = W * d; canvas.height = H * d;
  ctx.setTransform(d, 0, 0, d, 0, 0);
  ground.width = W * d; ground.height = GH * d;
  gtx.setTransform(d, 0, 0, d, 0, 0);
}

// Die Flächen, auf denen Schnee liegt (bei offenem Fenster nur die darin). Maße gelten innerhalb der Fläche,
// damit der Schnee mit ihr scrollt und nicht hinterherwackelt. ox/oy: wo sie gerade auf dem Bildschirm ist.
function surfaces() {
  const over = document.querySelector(".assist") || [...document.querySelectorAll(".sheet-wrap")].pop();
  const list = [];
  for (const [selector, max] of SURFACES) {
    (over || document).querySelectorAll(selector).forEach((el, n) => {
      const r = el.getBoundingClientRect(), w = el.offsetWidth, h = el.offsetHeight;
      if (w < 30 || r.bottom < -H || r.top > H * 2) return;
      // Der Schnee liegt genau auf der Oberkante: Ecken und Kreise haben denselben Radius wie das Teil
      const corner = getComputedStyle(el).borderTopLeftRadius;
      const rad = Math.min(corner.endsWith("%") ? w * parseFloat(corner) / 100 : parseFloat(corner) || 0, w / 2, h / 2);
      const circle = rad > w / 2 - 2;
      const inset = circle ? rad * 0.1 : Math.min(rad * 0.12, 4);
      const width = w - inset * 2;
      const key = selector === ".plate" ? selector : `${selector}/${n}`; // die drei Uhren teilen sich ihren Schnee
      let bins = piles.get(key);
      const count = Math.max(3, Math.round(width / BIN) + 1);
      if (!bins || bins.length !== count) piles.set(key, (bins = Float32Array.from({ length: count }, (_, i) => Math.min(max, 9) * noise(i + n * 7))));
      const step = width / (count - 1);
      const edge = (i) => Math.max(0, rad - Math.min(inset + i * step, w - inset - i * step)); // Abstand in die Rundung hinein
      const drop = selector === ".row" ? 9 : 2; // Zeilen schneiden alles über sich ab, dort liegt der Schnee etwas tiefer
      const base = (i) => rad - Math.sqrt(Math.max(0, rad * rad - edge(i) ** 2)) + drop;
      // auf steilen Stellen bleibt weniger liegen
      const hold = (i) => (rad ? Math.sqrt(Math.max(0.08, 1 - (edge(i) / rad) ** 2)) : 1);
      list.push({ el, bins, max, x0: inset, step, base, hold, ox: r.left, oy: r.top, w, deep: rad + 12 });
    });
  }
  return list;
}

const caps = new WeakMap(); // je Fläche eine eigene kleine Zeichenfläche
function paint(s, color) {
  let c = caps.get(s.el);
  if (!c || !c.isConnected) {
    c = document.createElement("canvas"); c.className = "snow-cap"; c.setAttribute("aria-hidden", "true");
    caps.set(s.el, c);
  }
  // Fenster, die selbst scrollen, würden den Schnee abschneiden: dann liegt er daneben im Elternteil
  const outside = s.el.matches(".assist-card");
  const host = outside ? s.el.parentElement : s.el;
  if (c.parentElement !== host) host.append(c);
  const up = s.el.matches(".row") ? 0 : s.max + 8, height = Math.ceil(up + Math.min(s.deep, s.max + s.w / 2));
  const d = Math.min(devicePixelRatio || 1, 2), pw = Math.round(s.w * d), ph = Math.round(height * d);
  if (c.width !== pw || c.height !== ph) { c.width = pw; c.height = ph; c.style.width = `${s.w}px`; c.style.height = `${height}px`; }
  const style = getComputedStyle(s.el);
  c.style.left = `${outside ? s.el.offsetLeft : -parseFloat(style.borderLeftWidth)}px`;
  c.style.top = `${(outside ? s.el.offsetTop : -parseFloat(style.borderTopWidth)) - up}px`;
  const g = c.getContext("2d");
  g.setTransform(d, 0, 0, d, 0, up * d);
  g.clearRect(0, -up, s.w, height);
  g.globalAlpha = 0.96;
  pile(g, s.bins, s.x0, s.step, s.base, color, s.hold);
}

function pile(ctx, bins, left, step, base, color, hold = () => 1) {
  const n = bins.length;
  const height = (i) => bins[i] * hold(i) * Math.min(1, Math.min(i, n - 1 - i) / 4); // läuft an den Enden weich aus
  ctx.beginPath();
  ctx.moveTo(left, base(0) + 1);
  for (let i = 0; i < n; i++) {
    const h = height(i);
    const next = i < n - 1 ? height(i + 1) : h;
    ctx.quadraticCurveTo(left + i * step, base(i) - h, left + (i + 0.5) * step, base(i) - (h + next) / 2);
  }
  for (let i = n - 1; i >= 0; i--) ctx.lineTo(left + i * step, base(i) + Math.min(4, height(i) * 0.3) * (1 + Math.sin(i * 0.55) * 0.5));
  ctx.fillStyle = color; ctx.fill();
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000 || 0); last = now;
  ctx.clearRect(0, 0, W, H);
  gtx.clearRect(0, 0, W, GH);
  if (root.dataset.season !== "winter") { document.querySelectorAll(".snow-cap").forEach((c) => c.remove()); return; }
  const white = root.dataset.theme === "white";
  const color = white ? "#cfdfff" : "#f7faff";
  const list = surfaces();

  for (const s of list) for (let i = 0; i < s.bins.length; i++) s.bins[i] = Math.min(s.max, s.bins[i] + dt * 0.16 * noise(i + 3));
  for (let i = 0; i < floor.length; i++) floor[i] = Math.min(22 * noise(i * 0.35), floor[i] + dt * 0.4 * noise(i * 0.35));
  due += dt * 1.6;
  while (due >= 1) { due--; if (specks.length < MAX_SPECKS) specks.push({ x: Math.random() * W, y: Math.random() * H, r: 1.5 + Math.random() ** 2 * 5 }); }

  ctx.fillStyle = white ? "#a9c4f5" : "#fff";
  ctx.globalAlpha = 0.42;
  for (const p of specks) { ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.fill(); }
  const fresh = list.some((sf) => !caps.get(sf.el)?.isConnected);
  if (fresh || (!touched.swiping && (dirty || now - painted > 150))) { for (const sf of list) paint(sf, color); dirty = false; painted = now; }
  gtx.globalAlpha = 0.96;
  pile(gtx, floor, 0, BIN, () => GH + 1, color);

  for (let i = puffs.length - 1; i >= 0; i--) {
    const p = puffs[i];
    p.life -= dt * 2; if (p.life <= 0) { puffs.splice(i, 1); continue; }
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt;
    ctx.globalAlpha = p.life; ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(p.x, p.y, 2.2, 0, 6.283); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// Beginnt der Finger auf einem Schneehaufen, wird gerieben und nicht geblättert
function onPile(x, y) {
  if (root.dataset.season !== "winter") return false;
  const on = (bins, left, step, base) => {
    const i = Math.round((x - left) / step);
    return i >= 0 && i < bins.length && bins[i] > 3 && y > base(i) - bins[i] - 12 && y < base(i) + 10; // etwas Spielraum für den Finger
  };
  return surfaces().some((s) => on(s.bins, s.ox + s.x0, s.step, (i) => s.oy + s.base(i))) || on(floor, 0, BIN, () => H);
}

export function wipe(x, y) {
  if (root.dataset.season !== "winter") return;
  let hit = 0;
  const clear = (bins, left, step, base) => {
    for (let i = 0; i < bins.length; i++) {
      const bx = left + i * step, by = base(i);
      if (Math.abs(bx - x) > WIPE || y > by + WIPE * 0.7 || y < by - bins[i] - WIPE * 0.7 || bins[i] < 0.3) continue;
      const soft = 1 - (Math.abs(bx - x) / WIPE) ** 2; // weicher Rand statt Loch mit Kanten
      bins[i] *= 1 - 0.85 * soft; if (bins[i] < 1.2) bins[i] = 0; hit++;
    }
  };
  for (const s of surfaces()) clear(s.bins, s.ox + s.x0, s.step, (i) => s.oy + s.base(i));
  clear(floor, 0, BIN, () => H);
  if (hit) touched.snow = dirty = true;
  const before = specks.length;
  specks = specks.filter((p) => (p.x - x) ** 2 + (p.y - y) ** 2 > WIPE ** 2);
  hit += before - specks.length;
  if (hit && puffs.length < 90) for (let i = 0; i < 3; i++) puffs.push({ x, y, vx: (Math.random() - 0.5) * 160, vy: -Math.random() * 90, life: 1 });
}

export function startSnow() {
  document.body.append(canvas, ground);
  resize();
  addEventListener("resize", resize);
  let from = null, onSnow = false, first = null, move = "";
  // Zwischen zwei Fingerpositionen alles mitnehmen, auch wenn schnell gewischt wird
  const trail = (x, y) => {
    const a = from || [x, y], n = Math.max(1, Math.ceil(Math.hypot(x - a[0], y - a[1]) / 14));
    for (let i = 1; i <= n; i++) wipe(a[0] + (x - a[0]) * i / n, a[1] + (y - a[1]) * i / n);
    from = [x, y];
  };
  // Beginnt der Finger auf Schnee, bleibt alles darunter still: kein Blättern, kein Wackeln, kein Scrollen
  const start = (e) => {
    const t = e.touches ? e.touches[0] : e;
    touched.snow = false; from = [t.clientX, t.clientY]; first = from; move = "";
    onSnow = onPile(t.clientX, t.clientY);
    if (onSnow) e.stopPropagation();
  };
  addEventListener("pointerdown", start, { capture: true });
  addEventListener("touchstart", start, { passive: true, capture: true });
  addEventListener("touchmove", (e) => {
    if (onSnow && e.cancelable) e.preventDefault();
    if (e.touches.length !== 1) return;
    const t = e.touches[0];
    if (!onSnow && !move && first) {
      const dx = Math.abs(t.clientX - first[0]), dy = Math.abs(t.clientY - first[1]);
      if (Math.hypot(dx, dy) < 10) return;
      move = dy > dx ? "scroll" : "wipe";
    }
    if (move !== "scroll" && !touched.swiping) trail(t.clientX, t.clientY);
  }, { passive: false, capture: true });
  addEventListener("mousemove", (e) => { if (e.buttons === 1) trail(e.clientX, e.clientY); }, { passive: true, capture: true });
  requestAnimationFrame(frame);
}
