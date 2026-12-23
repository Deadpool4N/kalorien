// Antworten ohne KI-Schlüssel: Rezepte, Essensideen, Uhrzeit, Rechnen, Wetter, Wikipedia.
import { parseFood } from "./foods.js";

const R = (name, meal, min, ingredients, steps) => {
  const items = parseFood(ingredients).items;
  return { name, meal, min, ingredients, steps, kcal: items.reduce((a, i) => a + i.kcal, 0), protein: Math.round(items.reduce((a, i) => a + i.protein, 0)) };
};
export const RECIPES = [
  R("Bananen-Porridge", "fruehstueck", 10, "50 g haferflocken, 200 ml milch, 1 banane, 1 tl honig", "Haferflocken mit Milch unter Rühren 4 Minuten köcheln. Banane in Scheiben und Honig darauf."),
  R("Skyr mit Beeren und Müsli", "fruehstueck", 5, "200 g skyr, 100 g beeren, 30 g müsli", "Skyr in eine Schüssel geben, Beeren und Müsli darüber."),
  R("Rührei auf Brot mit Tomate", "fruehstueck", 10, "2 eier, 1 scheibe brot, 1 tomate, 5 g butter", "Eier verquirlen, in Butter langsam stocken lassen, salzen. Auf Brot mit Tomatenscheiben anrichten."),
  R("Nudeln mit Tomaten-Gemüse-Soße", "mittag", 25, "250 g nudeln, 150 g tomatensoße, 100 g paprika, 100 g champignons, 10 g parmesan, 5 ml olivenöl", "Etwa 100 g trockene Nudeln kochen (ergibt rund 250 g). Paprika und Pilze in Öl anbraten, Soße dazu, mit Nudeln und Parmesan mischen."),
  R("Hähnchen-Reis-Pfanne mit Brokkoli", "mittag", 25, "150 g hähnchen, 180 g reis, 200 g brokkoli, 15 ml sojasoße, 10 ml öl", "Hähnchen in Öl anbraten, Brokkoli mit etwas Wasser 5 Minuten mitgaren, gekochten Reis und Sojasoße unterheben."),
  R("Wrap mit Hähnchen und Gemüse", "mittag", 15, "1 wrap, 100 g hähnchen, 50 g salat, 1 tomate, 50 g joghurt", "Hähnchen anbraten. Wrap mit Joghurt bestreichen, alles darauf, eng einrollen."),
  R("Linsensuppe mit Karotten", "abend", 30, "150 g linsen, 2 karotten, 150 g kartoffeln, 1 zwiebel, 10 ml öl", "Zwiebel in Öl andünsten, Gemüse würfeln, mit Linsen und Brühe 20 Minuten kochen. Mit Essig und Pfeffer abschmecken."),
  R("Ofenkartoffeln mit Kräuterquark", "abend", 40, "300 g kartoffeln, 200 g quark, 100 g gurke, 10 ml olivenöl", "Kartoffeln halbieren, mit Öl 35 Minuten bei 200 Grad backen. Quark mit Kräutern und Gurkenraspeln verrühren."),
  R("Lachs mit Kartoffeln und Spinat", "abend", 30, "125 g lachs, 200 g kartoffeln, 150 g spinat, 10 ml öl", "Kartoffeln kochen. Lachs in Öl je Seite 4 Minuten braten, Spinat in derselben Pfanne zusammenfallen lassen."),
  R("Kichererbsen-Salat mit Feta", "abend", 10, "150 g kichererbsen, 100 g gurke, 1 tomate, 40 g feta, 10 ml olivenöl", "Alles klein schneiden, mit Öl, Zitrone, Salz und Pfeffer mischen."),
  R("Apfel mit Erdnussbutter", "snack", 3, "1 apfel, 15 g erdnussbutter", "Apfel in Spalten schneiden und in die Erdnussbutter dippen."),
  R("Joghurt mit Honig und Nüssen", "snack", 3, "150 g joghurt, 1 tl honig, 10 g nüsse", "Joghurt mit Honig und gehackten Nüssen toppen."),
  R("Gemüsesticks mit Hummus", "snack", 8, "1 karotte, 100 g gurke, 100 g paprika, 50 g hummus", "Gemüse in Stifte schneiden und mit Hummus essen."),
];

export function findRecipes(q, left, meal) {
  const words = q.toLowerCase().split(/[^\p{L}]+/u).filter((w) => w.length > 3 && !/rezept|schlag|gute|beste|paar|essen|könnte|bitte|noch|heute|mach|such|vorschl|internet/.test(w));
  const wanted = /frühstück/i.test(q) ? "fruehstueck" : /mittag/i.test(q) ? "mittag" : /abend/i.test(q) ? "abend" : /snack|kleinigkeit/i.test(q) ? "snack" : meal;
  const score = (r) => words.filter((w) => `${r.name} ${r.ingredients}`.toLowerCase().includes(w)).length * 10 + (r.meal === wanted ? 3 : 0) + (r.kcal <= Math.max(left, 250) ? 2 : 0) + Math.random();
  return [...RECIPES].sort((a, b) => score(b) - score(a)).slice(0, 4);
}
export const searchLink = (q) => {
  const topic = q.toLowerCase().replace(/[^\p{L} ]/gu, " ").replace(/\b(schlag|schlage|mir|ein|paar|gute|beste|besten|rezepte?|vor|für|mit|bitte|was|könnte|ich|noch|essen|such|suche|heraus|raus|im|internet|zeig|zeige)\b/g, " ").trim().replace(/\s+/g, " ");
  return `https://www.chefkoch.de/rs/s0/${encodeURIComponent(topic || "schnell und einfach")}/Rezepte.html`;
};

// Rechnen ohne eval: Zahlen und + - * /, Punkt vor Strich, sowie Prozent von
export function calculate(q) {
  const s = q.toLowerCase().replace(/,/g, ".").replace(/(was ist|wie viel ist|wieviel ist|rechne|=|\?)/g, " ").replace(/\bplus\b/g, "+").replace(/\bminus\b/g, "-").replace(/\b(mal)\b|x|×/g, "*").replace(/\b(geteilt durch|durch)\b|:|÷/g, "/").trim();
  const pct = s.match(/^(\d+(?:\.\d+)?)\s*(?:%|prozent)\s*von\s*(\d+(?:\.\d+)?)$/);
  let value;
  if (pct) value = (pct[1] / 100) * pct[2];
  else {
    if (!/^\s*\d+(\.\d+)?(\s*[-+*/]\s*\d+(\.\d+)?)+\s*$/.test(s)) return null;
    const t = s.match(/\d+(\.\d+)?|[-+*/]/g);
    const sum = [+t[0]];
    for (let i = 1; i < t.length; i += 2) {
      const n = +t[i + 1];
      if (t[i] === "*") sum.push(sum.pop() * n); else if (t[i] === "/") sum.push(sum.pop() / n); else sum.push(t[i] === "-" ? -n : n);
    }
    value = sum.reduce((a, b) => a + b, 0);
  }
  return Number.isFinite(value) ? `Das ergibt ${Math.round(value * 1000) / 1000}.`.replace(/(\d)\.(\d)/, "$1,$2") : "Durch null kann man nicht teilen.";
}

export function smallTalk(q, now = new Date()) {
  const s = q.toLowerCase();
  const days = (m, d) => { const a = new Date(now.getFullYear(), now.getMonth(), now.getDate()); let t = new Date(now.getFullYear(), m, d); if (t < a) t = new Date(now.getFullYear() + 1, m, d); return Math.round((t - a) / 864e5); };
  if (/wie (spät|viel uhr)|uhrzeit/.test(s)) return `Es ist ${now.toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" })} Uhr.`;
  if (/welcher tag|welches datum|den wievielten|datum heute/.test(s)) return `Heute ist ${now.toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}.`;
  if (/(wie lange|wie viele tage|wann).*(silvester|neujahr)/.test(s)) return days(11, 31) ? `Bis Silvester sind es noch ${days(11, 31)} Tage.` : "Heute ist Silvester.";
  if (/(wie lange|wie viele tage|wann).*(weihnacht|heiligabend)/.test(s)) return days(11, 24) ? `Bis Heiligabend sind es noch ${days(11, 24)} Tage.` : "Heute ist Heiligabend.";
  if (/^(hallo|hi|hey|guten)\b/.test(s)) return "Hallo. Frag mich etwas oder sag mir, was du gegessen hast.";
  if (/wie geht.?s|wie geht es dir/.test(s)) return "Mir geht es gut, danke. Und dir?";
  if (/^(danke|dankeschön)/.test(s)) return "Gern geschehen.";
  if (/wer bist du|was kannst du/.test(s)) return "Ich bin der Assistent von Happen. Ich kenne deinen Tag, schlage Rezepte vor, rechne, sage dir das Wetter und beantworte Fragen.";
  return null;
}

const getJson = async (url) => { const r = await fetch(url, { signal: AbortSignal.timeout(15000), referrerPolicy: "no-referrer" }); if (!r.ok) throw 0; return r.json(); };

export async function weather(q) {
  const city = q.match(/\b(?:in|für)\s+([\p{L} .-]{2,40}?)(?:\s+(?:heute|morgen|aus)\b|[?!]|$)/iu)?.[1]?.trim();
  if (!city) return { text: "Für welchen Ort? Frag zum Beispiel: „Wie wird das Wetter in Berlin?“" };
  try {
    const place = (await getJson(`https://geocoding-api.open-meteo.com/v1/search?count=1&language=de&name=${encodeURIComponent(city)}`)).results?.[0];
    if (!place) return { text: `Den Ort ${city} finde ich nicht.` };
    const d = (await getJson(`https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=2`)).daily;
    const i = /morgen/i.test(q) ? 1 : 0;
    return { text: `${i ? "Morgen" : "Heute"} in ${place.name}: ${Math.round(d.temperature_2m_min[i])} bis ${Math.round(d.temperature_2m_max[i])} Grad, Regenwahrscheinlichkeit ${d.precipitation_probability_max[i]} Prozent.`, links: [["Daten: Open-Meteo.com", "https://open-meteo.com/"]] };
  } catch { return { text: "Das Wetter konnte ich gerade nicht abrufen." }; }
}

export async function lookup(q) {
  const topic = q.replace(/[?!.]+$/g, "").replace(/^(wer|was|wo)\s+(ist|war|sind|waren|bedeutet|liegt)\s+(eigentlich\s+)?((der|die|das|ein|eine)\s+)?|^(erklär|erzähl)e?\s+(mir\s+)?(was\s+)?(über\s+)?/i, "").trim();
  if (!topic || topic === q.trim()) return null;
  try {
    const data = await getJson(`https://de.wikipedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrlimit=1&gsrsearch=${encodeURIComponent(topic)}&prop=extracts|info&inprop=url&exintro=1&explaintext=1&exsentences=2`);
    const page = Object.values(data.query?.pages || {})[0];
    if (!page?.extract) return null;
    return { text: page.extract.slice(0, 500), links: [[`Wikipedia: ${page.title}`, page.fullurl]] };
  } catch { return null; }
}
