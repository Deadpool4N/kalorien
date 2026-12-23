// Konto anlegen und löschen. In Supabase als Function "account" anlegen, "Verify JWT" AUS.
import { createClient } from "npm:@supabase/supabase-js@2";

const secret = () => {
  const keys = Deno.env.get("SUPABASE_SECRET_KEYS");
  return keys ? JSON.parse(keys).default : Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
};
const admin = createClient(Deno.env.get("SUPABASE_URL")!, secret(), { auth: { persistSession: false } });
const cors = {
  "Access-Control-Allow-Origin": Deno.env.get("ALLOWED_ORIGIN") || "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reply = (body: unknown, status = 200) => Response.json(body, { status, headers: cors });
const sha = async (s: string) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s))), (b) => b.toString(16).padStart(2, "0")).join("");

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply({ error: "Nicht erlaubt." }, 405);
  try {
    const body = await req.json();

    if (body.action === "signup") {
      const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "?";
      const { data: ok } = await admin.rpc("hit_limit", { p_bucket: `signup:${await sha(ip)}`, p_max: 5 });
      if (!ok) return reply({ error: "Heute wurden zu viele Konten erstellt. Versuch es morgen." }, 429);

      const code = Deno.env.get("INVITE_CODE");
      if (code && (await sha(String(body.invite ?? ""))) !== (await sha(code))) return reply({ error: "Der Einladungscode stimmt nicht." }, 403);

      const username = String(body.username ?? "");
      const password = String(body.password ?? "");
      if (!/^[a-z0-9_]{3,20}$/.test(username)) return reply({ error: "Ungültiger Benutzername." }, 400);
      if (password.length < 10 || password.length > 72 || password.toLowerCase().includes(username)) return reply({ error: "Das Passwort ist zu schwach." }, 400);

      const { data: all } = await admin.rpc("hit_limit", { p_bucket: "signup:all", p_max: 200 });
      if (!all) return reply({ error: "Heute wurden zu viele Konten erstellt. Versuch es morgen." }, 429);

      const { data, error } = await admin.auth.admin.createUser({ email: `${username}@happen.invalid`, password, email_confirm: true });
      if (error) {
        const taken = error.code === "email_exists" || /already/i.test(error.message);
        return reply({ error: taken ? "Diesen Benutzernamen gibt es schon." : "Das Konto konnte nicht erstellt werden." }, taken ? 409 : 400);
      }
      const { error: profileError } = await admin.from("profiles").insert({ id: data.user.id, username });
      if (profileError) {
        await admin.auth.admin.deleteUser(data.user.id);
        return reply({ error: "Das Konto konnte nicht erstellt werden." }, 500);
      }
      return reply({ ok: true });
    }

    if (body.action === "delete") {
      const token = req.headers.get("authorization")?.replace(/^Bearer /i, "") ?? "";
      const { data } = await admin.auth.getUser(token);
      if (!data.user) return reply({ error: "Bitte melde dich neu an." }, 401);
      const id = data.user.id;
      for (;;) {
        const { data: files, error } = await admin.storage.from("food").list(id, { limit: 100 });
        if (error) throw error;
        if (!files.length) break;
        const { error: rmError } = await admin.storage.from("food").remove(files.map((f) => `${id}/${f.name}`));
        if (rmError) throw rmError;
      }
      const { error } = await admin.auth.admin.deleteUser(id);
      if (error) throw error;
      return reply({ ok: true });
    }
    return reply({ error: "Unbekannte Aktion." }, 400);
  } catch (e) {
    console.error(e instanceof Error ? e.message : "error");
    return reply({ error: "Serverfehler." }, 500);
  }
});
