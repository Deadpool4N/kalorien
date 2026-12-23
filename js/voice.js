// Vorlesen mit der besten deutschen Stimme des Geräts. Siri-Stimmen gibt Apple Webseiten nicht.
const synth = window.speechSynthesis;
const read = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, v); } catch {} };

export const canSpeak = Boolean(synth);
export const soundOn = () => read("happen-sound") !== "off";
export const setSound = (on) => { write("happen-sound", on ? "on" : "off"); if (!on) synth?.cancel(); };

const rank = (v) => (/siri/i.test(v.name) ? 6 : 0) + (/premium/i.test(v.name + v.voiceURI) ? 5 : 0) + (/enhanced|erweitert/i.test(v.name + v.voiceURI) ? 4 : 0) + (/anna|petra|helena|google deutsch|natural/i.test(v.name) ? 3 : 0) - (/eloquence|eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley/i.test(v.name + v.voiceURI) ? 5 : 0);
export const germanVoices = () => (synth?.getVoices() || []).filter((v) => v.lang.replace("_", "-").toLowerCase().startsWith("de")).sort((a, b) => rank(b) - rank(a));
export const chosenVoice = () => { const all = germanVoices(); return all.find((v) => v.voiceURI === read("happen-voice")) || all[0]; };
export const chooseVoice = (uri) => write("happen-voice", uri);

// force: auf Knopfdruck auch bei ausgeschaltetem Ton vorlesen
export function speak(text, force = false) {
  if (!synth || (!force && !soundOn())) return;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text.replace(/[*#_`„“]/g, ""));
  u.lang = "de-DE";
  u.rate = 1.03;
  const v = chosenVoice();
  if (v) u.voice = v;
  synth.speak(u);
}
// iPhone erlaubt Sprechen nur, wenn es direkt beim Antippen einmal gestartet wurde.
export const unlock = () => { if (synth && soundOn()) synth.speak(new SpeechSynthesisUtterance(" ")); };
export const stopSpeaking = () => synth?.cancel();
germanVoices();
