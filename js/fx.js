// Jahreszeit, Schnee und Feuerwerk.
import { startSnow } from "./snow.js";
const NEW_YEAR = new Date(2027, 0, 1, 0, 0, 0).getTime();   // Ortszeit des Geräts
const COUNTDOWN_END = new Date(2027, 0, 1, 3, 0, 0).getTime();
const PARTY_END = new Date(2027, 0, 2, 0, 0, 0).getTime();

export function seasonAt(t = Date.now()) {
  if (t < NEW_YEAR) return "winter";
  if (t < COUNTDOWN_END) return "midnight"; // Feuerwerk + große 2027
  if (t < PARTY_END) return "party";        // Feuerwerk den restlichen Neujahrstag
  return "normal";
}

// Aussehen: "" = Blau (normal), "dark" oder "white"
const THEMES = { "": "#0e1b36", dark: "#000000", white: "#ffffff" };
let theme = "";
try { theme = localStorage.getItem("happen-theme") || ""; } catch {}
if (!(theme in THEMES)) theme = "";
export const getTheme = () => theme;
export function setTheme(t) {
  theme = t;
  try { localStorage.setItem("happen-theme", t); } catch {}
  applyTheme();
}
function applyTheme() {
  if (theme) document.documentElement.dataset.theme = theme; else delete document.documentElement.dataset.theme;
  document.querySelector('meta[name="theme-color"]').content = THEMES[theme];
}

// Ab 2027 ein neues App-Zeichen (gilt beim nächsten "Zum Home-Bildschirm")
export const newIcon = () => document.documentElement.dataset.season !== "winter";
function headIcons() {
  if (Date.now() < NEW_YEAR) return;
  document.querySelector('link[rel="apple-touch-icon"]').href = "icons/apple-touch-icon-2027.png";
  document.querySelector('link[rel="manifest"]').href = "manifest-2027.webmanifest";
}

// Das Symbol im Browser-Tab passt sich der Jahreszeit an
const FAVICONS = { winter: "favicon-winter", midnight: "favicon-party", party: "favicon-party", normal: "icon-192-2027" };
function setFavicon(s) {
  const link = document.createElement("link");
  link.rel = "icon"; link.type = "image/png"; link.href = `icons/${FAVICONS[s]}.png`;
  document.querySelector('link[rel="icon"]')?.remove();
  document.head.append(link);
}

let preview = "";
export function setPreview(s) { preview = s; apply(); }
export const getPreview = () => preview;

const canvas = document.getElementById("fx");
const ctx = canvas.getContext("2d");
const still = matchMedia("(prefers-reduced-motion: reduce)");
let W = 0, H = 0, season = "", flakes = [], sparks = [], rockets = [], last = 0, nextRocket = 0;

function resize() {
  const d = Math.min(devicePixelRatio || 1, 2);
  W = innerWidth; H = innerHeight;
  canvas.width = W * d; canvas.height = H * d;
  ctx.setTransform(d, 0, 0, d, 0, 0);
}
addEventListener("resize", resize);

function makeFlakes() {
  const n = Math.min(110, Math.round(W * H / 7000));
  flakes = Array.from({ length: n }, () => ({ x: Math.random() * W, y: Math.random() * H, r: 1 + Math.random() ** 3 * 4.5, s: Math.random() * 6.28 }));
}

function apply() {
  const s = preview || seasonAt();
  if (s === season) return;
  season = s;
  document.documentElement.dataset.season = s;
  headIcons();
  setFavicon(s);
  sparks = []; rockets = [];
  flakes = []; if (s === "winter") makeFlakes();
  const year = document.getElementById("year");
  year.replaceChildren();
  if (s === "midnight") for (const d of "2027") { const b = document.createElement("b"); b.textContent = d; year.append(b); }
}

function burst(x, y) {
  const hue = [38, 345, 160, 205, 280, 52][Math.random() * 6 | 0];
  const n = 46 + (Math.random() * 30 | 0);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283, v = (0.55 + Math.random() * 0.45) * (90 + Math.random() * 90);
    sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, hue: hue + Math.random() * 24 - 12 });
  }
}

export function celebrate(x = W / 2, y = H * 0.3) { if (!still.matches) burst(x, y); }

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now;
  ctx.clearRect(0, 0, W, H);
  canvas.classList.toggle("burst", sparks.length > 0 && season === "winter");
  if (still.matches) return;

  if (season === "winter") {
    ctx.fillStyle = theme === "white" ? "#9dbbf0" : "#fff";
    for (const f of flakes) {
      f.s += dt; f.y += (14 + f.r * 13) * dt; f.x += Math.sin(f.s) * 12 * dt;
      if (f.y > H + 6) { f.y = -6; f.x = Math.random() * W; }
      ctx.globalAlpha = 0.35 + f.r / 9;
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.283); ctx.fill();
    }
  }
  if ((season === "midnight" || season === "party") && now > nextRocket) {
    nextRocket = now + (season === "midnight" ? 280 + Math.random() * 500 : 1500 + Math.random() * 2500);
    rockets.push({ x: W * (0.1 + Math.random() * 0.8), y: H, to: H * (0.1 + Math.random() * 0.35) });
  }
  ctx.globalAlpha = 1;
  for (let i = rockets.length - 1; i >= 0; i--) {
    const r = rockets[i]; r.y -= H * 0.85 * dt;
    ctx.fillStyle = "#ffe9b0"; ctx.fillRect(r.x - 1.5, r.y, 3, 14);
    if (r.y <= r.to) { burst(r.x, r.y); rockets.splice(i, 1); }
  }
  ctx.lineCap = "round"; ctx.lineWidth = 2.4;
  for (let i = sparks.length - 1; i >= 0; i--) {
    const p = sparks[i];
    p.life -= dt * 0.62; if (p.life <= 0) { sparks.splice(i, 1); continue; }
    p.vx *= 1 - 1.5 * dt; p.vy = p.vy * (1 - 1.5 * dt) + 70 * dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
    ctx.globalAlpha = Math.min(1, p.life * 1.4);
    ctx.strokeStyle = `hsl(${p.hue} 95% 66%)`;
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.05, p.y - p.vy * 0.05); ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

export function startFx() {
  resize(); applyTheme(); apply();
  setInterval(apply, 500); // schaltet punktgenau um 0:00 um
  requestAnimationFrame(frame);
  startSnow();
}
