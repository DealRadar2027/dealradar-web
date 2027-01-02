/* ---------- Toplister på forsiden ---------- */
const TOP_URL = `${SUPABASE_URL}/storage/v1/object/public/toplister/`;
const MAAL = {res:"Største årsresultat", ek:"Største egenkapital", mp:"Fra minus til plus", fem:"Overskud fem år i træk", fk:"Største fremgang i kroner", vr:"Højeste vækst i procent", sol:"Højeste soliditetsgrad"};
const OMR = {dk:"Hele Danmark", jylland:"Jylland", fyn:"Fyn", sjaelland:"Sjælland", "r-hovedstaden":"Region Hovedstaden", "r-midtjylland":"Region Midtjylland", "r-nordjylland":"Region Nordjylland", "r-sjaelland":"Region Sjælland", "r-syddanmark":"Region Syddanmark"};
// Den kommune, besøgende har valgt som sin egen. Den står kun i browseren. Forsiden åbner i den
const hjemLaes = () => { try { return localStorage.getItem("hjem") || ""; } catch { return ""; } };
let hjemNu = hjemLaes(); const hjemO = () => /^k-/.test(hjemNu) ? hjemNu : "dk";
const valg = {b:"alle", o:hjemO(), m:"res", n:10};
const topFil = {};
// Kommunens fulde navn, så det er tydeligt, at hele kommunen er med og ikke kun byen
const kicker = v => ({dk:"Danmarks", jylland:"Jyllands", fyn:"Fyns", sjaelland:"Sjællands"}[v.o] || (v.o.startsWith("r-") ? "Regionens" : "Kommunens"))
  + " " + {res:"bedste bundlinje", ek:"største egenkapital", mp:"største skift fra minus til plus", fem:"sikre overskud, år efter år", fk:"største fremgang", vr:"vildeste vækst", sol:"mest solide"}[v.m];
const iOmr = o => o.startsWith("k-") && / Kommune$/.test(omrNavn(o)) ? "i " + omrNavn(o) : iSted(o);
const iSted = o => `i ${o === "dk" ? "hele Danmark" : OMR[o]}`.replace(/^i (Fyn|Sjælland|Bornholm|Læsø|Samsø|Fanø|Ærø|Morsø|Langeland|Lolland|Stevns)$/, "på $1");
const tidlig = u => { const p = window.FORUD?.[u]; if (p){ delete FORUD[u]; return p.catch(() => fetch(u)); } return fetch(u); };
const hentTop = n => topFil[n] ??= tidlig(TOP_URL + n + ".json").then(r => { if (!r.ok) throw 0; return r.json(); }).catch(e => { delete topFil[n]; throw e; });
const maalTekst = (m, v) => m === "sol" ? v.toLocaleString("da-DK") + " %" : m === "vr" ? (v >= 1000 ? `${fmt(Math.round(v / 100 + 1))} gange så stort` : `+${fmt(v)} %`) : m === "fk" || m === "mp" ? "+" + kr(v) : m === "fem" ? "Mindst " + kr(v) : kr(v);
let kunTop = false;   // #lister/... viser kun toplisten. #top/... viser hele overblikket
const hashTil = (kun, v = valg, fuld = false) => v.b === "alle" && v.o === hjemO() && v.m === "res" && v.n === 10 && !fuld ? (kun ? "#lister" : "#") : `#${kun ? "lister" : "top"}/${v.b}/${v.o}/${v.m}${v.n === 100 ? "/100" : ""}`;
const topHash = () => hashTil(kunTop);
let kommuner = null;
const topKlar = Promise.all([hentTop("brancher"), tidlig("kort.json").then(r => r.json())]).then(([b, k]) => {
  kommuner = k; for (const x of k) OMR[x[0]] = x[1] + (/^(Nordfyns|Vesthimmerlands)$/.test(x[1]) ? " Kommune" : "");
  $("tBranche").innerHTML = b.map(x => `<option value="${esc(x[0])}">${esc(x[1])}</option>`).join("");
  const op = a => a.map(o => `<option value="${esc(o)}">${esc(OMR[o])}</option>`).join("");
  $("tSted").innerHTML = op(["dk"]) + `<optgroup label="Landsdele">${op(["jylland","fyn","sjaelland"])}</optgroup><optgroup label="Regioner">${op(Object.keys(OMR).filter(o => o.startsWith("r-")))}</optgroup><optgroup label="Kommuner">${k.map(x => `<option value="${esc(x[0])}">${esc(x[1])}</option>`).join("")}</optgroup>`;
  $("kort").innerHTML = k.map(x => `<path d="${x[4]}" data-o="${esc(x[0])}"><title>${esc(x[1])}</title></path>`).join("");
});
topKlar.catch(() => {});
function laesTop(h){
  const [, b, o, m, n] = h.split("/");
  Object.assign(valg, /^#(top|lister)\//.test(h) ? {b: b || "alle", o: o || "dk", m: MAAL[m] ? m : "res", n: n === "100" ? 100 : 10} : {b:"alle", o:/^#duel\//.test(h) ? "dk" : hjemO(), m:"res", n:10});
}
const synlig = () => $("forside").classList.remove("venter");   // vis først indholdet, når det er der, så siden ikke hopper
setTimeout(synlig, 9000);
async function visTop(){
  try{
    await topKlar;
    if (hjemO() !== "dk" && !OMR[hjemO()]) hjemNu = "";
    if (!OMR[valg.o]) valg.o = "dk";
    visHjem(); await Promise.race([visKamp(), new Promise(j => setTimeout(j, 2500))]);
    $("tBranche").value = valg.b; if (!$("tBranche").value) $("tBranche").value = valg.b = "alle";
    $("tSted").value = valg.o;
    for (const x of ["navO", "bundO", "tilOver"]) $(x).href = hashTil(false);
    for (const x of ["bundT", "menuT"]) $(x).href = hashTil(true);
    $("oTitel").textContent = `Hvad sker der ${valg.o === "dk" ? "i Danmark" : iOmr(valg.o)}?`;
    $("tMaal").value = valg.m; $("tKicker").textContent = kicker(valg); $("tKol").textContent = $("tMaal").selectedOptions[0]?.text || "";
    for (const x of document.querySelectorAll("#tDele button")) x.setAttribute("aria-pressed", x.dataset.o === valg.o);
    document.querySelectorAll("#kort path").forEach((p, i) => { const k = kommuner[i]; p.classList.toggle("valgt", valg.o === "dk" || [k[0], k[2], k[3]].includes(valg.o)); });
    visLinje(); visScene(); visSpil(); visSjov(); visHvem(); const kort = Promise.all([visNye(), visHistorie(), visIndsigt("fk", "f")]);
    const b = $("tBranche").selectedOptions[0].text, nu = {...valg}, fil = topFilNavn(valg);
    const d = await (fil === "alle" ? hentValg(valg) : hentTop(fil));
    if (Object.keys(nu).some(x => nu[x] !== valg[x])) return;
    const l = d.o[valg.o]?.[valg.m];
    $("tTitel").textContent = `${!l || l.n > valg.n ? "Top " + valg.n : "Toplisten"} ${iOmr(valg.o)}`;
    $("tAntal").textContent = l && (valg.m === "mp" || valg.m === "fem") ? `${b} · ${valg.m === "mp" ? plusTekst(l) : femTekst(l)} Opdateret ${dato(d.dato)}.` : l ? `${b} · ${l.n > valg.n ? valg.n + " af " : ""}${fmt(l.n)} virksomhed${l.n === 1 ? "" : "er"} · nyeste regnskab, højst ${HOEJST_DAGE} dage gammelt · opdateret ${dato(d.dato)}` : b;
    $("tFlere").hidden = !(l?.n > 10); $("tFlere").textContent = valg.n === 100 ? "Vis kun top 10" : l?.n > 100 ? "Vis top 100" : `Vis alle ${l?.n}`;
    const max = l?.t[0]?.[1] || 1;
    $("tListe").innerHTML = l?.n ? l.t.map(([i, v, foer, slut, slutFoer], n) => { const c = d.s[i]; return `<li><span class="nr">${n + 1}</span><span class="hv"><a href="#${c[0]}">${esc(c[1])}</a>${c[3] ? '<span class="rb ro">Reklamebeskyttet</span>' : ""}<small>${esc([c[4] && "Hele koncernen", c[5] && "Omregnet fra " + valTekst(c[5]), slut && fraTil(v, foer, slut, slutFoer)].filter(Boolean).join(" · "))}</small></span><span class="by">${esc(c[2] || "")}</span><span class="sb"><span class="s" style="width:${Math.max(2, 100 * v / max)}%"></span></span><span class="v">${esc(maalTekst(valg.m, v))}</span></li>`; }).join("")
      : tomVej(valg.m === "mp" ? plusTom(l) : valg.m === "fem" ? femTom(l) : `Ingen virksomheder ${iOmr(valg.o)} opfylder kravene${valg.b === "alle" ? "" : ` i branchen "${b}"`}.`);
    if (l?.n) visRyk(d, l, nu).catch(() => {});
    await kort;
    const r = (await (valg.o === "dk" ? hentTop("start").catch(() => hentTop("alle")) : hentTop("alle"))).raketter || [];
    $("raketter").hidden = !r.length;
    visRaketter(r);
    bevaeg();
  }catch{
    $("tTitel").textContent = "Listen kunne ikke hentes"; $("tAntal").textContent = ""; $("tFlere").hidden = true;
    $("oTitel").textContent ||= "Hvad sker der i Danmark?"; $("tListe").innerHTML = proevIgen;
    for (const x of ["nIntro", "pIntro", "fIntro"]) if ($(x).textContent === "Henter…") $(x).textContent = "Tallene kunne ikke hentes.";
  }
  synlig(); setTimeout(() => hentTop("alle").catch(() => {}), 2500);
}
// Hvem er rykket op eller ned? Rækkefølgen bliver gemt én gang om ugen. Vises kun, når den gemte liste er mindst 6 dage ældre
async function visRyk(d, l, nu){
  if (!["res", "ek", "sol"].includes(nu.m)) return;
  const graense = new Date(Date.parse(d.dato) - 6 * 864e5).toISOString().slice(0, 10), dag = (await hentTop("arkiv")).filter(x => x <= graense).at(-1); if (!dag) return;
  const foer = (await hentTop(`arkiv/${dag}-${nu.b}`)).o[nu.o]?.[nu.m]; if (!foer || Object.keys(nu).some(x => nu[x] !== valg[x])) return;
  const maks = nu.o.startsWith("k-") ? 30 : 100;
  $("tListe").querySelectorAll(":scope > li").forEach((li, n) => {
    if (n >= maks || !l.t[n] || li.querySelector(".ryk")) return;
    const g = foer.indexOf(d.s[l.t[n][0]][0]), r = g < 0 ? null : g - n; if (r === 0) return;
    const t = r == null ? `Ny blandt de ${maks} øverste` : `Rykket ${Math.abs(r)} ${Math.abs(r) === 1 ? "plads" : "pladser"} ${r > 0 ? "op" : "ned"}`;
    li.querySelector(".hv").insertAdjacentHTML("beforeend", `<small class="ryk ${r == null ? "ny" : r > 0 ? "op" : "ned"}">${r == null ? "★" : r > 0 ? "▲" : "▼"} ${t} siden ${esc(dato(dag))}</small>`);
  });
}
const proevIgen = `<li class="tomvej">Der er en fejl i forbindelsen. Det betyder ikke, at der er nul resultater.<div class="knapper"><button class="ghost" type="button" data-igen>Prøv igen</button></div></li>`;
const aarTekst = x => x.endsWith("-12-31") ? x.slice(0, 4) : "År slut " + dato(x);
const fraTil = (v, foer, slut, slutFoer) => valg.m === "fem" ? `Fem år i alt: ${kr(foer)} · Nyeste år slut ${dato(slut)}` : fraKort(v, foer, slut, slutFoer);
const fraKort = (v, foer, slut, slutFoer) => slutFoer ? `${aarTekst(slutFoer)}: ${kr(foer)} · ${aarTekst(slut)}: ${kr(foer + v)}` : `Fra ${kr(foer)} til ${kr(foer + v)}, år slut ${dato(slut)}`;
const femTekst = l => l?.af ? `${fmt(l.n)} af ${fmt(l.af)} selskab${l.af === 1 ? "" : "er"} har haft overskud fem år i træk. Listen er ordnet efter det laveste overskud i de fem år, så ét rekordår ikke giver en plads i toppen.` : "";
const femTom = l => l?.af ? `Ingen af de ${fmt(l.af)} selskaber, vi kan følge i fem år, har haft overskud alle årene.` : valg.b === "banker" ? "Banker er ikke med på denne liste." : `Vi har ingen selskaber ${iOmr(valg.o)} med fem regnskabsår, der kan sammenlignes.`;
const plusTekst = l => l?.af ? `${fmt(l.n)} af ${fmt(l.af)} selskab${l.af === 1 ? "" : "er"} vendte underskud til overskud.` : "";
const plusTom = l => l?.af ? `Ingen af de ${fmt(l.af)} selskaber, vi kan sammenligne, gik fra underskud til overskud.` : valg.b === "banker" ? "Banker er ikke med i denne sammenligning." : `Vi har ingen selskaber ${iOmr(valg.o)} med to regnskabsår, der kan sammenlignes.`;
// Når valget ikke giver noget: hvorfor, og hvordan man kommer videre
function tomVej(tekst){
  const reg = valg.o.startsWith("k-") && kommuner?.find(k => k[0] === valg.o)?.[3];
  return `<li class="tomvej">${esc(tekst)}<div class="knapper">${valg.b === "alle" ? "" : '<button class="ghost" type="button" data-b="alle">Vis alle brancher</button>'}${reg ? `<button class="ghost" type="button" data-o="${esc(reg)}">Vis ${esc(OMR[reg])}</button>` : valg.o !== "dk" ? '<button class="ghost" type="button" data-o="dk">Vis hele Danmark</button>' : ""}</div></li>`;
}
async function visIndsigt(m, x){   // de tre største på et mål. Hele listen er toplisten med samme mål. x: f eller p i id'erne
  const nu = {...valg}, F = $(x + "Liste"); let d;
  try { d = await hentValg(valg); } catch { d = null; }
  if (nu.o !== valg.o || nu.b !== valg.b) return;
  $(x + "Alle").hidden = true; indsigtL[m] = [];
  if (!d){ $(x + "Intro").textContent = "Tallene kunne ikke hentes."; F.innerHTML = proevIgen; return; }
  const l = d.o[valg.o]?.[m];
  $(x + "Intro").textContent = l ? `${fmt(l.n)} virksomhed${l.n === 1 ? "" : "er"} med ansatte ${iSted(valg.o)} har et bedre resultat end året før. Nyeste regnskab mod året før.` : "";
  F.innerHTML = l?.n ? l.t.slice(0, 3).map(([i, v, foer, slut, slutFoer], n) => { const c = d.s[i]; return `<li><span class="nr">${n + 1}</span><span><a href="#${c[0]}">${esc(c[1])}</a><small>${esc([fraKort(v, foer, slut, slutFoer), c[3] && "Reklamebeskyttet", c[4] && "Hele koncernen", c[5] && "Omregnet fra " + valTekst(c[5])].filter(Boolean).join(" · "))}</small></span><span class="v">${esc(maalTekst(m, v))}</span></li>`; }).join("")
    : tomVej("Ingen virksomheder med to resultater at sammenligne, hvor det nyeste er bedst.");
  $(x + "Alle").hidden = !(l?.n > 3); if (l) indsigtL[m] = l.t.map(x => d.s[x[0]][0]);
}
const indsigtL = {};
// Hele landet ligger i en lille fil for sig, så forsiden åbner hurtigt. Resten hentes bagefter
const hentValg = v => v.b === "alle" && v.o === "dk" ? hentTop("start").catch(() => hentTop("alle")) : hentTop(v.b);
const enhed = () => ({t:"t.DKK", f:v => fmt(Math.round(v) || 0)});
let historieM = "mp";   // den liste, historien er bygget på
async function visHistorie(){   // de tre største skift fra minus til plus. Er der ingen, viser vi de tre største overskud
  const nu = {...valg}; let d;
  try { d = await hentValg(valg); } catch { d = null; }
  if (nu.o !== valg.o || nu.b !== valg.b) return;
  const P = $("pListe"), hvem = $("plus").querySelector("details"); $("pAlle").hidden = $("pForkl").hidden = true; $("pAar").textContent = ""; indsigtL.mp = [];
  if (!d){ $("pTitel").textContent = "Dagens historie"; $("pIntro").textContent = "Tallene kunne ikke hentes."; P.innerHTML = proevIgen; return; }
  const mp = d.o[valg.o]?.mp; historieM = mp?.n ? "mp" : "res"; hvem.hidden = historieM !== "mp";
  const l = mp?.n ? mp : d.o[valg.o]?.res, tre = l?.t.slice(0, 3) || [];
  if (!tre.length){ $("pTitel").textContent = "Ingen historie lige nu"; $("pIntro").textContent = ""; P.innerHTML = tomVej(`Vi har ingen virksomheder at vise ${iOmr(valg.o)}.`); return; }
  indsigtL.mp = l.t.map(x => d.s[x[0]][0]);
  const plus = historieM === "mp", rk = tre.map(([i, v, foer, slut, slutFoer]) => ({c:d.s[i], foer:plus ? foer : null, nu:plus ? foer + v : v, v, slut, slutFoer}));
  const ens = plus && rk.every(x => aarTekst(x.slut) === aarTekst(rk[0].slut) && aarTekst(x.slutFoer) === aarTekst(rk[0].slutFoer) && x.slut.endsWith("-12-31"));
  const ned = Math.max(0, ...rk.map(x => -(x.foer ?? 0))), op = Math.max(...rk.map(x => x.nu)), alt = ned + op, e = enhed(Math.max(ned, op)), z = 100 * ned / alt;
  $("pTitel").textContent = plus ? `${fmt(l.n)} selskab${l.n === 1 ? "" : "er"} gik fra minus til plus` : `Størst overskud ${iOmr(valg.o)}`;
  $("pIntro").textContent = plus ? `Ud af ${fmt(l.af)}, vi kan sammenligne. ${l.n > 3 ? "Her er de tre største skift. " : ""}Årets resultat i ${e.t}` : `Årets resultat i ${e.t}, nyeste regnskab`;
  $("pAar").textContent = ens ? `${rk[0].slutFoer.slice(0, 4)} – ${rk[0].slut.slice(0, 4)}` : "";
  P.innerHTML = rk.map(x => { const f = 100 * -(x.foer ?? 0) / alt, n = 100 * x.nu / alt;
    const meta = [plus && !ens && `${aarTekst(x.slutFoer)} og ${aarTekst(x.slut).replace("År", "år")}`, x.c[3] && "Reklamebeskyttet", x.c[4] && "Hele koncernen", x.c[5] && "Omregnet fra " + valTekst(x.c[5])].filter(Boolean).join(" · ");
    return `<li><a href="#${x.c[0]}">${esc(x.c[1])}</a>${meta ? `<small>${esc(meta)}</small>` : ""}<span class="kunlyd">${esc(plus ? `Fra ${kr(x.foer)} til ${kr(x.nu)}` : kr(x.nu))}</span>
      <div class="hb${plus ? "" : " kunnu"}" aria-hidden="true"><i class="nul" style="left:${z}%"></i>${plus ? `<i class="f" style="right:${100 - z}%;width:${f}%"></i><b class="tf" style="right:calc(${100 - z + f}% + 6px)">${e.f(x.foer)}</b>` : ""}<i class="n" style="left:${z}%;width:${n}%"></i><b style="left:calc(${z + n}% + 6px)">${plus ? "+" : ""}${e.f(x.nu)}</b></div></li>`; }).join("");
  $("pForkl").innerHTML = `<span><i class="f"></i>${ens ? rk[0].slutFoer.slice(0, 4) : "Året før"}</span><span><i class="n"></i>${ens ? rk[0].slut.slice(0, 4) : "Nyeste år"}</span>`;
  $("pForkl").hidden = !plus; $("pAlle").hidden = false; $("pAlle").textContent = l.n > 3 ? "Se hele listen" : "Se listen";
}

const dagKort = x => new Date(x + "T12:00").toLocaleDateString("da-DK", {day:"numeric", month:"long"});
let flereNye = false;
async function visNye(){
  const b = valg.b, o = valg.o; let d;
  try { d = await hentTop(b === "alle" ? "nye" : "nye-" + b); } catch { d = null; }
  if (b !== valg.b || o !== valg.o) return;
  $("nFlere").hidden = true; $("nAlle").textContent = b === "alle" ? "Se alle nye" : "Se alle nye i området"; $("nAlle").hidden = !d;
  if (!d){ $("nIntro").textContent = "Tallene kunne ikke hentes."; $("nListe").innerHTML = proevIgen; return; }
  const n = d.antal?.[o] || 0, gammel = (new Date(iDag()) - new Date(d.dato)) / 864e5 > 1.5;
  const fra = d.fra || new Date(new Date(d.dato) - 6 * 864e5).toISOString().slice(0, 10), periode = fra.slice(0, 7) === d.dato.slice(0, 7) ? `${+fra.slice(8)}.–${dagKort(d.dato)}` : `${dagKort(fra)}–${dagKort(d.dato)}`;
  $("nIntro").textContent = `${n ? fmt(n) : "Ingen"} virksomhed${n === 1 ? "" : "er"} med ansatte ${iSted(o)} fik nyt regnskab de seneste 7 dage (${periode}).${n ? " Størst overskud står først." : ""}${gammel ? " Listen er forsinket. Der kan være kommet flere siden." : ""}`;
  const l = d.o[o]?.res?.t || [];
  $("nListe").innerHTML = l.slice(0, flereNye ? 10 : 3).map(([i, v], k) => { const c = d.s[i];
    return `<li><span class="nr">${k + 1}</span><span><a href="#${c[0]}">${esc(c[1])}</a><small>${esc([c[2], "Offentliggjort " + dagKort(d.d[c[0]]), c[3] && "Reklamebeskyttet", c[4] && "Hele koncernen", c[5] && "Omregnet fra " + valTekst(c[5])].filter(Boolean).join(" · "))}</small></span><span class="v">${esc(kr(v))}</span></li>`; }).join("")
    || (n ? "<li class='tomvej'>Ingen af dem har overskud.</li>" : tomVej("Prøv en anden branche eller et større område."));
  $("nFlere").hidden = l.length <= 3; $("nFlere").textContent = flereNye ? "Vis færre" : `Vis top ${l.length}`; $("nFlere").setAttribute("aria-expanded", flereNye);
}
$("nFlere").onclick = () => { flereNye = !flereNye; visNye(); };
$("nAlle").onclick = () => { nyt = null; kunNye = false; writeForm({omr: valg.o === "dk" ? "" : valg.o, syv:true}); sort = {col:"resultat",dir:"desc"}; listeHentet = false; listeTop = 0; topTop = scrollY; location.hash = "#soeg"; };
for (const [x, m] of [["p", "mp"], ["f", "fk"]]) $(x + "Alle").onclick = () => { const v = {m:x === "p" ? historieM : m, n:10}; if (matchMedia("(max-width:759px)").matches){ topTop = 0; location.hash = hashTil(true, {...valg, ...v}); } else { vaelg(v); tilTop(); } };
$("forside").addEventListener("click", e => {
  const k = e.target.closest("button"); if (!k) return;
  if ("igen" in k.dataset) visTop(); else if (k.closest(".tomvej")) vaelg(k.dataset.b ? {b:k.dataset.b} : {o:k.dataset.o});
});
// Toplisterne ligger nederst på Overblik. Adressen #top går direkte til dem
const tilTop = () => { $("toplister").scrollIntoView({block:"start"}); $("toplister").focus({preventScroll:true}); };
for (const id of ["navO", "bundO", "bundT", "tilOver"]) $(id).addEventListener("click", e => { if (!almKlik(e)) return; topTop = 0; if (!$("forside").hidden && kunTop === (id === "bundT")){ e.preventDefault(); scrollTo(0, 0); } });
// Kortene på telefon: stryg til siden, eller tryk på navnet
const kortVenstre = () => { const b = [...$("oKort").children]; return b.map(x => x.offsetLeft - b[0].offsetLeft); };
const kortNr = () => { const k = $("oKort"), v = kortVenstre(); return k.scrollLeft + k.clientWidth >= k.scrollWidth - 4 && k.scrollLeft > 4 ? v.length - 1 : v.reduce((a, x, i) => Math.abs(x - k.scrollLeft) < Math.abs(v[a] - k.scrollLeft) ? i : a, 0); };
function visKortNr(){ const n = kortNr(); for (const b of $("oBladr").children) b.setAttribute("aria-pressed", +b.dataset.n === n); }
$("oBladr").onclick = e => { const v = kortVenstre()[e.target.dataset?.n]; if (v !== undefined) $("oKort").scrollTo({left:v, behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth"}); };
$("oKort").addEventListener("scroll", visKortNr, {passive:true}); visKortNr();
const SAMMENLIGN = "selskabets to seneste regnskabsår er på cirka 12 måneder og følger lige efter hinanden. Begge resultater står i det nyeste regnskab og er opgjort efter skat. Holdingselskaber, banker, forsikring og koncernregnskaber er ikke med. Det er selskaber, hvor et tal mangler eller ser forkert ud, heller ikke";
$("pHvem").textContent = "Vi tæller et selskab med, når det har mindst 1 ansat, og når " + SAMMENLIGN + ".";
const HVEM = {mp:"et underskud året før og et overskud nu. Præcis nul tæller ikke som nogen af delene", fem:"overskud i alle fem seneste regnskabsår. Beløbet på listen er det laveste af de fem resultater", fk:"et bedre resultat end året før. Begge år må godt være et underskud. Er overskuddet over 50 gange så stort som før, tæller det som en fejl. Begge regnskabsår er på cirka 12 måneder", res:"overskud i det nyeste regnskab, og et regnskabsår på cirka 12 måneder", ek:"en egenkapital over 0", vr:"mindst 250 t.DKK i overskud året før, og et større overskud nu. Er det over 50 gange så stort, tæller det som en fejl. Begge regnskabsår er på cirka 12 måneder", sol:"mindst 3 ansatte og værdier for mindst 5.000 t.DKK"};
function visHvem(){   // de samme regler, som toplisterne bliver lavet efter
  const b = valg.b, bank = b === "banker";
  $("hvemTekst").innerHTML = `<p class="note">For at komme på denne liste skal en virksomhed have:</p><ul class="note">${[
    valg.o === "dk" ? "adresse i Danmark" : `adresse ${iSted(valg.o)}, som den står i CVR`,
    b === "alle" ? "en anden branche end finans, forsikring, holding og ejendomme. Banker og et stort moderselskab med mindst 50 ansatte kan være med på listerne for resultat, egenkapital og fremgang i kroner" : `branchen "${$("tBranche").selectedOptions[0].text}" som sin hovedbranche i CVR`,
    bank ? "mindst 1 ansat, eller være en af de banker, vi selv har læst" : "mindst 1 ansat",
    `et regnskab, der slutter inden for de sidste ${HOEJST_DAGE} dage, og som vi har læst`, HVEM[valg.m], ...(valg.m === "mp" ? ["to regnskabsår, der kan sammenlignes: " + SAMMENLIGN] : valg.m === "fem" ? ["fem regnskabsår på cirka 12 måneder, som følger lige efter hinanden. Holdingselskaber, forsikring og koncernregnskaber er ikke med, og det er regnskaber i fremmed valuta heller ikke"] : [])].map(x => `<li>${esc(x)}</li>`).join("")}</ul>
    <p class="note">En koncern står kun én gang på listen, når vi kender ejerskabet. Andre holdingselskaber og personligt ejede virksomheder er ikke med. Det er heller ikke regnskaber, hvor tallene ser forkerte ud.</p>`;
  $("soegOmr").textContent = valg.o === "dk" ? "Søg i alle selskaber i Danmark" : `Søg i alle selskaber ${iOmr(valg.o)}`;
}
$("soegOmr").onclick = () => { nyt = null; kunNye = false; writeForm({omr: valg.o === "dk" ? "" : valg.o}); sort = {col:"resultat",dir:"desc"}; listeHentet = false; listeTop = 0; topTop = scrollY; location.hash = "#soeg"; };
function vaelg(o){ Object.assign(valg, o); history.replaceState(null, "", topHash() === "#" ? location.pathname : topHash()); fra = topHash(); visTop(); }
$("tBranche").onchange = e => vaelg({b:e.target.value});
$("tSted").onchange = e => vaelg({o:e.target.value});
$("tMaal").onchange = e => vaelg({m:e.target.value});
$("visKort").onclick = () => { const h = $("kortboks").hidden = !$("kortboks").hidden; $("visKort").lastChild.textContent = h ? "Vælg på kort" : "Skjul kort"; $("visKort").setAttribute("aria-expanded", !h); };
$("tDele").onclick = $("kort").onclick = e => { const o = e.target.dataset.o; if (o) vaelg({o}); };
$("forside").addEventListener("click", e => { if (e.target.closest(".top10 a,#rKort a")) topTop = scrollY; });
$("tFlere").onclick = () => { const op = valg.n === 100; vaelg({n: op ? 10 : 100}); if (op) $("tTitel").scrollIntoView({block:"center"}); };
$("tDel").onclick = async () => {
  const url = location.href.split("#")[0] + hashTil(true, valg, true);
  try{ if (navigator.share) await navigator.share({title:$("tTitel").textContent, url}); else { await navigator.clipboard.writeText(url); $("tDel").textContent = "Link kopieret"; } }catch{}
};
$("find").addEventListener("submit", e => { e.preventDefault(); const q = $("findq").value.trim(); if (!q) return; nyt = null; kunNye = false; writeForm({q}); listeHentet = false; listeTop = 0; nedTil = true; location.hash = "#soeg"; });

/* Forslag, mens man skriver. Virker også, hvis funktionen "forslag" ikke er lagt i Supabase endnu, men så uden stavefejl. */
let harForslag = true;
async function hentForslag(q, signal){
  if (harForslag){
    const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/forslag?` + new URLSearchParams({tekst:q}), {headers:{apikey:SUPABASE_KEY}, signal});
    if (r.ok) return r.json();
    if (r.status !== 404) return [];
    harForslag = false;
  }
  const c = q.replace(/\s/g, ""), p = new URLSearchParams({select:"cvr:cvr_nummer,navn,bynavn,branche", limit:7});
  if (/^\d{3,8}$/.test(c)){ p.append("cvr_nummer", "gte." + c.padEnd(8, "0")); p.append("cvr_nummer", "lte." + c.padEnd(8, "9")); }
  else if (rens(q).length < 2) return [];
  else p.append("navn", "ilike." + rens(q) + "*");
  return (await api(p, {}, "radar_alle", signal)).json();
}
function forslagTil(input, vaelgFirma, find){   // find: forslag fra en liste, vi har i forvejen, fx brancher
  const boks = document.createElement("div"), ul = document.createElement("ul"), gemt = new Map();
  boks.className = "forslag"; input.replaceWith(boks); boks.append(input, ul);
  ul.id = input.id + "Forslag"; ul.hidden = true; ul.setAttribute("role", "listbox"); ul.setAttribute("aria-label", "Forslag");
  for (const [k, v] of Object.entries({role:"combobox", "aria-autocomplete":"list", "aria-expanded":"false", "aria-controls":ul.id, autocomplete:"off", autocapitalize:"off", spellcheck:"false"})) input.setAttribute(k, v);
  let l = [], valgt = -1, ur, stop;
  const luk = () => { clearTimeout(ur); stop?.abort(); ul.hidden = true; valgt = -1; input.setAttribute("aria-expanded", "false"); input.removeAttribute("aria-activedescendant"); };
  const aabn = r => { if (r.gaa || r.tilbage){ input.value = ""; return vis(find("", r.gaa)); } luk(); input.blur(); if (vaelgFirma) return vaelgFirma(r); if (r.alle){ nyt = null; kunNye = false; writeForm({q:r.alle}); listeTop = 0; listeHentet = true; nedTil = location.hash !== "#soeg"; location.hash = "#soeg"; load(true); return tilListen(); } if (r.person){ pValgt = true; nyt = null; kunNye = false; writeForm({q:r.person}); listeTop = 0; listeHentet = true; nedTil = location.hash !== "#soeg"; location.hash = "#soeg"; load(true); return tilListen(); } location.hash = "#" + r.cvr; };
  const marker = n => {
    valgt = n; const li = [...ul.querySelectorAll("[role=option]")];
    li.forEach((x, i) => x.setAttribute("aria-selected", i === n));
    if (li[n]){ input.setAttribute("aria-activedescendant", li[n].id); li[n].scrollIntoView({block:"nearest"}); } else input.removeAttribute("aria-activedescendant");
  };
  // På en telefon dækker tastaturet det halve. Feltet rykker op i toppen, og listen bliver lige så høj, som der er plads til, så man kan nå det nederste
  const vv = window.visualViewport, mobil = () => vv && matchMedia("(max-width:759px)").matches && matchMedia("(pointer:coarse)").matches;
  const bjaelke = /iP(hone|ad|od)/.test(navigator.userAgent) ? 100 : 12;   // iPhone lægger sine egne knapper oven på siden lige over tastaturet
  const tilpas = () => { if (ul.hidden) return; const top = ul.getBoundingClientRect().top, plads = innerHeight - top - 12; ul.style.maxHeight = mobil() ? Math.max(130, vv.offsetTop + vv.height - top - bjaelke) + "px" : plads > 220 && plads < 420 ? plads + "px" : ""; };
  const op = () => { if (mobil()){ const y = input.getBoundingClientRect().top - vv.offsetTop - 14; if (y > 4) scrollBy({top:y, behavior:"instant"}); } };
  vv?.addEventListener("resize", () => { if (!ul.hidden){ op(); tilpas(); } }); vv?.addEventListener("scroll", tilpas); addEventListener("scroll", tilpas, {passive:true});
  const vis = x => {
    const q = input.value.trim(), foerst = x.some(r => !r.gaet && r.navn.toLowerCase().includes(q.toLowerCase())); l = vaelgFirma ? x : erPerson(q) ? (foerst ? [...x, {person:q}] : [{person:q}, ...x]) : /^[\d\s]+$/.test(q) && x.length === 7 ? [...x, {alle:q}] : x;
    if (!l.length || document.activeElement !== input) return luk();
    const g = l.findIndex(r => r.gaet), nyAabnet = ul.hidden;
    ul.innerHTML = l.map((r, i) =>
      `${i === g ? '<li class="mente" role="presentation">Mente du en af de her?</li>' : ""}${r.o ? `<li class="mente" role="presentation">${esc(r.o)}</li>` : ""}<li role="option"${r.person ? ' class="pers"' : r.gaa ? ' class="gaa"' : ""} id="${ul.id}${i}" data-i="${i}" aria-selected="false">${r.v ? `${esc(r.navn)}<small>${esc(r.under)}</small></li>` : r.alle ? `Se alle, der begynder med ${esc(r.alle)}</li>` : r.person ? `Søg efter personen “${esc(r.person)}”</li>` : `${esc(r.navn)}<small>${esc([r.bynavn, "CVR " + r.cvr].filter(Boolean).join(" · "))}</small></li>`}`).join("");
    ul.hidden = false; ul.scrollTop = 0; valgt = -1; input.setAttribute("aria-expanded", "true"); input.removeAttribute("aria-activedescendant"); if (nyAabnet) op(); tilpas();
  };
  const hent = async () => {
    const q = input.value.trim(); stop?.abort();
    if (find){ await listerKlar(); return input.value.trim() === q ? vis(find(q)) : 0; }
    if (q.length < 2) return luk();
    if (gemt.has(q)) return vis(gemt.get(q));
    const c = stop = new AbortController();
    try { const x = await hentForslag(q, c.signal); gemt.set(q, x); if (input.value.trim() === q && !c.signal.aborted) vis(x); } catch(e){ if (e.name !== "AbortError") luk(); }
  };
  input.addEventListener("input", () => { clearTimeout(ur); ur = setTimeout(hent, find ? 40 : 180); });
  if (find) for (const x of ["focus", "click"]) input.addEventListener(x, () => { if (!input.value.trim() && ul.hidden) hent(); });
  input.addEventListener("keydown", e => {
    if (e.key === "Escape" && !ul.hidden){ e.preventDefault(); luk(); }
    else if (e.key === "Enter"){ if (!ul.hidden && l[valgt]){ e.preventDefault(); aabn(l[valgt]); } else luk(); }
    else if ((e.key === "ArrowDown" || e.key === "ArrowUp") && !ul.hidden){ e.preventDefault(); marker(e.key === "ArrowDown" ? (valgt + 1) % l.length : (valgt <= 0 ? l.length : valgt) - 1); }
  });
  input.addEventListener("blur", luk);
  ul.addEventListener("mousedown", e => e.preventDefault());
  ul.addEventListener("click", e => { e.preventDefault(); const x = e.target.closest("[data-i]"); if (x) aabn(l[x.dataset.i]); });
}
forslagTil($("findq")); forslagTil($("q"));

const TITEL = document.title;
addEventListener("hashchange", vis);
$("rows").addEventListener("click", async e => {
  if (e.target.closest("a")) listeTop = scrollY;
  const k = e.target.closest("[data-gem]"); if (!k) return;
  const r = rows.find(x => x.cvr_nummer == k.dataset.gem);
  k.disabled = true; k.textContent = "Gemmer…";
  try { await gemPaaListe(r); } catch(e){ if (e.message !== "409"){ k.disabled = false; k.textContent = "Ikke gemt. Prøv igen"; return; } }
  paaListe?.add(r.cvr_nummer); k.disabled = true; k.textContent = "★ På din liste";
});
$("findflere").addEventListener("click", () => visMere(true));

function tilListen(){ if (matchMedia("(max-width:700px)").matches){ document.activeElement?.blur(); $("oversigt").scrollIntoView(); } }
$("f").addEventListener("submit", e => { e.preventDefault(); nyt = null; kunNye = false; if (stedAuto && $("q").value.trim() && $("sted").value === stedAuto) $("sted").value = stedAuto = ""; if ($("ekstra").contains(e.submitter)) visMere(false); load(true); tilListen(); });
document.addEventListener("click", e => {
  const id = e.target.closest("[data-fjern]")?.dataset.fjern; if (!id) return;
  if (id === "kunNye") kunNye = false; else if (/^uden/.test(id)){ const [felt, v] = id.split(":"); $(felt).value = dele($(felt).value).filter(x => x !== v).join(","); }
  else { const f = readForm(); f[id] = $(id).type === "checkbox" ? false : ""; if (id === "sted") f.km = ""; if ((id === "sted" || id === "omr") && !f.sted && !f.omr) f.arb = false; writeForm(f); }
  load(true); $("krav").querySelector("button")?.focus({preventScroll:true});
});
for (const id of KRONER){
  $(id).addEventListener("input", () => visHjaelp(id));
  $(id).addEventListener("blur", () => { const v = tusinde(id); $(id).value = v === "" ? "" : fmt(v); visHjaelp(id); });
}
$("sted").addEventListener("input", () => { stedAuto = ""; $("stedNote").hidden = true; if ($("omr").value) $("omr").value = ""; visKm(); });
$("km").addEventListener("change", () => { if ($("km").value) $("arb").checked = false; visKm(); nySoeg(); });   // arbejdssteder kendes kun pr. kommune, så de to kan ikke bruges sammen
$("arb").addEventListener("change", () => { if ($("arb").checked){ $("km").value = ""; visKm(); } });   // en ny by afløser området
$("krav").addEventListener("click", e => { if (e.target.id !== "nulstil") return; nyt = null; kunNye = false; writeForm({}); sort = {col:"resultat",dir:"desc"}; load(true); });
$("logo").addEventListener("click", e => {   // forsiden: ingen krav, øverst på siden
  if (e.ctrlKey || e.metaKey || e.shiftKey) return;
  e.preventDefault(); nyt = null; kunNye = false; writeForm({}); sort = {col:"resultat",dir:"desc"}; visMere(false); listeTop = topTop = 0; listeHentet = false;
  if (location.hash.length > 1) location.hash = ""; else vis();
});
const EKSTRA = FIELDS.filter(id => $("ekstra").contains($(id)));
function visMere(aaben){ $("ekstra").hidden = !aaben; $("mere").setAttribute("aria-expanded", aaben); mereTekst(); }
function mereTekst(){
  const n = EKSTRA.filter(id => $(id).type === "checkbox" ? $(id).checked : $(id).value !== "").length;
  $("mere").textContent = ($("ekstra").hidden ? "Flere filtre" : "Færre filtre") + (n ? ` (${n})` : "");
}
// Kravene til tal står fremme på computeren og er foldet sammen på telefonen. Listen følger med, når et krav bliver ændret
hentTop("daekning").then(d => { if (d.mulig) $("kOmr").hidden = false; opEmner = d.emner || []; if (d.traek){ $("traekVis").hidden = false; daMulig.traek = true; } if (d.bib) $("bibVis").hidden = false; if (d.noegle){ $("noegleVis").hidden = false; daMulig.noegle = true; } if (d.bankv){ $("bankvVis").hidden = false; daMulig.bankv = true; } if (d.lagerv){ $("lagervVis").hidden = false; daMulig.lagerv = true; } if (d.penge){ $("pengeVis").hidden = false; daMulig.penge = true; } if (d.papir){ $("papirVis").hidden = false; daMulig.papir = true; } }).catch(() => {});   // felterne vises først, når databasen har tallene
$("ebitVis").hidden = !EBIT_KLAR; $("kravBoks").open = matchMedia("(min-width:760px)").matches;
$("kravBoks").addEventListener("change", () => { nyt = null; kunNye = false; setTimeout(() => load(true)); });   // efter at feltet har skrevet tallet pænt
$("sorter").addEventListener("change", e => { const [col, dir] = e.target.value.split("."); sort = {col, dir}; load(true); });
$("mere").addEventListener("click", () => visMere($("ekstra").hidden));
$("flere").addEventListener("click", () => load(false));
$("csv").addEventListener("click", e => hentFil(e.currentTarget, csv)); $("excel").addEventListener("click", e => hentFil(e.currentTarget, excel));
document.querySelector(".presets").addEventListener("click", e => {
  const k = e.target.dataset?.p; if (!k) return;
  nyt = null; kunNye = false; { const f = readForm(); writeForm(k === "gemte" ? PRESETS[k] : k === "nye" ? {...f, gemte:false, off:"", syv:true} : {branche:f.branche, sted:f.sted, omr:f.omr, uden:f.uden, udenForm:f.udenForm, ...PRESETS[k]}); } sort = {col: k === "vaekst" ? "vaekst" : "resultat", dir:"desc"}; load(true); tilListen();
});
$("hoved").addEventListener("click", e => {
  const c = e.target.closest("button")?.dataset.c; if (!c) return;
  sort = sort.col === c ? {col:c, dir: sort.dir === "desc" ? "asc" : "desc"} : {col:c, dir: c === "navn" || c === "branche" ? "asc" : "desc"};
  load(true);
});

