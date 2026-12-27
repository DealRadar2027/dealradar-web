/* ---------- Login og Mine virksomheder ---------- */
const LOGIN = "dealradar_login", KODE = "dealradar_kode";
const laes = n => { try { return JSON.parse(localStorage.getItem(n)); } catch { return null; } };
const login = () => laes(LOGIN);
const AARSAG = {kunde:"Er allerede kunde", kontakt:"Har selv bedt om kontakt", overblik:"Gemt til overblik"};
const LOG = {forsoegt:"Forsøgt kontakt", talt:"Talt sammen", moede:"Møde booket", kunde:"Blevet kunde", nej:"Nej tak"};
const iDag = () => new Date().toLocaleDateString("sv-SE");   // åååå-mm-dd
const logMaerke = t => t ? `<span class="maerke ${t === "kunde" ? "kunde" : ""}">${LOG[t]}</span>` : "";
const opfMaerke = d => d ? `<span class="maerke ${d <= iDag() ? "nu" : ""}">Følg op ${esc(dato(d))}</span>` : "";
async function auth(sti, body, extra = {}){
  const r = await fetch(`${SUPABASE_URL}/auth/v1/${sti}`, {method:"POST", headers:{apikey:SUPABASE_KEY, "Content-Type":"application/json", ...extra}, body:JSON.stringify(body)});
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.msg || j.message || "fejl"), {status:r.status});
  return j;
}
const RETUR = "dealradar_retur", EJER = "dealradar_ejer";
// Hvor man var, da man gik til login. Virker også, når linket i mailen åbner en ny fane. Gælder et døgn
const retur = () => { const r = laes(RETUR); return r && Date.now() - r.t < 864e5 && /^#(soeg$|\d{8}$|(top|lister)\/)/.test(r.h) ? r : null; };
function huskRetur(h){
  if (/^#(soeg$|\d{8}$|(top|lister)\/)/.test(h)) localStorage.setItem(RETUR, JSON.stringify({h, t:Date.now(), f:readForm(), sort}));
  else if (h !== null) localStorage.removeItem(RETUR);
}
function tilbage(){   // giver adressen at gå til, og sætter søgningen, som den var
  const r = retur(); localStorage.removeItem(RETUR); if (!r) return null;
  writeForm(r.f || {}); if (r.sort) sort = r.sort;
  return r.h;
}
// Rydder det, den forrige bruger har efterladt i browseren
const glem = () => { for (const n of [RETUR, EJER, SET, "dealradar3"]) localStorage.removeItem(n); };
const nytLogin = j => { const id = j.user?.id, foer = laes(EJER); if (foer && foer !== id){ glem(); writeForm({}); } gemLogin(j); localStorage.setItem(EJER, JSON.stringify(id)); };
const gemLogin = j => localStorage.setItem(LOGIN, JSON.stringify({a:j.access_token, r:j.refresh_token, u:Date.now() + j.expires_in * 1000, mail:j.user?.email || ""}));
const skriveFelt = x => x.matches?.("textarea,input:not([type=checkbox]):not([type=date])");
addEventListener("focusin", e => document.body.classList.toggle("skriver", !!skriveFelt(e.target)));
addEventListener("focusout", () => document.body.classList.remove("skriver"));
let nytAntal = 0;   // det røde tal på fanen
function visLogin(){
  $("navK").innerHTML = login() ? (nytAntal ? `<span class="antal" aria-label="${nytAntal} nye">${nytAntal > 99 ? "99+" : nytAntal}</span>` : "") + "Min konto" : "Min konto";
  $("navM").innerHTML = login() ? $("navK").innerHTML : "Log ind";
  $("menuTekst").textContent = login() ? "Se dine virksomheder, nyheder og datoer." : "Gem virksomheder, og få besked, når der er nyt."; $("menuLogin").textContent = login() ? "Åbn din watchlist" : "Log ind";
  $("mine").hidden = !login(); $("salg").hidden = !!login();
}
function lukLogin(){   // private data må ikke blive stående på siden, når login er væk eller udløbet
  localStorage.removeItem(LOGIN); nytAntal = 0; mine = []; visLogin();
  for (const id of ["opgaver", "nyt", "soegListe", "mineTal", "mineListe", "mineInfo", "mineMail"]) $(id).textContent = "";
  $("kForm").reset(); $("nkMail").value = "";
  if ($("mit")?.innerHTML) $("mit").innerHTML = '<h3>Min liste og noter</h3><p>Du er logget ud. <a href="#raadgiver">Log ind igen</a> for at se dine noter.</p>';
}
async function nyNoegle(){   // låst, så to faner ikke fornyer på samme tid
  const f = async () => {
    const l = login(); if (!l) throw new Error("login");
    if (l.u - Date.now() > 60000) return l.a;
    try { const j = await auth("token?grant_type=refresh_token", {refresh_token:l.r}); gemLogin(j); return j.access_token; }
    catch(e){ if (e.status >= 400 && e.status < 500 && e.status !== 429) lukLogin(); throw e; }
  };
  return navigator.locks ? navigator.locks.request("dealradar_login", f) : f();
}
async function min(sti, metode = "GET", body, prefer = "return=representation"){
  const r = await fetch(`${SUPABASE_URL}/rest/v1/${sti}`, {method:metode, body:body && JSON.stringify(body),
    headers:{apikey:SUPABASE_KEY, Authorization:"Bearer " + await nyNoegle(), "Content-Type":"application/json", Prefer:prefer}});
  if (r.status === 401) lukLogin();
  if (!r.ok) throw new Error(r.status);
  return r.status === 204 ? null : r.json();
}
// Noter må ikke indeholde CPR-numre. Ti cifre, der begynder med en dato, bliver stoppet, før noget bliver sendt
const harCpr = t => [...(t || "").matchAll(/(?<!\d)(\d\d)(\d\d)\d\d[-\s]?\d{4}(?!\d)/g)].some(([, d, m]) => +d >= 1 && +d <= 31 && +m >= 1 && +m <= 12);
const CPR_NEJ = "Det ligner et CPR-nummer. Fjern det, så kan du gemme noten.";
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const NYKODE = "dealradar_nykode";   // har bedt om et link, fordi koden mangler
const mailSendt = "Vi har sendt dig en mail fra login@regnskabskompasset.dk. Tryk på knappen i den, og åbn den i den samme browser som nu. Kan du ikke finde den? Så kig i spam eller uønsket post.";
let nyBruger = false;
function logindVis(ny){
  nyBruger = ny;
  for (const b of $("logindValg").children) b.setAttribute("aria-pressed", (b.dataset.v === "ny") === ny);
  $("logindTekst").textContent = ny ? "Skriv din mail, og vælg en kode på mindst 10 tegn. Du skal kun bekræfte din mail den første gang." : "Skriv din mail og din kode.";
  $("adgang").placeholder = ny ? "Vælg en kode" : "Din kode"; $("adgang").setAttribute("aria-label", $("adgang").placeholder);
  $("adgang").autocomplete = ny ? "new-password" : "current-password"; $("adgang").minLength = ny ? 10 : 0;
  $("logind").querySelector("button").textContent = ny ? "Opret mig" : "Log ind"; $("glemtLinje").hidden = ny;
  $("logindSvar").textContent = ""; $("logindSvar").className = "";
}
$("logindValg").onclick = e => { const v = e.target.dataset.v; if (v) logindVis(v === "ny"); };
$("visKode").onchange = e => $("adgang").type = e.target.checked ? "text" : "password";
$("visNk").onchange = e => $("nk").type = e.target.checked ? "text" : "password";
async function medMail(sti, body){   // mailens link virker kun i denne browser
  const kode = b64(crypto.getRandomValues(new Uint8Array(32)));
  localStorage.setItem(KODE, JSON.stringify(kode));
  const c = b64(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(kode)));
  await auth(sti + "?redirect_to=" + encodeURIComponent(location.origin + location.pathname), {...body, code_challenge:c, code_challenge_method:"s256"});
}
async function logindKnap(knap, vent, f){
  const svar = $("logindSvar"); knap.disabled = true; svar.className = ""; svar.textContent = vent;
  try{ const t = await f(); svar.textContent = t || ""; if (t) svar.className = "sendt"; }
  catch(e){ svar.textContent = e.status === 429 ? "Der er prøvet for mange gange. Vent lidt, og prøv igen." : e.tekst || "Det gik galt. Prøv igen om lidt."; }
  knap.disabled = false;
}
const fejlTekst = (e, t) => { if (e.status >= 400 && e.status < 500 && e.status !== 429) e.tekst = t; throw e; };
$("logind").onsubmit = e => {
  e.preventDefault();
  const email = $("mail").value.trim(), password = $("adgang").value, knap = e.target.querySelector("button");
  if (nyBruger) return logindKnap(knap, "Opretter…", async () => {
    await medMail("signup", {email, password}).catch(e => fejlTekst(e, /weak|password/i.test(e.message) ? "Koden er for nem at gætte. Vælg en længere." : /signup/i.test(e.message) ? "Du kan ikke oprette dig lige nu. Skriv til kontakt@regnskabskompasset.dk." : "Det gik ikke. Tjek, at mailen er stavet rigtigt."));
    $("adgang").value = "";
    return mailSendt + " Kommer der ingen mail, har du måske allerede en bruger. Så tryk på Log ind.";
  });
  logindKnap(knap, "Logger ind…", async () => {
    nytLogin(await auth("token?grant_type=password", {email, password}).catch(e => fejlTekst(e, /confirm/i.test(e.message) ? "Du mangler at bekræfte din mail. Tryk på knappen i den mail, vi har sendt." : "Mail eller kode er forkert. Har du ikke valgt en kode endnu, så få et link på mail herunder.")));
    $("adgang").value = ""; const h = tilbage(); if (h){ visLogin(); location.hash = h; } else { visMine(); scrollTo(0, 0); }
  });
};
$("glemt").onclick = e => {
  if (!$("mail").reportValidity()) return;
  logindKnap(e.target, "Sender…", async () => {
    localStorage.setItem(NYKODE, "1");
    // Samme svar, uanset om mailen findes, så ingen kan se, hvem der er bruger
    await medMail("otp", {email:$("mail").value.trim(), create_user:false}).catch(e => { if (!/signup|not allowed|not found/i.test(e.message)) fejlTekst(e, "Det gik ikke. Tjek, at mailen er stavet rigtigt."); });
    return mailSendt + " Bagefter kan du vælge en ny kode.";
  });
};
$("nyKode").onsubmit = async e => {
  e.preventDefault();
  const knap = e.target.querySelector("button"), svar = $("nkSvar"); knap.disabled = true; svar.textContent = "Gemmer…";
  try{
    const r = await fetch(`${SUPABASE_URL}/auth/v1/user`, {method:"PUT", headers:{apikey:SUPABASE_KEY, Authorization:"Bearer " + await nyNoegle(), "Content-Type":"application/json"}, body:JSON.stringify({password:$("nk").value})});
    if (!r.ok) throw (await r.json().catch(() => ({}))).error_code || "";
    $("nk").value = ""; svar.textContent = "Koden er gemt. Næste gang logger du ind med mail og kode.";
  }catch(e){ svar.textContent = e === "same_password" ? "Det er den kode, du allerede har." : e === "weak_password" ? "Koden er for nem at gætte. Vælg en længere." : e === "reauthentication_needed" ? "Log ud, og få et link på mail. Så kan du skifte koden." : "Koden blev ikke gemt. Prøv igen om lidt."; }
  knap.disabled = false;
};
$("logud").onclick = async () => {
  const l = login(); lukLogin(); glem();
  if (l) await fetch(`${SUPABASE_URL}/auth/v1/logout?scope=local`, {method:"POST", keepalive:true, headers:{apikey:SUPABASE_KEY, Authorization:"Bearer " + l.a}, signal:AbortSignal.timeout(3000)}).catch(() => {});
  location.reload();   // så intet fra den ene bruger bliver stående til den næste
};
addEventListener("storage", e => { if (e.key === LOGIN && e.oldValue && !e.newValue) location.reload(); });   // logget ud i en anden fane
async function fraMail(){   // brugeren kommer fra linket i mailen
  const q = new URLSearchParams(location.search), h = new URLSearchParams(location.hash.slice(1)), fejl = q.get("error") || h.get("error"), code = q.get("code");
  if (!fejl && !code) return;
  history.replaceState(null, "", location.pathname + "#raadgiver");
  const kode = laes(KODE); localStorage.removeItem(KODE);
  try{
    if (fejl || !kode) throw 0;
    nytLogin(await auth("token?grant_type=pkce", {auth_code:code, code_verifier:kode}));
    if (localStorage.getItem(NYKODE)){ $("kodeBoks").open = true; setTimeout(() => $("kodeBoks").scrollIntoView({block:"center"}), 1200); }
    else { const h = tilbage(); if (h) history.replaceState(null, "", location.pathname + h); }
    localStorage.removeItem(NYKODE);
  }catch{ $("logindSvar").textContent = kode ? "Linket virker ikke længere. Få et nyt." : "Åbn linket i den samme browser, som du bad om det i. Eller få et nyt her."; }
}
$("afmeldKnap").onclick = async () => {
  const knap = $("afmeldKnap"); knap.disabled = true;
  try{
    const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/afmeld_ugemail`, {method:"POST", headers:{apikey:SUPABASE_KEY, "Content-Type":"application/json"}, body:JSON.stringify({kode:location.hash.slice(8)})});
    if (!r.ok) throw 0;
    $("afmeldTekst").textContent = "Mailen er afmeldt. Du kan slå den til igen under Min konto."; knap.hidden = true;
  }catch{ $("afmeldTekst").textContent = "Det gik galt. Prøv igen om lidt, eller skriv til kontakt@regnskabskompasset.dk."; knap.disabled = false; }
};
async function visKonto(){   // vises først, når tabellen "profiler" findes i Supabase
  const hvem = login().mail;
  try{
    const felter = "profiler?select=navn,arbejdsgiver,rolle,nyhedsbrev";
    let uge = true, l;   // ugemail vises først, når kolonnen findes i Supabase
    try{ l = await min(felter + ",ugemail"); }catch{ uge = false; l = await min(felter); }
    const k = l[0] || {};
    if (login()?.mail !== hvem) return;
    $("kNavn").value = k.navn || ""; $("kFirma").value = k.arbejdsgiver || ""; $("kRolle").value = k.rolle || ""; $("kNyt").checked = !!k.nyhedsbrev; $("kUge").checked = !!k.ugemail; $("kUgeLinje").hidden = !uge;
    $("kSvar").textContent = ""; $("konto").open = !l.length; $("konto").hidden = false;   // åben, til man har gemt første gang
  }catch{ $("konto").hidden = true; }
}
$("kForm").onsubmit = async e => {
  e.preventDefault();
  const knap = e.target.querySelector("button"), tekst = id => $(id).value.trim() || null;
  knap.disabled = true; $("kSvar").textContent = "Gemmer…";
  try{
    await min("profiler?on_conflict=bruger", "POST", {navn:tekst("kNavn"), arbejdsgiver:tekst("kFirma"), rolle:$("kRolle").value || null, nyhedsbrev:$("kNyt").checked, ...($("kUgeLinje").hidden ? {} : {ugemail:$("kUge").checked})}, "resolution=merge-duplicates,return=representation");
    const ja = [$("kUge").checked && "nyt om dine virksomheder", $("kNyt").checked && "nye funktioner"].filter(Boolean);
    $("kSvar").textContent = "Gemt. " + (ja.length ? "Du får mail om " + ja.join(" og ") + "." : "Du får ingen mails.");
  }catch{ $("kSvar").textContent = "Det blev ikke gemt. Prøv igen om lidt."; }
  knap.disabled = false;
};
$("sletMig").onclick = async () => {
  if (!confirm("Vil du slette din bruger? Dine gemte virksomheder, noter og søgninger bliver også slettet. Det kan ikke fortrydes.")) return;
  try{ await min("rpc/slet_mig", "POST", {}); lukLogin(); glem(); alert("Din bruger er slettet."); history.replaceState(null, "", location.pathname); location.reload(); }
  catch{ $("kSvar").textContent = "Brugeren blev ikke slettet. Prøv igen, eller skriv til kontakt@regnskabskompasset.dk."; }
};
/* Følg nye regnskaber: højst én opgave pr. virksomhed og regnskabsår. Reglerne ligger i Supabase (17_opgaver.sql) */
let foelger = null, opgaver = [];   // foelger er null, til tabellen findes
function visFoelg(){
  for (const li of $("soegListe").children){ const b = li.querySelector("[data-g=foelg]"), paa = foelger?.some(x => x.soegning_id == li.dataset.id); b.hidden = !foelger; b.setAttribute("aria-pressed", !!paa); b.textContent = paa ? "✓ Følger" : "Følg nye regnskaber"; }
}
async function skiftFoelg(id, knap){
  knap.disabled = true; const x = foelger.find(y => y.soegning_id == id);   // id er null for listen
  try{
    if (x) await min("foelg?id=eq." + x.id, "DELETE"); else await min("foelg", "POST", {soegning_id:id});
    foelger = await min("foelg?select=id,soegning_id,siden");
  }catch{ knap.disabled = false; knap.textContent = "Det gik ikke. Prøv igen"; return; }
  knap.disabled = false; visFoelg(); tegnOpgaver();
}
async function visOpgaver(klarSoeg){
  const hvem = login()?.mail, boks = $("opgaver");
  try { foelger = await min("foelg?select=id,soegning_id,siden"); } catch { foelger = null; boks.hidden = true; visFoelg(); return; }
  visFoelg();
  try{
    await Promise.race([klarSoeg, new Promise(r => setTimeout(r, 1500))]);
    for (const x of foelger){
      if (!x.soegning_id){ await min("rpc/lav_opgaver", "POST", {p_soegning:null, p_cvr:null}); continue; }
      const s = soegninger.find(y => y.id === x.soegning_id); if (!s) continue;
      try{   // kan én søgning ikke læses, skal de andre stadig virke
        await listerKlar(); if (s.krav.omr) await topKlar;
        const gl = [nyt, kunNye]; kunNye = false; let p;
        try { p = buildQuery(fuldForm(s.krav)); } finally { [nyt, kunNye] = gl; }
        p.append("offentliggjort", "gte." + x.siden); p.set("select", "cvr_nummer"); p.set("order", "offentliggjort.desc,cvr_nummer.asc"); p.set("limit", 1000);
        const d = await (await igen(() => api(p, {}, undefined, null))).json();
        if (d.length) await min("rpc/lav_opgaver", "POST", {p_soegning:x.soegning_id, p_cvr:d.map(y => y.cvr_nummer)});
      }catch{}
    }
    const o = await min("opgaver?select=id,cvr,periode_slut,offentliggjort,rettet,kilder,status&order=offentliggjort.desc&limit=200"), tal = {}, foer = {};
    for (let i = 0; i < o.length; i += 100){
      const c = `in.(${o.slice(i, i + 100).map(x => x.cvr).join(",")})`;
      for (const r of await hent({select:"*", cvr_nummer:c})) tal[r.cvr_nummer] = r;
      for (const g of await hent({select:"cvr_nummer,periode_slut,resultat,resultat_forrige,ansatte,ansatte_forrige", cvr_nummer:c}, "radar").catch(() => [])) foer[g.cvr_nummer] = g;
    }
    if (login()?.mail !== hvem) return;
    opgaver = o.map(x => ({...x, r:tal[x.cvr], g:foer[x.cvr] || {}}));
  }catch{ if (login()?.mail === hvem && !opgaver.length) opgaver = []; }
  tegnOpgaver();
}
function opgaveTekst(x){   // kun tal fra det regnskab, opgaven handler om. Ændring kun, når sidste års tal kendes
  const r = x.r; if (!r || r.periode_slut !== x.periode_slut) return {tekst:"Åbn virksomheden for at se tallene."};
  if (r.tjek_tal) return {tekst:"Tallene i regnskabet ser forkerte ud. Åbn virksomheden, og se efter."};
  const f = resultatFoer(r, x.g), u = [];
  if (r.resultat != null) u.push(`Årets resultat: ${kr(r.resultat)}` + (f == null ? "" : ` (året før ${kr(f)})`));
  if (r.egenkapital != null) u.push(`Egenkapital: ${kr(r.egenkapital)}`);
  if (r.brutto != null) u.push(`Bruttofortjeneste: ${kr(r.brutto)}` + (r.brutto_forrige == null ? "" : ` (året før ${kr(r.brutto_forrige)})`));
  return {tekst:u.join("\n") || "Tallene er ikke oplyst.", spm:spoergsmaal({...r, ark:{g:x.g, soli:r.soliditet, likv:null}})[0]};
}
const forslagDato = () => { let n = 7; while ([0, 6].includes(new Date(omDage(n) + "T12:00").getDay())) n++; return omDage(n); };
function tegnOpgaver(){
  const boks = $("opgaver"); if (!foelger){ boks.hidden = true; return; }
  const paa = foelger.some(x => !x.soegning_id), navn = k => k === "liste" ? "Min liste" : soegninger.find(s => "soeg:" + s.id === k)?.navn || "En slettet søgning";
  const li = x => { const m = mine.find(y => y.cvr === x.cvr), t = opgaveTekst(x);
    return `<li data-id="${x.id}"><a href="#${x.cvr}">${esc(x.r?.navn || "CVR " + x.cvr)}</a> ${x.r?.reklamebeskyttet ? '<span class="rb ro">Reklamebeskyttet</span> ' : ""}${x.rettet ? `<span class="maerke">Rettet ${esc(dato(x.rettet))}</span>` : ""}
      <small>Nyt regnskab, slut ${esc(dato(x.periode_slut))}. Offentliggjort ${esc(dato(x.offentliggjort))}</small><small>Fra: ${esc(x.kilder.map(navn).join(", "))}</small>
      <p style="white-space:pre-line">${esc(t.tekst)}</p>${t.spm && x.status === "ny" ? `<p><b>Spørg fx:</b> ${esc(t.spm)}</p>` : ""}
      ${x.status !== "ny" ? "" : m?.opfoelg ? `<p>Du har allerede aftalt opfølgning den <b>${esc(dato(m.opfoelg))}</b>.</p>` : `<label style="margin-top:10px;display:block">Følg op den<input type="date" value="${forslagDato()}"></label>`}
      <div class="logknap">${x.status === "ny" ? `${m?.opfoelg ? "" : '<button type="button" data-o="dato">Gem datoen</button>'}<button type="button" data-o="faerdig">Færdig</button>` : '<button type="button" data-o="ny">Åbn igen</button>'}</div><p class="note" role="status"></p></li>`; };
  const nye = opgaver.filter(x => x.status === "ny"), slut = opgaver.filter(x => x.status !== "ny");
  boks.hidden = false;
  boks.innerHTML = `<h3>Nye regnskaber at følge op på</h3>
    <p class="note">${paa ? "Du følger nye regnskaber på din liste." : "Slå det til, så får du én opgave her, når en virksomhed på din liste får et nyt regnskab."} Virksomheder, der kun er gemt til overblik, giver ingen opgave.</p>
    <div class="logknap"><button type="button" id="foelgListe" aria-pressed="${paa}">${paa ? "✓ Følger min liste. Slå fra" : "Følg nye regnskaber på min liste"}</button></div>
    ${nye.length ? `<ul class="opg">${nye.map(li).join("")}</ul>` : foelger.length ? '<p class="note">Ingen opgaver lige nu. De kommer, når der er offentliggjort et nyt regnskab.</p>' : ""}
    ${slut.length ? `<details><summary>Færdige (${slut.length})</summary><ul class="opg">${slut.map(li).join("")}</ul></details>` : ""}`;
  $("foelgListe").onclick = async e => { const til = !paa; await skiftFoelg(null, e.target); if (til && foelger?.some(x => !x.soegning_id)) visOpgaver(); };
}
$("opgaver").addEventListener("click", async e => {
  const o = e.target.dataset.o; if (!o) return;
  const el = e.target.closest("li"), x = opgaver.find(y => y.id == el.dataset.id), svar = el.querySelector("[role=status]");
  e.target.disabled = true;
  try{
    if (o === "dato"){
      const d = el.querySelector("input[type=date]").value; if (!d){ svar.textContent = "Vælg en dato først."; e.target.disabled = false; return; }
      const find = async () => (await min("kunder?select=id,opfoelg&cvr=eq." + x.cvr))[0];
      let k = await find(); if (!k){ await gemPaaListe(x.r); k = await find(); }
      if (!k.opfoelg) await min(`kunder?id=eq.${k.id}&opfoelg=is.null`, "PATCH", {opfoelg:d});   // en aftalt dato bliver aldrig skiftet ud
      visMine(); return;
    }
    await min("opgaver?id=eq." + x.id, "PATCH", {status:o}); x.status = o; tegnOpgaver();
  }catch{ svar.textContent = "Det blev ikke gemt. Prøv igen."; e.target.disabled = false; }
});
let mine = [], mineVis = "alle";
const omDage = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.toLocaleDateString("sv-SE"); };
const MINE = {alle:["Alle", () => true], nu:["Følg op nu", x => x.opfoelg && x.opfoelg <= iDag()], uge:["Næste 7 dage", x => x.opfoelg > iDag() && x.opfoelg <= omDage(7)], nyt:["Nyt regnskab", x => x.nyt], uden:["Ikke kontaktet", x => !x.status], moede:["Møde booket", x => x.status === "moede"], kunde:["Kunder", x => x.status === "kunde"]};
// Nyt om de gemte virksomheder: nye regnskaber og ændringer i CVR de sidste 30 dage
const SET = "dealradar_set";   // hvad man allerede har set, i denne browser
const NYT = {navn:x => `Nyt navn: ${x.efter}. Før: ${x.foer}`, adresse:x => `Flyttet til ${x.efter}`, branche:x => `Ny branche: ${x.efter}`, form:x => `Ny selskabsform: ${x.efter}`,
  reklame:x => x.efter === "ja" ? "Er blevet reklamebeskyttet" : "Er ikke længere reklamebeskyttet", ansatte:x => `Fra ${x.foer} til ${x.efter} ansatte`,
  ledelse:() => "Ændring i ledelsen", ejere:() => "Ændring i ejerne", lukket:() => "Er ikke længere aktiv i CVR", regnskab:() => "Nyt regnskab"};
async function hentNyt(cvr){   // {nyt, regnskab:{cvr: dato}}
  const regnskab = {}, ud = [];
  for (let i = 0; i < cvr.length; i += 100)
    for (const x of await hent({select:"cvr_nummer,offentliggjort", offentliggjort:"gte." + omDage(-30), cvr_nummer:`in.(${cvr.slice(i, i + 100).join(",")})`}, "radar").catch(() => [])){
      regnskab[x.cvr_nummer] = x.offentliggjort; ud.push({cvr:x.cvr_nummer, dato:x.offentliggjort.slice(0, 10), type:"regnskab"});
    }
  if (cvr.length) ud.push(...await min(`nyheder?select=cvr,dato,type,foer,efter&dato=gte.${omDage(-30)}&order=dato.desc&limit=300`).catch(() => []));
  const set = new Set(laes(SET) || []), mit = new Set(cvr.map(Number));
  const nyt = ud.filter(x => NYT[x.type] && mit.has(Number(x.cvr))).map(x => ({...x, id:`${x.cvr}|${x.dato}|${x.type}`})).map(x => ({...x, ny:!set.has(x.id)}))
    .sort((a, b) => b.ny - a.ny || b.dato.localeCompare(a.dato));
  return {nyt, regnskab};
}
async function tjekNyt(){   // kun tallet på fanen
  const hvem = login()?.mail; if (!hvem) return;
  try{
    const {nyt} = await hentNyt((await min("kunder?select=cvr&limit=1000")).map(x => x.cvr));
    if (login()?.mail === hvem && $("raadgiver").hidden){ nytAntal = nyt.filter(x => x.ny).length; visLogin(); }
  }catch{}
}
function tegnNyt(nyt, navne, alle = false){
  $("nyt").hidden = !mine.length;
  const vis = alle ? nyt : nyt.slice(0, 8);
  $("nyt").innerHTML = "<h3>Nyt om dine virksomheder</h3>" + (nyt.length ? `<ul class="nytliste">${vis.map(x => `<li>${x.ny ? '<span class="maerke">Ny</span> ' : ""}<a href="#${esc(x.cvr)}">${esc(navne[x.cvr]?.navn || (x.type === "lukket" && x.foer) || "CVR " + x.cvr)}</a><small>${esc(NYT[x.type](x))} · ${esc(dato(x.dato))}</small></li>`).join("")}</ul>${vis.length < nyt.length ? `<p><button class="ghost" type="button" id="nytAlle">Vis alle ${nyt.length}</button></p>` : ""}`
    : '<p class="note">Intet nyt de sidste 30 dage. Her kommer nye regnskaber, nyt navn, ny adresse og ændringer i ledelse og ejere.</p>');
  if ($("nytAlle")) $("nytAlle").onclick = () => tegnNyt(nyt, navne, true);
}
async function visMine(){
  visLogin();
  if (!login()){ $("mineSoeg").hidden = true; return; }
  const klarSoeg = visSoegninger(); visKonto();
  $("mineMail").textContent = $("nkMail").value = login().mail; $("mineInfo").textContent = "Henter…"; $("mineListe").innerHTML = ""; $("mineFilter").hidden = $("nyt").hidden = true;
  try{
    const k = await min("kunder?select=id,cvr,aarsag,opfoelg,oprettet,kunde_noter(type,tekst,oprettet)&order=oprettet.desc&kunde_noter.order=oprettet.desc&kunde_noter.limit=30&limit=1000");
    const navne = {};
    for (let i = 0; i < k.length; i += 100)
      for (const x of await hent({select:"cvr_nummer,navn,branche,postnr,bynavn,reklamebeskyttet", cvr_nummer:`in.(${k.slice(i, i + 100).map(x => x.cvr).join(",")})`})) navne[x.cvr_nummer] = x;
    const {nyt, regnskab:nye} = await hentNyt(k.map(x => x.cvr));
    mine = k.map(x => ({...x, r:navne[x.cvr], nyt:nye[x.cvr], status:x.kunde_noter.find(n => n.type)?.type, note:x.kunde_noter.find(n => n.tekst)}))
      .sort((a, b) => (a.opfoelg || "9999").localeCompare(b.opfoelg || "9999"));   // dem, der skal følges op på, først
    tegnMine(); tegnNyt(nyt, navne); visOpgaver(klarSoeg);
    localStorage.setItem(SET, JSON.stringify(nyt.map(x => x.id))); nytAntal = 0; visLogin();
  }catch{ if (login()) $("mineInfo").textContent = "Listen kunne ikke hentes. Prøv igen om lidt."; }
}
function tegnMine(){
  const vis = mine.filter(MINE[mineVis][1]);
  $("mineInfo").textContent = mine.length ? `${fmt(mine.length)} virksomhed${mine.length === 1 ? "" : "er"}. Kun du kan se listen og dine noter.` : "Listen er tom. Find en virksomhed, og tryk på \"Gem på min liste\".";
  $("mineFilter").hidden = $("mineTal").hidden = !mine.length;
  const siden = omDage(-30), log = mine.flatMap(x => x.kunde_noter.filter(n => n.type && n.oprettet >= siden));
  const stk = (typer, en, flere) => { const n = log.filter(x => typer.includes(x.type)).length; return `${n} ${n === 1 ? en : flere}`; };
  const felt = (v, t) => { const n = mine.filter(MINE[v][1]).length; return `<button type="button" data-v="${v}"${v === "nu" && n ? ' class="haster"' : ""}><b>${n}</b>${t}</button>`; };
  $("mineTal").innerHTML = `<div class="felter">${felt("nu", "skal følges op nu")}${felt("uge", "de næste 7 dage")}${felt("nyt", "har nyt regnskab")}</div>
    <p class="note">Dine sidste 30 dage: ${stk(["talt", "forsoegt"], "kontakt", "kontakter")}, ${stk(["moede"], "møde booket", "møder booket")} og ${stk(["kunde"], "ny kunde", "nye kunder")}.</p>`;
  $("mineFilter").innerHTML = Object.entries(MINE).filter(([k]) => !["nu", "uge", "nyt"].includes(k) || k === mineVis).map(([k, [t, f]]) => `<button type="button" data-v="${k}" aria-pressed="${k === mineVis}">${t} (${mine.filter(f).length})</button>`).join("");
  $("mineListe").innerHTML = vis.length || !mine.length ? vis.map(x => `<li><a href="#${x.cvr}">${esc(x.r?.navn || "CVR " + x.cvr)}</a> ${x.r?.reklamebeskyttet ? '<span class="rb ro">Reklamebeskyttet</span>' : ""}
      <span class="meta">${x.r ? esc([x.r.branche, [x.r.postnr, x.r.bynavn].filter(Boolean).join(" ")].filter(Boolean).join(" · ")) : "Ikke længere aktiv i CVR"}${x.aarsag ? "<br>" + esc(AARSAG[x.aarsag]) : ""}</span>
      ${x.status || x.opfoelg || x.nyt ? `<p>${logMaerke(x.status)} ${opfMaerke(x.opfoelg)} ${x.nyt ? `<span class="maerke">Nyt regnskab ${esc(dato(x.nyt))}</span>` : ""}</p>` : ""}
      ${x.note ? `<p>${esc(x.note.tekst.length > 140 ? x.note.tekst.slice(0, 140) + "…" : x.note.tekst)}</p>` : ""}</li>`).join("") : "<li>Ingen virksomheder her lige nu.</li>";
}
$("mineFilter").onclick = $("mineTal").onclick = e => { const v = e.target.closest("[data-v]")?.dataset.v; if (v){ mineVis = v; tegnMine(); } };
// Reklamebeskyttede bliver gemt til overblik. Grunden kan skiftes bagefter på selskabets side.
const gemPaaListe = r => min("kunder", "POST", {cvr:Number(r.cvr_nummer), aarsag:r.reklamebeskyttet ? "overblik" : null});
const listeKnap = r => { const paa = paaListe.has(r.cvr_nummer); return `<button class="paaliste" type="button" data-gem="${esc(r.cvr_nummer)}" ${paa ? "disabled" : ""}>${paa ? "★ På din liste" : "☆ Gem på min liste"}</button>`; };
async function hentPaaListe(){   // så søgningen kan vise, hvad der allerede er gemt
  if (!login()){ if (paaListe){ paaListe = null; render(); } return; }
  try { paaListe = new Set((await min("kunder?select=cvr&limit=1000")).map(x => x.cvr)); } catch { paaListe = null; }
  if (rows.length) render();
}
// Spørgsmål til mødet ud fra tallene. Åbne spørgsmål, ingen vurdering af virksomheden.
function spoergsmaal(r){
  const {g, soli, likv} = r.ark, u = [], nu = r.resultat, f = resultatFoer(r, g);
  if (!r.tjek_tal){
    if (nu != null && nu < 0) u.push("Året gav underskud. Hvad var årsagen, og hvad er planen?");
    else if (nu != null && f > 0 && nu < .9 * f) u.push("Resultatet er lavere end året før. Hvad har ændret sig?");
    else if (f > 0 && nu > 1.25 * f) u.push("Resultatet er vokset meget. Hvad ligger bag, og kan det fortsætte?");
    if (soli != null && soli < 20 && !erBank(r)) u.push(`Soliditetsgraden er ${fmt(Math.round(soli))} %. Hvad er jeres mål for egenkapitalen?`);
    if (likv != null && likv < 100) u.push("Den kortfristede gæld er større end omsætningsaktiverne. Er der perioder, hvor pengene er stramme?");
    if (g.ansatte_forrige > 0 && g.ansatte > 1.2 * g.ansatte_forrige) u.push("I er blevet flere ansatte. Hvordan går det med at følge med?");
  }
  return [...u, "Hvad er det vigtigste, I vil nå de næste 12 måneder?", "Hvilke investeringer overvejer I?", "Hvad fylder mest for jer lige nu?"];
}
async function mit(r, her){   // boksen med noter på selskabets side
  if (!login()) return;
  const M = $("mit"), cvr = r.cvr_nummer, top = "<h3>Min liste og noter</h3>";
  const fejl = t => { const p = M.querySelector(".svar"); if (p) p.textContent = t; };
  let k;
  try { k = (await min(`kunder?select=id,aarsag,opfoelg,kunde_noter(id,type,tekst,oprettet)&cvr=eq.${cvr}&kunde_noter.order=oprettet.desc`))[0]; }
  catch { if (her()) M.innerHTML = top + "<p>Noterne kunne ikke hentes. Prøv igen om lidt.</p>"; return; }
  if (!her()) return;
  const G = $("gem"); G.disabled = false; G.textContent = k ? "★ På din watchlist" : "☆ Føj til watchlist"; G.className = k ? "ghost" : "btn";
  G.onclick = () => k ? M.scrollIntoView() : $("paa").click();
  if (!k){
    M.innerHTML = `${top}<div class="logind" style="margin-top:0">
      <p style="margin:10px 0 0"><button class="btn" type="button" id="paa">Gem på min liste</button></p><p class="svar" role="status"></p></div>`;
    $("paa").onclick = async () => {
      $("paa").disabled = true;
      try { await gemPaaListe(r); } catch(e){ if (e.message !== "409"){ $("paa").disabled = false; fejl("Det blev ikke gemt. Prøv igen."); return; } }
      if (her()) mit(r, her);
    };
    return;
  }
  M.innerHTML = `${top}<div class="logind" style="margin-top:0"><p style="margin:0">★ På din liste${k.aarsag ? ". " + esc(AARSAG[k.aarsag]) : ""}</p>
    ${k.aarsag === "overblik" ? `<p class="note" style="margin:8px 0 0">Virksomheden har sagt nej tak til reklame. Kender I allerede hinanden, så vælg det her. Så kan du også notere kontakt og møder.</p>
    <label style="margin-top:8px">Forhold til virksomheden<select id="grund">${Object.entries(AARSAG).map(([v, t]) => `<option value="${v}" ${v === k.aarsag ? "selected" : ""}>${t}</option>`).join("")}</select></label>`
    : `<p style="margin:14px 0 0">Hvad skete der?</p><div class="logknap" id="type" role="group" aria-label="Hvad skete der?">${Object.entries(LOG).map(([v, t]) => `<button type="button" data-t="${v}" aria-pressed="false">${t}</button>`).join("")}</div>`}
    ${k.aarsag === "overblik" ? "" : `<details class="ark"><summary>Forbered mødet</summary><p class="note">Tryk på et spørgsmål. Så kommer det ned i noten, og du kan skrive svaret.</p><div class="spm" id="spm">${spoergsmaal(r).map(x => `<button type="button">${esc(x)}</button>`).join("")}</div></details>`}
    <label style="display:block;margin-top:12px">Note<textarea id="note" maxlength="4000"></textarea></label><p class="note" style="margin:4px 0 0">Skriv kun om virksomheden, ikke om personer. Ingen CPR-numre, helbred, privat økonomi eller andet følsomt eller fortroligt.</p>
    <p class="note" style="margin:4px 0 10px">Skriv kun det, der er nødvendigt. Ingen CPR-numre eller følsomme oplysninger.</p>
    <button class="btn" type="button" id="gemnote">Gem</button><p class="svar" role="status"></p>
    <label style="margin:6px 0 14px;max-width:260px">Følg op den<input id="opf" type="date" value="${esc(k.opfoelg || "")}"></label>
    ${k.kunde_noter.map(n => `<div class="note1"><small>${esc(new Date(n.oprettet).toLocaleString("da-DK", {dateStyle:"medium", timeStyle:"short"}))}</small>${logMaerke(n.type)}${n.type && n.tekst ? "\n" : ""}<span class="nt">${esc(n.tekst || "")}</span><br>${n.tekst ? `<button class="link" type="button" data-ret="${n.id}">Ret</button> ` : ""}<button class="link" type="button" data-slet="${n.id}">Slet</button></div>`).join("")}
    <button class="link" type="button" id="af">Fjern fra min liste</button></div>`;
  if ($("spm")) $("spm").onclick = e => {
    if (e.target.tagName !== "BUTTON") return;
    const n = $("note"), ny = (n.value.trim() ? n.value.trimEnd() + "\n\n" : "") + e.target.textContent + "\n";
    if (ny.length > 4000){ fejl("Noten er fuld. Gem den først."); return; }
    n.value = ny; e.target.disabled = true; n.style.height = Math.min(400, n.scrollHeight + 30) + "px"; n.focus(); n.setSelectionRange(ny.length, ny.length);
  };
  let type = null;
  if ($("type")) $("type").onclick = e => { const t = e.target.dataset.t; if (!t) return; type = type === t ? null : t; for (const b of $("type").children) b.setAttribute("aria-pressed", b.dataset.t === type); };
  if ($("grund")) $("grund").onchange = async e => { try { await min("kunder?id=eq." + k.id, "PATCH", {aarsag:e.target.value}); if (her()) mit(r, her); } catch { fejl("Det blev ikke gemt. Prøv igen."); } };
  $("opf").onchange = async e => { try { await min("kunder?id=eq." + k.id, "PATCH", {opfoelg:e.target.value || null}); fejl(e.target.value ? "Datoen er gemt." : "Datoen er fjernet."); } catch { fejl("Datoen blev ikke gemt. Prøv igen."); } };
  $("gemnote").onclick = async () => {
    const tekst = $("note").value.trim() || null; if (!tekst && !type){ fejl(k.aarsag === "overblik" ? "Skriv en note først." : "Vælg, hvad der skete, eller skriv en note."); return; }
    if (harCpr(tekst)){ fejl(CPR_NEJ); return; }
    $("gemnote").disabled = true;
    try { await min("kunde_noter", "POST", {kunde_id:k.id, tekst, type}); if (her()) mit(r, her); }
    catch { $("gemnote").disabled = false; fejl("Det blev ikke gemt. Prøv igen."); }
  };
  const slet = async (sti, spm) => { if (!confirm(spm)) return; try { await min(sti, "DELETE"); if (her()) mit(r, her); } catch { fejl("Det gik galt. Prøv igen."); } };
  for (const b of M.querySelectorAll("[data-slet]")) b.onclick = () => slet("kunde_noter?id=eq." + b.dataset.slet, "Vil du slette det her?");
  for (const b of M.querySelectorAll("[data-ret]")) b.onclick = () => {
    const n = k.kunde_noter.find(x => String(x.id) === b.dataset.ret), boks = b.closest(".note1"), felt = document.createElement("div");
    felt.innerHTML = `<label class="note" for="ret${n.id}">Ret noten</label><textarea id="ret${n.id}" maxlength="4000" rows="4" style="width:100%"></textarea>
      <button class="btn" type="button">Gem rettelsen</button> <button class="link" type="button">Fortryd</button><p class="note" role="status"></p>`;
    const [t, gem, nej, s] = ["textarea", ".btn", ".link", "[role=status]"].map(x => felt.querySelector(x));
    t.value = n.tekst; boks.hidden = true; boks.after(felt); t.focus();
    nej.onclick = () => { felt.remove(); boks.hidden = false; b.focus(); };
    gem.onclick = async () => {
      const tekst = t.value.trim(); if (!tekst){ s.textContent = "Noten er tom. Skriv noget, eller tryk på Fortryd."; return; }
      if (harCpr(tekst)){ s.textContent = CPR_NEJ; return; }
      gem.disabled = true;
      try { if (!(await min("kunde_noter?id=eq." + n.id, "PATCH", {tekst})).length) throw 0; if (her()) mit(r, her); }
      catch { gem.disabled = false; s.textContent = "Rettelsen blev ikke gemt. Prøv igen."; }
    };
  };
  $("af").onclick = () => slet("kunder?id=eq." + k.id, k.kunde_noter.length ? "Vil du fjerne virksomheden og slette alle dine noter om den?" : "Vil du fjerne virksomheden fra listen?");
}

