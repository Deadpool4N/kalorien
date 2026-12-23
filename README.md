# Happen – Kalorientracker

Webseite für iPhone und iPad, mit eigenem Home-Bildschirm-Icon, Winterdesign und Silvester-Feuerwerk.

## Schritt 1: Auf GitHub stellen (Gerätemodus)

1. Auf github.com ein neues Repository anlegen, z. B. `happen`.
2. ZIP entpacken und **den Inhalt des Ordners** hochladen ("uploading an existing file"; alle Dateien und Ordner reinziehen, am besten am PC).
3. Im Repository: **Settings → Pages → Deploy from a branch → `main` / `(root)` → Save**.
4. Nach ein bis zwei Minuten läuft die Seite unter `https://deadpool4n.github.io/kalorien/`.
5. iPhone: in Safari öffnen → **Teilen → Zum Home-Bildschirm → Hinzufügen**.

So funktioniert schon alles außer Foto-/TikTok-Erkennung, Widget und geräteübergreifenden Konten.
Essen als Text erkennt die eingebaute Tabelle (Richtwerte).

## Schritt 2: Online-Konten, KI und Widget (ca. 20 Minuten)

1. Auf supabase.com ein kostenloses Projekt anlegen (Region Frankfurt).
2. **SQL Editor**: den ganzen Inhalt von `supabase/setup.sql` einfügen und ausführen.
3. **Authentication → Sign In / Providers**: "Allow new users to sign up" **ausschalten** (Konten legt nur die Function an). Der Anbieter "Email" bleibt an.
4. **Edge Functions → Deploy a new function → Via Editor**: zwei Functions mit genau diesen Namen anlegen und den Code aus `supabase/functions/<name>/index.ts` einfügen: `account`, `analyze`. Bei beiden **"Verify JWT" ausschalten** (die Anmeldung prüft der Code selbst).
5. Einen Gemini-API-Schlüssel auf aistudio.google.com erstellen.
6. **Edge Functions → Secrets**:
   - `GEMINI_API_KEY` = dein Schlüssel
   - `ALLOWED_ORIGIN` = `https://deadpool4n.github.io` (ohne Pfad)
   - empfohlen: `INVITE_CODE` = ein geheimes Wort, damit sich nicht Fremde anmelden
   - optional: `GEMINI_MODEL` (Standard `gemini-3.8-flash`)
7. In `config.js` die **Project URL** und den **Publishable key** eintragen (bei `INVITE_CODE` auch `INVITE_REQUIRED: true`) und die Datei auf GitHub speichern.

Niemals den **Secret key**, den `service_role`-Key oder den Gemini-Schlüssel ins GitHub-Repository schreiben.

Konten aus dem Gerätemodus werden nicht übernommen; lege online ein neues an.

## KI ohne Supabase

Unter **Profil → KI einschalten** einen eigenen Gemini-Schlüssel einfügen. Dann beantwortet der Assistent Fragen und erkennt Essen auf Fotos. TikTok-Links liest nur der Online-Modus.
Hast du die Function `analyze` schon angelegt, spiele die neue Version ein.

## Assistent

Ohne KI-Schlüssel: dein Tag, Essensideen, Rezepte, Rechnen, Uhrzeit, Wetter (Open-Meteo, Suchbegriff Ort) und Nachschlagen (Wikipedia). Ortsname und Suchbegriff gehen dabei an diese Dienste.
Mit KI-Schlüssel: freie Fragen mit dem schnellen Modell; bei Rezepten wird die Google-Suche versucht (in der Gratis-Stufe oft gesperrt).
Die Siri-Stimme ist für Webseiten nicht verfügbar; die Stimme wählst du im Profil.

## Aussehen

Profil → Aussehen: **Blau** (normal), **Dunkel**, **Weiß**. Das Icon auf dem iPhone-Home-Bildschirm ändert sich nicht von selbst; das 2027-Icon bekommt, wer die Seite ab 2027 neu hinzufügt. Achtung: Wer die App vom Home-Bildschirm löscht, verliert im Gerätemodus seine Daten.

## Widgets

Profil → **Widgets und eigenes Design**: Kalorienuhr, Heute gegessen, Essenstipp, KI sprechen; Stile Blau, Dunkel, Weiß, Weihnachten, 2027 oder eigene Farben.
Dafür die kostenlose App **Scriptable**: „Widget holen“ tippen und die Datei `Happen.scriptable` mit Scriptable öffnen. Eine Webseite kann keine eigenen iOS-Widgets anlegen; auf den Home-Bildschirm legt man das Widget selbst. Mit Online-Konto aktualisieren sich die Widgets selbst, im Gerätemodus über den Knopf "Zahlen ans Widget senden".
Mit Online-Konto sind die Widgets zuerst gesperrt: auf ein Widget tippen und in Scriptable einmal mit dem Happen-Konto anmelden. Das Passwort wird nicht gespeichert. Im Gerätemodus gibt es keine Sperre.

## Sicherheit

- Online: Row Level Security – jedes Konto sieht nur eigene Einträge und Fotos. Fotos liegen in einem privaten Speicher.
- Passwörter speichert Supabase nur als Hash. Es gibt keine E-Mail, also **kein Zurücksetzen**.
- Fotos werden vor dem Speichern neu kodiert, Standortdaten sind damit entfernt.
- Strenge Content-Security-Policy, keine fremden Skripte zur Laufzeit.
- Gerätemodus: Daten mit AES-256-GCM verschlüsselt, Schlüssel per PBKDF2 aus dem Passwort. Solange du angemeldet bist, kann jeder mit deinem entsperrten Gerät die App öffnen.
- Alle Seiten unter `deadpool4n.github.io` teilen sich einen Browser-Speicher. Veröffentliche dort keine fremden oder ungeprüften Skripte.
- KI: Text, Foto oder TikTok-Beschreibung gehen an Google Gemini. In der Gratis-Stufe darf Google diese Inhalte zur Verbesserung seiner Produkte nutzen.
- Keine Software ist zu 100 % sicher, und niemand Unabhängiges hat diese App geprüft.

## TikTok

Gelesen werden die **Beschreibung und das Vorschaubild**, nicht das Video selbst. Stehen die Zutaten nur im Video, schreib sie ins Textfeld dazu.

## Jahreszeiten (nach der Uhr des Geräts)

| Zeitraum | Design |
| --- | --- |
| bis 31.12.2026 | Winter mit Schnee |
| 1.1.2027, 0–3 Uhr | Feuerwerk und große 2027 |
| 1.1.2027, 3–24 Uhr | Feuerwerk |
| ab 2.1.2027 | Ohne Effekte, neues 2027-Icon |

Zum Anschauen vorab: **Profil → Design-Vorschau**.
