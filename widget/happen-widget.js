// Happen-Widget für die App "Scriptable". Diesen Code nicht weitergeben: er enthält deinen Schlüssel.
const URL_ = "__URL__";
const TOKEN = "__TOKEN__";
const APP = "__APP__";

const now = new Date();
const day = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

let data = null;
try {
  const req = new Request(`${URL_}?day=${day}`);
  req.headers = { "x-widget-token": TOKEN };
  const json = await req.loadJSON();
  if (json.goal) data = json;
} catch (e) {}

const w = new ListWidget();
const bg = new LinearGradient();
bg.colors = [new Color("#0e1b36"), new Color("#2a4585")];
bg.locations = [0, 1];
w.backgroundGradient = bg;
w.url = APP;
w.refreshAfterDate = new Date(Date.now() + 15 * 60 * 1000);

function ring(share) {
  const d = new DrawContext();
  d.size = new Size(240, 240);
  d.opaque = false;
  d.respectScreenScale = true;
  for (let i = 0; i < 200; i++) {
    const a = (i / 200) * Math.PI * 2 - Math.PI / 2;
    d.setFillColor(i / 200 < share ? new Color("#ffb02e") : new Color("#ffffff", 0.18));
    d.fillEllipse(new Rect(120 + Math.cos(a) * 104 - 11, 120 + Math.sin(a) * 104 - 11, 22, 22));
  }
  const left = data.goal - data.eaten;
  d.setTextAlignedCenter();
  d.setTextColor(Color.white());
  d.setFont(Font.boldRoundedSystemFont(58));
  d.drawTextInRect(String(Math.abs(left)), new Rect(0, 72, 240, 70));
  d.setFont(Font.mediumSystemFont(22));
  d.drawTextInRect(left >= 0 ? "kcal übrig" : "über Ziel", new Rect(0, 142, 240, 30));
  return d.getImage();
}

if (data) {
  const img = w.addImage(ring(Math.min(1, data.eaten / data.goal)));
  img.centerAlignImage();
} else {
  const t = w.addText("Keine Verbindung. Öffne Happen und kopiere den Widget-Code neu.");
  t.textColor = Color.white();
  t.font = Font.mediumSystemFont(13);
}

if (config.runsInWidget) Script.setWidget(w);
else await w.presentSmall();
Script.complete();
