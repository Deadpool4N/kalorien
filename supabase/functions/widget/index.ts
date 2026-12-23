// Liefert dem Widget nur die Tageszahlen. Function "widget" anlegen, "Verify JWT" AUS.
import { createClient } from "npm:@supabase/supabase-js@2";

const secret = () => {
  const keys = Deno.env.get("SUPABASE_SECRET_KEYS");
  return keys ? JSON.parse(keys).default : Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
};
const admin = createClient(Deno.env.get("SUPABASE_URL")!, secret(), { auth: { persistSession: false } });

Deno.serve(async (req) => {
  const token = req.headers.get("x-widget-token") ?? "";
  const day = new URL(req.url).searchParams.get("day") ?? "";
  if (!/^[0-9a-f]{64}$/.test(token) || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return Response.json({ error: "ungültig" }, { status: 400 });
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  const hash = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
  const { data: row } = await admin.from("widget_tokens").select("user_id").eq("token_hash", hash).maybeSingle();
  if (!row) return Response.json({ error: "unbekannt" }, { status: 401 });
  const [{ data: profile }, { data: entries }] = await Promise.all([
    admin.from("profiles").select("goal").eq("id", row.user_id).single(),
    admin.from("entries").select("title, kcal").eq("user_id", row.user_id).eq("day", day),
  ]);
  const eaten = (entries ?? []).reduce((a, e) => a + e.kcal, 0);
  return Response.json({ goal: profile?.goal ?? 2000, eaten, meals: (entries ?? []).slice(-8) }, { headers: { "cache-control": "no-store" } });
});
