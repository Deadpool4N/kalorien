// Offline-Speicher nur für die App-Dateien. Deine Daten und API-Antworten werden nie hier abgelegt.
const CACHE = "happen-v19";
const FILES = ["./", "index.html", "styles.css", "config.js", "vendor/supabase.js", "vendor/qrcode.js", "js/app.js", "js/ui.js", "js/icons.js", "js/foods.js", "js/store.js", "js/fx.js", "js/snow.js", "js/assistant.js", "js/ai.js", "js/brain.js", "js/voice.js", "js/widgets.js", "widget/happen-widget.js", "manifest.webmanifest", "icons/apple-touch-icon.png", "icons/icon-192.png", "icons/icon-192-2027.png", "icons/apple-touch-icon-2027.png", "manifest-2027.webmanifest", "icons/favicon-winter.png", "icons/favicon-party.png"];

self.addEventListener("install", (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  // Erst das Netz (damit Updates ankommen), sonst der Zwischenspeicher.
  e.respondWith(fetch(e.request.url, { cache: "no-cache" }).then((res) => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
    return res;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
