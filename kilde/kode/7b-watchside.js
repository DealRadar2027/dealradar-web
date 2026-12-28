/* ---------- Siden om Watchlist og siden "Så meget er med" ---------- */
const DEMO = ["Nyt regnskab", "Tallene", "Ændring", "Opfølg"]; let demoNr = -1, demoTid = 0;
const roligt = () => matchMedia("(prefers-reduced-motion:reduce)").matches;
function visOmWatch(){
  const P = $("omwatch"), inde = !!login();
  if (!P.dataset.klar){
    P.dataset.klar = 1; const sj = [31, 42, 38, 55, 74];
    P.innerHTML = `<section class="ohero"><div class="ohtekst"><h2>Følg de virksomheder, der betyder noget for dig</h2>
        <p>Kunder, leverandører, konkurrenter eller naboens firma. Saml dem på en Watchlist, og se, når der sker noget nyt.</p>
        <p class="ohk"><a class="btn" id="omLogin" href="#watchlist"></a><a class="link" href="#soeg">Find en virksomhed først</a></p>
        <p class="ohn">Gratis. Regnskabskompasset er ikke et bogføringsprogram. Vi gør offentlige regnskaber lette at forstå.</p></div>
      <div class="demo" id="demo" role="group" aria-label="Eksempel på Watchlist"><p class="dtop"><b>Sådan virker det</b><span>Opdigtet eksempel</span></p>
        <div class="dkort">
          <div data-trin="0"><span class="maerke">Ny</span><b>Eksempel Byg ApS</b><p>Nyt regnskab er kommet</p></div>
          <div data-trin="1"><small>Årets resultat</small><b class="dtal" data-til="7.4">7,4 mio. kr.</b><svg viewBox="0 0 200 80" aria-hidden="true">${sj.map((h, i) => `<rect x="${i * 41 + 2}" y="${80 - h}" width="32" height="${h}" rx="3" style="--i:${i}"/>`).join("")}</svg></div>
          <div data-trin="2"><small>Hvad er ændret?</small><ul><li>Årets resultat <b class="pos">+1,9 mio. kr.</b></li><li>Egenkapital <b class="pos">+1,2 mio. kr.</b></li><li>Ansatte <b>+4</b></li></ul></div>
          <div data-trin="3"><small>Din opfølgning</small><b>Skriv en note, og vælg en dato</b><p><span class="maerke">Følg op 12.01.</span></p></div>
        </div>
        <div class="dtrin" role="group" aria-label="Trin i eksemplet">${DEMO.map((t, i) => `<button type="button" data-t="${i}">${t}</button>`).join("")}</div></div></section>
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
    $("demo").onclick = e => { const t = e.target.dataset.t; if (t != null){ clearTimeout(demoTid); demoVis(+t); } };
    const syn = new IntersectionObserver(l => l.forEach(x => { if (x.isIntersecting){ x.target.classList.add("set"); syn.unobserve(x.target); } }), {threshold:.15});
    if (!roligt()) P.querySelectorAll(".bento section").forEach(x => { x.classList.add("kom"); syn.observe(x); });
  }
  $("omLogin").textContent = inde ? "Åbn din Watchlist" : "Opret en gratis bruger"; if (!inde) $("omLogin").onclick = () => logindVis(true); else $("omLogin").onclick = null;
  clearTimeout(demoTid); demoVis(0); if (!roligt()) demoTid = setTimeout(demoNaeste, 2600);
}
function demoNaeste(){ if ($("omwatch").hidden) return; if (document.hidden){ demoTid = setTimeout(demoNaeste, 2600); return; } demoVis(demoNr + 1); if (demoNr < DEMO.length - 1) demoTid = setTimeout(demoNaeste, 3000); }   // kører én gang og stopper
function demoVis(n){
  demoNr = n; const D = $("demo");
  for (const x of D.querySelectorAll("[data-trin]")) x.classList.toggle("paa", +x.dataset.trin === n);
  for (const b of D.querySelectorAll("[data-t]")) b.setAttribute("aria-pressed", +b.dataset.t === n);
  const t = D.querySelector(".dtal"), til = +t.dataset.til, vis = v => { t.textContent = v.toLocaleString("da-DK", {minimumFractionDigits:1, maximumFractionDigits:1}) + " mio. kr."; };
  if (n !== 1 || roligt()) return vis(til);
  const fra = performance.now(), trin = nu => { const k = Math.min(1, (nu - fra) / 900); vis(til * (1 - (1 - k) ** 3)); if (k < 1 && demoNr === 1) requestAnimationFrame(trin); else vis(til); }; requestAnimationFrame(trin);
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
