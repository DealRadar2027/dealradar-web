/* ---------- Siden om Watchlist og siden "Så meget er med" ---------- */
// Eksemplet før login. Firmaet og tallene er opdigtede, i t.DKK. Regnestykket er nettoArb (5c2-regler.js), så det passer med Nøgletal. Intet bliver gemt eller sendt
const DEMO = {nye_poster:true, valuta:"DKK", klasse:"B", periode_start:"2026-01-01", periode_slut:"2026-12-31", maaneder_f:12, varelager:3007, varelager_f:3265, debitorer:3056, debitorer_f:2152, leverandoerer:448, leverandoerer_f:941, brutto:7943, brutto_f:6750};
const DEMOPOST = {debitorer:"Penge til gode hos kunder", varelager:"Varelager", leverandoerer:"Gæld til leverandører"}, demoPlus = v => (v > 0 ? "+" : v < 0 ? "−" : "") + fmt(Math.abs(v));
// Højst én ændring ad gangen. Rammer begge regler, viser vi kun den, der også tager gælden til leverandører med
function demoValg(p){ const n = nettoArb(p), g = regelEmner(p).bundet; return n.ja ? {id:"netto", foer:n.foer, nu:n.nu} : g ? {id:"bundet", foer:g[0], nu:g[1]} : null; }
const roligt = () => matchMedia("(prefers-reduced-motion:reduce)").matches;
function visOmWatch(){
  const P = $("omwatch"), inde = !!login();
  if (!P.dataset.klar){
    P.dataset.klar = 1;
    P.innerHTML = `<section class="ohero"><div class="ohtekst"><h2>Hvad vil du spørge om på næste kundemøde?</h2>
        <p>Se, hvad der er ændret i regnskabet. Forstå tallet. Tag ét godt spørgsmål med.</p>
        <p class="ohk"><a class="btn" id="omLogin" href="#watchlist"></a><a class="link" href="#soeg">Find en virksomhed først</a></p>
        <p class="ohn">Gratis. Du kan søge og læse regnskaber uden at logge ind.</p></div>
      ${demoHtml()}</section>
      <h3>Det kan du med din Watchlist</h3>
      <div class="bento">
        <section class="stor"><h4>Se, hvad der er nyt</h4><p>Nye regnskaber, nyt navn, ny adresse og ændringer i ledelse og ejere. Vi tjekker CVR hver dag.</p><ul class="bfeed"><li><b>Nyt regnskab</b><span>i dag</span></li><li><b>Ændring i ledelsen</b><span>i går</span></li><li><b>Flyttet til ny adresse</b><span>12. dec.</span></li></ul></section>
        <section><h4>Hele regnskabet</h4><p>Alle offentliggjorte poster år for år, nøgletal med regnestykke og den originale årsrapport.</p></section>
        <section><h4>Dine egne noter</h4><p>Skriv, hvad I talte om, og vælg en dato for næste gang. Andre brugere kan ikke se dine noter.</p></section>
        <section><h4>Gemte søgninger</h4><p>Gem fx "tømrere i Silkeborg med overskud". Så ser du, når der kommer nye til.</p></section>
        <section class="bred"><h4>Sammenlign op til fem</h4><p>Hvem tjener mest, og hvem er mest solid? Sæt dem op side om side.</p><p><a class="link" href="#mod">Prøv det nu uden login</a></p></section>
      </div>
      <h3>Godt at vide</h3><ul class="gv"><li>Tallene kommer direkte fra Erhvervsstyrelsen. Det er ikke en kreditvurdering.</li><li>Du behøver ingen bruger for at søge og læse regnskaber.</li><li>Watchlist er ny. Skriv ikke om rigtige kunder i noterne endnu, og aldrig noget følsomt eller fortroligt.</li><li>Mange virksomheder har sagt nej tak til reklame. Det står tydeligt på dem.</li></ul>
      <p><a href="#daekning">Se, hvor mange virksomheder der er med</a></p>`;
    $("demo").addEventListener("click", e => { const u = e.target.dataset.du; if (u != null) demoOpfoelg(+u); });
    const syn = new IntersectionObserver(l => l.forEach(x => { if (x.isIntersecting){ x.target.classList.add("set"); syn.unobserve(x.target); } }), {threshold:.15});
    if (!roligt()) P.querySelectorAll(".bento section").forEach(x => { x.classList.add("kom"); syn.observe(x); });
  }
  $("omLogin").textContent = inde ? "Åbn din Watchlist" : "Opret en gratis bruger"; if (!inde) $("omLogin").onclick = () => logindVis(true); else $("omLogin").onclick = null;
}
function demoHtml(){
  const n = nettoArb(DEMO), v = demoValg(DEMO), stoerst = Math.max(v.foer, v.nu), aar = [[2025, v.foer], [2026, v.nu]];
  return `<div class="demo" id="demo" role="group" aria-label="Opdigtet eksempel: fra regnskab til spørgsmål"><p class="dtop"><b>Eksempel Maskiner ApS</b><span>Opdigtet eksempel</span></p>
    <h3 class="dh">Penge bundet i den daglige drift</h3><p class="dtal">${demoPlus(v.nu - v.foer)} t.DKK</p>
    <ul class="daar">${aar.map(([a, t]) => `<li><span>${a}</span><i aria-hidden="true"><u style="width:${(100 * t / stoerst).toFixed(1)}%"></u></i><b>${kr(t)}</b></li>`).join("")}</ul>
    <details class="dregn"><summary>Se regnestykket</summary><table><thead><tr><th scope="col">t.DKK</th><th scope="col">2025</th><th scope="col">2026</th><th scope="col">Betyder</th></tr></thead><tbody>${NETTO.map(([k], i) => `<tr><th scope="row">${DEMOPOST[k]}</th><td>${fmt(DEMO[k + "_f"])}</td><td>${fmt(DEMO[k])}</td><td>${demoPlus(n.dele[i])}</td></tr>`).join("")}</tbody><tfoot><tr><th scope="row">Bundet i alt</th><td>${fmt(n.foer)}</td><td>${fmt(n.nu)}</td><td>${demoPlus(n.aendring)}</td></tr></tfoot></table>
      <p>Lager plus penge til gode hos kunder, minus gæld til leverandører. Det er steget ${hrP1(n.pct)}&nbsp;%.</p><p>Gælden til leverandører er mindre. Derfor er der bundet flere af virksomhedens egne penge.</p></details>
    <div class="dspm"><h3 class="dh">Spørg på mødet</h3><p>“Hvad lå bag de større tilgodehavender ved årets slutning, og hvad er kommet ind siden?”</p><small>Tallet viser én dag og siger ikke hvorfor. Det ved kunden.</small></div>
    <div class="dopf"><h3 class="dh">Hvornår vil du følge op?</h3><p class="dknap"><button type="button" data-du="7" aria-pressed="false">Om 1 uge</button><button type="button" data-du="30" aria-pressed="false">Om 30 dage</button></p><p class="dsvar" id="demoSvar" role="status">Prøv at trykke. Intet bliver gemt.</p></div></div>`;
}
function demoOpfoelg(dage){   // kun tekst på skærmen. Trykker man igen på det samme, er valget væk
  const k = [...$("demo").querySelectorAll("[data-du]")], til = k.find(x => +x.dataset.du === dage), paa = til.getAttribute("aria-pressed") !== "true";
  for (const x of k) x.setAttribute("aria-pressed", x === til && paa);
  $("demoSvar").textContent = paa ? `Følg op ${dato(omDage(dage))}. Det er kun en prøve. Intet er gemt.` : "Prøv at trykke. Intet bliver gemt.";
}
async function visDaekning(){
  const P = $("daekning"), top = "<h2>Så meget er med</h2>"; if (P.dataset.klar) return;
  P.innerHTML = `${top}<p role="status">Henter…</p>`;
  try{
    const d = await hentTop("daekning"), p = (a, b) => b ? (100 * a / b).toLocaleString("da-DK", {maximumFractionDigits:0}) + " %" : "–", tal = (v, t) => `<div><b>${fmt(v)}</b><span>${t}</span></div>`;
    P.dataset.klar = 1;
    // Næsten alle A/S skal offentliggøre regnskab. Mangler mange af dem, er det os, der ikke er færdige med at hente
    const as = d.former.find(x => x[0] === "Aktieselskab"), henter = as && as[2] / as[1] < .85;
    const formnavn = f => f.replace("Kommanditaktieselskab/Partnerselskab", "Partner\u00adselskab (P/S)").replace("Andelsselskab (-forening)", "Andels\u00adselskab").replace(/^Filial af udenlandsk aktieselskab.*/, "Filial af uden\u00adlandsk A/S").replace(/^Filial af udenlandsk anpartsselskab.*/, "Filial af uden\u00adlandsk ApS");
    P.innerHTML = `${top}<p class="intro">Tallene er talt op den ${esc(dato(d.dato))}. ${d.former.some(x => /^Enkeltmands/.test(x[0])) ? "Vi tæller alle aktive virksomheder i CVR, også enkeltmandsvirksomheder, foreninger og fonde." : "Vi tæller aktive selskaber som ApS og A/S."}</p>
      <div class="dkg">${tal(d.ialt, "aktive virksomheder")}${tal(d.med, "har et regnskab hos os")}${tal(d.fem, "har fem år, der kan sammenlignes")}${tal(d.uden, "har ikke et regnskab hos os")}</div>
      <h3>Hvorfor mangler nogle?</h3><ul class="gv">${henter ? "<li><b>Vi er ikke færdige.</b> Vi henter bagud i tiden og mangler stadig mange regnskaber fra første halvdel af 2026. Der kommer flere hver dag. Derfor kan der også mangle virksomheder på toplisterne.</li>" : ""}<li>${fmt(d.uden_nye)} af dem uden regnskab er startet inden for de sidste to år. De har måske ikke sendt et regnskab endnu.</li><li>Nogle former har ikke pligt til at offentliggøre et regnskab.</li><li>Nogle har kun sendt en PDF, som vi ikke kan læse tal fra.</li><li>${fmt(d.tjek)} har beløb, der ser forkerte ud. Dem skjuler vi, og siden siger det.</li></ul>
      <h3>Fordelt på selskabsform</h3><table class="aet dkt"><thead><tr><th scope="col">Form</th><th scope="col">Selskaber</th><th scope="col">Med regnskab</th><th scope="col">Andel</th></tr></thead><tbody>${d.former.map(([f, a, m]) => `<tr><th scope="row">${esc(formnavn(f))}</th><td>${fmt(a)}</td><td>${fmt(m)}</td><td>${p(m, a)}</td></tr>`).join("")}</tbody></table>
      <h3>Hvilket år slutter det nyeste regnskab?</h3><table class="aet dkt"><tbody>${d.aar.map(([a, k]) => `<tr><th scope="row">${esc(a)}</th><td>${fmt(k)}</td><td>${p(k, d.med)}</td></tr>`).join("")}</tbody></table>
      ${d.nyeste ? `<p class="note">Det nyeste regnskab hos os blev offentliggjort ${esc(dato(d.nyeste.slice(0, 10)))}.</p>` : ""}<p class="note">Kilde: CVR og offentliggjorte regnskaber hos Erhvervsstyrelsen.</p>`;
  }catch{ P.innerHTML = `${top}<p>Tallene kunne ikke hentes lige nu. Prøv igen om lidt.</p>`; }
}
