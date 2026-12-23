// Alle Symbole sind selbst gezeichnet (24er Raster). Keine Emojis, keine Icon-Bibliothek.
const P = {
  plate: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.5"/>',
  chart: '<path d="M5 20v-6M12 20V5M19 20v-9"/>',
  person: '<circle cx="12" cy="8" r="4"/><path d="M4.5 20.5c1.2-4 4-5.500 7.500-5.500s6.300 1.500 7.500 5.500"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  camera: '<path d="M4 8.500a2 2 0 0 1 2-2h1.500L9 4.500h6l1.500 2H18a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/><circle cx="12" cy="12.500" r="3.500"/>',
  link: '<path d="M9.500 14.500l5-5"/><path d="M11 6.500l1.500-1.500a4.600 4.600 0 0 1 6.500 6.500L17.500 13"/><path d="M13 17.500L11.500 19A4.600 4.600 0 0 1 5 12.500L6.500 11"/>',
  text: '<path d="M4 6h16M4 12h16M4 18h9"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3"/>',
  send: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  left: '<path d="M14.500 5l-7 7 7 7"/>',
  right: '<path d="M9.500 5l7 7-7 7"/>',
  trash: '<path d="M4 7h16M9 7V4.500h6V7M6.500 7l1 12.500h9l1-12.500"/>',
  check: '<path d="M4.500 12.500l5 5 10-11"/>',
  widget: '<rect x="3.500" y="3.500" width="7.500" height="7.500" rx="2.200"/><rect x="13" y="3.500" width="7.500" height="7.500" rx="2.200"/><rect x="3.500" y="13" width="17" height="7.500" rx="2.500"/>',
  lock: '<rect x="5" y="10.500" width="14" height="10" rx="3"/><path d="M8 10.500V8a4 4 0 0 1 8 0v2.500"/>',
  share: '<path d="M12 15V3.500M8 7l4-3.500L16 7"/><path d="M8 10.500H6.500a1 1 0 0 0-1 1V19a1.500 1.500 0 0 0 1.500 1.500h10A1.500 1.500 0 0 0 18.500 19v-7.500a1 1 0 0 0-1-1H16"/>',
  qr: '<rect x="3.500" y="3.500" width="7" height="7" rx="1.500"/><rect x="13.500" y="3.500" width="7" height="7" rx="1.500"/><rect x="3.500" y="13.500" width="7" height="7" rx="1.500"/><path d="M14 14h2.500v2.500M20.500 14v.100M14 20.500h.100M17.500 20.500h3V17"/>',
  speaker: '<path d="M4 9.500h3.500L12 5.500v13l-4.500-4H4z"/><path d="M15.500 9a4 4 0 0 1 0 6M18 6.500a7.500 7.500 0 0 1 0 11"/>',
  mute: '<path d="M4 9.500h3.500L12 5.500v13l-4.500-4H4z"/><path d="M16 9.500l5 5M21 9.500l-5 5"/>',
  spark: '<path d="M12 3.500l2 6.500 6.500 2-6.500 2-2 6.500-2-6.500-6.500-2 6.500-2z"/>',
  // Mahlzeiten
  sunrise: '<path d="M3 18h18M6.500 18a5.500 5.500 0 0 1 11 0M12 4v4M4.500 10l2 2M19.500 10l-2 2"/>',
  sun: '<circle cx="12" cy="12" r="4.500"/><path d="M12 2.500v2.500M12 19v2.500M2.500 12H5M19 12h2.500M5.300 5.300l1.800 1.800M16.900 16.900l1.800 1.800M18.700 5.300l-1.800 1.800M7.100 16.900l-1.800 1.800"/>',
  moon: '<path d="M19.500 14.500A8 8 0 0 1 9.500 4.500a8 8 0 1 0 10 10z"/>',
  apple: '<path d="M12 8c-2-2-7-1.500-7 4 0 4 3 8.500 5 8.500 1 0 1-.700 2-.700s1 .700 2 .700c2 0 5-4.500 5-8.500 0-5.500-5-6-7-4z"/><path d="M12 8c0-2.500 1-4 3-4.500"/>',
};

export function icon(name, cls = "") {
  const t = document.createElement("template");
  t.innerHTML = `<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.900" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || ""}</svg>`;
  return t.content.firstChild;
}

// App-Zeichen: ein Teller, aus dem ein Happen fehlt.
export function logo(year) {
  const t = document.createElement("template");
  t.innerHTML = `<svg class="logo" viewBox="0 0 100 100" aria-hidden="true">
  <path fill="#ffb02e" d="M50 8a42 42 0 1 0 42 42c-6 1-11-2-12-7-7 1-12-4-11-10-7 0-11-5-9-12-5-2-9-7-10-13z"/>
  <circle cx="47" cy="54" r="23" fill="none" stroke="#fff7e8" stroke-width="6"/>
  <circle cx="47" cy="54" r="8" fill="#e8456b"/>
  ${year ? '<rect x="12" y="70" width="76" height="28" rx="14" fill="#e8456b" stroke="#fff7e8" stroke-width="3"/><text x="50" y="91" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="900" font-size="21" fill="#fff">2027</text>' : ""}</svg>`;
  return t.content.firstChild;
}
