/* ---------- Din egen kommune og det lokale opgør mellem to virksomheder i samme branche ---------- */
// Fra bredde og længde til kommune. Regnes ud i browseren ud fra vores eget kort. Placeringen bliver ikke gemt og ikke sendt nogen steder hen
function kommuneVed(b, l){
  const q = l > 14 ? [315.25 + (l - 14.92) * 65.76, 107 + (55.14 - b) * 117.6] : [(l - 7.99) * 65.76, (57.806 - b) * 117.6]; let bedst = null, afst = 6;   // højst cirka 6 km fra kysten
  for (const k of kommuner){
    if ((k[0] === "k-BORNHOLM") !== (l > 14)) continue; let inde = false;
    for (const ring of k[4].split("M").filter(Boolean)){
      const p = ring.replace("Z", "").split("L").map(x => x.trim().split(" ").map(Number)); let j = p.at(-1);
      for (const i of p){
        if ((i[1] > q[1]) !== (j[1] > q[1]) && q[0] < (j[0] - i[0]) * (q[1] - i[1]) / (j[1] - i[1]) + i[0]) inde = !inde;
        const dx = i[0] - j[0], dy = i[1] - j[1], t = Math.max(0, Math.min(1, ((q[0] - j[0]) * dx + (q[1] - j[1]) * dy) / (dx * dx + dy * dy || 1))), a = Math.hypot(q[0] - j[0] - t * dx, q[1] - j[1] - t * dy); if (a < afst){ afst = a; bedst = k[0]; } j = i;
      }
    }
    if (inde) return k[0];
  }
  return bedst;
}
function saetHjem(o){
  try { localStorage.setItem("hjem", o); } catch {} hjemNu = o; duel.valgt = false; vaelg({o:hjemO()});
}
function visHjem(){
  if ($("hjemValg").options.length < 2) $("hjemValg").innerHTML = `<option value="">Vælg selv</option>` + kommuner.map(k => `<option value="${esc(k[0])}">${esc(k[1])}</option>`).join("");
  const h = hjemO(), lok = valg.o.startsWith("k-"); $("hjem").hidden = kunTop || !!hjemNu || lok; $("hjemFind").hidden = !navigator.geolocation;
  const L = $("hjemLinje"); L.hidden = kunTop || !$("hjem").hidden; if (L.hidden) return;
  $("hjemNavn").textContent = h !== "dk" && valg.o === h ? `Du starter i ${omrNavn(h)}.` : lok ? "" : h !== "dk" ? `Din kommune er ${OMR[h]}.` : "";
  $("hjemSkift").textContent = h !== "dk" && valg.o === h ? "Skift" : lok ? `Start altid i ${OMR[valg.o]}` : h !== "dk" ? `Gå til ${OMR[h]}` : "Start i din egen kommune";
}
$("hjemSkift").onclick = () => { const h = hjemO(); if (h !== "dk" && valg.o === h || h === "dk" && !valg.o.startsWith("k-")){ $("hjemLinje").hidden = true; $("hjem").hidden = false; $("hjemValg").value = ""; $("hjemTekst").textContent = "Hvilken kommune vil du starte i?"; } else if (valg.o.startsWith("k-")) saetHjem(valg.o); else vaelg({o:h}); };
$("hjemNej").onclick = () => saetHjem("dk");
$("hjemValg").onchange = e => { if (e.target.value) saetHjem(e.target.value); };
// Siger telefonen selv nej, hjælper det ikke at prøve igen. Så fortæller vi, hvor det bliver slået til
const STEDNEJ = () => "Din telefon eller browser giver ikke lov til at bruge placering. Vælg din kommune på listen." + (/iPhone|iPad/.test(navigator.userAgent) ? " Vil du slå det til? Åbn Indstillinger, Anonymitet og sikkerhed, Lokalitetstjenester og så Safari-websteder." : "");
function findKommune(T, knap, faerdig){
  knap.disabled = true; T.textContent = "Finder din kommune…";
  navigator.geolocation.getCurrentPosition(p => {
    knap.disabled = false; const o = kommuneVed(p.coords.latitude, p.coords.longitude);
    if (o) faerdig(o); else T.textContent = "Du ser ikke ud til at være i Danmark. Vælg din kommune på listen.";
  }, e => { knap.disabled = false; T.textContent = e.code === 1 ? STEDNEJ() : "Vi kunne ikke finde dig lige nu. Prøv igen, eller vælg din kommune på listen."; }, {timeout:12000, maximumAge:6e5});
}
$("hjemFind").onclick = () => findKommune($("hjemTekst"), $("hjemFind"), saetHjem);
// Første besøg på forsiden: fortæl hvorfor, og spørg om placeringen, når man har trykket ja. Har browseren allerede fået lov, finder vi kommunen uden at spørge.
// Svaret bliver husket, så boksen kun kommer én gang
const autoSet = () => { try { return !!localStorage.getItem("hjemAuto"); } catch { return true; } }, forFra = () => !location.hash && !$("forside").hidden && valg.o === "dk";
const stedLuk = () => { try { localStorage.setItem("hjemAuto", "1"); } catch {} $("hilsen").hidden = true; };
// Er man gået videre imens, husker vi kun kommunen og flytter ikke rundt på det, man ser
const stedSat = o => { stedLuk(); if (forFra()) return saetHjem(o); try { localStorage.setItem("hjem", o); } catch {} hjemNu = o; visHjem(); };
$("hilsenJa").onclick = () => findKommune($("hilsenTekst"), $("hilsenJa"), stedSat);
$("hilsenValg").onchange = e => { if (e.target.value) stedSat(e.target.value); };
$("hilsenNej").onclick = stedLuk;
addEventListener("keydown", e => { if (e.key === "Escape" && !$("hilsen").hidden) stedLuk(); });
addEventListener("hashchange", () => { $("hilsen").hidden = true; });
topKlar.then(() => setTimeout(async () => {
  const klar = () => !autoSet() && !hjemNu && hjemO() === "dk" && forFra(); if (!klar()) return;
  let lov = "prompt"; try { lov = (await navigator.permissions.query({name:"geolocation"})).state; } catch {}
  if (!klar()) return;
  if (lov === "granted") return navigator.geolocation.getCurrentPosition(p => { const o = kommuneVed(p.coords.latitude, p.coords.longitude); if (o && !autoSet() && !hjemNu) stedSat(o); }, () => {}, {timeout:20000, maximumAge:6e5});
  $("hilsenValg").innerHTML = `<option value="">Vælg selv på listen</option>` + kommuner.map(k => `<option value="${esc(k[0])}">${esc(k[1])}</option>`).join("");
  if (!navigator.geolocation || lov === "denied"){ $("hilsenJa").hidden = true; $("hilsenTekst").textContent = "Få nye regnskaber, toplister og virksomheder fra din egen kommune. Vælg den på listen."; }
  $("hilsen").hidden = false;
}, 1200)).catch(() => {});

// Ejer et andet selskab mindst halvdelen, siger vi til, at der kan være flere penge dér. Vi blander ikke de to selskabers tal
const HOLDNOTE = "Egenkapitalen er fra virksomhedens eget regnskab. Ejeren kan have flere penge i et holdingselskab bag.";
const beloebOk = r => r && r.periode_slut && r.egenkapital != null && !r.tjek_tal && (!val(r) || omregnet(r));
function visBagved(l){
  const h = (l || []).find(x => x.cvr && parseFloat(String(x.andel || "").replace(",", ".")) >= 50); if (!h || !$("bagved")) return;
  $("bagved").innerHTML = `${HOLDNOTE} Se ejeren: <a href="#${esc(h.cvr)}">${esc(h.navn)}</a>.`; $("bagved").hidden = false;
}

// Opgøret. Man starter med to fra toppen af en lokal branche og kan bytte begge ud
const KBR = ["toemrere", "vvs", "elektrikere", "murere", "malere", "auto", "biler", "restauranter", "frisoerer", "gartnere", "dagligvarer", "toejbutikker", "maeglere", "revisorer", "arkitekter", "it", "landbrug", "transport", "industri"];
let kamp = {}, kTid = 0;
const kampHash = () => location.hash.match(/^#kamp\/(\d{8})\/(\d{8})$/);
async function visKamp(){
  const K = $("kamp"), h = kampHash(); if (kunTop){ return; }
  if (h && h[1] !== h[2]){
    if (kamp.h === h[0]) return; const min = kamp = {h:h[0]};
    try { const l = await hent({select:"*", cvr_nummer:`in.(${h[1]},${h[2]})`}); if (kamp !== min) return; const f = c => { const r = l.find(x => x.cvr_nummer == c); return r && [r.cvr_nummer, r.navn, r.bynavn, r.reklamebeskyttet === false ? 0 : 1]; }, par = [f(h[1]), f(h[2])];
      if (par[0] && par[1]){ Object.assign(min, {l:par, a:0, b:1, fast:true}); $("kT").textContent = "Hvem vinder?"; $("kBr").hidden = $("kNyt").hidden = true; kampKlar(); K.hidden = false; setTimeout(() => hopHen("kamp"), 60); return; } } catch {}
  }
  const b = valg.b !== "alle" ? valg.b : kamp.br || KBR[0], nr = valg.o + "/" + b; if (kamp.nr === nr) return;
  const min = kamp = {nr, br:kamp.br, b0:b, o:valg.o}; clearTimeout(kTid); let d = null;
  for (const x of valg.b !== "alle" || kamp.br ? [b] : KBR){ try { d = await hentTop(x); } catch { d = null; } if (kamp !== min) return; if ((d?.o[valg.o]?.res?.t.length || 0) >= 2){ min.b0 = x; break; } }
  const t = d?.o[valg.o]?.res?.t || [], navn = x => [...$("tBranche").options].find(y => y.value === x)?.text || x;
  $("kKik").textContent = valg.o.startsWith("k-") ? "Lokalt opgør" : "Opgøret"; $("kT").textContent = `Hvem er stærkest ${iOmr(valg.o)}?`;
  $("kBr").hidden = false; $("kBrV").innerHTML = [...$("tBranche").options].map(x => [x.value, x.text]).sort((x, y) => (y[0] === "alle") - (x[0] === "alle") || x[1].localeCompare(y[1], "da")).map(([v, t]) => `<option value="${v}">${esc(t)}</option>`).join(""); $("kBrV").value = min.b0;
  K.hidden = false; $("kNyt").hidden = t.length < 3;
  min.l = t.map(x => d.s[x[0]]); min.navn = navn(min.b0);
  if (t.length < 2){ $("kA").innerHTML = $("kB").innerHTML = $("kRunder").innerHTML = ""; $("kVs").hidden = $("kStart").hidden = true; $("kDel").hidden = true; $("kSvar").textContent = `Der er ikke to at vælge imellem i branchen "${min.navn}" ${iOmr(valg.o)}. Prøv en anden branche.`; return; }
  min.a = 0; min.b = 1; kampKlar();
}
function kampKlar(){
  const m = kamp; clearTimeout(kTid); m.gang = (m.gang || 0) + 1;
  const F = (id, i, anden) => { const c = m.l[i]; $(id).innerHTML = `<a href="#${c[0]}">${esc(c[1])}</a><small>${esc([c[2], c[4] && "Hele koncernen"].filter(Boolean).join(" · "))}</small>${reklTxt(c[3])}<b class="kp">0</b>${m.fast ? "" : `<select aria-label="Skift ${id === "kA" ? "den første" : "den anden"} virksomhed"><option value="">Skift</option>${m.l.map((x, n) => [x[1], n]).filter(x => x[1] !== i && x[1] !== anden).sort((x, y) => x[0].localeCompare(y[0], "da")).map(([t, n]) => `<option value="${n}">${esc(t)}</option>`).join("")}</select>`}`; $(id).className = "kf"; };
  F("kA", m.a, m.b); F("kB", m.b, m.a); $("kVs").hidden = false; $("kRunder").innerHTML = ""; $("kSvar").textContent = "Hvem tror du vinder?"; $("kStart").hidden = false; $("kStart").disabled = false; $("kStart").textContent = "Start opgøret"; $("kDel").hidden = true;
}
for (const [id, k] of [["kA", "a"], ["kB", "b"]]) $(id).onchange = e => { if (e.target.value !== ""){ kamp[k] = +e.target.value; kampKlar(); $(id).querySelector("select")?.focus({preventScroll:true}); } };
$("kNyt").onclick = () => { const n = kamp.l.length, foer = kamp.a + "," + kamp.b; do { kamp.a = Math.floor(Math.random() * n); kamp.b = Math.floor(Math.random() * n); } while (kamp.a === kamp.b || n > 2 && foer === kamp.a + "," + kamp.b); kampKlar(); };
$("kBrV").onchange = e => { const b = e.target.value; if (valg.b !== "alle" && b !== "alle") return vaelg({b}); if (valg.b !== "alle") vaelg({b}); kamp.br = b; visKamp(); };
async function kampTal(c){   // alt om den ene virksomhed
  const cvr = c[0], [[r], [g], [h]] = await Promise.all([hent({select:"*", cvr_nummer:"eq." + cvr}), hent({select:"*", cvr_nummer:"eq." + cvr}, "radar").catch(() => []), hent({select:"valuta,aar", cvr:"eq." + cvr}, "regnskab_historik").catch(() => [])]);
  if (!r) throw 0;
  const ok = talOk(r), foer = ok ? resultatFoer(r, g || {}) : null, bal = g?.periode_slut === r.periode_slut && g?.balance > 0 ? g : null, ek = beloebOk(r) ? r.egenkapital : null; let raekke = null;
  if (ok && h && harAar(h)){ raekke = 0; for (const x of [...femRaekker(r, g || {}, h).rk].reverse()){ if (!(x.v[0] > 0)) break; raekke++; } }
  return {res:ok ? r.resultat : null, frem:foer == null ? null : r.resultat - foer, ek, sol:bal && !r.tjek_tal ? 100 * bal.egenkapital / bal.balance : null, raekke, ans:r.ansatte};
}
async function kampKoer(){
  const m = kamp, gang = m.gang = (m.gang || 0) + 1, A = m.l[m.a], B = m.l[m.b], her = () => kamp === m && m.gang === gang; let x, y;
  clearTimeout(kTid); $("kStart").disabled = true; $("kDel").hidden = true; $("kRunder").innerHTML = ""; $("kSvar").textContent = "Finder tallene…"; $("kA").className = $("kB").className = "kf"; for (const k of ["kA", "kB"]) $(k).querySelector(".kp").textContent = 0;
  try { [x, y] = await Promise.all([kampTal(A), kampTal(B)]); } catch { if (her()){ $("kSvar").textContent = "Tallene kunne ikke hentes. Prøv igen."; $("kStart").disabled = false; } return; }
  if (!her()) return; $("kSvar").textContent = ""; $("kStart").hidden = true;
  const krT = v => kr(Math.round(v));
  const R = [["Årets resultat", "res", krT], ["Fremgang siden året før", "frem", v => (v > 0 ? "+" : "") + krT(v)], ["Egenkapital", "ek", krT, HOLDNOTE], ["Soliditetsgrad", "sol", v => v.toLocaleString("da-DK", {maximumFractionDigits:1}) + " %"], ["Overskud i træk, højst fem år", "raekke", v => `${v} år`], ["Flest ansatte", "ans", fmt]].filter(z => x[z[1]] != null || y[z[1]] != null);
  const st = [0, 0]; let i = 0;
  const naeste = () => {
    if (!her()) return; const [t, k, f, note] = R[i++], a = x[k], b = y[k], v = a == null || b == null || f(a) === f(b) ? 0 : a > b ? 1 : 2, mx = Math.max(a || 0, b || 0) || 1; if (v) st[v - 1]++;
    const s = (z, w) => `<div class="ds${w ? " vandt" : ""}"><b>${esc(z == null ? "Ikke oplyst" : f(z))}</b></div>`, bar = (z, w) => `<span><i class="${w ? "v" : ""}" style="width:${Math.max(0, 100 * (z || 0) / mx)}%"></i></span>`;
    $("kRunder").insertAdjacentHTML("beforeend", `<li><p>${esc(t)}</p><div class="dbar" aria-hidden="true">${bar(a, v === 1)}${bar(b, v === 2)}</div><div class="dpar">${s(a, v === 1)}${s(b, v === 2)}</div>${note ? `<p class="kh">${note}</p>` : ""}</li>`);
    $("kA").querySelector(".kp").textContent = st[0]; $("kB").querySelector(".kp").textContent = st[1];
    if (i < R.length){ if (roligt()) naeste(); else kTid = setTimeout(naeste, 1000); return; }
    const w = st[0] === st[1] ? null : st[0] > st[1] ? A : B, s2 = `${Math.max(...st)}-${Math.min(...st)}`; if (w) $(w === A ? "kA" : "kB").classList.add("vandt");
    $("kSvar").textContent = w ? `${w[1]} vinder ${s2}!` : `Uafgjort ${s2}. Prøv et nyt par.`; m.tekst = w ? `${w[1]} vinder ${s2} over ${(w === A ? B : A)[1]}. Hvem er stærkest i din kommune?` : `${A[1]} og ${B[1]} spiller ${s2}. Hvem er stærkest i din kommune?`;
    $("kStart").textContent = "Kør igen"; $("kStart").hidden = $("kStart").disabled = false; $("kDel").hidden = false; $("kDel").textContent = "Del opgøret";
  };
  if (R.length) naeste(); else { $("kSvar").textContent = "Vi har ikke tal nok på de to. Prøv et andet par."; $("kStart").hidden = $("kStart").disabled = false; }
}
$("kStart").onclick = kampKoer;
$("kDel").onclick = async () => {
  const url = `${location.origin}${location.pathname}#kamp/${kamp.l[kamp.a][0]}/${kamp.l[kamp.b][0]}`;
  try { if (navigator.share) await navigator.share({text:kamp.tekst, url}); else { await navigator.clipboard.writeText(kamp.tekst + " " + url); $("kDel").textContent = "Tekst og link er kopieret"; } } catch {}
};
