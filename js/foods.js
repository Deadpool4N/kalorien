// Kleine eingebaute Nährwert-Tabelle (Richtwerte pro 100 g / 100 ml) und Texterkennung.
// Zeile: Namen|kcal|Eiweiß|Kohlenhydrate|Fett|Portion in g|Stück in g
const RAW = `
apfel,äpfel|52|0.3|14|0.2|150|150
banane,bananen|89|1.1|23|0.3|120|120
birne,birnen|57|0.4|15|0.1|160|160
orange,orangen,apfelsine|47|0.9|12|0.1|150|150
mandarine,mandarinen,clementine,clementinen|53|0.8|13|0.3|150|75
erdbeeren,erdbeere|32|0.7|8|0.3|150|15
trauben,weintrauben|69|0.7|18|0.2|125|5
wassermelone,melone|30|0.6|8|0.2|250|
mango|60|0.8|15|0.4|200|200
ananas|50|0.5|13|0.1|150|
kiwi,kiwis|61|1.1|15|0.5|75|75
blaubeeren,heidelbeeren,himbeeren,beeren|50|1|11|0.4|100|
avocado,avocados|160|2|9|15|100|150
tomate,tomaten|18|0.9|3.9|0.2|120|100
gurke,gurken|15|0.7|3.6|0.1|100|400
paprika|31|1|6|0.3|150|150
karotte,karotten,möhre,möhren|41|0.9|10|0.2|80|80
brokkoli|34|2.8|7|0.4|200|
spinat|23|2.9|3.6|0.4|150|
salat,blattsalat|15|1.4|2.9|0.2|100|
gemüse|40|2|7|0.3|200|
zwiebel,zwiebeln|40|1.1|9|0.1|80|80
champignons,pilze|22|3.1|3.3|0.3|100|
mais|96|3.4|19|1.5|100|
erbsen|81|5.4|14|0.4|120|
kidneybohnen,bohnen|110|7|17|0.5|120|
linsen|116|9|20|0.4|150|
kichererbsen|164|8.9|27|2.6|120|
kartoffel,kartoffeln|80|2|17|0.1|200|90
süßkartoffel,süßkartoffeln|90|1.6|21|0.1|200|180
pommes,pommes frites,fritten|290|3.4|38|14|150|
kartoffelpüree,püree|90|2|14|3|220|
reis|130|2.7|28|0.3|180|
nudeln,pasta,spaghetti,penne,fusilli|150|5.5|30|1|220|
gnocchi|150|3.5|32|0.5|200|
couscous,bulgur|120|3.8|23|0.3|180|
haferflocken,porridge,oats|370|13|59|7|50|
müsli,granola|420|10|62|13|60|
cornflakes,cerealien|375|7|84|1|40|
brot,vollkornbrot,graubrot|230|8|43|1.8|50|50
toast,toastbrot|265|8|49|3.5|25|25
brötchen,semmel,schrippe|270|9|52|2|60|60
croissant,croissants|410|8|45|22|60|60
brezel,breze|300|9|57|3.5|85|85
baguette|270|9|55|1.5|80|
wrap,tortilla|310|8|50|8|65|65
pizza|260|11|31|10|350|350
burger,hamburger,cheeseburger|260|13|24|12|220|220
döner,dönerkebab|215|13|22|8|400|400
dürüm|220|12|24|8|400|400
currywurst|230|10|9|17|250|
bratwurst,würstchen,wurst|290|13|1|26|100|100
salami|380|20|1|33|30|8
schinken|130|20|1|5|30|20
hähnchen,hühnchen,hähnchenbrust,chicken,pute|140|27|0|3|150|150
nuggets,chicken nuggets|270|15|17|16|120|20
schnitzel|260|19|14|14|180|180
hackfleisch,hack|240|18|0|18|125|
rindfleisch,steak,rind|200|27|0|10|180|180
schweinefleisch,schwein|220|24|0|13|150|
lachs|208|20|0|13|125|125
thunfisch|116|26|0|1|100|
fischstäbchen|200|13|17|9|150|30
fisch|120|22|0|3|150|
tofu|120|13|2|7|150|
ei,eier,spiegelei,spiegeleier|150|13|1|10|60|60
rührei|170|11|2|13|150|
omelett,omelette|160|11|1|12|180|
milch|64|3.4|4.8|3.5|200|
hafermilch,haferdrink|46|1|7|1.5|200|
joghurt,jogurt|65|4|5|3|150|150
skyr,magerquark,quark|66|11|4|0.3|200|
pudding|110|3|17|3|150|150
käse,gouda,emmentaler|360|25|1|28|30|25
mozzarella|250|18|2|19|125|125
feta|270|14|4|21|50|
parmesan|400|36|3|27|15|
frischkäse|250|6|4|23|30|
butter|740|0.7|0.6|82|10|
margarine|720|0.2|0.4|80|10|
öl,olivenöl,rapsöl|880|0|0|100|10|
sahne|300|2.4|3|30|50|
mayonnaise,mayo|700|1|2|77|20|
ketchup|110|1.3|26|0.1|20|
senf|90|6|5|5|10|
pesto|450|5|6|45|40|
tomatensoße,tomatensauce,soße,sauce|60|1.5|9|2|120|
sojasoße,sojasauce|60|8|6|0|15|
hummus|300|8|14|23|50|
nutella,nussnougatcreme|540|6|58|31|20|
marmelade,konfitüre|250|0.4|60|0.1|20|
honig|304|0.3|82|0|20|
zucker|400|0|100|0|5|3
mehl|350|10|73|1|100|
erdnussbutter,erdnussmus|600|25|16|50|20|
nüsse,mandeln,walnüsse,cashews,erdnüsse|610|20|15|52|30|
schokolade|540|7|57|31|25|100
schokoriegel,riegel|490|6|60|24|50|50
proteinriegel|360|32|32|11|55|55
keks,kekse,plätzchen,cookie,cookies|480|6|65|22|30|12
lebkuchen|390|6|70|9|40|40
spekulatius|470|7|68|19|30|8
stollen|400|6|50|19|80|
kuchen,torte|350|5|45|17|100|100
muffin,muffins|380|5|48|19|90|90
donut,donuts,krapfen,berliner|400|6|47|21|70|70
pfannkuchen,pancake,pancakes,crêpe,crepes|200|7|27|7|150|75
waffel,waffeln|320|7|40|15|80|80
eis,eiscreme|200|3.5|24|10|100|50
chips|540|6|52|34|50|
popcorn|400|10|70|8|50|
gummibärchen,fruchtgummi|340|7|77|0|50|2
cola,limo,limonade,fanta,sprite|42|0|10.6|0|330|
saft,orangensaft,apfelsaft|45|0.5|10|0.1|250|
smoothie|55|0.7|12|0.2|250|
energydrink,energy drink|45|0|11|0|250|
eistee|30|0|7|0|330|
wasser,tee|0|0|0|0|300|
kaffee,espresso|2|0.1|0|0|150|
cappuccino,latte macchiato,latte,milchkaffee|50|3|5|2|250|
kakao,heiße schokolade|80|3.5|11|2.5|250|
bier|43|0.5|3|0|330|
wein,glühwein,punsch|90|0.1|9|0|200|
sushi|145|6|27|1.5|250|30
lasagne|150|8|13|7|350|
suppe|50|2|6|2|300|
curry|120|7|9|6|350|
bolognese|120|8|6|7|200|
carbonara|220|9|24|10|350|
auflauf|140|7|12|7|350|
sandwich|250|11|28|10|180|180
maultaschen|190|8|24|7|250|40
spätzle|160|6|29|2|200|
knödel,klöße,kloß|110|3|23|0.5|200|100
rotkohl,sauerkraut|45|1.5|7|0.5|150|
gans,gänsebraten,ente|330|17|0|29|180|
raclette|340|24|1|27|100|
proteinshake,shake|80|15|3|1|300|
`;

export const FOODS = RAW.trim().split("\n").map((line) => {
  const [names, kcal, p, c, f, portion, piece] = line.split("|");
  const list = names.split(",");
  return { name: list[0], names: list, kcal: +kcal, p: +p, c: +c, f: +f, portion: +portion, piece: piece ? +piece : 0 };
});

const NUMBERS = { ein: 1, eine: 1, einen: 1, einem: 1, einer: 1, eins: 1, zwei: 2, drei: 3, vier: 4, fünf: 5, sechs: 6, sieben: 7, acht: 8, neun: 9, zehn: 10, halbe: 0.5, halben: 0.5, halber: 0.5, halbes: 0.5, "½": 0.5 };
const UNITS = [
  [/^(kg|kilo)$/, () => 1000], [/^(g|gr|gramm)$/, () => 1], [/^(ml|milliliter)$/, () => 1], [/^(l|liter)$/, () => 1000],
  [/^(el|esslöffel)$/, () => 15], [/^(tl|teelöffel)$/, () => 5], [/^(glas|gläser)$/, () => 250], [/^(tasse|tassen)$/, () => 200],
  [/^(dose|dosen)$/, () => 330], [/^(flasche|flaschen)$/, () => 500], [/^(becher)$/, () => 200], [/^(handvoll)$/, () => 30],
  [/^(prise|prisen)$/, () => 1], [/^(scheibe|scheiben)$/, (f) => f?.piece || 30], [/^(kugel|kugeln)$/, () => 50],
  [/^(stück|stücke|stk|x)$/, (f) => f?.piece || f?.portion || 100],
  [/^(portion|portionen|teller|schüssel|schale)$/, (f) => f?.portion || 250],
];

function findFood(words) {
  const text = ` ${words} `;
  let best = null, len = 0;
  for (const food of FOODS) for (const n of food.names) {
    if (n.length > len && text.includes(` ${n} `)) { best = food; len = n.length; }
  }
  if (best) return best;
  // zusammengesetzte Wörter: "Vollkornnudeln", "Hähnchenschnitzel" (das Grundwort steht hinten)
  for (const w of words.split(" ")) for (const food of FOODS) for (const n of food.names) {
    if (n.length >= 4 && n.length > len && w.endsWith(n)) { best = food; len = n.length; }
  }
  return best;
}

export function parseFood(input) {
  const cleaned = input.toLowerCase()
    .replace(/https?:\/\/\S+|#[\p{L}\d_]+|@[\p{L}\d_.]+/gu, " ")
    .replace(/(\d),(\d)/g, "$1.$2")
    .replace(/(\d)\s*(kg|g|gr|ml|l|el|tl|x)(?![\p{L}])/gu, "$1 $2 ");
  const parts = cleaned.split(/,|;|\n|\+|&|•|\bund\b|\bmit\b|\bplus\b|\bdazu\b|\bsowie\b/);
  const items = [], unknown = [];
  for (const part of parts) {
    const words = part.replace(/[^\p{L}\d.½ -]/gu, " ").replace(/-/g, " ").split(/\s+/).filter(Boolean);
    if (!words.length) continue;
    let qty = null, unit = null;
    const rest = [];
    for (let w of words) {
      w = w.replace(/\.$/, "");
      if (qty === null && /^\d+(\.\d+)?$/.test(w)) { qty = +w; continue; }
      if (qty === null && w in NUMBERS) { qty = NUMBERS[w]; continue; }
      const u = !unit && UNITS.find(([re]) => re.test(w));
      if (u) { unit = u[1]; continue; }
      rest.push(w);
    }
    const food = findFood(rest.join(" "));
    if (!food) {
      const label = rest.filter((w) => !/^(ich|habe|hab|gegessen|getrunken|heute|zum|zu|der|die|das|den|etwas|noch|auch|bitte|füge|hinzu|trage|ein)$/.test(w)).join(" ");
      if (label.length > 2) unknown.push(label.slice(0, 60));
      continue;
    }
    let grams;
    if (unit) grams = (qty ?? 1) * unit(food);
    else if (qty !== null) grams = qty >= 20 ? qty : qty * (food.piece || food.portion);
    else grams = food.portion;
    items.push(toItem(food, Math.min(5000, Math.round(grams))));
  }
  return { items, unknown };
}

export function toItem(food, grams) {
  const k = grams / 100;
  return { name: cap(food.name), grams, kcal: Math.round(food.kcal * k), protein: +(food.p * k).toFixed(1), carbs: +(food.c * k).toFixed(1), fat: +(food.f * k).toFixed(1) };
}
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
