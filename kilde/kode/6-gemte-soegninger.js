/* ---------- Gemte søgninger ---------- */
const kravUden = f => Object.fromEntries(Object.entries(f).filter(([k, v]) => v && k !== "gemte"));   // "Kun mine gemte" ligger i browseren
const fuldForm = k => Object.fromEntries(FIELDS.map(id => [id, k[id] ?? ($(id).type === "checkbox" ? false : "")]));
function visGemSoeg(f){
  $("gemsoeg").hidden = !login() || !Object.keys(kravUden(f)).length || f.gemte;
  $("gsForm").hidden = true; $("gsAaben").hidden = false; $("gsSvar").textContent = "";
}
const periode = d => d ? Number(d.slice(0, 7).replace("-", "")) : 0;
async function traef(krav){   // {cvr: seneste regnskab}, eller null når der er for mange at holde øje med
  await listerKlar(); if (krav.omr) await topKlar;
  const gl = [nyt, kunNye]; kunNye = false;
  const p = buildQuery(fuldForm(krav)); [nyt, kunNye] = gl;
  p.set("select", "cvr_nummer,periode_slut"); p.delete("order"); p.set("limit", 1000);
  const d = await (await igen(() => api(p, {}, undefined, null))).json();
  return d.length < 1000 ? Object.fromEntries(d.map(x => [x.cvr_nummer, periode(x.periode_slut)])) : null;
}
function nytSiden(nu, foer){
  const ud = {};
  if (nu && foer) for (const [c, p] of Object.entries(nu)) if (!(c in foer)) ud[c] = "Ny"; else if (p > foer[c]) ud[c] = "Nyt regnskab";
  return ud;
}
$("gsAaben").onclick = () => {
  const f = readForm();
  $("gsNavn").value = ([f.q, brNavn(f.branche) || f.branche, f.sted].filter(Boolean).join(", ") || kravTekst(f)).slice(0, 80);
  $("gsAaben").hidden = true; $("gsForm").hidden = false; $("gsNavn").focus(); $("gsNavn").select();
};
$("gsForm").onsubmit = async e => {
  e.preventDefault();
  const knap = e.target.querySelector("button"), krav = kravUden(readForm()), navn = $("gsNavn").value.trim(); if (!navn) return;
  knap.disabled = true; $("gsSvar").textContent = "Gemmer…";
  try{
    const kendt = await traef(krav).catch(() => null);
    await min("soegninger", "POST", {navn, krav, kendt});
    $("gsForm").hidden = true;
    $("gsSvar").textContent = "★ Gemt. Du finder den under Min konto." + (kendt ? "" : " Den har for mange virksomheder til, at vi kan vise, hvad der er nyt.");
  }catch(e){ $("gsSvar").textContent = e.message === "400" ? "Du har allerede 20 søgninger. Slet en først." : "Det blev ikke gemt. Prøv igen."; }
  knap.disabled = false;
};
// De nyeste fund i en gemt søgning, og hvorfor de passer. Reklamebeskyttede og ukendte er ikke med her
async function gsNye(x, li){
  const c = Object.keys(x.nyt || {}).slice(0, 60); if (!c.length) return;
  const alle = (await hent({select:"*", cvr_nummer:`in.(${c.join(",")})`, order:"offentliggjort.desc.nullslast"})).filter(r => r.reklamebeskyttet === false && !r.proces), l = alle.slice(0, 5), f = fuldForm(x.krav), D = li.querySelector(".gsnye"); if (!l.length || !li.isConnected) return;
  D.innerHTML = `<ul class="gsl">${l.map(r => `<li><a href="#${esc(r.cvr_nummer)}">${esc(r.navn || "CVR " + r.cvr_nummer)}</a> <span class="note">${x.nyt[r.cvr_nummer] === "Ny" ? "Ny på listen" : "Nyt regnskab"}</span><details><summary>Derfor passer den</summary><ul class="hvl">${passer(f, r)}</ul></details></li>`).join("")}</ul>${c.length > l.length ? '<p class="note">Tryk på "Vis kun nyt" for at se dem alle.</p>' : ""}`;
}
let soegninger = [];
async function visSoegninger(){
  let l;
  try { l = await min("soegninger?select=id,navn,krav,kendt,set_den&order=oprettet.desc"); } catch { $("mineSoeg").hidden = true; return; }
  soegninger = l; $("mineSoeg").hidden = !l.length;
  $("soegListe").innerHTML = l.map(x => `<li data-id="${x.id}"><b>${esc(x.navn)}</b><span class="meta">${esc(kravTekst(fuldForm(x.krav)))}</span><p class="nyt">Ser efter nyt…</p><div class="gsnye"></div>
    <div class="logknap"><button type="button" data-g="nye" hidden>Vis kun nyt</button><button type="button" data-g="alle">Åbn</button><button type="button" data-g="foelg" aria-pressed="false" hidden>Følg nye regnskaber</button><button type="button" data-g="slet">Slet</button></div></li>`).join("");
  visFoelg();
  for (const x of l){   // én ad gangen, så databasen ikke får det hele på én gang
    if (soegninger !== l || $("mine").hidden || $("raadgiver").hidden) return;
    const li = $("soegListe").querySelector(`[data-id="${x.id}"]`); let t;
    try{
      x.nu = await traef(x.krav); x.nyt = nytSiden(x.nu, x.kendt);
      const v = Object.values(x.nyt), a = v.filter(y => y === "Ny").length, b = v.length - a;
      const dele = [a && `${fmt(a)} ${a === 1 ? "ny virksomhed" : "nye virksomheder"}`, b && `${fmt(b)} ${b === 1 ? "nyt regnskab" : "nye regnskaber"}`].filter(Boolean);
      const siden = new Date(x.set_den).toLocaleDateString("da-DK", {day:"numeric", month:"long"});
      t = !x.nu ? "Over 1.000 virksomheder. Gør søgningen smallere for at se, hvad der er nyt."
        : !x.kendt ? "Åbn den én gang, så viser vi fremover, hvad der er nyt."
        : dele.length ? `<span class="maerke kunde">${dele.join(" og ")}</span> siden ${siden}` : `Intet nyt siden ${siden}`;
      if (li && dele.length) li.querySelector("[data-g=nye]").hidden = false;
    }catch{ t = "Kunne ikke se efter nyt lige nu."; }
    if (li?.isConnected){ li.querySelector(".nyt").innerHTML = t; await gsNye(x, li).catch(() => {}); }
  }
  if (login() && l.some(x => Object.keys(x.nyt || {}).length)) tegnMorgen();
}
$("soegListe").onclick = async e => {
  const g = e.target.dataset.g; if (!g) return;
  const x = soegninger.find(y => y.id == e.target.closest("li").dataset.id);
  if (g === "foelg") return skiftFoelg(x.id, e.target);
  if (g === "slet"){
    if (!confirm(`Vil du slette søgningen "${x.navn}"?`)) return;
    try { await min("soegninger?id=eq." + x.id, "DELETE"); visSoegninger(); } catch { e.target.textContent = "Ikke slettet. Prøv igen"; }
    return;
  }
  writeForm(x.krav); sort = {col:"resultat",dir:"desc"}; nyt = x.nyt || null; kunNye = g === "nye";
  if (x.nu) min("soegninger?id=eq." + x.id, "PATCH", {kendt:x.nu, set_den:new Date().toISOString()}).catch(() => {});   // nu er det set
  listeTop = 0; listeHentet = true; location.hash = "#soeg"; load(true);
};

