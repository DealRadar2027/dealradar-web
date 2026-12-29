/* ---------- Find lignende virksomheder i hele landet: #lignende/<cvr> ----------
   Vi henter dem, der ligger tættest i størrelse, og tæller, hvor mange af de valgte krav hver af dem passer på. Ingen karakter og ingen vurdering. */
const LIGNENDE = /^#lignende\/(\d{8})$/, LIFELT = SELECT + ",balance,valuta,tjek_tal", LIHENT = 400;
const liSol = r => r.egenkapital == null || !(r.balance > 0) || erBank(r) ? null : 100 * r.egenkapital / r.balance;
const liPct = v => v.toLocaleString("da-DK", {maximumFractionDigits:0}) + " %", liTaet = (a, b, g) => a > 0 && b > 0 && b >= a / g && b <= a * g;
// [id, navn, tallet, forklaring, passer(a, b), sådan skrives tallet]
const LIKRAV = [
  ["brutto", "Bruttofortjeneste", r => r.brutto, "mellem halvt og dobbelt så stor", (a, b) => liTaet(a, b, 2), kr],
  ["ansatte", "Ansatte", r => r.ansatte, "højst halvanden gang flere eller færre, eller højst tre fra", (a, b) => liTaet(a, b, 1.5) || Math.abs(a - b) <= 3, fmt],
  ["resultat", "Årets resultat", r => r.resultat, "mellem halvt og dobbelt så stort. Har den ene underskud, skal den anden også have det", (a, b) => a === 0 || b === 0 ? a === b : a < 0 === b < 0 && liTaet(Math.abs(a), Math.abs(b), 2), kr],
  ["sol", "Soliditetsgrad", liSol, "højst 10 procentpoint fra", (a, b) => Math.abs(a - b) <= 10, liPct],
  ["vaekst", "Vækst i bruttofortjeneste", r => r.vaekst, "højst 10 procentpoint fra", (a, b) => Math.abs(a - b) <= 10, liPct],
];
let liNr = 0, liValg = {omr:"dk", br:"6", krav:LIKRAV.map(k => k[0])};
function liRang(r, l, krav, maal){   // flest krav først, og så tættest i størrelse
  const k = LIKRAV.filter(x => krav.includes(x[0]) && x[2](r) != null);
  return l.map(x => { const d = k.map(y => { const v = y[2](x); return [y, v, v == null ? null : y[4](y[2](r), v)]; }); return {x, d, n:d.filter(y => y[2]).length, af:k.length, afst:x[maal] > 0 && r[maal] > 0 ? Math.abs(Math.log(x[maal] / r[maal])) : 99}; })
    .filter(y => y.n).sort((a, b) => b.n - a.n || a.afst - b.afst || a.x.cvr_nummer - b.x.cvr_nummer);
}
async function liHent(r, maal){
  const aar = Number(r.periode_slut.slice(0, 4)) - 1, b = {select:LIFELT, cvr_nummer:"neq." + r.cvr_nummer, periode_slut:`gte.${aar}-01-01`, proces:"is.null", branchekode:liValg.br === "6" ? "eq." + r.branchekode : `like.${r.branchekode.slice(0, Number(liValg.br))}*`};
  if (liValg.omr !== "dk") b.kommune = liste(omrKommuner(liValg.omr));
  const [op, ned] = await Promise.all([hent({...b, [maal]:"gte." + r[maal], order:maal + ".asc,cvr_nummer", limit:LIHENT}), hent({...b, [maal]:"lt." + r[maal], order:maal + ".desc,cvr_nummer", limit:LIHENT})]);
  return {l:[...op, ...ned].filter(x => !x.tjek_tal && x.cvr_nummer !== r.cvr_nummer), fuld:op.length === LIHENT || ned.length === LIHENT};
}
async function visLignende(cvr){
  const L = $("lignside"), nr = ++liNr, her = () => nr === liNr && location.hash === "#lignende/" + cvr, top = `<p><a href="#${cvr}">← Tilbage til virksomheden</a></p><h2 id="liT" tabindex="-1">Lignende virksomheder</h2>`;
  document.title = "Lignende virksomheder · Regnskabskompasset"; L.innerHTML = top + '<p class="note" role="status">Henter…</p>'; $("liT").focus({preventScroll:true});
  let r; try { [r] = await hent({select:LIFELT, cvr_nummer:"eq." + cvr}); await topKlar.catch(() => {}); } catch { if (her()) L.innerHTML = top + '<div class="err" role="alert">Vi kan ikke hente virksomheden lige nu. Prøv igen om lidt.</div>'; return; }
  if (!her()) return; if (!r) return void(L.innerHTML = top + "<p>Vi kender ikke det CVR-nummer.</p>");
  const maal = ["brutto", "ansatte"].find(k => r[k] > 0), navn = r.navn || "CVR " + cvr;
  if (!maal || !r.periode_slut || !r.branchekode || r.tjek_tal || val(r) && !omregnet(r)) return void(L.innerHTML = top + `<p>Vi har ikke nok tal om ${esc(navn)} til at finde nogen, der ligner. Vi skal bruge bruttofortjeneste eller ansatte fra et regnskab.</p>`);
  const k = LIKRAV.filter(x => x[2](r) != null), omr = [["dk", "Hele Danmark"], ...Object.entries(OMR).filter(([o]) => o.startsWith("r-")), ...(OMR[komNoegle(r.kommune)] ? [[komNoegle(r.kommune), omrNavn(komNoegle(r.kommune))]] : [])]; if (!omr.some(x => x[0] === liValg.omr)) liValg.omr = "dk";
  L.innerHTML = top + `<p class="intro">Vi leder efter virksomheder, der ligner <b>${esc(navn)}</b>.</p>
    <form id="liF"><div class="grid opf"><label>Område<select id="liO">${omr.map(([o, n]) => `<option value="${esc(o)}" ${o === liValg.omr ? "selected" : ""}>${esc(n)}</option>`).join("")}</select></label>
      <label>Branche<select id="liB">${[["6", "Samme branche"], ["4", "Også nært beslægtede"], ["2", "Hele hovedbranchen"]].map(([v, n]) => `<option value="${v}" ${v === liValg.br ? "selected" : ""}>${n}</option>`).join("")}</select></label></div>
      <fieldset class="likrav"><legend>Skal ligne på</legend>${k.map(x => `<label><input type="checkbox" value="${x[0]}" ${liValg.krav.includes(x[0]) ? "checked" : ""}> ${x[1]} <small>${esc(x[5](x[2](r)))}</small></label>`).join("")}</fieldset></form>
    <p id="liI" role="status"></p><ul class="lilist" id="liL"></ul>
    <details class="konto"><summary>Sådan finder vi dem</summary><p>Vi henter de virksomheder i branchen, der er tættest på i ${maal === "brutto" ? "bruttofortjeneste" : "antal ansatte"}. Så tæller vi, hvor mange af dine krav hver af dem passer på. Flest krav står øverst.</p><ul>${k.map(x => `<li>${x[1]}: ${x[3]}.</li>`).join("")}</ul><p>Mangler et tal hos en virksomhed, tæller kravet ikke som opfyldt. Virksomheder under konkurs eller anden lukning er ikke med. Listen er ikke en vurdering af virksomhederne.</p></details>`;
  let data = null, antal = 20;
  const tegn = () => {
    if (!data) return; const l = liRang(r, data.l, liValg.krav, maal), I = $("liI"); if (!liValg.krav.some(z => k.some(x => x[0] === z))){ I.textContent = "Vælg mindst ét krav."; $("liL").innerHTML = ""; return; }
    const alle = l.filter(y => y.n === y.af).length; I.textContent = l.length ? `${fmt(alle)} ${alle === 1 ? "virksomhed passer" : "virksomheder passer"} på alle krav${data.fuld ? " blandt dem, der er tættest på i størrelse" : ""}.` : "Vi fandt ingen. Prøv et større område eller en bredere branche.";
    $("liL").innerHTML = l.slice(0, antal).map(({x, d, n, af}) => `<li data-c="${esc(x.cvr_nummer)}"><h3><a href="#${esc(x.cvr_nummer)}">${esc(x.navn || "CVR " + x.cvr_nummer)}</a></h3><p class="note">${esc([x.bynavn, liValg.br !== "6" && x.branche, "regnskab til " + dato(x.periode_slut)].filter(Boolean).join(" · "))}</p>${x.reklamebeskyttet ? '<p><span class="rb ro">Reklamebeskyttet</span></p>' : ""}
      <p><b>Ligner på ${n} af ${af}</b></p><ul class="lid">${d.map(([y, v, ja]) => `<li class="${ja ? "ja" : "nej"}"><span aria-hidden="true">${ja ? "✓" : "–"}</span> ${y[1]}: ${v == null ? "Ikke oplyst" : esc(y[5](v))}${ja ? "" : '<span class="kunlyd"> passer ikke</span>'}</li>`).join("")}</ul><p class="nytk"><a href="#mod/${esc(cvr)}/${esc(x.cvr_nummer)}">Sammenlign de to</a></p></li>`).join("") + (l.length > antal ? `<li class="limere"><button class="ghost" type="button" id="liM">Vis flere</button></li>` : "");
    if ($("liM")) $("liM").onclick = () => { antal += 20; tegn(); };
  };
  let hentNr = 0; const henter = async () => { const n = ++hentNr; data = null; $("liL").innerHTML = ""; $("liI").textContent = "Henter…"; try { const d = await liHent(r, maal); if (!her() || n !== hentNr) return; data = d; antal = 20; tegn(); } catch(e){ if (her() && n === hentNr){ $("liI").innerHTML = 'Listen kunne ikke hentes lige nu. <button type="button" class="link" id="liIgen">Prøv igen</button>'; $("liIgen").onclick = henter; } } };
  $("liF").onsubmit = e => e.preventDefault();
  $("liF").onchange = e => { if (e.target.type === "checkbox"){ liValg.krav = LIKRAV.map(x => x[0]).filter(x => { const b = $("liF").querySelector(`[value="${x}"][type=checkbox]`); return b ? b.checked : liValg.krav.includes(x); }); tegn(); } else { liValg.omr = $("liO").value; liValg.br = $("liB").value; henter(); } };
  henter();
}
