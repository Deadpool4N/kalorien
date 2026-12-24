// Widget-Werkstatt: Auswahl, eigenes Design, Vorschau und Code für Scriptable.
import { h, sheet, toast, pop } from "./ui.js";

export const TYPES = [["uhr", "Kalorienuhr"], ["heute", "Heute gegessen"], ["tipp", "Essenstipp"], ["ki", "KI sprechen"]];
export const LOOKS = [["auto", "Automatisch"], ["blau", "Blau"], ["dunkel", "Dunkel"], ["weiss", "Weiß"], ["weihnachten", "Weihnachten"], ["2027", "2027"], ["eigenes", "Eigenes"]];
const PRESETS = {
  blau: ["#0e1b36", "#2a4585", "#ffffff", "#ffb02e"], dunkel: ["#000000", "#17181d", "#ffffff", "#ffb02e"], weiss: ["#ffffff", "#f1f4fb", "#111522", "#ff8a2e"],
  weihnachten: ["#0f3b2e", "#7c1d2e", "#ffffff", "#ffd25e", "snow"], 2027: ["#140c33", "#4a2470", "#ffffff", "#ffd25e", "fire"],
};

const load = () => {
  const base = { type: "uhr", style: "auto", custom: { a: "#1b2d58", b: "#e8456b", text: "#ffffff", accent: "#ffd25e", title: "" } };
  try { const s = JSON.parse(localStorage.getItem("happen-widget")); return { ...base, ...s, custom: { ...base.custom, ...s?.custom } }; } catch { return base; }
};
const save = (c) => { try { localStorage.setItem("happen-widget", JSON.stringify(c)); } catch {} };

function colors(cfg) {
  if (cfg.style === "eigenes") return cfg.custom;
  const name = cfg.style === "auto" ? (Date.now() < new Date(2027, 0, 1) ? "weihnachten" : Date.now() < new Date(2027, 0, 2) ? "2027" : "blau") : cfg.style;
  const [a, b, text, accent, deco] = PRESETS[name];
  return { a, b, text, accent, deco, badge: name === "2027" ? "2027" : "" };
}

export function drawPreview(canvas, cfg, info) {
  const s = colors(cfg), g = canvas.getContext("2d"), N = 340;
  canvas.width = canvas.height = N;
  const bg = g.createLinearGradient(0, 0, 0, N);
  bg.addColorStop(0, s.a); bg.addColorStop(1, s.b);
  g.fillStyle = bg; g.fillRect(0, 0, N, N);
  if (s.deco) for (let i = 0; i < 26; i++) {
    g.fillStyle = s.deco === "snow" ? "rgba(255,255,255,.45)" : ["#ffd25e", "#ff7d9b", "#62dba2"][i % 3];
    g.beginPath(); g.arc((i * 97) % N, (i * 53) % N, 2 + (i % 3), 0, 6.283); g.fill();
  }
  const font = (size, w = 600) => { g.font = `${w} ${size}px ui-rounded, -apple-system, system-ui, sans-serif`; };
  const write = (t, x, y, color = s.text) => { g.fillStyle = color; g.fillText(t, x, y, N - 44); };
  const title = (cfg.style === "eigenes" && cfg.custom.title) || { uhr: "Happen", heute: "Heute gegessen", tipp: "Essenstipp", ki: "Frag Happen" }[cfg.type];
  g.textAlign = "left"; font(26, 800); write(s.badge ? `${title} ${s.badge}` : title, 24, 46, s.accent);
  const left = info.goal - info.eaten;
  if (cfg.type === "uhr") {
    g.lineWidth = 24; g.lineCap = "round";
    g.strokeStyle = s.text; g.globalAlpha = 0.16; g.beginPath(); g.arc(170, 196, 108, 0, 6.283); g.stroke(); g.globalAlpha = 1;
    if (info.eaten) { g.strokeStyle = s.accent; g.beginPath(); g.arc(170, 196, 108, -1.5708, -1.5708 + 6.283 * Math.min(1, info.eaten / info.goal)); g.stroke(); }
    g.textAlign = "center"; font(62, 800); write(String(Math.abs(left)), 170, 208); font(22); write(left >= 0 ? "kcal übrig" : "über Ziel", 170, 242);
  } else if (cfg.type === "heute") {
    const rows = info.meals.length ? info.meals.slice(0, 5) : [{ title: "Noch nichts eingetragen", kcal: "" }];
    rows.forEach((m, i) => { font(22); g.textAlign = "left"; const t = String(m.title); write(t.length > 17 ? `${t.slice(0, 16)}…` : t, 24, 96 + i * 36); g.textAlign = "right"; write(String(m.kcal), 316, 96 + i * 36); });
    g.textAlign = "left"; font(20); write(`${info.eaten} von ${info.goal} kcal`, 24, 312);
  } else if (cfg.type === "tipp") {
    font(30);
    ["Haferflocken mit", "Banane halten", "lange satt."].forEach((t, i) => write(t, 24, 120 + i * 42));
    font(20); write(`${Math.max(0, left)} kcal übrig`, 24, 312);
  } else {
    g.fillStyle = s.accent; g.beginPath(); g.arc(170, 175, 70, 0, 6.283); g.fill();
    g.strokeStyle = s.a; g.lineWidth = 11; g.lineCap = "round";
    g.beginPath(); g.moveTo(170, 145); g.lineTo(170, 180); g.stroke();
    g.lineWidth = 7; g.beginPath(); g.arc(170, 176, 30, 0.2, 2.94); g.stroke(); g.beginPath(); g.moveTo(170, 207); g.lineTo(170, 222); g.stroke();
    g.textAlign = "center"; font(22); write("Antippen und sprechen", 170, 306);
  }
}

const STORE_URL = "https://apps.apple.com/app/scriptable/id1405459188";
const SEEN = "happen-scriptable";

// info = { goal, eaten, meals }, extra = { cloud, url, key } (öffentliche Supabase-Angaben)
export function widgetStudio(info, extra) {
  const cfg = load();
  sheet("Widgets", (body) => {
    const canvas = h("canvas", { class: "widget-preview", role: "img", "aria-label": "Vorschau des Widgets" });
    const chips = (list, field, label) => {
      const row = h("div", { class: "chips", role: "group", "aria-label": label }, list.map(([id, name]) => h("button", { type: "button", text: name, "data-id": id, "aria-pressed": String(cfg[field] === id), onclick: () => {
        cfg[field] = id; [...row.children].forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.id === id))); update();
      } })));
      return row;
    };
    const color = (key, label) => {
      const input = h("input", { type: "color", value: cfg.custom[key], "aria-label": label });
      input.addEventListener("input", () => { cfg.custom[key] = input.value; update(); });
      return h("label", { class: "swatch" }, input, h("span", { text: label }));
    };
    const title = h("input", { type: "text", maxlength: "18", placeholder: "Eigene Überschrift (optional)", "aria-label": "Überschrift" });
    title.value = cfg.custom.title;
    title.addEventListener("input", () => { cfg.custom.title = title.value; update(); });
    const designer = h("div", { class: "designer" }, h("div", { class: "swatches" }, color("a", "Oben"), color("b", "Unten"), color("text", "Schrift"), color("accent", "Farbe")), title);
    function update() { designer.hidden = cfg.style !== "eigenes"; save(cfg); drawPreview(canvas, cfg, info); }

    // Fertige Datei für Scriptable: kein Code zum Kopieren, der Skriptname stimmt automatisch.
    const template = fetch("widget/happen-widget.js").then((r) => { if (!r.ok) throw new Error(); return r.text(); });
    template.catch(() => {});
    const getFile = async () => {
      try {
        const config = { type: cfg.type, style: cfg.style, custom: cfg.custom, app: location.href.split(/[?#]/)[0], url: extra.cloud ? extra.url : "", key: extra.cloud ? extra.key : "" };
        const script = (await template).replace("__CONFIG__", () => JSON.stringify(config));
        const json = JSON.stringify({ always_run_in_app: false, icon: { color: "orange", glyph: "utensils" }, name: "Happen", script, share_sheet_inputs: [] });
        const file = new File([json], "Happen.scriptable", { type: "text/plain" });
        if (navigator.canShare?.({ files: [file] })) {
          try { await navigator.share({ files: [file] }); finish(); return; } catch (e) { if (e.name === "AbortError") return; }
        }
        const link = h("a", { href: URL.createObjectURL(file), download: file.name });
        document.body.append(link); link.click(); link.remove();
        setTimeout(() => URL.revokeObjectURL(link.href), 60000);
        toast("Datei geladen: in „Dateien“ öffnen und mit Scriptable teilen");
        finish();
      } catch { toast("Das Widget konnte nicht erstellt werden."); }
    };
    // Ein Knopf für alles: beim ersten Mal in den App Store, danach das Widget an Scriptable übergeben.
    // Eine Webseite kann nicht prüfen, ob Scriptable installiert ist, darum merkt sie sich den Schritt.
    let stage = localStorage.getItem(SEEN) ? "give" : "store";
    const main = h("button", { type: "button", class: "primary", onclick: () => {
      if (stage === "give") return getFile();
      window.open(STORE_URL, "_blank", "noopener");
      localStorage.setItem(SEEN, "1"); stage = "give"; label();
    } });
    const hint = h("p", { class: "fine widget-hint", role: "status" });
    const other = h("button", { type: "button", class: "secondary", onclick: () => {
      if (stage === "store") localStorage.setItem(SEEN, "1"); else localStorage.removeItem(SEEN);
      stage = stage === "store" ? "give" : "store"; label();
    } });
    function label() {
      main.textContent = stage === "store" ? "Widget hinzufügen" : "Widget an Scriptable übergeben";
      other.textContent = stage === "store" ? "Scriptable ist schon installiert" : "Scriptable fehlt noch";
      hint.textContent = stage === "store" ? "Öffnet zuerst den App Store für die kostenlose App Scriptable." : "Lade Scriptable, komm hierher zurück, tippe auf den Knopf und wähle „Scriptable“.";
    }
    function finish() { hint.textContent = "Fast fertig: Home-Bildschirm lange drücken, „Scriptable“ als Widget hinzufügen und das Skript „Happen“ wählen."; }
    label();
    const send = () => {
      const data = { day: info.day, goal: info.goal, eaten: info.eaten, meals: info.meals.slice(-8) };
      location.href = `scriptable:///run/Happen?data=${encodeURIComponent(JSON.stringify(data))}`;
    };

    body.append(canvas, chips(TYPES, "type", "Widget"), h("h3", { text: "Stil" }), chips(LOOKS, "style", "Stil"), designer,
      h("h3", { text: "Anleitung" }),
      h("ol", { class: "steps" },
        h("li", { text: "Tippe unten auf „Widget hinzufügen“ und lade Scriptable (kostenlos, nur einmal nötig)." }),
        h("li", { text: "Zurück in Happen: „Widget an Scriptable übergeben“ antippen und im Teilen-Menü „Scriptable“ wählen." }),
        h("li", { text: "Fehlt Scriptable dort: „In Dateien sichern“, dann die Datei in „Dateien“ antippen oder mit Scriptable teilen." }),
        h("li", { text: "Home-Bildschirm lange drücken, „Scriptable“ als Widget hinzufügen, Skript „Happen“ wählen. „When Interacting“ so lassen, wie es ist." })),
      main, hint, other,
      extra.cloud ? null : h("button", { type: "button", class: "secondary", text: "Heutige Zahlen ans Widget senden", onclick: send }),
      h("p", { class: "fine", text: "Mehrere Widgets: Trag im Widget unter „Parameter“ uhr, heute, tipp oder ki ein, dahinter wahlweise blau, dunkel, weiss, weihnachten, 2027, eigenes oder auto." }),
      h("p", { class: "fine", text: extra.cloud ? "Deine Widgets sind zuerst gesperrt. Tippe auf eins und melde dich einmal mit deinem Happen-Konto an." : "Ohne Online-Konto holt sich das Widget die Zahlen nicht selbst. Tippe nach dem Eintragen auf „Zahlen ans Widget senden“." }));
    update(); pop(canvas);
  });
}
