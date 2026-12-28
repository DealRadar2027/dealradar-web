/* ---------- Er der kommet en ny udgave af siden? ---------- */
// Browseren gemmer siden, og et faneblad kan stå åbent i dagevis. Når man kommer tilbage til det, spørger vi, om der er en nyere.
// Står man på forsiden uden at være i gang med noget, henter siden sig selv igen. Ellers spørger vi først
const UDGAVE = Date.parse(document.lastModified); let udgTid = 0;
async function nyUdgave(){
  if (document.hidden || !(UDGAVE > 0) || Date.now() - udgTid < 12e4 || !$("nyUdgave").hidden) return; udgTid = Date.now();
  try {
    const r = await fetch(location.pathname + "?u=" + Math.floor(Date.now() / 12e4), {method:"HEAD", cache:"no-store"}), t = Date.parse(r.headers.get("last-modified")); if (!r.ok || !(t > UDGAVE + 1000)) return;
    let sidst = 0; try { sidst = Number(sessionStorage.getItem("udgave")); sessionStorage.setItem("udgave", t); } catch { return; }
    const rolig = !location.hash && !$("forside").hidden && scrollY < 200 && ![...document.querySelectorAll("#forside input:is([type=search],[type=text])")].some(x => x.value !== x.defaultValue) && !document.querySelector("dialog[open]");
    if (rolig && sidst !== t) hentUdgave(); else $("nyUdgave").hidden = false;
  } catch {}
}
// "reload" spørger altid serveren igen, så den gamle udgave ikke bliver brugt
async function hentUdgave(){ try { await fetch(location.pathname, {cache:"reload"}); } catch {} location.reload(); }
$("nyUdgaveJa").onclick = hentUdgave; $("nyUdgaveNej").onclick = () => { $("nyUdgave").hidden = true; udgTid = Date.now() + 36e5; };
document.addEventListener("visibilitychange", nyUdgave); addEventListener("pageshow", () => setTimeout(nyUdgave, 2500)); setInterval(nyUdgave, 6e5);
