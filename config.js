// Leer lassen = Gerätemodus (Konten und Daten bleiben verschlüsselt auf diesem Gerät).
// Für echte Konten, KI-Erkennung, TikTok und Widget: siehe README.md, Schritt 2.
// Beide Werte dürfen öffentlich sein. NIEMALS den "secret"- oder "service_role"-Key hier eintragen!
window.HAPPEN_CONFIG = {
  SUPABASE_URL: "",             // z. B. "https://abcdxyz.supabase.co"
  SUPABASE_PUBLISHABLE_KEY: "", // beginnt mit "sb_publishable_"
  INVITE_REQUIRED: false,       // true, wenn du das Secret INVITE_CODE gesetzt hast
};
