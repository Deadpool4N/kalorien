// Liegender Schnee: wird mit der Zeit mehr und lässt sich überall mit dem Finger wegreiben.
const canvas = document.createElement("canvas");
canvas.id = "snow"; canvas.setAttribute("aria-hidden", "true");
const ctx = canvas.getContext("2d");
const root = document.documentElement;
// Oberkanten, auf denen sich Schnee sammelt: [Element, höchste Schneehöhe]
const SURFACES = [[".plate", 30], [".macros", 16], [".row", 11], [".glass.block", 16], [".glass.stat", 14], [".result", 14], [".assist-card", 14], [".sheet", 18], [".tabbar", 12], [".fab-add", 12]];
const BIN = 4, WIPE = 40, MAX_SPECKS = 420;
const piles = new Map(); // bleibt erhalten, auch wenn die Ansicht neu gezeichnet wird
let W = 0, H = 0, floor, specks = [], puffs = [], last = 0, due = 0;

// weiche Höhenunterschiede statt Zacken
const noise = (i) => 0.82 + 0.12 * Math.sin(i * 0.29) + 0.06 * Math.sin(i * 0.83 + 2);
// Wurde beim laufenden Fingerzug Schnee weggewischt? Dann wird nicht geblättert.
export const touched = { snow: false };

function resize() {
  const d = Math.min(devicePixelRatio || 1, 2);
  if (innerWidth !== W) { floor = Float32Array.from({ length: Math.ceil(innerWidth / BIN) + 1 }, (_, i) => 5 * noise(i)); specks = []; }
  W = innerWidth; H = innerHeight;
  canvas.width = W * d; canvas.height = H * d;
  ctx.setTransform(d, 0, 0, d, 0, 0);
}

// Die Flächen, die gerade zu sehen sind (bei offenem Fenster nur die darin)
function surfaces() {
  const over = document.querySelector(".assist") || [...document.querySelectorAll(".sheet-wrap")].pop();
  const list = [];
  for (const [selector, max] of SURFACES) {
    (over || document).querySelectorAll(selector).forEach((el, n) => {
      const r = el.getBoundingClientRect();
      if (r.width < 30 || r.top > H || r.top < -4) return;
      // Der Schnee liegt genau auf der Oberkante: Ecken und Kreise haben denselben Radius wie das Teil
      const corner = getComputedStyle(el).borderTopLeftRadius;
      const rad = Math.min(corner.endsWith("%") ? r.width * parseFloat(corner) / 100 : parseFloat(corner) || 0, r.width / 2, r.height / 2);
      const circle = rad > r.width / 2 - 2;
      const inset = circle ? rad * 0.1 : Math.min(rad * 0.12, 4);
      const left = r.left + inset, width = r.width - inset * 2;
      const key = `${selector}/${n}`;
      let bins = piles.get(key);
      const count = Math.max(3, Math.round(width / BIN) + 1);
      if (!bins || bins.length !== count) piles.set(key, (bins = Float32Array.from({ length: count }, (_, i) => Math.min(max, 9) * noise(i + n * 7))));
      const step = width / (count - 1);
      const edge = (i) => Math.max(0, rad - Math.min(inset + i * step, r.width - inset - i * step)); // Abstand in die Rundung hinein
      const base = (i) => r.top + rad - Math.sqrt(Math.max(0, rad * rad - edge(i) ** 2)) + 2;
      // auf steilen Stellen bleibt weniger liegen
      const hold = (i) => (rad ? Math.sqrt(Math.max(0.08, 1 - (edge(i) / rad) ** 2)) : 1);
      list.push({ bins, max, left, step, base, hold });
    });
  }
  return list;
}

function pile(bins, left, step, base, color, hold = () => 1) {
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
  if (root.dataset.season !== "winter") return;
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
  ctx.globalAlpha = 0.96;
  for (const s of list) pile(s.bins, s.left, s.step, s.base, color, s.hold);
  pile(floor, 0, BIN, () => H + 1, color);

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
  return surfaces().some((s) => on(s.bins, s.left, s.step, s.base)) || on(floor, 0, BIN, () => H);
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
  for (const s of surfaces()) clear(s.bins, s.left, s.step, s.base);
  clear(floor, 0, BIN, () => H);
  if (hit) touched.snow = true;
  const before = specks.length;
  specks = specks.filter((p) => (p.x - x) ** 2 + (p.y - y) ** 2 > WIPE ** 2);
  hit += before - specks.length;
  if (hit && puffs.length < 90) for (let i = 0; i < 3; i++) puffs.push({ x, y, vx: (Math.random() - 0.5) * 160, vy: -Math.random() * 90, life: 1 });
}

export function startSnow() {
  document.body.append(canvas);
  resize();
  addEventListener("resize", resize);
  let from = null, onSnow = false;
  // Zwischen zwei Fingerpositionen alles mitnehmen, auch wenn schnell gewischt wird
  const trail = (x, y) => {
    const a = from || [x, y], n = Math.max(1, Math.ceil(Math.hypot(x - a[0], y - a[1]) / 14));
    for (let i = 1; i <= n; i++) wipe(a[0] + (x - a[0]) * i / n, a[1] + (y - a[1]) * i / n);
    from = [x, y];
  };
  // Beginnt der Finger auf Schnee, bleibt alles darunter still: kein Blättern, kein Wackeln, kein Scrollen
  const start = (e) => {
    const t = e.touches ? e.touches[0] : e;
    touched.snow = false; from = [t.clientX, t.clientY];
    onSnow = onPile(t.clientX, t.clientY);
    if (onSnow) e.stopPropagation();
  };
  addEventListener("pointerdown", start, { capture: true });
  addEventListener("touchstart", start, { passive: true, capture: true });
  addEventListener("touchmove", (e) => {
    if (onSnow && e.cancelable) e.preventDefault();
    if (e.touches.length === 1) trail(e.touches[0].clientX, e.touches[0].clientY);
  }, { passive: false, capture: true });
  addEventListener("mousemove", (e) => { if (e.buttons === 1) trail(e.clientX, e.clientY); }, { passive: true, capture: true });
  requestAnimationFrame(frame);
}
