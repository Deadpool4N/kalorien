// Der Assistent: antippen, sprechen oder tippen.
import { h, iconButton, pullToClose } from "./ui.js";
import { parseFood } from "./foods.js";
import { findRecipes, searchLink, calculate, smallTalk, weather, lookup } from "./brain.js";
import { speak, unlock, stopSpeaking, soundOn, setSound } from "./voice.js";

const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
const history = []; // letzte Fragen und Antworten, damit Nachfragen verstanden werden

export function openAssistant(ctx) {
  const layer = document.getElementById("layer");
  if (layer.querySelector(".assist")) return;
  let rec = null, spoken = "", ticket = 0, timer;

  const answer = h("p", { class: "assist-answer", "aria-live": "polite", text: "Was kann ich für dich tun?" });
  const extra = h("div", { class: "assist-extra" });
  const again = h("button", { type: "button", class: "chip", hidden: true, onclick: () => speak(spoken, true) }, ctx.icon("speaker"), h("span", { text: "Vorlesen" }));
  const input = h("input", { type: "text", enterkeyhint: "send", placeholder: "Schreib oder diktiere", "aria-label": "Nachricht an den Assistenten", autocomplete: "off", maxlength: "300" });
  const orb = h("div", { class: "orb big" }, h("i"), h("i"), h("i"));
  const form = h("form", { class: "assist-form" }, input,
    Recognition && iconButton("mic", "Sprechen", listen, "mic"),
    h("button", { type: "submit", class: "iconbtn go", "aria-label": "Senden" }, ctx.icon("send")));
  const tries = h("div", { class: "chips suggestions" }, ["Was habe ich heute gegessen?", "Was könnte ich noch essen?", "Schlag mir gute Rezepte vor"].map((q) => h("button", { type: "button", text: q, onclick: () => { unlock(); handle(q); } })));
  const mute = iconButton(soundOn() ? "speaker" : "mute", "Sprachausgabe an oder aus", () => {
    setSound(!soundOn());
    mute.replaceChildren(ctx.icon(soundOn() ? "speaker" : "mute"));
  }, "assist-mute");
  const card = h("div", { class: "assist-card" }, mute, orb, answer, again, extra, tries, form);
  const root = h("div", { class: "assist", role: "dialog", "aria-label": "Assistent" }, h("div", { class: "glow" }), h("div", { class: "shade", onclick: close }), card, iconButton("close", "Assistent schließen", close, "assist-x"));
  form.addEventListener("submit", (e) => { e.preventDefault(); unlock(); handle(input.value); });
  layer.append(root);
  pullToClose(card, card, close);
  root.getBoundingClientRect();
  root.classList.add("open");
  input.focus({ preventScroll: true });
  const onKey = (e) => { if (e.key === "Escape") close(); };
  addEventListener("keydown", onKey);

  function close() {
    removeEventListener("keydown", onKey);
    ticket++; clearInterval(timer);
    rec?.abort(); stopSpeaking();
    root.classList.remove("open");
    setTimeout(() => root.remove(), 350);
  }

  // Antwort zeigen und vorlesen; links = [[Text, Adresse]]
  function say(text, { links = [], cards = [], read = text } = {}) {
    answer.textContent = text;
    answer.classList.toggle("long", text.length > 110);
    spoken = read;
    again.hidden = !window.speechSynthesis;
    extra.replaceChildren(...cards, ...links.filter(([, url]) => /^https:\/\//.test(url)).map(([label, url]) => h("a", { class: "chip link", href: url, target: "_blank", rel: "noopener noreferrer", text: label })));
    card.scrollTop = 0;
    speak(read);
  }

  function busy(label) {
    const t0 = Date.now();
    stopSpeaking(); extra.replaceChildren(); again.hidden = true;
    answer.classList.remove("long");
    root.classList.add("listening");
    answer.textContent = label;
    clearInterval(timer);
    timer = setInterval(() => { answer.textContent = `${label} ${Math.round((Date.now() - t0) / 1000)} s`; }, 1000);
  }
  const done = () => { clearInterval(timer); root.classList.remove("listening"); };

  function listen() {
    if (rec) { rec.stop(); return; }
    unlock();
    rec = new Recognition();
    rec.lang = "de-DE"; rec.interimResults = true;
    rec.onresult = (e) => {
      input.value = Array.from(e.results, (r) => r[0].transcript).join("");
      if (e.results[e.results.length - 1].isFinal) handle(input.value);
    };
    rec.onerror = () => { say("Ich höre dich nicht. Tippe unten ins Feld und nutze das Mikrofon der Tastatur."); input.focus(); };
    rec.onend = () => { rec = null; root.classList.remove("listening"); };
    root.classList.add("listening");
    answer.textContent = "Ich höre zu.";
    try { rec.start(); } catch { rec.onerror(); rec.onend(); }
  }

  const recipeCard = (r) => h("details", { class: "recipe" },
    h("summary", {}, h("b", { text: r.name }), h("small", { text: `${r.kcal} kcal, ${r.protein} g Eiweiß, ${r.min} Minuten` })),
    h("p", { text: r.ingredients.replace(/(^|, )(\d+ (?:g |ml |tl |scheibe )?)(\p{L})/gu, (m, a, b, c) => a + b + c.toUpperCase()) }),
    h("p", { text: r.steps }),
    h("div", { class: "chips" },
      h("button", { type: "button", text: "Vorlesen", onclick: () => speak(`${r.name}. Zutaten: ${r.ingredients}. ${r.steps}`, true) }),
      h("button", { type: "button", text: "Eintragen", onclick: () => { close(); ctx.add("text", r.ingredients, true); } })));

  async function askAi(q, mine, search) {
    busy(search ? "Ich suche im Netz." : "Ich überlege.");
    try {
      const { goal, total, entries } = ctx.today();
      const context = `Jetzt: ${new Date().toLocaleString("de-DE")}. Tagesziel ${goal} kcal, heute gegessen ${total} kcal: ${entries.map((e) => `${e.title} (${e.kcal})`).join(", ") || "noch nichts"}`;
      const res = await ctx.ask(q, context, history.slice(-6), search);
      if (mine !== ticket) return true;
      history.push({ q, a: res.answer });
      say(res.answer, { links: res.links || [] });
      return true;
    } catch (e) {
      if (mine !== ticket) return true;
      say(e.message);
      return false;
    } finally { if (mine === ticket) done(); }
  }

  async function handle(raw) {
    const q = raw.trim();
    if (!q) return;
    const mine = ++ticket;
    done(); input.value = ""; tries.hidden = true;
    const s = q.toLowerCase();
    const { goal, total, entries } = ctx.today();
    const left = goal - total;
    const question = /\?\s*$/.test(s) || /^(wie|was|wer|wo|wann|warum|wieso|weshalb|welche|kann|kannst|darf|soll|sollte|ist|sind|hat|gibt|erklär|erzähl|schlag|zeig|such|empfiehl|hilf)/.test(s);

    const g = s.match(/ziel\D*?(\d{4})/);
    if (g) { const v = await ctx.setGoal(+g[1]); return say(`Dein Tagesziel ist jetzt ${v} Kalorien.`); }
    if (/(lösch|entfern).*(letzt)/.test(s)) {
      const gone = await ctx.removeLast();
      return say(gone ? `„${gone.title}“ ist gelöscht.` : "Heute gibt es nichts zu löschen.");
    }
    if (/tiktok\.com/.test(s)) { close(); return ctx.add("tiktok", q); }

    // Rezepte und Essensideen
    const wantsRecipes = /rezept/.test(s);
    if (wantsRecipes || /(was|etwas).*(könnte|kann|soll|darf).*(essen|kochen|trinken)|essensidee|hunger/.test(s)) {
      if (ctx.aiReady()) {
        const prompt = wantsRecipes ? `${q} Nenne 3 gut bewertete Rezepte mit ungefähren Kalorien pro Portion.` : `${q} Mache 3 konkrete Vorschläge, die zu meinem Tag passen.`;
        if (await askAi(prompt, mine, wantsRecipes) || mine !== ticket) return;
      }
      const list = findRecipes(q, left, ctx.meal());
      const intro = left > 150 ? `Du hast noch ${left} Kalorien. Wie wäre es damit:` : "Dein Tagesziel ist fast erreicht. Wenn du Hunger hast, ist trotzdem etwas Gutes okay:";
      return say(intro, { cards: list.map(recipeCard), links: [["Mehr Rezepte im Internet", searchLink(q)]], read: `${intro} ${list.map((r) => `${r.name}, ${r.kcal} Kalorien`).join(". ")}.` });
    }

    if (/was (habe|hab) ich.*gestern|gestern gegessen/.test(s)) {
      const list = await ctx.yesterday();
      return say(list.length ? `Gestern: ${list.map((e) => e.title).join(", ")}. Zusammen ${list.reduce((n, e) => n + e.kcal, 0)} Kalorien.` : "Für gestern steht nichts drin.");
    }
    if (/(wie ?viel|wieviel|was).*(noch|übrig).*(kalorien|kcal|übrig|frei)|(kalorien|kcal).*(noch|übrig)|wie ?viel (habe|hab) ich noch|\brest\b/.test(s))
      return say(left > 0 ? `Heute sind noch ${left} Kalorien übrig.` : `Du hast dein Tagesziel von ${goal} Kalorien erreicht.`);
    if (/was (habe|hab) ich|heute gegessen\?|zusammenfass/.test(s))
      return say(entries.length ? `Heute: ${entries.map((e) => `${e.title} mit ${e.kcal} Kalorien`).join(", ")}. Zusammen ${total} Kalorien, noch ${Math.max(0, left)} übrig.` : "Heute steht noch nichts drin.");

    const quick = calculate(q) || smallTalk(q);
    if (quick) return say(quick);
    if (/wetter|regnet|wie warm|wie kalt/.test(s)) {
      busy("Ich schaue nach.");
      const w = await weather(q);
      if (mine !== ticket) return;
      done(); return say(w.text, w);
    }

    const { items } = parseFood(q);
    if (question) {
      if (items.length && /kalorien|kcal|eiweiß|protein|fett|kohlenhydrat/.test(s))
        return say(items.map((i) => `${i.grams} Gramm ${i.name} haben etwa ${i.kcal} Kalorien, ${Math.round(i.protein)} Gramm Eiweiß, ${Math.round(i.carbs)} Gramm Kohlenhydrate und ${Math.round(i.fat)} Gramm Fett.`).join(" "));
      if (ctx.aiReady()) return askAi(q, mine, false);
      busy("Ich schlage nach.");
      const found = await lookup(q);
      if (mine !== ticket) return;
      done();
      if (found) return say(found.text, found);
      return say("Das weiß ich ohne KI nicht. Du schaltest sie im Profil unter „KI einschalten“ ein.", { links: [["Im Internet suchen", `https://www.google.com/search?q=${encodeURIComponent(q)}`]] });
    }
    if (items.length || ctx.aiReady()) { close(); return ctx.add("text", q, true); }
    say("Das kenne ich noch nicht. Versuch es mit Lebensmittel und Menge, etwa „200 g Nudeln“.");
  }
}
