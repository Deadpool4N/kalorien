// Datenspeicher. Zwei Betriebsarten:
//  cloud = Supabase (echte Konten, Row Level Security)
//  local = nur dieses Gerät, mit AES-GCM verschlüsselt (Schlüssel aus dem Passwort)
import { askGemini, estimateGemini } from "./ai.js";
const CFG = window.HAPPEN_CONFIG || {};
export const CLOUD = Boolean(CFG.SUPABASE_URL && CFG.SUPABASE_PUBLISHABLE_KEY);
export const INVITE = CLOUD && CFG.INVITE_REQUIRED === true;
export const FUNCTIONS_URL = CLOUD ? `${CFG.SUPABASE_URL.replace(/\/$/, "")}/functions/v1` : "";

export const USERNAME_RE = /^[a-z0-9_]{3,20}$/;
export const PASSWORD_MIN = 10;

export function checkCredentials(username, password) {
  if (!USERNAME_RE.test(username)) return "Benutzername: 3 bis 20 Zeichen, nur a–z, 0–9 und _.";
  if (password.length < PASSWORD_MIN) return `Das Passwort braucht mindestens ${PASSWORD_MIN} Zeichen.`;
  if (password.length > 72) return "Das Passwort darf höchstens 72 Zeichen haben.";
  if (password.toLowerCase().includes(username) || /^(.)\1+$/.test(password) || /^(0123456789|1234567890|passwort12|password12|qwertz1234)/i.test(password))
    return "Das Passwort ist zu leicht zu erraten.";
  return "";
}

const randomHex = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => b.toString(16).padStart(2, "0")).join("");

/* ---------- Gerätemodus ---------- */
function idb() {
  return new Promise((res, rej) => {
    const r = indexedDB.open("happen", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("kv");
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function kv(mode, fn) {
  const db = await idb();
  return new Promise((res, rej) => {
    const tx = db.transaction("kv", mode);
    const req = fn(tx.objectStore("kv"));
    tx.oncomplete = () => { res(req.result); db.close(); };
    tx.onerror = () => rej(tx.error);
  });
}
const get = (k) => kv("readonly", (s) => s.get(k));
const put = (k, v) => kv("readwrite", (s) => s.put(v, k));
const del = (k) => kv("readwrite", (s) => s.delete(k));

async function deriveKey(password, salt) {
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", salt, iterations: 600000, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}
async function seal(key, obj) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(JSON.stringify(obj)));
  return { iv, data };
}
async function open(key, box) {
  return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: box.iv }, key, box.data)));
}

function localStore() {
  let user = null, key = null, data = null;
  const save = async () => {
    const rec = await get(`user:${user}`);
    await put(`user:${user}`, { salt: rec.salt, box: await seal(key, data) });
  };
  return {
    async init() {
      const s = await get("session");
      if (!s) return null;
      try {
        const rec = await get(`user:${s.user}`);
        data = await open(s.key, rec.box); user = s.user; key = s.key;
        return user;
      } catch { await del("session"); return null; }
    },
    async signup(name, password) {
      if (await get(`user:${name}`)) throw new Error("Diesen Benutzernamen gibt es schon.");
      const salt = crypto.getRandomValues(new Uint8Array(16));
      key = await deriveKey(password, salt);
      data = { goal: 2000, entries: [] };
      await put(`user:${name}`, { salt, box: await seal(key, data) });
      user = name; await put("session", { user, key });
      return user;
    },
    async login(name, password) {
      const rec = await get(`user:${name}`);
      try {
        if (!rec) throw 0;
        const k = await deriveKey(password, rec.salt);
        data = await open(k, rec.box); key = k; user = name;
      } catch { throw new Error("Benutzername oder Passwort stimmt nicht."); }
      await put("session", { user, key });
      return user;
    },
    async logout() { await del("session"); user = key = data = null; },
    async deleteAccount() { await del(`user:${user}`); await this.logout(); },
    async getGoal() { return data.goal; },
    async setGoal(g) { data.goal = g; await save(); },
    async list(from, to) { return data.entries.filter((e) => e.day >= from && e.day <= to).sort((a, b) => a.created - b.created); },
    async add(entry, photo) {
      const e = { ...entry, id: crypto.randomUUID(), created: entry.created || Date.now(), photo: photo ? { dataUrl: photo.dataUrl } : null };
      data.entries.push(e);
      try { await save(); } catch (err) { data.entries.pop(); throw new Error("Der Speicher auf diesem Gerät ist voll."); }
      return e;
    },
    async remove(e) { data.entries = data.entries.filter((x) => x.id !== e.id); await save(); },
    async restore(e) { data.entries.push(e); await save(); },
    async purge() {},
    async photoUrl(e) { return e.photo ? e.photo.dataUrl : null; },
    aiReady: () => Boolean(data?.aiKey),
    async setAiKey(k) { data.aiKey = k; await save(); },
    async analyze(input) { return data.aiKey ? estimateGemini(data.aiKey, input) : null; },
    async ask(question, context, history, search) { return askGemini(data.aiKey, question, context, history, search); },
    async widgetToken() { throw new Error("Das Widget braucht die Online-Konten (README, Schritt 2)."); },
  };
}

/* ---------- Cloud-Modus ---------- */
function cloudStore() {
  const sb = window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: "happen-auth" },
  });
  // .invalid ist laut Internet-Standard nie zustellbar: es gibt keine echte E-Mail-Adresse.
  const mail = (name) => `${name}@happen.invalid`;
  let uid = null;
  const urls = new Map();
  const must = ({ data, error }) => { if (error) throw new Error("Das hat nicht geklappt. Prüfe deine Verbindung."); return data; };
  async function fn(name, body) {
    const { data, error } = await sb.functions.invoke(name, { body });
    if (error) {
      let msg = "Der Server ist gerade nicht erreichbar.";
      try { msg = (await error.context.json()).error || msg; } catch {}
      throw new Error(msg);
    }
    return data;
  }
  const row = (r) => ({ id: r.id, day: r.day, meal: r.meal, title: r.title, kcal: r.kcal, protein: +r.protein, carbs: +r.carbs, fat: +r.fat, items: r.items, created: Date.parse(r.created_at), photoPath: r.photo_path });
  const record = (e) => ({ id: e.id, user_id: uid, day: e.day, meal: e.meal, title: e.title, kcal: e.kcal, protein: e.protein, carbs: e.carbs, fat: e.fat, items: e.items, photo_path: e.photoPath || null, created_at: new Date(e.created).toISOString() });
  const nameOf = (session) => session.user.email.split("@")[0];
  return {
    async init() {
      const { data } = await sb.auth.getSession();
      if (!data.session) return null;
      uid = data.session.user.id;
      return nameOf(data.session);
    },
    async login(name, password) {
      const { data, error } = await sb.auth.signInWithPassword({ email: mail(name), password });
      if (error) throw new Error(error.status === 429 ? "Zu viele Versuche. Warte kurz." : "Benutzername oder Passwort stimmt nicht.");
      uid = data.user.id;
      return name;
    },
    async signup(name, password, invite) {
      await fn("account", { action: "signup", username: name, password, invite });
      return this.login(name, password);
    },
    async logout() { await sb.auth.signOut(); uid = null; urls.clear(); },
    async deleteAccount() { await fn("account", { action: "delete" }); await sb.auth.signOut({ scope: "local" }); uid = null; },
    async getGoal() { return must(await sb.from("profiles").select("goal").eq("id", uid).single()).goal; },
    async setGoal(goal) { must(await sb.from("profiles").update({ goal }).eq("id", uid)); },
    async list(from, to) { return must(await sb.from("entries").select("*").gte("day", from).lte("day", to).order("created_at")).map(row); },
    async add(entry, photo) {
      const e = { ...entry, id: crypto.randomUUID(), created: entry.created || Date.now(), photoPath: null };
      if (photo) {
        e.photoPath = `${uid}/${e.id}.jpg`;
        must(await sb.storage.from("food").upload(e.photoPath, photo.blob, { contentType: "image/jpeg" }));
      }
      const res = await sb.from("entries").insert(record(e));
      if (res.error && e.photoPath) await sb.storage.from("food").remove([e.photoPath]);
      must(res);
      return e;
    },
    async remove(e) { must(await sb.from("entries").delete().eq("id", e.id)); },
    async restore(e) { must(await sb.from("entries").insert(record(e))); },
    async purge(e) { if (e.photoPath) await sb.storage.from("food").remove([e.photoPath]); },
    async photoUrl(e) {
      if (!e.photoPath) return null;
      const hit = urls.get(e.photoPath);
      if (hit && hit.until > Date.now()) return hit.url;
      const { data } = await sb.storage.from("food").createSignedUrl(e.photoPath, 3600);
      if (!data) return null;
      urls.set(e.photoPath, { url: data.signedUrl, until: Date.now() + 3000000 });
      return data.signedUrl;
    },
    aiReady: () => true,
    async analyze(input) { return fn("analyze", input); },
    async ask(question, context, history, search) { return fn("analyze", { question, context, history, search }); },
    async widgetToken() {
      const token = randomHex(32);
      const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
      const hash = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
      must(await sb.from("widget_tokens").upsert({ user_id: uid, token_hash: hash }));
      return token;
    },
  };
}

function dataToBlob(photo) {
  const [, b64] = photo.dataUrl.split(",");
  return new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], { type: "image/jpeg" });
}

export const store = CLOUD ? cloudStore() : localStore();

// Foto verkleinern. Neu kodiert = Standort und andere EXIF-Daten sind weg.
export async function shrinkPhoto(file) {
  const img = new Image();
  const src = URL.createObjectURL(file);
  try {
    img.src = src;
    await img.decode();
    const scale = Math.min(1, 900 / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    const dataUrl = c.toDataURL("image/jpeg", 0.78);
    return { dataUrl, blob: dataToBlob({ dataUrl }) };
  } finally { URL.revokeObjectURL(src); }
}
