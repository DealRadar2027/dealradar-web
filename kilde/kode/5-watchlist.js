/* ---------- Login og Watchlist ---------- */
const LOGIN = "dealradar_login", KODE = "dealradar_kode";
const laes = n => { try { return JSON.parse(localStorage.getItem(n)); } catch { return null; } };
const login = () => laes(LOGIN);
const AARSAG = {kunde:"Er allerede kunde", kontakt:"Har selv bedt om kontakt", overblik:"Gemt til overblik"};
const LOG = {forsoegt:"Forsøgt kontakt", talt:"Talt sammen", moede:"Møde booket", kunde:"Blevet kunde", nej:"Nej tak"};
const iDag = () => new Date().toLocaleDateString("sv-SE");   // åååå-mm-dd
const logMaerke = t => t ? `<span class="maerke ${t === "kunde" ? "kunde" : ""}">${LOG[t]}</span>` : "";
const opfMaerke = d => d ? `<span class="maerke ${d <= iDag() ? "nu" : ""}">Følg op ${esc(dato(d))}</span>` : "";
// Tjek mod robotter ved login (Cloudflare Turnstile). Slået fra, så længe nøglen er tom. Nøglen her er offentlig. Den hemmelige står kun i Supabase.
// Cloudflare bliver først kontaktet, når nogen går i gang med at skrive i login-feltet
const TURNSTILE = "";
let robot = null;
function robotKlar(){
  if (!TURNSTILE || robot) return robot;
  return robot = new Promise((ok, nej) => {
    const s = document.createElement("script"); s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    s.onload = () => turnstile.ready(() => ok(turnstile.render("#robot", {sitekey:TURNSTILE, language:"da", theme:document.documentElement.dataset.tema === "moerk" ? "dark" : "light"})));
    s.onerror = () => { robot = null; s.remove(); nej(new Error("robot")); }; document.head.append(s);
  });
}
async function robotSvar(){
  const nej = () => Object.assign(new Error("robot"), {tekst:"Vi kunne ikke tjekke, at du ikke er en robot. Genindlæs siden, og prøv igen."});
  const id = await robotKlar().catch(() => { throw nej(); });
  for (let i = 0; i < 75; i++){ const t = turnstile.getResponse(id); if (t){ turnstile.reset(id); return t; } await new Promise(r => setTimeout(r, 200)); }   // et svar kan kun bruges én gang
  throw nej();
}
async function auth(sti, body, extra = {}){
  if (TURNSTILE && !/grant_type=(refresh_token|pkce)/.test(sti)) body = {...body, gotrue_meta_security:{captcha_token:await robotSvar()}};
  const r = await fetch(`${SUPABASE_URL}/auth/v1/${sti}`, {method:"POST", headers:{apikey:SUPABASE_KEY, "Content-Type":"application/json", ...extra}, body:JSON.stringify(body)});
  const j = await r.json().catch(() => ({}));
  if (!r.ok && /captcha/i.test(j.msg || "")) throw Object.assign(new Error("robot"), {tekst:"Tjekket mod robotter gik ikke igennem. Prøv igen."});
  if (!r.ok) throw Object.assign(new Error(j.msg || j.message || "fejl"), {status:r.status});
  return j;
}
const RETUR = "dealradar_retur", EJER = "dealradar_ejer";
// Hvor man var, da man gik til login. Virker også, når linket i mailen åbner en ny fane. Gælder et døgn
const retur = () => { const r = laes(RETUR); return r && Date.now() - r.t < 864e5 && /^#(soeg$|\d{8}$|(top|lister|koncern|moede|mod)\/)/.test(r.h) ? r : null; };
function huskRetur(h){
  if (/^#(soeg$|\d{8}$|(top|lister|koncern|moede|mod)\/)/.test(h)) localStorage.setItem(RETUR, JSON.stringify({h, t:Date.now(), f:readForm(), sort}));
  else if (h !== null) localStorage.removeItem(RETUR);
}
function tilbage(){   // giver adressen at gå til, og sætter søgningen, som den var
  const r = retur(); localStorage.removeItem(RETUR); if (!r) return null;
  writeForm(r.f || {}); if (r.sort) sort = r.sort;
  return r.h;
}
// Rydder det, den forrige bruger har efterladt i browseren
const SENEST = "dealradar_senest";   // de seneste virksomheder, man har set på. Kun i denne browser
const glem = () => { for (const n of [RETUR, EJER, SET, SENEST, KSKJUL, "opstart", "opsynk", "dealradar3"]) localStorage.removeItem(n); };
const nytLogin = j => { const id = j.user?.id, foer = laes(EJER); if (foer && foer !== id){ glem(); writeForm({}); } gemLogin(j); localStorage.setItem(EJER, JSON.stringify(id)); };
const gemLogin = j => localStorage.setItem(LOGIN, JSON.stringify({a:j.access_token, r:j.refresh_token, u:Date.now() + j.expires_in * 1000, mail:j.user?.email || ""}));
const skriveFelt = x => x.matches?.("textarea,input:not([type=checkbox]):not([type=date])");
addEventListener("focusin", e => document.body.classList.toggle("skriver", !!skriveFelt(e.target)));
addEventListener("focusout", () => document.body.classList.remove("skriver"));
let nytAntal = 0;   // det røde tal på fanen
let wKlar = null;   // hvem arbejdspladsen er hentet for. Nulstilles, når man går et andet sted hen
const prik = n => n ? `<span class="antal" aria-label="${n} nye">${n > 99 ? "99+" : n}</span>` : "";
function visLogin(){
  const l = !!login(); document.body.classList.toggle("inde", l);
  $("navW").textContent = l ? "Min watchlist" : "Watchlist";
  $("navK").hidden = l; $("navM").textContent = l ? "Watchlist" : "Log ind"; $("navM").href = l ? "#watchlist" : "#raadgiver";
  $("menuTekst").textContent = l ? "Se nyt om de virksomheder, du følger." : "Følg virksomheder, og få besked, når der er nyt."; $("menuLogin").textContent = l ? "Åbn din watchlist" : "Log ind";
  $("navW").href = l ? "#watchlist" : "#om-watchlist"; $("mine").hidden = !l; $("salg").hidden = $("wMaerke").hidden = l; visOpfAntal();
}
function visOpfAntal(){
  const n = login() ? mine.filter(x => x.opfoelg && x.opfoelg <= iDag()).length + opgaver.filter(x => x.status === "ny").length : 0;
  const saet = (x, hvor, antal, t) => { x.querySelector(".antal")?.remove(); x.insertAdjacentHTML(hvor, prik(antal).replace("nye", t)); };
  saet($("wNav").querySelector("[data-f=opfoelgning]"), "beforeend", n, "at følge op på");
  const ialt = login() ? nytAntal + n : 0; saet($("bundW"), "beforeend", ialt, "at se på"); saet($("navW"), "afterbegin", ialt, "at se på");   // nyt og opfølgning under ét
}
const FANER = {nyt:"Min watchlist", virksomheder:"Mine virksomheder", muligheder:"Mulighedskompasset", opfoelgning:"Opfølgning og kalender", soegninger:"Mine søgninger", konto:"Min konto"};
function visFane(f){
  $("wTitel").textContent = FANER[f]; document.title = FANER[f] + " · Regnskabskompasset";
  for (const x of $("mine").querySelectorAll("[data-fane]")) x.hidden = x.dataset.fane !== f;
  for (const x of $("wNav").children) if (x.dataset.f === f){ x.setAttribute("aria-current", "page"); const n = $("wNav"); if (n.scrollWidth > n.clientWidth) n.scrollLeft = x.offsetLeft - 40; } else x.removeAttribute("aria-current");
}
function huskSenest(r){ if (!login()) return; const l = (laes(SENEST) || []).filter(x => x.c !== r.cvr_nummer); l.unshift({c:r.cvr_nummer, n:r.navn || "Ukendt"}); localStorage.setItem(SENEST, JSON.stringify(l.slice(0, 5))); }
function visSenest(){
  const l = laes(SENEST) || []; $("senest").hidden = !l.length;
  $("senest").innerHTML = `<h3>Senest besøgt</h3><ul class="dliste">${l.map(x => `<li><a href="#${esc(x.c)}">${esc(x.n)}</a></li>`).join("")}</ul>`;
}
function lukLogin(){   // private data må ikke blive stående på siden, når login er væk eller udløbet
  localStorage.removeItem(LOGIN); localStorage.removeItem(SENEST); localStorage.removeItem(MORGEN); graenser = null; soegninger = []; nytAntal = 0; mine = []; opgaver = []; kompasNyt = []; wKlar = null; visLogin();
  for (const id of ["opgaver", "nyt", "soegListe", "mineTal", "mineListe", "mineInfo", "mineMail", "opfDatoer", "senest", "kompas", "opdag", "listeTalI", "morgen", "kalender", "graenser"]) $(id).textContent = ""; $("listeTal").hidden = true;
  if ($("modF")) $("modF").innerHTML = '<h3>Hænger de sammen?</h3><p>Du er logget ud. <a href="#raadgiver">Log ind igen</a> for at se svaret.</p>';
  if ($("moede").innerHTML) $("moede").innerHTML = '<h2>Mødeforberedelse</h2><p>Du er logget ud. <a href="#raadgiver">Log ind igen</a> for at se siden.</p>';
  $("kForm").reset(); $("nkMail").value = ""; if (kd){ rydKoncern(); $("koncern").innerHTML = '<h2>Koncerndiagram</h2><p>Du er logget ud. <a href="#raadgiver">Log ind igen</a> for at se diagrammet.</p>'; }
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
  const t = await r.text(); return t ? JSON.parse(t) : null;   // svaret er tomt, når vi har bedt om ikke at få rækkerne retur
}
// Noter må ikke indeholde CPR-numre. Ti cifre, der begynder med en dato, bliver stoppet, før noget bliver sendt
const harCpr = t => [...(t || "").matchAll(/(?<!\d)(\d\d)(\d\d)\d\d[-\s]?\d{4}(?!\d)/g)].some(([, d, m]) => +d >= 1 && +d <= 31 && +m >= 1 && +m <= 12);
const CPR_NEJ = "Det ligner et CPR-nummer. Fjern det, så kan du gemme noten.";
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const NYKODE = "dealradar_nykode";   // har bedt om et link, fordi koden mangler
const mailSendt = "Vi har sendt dig en mail fra login@regnskabskompasset.dk. Tryk på knappen i den, og åbn den i den samme browser som nu. Kan du ikke finde den? Så kig i spam eller uønsket post.";
if (TURNSTILE) $("logind").parentNode.addEventListener("focusin", () => robotKlar()?.catch(() => {}));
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
    $("adgang").value = ""; const h = tilbage(); if (h){ visLogin(); location.hash = h; } else { visLogin(); vis(); }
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
  history.replaceState(null, "", location.pathname + (localStorage.getItem(NYKODE) ? "#watchlist/konto" : "#watchlist"));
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
  mkLink();
  const hvem = login().mail;
  try{
    const felter = "profiler?select=navn,arbejdsgiver,rolle,nyhedsbrev";
    let uge = true, l;   // ugemail vises først, når kolonnen findes i Supabase
    try{ l = await min(felter + ",ugemail"); }catch{ uge = false; l = await min(felter); }
    const k = l[0] || {};
    if (login()?.mail !== hvem) return;
    $("kNavn").value = k.navn || ""; $("kFirma").value = k.arbejdsgiver || ""; $("kRolle").value = k.rolle || ""; $("kNyhed").checked = !!k.nyhedsbrev; $("kUge").checked = !!k.ugemail; $("kUgeLinje").hidden = !uge;
    $("kontoSvar").textContent = ""; $("konto").open = !l.length; $("konto").hidden = false;   // åben, til man har gemt første gang
  }catch{ $("konto").hidden = true; }
}
$("kForm").onsubmit = async e => {
  e.preventDefault();
  const knap = e.target.querySelector("button"), tekst = id => $(id).value.trim() || null;
  knap.disabled = true; $("kontoSvar").textContent = "Gemmer…";
  try{
    await min("profiler?on_conflict=bruger", "POST", {navn:tekst("kNavn"), arbejdsgiver:tekst("kFirma"), rolle:$("kRolle").value || null, nyhedsbrev:$("kNyhed").checked, ...($("kUgeLinje").hidden ? {} : {ugemail:$("kUge").checked})}, "resolution=merge-duplicates,return=representation");
    const ja = [$("kUge").checked && "nyt om dine virksomheder", $("kNyhed").checked && "nye funktioner"].filter(Boolean);
    $("kontoSvar").textContent = "Gemt. " + (ja.length ? "Du får mail om " + ja.join(" og ") + "." : "Du får ingen mails.");
  }catch{ $("kontoSvar").textContent = "Det blev ikke gemt. Prøv igen om lidt."; }
  knap.disabled = false;
};
$("sletMig").onclick = async () => {
  if (!confirm("Vil du slette din bruger? Dine gemte virksomheder, noter og søgninger bliver også slettet. Det kan ikke fortrydes.")) return;
  try{ await min("rpc/slet_mig", "POST", {}); lukLogin(); glem(); alert("Din bruger er slettet."); history.replaceState(null, "", location.pathname); location.reload(); }
  catch{ $("kontoSvar").textContent = "Brugeren blev ikke slettet. Prøv igen, eller skriv til kontakt@regnskabskompasset.dk."; }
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
  boks.hidden = false; visOpfAntal();
  boks.innerHTML = `<h3>Nye regnskaber at se på</h3>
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
const MINE = {alle:["Alle", () => true], nyt:["Nyt regnskab", x => x.nyt], sig:["Værd at se på", x => x.sig?.length], uden:["Ikke kontaktet", x => !x.status && mine.some(y => y.status)], moede:["Møde booket", x => x.status === "moede"], kunde:["Kunder", x => x.status === "kunde"]};
// Nyt om de gemte virksomheder: nye regnskaber og ændringer i CVR de sidste 30 dage
const SET = "dealradar_set";   // hvad man allerede har set, i denne browser
const NYT = {navn:x => `Nyt navn: ${x.efter}. Før: ${x.foer}`, adresse:x => `Flyttet til ${x.efter}`, branche:x => `Ny branche: ${x.efter}`, form:x => `Ny selskabsform: ${x.efter}`,
  reklame:x => x.efter === "ja" ? "Er blevet reklamebeskyttet" : "Er ikke længere reklamebeskyttet", ansatte:x => `Fra ${x.foer} til ${x.efter} ansatte`,
  ledelse:() => "Ændring i ledelsen", ejere:() => "Ændring i ejerne", lukket:() => "Er ikke længere aktiv i CVR", proces:x => PROCES[x.efter] || "Er ikke længere " + (PROCES[x.foer] || "under opløsning").toLowerCase(), revisor:() => "Ny revisor", kapital:x => `Selskabskapitalen er ${Number(x.efter) > Number(x.foer) ? "sat op" : "sat ned"} fra ${kr(x.foer / 1000)} til ${kr(x.efter / 1000)}`, datter:x => `Ny ejerandel i ${x.efter}`, regnskab:() => "Nyt regnskab"};
async function hentNyt(cvr){   // {nyt, regnskab:{cvr: dato}}
  const regnskab = {}, ud = [];
  for (let i = 0; i < cvr.length; i += 100)
    for (const x of await hent({select:"cvr_nummer,offentliggjort,periode_slut,resultat,resultat_forrige", offentliggjort:"gte." + omDage(-30), cvr_nummer:`in.(${cvr.slice(i, i + 100).join(",")})`}, "radar").catch(() => [])){
      regnskab[x.cvr_nummer] = x.offentliggjort; ud.push({cvr:x.cvr_nummer, dato:x.offentliggjort.slice(0, 10), type:"regnskab", g:x});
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
// Alt i listen står i CVR eller i et regnskab. Det, vi selv har regnet ud, er mærket "Beregnet"
const NYTVIS = {alt:["Alt", () => true], ny:["Nye for dig", x => x.ny], regnskab:["Regnskaber", x => x.type === "regnskab"], personer:["Ledelse og ejere", x => x.type === "ledelse" || x.type === "ejere"], andet:["Andet", x => !/^(regnskab|ledelse|ejere)$/.test(x.type)]};
let nytVis = "alt";
function nytTal(x, r){
  if (x.type !== "regnskab" || !r || r.tjek_tal || r.resultat == null || val(r) && !omregnet(r) || r.periode_slut !== x.g?.periode_slut) return "";
  const f = resultatFoer(r, x.g), d = f == null ? null : r.resultat - f;
  return `<p>Årets resultat: <b>${esc(kr(r.resultat))}</b></p>` + (d ? `<p><span class="fb b">Beregnet</span>${esc(kr(Math.abs(d)))} ${d > 0 ? "bedre" : "dårligere"} end året før</p>` : "");
}
// En nyhed kan blive til en opfølgning med det samme. En aftalt dato bliver aldrig skiftet ud
const nytDato = m => !m ? "" : m.opfoelg ? `<span class="note">Følges op ${esc(dato(m.opfoelg))}</span>` : `<button class="link" type="button" data-op="${esc(m.cvr)}">Følg op</button>`;
function nytOpAaben(knap, rod){   // knappen "Følg op" bliver til et felt med en dato
  const op = knap.dataset.op; knap.closest("p").outerHTML = `<div class="nytop"><label>Følg op den<input type="date" value="${forslagDato()}"></label><div class="logknap"><button type="button" data-gem="${esc(op)}">Gem datoen</button></div><p class="note" role="status"></p></div>`;
  rod.querySelector(`[data-gem="${op}"]`)?.closest(".nytop").querySelector("input").focus();
}
async function gemNytDato(boks, m, d, tegn){
  const svar = boks.querySelector("[role=status]"); if (!d){ svar.textContent = "Vælg en dato."; return; }
  try{ await min(`kunder?id=eq.${m.id}&opfoelg=is.null`, "PATCH", {opfoelg:d}); m.opfoelg = d; tegnMine(); tegn(); }catch{ svar.textContent = "Datoen blev ikke gemt. Prøv igen."; }
}
function tegnNyt(alt, navne, alle = false){
  const lister = alleLister(), paa = listeVis && lister.includes(listeVis) ? new Set(mine.filter(x => (x.lister || []).includes(listeVis)).map(x => Number(x.cvr))) : null, nyt = paa ? alt.filter(x => paa.has(Number(x.cvr))) : alt, igen = () => tegnNyt(alt, navne, alle);
  $("nyt").hidden = false; if (!nyt.some(NYTVIS[nytVis][1])) nytVis = "alt";
  const l = nyt.filter(NYTVIS[nytVis][1]), vis = alle ? l : l.slice(0, 8), knap = Object.entries(NYTVIS).filter(([k, [, f]]) => k === "alt" || nyt.some(f));
  $("nyt").innerHTML = "<h3>Nyt de sidste 30 dage</h3>" + (lister.length && alt.length ? `<label class="nytl">Vis listen<select id="nytL"><option value="">Alle mine virksomheder</option>${lister.map(n => `<option ${n === listeVis ? "selected" : ""}>${esc(n)}</option>`).join("")}</select></label>` : "") + (nyt.length ? `${knap.length > 2 ? `<div class="logknap" role="group" aria-label="Vis">${knap.map(([k, [t]]) => `<button type="button" data-n="${k}" aria-pressed="${k === nytVis}">${t}</button>`).join("")}</div>` : ""}
    <div class="feed"><ul class="fliste">${vis.map((x, i) => { const r = navne[x.cvr]; return `<li class="hn" data-i="${i}"><a href="#${esc(x.cvr)}">${esc(r?.navn || (x.type === "lukket" && x.foer) || "CVR " + x.cvr)}</a><time>${esc(dato(x.dato))}</time><p>${x.ny ? '<span class="maerke">Ny</span> ' : ""}${esc(NYT[x.type](x))}${r?.reklamebeskyttet ? ' <span class="rb ro">Reklamebeskyttet</span>' : ""}</p>${nytTal(x, r)}<p class="nytk">${x.type === "regnskab" ? `<button class="link" type="button" data-aendr="${esc(x.cvr)}" data-navn="${esc(r?.navn || "CVR " + x.cvr)}">Se, hvad der er ændret</button>` : ""}${nytDato(mine.find(y => Number(y.cvr) === Number(x.cvr)))}</p></li>`; }).join("")}</ul><section id="panel" aria-live="polite" aria-label="Valgt virksomhed"></section></div>${vis.length < l.length ? `<p><button class="ghost" type="button" id="nytAlle">Vis alle ${l.length}</button></p>` : ""}`
    : paa && alt.length ? '<p class="note">Intet nyt på denne liste de sidste 30 dage.</p>' : mine.length ? '<p class="note">Intet nyt lige nu. Her kommer nye regnskaber, nyt navn, ny adresse og ændringer i ledelse og ejere.</p>'
    : '<div class="boks"><b>Følg din første virksomhed</b><p>Find en virksomhed, og tryk på "Føj til watchlist". Så ser du her, når der er et nyt regnskab eller en ændring i CVR.</p><p><a class="btn" href="#soeg" style="display:inline-flex;align-items:center;min-height:46px;border-radius:var(--r2);text-decoration:none">Find en virksomhed</a></p></div>');
  if ($("nytAlle")) $("nytAlle").onclick = () => tegnNyt(alt, navne, true);
  if ($("nytL")) $("nytL").onchange = e => { listeVis = e.target.value; tegnMine(); tegnNyt(alt, navne); $("nytL").focus(); };
  $("nyt").onclick = e => {
    const n = e.target.dataset?.n; if (n){ nytVis = n; tegnNyt(alt, navne); $("nyt").querySelector(`[data-n=${n}]`)?.focus(); return; }
    const op = e.target.dataset?.op, m = mine.find(x => String(x.cvr) === (op || e.target.dataset?.gem));
    if (op && m){ nytOpAaben(e.target, $("nyt")); return; }
    if (e.target.dataset?.gem && m){ const b = e.target.closest(".nytop"); gemNytDato(b, m, b.querySelector("input").value, igen); return; }
    if (e.target.closest(".nytop")) return;
    const li = e.target.closest(".hn"); if (li && almKlik(e) && bredt.matches && navne[vis[li.dataset.i].cvr]){ e.preventDefault(); visPanel(vis[li.dataset.i], navne, li); }
  };
  const f = vis.findIndex(x => navne[x.cvr]); if (f >= 0 && bredt.matches) visPanel(vis[f], navne, $("nyt").querySelector(`[data-i="${f}"]`));
}
const bredt = matchMedia("(min-width:1100px)"); let panelNr = 0;
async function visPanel(x, navne, li){   // de vigtigste tal ved siden af listen, så man ikke skal frem og tilbage
  const r = navne[x.cvr], P = $("panel"), nr = ++panelNr; if (!P) return;
  for (const y of $("nyt").querySelectorAll(".hn")) y.classList.toggle("valgt", y === li);
  const skjult = r.tjek_tal || val(r) && !omregnet(r), b = v => skjult ? "Skjult" : kr(v), t = (n, v) => `<div><small>${n}</small><b>${esc(v)}</b></div>`;
  P.innerHTML = `<h3>${esc(r.navn || "Ukendt")}</h3><p class="note" style="margin:4px 0 0">${esc([r.bynavn, r.branche].filter(Boolean).join(" · "))}</p>${r.reklamebeskyttet ? '<p style="margin:8px 0 0"><span class="rb ro">Reklamebeskyttet</span></p>' : ""}
    ${r.periode_slut ? `<div class="kv">${t("Årets resultat", b(r.resultat)) + t("Egenkapital", b(r.egenkapital)) + t("Soliditetsgrad", r.tjek_tal ? "Skjult" : r.soliditet == null ? "Ikke oplyst" : r.soliditet.toLocaleString("da-DK") + " %") + t(r.klasse === "IFRS" ? "Ansatte i selve selskabet" : "Ansatte", r.ansatte == null ? "Ikke oplyst" : fmt(r.ansatte))}</div><div class="kv5"></div><p class="note">Regnskab til ${esc(dato(r.periode_slut))}</p>` : '<p class="note">Vi har ikke et regnskab.</p>'}
    <div class="logknap"><a class="btn" href="#${esc(r.cvr_nummer)}">Åbn virksomheden</a><a class="btn ghost" href="#mod/${esc(r.cvr_nummer)}">Sammenlign</a><a class="btn ghost" href="#koncern/${esc(r.cvr_nummer)}">Koncerndiagram</a></div>`;
  if (!r.periode_slut) return;
  const [g, h] = await Promise.all([hent({select:"*", cvr_nummer:"eq." + r.cvr_nummer}, "radar").catch(() => []), hent({select:"valuta,aar", cvr:"eq." + r.cvr_nummer}, "regnskab_historik").catch(() => [])]);
  if (nr === panelNr && login()) visKurve(r, g[0] || {}, h[0], P.querySelector(".kv5"));
}
async function visMine(){
  visLogin();
  if (!login()){ $("mineSoeg").hidden = true; return; }
  const klarSoeg = visSoegninger(); visKonto();
  $("mineMail").textContent = $("nkMail").value = login().mail; $("mineInfo").textContent = "Henter…"; $("mineListe").innerHTML = ""; $("mineFilter").hidden = $("nyt").hidden = true; visSenest();
  try{
    const k = await min(`kunder?select=id,cvr,aarsag,opfoelg,oprettet,${await lister() ? "lister," : ""}kunde_noter(id,type,tekst,oprettet,moede_tid)&order=oprettet.desc&kunde_noter.order=oprettet.desc&kunde_noter.limit=30&limit=1000`);
    const navne = {};
    for (let i = 0; i < k.length; i += 100)
      for (const x of await hent({select:"*", cvr_nummer:`in.(${k.slice(i, i + 100).map(x => x.cvr).join(",")})`})) navne[x.cvr_nummer] = x;
    const [{nyt, regnskab:nye}, poster] = await Promise.all([hentNyt(k.map(x => x.cvr)), hentPoster(k.map(x => x.cvr)), hentGraenser()]); if (!login()) return; morgenHusk(nyt);
    mine = k.map(x => ({...x, r:navne[x.cvr], nyt:nye[x.cvr], p:poster[x.cvr], sig:signaler(navne[x.cvr], poster[x.cvr], x.aarsag), status:x.kunde_noter.find(n => n.type)?.type, note:x.kunde_noter.find(n => n.tekst)}))
      .sort((a, b) => (a.opfoelg || "9999").localeCompare(b.opfoelg || "9999"));   // dem, der skal følges op på, først
    kompasNyt = nyt; tegnMine(); tegnNyt(nyt, navne); tegnKompas(); visOpgaver(klarSoeg);
    if (!kompasB) hentTop("benchmark").then(b => { kompasB = b; if (login() && mine.length && !$("kompas").querySelector(".nytop")) tegnKompas(); }).catch(() => {});
    localStorage.setItem(SET, JSON.stringify(nyt.map(x => x.id))); nytAntal = 0; visLogin();
  }catch{ if (login()) $("mineInfo").textContent = "Listen kunne ikke hentes. Prøv igen om lidt."; }
}
// Møder: tiden bliver gemt med tidszone og vist i brugerens egen
const moedeTekst = t => { const d = new Date(t); return `${d.toLocaleDateString("da-DK", {weekday:"long", day:"numeric", month:"long", year:"numeric"})} kl. ${moedeKl(t)}`; };
const moedeKl = t => new Date(t).toLocaleTimeString("da-DK", {hour:"2-digit", minute:"2-digit"}), lokalDag = t => new Date(t).toLocaleDateString("sv-SE");
const naesteMoede = l => (l || []).filter(n => n.type === "moede" && n.moede_tid && lokalDag(n.moede_tid) >= iDag()).sort((a, b) => Date.parse(a.moede_tid) - Date.parse(b.moede_tid))[0];
// Begge felter eller ingen af dem. Giver null, når tiden ikke er valgt, og undefined, når den kun er halv eller forkert
function moedeLaes(dag, kl){ if (!dag && !kl) return null; const t = new Date(`${dag}T${kl}`); return dag && kl && !isNaN(t) && t.getFullYear() >= 2000 && t.getFullYear() < 2100 ? t.toISOString() : undefined; }
const moedeFelter = (id, t) => `<div class="grid opf motid"><label>Mødets dato<input id="${id}D" type="date" value="${t ? esc(lokalDag(t)) : ""}"></label><label>Klokken<input id="${id}K" type="time" value="${t ? new Date(t).toLocaleTimeString("sv-SE", {hour:"2-digit", minute:"2-digit"}) : ""}"></label></div>`;
const MOEDE_FEJL = "Vælg både dato og klokkeslæt, eller lad begge være tomme.";
const bekraeft = t => `Hej\n\nJeg bekræfter vores møde ${moedeTekst(t)}.\n\nPasser tidspunktet ikke, så skriv gerne til mig.\n\nVenlig hilsen\n`;
// Kalenderfil: opfølgninger er heldagsaftaler, og møder har et klokkeslæt. Ingen noter. Samme id hver gang, så kalenderen opdaterer og ikke laver en kopi
function icsLav(l, nu = new Date(), moeder = []){
  const t = s => String(s).replace(/[\\;,]/g, "\\$&").replace(/\r?\n/g, " "), d = x => x.replace(/-/g, ""), enc = new TextEncoder(), naeste = x => { const y = new Date(x + "T00:00:00Z"); y.setUTCDate(y.getUTCDate() + 1); return d(y.toISOString().slice(0, 10)); };
  const fold = s => { let ud = "", n = 0; for (const c of s){ const b = enc.encode(c).length; if (n + b > 74){ ud += "\r\n "; n = 1; } ud += c; n += b; } return ud; };
  const utc = x => new Date(x).toISOString().replace(/[-:]|\.\d+/g, ""), st = utc(nu), navn = x => x.r?.navn || "CVR " + x.cvr;
  const beg = (x, id, tid, titel, fri) => ["BEGIN:VEVENT", `UID:${id}@regnskabskompasset.dk`, `DTSTAMP:${st}`, ...tid, `SUMMARY:${t(titel)}`, `URL:https://regnskabskompasset.dk/#${x.cvr}`, ...(fri ? ["TRANSP:TRANSPARENT"] : []), "END:VEVENT"];
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Regnskabskompasset//Watchlist//DA", "CALSCALE:GREGORIAN",
    ...l.flatMap(x => beg(x, "opfoelgning-" + x.cvr, [`DTSTART;VALUE=DATE:${d(x.opfoelg)}`, `DTEND;VALUE=DATE:${naeste(x.opfoelg)}`], "Følg op: " + navn(x), true)),
    ...moeder.flatMap(({x, n}) => beg(x, "moede-" + n.id, [`DTSTART:${utc(n.moede_tid)}`, `DTEND:${utc(Date.parse(n.moede_tid) + 36e5)}`], "Møde: " + navn(x))), "END:VCALENDAR"].map(fold).join("\r\n") + "\r\n";
}
const icsGem = (l, m) => gemFil(new Blob([icsLav(l, new Date(), m)], {type:"text/calendar;charset=utf-8"}), "ics");
const kommendeMoeder = () => mine.map(x => ({x, n:naesteMoede(x.kunde_noter)})).filter(y => y.n).sort((a, b) => Date.parse(a.n.moede_tid) - Date.parse(b.n.moede_tid));
$("opfDatoer").addEventListener("click", e => { if (e.target.id === "icsHent") icsGem(mine.filter(x => x.opfoelg), kommendeMoeder()); });
function tegnMine(){
  tegnListeValg(); const paa = listeVis ? mine.filter(x => (x.lister || []).includes(listeVis)) : mine; tegnListeTal(paa); const vis = paa.filter(MINE[mineVis][1]);
  $("mineInfo").textContent = mine.length ? `${fmt(mine.length)} virksomhed${mine.length === 1 ? "" : "er"}. Kun du kan se listen og dine noter.` : "Listen er tom. Find en virksomhed, og tryk på \"Føj til watchlist\".";
  $("mineFilter").hidden = $("mineTal").hidden = !mine.length;
  const siden = omDage(-30), log = mine.flatMap(x => x.kunde_noter.filter(n => n.type && n.oprettet >= siden));
  const stk = (typer, en, flere) => { const n = log.filter(x => typer.includes(x.type)).length; return `${n} ${n === 1 ? en : flere}`; };
  const nu = mine.filter(x => x.opfoelg && x.opfoelg <= iDag()), senere = mine.filter(x => x.opfoelg > iDag()), uge = senere.filter(x => x.opfoelg <= omDage(7)).length;
  const felt = (h, n, t, k = "") => `<a href="#watchlist/${h}" ${k}><b>${n}</b>${t}</a>`;
  $("mineTal").innerHTML = `<div class="felter">${felt("virksomheder", mine.filter(MINE.nyt[1]).length, "har nyt regnskab", 'data-v="nyt"')}${felt("opfoelgning", nu.length, "skal følges op nu", nu.length ? 'class="haster"' : "")}${felt("opfoelgning", uge, "de næste 7 dage")}</div>`;
  const dl = (t, l) => l.length ? `<h3>${t}</h3><ul class="dliste">${l.map(x => `<li><a href="#${x.cvr}">${esc(x.r?.navn || "CVR " + x.cvr)}</a>${opfMaerke(x.opfoelg)}</li>`).join("")}</ul>` : "";
  const mo = kommendeMoeder();
  $("opfDatoer").innerHTML = (mo.length ? `<h3>Kommende møder</h3><ul class="dliste">${mo.map(({x, n}) => `<li><a href="#moede/${esc(x.cvr)}">${esc(x.r?.navn || "CVR " + x.cvr)}</a><span class="maerke ${lokalDag(n.moede_tid) === iDag() ? "nu" : ""}">${esc(moedeTekst(n.moede_tid))}</span></li>`).join("")}</ul>` : "") + dl("Følg op nu", nu) + dl("Kommende", senere) + (nu.length + senere.length + mo.length ? '<p><button class="ghost" type="button" id="icsHent">Hent datoerne til din kalender</button></p><p class="note">Filen har kun virksomhedens navn og tidspunktet. Møder er sat til en time. Dine noter er ikke med. Flytter du en dato her, så hent filen igen.</p>' : "") || '<p class="intro">Ingen datoer endnu. Åbn en virksomhed på din watchlist, og vælg en dato.</p>';
  if (log.length) $("opfDatoer").insertAdjacentHTML("beforeend", `<p class="note">Dine sidste 30 dage: ${stk(["talt", "forsoegt"], "kontakt", "kontakter")}, ${stk(["moede"], "møde booket", "møder booket")} og ${stk(["kunde"], "ny kunde", "nye kunder")}.</p>`);
  visOpfAntal(); tegnMorgen(); tegnKalender(); tegnGraenser();
  $("mineFilter").innerHTML = Object.entries(MINE).filter(([k, [, f]]) => k === "alle" || k === mineVis || paa.some(f)).map(([k, [t, f]]) => `<button type="button" data-v="${k}" aria-pressed="${k === mineVis}">${t} (${paa.filter(f).length})</button>`).join("");
  $("mineListe").innerHTML = vis.length || !mine.length ? vis.map(x => `<li><a href="#${x.cvr}">${esc(x.r?.navn || "CVR " + x.cvr)}</a> ${procesMaerke(x.r)}${x.r?.reklamebeskyttet ? '<span class="rb ro">Reklamebeskyttet</span>' : ""}
      <span class="meta">${x.r ? esc([x.r.branche, [x.r.postnr, x.r.bynavn].filter(Boolean).join(" ")].filter(Boolean).join(" · ")) : "Ikke længere aktiv i CVR"}${x.aarsag ? "<br>" + esc(AARSAG[x.aarsag]) : ""}</span>
      ${x.r?.periode_slut && !x.r.tjek_tal && !(val(x.r) && !omregnet(x.r)) ? `<span class="tl"><span>Årets resultat <b>${esc(kr(x.r.resultat))}</b></span><span>Egenkapital <b>${esc(kr(x.r.egenkapital))}</b></span></span>` : ""}
      ${x.status || x.opfoelg || x.nyt ? `<p>${logMaerke(x.status)} ${opfMaerke(x.opfoelg)} ${x.nyt ? `<span class="maerke">Nyt regnskab ${esc(dato(x.nyt))}</span>` : ""}</p>` : ""}
      ${x.sig?.length ? `<p class="sigm"><b>Værd at se på:</b> ${x.sig.map(s => esc(s.navn)).join(" · ")}</p>` : ""}
      ${x.lister?.length ? `<p>${x.lister.map(n => `<span class="maerke">${esc(n)}</span>`).join(" ")}</p>` : ""}
      ${x.note ? `<p>${esc(x.note.tekst.length > 140 ? x.note.tekst.slice(0, 140) + "…" : x.note.tekst)}</p>` : ""}</li>`).join("") : "<li>Ingen virksomheder her lige nu.</li>";
}
$("mineFilter").onclick = $("mineTal").onclick = e => { const v = e.target.closest("[data-v]")?.dataset.v; if (v){ mineVis = v; tegnMine(); } };
// Reklamebeskyttede bliver gemt til overblik. Grunden kan skiftes bagefter på selskabets side.
const gemPaaListe = r => min("kunder", "POST", {cvr:Number(r.cvr_nummer), aarsag:r.reklamebeskyttet ? "overblik" : null});
const listeKnap = r => { const paa = paaListe.has(r.cvr_nummer); return `<button class="paaliste" type="button" data-gem="${esc(r.cvr_nummer)}" ${paa ? "disabled" : ""}>${paa ? "★ På din watchlist" : "☆ Føj til watchlist"}</button>`; };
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
// Et møde øverst i boksen: tidspunkt, kalender og bekræftelse. Vi sender ikke noget. Brugeren trykker selv og sender fra sin egen mail
const moedeVenter = n => n.type === "moede" && (!n.moede_tid || lokalDag(n.moede_tid) >= iDag());
const moedeBlad = t => { const d = new Date(t); return `<span class="blad" aria-hidden="true"><small>${esc(d.toLocaleDateString("da-DK", {month:"short"}).replace(".", ""))}</small><b>${d.getDate()}</b></span>`; };
const storFor = s => s[0].toUpperCase() + s.slice(1), UD = 'target="_blank" rel="noopener noreferrer"';
function kalLinks(t, navn){
  const a = new Date(t), b = new Date(a.getTime() + 36e5), u = d => d.toISOString().replace(/[-:]|\.\d+/g, ""), titel = "Møde: " + navn;
  return {google:"https://calendar.google.com/calendar/render?" + new URLSearchParams({action:"TEMPLATE", text:titel, dates:`${u(a)}/${u(b)}`}), outlook:"https://outlook.office.com/calendar/0/deeplink/compose?" + new URLSearchParams({path:"/calendar/action/compose", rru:"addevent", subject:titel, startdt:a.toISOString(), enddt:b.toISOString()}).toString().replace(/\+/g, "%20")};
}
function mailLinks(emne, tekst){
  const e = encodeURIComponent, su = e(emne), bo = e(tekst.replace(/\n/g, "\r\n"));
  return {gmail:`https://mail.google.com/mail/?view=cm&fs=1&su=${su}&body=${bo}`, outlook:`https://outlook.office.com/mail/deeplink/compose?subject=${su}&body=${bo}`, program:`mailto:?subject=${su}&body=${bo}`};
}
function moedeKort(n, r){
  const t = n.moede_tid, flyt = `${moedeFelter("mf" + n.id, t)}<p><button class="btn" type="button" data-mflyt="${n.id}">Gem tidspunktet</button></p><p class="note" role="status" id="mfS${n.id}"></p>`;
  if (!t) return `<section class="mokort"><h4>Mødet mangler dato og tid</h4><p>Vælg dem her. Så kan du lægge mødet i din kalender og skrive en bekræftelse.</p>${flyt}</section>`;
  const k = kalLinks(t, r.navn || "CVR " + r.cvr_nummer), kommer = Date.parse(t) > Date.now();
  return `<section class="mokort"><div class="mohoved">${moedeBlad(t)}<div><small>${kommer ? "Kommende møde" : "Møde i dag"}</small><h4>${esc(storFor(moedeTekst(t)))}</h4></div></div>
    <h5>Læg i din kalender</h5><div class="logknap"><a class="btn ghost" href="${esc(k.google)}" ${UD}>Google</a><a class="btn ghost" href="${esc(k.outlook)}" ${UD}>Outlook på nettet</a><button type="button" data-mics="${n.id}">Apple</button><button type="button" data-mics="${n.id}">Outlook-program</button></div><p class="note">Apple og Outlook-program henter en fil. Åbn den, og tryk på Tilføj.</p>
    <h5>Send en bekræftelse</h5><label class="note" for="bek${n.id}">Ret teksten, som du vil</label><textarea id="bek${n.id}" rows="7">${esc(bekraeft(t))}</textarea><div class="logknap" data-bek="${n.id}"><a class="btn ghost" data-m="gmail" ${UD}>Gmail</a><a class="btn ghost" data-m="outlook" ${UD}>Outlook på nettet</a><a class="btn ghost" data-m="program">Mit mailprogram</a><button type="button" data-mkop="${n.id}">Kopiér teksten</button></div><p class="note">Du vælger selv modtageren og trykker på Send i din egen mail.</p>
    <details class="ark"><summary>Flyt mødet</summary>${flyt}</details></section>`;
}
// I loggen: kun tidspunktet. Et møde, der er holdt, kan få rettet sin dato
const moedeLog = n => n.type !== "moede" || !n.moede_tid ? "" : `<div class="motd"><b>${esc(storFor(moedeTekst(n.moede_tid)))}</b>${moedeVenter(n) ? "" : `<details class="ark"><summary>Ret tidspunktet</summary>${moedeFelter("mf" + n.id, n.moede_tid)}<p><button class="btn" type="button" data-mflyt="${n.id}">Gem tidspunktet</button></p><p class="note" role="status" id="mfS${n.id}"></p></details>`}</div>`;
async function mit(r, her, gemt){   // boksen med noter på selskabets side
  if (!login()) return;
  const M = $("mit"), cvr = r.cvr_nummer, top = "<h3>Min liste og noter</h3>";
  const fejl = t => { const p = M.querySelector(".svar"); if (p) p.textContent = t; };
  let k;
  try { k = (await min(`kunder?select=id,aarsag,opfoelg,${await lister() ? "lister," : ""}kunde_noter(id,type,tekst,oprettet,moede_tid)&cvr=eq.${cvr}&kunde_noter.order=oprettet.desc`))[0]; }
  catch { if (her()) M.innerHTML = top + "<p>Noterne kunne ikke hentes. Prøv igen om lidt.</p>"; return; }
  if (!her()) return;
  const G = $("gem"); G.disabled = false; G.textContent = k ? "★ På din watchlist" : "☆ Føj til watchlist"; G.className = k ? "ghost" : "btn";
  G.onclick = () => { if (k){ visPf("noter"); $("pFaner").scrollIntoView(); } else $("paa").click(); };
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
  const nejTak = r.reklamebeskyttet ? !k.aarsag || k.aarsag === "overblik" : k.aarsag === "overblik";   // også når den er blevet beskyttet, efter den blev gemt
  M.innerHTML = `${top}<div class="logind" style="margin-top:0"><p style="margin:0">★ På din liste${k.aarsag ? ". " + esc(AARSAG[k.aarsag]) : ""}</p>
    <div id="mitMoeder">${k.kunde_noter.filter(moedeVenter).sort((a, b) => (Date.parse(a.moede_tid) || 0) - (Date.parse(b.moede_tid) || 0)).map(n => moedeKort(n, r)).join("")}</div>
    ${nejTak ? `<p class="note" style="margin:8px 0 0">Virksomheden har sagt nej tak til reklame. Kender I allerede hinanden, så vælg det her. Så kan du også notere kontakt og møder.</p>
    <label style="margin-top:8px">Forhold til virksomheden<select id="grund">${Object.entries(AARSAG).map(([v, t]) => `<option value="${v}" ${v === (k.aarsag || "overblik") ? "selected" : ""}>${t}</option>`).join("")}</select></label>`
    : `<p style="margin:14px 0 0">Hvad skete der?</p><div class="logknap" id="type" role="group" aria-label="Hvad skete der?">${Object.entries(LOG).map(([v, t]) => `<button type="button" data-t="${v}" aria-pressed="false">${t}</button>`).join("")}</div><div id="mTid" hidden>${moedeFelter("m")}</div>`}
    <div id="sig"></div>
    ${nejTak ? "" : `<div class="logknap" style="margin-top:14px"><a class="btn ghost" href="#moede/${esc(cvr)}">Åbn mødeforberedelsen</a></div><details class="ark"><summary>Spørgsmål til noten</summary><p class="note">Tryk på et spørgsmål. Så kommer det ned i noten, og du kan skrive svaret.</p><div class="spm" id="spm">${spoergsmaal(r).map(x => `<button type="button">${esc(x)}</button>`).join("")}</div></details>`}
    <label style="display:block;margin-top:12px">Note<textarea id="note" maxlength="4000"></textarea></label><p class="note" style="margin:4px 0 0">Skriv kun om virksomheden, ikke om personer. Ingen CPR-numre, helbred, privat økonomi eller andet følsomt eller fortroligt.</p>
    <button class="btn" type="button" id="gemnote">Gem</button><p class="svar" role="status"></p>
    <label style="margin:6px 0 14px;max-width:260px">Følg op den<input id="opf" type="date" value="${esc(k.opfoelg || "")}"></label>
    <div id="mitLister"></div>
    ${k.kunde_noter.map(n => `<div class="note1"><small>${esc(new Date(n.oprettet).toLocaleString("da-DK", {dateStyle:"medium", timeStyle:"short"}))}</small>${logMaerke(n.type)}${n.type && n.tekst ? "\n" : ""}<span class="nt">${esc(n.tekst || "")}</span>${moedeLog(n)}<br>${n.tekst ? `<button class="link" type="button" data-ret="${n.id}">Ret</button> ` : ""}<button class="link" type="button" data-slet="${n.id}">Slet</button></div>`).join("")}
    <button class="link" type="button" id="af">Fjern fra min liste</button></div>`;
  visListeFelt(k);
  if (gemt && $("mitMoeder").firstChild){ $("mitMoeder").insertAdjacentHTML("afterbegin", `<p class="mogemt" role="status" tabindex="-1">✓ ${gemt}</p>`); const g = $("mitMoeder").firstChild; g.focus({preventScroll:true}); g.scrollIntoView({block:"center"}); }
  hentPoster([cvr]).then(x => { const l = signaler(r, x[cvr], k.aarsag); if (her() && $("sig") && l) $("sig").innerHTML = "<h4>Værd at se på</h4>" + (l.length ? sigHtml(l, r) : '<p class="note">Vi fandt ingen store ændringer i det nyeste regnskab.</p>'); });
  if ($("spm")) $("spm").onclick = e => {
    if (e.target.tagName !== "BUTTON") return;
    const n = $("note"), ny = (n.value.trim() ? n.value.trimEnd() + "\n\n" : "") + e.target.textContent + "\n";
    if (ny.length > 4000){ fejl("Noten er fuld. Gem den først."); return; }
    n.value = ny; e.target.disabled = true; n.style.height = Math.min(400, n.scrollHeight + 30) + "px"; n.focus(); n.setSelectionRange(ny.length, ny.length);
  };
  let type = null;
  if ($("type")) $("type").onclick = e => { const t = e.target.dataset.t; if (!t) return; type = type === t ? null : t; for (const b of $("type").children) b.setAttribute("aria-pressed", b.dataset.t === type); $("mTid").hidden = type !== "moede"; };
  if ($("grund")) $("grund").onchange = async e => { try { await min("kunder?id=eq." + k.id, "PATCH", {aarsag:e.target.value}); if (her()) mit(r, her); } catch { fejl("Det blev ikke gemt. Prøv igen."); } };
  $("opf").onchange = async e => { try { await min("kunder?id=eq." + k.id, "PATCH", {opfoelg:e.target.value || null}); fejl(e.target.value ? "Datoen er gemt." : "Datoen er fjernet."); } catch { fejl("Datoen blev ikke gemt. Prøv igen."); } };
  $("gemnote").onclick = async () => {
    const tekst = $("note").value.trim() || null; if (!tekst && !type){ fejl(nejTak ? "Skriv en note først." : "Vælg, hvad der skete, eller skriv en note."); return; }
    if (harCpr(tekst)){ fejl(CPR_NEJ); return; }
    const tid = type === "moede" ? moedeLaes($("mD").value, $("mK").value) : null; if (tid === undefined){ fejl(MOEDE_FEJL); return; }
    $("gemnote").disabled = true;
    try { await min("kunde_noter", "POST", {kunde_id:k.id, tekst, type, ...(tid ? {moede_tid:tid} : {})}); if (her()) mit(r, her, type === "moede" && "Mødet er gemt."); }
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
  for (const b of M.querySelectorAll("[data-mics]")) b.onclick = () => icsGem([], [{x:{cvr, r}, n:k.kunde_noter.find(x => String(x.id) === b.dataset.mics)}]);
  for (const b of M.querySelectorAll("[data-mkop]")) b.onclick = async () => { const t = $("bek" + b.dataset.mkop); try { await navigator.clipboard.writeText(t.value); b.textContent = "Kopieret"; } catch { t.focus(); t.select(); b.textContent = "Teksten er markeret"; } };
  for (const B of M.querySelectorAll("[data-bek]")){
    const n = k.kunde_noter.find(x => String(x.id) === B.dataset.bek), T = $("bek" + n.id), saet = () => { const l = mailLinks("Bekræftelse på møde " + moedeTekst(n.moede_tid), T.value); for (const a of B.querySelectorAll("[data-m]")) a.href = l[a.dataset.m]; };
    saet(); T.oninput = saet;
  }
  for (const b of M.querySelectorAll("[data-mflyt]")) b.onclick = async () => {
    const id = b.dataset.mflyt, tid = moedeLaes($(`mf${id}D`).value, $(`mf${id}K`).value), S = $("mfS" + id); if (tid === undefined){ S.textContent = MOEDE_FEJL; return; }
    b.disabled = true;
    try { if (!(await min("kunde_noter?id=eq." + id, "PATCH", {moede_tid:tid})).length) throw 0; if (her()) mit(r, her, "Tidspunktet er gemt."); } catch { b.disabled = false; S.textContent = "Tidspunktet blev ikke gemt. Prøv igen."; }
  };
  $("af").onclick = () => slet("kunder?id=eq." + k.id, k.kunde_noter.length ? "Vil du fjerne virksomheden og slette alle dine noter om den?" : "Vil du fjerne virksomheden fra listen?");
}

