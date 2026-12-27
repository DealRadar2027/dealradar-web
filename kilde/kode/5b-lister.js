/* ---------- Watchlist: hvad er ændret, egne lister og mange virksomheder på én gang ---------- */
// Sammenligner det nyeste regnskab med året før. Tallene kommer fra datafilen og bliver ikke gemt
const AENDR = [HR_OMS, HR_BRUTTO, "EmployeeBenefitsExpense", HR_DRIFT, "ProfitLoss", "Equity", "Assets", "LongtermLiabilitiesOtherThanProvisions NoncurrentLiabilities", HR_KG, "CashAndCashEquivalents", "AverageNumberOfEmployees"];
const AENDR_NOEGLE = ["Soliditetsgrad", "Likviditetsgrad", "Overskudsgrad", "Egenkapitalens forrentning"];
async function visAendret(cvr, navn){
  const top = `<h2>Hvad er ændret?</h2><p><a class="aelink" href="#${esc(cvr)}">${esc(navn)}</a></p>`, D = $("hrV"), nr = D.dataset.nr = String(Math.random()), her = () => D.open && D.dataset.nr === nr;
  hrVindue(`${top}<p role="status">Henter regnskabet…</p>`);
  try{
    const x = await fetch(`${HR_URL}?cvr=${cvr}`, {headers:{apikey:SUPABASE_KEY}, signal:AbortSignal.timeout(40000)}); if (!x.ok) throw 0;
    const d = await x.json(); if (!her()) return;
    const art = d.saet.selskab && !(d.ifrs && d.saet.koncern) ? "selskab" : "koncern", s = d.saet[art], a = s?.aar[0], b = s?.aar[1];
    if (!s || !b || a.valuta !== b.valuta) return hrVindue(`${top}<p>${!s ? "Regnskabet findes ikke som datafil, så vi kan ikke sammenligne det." : !b ? "Det er det første regnskab. Der er ikke et år før at sammenligne med." : "Regnskabet har skiftet valuta, så de to år kan ikke sammenlignes direkte."}</p>`);
    const stor = Math.max(...AENDR.map(t => Math.abs(hrG(s, t, 0) ?? 0))) >= 1e7, e = stor ? 1e6 : 1000, vis = (v, r) => hrAnt(r) ? hrTal(v, 1) : (v / e).toLocaleString("da-DK", {maximumFractionDigits:stor ? 1 : 0}).replace(/^-0$/, "0").replace("-", "−");
    const rk = [...new Set(AENDR.map(t => hrFind(s, t)).filter(Boolean))].map(r => ({r, nu:r.celler[0]?.v, foer:r.celler[1]?.v})).filter(x => x.nu != null || x.foer != null);
    const rt = [...new Set(Object.values(s.afsnit).flat())].filter(r => r.celler[1]?.rettet !== undefined).slice(0, 6), y = a => a.slut.slice(0, 4), nyest = d.dok[0], rettet = nyest?.rettet && nyest.slut === a.slut;
    const kort = [a, b].some(z => z.dage && Math.abs(z.dage - 365) > 20);
    const ng = AENDR_NOEGLE.map(n => HR_NOEGLE.find(x => x[0] === n)).map(n => [n, hrN(s, n, 0), hrN(s, n, 1)]).filter(x => x[1] != null && x[2] != null);
    hrVindue(`${top}<p class="note">Regnskab til ${esc(dato(a.slut))}, offentliggjort ${esc(dato(a.offentliggjort))}. ${art === "koncern" ? "Hele koncernen." : "Kun selskabet selv."}</p>
      ${rettet ? '<p><span class="rb ro">Rettet regnskab</span> Selskabet har sendt en ny udgave af regnskabet.</p>' : ""}${kort ? '<p class="note"><b class="hra">Et af regnskaberne dækker ikke et helt år.</b> Pas på, når du sammenligner.</p>' : ""}
      <h3>Fra regnskabet</h3><table class="aet"><thead><tr><th scope="col">${stor ? "Mio. " : "1.000 "}${esc(hrVa(a))}</th><th scope="col">${esc(y(b))}</th><th scope="col">${esc(y(a))}</th><th scope="col">Ændring</th></tr></thead><tbody>${rk.map(({r, nu, foer}) => `<tr><th scope="row">${esc(r.navn)}</th><td>${foer == null ? "–" : vis(foer, r)}</td><td>${nu == null ? "–" : vis(nu, r)}</td><td><b>${nu == null || foer == null ? "–" : (nu > foer ? "+" : "") + vis(nu - foer, r)}</b></td></tr>`).join("")}</tbody></table>
      ${ng.length ? `<h3>Beregnet af os</h3><table class="aet"><tbody>${ng.map(([n, p, q]) => `<tr><th scope="row">${n[0]}</th><td>${hrNt(n, q)}</td><td>${hrNt(n, p)}</td><td><b>${(p > q ? "+" : "") + hrP1((p - q) * 100)} point</b></td></tr>`).join("")}</tbody></table>` : ""}
      ${rt.length ? `<h3>Tal for ${esc(y(b))}, der er ændret bagefter</h3><ul>${rt.map(r => `<li>${esc(r.navn)}: før ${vis(r.celler[1].v, r)}, nu ${vis(r.celler[1].rettet, r)}</li>`).join("")}</ul>` : ""}
      <p class="note">– betyder "Ikke oplyst". Omkostninger står med minus. En ændring i regnskabet viser ikke i sig selv, om virksomheden har brug for finansiering. Det er ikke en kreditvurdering.</p>
      <p><a class="btn hrb" href="#${esc(cvr)}">Åbn virksomheden</a></p>`);
  }catch{ if (her()) hrVindue(`${top}<p>Regnskabet kunne ikke hentes lige nu. Prøv igen om lidt.</p>`); }
}
$("nyt").addEventListener("click", e => { const b = e.target.closest("[data-aendr]"); if (b){ e.stopImmediatePropagation(); visAendret(b.dataset.aendr, b.dataset.navn); } }, true);

// Egne lister. De vises først, når kolonnen "lister" findes i Supabase
let harLister = null, listeVis = "";
async function lister(){ if (harLister == null) harLister = await min("kunder?select=lister&limit=1").then(() => true, e => e.message === "400" ? false : null); return harLister; }
const alleLister = () => [...new Set(mine.flatMap(x => x.lister || []))].sort((a, b) => a.localeCompare(b, "da"));
const rensListe = t => t.trim().replace(/\s+/g, " ").slice(0, 40);
function tegnListeValg(){
  const l = alleLister(), P = $("listeValg"); if (!l.includes(listeVis)) listeVis = "";
  P.hidden = !l.length; if (l.length) P.innerHTML = `<label>Vis listen<select id="lvS"><option value="">Alle mine virksomheder</option>${l.map(n => `<option ${n === listeVis ? "selected" : ""}>${esc(n)}</option>`).join("")}</select></label>`;
  $("impNavne").innerHTML = l.map(n => `<option value="${esc(n)}"></option>`).join("");
}
$("listeValg").onchange = e => { listeVis = e.target.value; mineVis = "alle"; tegnMine(); };
async function visListeFelt(k){   // på virksomhedens side, under Noter
  const P = $("mitLister"); if (!P || !(await lister()) || !P.isConnected) return;
  const alle = await min("kunder?select=lister&limit=1000").then(x => [...new Set(x.flatMap(y => y.lister || []))].sort((a, b) => a.localeCompare(b, "da")), () => []), har = k.lister || [];
  if (!P.isConnected) return;
  P.innerHTML = `<h4>Mine lister</h4>${har.length ? `<p class="lmk">${har.map((n, i) => `<span class="maerke">${esc(n)} <button type="button" data-v="${i}" aria-label="Fjern fra listen ${esc(n)}">✕</button></span>`).join(" ")}</p>` : ""}
    <form class="lform"><label>Læg på en liste<input maxlength="40" list="mlNavne" placeholder="Fx Tømrere i Silkeborg"></label><datalist id="mlNavne">${alle.filter(n => !har.includes(n)).map(n => `<option value="${esc(n)}"></option>`).join("")}</datalist><button class="btn ghost" type="submit">Tilføj</button></form><p class="note" role="status"></p>`;
  const svar = P.querySelector("[role=status]"), gem = async l => { try { await min("kunder?id=eq." + k.id, "PATCH", {lister:l}); k.lister = l; visListeFelt(k); } catch { svar.textContent = "Det blev ikke gemt. Prøv igen."; } };
  P.querySelector("form").onsubmit = e => { e.preventDefault(); const n = rensListe(P.querySelector("input").value); if (!n) return; if (harCpr(n)){ svar.textContent = CPR_NEJ; return; } if (har.length >= 10){ svar.textContent = "En virksomhed kan højst være på 10 lister."; return; } if (!har.includes(n)) gem([...har, n]); };
  for (const b of P.querySelectorAll("[data-v]")) b.onclick = () => gem(har.filter((_, i) => i !== +b.dataset.v));
}

// Mange CVR-numre på én gang. Filen bliver læst her i browseren. Kun CVR-numrene bliver slået op og gemt
const IMP_MAX = 500, findCvr = t => [...new Set([...t.matchAll(/(?<![\d.,-])(?:DK[ -]?)?([1-9]\d{7})(?![\d]|[.,-]\d)/gi)].map(m => m[1]))];
async function udpak(buf){   // tekstdelene af en Excel-fil (zip)
  const v = new DataView(buf), u = new Uint8Array(buf), ud = {}; let p = buf.byteLength - 22; while (p >= 0 && v.getUint32(p, true) !== 0x06054b50) p--; if (p < 0) throw 0;
  let n = v.getUint16(p + 10, true), o = v.getUint32(p + 16, true), sum = 0;
  while (n--){
    const m = v.getUint16(o + 10, true), str = v.getUint32(o + 20, true), stor = v.getUint32(o + 24, true), nl = v.getUint16(o + 28, true), navn = new TextDecoder().decode(u.subarray(o + 46, o + 46 + nl)), h = v.getUint32(o + 42, true);
    o += 46 + nl + v.getUint16(o + 30, true) + v.getUint16(o + 32, true);
    if (!/^xl\/(worksheets\/[^/]+|sharedStrings)\.xml$/.test(navn)) continue; if ((sum += stor) > 60e6) throw 0;
    const s = h + 30 + v.getUint16(h + 26, true) + v.getUint16(h + 28, true), d = u.subarray(s, s + str);
    ud[navn] = m === 0 ? new TextDecoder().decode(d) : await new Response(new Blob([d]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).text();
  }
  return ud;
}
async function laesFil(f){
  if (f.size > 5e6) throw new Error("Filen er for stor. Den må højst fylde 5 MB.");
  if (!/\.xlsx$/i.test(f.name)){ if (/\.(xls|pdf|docx?)$/i.test(f.name)) throw new Error("Den slags fil kan vi ikke læse. Brug Excel (.xlsx), CSV eller tekst."); return findCvr(await f.text()); }
  try{ return findCvr(Object.values(await udpak(await f.arrayBuffer())).map(x => [...x.matchAll(/<c\b([^>]*)>[\s\S]*?<v>([^<]*)<\/v>|<t\b[^>]*>([^<]*)<\/t>/g)].map(m => m[3] ?? (/\bt="s"/.test(m[1]) ? "" : m[2])).join("\n")).join("\n")); }
  catch{ throw new Error("Filen kunne ikke læses. Prøv at gemme den som CSV."); }
}
let imp = [];
const impSvar = t => { $("impSvar").textContent = t; };
async function impTjek(l){
  $("impVis").innerHTML = ""; imp = [];
  if (!l.length) return impSvar("Vi fandt ingen CVR-numre. Et CVR-nummer har 8 cifre.");
  const for1 = l.length > IMP_MAX; l = l.slice(0, IMP_MAX); impSvar("Slår numrene op…");
  try{
    const r = []; for (let i = 0; i < l.length; i += 100) r.push(...await hent({select:"cvr_nummer,navn,bynavn,reklamebeskyttet", cvr_nummer:`in.(${l.slice(i, i + 100).join(",")})`}));
    const har = new Set(mine.map(x => String(x.cvr))), fundet = new Map(r.map(x => [String(x.cvr_nummer), x])); imp = l.map(c => fundet.get(c)).filter(Boolean);
    const nye = imp.filter(x => !har.has(String(x.cvr_nummer))), ukendt = l.filter(c => !fundet.has(c));
    impSvar(`${fmt(imp.length)} fundet. ${imp.length - nye.length ? fmt(imp.length - nye.length) + " er allerede på din watchlist. " : ""}${ukendt.length ? `${fmt(ukendt.length)} er ikke aktive selskaber hos os: ${ukendt.slice(0, 8).join(", ")}${ukendt.length > 8 ? " …" : ""}. ` : ""}${for1 ? `Vi tager højst ${IMP_MAX} ad gangen.` : ""}`);
    if (!imp.length) return;
    $("impVis").innerHTML = `<ul class="impl">${imp.map((x, i) => `<li><label class="chk"><input type="checkbox" data-i="${i}" checked> <span>${esc(x.navn || "Ukendt")} <small>${esc([x.bynavn, har.has(String(x.cvr_nummer)) ? "på din watchlist" : ""].filter(Boolean).join(" · "))}</small></span></label></li>`).join("")}</ul>
      ${harLister ? '<label>Læg dem på en liste (kan springes over)<input id="impListe" maxlength="40" list="impNavne" placeholder="Fx Møder i januar"></label>' : ""}<p><button class="btn" type="button" id="impGem">Føj til watchlist</button></p>`;
    $("impGem").onclick = impGem;
  }catch{ impSvar("Numrene kunne ikke slås op. Prøv igen om lidt."); }
}
async function impGem(){
  const valgt = [...$("impVis").querySelectorAll("[data-i]:checked")].map(x => imp[x.dataset.i]), liste = rensListe($("impListe")?.value || ""), har = new Map(mine.map(x => [String(x.cvr), x]));
  if (!valgt.length) return impSvar("Vælg mindst én virksomhed."); if (harCpr(liste)) return impSvar(CPR_NEJ);
  const nye = valgt.filter(x => !har.has(String(x.cvr_nummer))), paa = liste ? valgt.map(x => har.get(String(x.cvr_nummer))).filter(x => x && !(x.lister || []).includes(liste) && (x.lister || []).length < 10) : [];
  if (mine.length + nye.length > 1000) return impSvar("Din watchlist kan højst have 1.000 virksomheder.");
  $("impGem").disabled = true; impSvar("Gemmer…");
  try{
    for (let i = 0; i < nye.length; i += 100) await min("kunder", "POST", nye.slice(i, i + 100).map(x => ({cvr:Number(x.cvr_nummer), aarsag:x.reklamebeskyttet ? "overblik" : null, ...(liste ? {lister:[liste]} : {})})), "return=minimal");
    for (const x of paa) await min("kunder?id=eq." + x.id, "PATCH", {lister:[...(x.lister || []), liste]}, "return=minimal");
    $("impVis").innerHTML = ""; $("impTekst").value = $("impFil").value = ""; await visMine(); impSvar(`${fmt(nye.length)} ny${nye.length === 1 ? "" : "e"} på din watchlist.${liste ? ` De valgte er på listen "${liste}".` : ""}`);
  }catch{ impSvar("Noget blev ikke gemt. Tjek listen, og prøv igen."); $("impGem") && ($("impGem").disabled = false); }
}
$("impFind").onclick = () => impTjek(findCvr($("impTekst").value));
$("impFil").onchange = async e => { const f = e.target.files[0]; if (!f) return; impSvar("Læser filen…"); try { await impTjek(await laesFil(f)); } catch(x){ impSvar(x.message || "Filen kunne ikke læses."); } };
