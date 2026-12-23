// Happen-Widgets für die App "Scriptable". Das Skript muss "Happen" heißen.
// Feld "Parameter" im Widget (optional): uhr, heute, tipp oder ki, dazu ein Stil: blau, dunkel, weiss, weihnachten, 2027, eigenes, auto
// Mit Online-Konto sind die Widgets gesperrt, bis du dich einmal anmeldest. Das Passwort wird nicht gespeichert.
const CFG = __CONFIG__;

const now = new Date();
const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
const STORE = "happen-data", KEY = "happen-gemini", SESSION = "happen-session";
const CLOUD = Boolean(CFG.url);

const STYLES = {
  blau: { a: "#0e1b36", b: "#2a4585", text: "#ffffff", accent: "#ffb02e" },
  dunkel: { a: "#000000", b: "#17181d", text: "#ffffff", accent: "#ffb02e" },
  weiss: { a: "#ffffff", b: "#f1f4fb", text: "#111522", accent: "#ff8a2e" },
  weihnachten: { a: "#0f3b2e", b: "#7c1d2e", text: "#ffffff", accent: "#ffd25e", deco: "snow" },
  "2027": { a: "#140c33", b: "#4a2470", text: "#ffffff", accent: "#ffd25e", deco: "fire", badge: "2027" },
};

function readData() {
  try { return Keychain.contains(STORE) ? JSON.parse(Keychain.get(STORE)) : null; } catch (e) { return null; }
}
// Die App schickt die Tageszahlen per Link: scriptable:///run/Happen?data=...
const query = args.queryParameters || {};
if (query.data && !CLOUD) {
  try {
    const d = JSON.parse(query.data);
    Keychain.set(STORE, JSON.stringify({ day: String(d.day), goal: Number(d.goal) || 2000, eaten: Number(d.eaten) || 0, meals: (d.meals || []).slice(0, 8) }));
  } catch (e) {}
}

// Anmeldung beim Online-Konto. Gespeichert werden nur die Sitzungsschlüssel im Schlüsselbund.
async function call(path, token, body) {
  const req = new Request(CFG.url + path);
  req.headers = { apikey: CFG.key, "content-type": "application/json" };
  if (token) req.headers = { ...req.headers, authorization: `Bearer ${token}` };
  req.timeoutInterval = 20;
  if (body) { req.method = "POST"; req.body = JSON.stringify(body); }
  const json = await req.loadJSON();
  return { status: req.response.statusCode, json };
}
function session() {
  try { return Keychain.contains(SESSION) ? JSON.parse(Keychain.get(SESSION)) : null; } catch (e) { return null; }
}
function keep(j) {
  const s = { access: j.access_token, refresh: j.refresh_token, until: Date.now() + (j.expires_in - 60) * 1000 };
  Keychain.set(SESSION, JSON.stringify(s));
  return s;
}
function signOut() {
  for (const k of [SESSION, STORE]) if (Keychain.contains(k)) Keychain.remove(k);
}
async function fetchDay() {
  let s = session();
  if (Date.now() >= s.until) {
    const r = await call("/auth/v1/token?grant_type=refresh_token", "", { refresh_token: s.refresh });
    if (r.status === 400 || r.status === 401 || r.status === 403) return signOut();
    if (r.status !== 200) return;
    s = keep(r.json);
  }
  const [p, e] = await Promise.all([
    call("/rest/v1/profiles?select=goal", s.access),
    call(`/rest/v1/entries?select=title,kcal&day=eq.${today}&order=created_at`, s.access),
  ]);
  if (p.status !== 200 || e.status !== 200 || !p.json.length) return;
  const eaten = e.json.reduce((sum, m) => sum + m.kcal, 0);
  Keychain.set(STORE, JSON.stringify({ day: today, goal: p.json[0].goal, eaten, meals: e.json.slice(-8) }));
}

async function loadData() {
  if (CLOUD && session()) {
    try { await fetchDay(); } catch (e) {}
  }
  const d = readData() || { goal: 2000, eaten: 0, meals: [], day: today };
  if (d.day !== today) { d.eaten = 0; d.meals = []; }
  d.locked = CLOUD && !session();
  return d;
}

async function signIn() {
  const a = new Alert();
  a.title = "Bei Happen anmelden";
  a.message = "Dein Passwort wird nicht gespeichert.";
  a.addTextField("Benutzername");
  a.addSecureTextField("Passwort");
  a.addAction("Anmelden"); a.addCancelAction("Abbrechen");
  if ((await a.presentAlert()) !== 0) return;
  const name = a.textFieldValue(0).trim().toLowerCase();
  try {
    const r = await call("/auth/v1/token?grant_type=password", "", { email: `${name}@happen.invalid`, password: a.textFieldValue(1) });
    if (r.status !== 200) return tell("Anmeldung fehlgeschlagen", r.status === 429 ? "Zu viele Versuche. Warte kurz." : "Benutzername oder Passwort stimmt nicht.");
    keep(r.json);
    await fetchDay();
    await tell("Entsperrt", "Die Widgets zeigen deine Zahlen beim nächsten Neuladen.");
  } catch (e) {
    await tell("Keine Verbindung", "Prüfe dein Internet und versuch es noch einmal.");
  }
}

async function menu() {
  const a = new Alert();
  a.title = "Happen-Widget";
  a.addAction("App öffnen");
  a.addDestructiveAction("Widgets sperren und abmelden");
  a.addCancelAction("Fertig");
  const choice = await a.presentAlert();
  if (choice === 0) Safari.open(CFG.app);
  if (choice === 1) { signOut(); await tell("Gesperrt", "Zum Entsperren auf ein Widget tippen."); }
}

const words = String(args.widgetParameter || query.w || "").toLowerCase().split(/[\s,]+/);
const type = words.find((w) => ["uhr", "heute", "tipp", "ki"].includes(w)) || CFG.type || "uhr";
let styleName = words.find((w) => w === "auto" || w === "eigenes" || STYLES[w]) || CFG.style || "auto";
if (styleName === "auto") styleName = now < new Date(2027, 0, 1) ? "weihnachten" : now < new Date(2027, 0, 2) ? "2027" : "blau";
const style = styleName === "eigenes" ? CFG.custom : STYLES[styleName];
const ink = new Color(style.text), accent = new Color(style.accent);

function tips(d) {
  const left = d.goal - d.eaten;
  const list = left < 250
    ? ["Dein Ziel ist fast erreicht. Wenn du Hunger hast, ist etwas Kleines völlig okay.", "Obst oder Joghurt passen gut am Abend.", "Trink ein Glas Wasser oder Tee zum Essen."]
    : ["Haferflocken mit Banane halten lange satt.", "Ofenkartoffeln mit Kräuterquark: einfach und lecker.", "Eine Handvoll Nüsse ist ein guter Snack.", "Gemüsesticks mit Hummus für zwischendurch.", "Linsensuppe wärmt und macht satt.", "Skyr mit Beeren geht immer."];
  return list[Math.floor(Date.now() / 3600000) % list.length];
}

function background(width, height) {
  const c = new DrawContext();
  c.size = new Size(width, height);
  c.opaque = true;
  const a = style.a, b = style.b;
  const mix = (t) => "#" + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, "0")).join("");
  for (let y = 0; y < height; y += 4) { c.setFillColor(new Color(mix(y / height))); c.fillRect(new Rect(0, y, width, 4)); }
  if (style.deco) {
    for (let i = 0; i < 26; i++) {
      const x = (i * 97) % width, y = (i * 53) % height;
      c.setFillColor(style.deco === "snow" ? new Color("#ffffff", 0.45) : new Color(["#ffd25e", "#ff7d9b", "#62dba2"][i % 3], 0.6));
      const r = 3 + (i % 3) * 2;
      c.fillEllipse(new Rect(x, y, r, r));
    }
  }
  return c.getImage();
}

function ring(d) {
  const c = new DrawContext();
  c.size = new Size(240, 240);
  c.opaque = false;
  c.respectScreenScale = true;
  const share = Math.min(1, d.eaten / d.goal);
  for (let i = 0; i < 200; i++) {
    const a = (i / 200) * Math.PI * 2 - Math.PI / 2;
    c.setFillColor(i / 200 < share ? accent : new Color(style.text, 0.16));
    c.fillEllipse(new Rect(120 + Math.cos(a) * 104 - 11, 120 + Math.sin(a) * 104 - 11, 22, 22));
  }
  const left = d.goal - d.eaten;
  c.setTextAlignedCenter();
  c.setTextColor(ink);
  c.setFont(Font.boldRoundedSystemFont(56));
  c.drawTextInRect(String(Math.abs(left)), new Rect(0, 72, 240, 70));
  c.setFont(Font.mediumSystemFont(22));
  c.drawTextInRect(left >= 0 ? "kcal übrig" : "über Ziel", new Rect(0, 142, 240, 30));
  return c.getImage();
}

function text(w, value, font, opacity) {
  const t = w.addText(value);
  t.font = font;
  t.textColor = new Color(style.text, opacity || 1);
  return t;
}

function build(d, family) {
  const w = new ListWidget();
  w.backgroundImage = background(family === "small" ? 340 : 720, family === "large" ? 760 : 340);
  w.setPadding(14, 14, 14, 14);
  w.url = `scriptable:///run/${encodeURIComponent(Script.name())}?do=${type === "ki" ? "ki" : "open"}`;
  w.refreshAfterDate = new Date(Date.now() + 15 * 60 * 1000);
  const title = styleName === "eigenes" && CFG.custom.title ? CFG.custom.title : { uhr: "Happen", heute: "Heute gegessen", tipp: "Essenstipp", ki: "Frag Happen" }[type];
  const head = text(w, style.badge ? `${title} ${style.badge}` : title, Font.boldRoundedSystemFont(13));
  head.textColor = accent;
  w.addSpacer(4);
  if (d.locked) {
    w.url = `scriptable:///run/${encodeURIComponent(Script.name())}?do=login`;
    w.addSpacer();
    const lock = w.addImage(SFSymbol.named("lock.fill").image);
    lock.tintColor = accent; lock.imageSize = new Size(44, 44); lock.centerAlignImage();
    w.addSpacer();
    text(w, "Gesperrt. Antippen zum Anmelden", Font.mediumSystemFont(12), 0.75).centerAlignText();
  } else if (type === "uhr") {
    const img = w.addImage(ring(d));
    img.centerAlignImage();
  } else if (type === "heute") {
    const rows = d.meals.slice(0, family === "small" ? 3 : family === "large" ? 8 : 4);
    if (!rows.length) text(w, "Noch nichts eingetragen.", Font.mediumSystemFont(14));
    for (const m of rows) {
      const line = w.addStack();
      const name = line.addText(String(m.title));
      name.font = Font.mediumSystemFont(13); name.textColor = ink; name.lineLimit = 1;
      line.addSpacer();
      const kcal = line.addText(String(m.kcal));
      kcal.font = Font.boldRoundedSystemFont(13); kcal.textColor = ink;
      w.addSpacer(2);
    }
    w.addSpacer();
    text(w, `${d.eaten} von ${d.goal} kcal`, Font.mediumSystemFont(12), 0.75);
  } else if (type === "tipp") {
    text(w, tips(d), Font.mediumRoundedSystemFont(family === "small" ? 14 : 17));
    w.addSpacer();
    text(w, `${Math.max(0, d.goal - d.eaten)} kcal übrig`, Font.mediumSystemFont(12), 0.75);
  } else {
    w.addSpacer();
    const icon = w.addImage(SFSymbol.named("mic.circle.fill").image);
    icon.tintColor = accent; icon.imageSize = new Size(62, 62); icon.centerAlignImage();
    w.addSpacer();
    text(w, "Antippen und sprechen", Font.mediumSystemFont(12), 0.75).centerAlignText();
  }
  return w;
}

async function tell(title, message) {
  const a = new Alert();
  a.title = title; a.message = message; a.addCancelAction("Fertig");
  await a.presentAlert();
}

async function input(title, secure) {
  const a = new Alert();
  a.title = title;
  if (secure) a.addSecureTextField("Gemini-Schlüssel"); else a.addTextField("Deine Frage");
  a.addAction("OK"); a.addCancelAction("Abbrechen");
  return (await a.presentAlert()) === 0 ? a.textFieldValue(0).trim() : "";
}

async function talk(d) {
  let q = "";
  try { q = await Dictation.start("de-DE"); } catch (e) {}
  if (!q) q = await input("Was möchtest du wissen?");
  if (!q) return;
  const s = q.toLowerCase();
  let answer;
  if (/noch.*(übrig|kalorien)|wie ?viel.*noch/.test(s)) answer = `Heute sind noch ${Math.max(0, d.goal - d.eaten)} Kalorien übrig.`;
  else if (/gegessen/.test(s)) answer = d.meals.length ? `Heute: ${d.meals.map((m) => m.title).join(", ")}. Zusammen ${d.eaten} Kalorien.` : "Heute steht noch nichts drin.";
  else {
    let key = Keychain.contains(KEY) ? Keychain.get(KEY) : "";
    if (!key) {
      key = await input("Für freie Fragen: Gemini-Schlüssel (ab 18, bleibt in Scriptable)", true);
      if (key) Keychain.set(KEY, key);
    }
    if (!key) answer = "Ohne KI-Schlüssel kann ich dir sagen, was du gegessen hast und wie viel noch übrig ist.";
    else {
      try {
        const req = new Request("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent");
        req.method = "POST";
        req.headers = { "content-type": "application/json", "x-goog-api-key": key };
        req.timeoutInterval = 30;
        req.body = JSON.stringify({
          systemInstruction: { parts: [{ text: "Antworte auf Deutsch, kurz, ohne Emojis und ohne Formatierung. Keine Crash-Diäten, kein Fasten, keine Tagesziele unter 1400 kcal. Bei Gesundheitssorgen an Arzt oder Vertrauensperson verweisen." }] },
          contents: [{ role: "user", parts: [{ text: `Heute ${d.eaten} von ${d.goal} kcal. Frage: ${q}` }] }],
        });
        const res = await req.loadJSON();
        answer = res.candidates[0].content.parts.map((p) => p.text || "").join("").replace(/[*#`]/g, "").trim();
      } catch (e) {
        answer = "Die KI hat nicht geantwortet. Prüfe Internet und Schlüssel.";
        if (Keychain.contains(KEY)) Keychain.remove(KEY);
      }
    }
  }
  Speech.speak(answer);
  await tell(q, answer);
}

const data = await loadData();
if (config.runsInWidget) {
  Script.setWidget(build(data, config.widgetFamily || "small"));
} else if (data.locked) {
  await signIn();
} else if (query.do === "ki") {
  await talk(data);
} else if (query.data && !CLOUD) {
  await tell("Widget aktualisiert", `${data.eaten} von ${data.goal} kcal. Die Widgets zeigen das beim nächsten Neuladen.`);
} else if (query.do === "open") {
  Safari.open(CFG.app);
} else if (CLOUD) {
  await menu();
} else {
  const w = build(data, type === "heute" ? "medium" : "small");
  if (type === "heute") await w.presentMedium(); else await w.presentSmall();
}
Script.complete();
