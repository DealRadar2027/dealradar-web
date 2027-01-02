/* ---------- To til fem virksomheder side om side ---------- */
let modNr = 0; const MOD_MAX = 5;
async function visMod(par){
  const M = $("mod"), nr = ++modNr, h = location.hash, her = () => nr === modNr && location.hash === h, top = "<h2>Sammenlign virksomheder</h2>";
  par = [...new Set(par)].slice(0, MOD_MAX);
  const soeg = (t, vaelg) => { const f = M.querySelector("#modq"); forslagTil(f, vaelg); };
  const felt = t => `<label class="modsoeg">${t}<input id="modq" type="search" placeholder="Firma eller CVR"></label>`;
  if (!par.length){ M.innerHTML = `${top}<p class="intro">Hvem har det største overskud, og hvem er mest solid? Vælg op til fem.</p>${felt("Vælg den første virksomhed")}`; return soeg("", x => location.hash = "#mod/" + x.cvr); }
  M.innerHTML = top + '<p class="kunlyd" role="status">Henter…</p><div class="skitse" aria-hidden="true"><i style="height:140px"></i><i style="height:360px"></i></div>';
  let d;
  try{
    const i = `in.(${par.join(",")})`, [a, b, c] = await Promise.all([hent({select:"*", cvr_nummer:i}), hent({select:"*", cvr_nummer:i}, "radar"), par.length > 1 ? hent({select:"cvr,valuta,aar", cvr:i}, "regnskab_historik").catch(() => []) : []]);
    d = par.map(n => ({r:a.find(x => x.cvr_nummer == n), g:b.find(x => x.cvr_nummer == n) || {}, h:c.find(x => x.cvr == n)}));
  }catch{
    if (!her()) return;
    M.innerHTML = `${top}<div class="err" role="alert">Tallene kunne ikke hentes.</div><p><button class="btn" type="button">Prøv igen</button></p>`; M.querySelector("button").onclick = () => visMod(par); return;
  }
  if (!her()) return;
  const vaek = par.filter((n, i) => !d[i].r);
  if (vaek.length){ M.innerHTML = `${top}<p>CVR ${esc(vaek.join(", "))} er ikke blandt de aktive selskaber hos os.</p><p><a href="#mod">Vælg andre</a></p>`; return; }
  const navn = r => esc(r.navn || "Ukendt");
  const uden = n => "#mod/" + par.filter(x => x !== String(n)).join("/"), kort = ({r}, flere) => `<div class="boks modk"><a href="#${esc(r.cvr_nummer)}"><b>${navn(r)}</b></a><small>${esc([r.bynavn, r.branche].filter(Boolean).join(" · "))}</small><small>${r.periode_slut ? "Regnskab til " + esc(dato(r.periode_slut)) : "Vi har ikke et regnskab"}</small>${r.reklamebeskyttet ? '<span class="rb ro">Reklamebeskyttet</span>' : ""}${r.klasse === "IFRS" ? '<span class="rb ro">Hele koncernen</span>' : ""}${r.tjek_tal ? '<span class="rb tt">Tjek tal</span>' : valMaerke(r)}${flere ? `<a class="skift" href="${uden(r.cvr_nummer)}" aria-label="Fjern ${navn(r)}">${d.length > 2 ? "Fjern" : "Skift"}</a>` : ""}</div>`;
  if (d.length === 1){
    const r = d[0].r;
    M.innerHTML = `${top}<div class="modto en1">${kort(d[0])}</div>${felt("Sammenlign med")}<div id="modnaer"></div>`;
    soeg("", x => { if (String(x.cvr) !== par[0]) location.hash = `#mod/${par[0]}/${x.cvr}`; });
    if (r.branchekode && r.kommune && r.resultat != null && !r.tjek_tal) try{
      const l = (await hent({select:"cvr_nummer,navn,bynavn,resultat", branchekode:"eq." + r.branchekode, kommune:"eq." + r.kommune, resultat:"not.is.null", tjek_tal:"is.false", cvr_nummer:"neq." + r.cvr_nummer, order:"resultat.desc", limit:200}))
        .sort((a, b) => Math.abs(a.resultat - r.resultat) - Math.abs(b.resultat - r.resultat)).slice(0, 5);
      if (her() && l.length) $("modnaer").innerHTML = `<h3>Samme branche og kommune</h3><ul class="lign">${l.map(x => `<li><a href="#mod/${esc(r.cvr_nummer)}/${esc(x.cvr_nummer)}">${navn(x)}</a><span class="n">${esc(kr(x.resultat))}</span></li>`).join("")}</ul><p class="note">De virksomheder, hvis resultat ligger tættest på.</p>`;
    }catch{}
    return;
  }
  // Et tal bliver kun kåret som højest, når alle har det, og det giver mening at holde dem op mod hinanden
  const [A, B] = d, to = d.length === 2, sk = ({r}) => r.tjek_tal || val(r) && !omregnet(r), bank = d.some(x => erBank(x.r)), p1 = v => v.toLocaleString("da-DK", {maximumFractionDigits:1}) + " %";
  const bal = x => x.r.balance ?? x.g.balance, soli = x => x.r.egenkapital != null && bal(x) > 0 ? 100 * x.r.egenkapital / bal(x) : null;
  const frem = x => { const f = x.r.resultat == null ? null : resultatFoer(x.r, x.g); return f == null ? null : x.r.resultat - f; };
  const LINJER = [["Årets resultat", x => x.r.resultat, kr], ["Ændring siden året før", frem, v => (v > 0 ? "+" : "") + kr(v)], ["Egenkapital", x => x.r.egenkapital, kr], ["Aktiver i alt", bal, kr], ["Soliditetsgrad", soli, p1, bank], ["Ansatte", x => x.r.ansatte, fmt, d.some(x => x.r.klasse === "IFRS"), true]];
  const vind = {}, rk = LINJER.map(([t, f, vis, uden, aabent]) => {
    const v = d.map(x => sk(x) && !aabent ? null : f(x)), mx = Math.max(...v), hoej = uden || v.includes(null) || v.includes(undefined) || v.filter(x => vis(x) === vis(mx)).length > 1 ? -1 : v.indexOf(mx);
    vind[t] = hoej;
    return `<tr><th scope="row">${t}</th>${v.map((y, i) => `<td class="${i === hoej ? "hoej" : ""}"><b class="${y < 0 ? "neg" : ""}">${esc(y == null ? sk(d[i]) && !aabent ? "Skjult" : "Ikke oplyst" : vis(y))}</b>${i === hoej ? "<small>Højest</small>" : ""}</td>`).join("")}</tr>`;
  }).join("");
  const w = [vind["Årets resultat"], vind.Soliditetsgrad], R = i => `<b>${navn(d[i].r)}</b>`, stoerst = i => d[i].r.resultat > 0 ? "har det største overskud" : "har det mindste underskud";
  const kortsagt = w[0] >= 0 && w[0] === w[1] ? `${R(w[0])} ${stoerst(w[0])} og den højeste soliditetsgrad.` : [w[0] >= 0 && `${R(w[0])} ${stoerst(w[0])}.`, w[1] >= 0 && `${R(w[1])} har den højeste soliditetsgrad.`].filter(Boolean).join(" ");
  const noter = [], slut = d.map(x => x.r.periode_slut).filter(Boolean).map(x => +new Date(x));
  if (slut.length > 1 && Math.max(...slut) - Math.min(...slut) > 100 * 864e5) noter.push("Regnskaberne slutter ikke på samme tid. Derfor dækker tallene ikke den samme periode.");
  if (new Set(d.map(x => x.r.klasse === "IFRS")).size > 1) noter.push(to ? "Den ene viser tal for hele koncernen, og den anden kun for selskabet selv." : 'Dem med mærket "Hele koncernen" viser tal for hele koncernen. De andre viser kun selskabet selv.');
  if (bank) noter.push("Bankers soliditetsgrad kan ikke holdes op mod andres. Derfor er ingen kåret som højest.");
  if (d.some(x => x.r.klasse === "IFRS" && x.r.ansatte != null)) noter.push("Ansatte gælder kun selve selskabet, også når de andre tal dækker hele koncernen.");
  if (d.some(x => omregnet(x.r) || x.h?.valuta && x.h.aar.length)) noter.push("Beløb i en anden valuta er regnet om til kroner og er cirkatal.");
  M.innerHTML = `${top}<div class="modto${to ? "" : " fl"}">${d.map(x => kort(x, true)).join("")}</div>${kortsagt ? `<p class="kortsagt">${kortsagt}</p>` : ""}
    <div class="modr${to ? "" : " fl"}" ${to ? "" : 'tabindex="0" role="region" aria-label="Tallene side om side"'}><table class="modt" style="--n:${d.length}"><thead><tr><td></td>${d.map(x => `<th scope="col">${navn(x.r)}</th>`).join("")}</tr></thead><tbody>${rk}</tbody></table></div>${noter.map(x => `<p class="note">${x}</p>`).join("")}
    ${d.length < MOD_MAX ? felt("Tilføj en virksomhed mere") : ""}<div id="modA">${modAarVis(d, 0)}</div>
    ${d.length > 1 ? '<div id="modN"><p><button class="btn ghost" type="button" id="modNoegle">Vis alle nøgletal side om side</button></p></div>' : ""}
    ${to ? '<section id="modF"></section>' : ""}<div class="knapper"><button class="btn" type="button" id="modDel">Del</button><a class="ghost" href="#mod">Vælg andre</a></div><p class="note">Tallene kommer fra virksomhedernes nyeste offentlige regnskaber. Det er ikke en kreditvurdering.</p>`;
  if (d.length < MOD_MAX) soeg("", x => { if (!par.includes(String(x.cvr))) location.hash = `#mod/${par.join("/")}/${x.cvr}`; });
  forbStart(d, her);
  if ($("modNoegle")) $("modNoegle").onclick = () => modNoegle(d, her);
  $("modA").onclick = e => { const m = e.target.dataset?.am; if (m){ $("modA").innerHTML = modAarVis(d, +m); $("modA").querySelector(`[data-am="${m}"]`)?.focus(); } };
  $("modDel").onclick = async () => { try{ if (navigator.share) await navigator.share({title:d.map(x => x.r.navn).join(", "), url:location.href}); else { await navigator.clipboard.writeText(location.href); $("modDel").textContent = "Linket er kopieret"; } }catch{} };
}
// Alle nøgletal fra det nyeste hele regnskab, side om side. Hentes først, når man beder om det
async function modNoegle(d, her){
  const P = $("modN"); P.innerHTML = '<p role="status">Henter regnskaberne…</p>'; let fejl = false;
  const S = await Promise.all(d.map(async ({r}) => {
    if (r.tjek_tal) return null;
    try{ const x = await fetch(`${HR_URL}?cvr=${r.cvr_nummer}`, {headers:{apikey:SUPABASE_KEY}, signal:AbortSignal.timeout(40000)}); if (!x.ok) throw 0; const y = await x.json(); return y.saet[hrArt(y)] || null; }catch{ fejl = true; return null; }
  }));
  if (!her()) return;
  if (S.filter(Boolean).length < 2){ P.innerHTML = fejl ? '<p>Regnskaberne kunne ikke hentes lige nu. <button class="link" type="button" id="modIgen">Prøv igen</button></p>' : "<p>Vi har ikke hele regnskabet for mindst to af dem. Derfor kan nøgletallene ikke stå side om side.</p>"; if (fejl) $("modIgen").onclick = () => modNoegle(d, her); return; }
  const i0 = s => s.aar.findIndex(a => !a.kunSammenligning), beloeb = n => n[1] === "k", tal = (s, n) => !s || beloeb(n) && s.aar[i0(s)].valuta !== "DKK" ? null : hrN(s, n, i0(s));
  const rk = HR_NOEGLE.map(n => ({n, v:S.map(s => tal(s, n))})).filter(x => x.v.filter(v => v != null).length > 1), navn = n => n[0] + (n[1] === "k" ? ", t.DKK" : "");
  const slut = S.map(s => s ? s.aar[i0(s)].slut : null); let gr = "";
  P.innerHTML = `<h3>Alle nøgletal</h3><div class="modr${d.length > 2 ? " fl" : ""}" tabindex="0" role="region" aria-label="Alle nøgletal side om side"><table class="modt noe" style="--n:${d.length}"><thead><tr><td></td>${d.map((x, i) => `<th scope="col">${esc(x.r.navn || "Ukendt")}<br><small>${slut[i] ? "År slut " + esc(dato(slut[i])) : "Intet helt regnskab"}</small></th>`).join("")}</tr></thead><tbody>${rk.map(({n, v}) => `${gr !== n[6] ? `<tr class="modg"><th scope="rowgroup" colspan="${d.length + 1}">${esc(gr = n[6])}</th></tr>` : ""}<tr><th scope="row">${esc(navn(n))}</th>${v.map(y => `<td>${esc(hrNt(n, y))}</td>`).join("")}</tr>`).join("")}</tbody></table></div>
    ${S.some(s => s && s.aar[i0(s)].valuta !== "DKK") ? '<p class="note">Beløb i en anden valuta end kroner er ikke med her. Procent og dage er med.</p>' : ""}${fejl ? '<p class="note">Mindst ét regnskab kunne ikke hentes lige nu.</p>' : ""}
    <p class="note">– betyder "Ikke oplyst". Et nøgletal er kun med, når mindst to af virksomhederne har det. Sådan er de regnet ud: åbn en virksomhed, og vælg Regnskab og Nøgletal.</p>${d.filter((x, i) => S[i] && !x.r.reklamebeskyttet).length ? '<p><button type="button" class="ghost" id="modX">Hent til Excel</button></p>' : ""}`;
  if ($("modX")) $("modX").onclick = e => {
    const med = d.map((x, i) => i).filter(i => S[i] && !d[i].r.reklamebeskyttet), f = (v, s) => ({v, s});   // reklamebeskyttede må ikke med i filer
    const ark = {navn:"Nøgletal", fast:2, br:[46, ...med.map(() => 26), 80], rk:[[f("Nøgletal", XL.hoved), ...med.map(i => f(d[i].r.navn || "Ukendt", XL.hoved)), f("Sådan er det regnet ud", XL.hoved)], ["CVR-nummer", ...med.map(i => String(d[i].r.cvr_nummer)), ""], ["Regnskab slutter", ...med.map(i => slut[i]), ""],
      ...rk.map(({n, v}) => [navn(n), ...med.map(i => v[i] == null ? null : f(beloeb(n) ? v[i] / 1000 : v[i], n[1] === "p" ? XL.pct : n[1] === "x" ? XL.een : XL.tal)), n[2]]),
      [], ["En tom celle betyder, at tallet ikke er oplyst. Tallene er ikke en kreditvurdering."], ["Kilde: Erhvervsstyrelsen, offentliggjorte årsregnskaber. Hentet fra regnskabskompasset.dk, " + iDag()], ...(med.length < d.length ? [["Reklamebeskyttede virksomheder er ikke med i filen."]] : [])]};
    try{ hentFilNed(xlFil([ark]), "sammenligning.xlsx"); e.target.textContent = "Filen er hentet"; }catch(x){ console.error(x); e.target.textContent = "Filen kunne ikke laves. Prøv igen"; }
  };
}
const AAR_MAAL = [["Årets resultat", kr], ["Egenkapital", kr], ["Soliditetsgrad", v => v.toLocaleString("da-DK", {maximumFractionDigits:1}) + " %"]];   // samme rækkefølge som i femRaekker
function modAarVis(d, m){
  const vis = m => d.length === 2 ? modAar(d[0], d[1], m) : d.length > 2 ? modFlere(d, m) : "", kan = AAR_MAAL.map((_, i) => i).filter(i => !(i === 2 && d.some(x => erBank(x.r))) && vis(i));
  if (!kan.length) return ""; if (!kan.includes(m)) m = kan[0];
  return `<h3>${AAR_MAAL[m][0]} år for år</h3>${kan.length > 1 ? `<div class="logknap" role="group" aria-label="Vælg tal">${kan.map(i => `<button type="button" data-am="${i}" aria-pressed="${i === m}">${AAR_MAAL[i][0]}</button>`).join("")}</div>` : ""}${vis(m)}`;
}
function modFlere(d, m = 0){   // tre til fem: ét tal år for år, én række pr. virksomhed. Søjlerne passer kun til deres egen række
  const l = d.map(({r, g, h}) => !h || !harAar(h) || r.tjek_tal || val(r) && !omregnet(r) || !r.periode_slut ? null : new Map(femRaekker(r, g, h).rk.map(x => [x.y, x.v[m]])));
  const aar = [...new Set(l.flatMap(m => m ? [...m.keys()] : []))].sort((a, b) => b - a).slice(0, 5); if (l.filter(Boolean).length < 2 || aar.length < 2) return "";
  return `<div class="modr fl" tabindex="0" role="region" aria-label="${AAR_MAAL[m][0]} år for år"><table class="modt aar"><thead><tr><td></td>${aar.map(y => `<th scope="col">${y}</th>`).join("")}<th scope="col">Udvikling</th></tr></thead><tbody>${d.map((x, i) => { const v = aar.map(y => l[i]?.get(y) ?? null);
    return `<tr><th scope="row">${esc(x.r.navn || "Ukendt")}</th>${v.map(y => `<td class="${y < 0 ? "neg" : ""}">${esc(y == null ? "–" : AAR_MAAL[m][1](y))}</td>`).join("")}${v.some(y => y != null) ? hrSpark(v) : "<td></td>"}</tr>`; }).join("")}</tbody></table></div><p class="note">– betyder, at vi ikke har tallet. Hver række søjler har sin egen højde, så de viser udviklingen og ikke størrelsen.</p>`;
}
function modAar(A, B, m = 0){   // ét tal år for år, når vi har mindst to år for dem begge
  const l = [A, B].map(({r, g, h}) => !h || !harAar(h) || r.tjek_tal || val(r) && !omregnet(r) || !r.periode_slut ? null : new Map(femRaekker(r, g, h).rk.filter(x => x.v[m] != null).map(x => [x.y, x])));
  if (!l[0] || !l[1]) return "";
  const aar = [...new Set([...l[0].keys(), ...l[1].keys()])].sort().slice(-5); if (aar.filter(y => l[0].has(y) && l[1].has(y)).length < 2) return "";
  const v = aar.map(y => l.map(x => x.get(y)?.v[m] ?? null)), alle = v.flat().filter(x => x != null), hoej = Math.max(0, ...alle), lav = Math.min(0, ...alle), W = 340, H = 150, w = W / aar.length, b = Math.min(24, w * .36), y = x => 4 + H * (hoej - x) / (hoej - lav || 1);
  const kr2 = x => x == null ? "Ikke oplyst" : AAR_MAAL[m][1](x), navne = [A, B].map(x => x.r.navn || "Ukendt");
  const soejle = (x, i, j) => { const a = w * i + w / 2 + (j ? 1 : -b - 1); return x == null ? `<text x="${a + b / 2}" y="${y(0) + (hoej > 0 ? -6 : 14)}" text-anchor="middle">?</text>` : `<rect class="m${j}" x="${a}" y="${Math.min(y(x), y(0))}" width="${b}" height="${Math.max(2, Math.abs(y(x) - y(0)))}" rx="3"/>`; };
  const kort = l.some(m => aar.some(q => m.get(q)?.md && Math.abs(m.get(q).md - 12) > 1));
  return `<figure class="modf"><figcaption>${navne.map((n, j) => `<span><i class="m${j}"></i>${esc(n)}</span>`).join("")}</figcaption>
    <svg viewBox="0 0 ${W} ${H + 28}" role="img" aria-label="${AAR_MAAL[m][0]} for ${esc(navne.join(" og "))}. Tallene står i tabellen under.">${aar.map((q, i) => `<g><title>${esc(`${q}. ${navne[0]}: ${kr2(v[i][0])}. ${navne[1]}: ${kr2(v[i][1])}`)}</title><rect x="${w * i}" width="${w}" height="${H + 28}" fill="transparent"/>${soejle(v[i][0], i, 0)}${soejle(v[i][1], i, 1)}<text x="${w * i + w / 2}" y="${H + 23}" text-anchor="middle">${q}</text></g>`).join("")}<line x1="0" x2="${W}" y1="${y(0)}" y2="${y(0)}"/></svg></figure>
    <table class="modt smal"><thead><tr><th scope="col">År</th>${navne.map(n => `<th scope="col">${esc(n)}</th>`).join("")}</tr></thead><tbody>${aar.map((q, i) => `<tr><th scope="row">${q}</th>${v[i].map((x, j) => `<td class="${x < 0 ? "neg" : ""}">${esc(x == null && q > +[A, B][j].r.periode_slut.slice(0, 4) ? "Ikke kommet endnu" : kr2(x))}</td>`).join("")}</tr>`).reverse().join("")}</tbody></table>${kort ? '<p class="note">Et eller flere af regnskaberne dækker ikke præcis 12 måneder. Se årene på virksomhedens egen side.</p>' : ""}`;
}

// Hvilket nummer er virksomheden i sin branche? Bruger de samme tal som toplisterne
// Branchens midterste soliditetsgrad. Bliver regnet ud hver nat i "dealradar" (toplister.py, medianer)
const MED_MINDST = 20;
// [felt i filen, navn, selskabets eget tal, hvordan det skrives, hvordan det er regnet]
const BENCH = [
  ["sol", "Soliditetsgrad", (r, soli) => soli, v => v.toLocaleString("da-DK", {maximumFractionDigits:1}) + " %", "egenkapital i procent af balancen"],
  ["afk", "Afkastningsgrad", r => r.ebit != null && r.balance > 0 ? 100 * r.ebit / r.balance : null, v => v.toLocaleString("da-DK", {maximumFractionDigits:1}) + " %", "primært resultat i procent af balancen ved årets slutning"],
  ["lik", "Likviditetsgrad", r => r.likv, v => fmt(Math.round(v)) + " %", "omsætningsaktiver i procent af den kortfristede gæld"],
  ["bpa", "Bruttofortjeneste pr. ansat", (r, soli, g) => r.brutto != null && g?.ansatte >= 1 ? r.brutto / g.ansatte : null, v => kr(v), "bruttofortjeneste delt med ansatte i regnskabet"],
  ["vb", "Vækst i bruttofortjeneste", r => r.vaekst, v => fmt(Math.round(v)) + " %", "ændring fra året før"],
];
// Hvem et tal bygger på: "Bredere branchegruppe 28 · 335 selskaber · 2026". Antallet er for netop det nøgletal. str er den valgte størrelse
const benchGrundlag = ({g, trin, kode, aar, str}, n) => [trin < 6 ? `Bredere branchegruppe ${kode.slice(0, trin)}` : `Branchekode ${kode}`, {k:"hele koncerner", h:"holdingselskaber"}[g], str && BRSTR[str], `${fmt(n)} selskaber`, aar].filter(Boolean).join(" · ");
function benchRaekke([, navn, tag, skriv], v, [q1, m, q3, n], gr){
  const bred = Math.max(q3 - q1, Math.abs(m) * .1, 1), a = q1 - 1.2 * bred, b = q3 + 1.2 * bred, x = t => Math.max(1.5, Math.min(98.5, 100 * (t - a) / (b - a))).toFixed(1);
  const hvor = v > q3 ? "i den øverste fjerdedel" : v < q1 ? "i den nederste fjerdedel" : skriv(v) === skriv(m) ? "lige i midten" : v > m ? "over midten" : "under midten";
  return `<li><span class="bnavn">${navn}</span><b>${esc(skriv(v))}</b><div class="bb" aria-hidden="true"><i style="left:${x(q1)}%;width:${(x(q3) - x(q1)).toFixed(1)}%"></i><s style="left:${x(m)}%"></s><u style="left:${x(v)}%"></u></div><small>Ligger ${hvor}. Midten er ${esc(skriv(m))}, og halvdelen ligger mellem ${esc(skriv(q1))} og ${esc(skriv(q3))}.${gr ? "" : ` ${fmt(n)} selskaber.`}</small>${gr ? `<small class="bgr">${esc(benchGrundlag(gr, n))}</small>` : ""}</li>`;
}
function benchGruppe(r, B){   // {g, trin, t} for den mindste branchegruppe med nok selskaber, eller null
  const kode = r.branchekode || "", aar = (r.periode_slut || "").slice(0, 4); if (kode.length !== 6 || !B) return null;
  const g = r.klasse === "IFRS" ? "k" : kode.startsWith("642") || /holding/i.test(r.navn || "") ? "h" : "d", trin = [6, 4, 2].find(n => B.g[g + kode.slice(0, n)]?.[aar]?.sol);
  return trin ? {g, trin, t:B.g[g + kode.slice(0, trin)][aar]} : null;
}
async function samStr(r, soli, g2, her){   // kun selskaber i branchen med omtrent lige så mange ansatte
  const kode = r.branchekode, v = strGr(g2?.ansatte ?? r.ansatte), S = $("smStr"); S.innerHTML = '<p class="note" role="status">Henter…</p>'; const G = await brFil(kode); if (!her() || !S.isConnected) return;
  const aar = r.periode_slut.slice(0, 4), n = brTrin(G, kode, x => x.aar === aar && x.s[v]), l = n ? BENCH.map(x => [x, x[2](r, soli, g2), G[n].s[v][x[0]]]).filter(([, a, q]) => a != null && q) : [];
  S.innerHTML = l.length ? `<h4>Kun dem med ${BRSTR[v]}</h4><ul class="bench">${l.map(x => benchRaekke(...x, {g:kode.startsWith("642") ? "h" : "d", trin:n.length, kode, aar, str:v})).join("")}</ul><p class="note">Her er kun selskaber med ${BRSTR[v]} med.${brBred(n, kode)}</p>` : "<p>Der er for få af samme størrelse med regnskab fra samme år.</p>";
}
document.addEventListener("click", e => { if (e.target.id === "smKnap") smAaben?.(); });
let smAaben = null;
async function sammenlign(r, soli, her, g2){
  if (!r.periode_slut || soli == null || r.tjek_tal) return;
  const vis = h => { if (her() && $("sammen")) $("sammen").innerHTML = `<div class="boks">${h}</div>`; }, p1 = v => v.toLocaleString("da-DK", {maximumFractionDigits:1}) + " %";
  if (erForsikring(r)) return vis("<p>Forsikring og pension bliver ikke sammenlignet med andre brancher på soliditetsgrad. Resten af pengene er mest sat af til kunderne.</p>");
  if (erBank(r)) return vis("<p>Banker og sparekasser bliver ikke sammenlignet med andre brancher på soliditetsgrad. Resten af pengene i en bank er mest kundernes penge og lån.</p>");
  const kode = r.branchekode || ""; if (kode.length !== 6) return;
  try{
    const aar = r.periode_slut.slice(0, 4);
    const g = r.klasse === "IFRS" ? "k" : kode.startsWith("642") || /holding/i.test(r.navn || "") ? "h" : "d";
    // De fire nøgletal. Er filen ikke lavet endnu, viser vi kun soliditetsgraden som før
    const B = await hentTop("benchmark").catch(() => null), bg = benchGruppe(r, B);
    if (bg){
      const {trin, t} = bg, l = BENCH.map(x => [x, x[2](r, soli, g2), t[x[0]]]).filter(([, v, q]) => v != null && q);
      smAaben = () => samStr(r, soli, g2, her);
      if (l.length) return vis(`<h3 class="bover">Sammenlignet med branchen</h3><ul class="bench">${l.map(x => benchRaekke(...x, {g, trin, kode, aar})).join("")}</ul>${trin < 6 ? `<p class="note bbred"><b>Gruppen er udvidet.</b> Der er under ${MED_MINDST} sammenlignelige selskaber med præcis samme branchekode og regnskab fra ${aar}.</p>` : ""}<p class="note"><span class="bforkl"><u></u> selskabet <s></s> midten <i></i> den midterste halvdel</span></p>${g === "k" ? "" : `<p><a class="domw" href="#branche/${kode}">Se branchen, og hvem der skiller sig ud</a></p>`}${g !== "k" && strGr(g2?.ansatte ?? r.ansatte) && (g === "h") === kode.startsWith("642") ? `<div id="smStr"><button type="button" class="link" id="smKnap">Sammenlign kun med samme størrelse</button></div>` : ""}
        <details><summary>Hvem sammenligner vi med?</summary><p class="note">Gruppen er ${{k:"regnskaber for hele koncernen", h:"holdingselskaber", d:"almindelige selskaber, ikke holdingselskaber eller koncerner"}[g]}, ${trin === 6 ? `i branchen "${esc(r.branche)}"` : `i brancher, der ligner. Deres branchekode begynder med ${kode.slice(0, trin)}, fordi der er for få i præcis samme branche`}. Regnskaberne slutter i ${aar}. Selskabet selv er talt med, og hvert tal kræver mindst ${MED_MINDST} selskaber.</p><p class="note">${l.map(([x]) => `${x[1]}: ${x[4]}`).join(". ")}. Det er ikke en kreditvurdering.</p></details>`);
    }
    const d = (await hentTop("medianer")).g, n = [6, 4, 2].find(n => d[g + kode.slice(0, n)]?.[aar]?.[1] >= MED_MINDST);
    const type = {k:"regnskaber for hele koncernen", h:"holdingselskaber", d:"almindelige selskaber, ikke holdingselskaber eller koncerner"}[g];
    if (!n) return vis(`<p>Der er for få regnskaber fra ${aar} i samme branche til en rimelig sammenligning. Vi kræver mindst ${MED_MINDST}.</p>`);
    const [m, antal] = d[g + kode.slice(0, n)][aar], x = Math.round(soli * 10) / 10;
    vis(`<p><b>Branchens midterste soliditetsgrad er ${p1(m)}.</b> ${x === m ? "Selskabet ligger lige i midten" : `Selskabet ligger ${x > m ? "over" : "under"} med ${p1(x)}`}.</p>
      <p class="note bgr">${esc(benchGrundlag({g, trin:n, kode, aar}, antal))}</p><p class="note">Halvdelen af de ${fmt(antal)} selskaber ligger over, og halvdelen ligger under. Selskabet selv er talt med.</p>
      <p class="note">Gruppen er ${type}, ${n === 6 ? `i branchen "${esc(r.branche)}"` : `i brancher, der ligner. Deres branchekode begynder med ${kode.slice(0, n)}, fordi der er for få i præcis samme branche`}. Regnskaberne slutter i ${aar}. Det er ikke en kreditvurdering.</p>`);
  }catch{}
}
const HVAD = {res:"årets resultat", ek:"egenkapital", mp:"fremgang fra minus til plus", fem:"laveste overskud i fem år", fk:"fremgang i kroner", vr:"vækst i årets resultat", sol:"soliditetsgrad"};
async function hentPlads(r, bl){   // {foerst, anden, alle, b}. Kom man fra en topliste, står placeringen på netop den liste først
  await topKlar;
  const navne = await hentTop("brancher");
  let b = null, langt = 0, fraListe = null;
  for (const x of navne) for (const k of x[2] || []) if ((r.branchekode || "").startsWith(k) && k.length > langt){ b = x; langt = k.length; }
  b ??= ["alle", "Alle brancher"];
  if (bl?.k === "top"){
    const v = bl.v, d = await hentTop(topFilNavn(v)), l = d.o[v.o]?.[v.m], i = l ? l.t.findIndex(x => d.s[x[0]][0] === r.cvr_nummer) : -1;
    if (i >= 0) fraListe = {o:v.o, m:v.m, nr:i + 1, n:l.n, b:v.b, bn:navne.find(x => x[0] === v.b)?.[1] || "Alle brancher", liste:true};
  }
  let alle = [];
  if (!r.tjek_tal && (r.resultat > 0 || r.egenkapital > 0)){
    const d = await hentTop(b[0] + "-nr"), kom = komNoegle(r.kommune), region = kommuner.find(k => k[0] === kom)?.[3];
    const nr = (o, m) => {   // m: res eller ek
      const l = d.o[o]?.[m], v = m === "res" ? r.resultat : r.egenkapital, i = l && v > 0 ? l.indexOf(v) : -1;
      return i < 0 || l.length < 3 ? null : {o, m, nr:i + 1, n:l.length, b:b[0], bn:b[1]};
    };
    alle = [kom, region, "dk"].filter(Boolean).flatMap(o => [nr(o, "res"), nr(o, "ek")]).filter(Boolean);
  }
  if (!alle.length && !fraListe) return null;
  // Uden en liste: den placering, der er tættest på toppen, og blandt flest når det står lige
  const foerst = fraListe || alle.reduce((a, x) => x.nr < a.nr || x.nr === a.nr && x.n > a.n ? x : a);
  const resten = alle.filter(x => !(x.o === foerst.o && x.m === foerst.m && x.b === foerst.b));
  const anden = resten.find(x => x.o === foerst.o && x.m === foerst.m) || resten.find(x => x.m === foerst.m) || resten[0];
  return {foerst, anden, resten:resten.filter(x => x !== anden), alle, b};
}
let konc = null;   // [cvr, navn] på moderselskabet, når overskuddet er talt med dér
function pladsHtml(p){
  const kon = konc && p !== "senere" ? `<p class="note">Selskabet er en del af koncernen <a href="#${esc(konc[0])}">${esc(konc[1])}</a>. Det er ikke med på lister, hvor koncernen står, for ellers talte det samme overskud to gange.</p>` : "";
  return (kon && !p ? "<h3>Placering</h3>" : pladsNr(p)) + kon;
}
function pladsNr(p){
  if (p === "senere") return '<h3>Placering</h3><p class="note">Henter…</p>';
  if (!p) return '<h3>Placering</h3><p class="note">Ingen placering. Kun virksomheder med overskud eller positiv egenkapital, mindst 1 ansat og et regnskab hos os er talt med.</p>';
  const li = x => `<li${x === p.foerst ? ' class="foerst"' : ""}><b>Nr. ${fmt(x.nr)} af ${fmt(x.n)}</b><span>${esc(x.bn)}<small>${esc(omrNavn(x.o).replace(/^ukendt$/, ""))} · ${HVAD[x.m]}</small></span></li>`;
  return `<h3>${p.foerst.liste ? "Placering på listen, du kom fra" : "Placering"}</h3><ul class="pl">${[p.foerst, p.anden].filter(Boolean).map(li).join("")}</ul>
    <details><summary>Se alle placeringer</summary>${p.resten.length ? `<ul class="pl">${p.resten.map(li).join("")}</ul>` : ""}<p class="note">Kun virksomheder med overskud eller positiv egenkapital, mindst 1 ansat og et regnskab hos os er talt med. <a href="#lister/${p.foerst.b}/${p.foerst.o}/${p.foerst.m}">Se listen</a></p></details>`;
}
function visMaerkeKnap(r){   // kaldes, når placeringen eller de fem år er hentet
  const l = [...(r.mPlads || []).filter(x => x.trin === 1), ...(r.mFem ? [r.mFem] : []), ...(r.mPlads || []).filter(x => x.trin !== 1)];
  $("hentmaerke").hidden = !l.length;
  $("hentmaerke").onclick = () => { const m = $("maerke"); lukDel(); m.hidden = !m.hidden; if (!m.hidden){ visMaerke(r, r.mb || ["alle", ""], l); m.scrollIntoView({block:"nearest"}); } };
}
function pladsDel(r, p){   // "Del placeringen" og "Hent mærke" i Del-menuen
  r.mPl = p; visMaaler(r, p);
  if (!p) return visMaerkeKnap(r);
  const top = p.foerst, sted = iSted(top.o), b = p.b;
  const maerker = p.alle.map(x => ({...x, ...maerke(x)})).filter(x => x.titel).sort((a, c) => a.trin - c.trin || (a.m === "res" ? 0 : 1) - (c.m === "res" ? 0 : 1) || c.n - a.n);
  $("delplads").hidden = false; r.mb = b; r.mPlads = maerker; visMaerkeKnap(r);
  $("delplads").onclick = async () => {
    const k = $("delplads"), tekst = `${r.navn} er nr. ${fmt(top.nr)} af ${fmt(top.n)} ${sted} målt på ${HVAD[top.m]} (${top.bn}). Hvilket nummer er din virksomhed?`, url = location.origin + location.pathname + "#" + r.cvr_nummer;
    try{
      const fil = new File([await pladsBillede(r.navn, top.bn, sted, top, HVAD[top.m])], "placering.png", {type:"image/png"});
      if (navigator.canShare?.({files:[fil]})) await navigator.share({files:[fil], text:tekst + " " + url});
      else if (navigator.share) await navigator.share({text:tekst, url});
      else { await navigator.clipboard.writeText(tekst + " " + url); k.textContent = "Tekst og link er kopieret"; }
    }catch(e){ if (e.name !== "AbortError") k.textContent = "Det lykkedes ikke. Prøv igen"; }
  };
}
const lukDel = () => { const d = document.querySelector(".del[open]"); if (d) d.open = false; };
addEventListener("click", e => { if (!e.target.closest(".del")) lukDel(); });
addEventListener("keydown", e => { if (e.key === "Escape" && document.querySelector(".del[open]")){ const k = document.querySelector(".del summary"); lukDel(); k.focus(); } });

