// Der Assistent: antippen, sprechen oder tippen.
import { h, iconButton } from "./ui.js";
import { parseFood } from "./foods.js";

const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;

export function openAssistant(ctx) {
  const layer = document.getElementById("layer");
  if (layer.querySelector(".assist")) return;
  let rec = null, voice = false;

  const answer = h("p", { class: "assist-answer", "aria-live": "polite", text: "Was hast du gegessen?" });
  const hint = h("p", { class: "assist-hint", text: "Zum Beispiel: „2 Eier und ein Brötchen“ oder „Wie viel habe ich noch?“" });
  const input = h("input", { type: "text", enterkeyhint: "send", placeholder: "Schreib oder diktiere", "aria-label": "Nachricht an den Assistenten", autocomplete: "off", maxlength: "300" });
  const orb = h("div", { class: "orb big" }, h("i"), h("i"), h("i"));
  const form = h("form", { class: "assist-form" }, input,
    Recognition && iconButton("mic", "Sprechen", listen, "mic"),
    h("button", { type: "submit", class: "iconbtn go", "aria-label": "Senden" }));
  const card = h("div", { class: "assist-card" }, orb, answer, hint, form);
  const root = h("div", { class: "assist", role: "dialog", "aria-label": "Assistent" }, h("div", { class: "glow" }), h("div", { class: "shade", onclick: close }), card, iconButton("close", "Assistent schließen", close, "assist-x"));
  form.querySelector(".go").append(ctx.icon("send"));
  form.addEventListener("submit", (e) => { e.preventDefault(); voice = false; handle(input.value); });
  layer.append(root);
  root.getBoundingClientRect();
  root.classList.add("open");
  input.focus({ preventScroll: true });
  const onKey = (e) => { if (e.key === "Escape") close(); };
  addEventListener("keydown", onKey);

  function close() {
    removeEventListener("keydown", onKey);
    rec?.abort(); window.speechSynthesis?.cancel();
    root.classList.remove("open");
    setTimeout(() => root.remove(), 350);
  }

  function say(text) {
    answer.textContent = text;
    if (voice && window.speechSynthesis) {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text); u.lang = "de-DE"; speechSynthesis.speak(u);
    }
  }

  function listen() {
    if (rec) { rec.stop(); return; }
    rec = new Recognition();
    rec.lang = "de-DE"; rec.interimResults = true;
    rec.onresult = (e) => {
      input.value = Array.from(e.results, (r) => r[0].transcript).join("");
      if (e.results[e.results.length - 1].isFinal) { voice = true; handle(input.value); }
    };
    rec.onerror = () => { say("Ich höre dich nicht. Tippe unten ins Feld und nutze das Mikrofon der Tastatur."); input.focus(); };
    rec.onend = () => { rec = null; root.classList.remove("listening"); };
    root.classList.add("listening");
    say("Ich höre zu.");
    voice = false;
    try { rec.start(); } catch { rec.onerror(); rec.onend(); }
  }

  async function handle(raw) {
    const q = raw.trim();
    if (!q) return;
    input.value = "";
    const s = q.toLowerCase();
    const { goal, total, entries } = ctx.today();

    const g = s.match(/ziel\D*?(\d{4})/);
    if (g) { const v = await ctx.setGoal(+g[1]); return say(`Dein Tagesziel ist jetzt ${v} Kalorien.`); }
    if (/(wie ?viel|wieviel|was).*(noch|übrig)|rest/.test(s))
      return say(total < goal ? `Heute sind noch ${goal - total} Kalorien übrig.` : `Du hast dein Tagesziel von ${goal} Kalorien erreicht.`);
    if (/was habe ich|was hab ich|heute gegessen|zusammenfass/.test(s))
      return say(entries.length ? `Heute: ${entries.map((e) => e.title).join(", ")}. Zusammen ${total} Kalorien.` : "Heute steht noch nichts drin.");
    if (/(lösch|entfern).*(letzt)/.test(s)) {
      const done = await ctx.removeLast();
      return say(done ? `„${done.title}“ ist gelöscht.` : "Heute gibt es nichts zu löschen.");
    }
    if (/tiktok\.com/.test(s)) { close(); return ctx.add("tiktok", q); }
    if (/^(hallo|hi|hey)\b/.test(s)) return say("Hallo. Sag mir, was du gegessen hast.");
    const { items } = parseFood(q);
    if (items.length || ctx.cloud) { close(); return ctx.add("text", q, true); }
    say("Das kenne ich noch nicht. Versuch es mit Lebensmittel und Menge, etwa „200 g Nudeln“.");
  }
}
