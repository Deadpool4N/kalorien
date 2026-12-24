// Liegender Schnee: wird mit der Zeit mehr und lässt sich überall mit dem Finger wegreiben.
const canvas = document.createElement("canvas");
canvas.id = "snow"; canvas.setAttribute("aria-hidden", "true");
const ctx = canvas.getContext("2d");
const root = document.documentElement;
// Oberkanten, auf denen sich Schnee sammelt: [Element, höchste Schneehöhe]
const SURFACES = [[".plate", 30], [".macros", 16], [".row", 11], [".glass.block", 16], [".glass.stat", 14], [".result", 14], [".assist-card", 14], [".sheet", 18], [".tabbar", 12], [".fab-add", 12]];
const BIN = 7, WIPE = 36, MAX_SPECKS = 420;
const piles = new Map(); // bleibt erhalten, auch wenn die Ansicht neu gezeichnet wird
let W = 0, H = 0, floor, specks = [], puffs = [], last = 0, due = 0;

const noise = (i) => 0.55 + 0.45 * Math.abs(Math.sin(i * 12.9898) * Math.sin(i * 0.713 + 1));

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
      const round = selector === ".plate" || selector === ".fab-add";
      const left = round ? r.left + r.width * 0.12 : r.left + 8, width = round ? r.width * 0.76 : r.width - 16;
      const key = `${selector}/${n}`;
      let bins = piles.get(key);
      const count = Math.max(3, Math.round(width / BIN) + 1);
      if (!bins || bins.length !== count) piles.set(key, (bins = Float32Array.from({ length: count }, (_, i) => Math.min(max, 9) * noise(i + n * 7))));
      const step = width / (count - 1);
      // bei runden Teilen folgt der Schnee dem Kreis
      const base = (i) => {
        if (!round) return r.top + 2;
        const rad = r.width / 2, dx = left + i * step - (r.left + rad);
        return r.top + rad - Math.sqrt(Math.max(0, rad * rad - dx * dx)) + 3;
      };
      list.push({ bins, max, left, step, base });
    });
  }
  return list;
}

function pile(bins, left, step, base, color) {
  const n = bins.length;
  ctx.beginPath();
  ctx.moveTo(left, base(0) + 1);
  for (let i = 0; i < n; i++) {
    const h = bins[i] * Math.min(1, Math.min(i, n - 1 - i) / 2 + 0.25); // an den Rändern flacher
    const next = i < n - 1 ? bins[i + 1] : h;
    ctx.quadraticCurveTo(left + i * step, base(i) - h, left + (i + 0.5) * step, base(i) - (h + next) / 2);
  }
  for (let i = n - 1; i >= 0; i--) ctx.lineTo(left + i * step, base(i) + Math.min(5, bins[i] * 0.35) * (1 + Math.sin(i * 1.7) * 0.6));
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
  for (let i = 0; i < floor.length; i++) floor[i] = Math.min(42 * noise(i * 0.35), floor[i] + dt * 0.4 * noise(i * 0.35));
  due += dt * 1.6;
  while (due >= 1) { due--; if (specks.length < MAX_SPECKS) specks.push({ x: Math.random() * W, y: Math.random() * H, r: 1.5 + Math.random() ** 2 * 5 }); }

  ctx.fillStyle = white ? "#a9c4f5" : "#fff";
  ctx.globalAlpha = 0.42;
  for (const p of specks) { ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.fill(); }
  ctx.globalAlpha = 0.96;
  for (const s of list) pile(s.bins, s.left, s.step, s.base, color);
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
    return i >= 0 && i < bins.length && bins[i] > 3 && y > base(i) - bins[i] - 6 && y < base(i) + 6;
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
      bins[i] = bins[i] < 3 ? 0 : bins[i] * 0.45; hit++;
    }
  };
  for (const s of surfaces()) clear(s.bins, s.left, s.step, s.base);
  clear(floor, 0, BIN, () => H);
  const before = specks.length;
  specks = specks.filter((p) => (p.x - x) ** 2 + (p.y - y) ** 2 > WIPE ** 2);
  hit += before - specks.length;
  if (hit && puffs.length < 90) for (let i = 0; i < 3; i++) puffs.push({ x, y, vx: (Math.random() - 0.5) * 160, vy: -Math.random() * 90, life: 1 });
}

export function startSnow() {
  document.body.append(canvas);
  resize();
  addEventListener("resize", resize);
  // Nur zuhören, nichts abfangen: Tippen, Wischen und Scrollen gehen weiter wie gewohnt.
  addEventListener("touchmove", (e) => { for (const t of e.touches) wipe(t.clientX, t.clientY); }, { passive: true, capture: true });
  addEventListener("mousemove", (e) => { if (e.buttons === 1) wipe(e.clientX, e.clientY); }, { passive: true, capture: true });
  const hold = (e) => { const t = e.touches ? e.touches[0] : e; if (onPile(t.clientX, t.clientY)) e.stopPropagation(); };
  addEventListener("pointerdown", hold, { capture: true });
  addEventListener("touchstart", hold, { passive: true, capture: true });
  requestAnimationFrame(frame);
}
