/* Erhvervspulsen (#puls/k-SILKEBORG): nye og lukkede virksomheder pr. måned. Kun antal, talt af CVR om natten (puls.json fra dealradar/puls.py).
   mdr er 36 hele måneder og til sidst den, vi er i. b og f er [nye de sidste 12 måneder, nye året før, lukkede, lukkede året før]. */
const PULS = /^#puls(?:\/([\p{L}-]+))?$/u, PUMDR = ["januar", "februar", "marts", "april", "maj", "juni", "juli", "august", "september", "oktober", "november", "december"];
const PUFORM = {APS:"Anpartsselskaber", AS:"Aktieselskaber", ENK:"Enkeltmandsvirksomheder"}, PUAARSAG = [["konkurs", "Efter konkurs"], ["tvang", "Tvangsopløst"], ["likvidation", "Frivillig likvidation"], ["erklaering", "Lukket ved erklæring"], ["fusion", "Lagt sammen med en anden"], ["spaltning", "Delt op i andre"]];
const PUUNDER = [["konkurs", "Under konkurs"], ["tvang", "Under tvangsopløsning"], ["likvidation", "Under frivillig likvidation"], ["rekonstruktion", "Under rekonstruktion"], ["genaabnet", "Ved at blive genåbnet"]];
const PUMINDST = 50;   // så mange skal der være året før, når kommuner bliver sammenlignet i procent
// En linje, der kan foldes ud til selskaberne. slags er "u" (sag i gang, fra vores egen tabel) eller "l" (lukket, slået op i CVR)
const puRk = (slags, k, navn, tal, under = "", gr = "") => `<li><details class="pusd" data-s="${slags}" data-k="${k}"${gr ? ` data-g="${gr}"` : ""}><summary><span>${navn}</span><b>${fmt(tal)}</b>${under ? `<small>${under}</small>` : ""}</summary><div class="pusl" aria-live="polite"></div></details></li>`;
const PUSIDE = 25; let puAaben = "";
async function puHent(slags, k, gr, spring){   // -> {l:[{cvr, navn, by, form, dato, rb}], antal, flere, naeste}
  const {o, mdr} = puNu, n = mdr.length - 1;
  if (slags === "l"){
    const s = await fetch(`${SUPABASE_URL}/functions/v1/clever-api?` + new URLSearchParams({lukkede:k, sted:o, til:mdr[n], spring}), {headers:{apikey:SUPABASE_KEY}, signal:AbortSignal.timeout(15000)}); if (!s.ok) throw s.status;
    const d = await s.json(); if (!Number.isInteger(d.antal)) throw 0; return {antal:d.antal, flere:d.flere, naeste:d.naeste, l:d.firmaer.map(x => ({cvr:x.cvr, navn:x.navn, by:x.by, form:x.form, rb:x.reklamebeskyttet, dato:x.lukket, t:x.lukket ? "Lukket " + dato(x.lukket) : "Åbnet igen"}))};
  }
  const p = new URLSearchParams({select:"cvr_nummer,navn,form,bynavn,reklamebeskyttet,proces_siden", order:"proces_siden.desc.nullslast,cvr_nummer.asc", limit:PUSIDE + 1, offset:spring}); p.append("proces", "eq." + k); if (o !== "dk") p.append("kommune", liste(omrKommuner(o)));
  if (gr){ const [a, b] = gr.split("-").map(Number); p.append("or", `(${Array.from({length:b - a + 1}, (_, i) => `branchekode.like.${String(a + i).padStart(2, "0")}*`).join(",")})`); }
  const d = await (await api(p, {}, "radar_alle", AbortSignal.timeout(20000))).json(), l = d.slice(0, PUSIDE);
  return {flere:d.length > PUSIDE, naeste:spring + l.length, l:l.map(x => ({cvr:x.cvr_nummer, navn:x.navn, by:x.bynavn, form:x.form, rb:x.reklamebeskyttet, t:x.proces_siden ? "Siden " + dato(x.proces_siden) : ""}))};
}
async function puFold(D, spring = 0){
  const B = D.querySelector(".pusl"), {s, k, g = ""} = D.dataset, nr = puNr, tal = Number(D.querySelector("summary b").textContent.replace(/\D/g, "")); B.querySelector("button")?.remove(); if (!spring) B.innerHTML = ""; B.insertAdjacentHTML("beforeend", '<p class="note puv">Henter…</p>');
  let d; try { d = await puHent(s, k, g, spring); } catch { d = null; } if (nr !== puNr || !D.isConnected) return; B.querySelector(".puv")?.remove();
  if (!d){ B.insertAdjacentHTML("beforeend", `<p class="note puv">Listen kan ikke hentes lige nu. <button type="button" class="link" data-pm="${spring}">Prøv igen</button></p>`); return; }
  const li = d.l.map(x => `<li><a href="#${esc(x.cvr)}">${esc(x.navn || "CVR " + x.cvr)}</a>${x.rb ? '<span class="rb ro">Reklamebeskyttet</span>' : ""}<small>${esc([x.form, x.by, x.t].filter(Boolean).join(" · "))}</small></li>`).join(""); let U = B.querySelector("ul");
  if (!spring){ const uden = s === "l" ? tal - d.antal : 0; B.innerHTML = (uden > 0 ? `<p class="note">${d.antal ? `${fmt(d.antal)} selskaber. ` : ""}${uden === 1 ? "Én enkeltmandsvirksomhed står" : `${fmt(uden)} enkeltmandsvirksomheder står`} ikke på listen. Navnet er ofte en persons eget.</p>` : "") + (li ? "<ul></ul>" : uden > 0 ? "" : '<p class="note">Ingen selskaber at vise.</p>'); U = B.querySelector("ul"); }
  U?.insertAdjacentHTML("beforeend", li); if (spring) U?.children[spring]?.querySelector("a")?.focus({preventScroll:true});
  if (d.flere && d.naeste <= 9000) B.insertAdjacentHTML("beforeend", `<button type="button" class="ghost" data-pm="${d.naeste}">Vis flere</button>`);
}
$("puside").addEventListener("toggle", e => { const D = e.target; if (!D.matches?.(".pusd")) return; const id = [puNu.o, D.dataset.s, D.dataset.k, D.dataset.g || ""].join(); if (D.open){ puAaben = id; if (!D.querySelector(".pusl").childElementCount) puFold(D); } else if (puAaben === id) puAaben = ""; }, true);
$("puside").addEventListener("click", e => { const b = e.target.closest("[data-pm]"); if (b) puFold(b.closest(".pusd"), Number(b.dataset.pm)); });
function puUnder(P, x, o){   // sager, der er i gang lige nu. x.u kommer fra den samme tabel som advarslen på virksomhedens egen side
  if (!P.udato || !x.u) return ""; const l = PUUNDER.filter(([k]) => x.u[k]), sum = l.reduce((a, [k]) => a + x.u[k], 0), b = Object.entries(x.ub || {}).map(([k, n]) => [HOVED.find(h => h[0] === k)?.[1], n, k]).filter(y => y[0] && y[1] >= 5).sort((a, c) => c[1] - a[1]).slice(0, 5);
  return `<div class="boks" id="puUnder"><h3 class="bover">Sager, der er i gang lige nu</h3>${l.length ? `<p class="note">Tryk på en linje for at se selskaberne.</p><ul class="pus2">${l.map(([k, t]) => puRk("u", k, t, x.u[k])).join("")}<li><span>I alt</span><b>${fmt(sum)}</b></li></ul>` : `<p>Ingen selskaber ${iOmr(o)} har en sag i gang.</p>`}
    ${b.length ? `<h4>Flest under konkurs, efter branche</h4><ul class="pus2">${b.map(([t, n, g]) => puRk("u", "konkurs", esc(t), n, "", g)).join("")}</ul>` : ""}<p class="note">Kun selskaber, der stadig er aktive i CVR. Enkeltmandsvirksomheder er ikke talt med. En sag kan vare flere år. Talt op ${esc(dato(P.udato))}.</p></div>`;
}
const PUFLEST = 5;
function puFrem(F, o, reg){   // hvor stor en del af selskaberne der forbedrede årets resultat (fremgang.json fra dealradar/fremgang.py)
  const t = F?.o[o]; if (!t) return ""; const p = x => Math.round(100 * x[0] / x[2]), orden = l => l.sort((a, b) => b[2][0] / b[2][2] - a[2][0] / a[2][2] || b[2][2] - a[2][2]);
  const kom = orden(Object.entries(F.o).filter(([k]) => k.startsWith("k-")).map(([k, x]) => ["#puls/" + encodeURIComponent(k), OMR[k] || k.slice(2), x, k])), nr = kom.findIndex(k => k[3] === o) + 1;
  const br = orden(Object.entries(F.b[o] || {}).map(([k, x]) => k.length === 6 ? ["#branche/" + k, brancher.find(b => b.branchekode === k)?.branche, x] : ["", HOVED.find(h => h[0] === k)?.[1], x]).filter(x => x[1]));
  const li = l => `<ol class="puk">${l.map(([href, navn, x]) => `<li>${href ? `<a href="${href}">${esc(navn)}</a>` : `<b>${esc(navn)}</b>`}<span>${p(x)} %<small>af ${fmt(x[2])}</small></span></li>`).join("")}</ol>`;
  const to = (h, l) => { const m = Math.min(PUFLEST, l.length >> 1); return m ? `<h3>${h}</h3><div class="brto"><section class="boks"><h4>Flest gik frem</h4>${li(l.slice(0, m))}</section><section class="boks"><h4>Færrest gik frem</h4>${li(l.slice(-m).reverse())}</section></div>` : ""; };
  return `<section id="puFrem"><div class="boks"><h3 class="bover">Hvor går det frem?</h3><p class="brudv"><b>${p(t)} %</b> af selskaberne ${iOmr(o)} fik et bedre resultat end året før. <b>${Math.round(100 * t[1] / t[2])} %</b> fik et dårligere.</p><div class="brdel" aria-hidden="true"><i style="width:${p(t)}%"></i></div>${nr ? `<p><b>Nr. ${nr} af ${kom.length}</b> kommuner.</p>` : ""}<p class="note">${fmt(t[2])} selskaber med regnskab, der slutter i ${esc(F.aar)}, og to hele regnskabsår. Banker, holdingselskaber og hele koncerner er ikke med.</p></div>
    ${o === "dk" ? to("Kommuner", kom) : reg.size ? to("Kommuner i regionen", kom.filter(k => reg.has(k[3]))) : ""}${to("Brancher", br)}<p class="note">Tallet til højre viser, hvor stor en del der gik frem, og hvor mange selskaber der er talt med. ${o === "dk" ? "En kommune kræver mindst 20 selskaber og en branche mindst 100." : o.startsWith("r-") ? "En kommune kræver mindst 20 selskaber og en branche mindst 50." : "En branche kræver mindst 20 selskaber."} En lille ændring tæller lige så meget som en stor.</p></section>`;
}
let puNr = 0, puNu = null;
const puMd = m => PUMDR[m.slice(5) - 1] + " " + m.slice(0, 4), puSum = (l, fra, til) => l.slice(fra, til).reduce((a, b) => a + b, 0);
const puPct = (nu, foer) => foer >= 20 ? Math.round(100 * (nu - foer) / foer) : null;
const puTegn = (nu, foer) => { const p = puPct(nu, foer); return p == null ? (foer ? `${fmt(foer)} året før` : "Ingen året før") : p === 0 ? "Som året før" : `${p > 0 ? "+" : "−"}${fmt(Math.abs(p))} % mod året før`; };
function puKurve(x, mdr){   // to linjer med samme skala fra 0. Den sidste måned er ikke slut og er ikke med
  const n = mdr.length - 1, B = 640, H = innerWidth <= 480 ? 340 : 210, t = 14, b = 26, top = Math.max(...x.nye.slice(0, n), ...x.luk.slice(0, n), 1), e = 10 ** Math.floor(Math.log10(top)), max = [1, 1.5, 2, 3, 4, 5, 7.5, 10].map(k => k * e).find(v => v >= top);
  const px = i => (i * B / (n - 1)).toFixed(1), py = v => (t + (H - t - b) * (1 - v / max)).toFixed(1), sti = l => l.slice(0, n).map((v, i) => `${i ? "L" : "M"}${px(i)} ${py(v)}`).join("");
  return `<svg class="pukurve" id="puKurve" viewBox="0 0 ${B} ${H}" role="img" aria-label="Nye og lukkede virksomheder pr. måned. Tallene står i tabellen nedenfor.">${[0, max / 2, max].filter(Number.isInteger).map(v => `<line class="pug" x1="0" x2="${B}" y1="${py(v)}" y2="${py(v)}"/>`).join("")}
    ${mdr.slice(0, n).map((m, i) => m.endsWith("-01") ? `<text x="${px(i)}" y="${H - 6}"${i > n - 4 ? ' text-anchor="end"' : ""}>${m.slice(0, 4)}</text>` : "").join("")}<path class="pul" d="${sti(x.luk)}"/><path class="pun" d="${sti(x.nye)}"/>${[max / 2, max].filter(Number.isInteger).map(v => `<text class="put" x="0" y="${py(v) - 4}">${fmt(v)}</text>`).join("")}<line id="puStreg" class="pus" y1="${t}" y2="${H - b}" visibility="hidden"/></svg>`;
}
function puLaes(i){ const {x, mdr} = puNu; $("puLaes").textContent = `${puStort(puMd(mdr[i]))}: ${fmt(x.nye[i])} nye og ${fmt(x.luk[i])} lukkede`; }
const puStort = t => t[0].toUpperCase() + t.slice(1);
const puTabel = (over, l) => `<table class="aet"><thead><tr><th scope="col">${over}</th><th scope="col">Nye</th><th scope="col">Lukkede</th></tr></thead><tbody>${l.map(([navn, a]) => `<tr><th scope="row">${esc(navn)}</th><td>${fmt(a[0])}<br><small>${puKort(a[0], a[1])}</small></td><td>${fmt(a[2])}<br><small>${puKort(a[2], a[3])}</small></td></tr>`).join("")}</tbody></table>`;
const puKort = (nu, foer) => { const p = puPct(nu, foer); return p == null ? "–" : `${p > 0 ? "+" : p < 0 ? "−" : ""}${fmt(Math.abs(p))} %`; };
function puKommuner(P, inde){   // [[sted, nye nu, nye før]], størst vækst først
  return Object.entries(P.o).filter(([o]) => o.startsWith("k-") && inde(o)).map(([o, x]) => { const n = P.mdr.length - 1; return [o, puSum(x.nye, n - 12, n), puSum(x.nye, n - 24, n - 12)]; }).filter(x => x[2] >= PUMINDST).sort((a, b) => b[1] / b[2] - a[1] / a[2] || a[0].localeCompare(b[0], "da"));
}
async function visPuls(o){
  const S = $("puside"), nr = ++puNr; document.title = "Erhvervspulsen · Regnskabskompasset"; S.innerHTML = '<h2>Erhvervspulsen</h2><p role="status">Henter…</p>';
  let P, F, A, K, Z; try { [P, F, A, K, Z] = await Promise.all([hentTop("puls"), hentTop("fremgang").catch(() => null), hentTop("beskaeftigelse").catch(() => null), hentTop("kapital").catch(() => null), hentTop("skifttal").catch(() => null), topKlar.catch(() => {}), listerKlar().catch(() => {})]); } catch { if (nr === puNr) S.innerHTML = "<h2>Erhvervspulsen</h2><p>Tallene er ikke klar lige nu. De bliver talt op om natten. Prøv igen i morgen.</p>"; return; }
  if (nr !== puNr) return; if (!o) o = hjemO(); if (!P.o[o]) o = "dk";
  const x = P.o[o], n = P.mdr.length - 1, sted = o === "dk" ? "hele Danmark" : omrNavn(o); puNu = {x, mdr:P.mdr, o};
  const s = (l, k) => puSum(x[l], n - 12 * (k + 1), n - 12 * k), nye = s("nye", 0), nyeF = s("nye", 1), luk = s("luk", 0), lukF = s("luk", 1), net = nye - luk, op = l => l.map(k => `<option value="${esc(k)}" ${k === o ? "selected" : ""}>${esc(k === "dk" ? "Hele Danmark" : omrNavn(k))}</option>`).join("");
  const steder = Object.keys(P.o), periode = `${puMd(P.mdr[n - 12])} til ${puMd(P.mdr[n - 1])}`, kom = steder.filter(k => k.startsWith("k-") && OMR[k]).sort((a, b) => OMR[a].localeCompare(OMR[b], "da"));
  const brancher = Object.entries(x.b).map(([k, a]) => [HOVED.find(h => h[0] === k)?.[1], a]).filter(b => b[0] && b[1][0] + b[1][2] >= 5).sort((a, b) => b[1][0] - a[1][0]);
  const former = Object.entries(PUFORM).filter(([k]) => x.f[k]).map(([k, t]) => [t, x.f[k]]), kendt = PUAARSAG.reduce((a, [k]) => a + (x.s[k]?.[0] || 0), 0);
  const alle = puKommuner(P, () => true), plads = alle.findIndex(k => k[0] === o) + 1, iReg = new Set((kommuner || []).filter(k => k[3] === o).map(k => k[0])), l = o === "dk" ? alle : o.startsWith("r-") && iReg.size ? puKommuner(P, k => iReg.has(k)) : [];
  const kl = l => `<ol class="puk">${l.map(([k, a, b]) => `<li><a href="#puls/${encodeURIComponent(k)}">${esc(OMR[k] || k.slice(2))}</a><span>${puKort(a, b)}<small>${fmt(a)} nye</small></span></li>`).join("")}</ol>`, m = Math.min(5, l.length >> 1);
  S.innerHTML = `<h2>Erhvervspulsen</h2><p class="intro">Så mange virksomheder starter og lukker ${iOmr(o)}.</p>
    <label class="puvaelg">Område<select id="puSted">${op(["dk"])}<optgroup label="Regioner">${op(steder.filter(k => k.startsWith("r-")))}</optgroup><optgroup label="Kommuner">${op(kom)}</optgroup></select></label>
    <p class="note">De sidste 12 hele måneder: ${periode}.</p>
    <div class="putal"><div class="boks"><span>Nye</span><b>${fmt(nye)}</b><small>${puTegn(nye, nyeF)}</small></div><div class="boks"><span>Lukkede</span><b>${fmt(luk)}</b><small>${puTegn(luk, lukF)}</small></div><div class="boks"><span>Forskel</span><b>${net > 0 ? "+" : net < 0 ? "−" : ""}${fmt(Math.abs(net))}</b><small>${net > 0 ? "Flere nye end lukkede" : net < 0 ? "Flere lukkede end nye" : "Lige mange"}</small></div></div>
    ${plads ? `<p class="puplads"><b>Nr. ${plads} af ${alle.length}</b> kommuner i vækst i nye virksomheder.</p>` : ""}
    <div class="boks"><h3 class="bover">Måned for måned</h3><p class="puf"><span><i class="pun"></i>Nye</span><span><i class="pul"></i>Lukkede</span></p><p id="puLaes" aria-live="polite"></p>${puKurve(x, P.mdr)}<p class="note">${puStort(puMd(P.mdr[n]))} er ikke med, for den er ikke slut. Indtil nu: ${fmt(x.nye[n])} nye og ${fmt(x.luk[n])} lukkede.</p>
      <details><summary>Se tallene i en tabel</summary><table class="aet"><thead><tr><th scope="col">Måned</th><th scope="col">Nye</th><th scope="col">Lukkede</th></tr></thead><tbody>${P.mdr.slice(0, n).map((k, i) => `<tr><th scope="row">${puStort(puMd(k))}</th><td>${fmt(x.nye[i])}</td><td>${fmt(x.luk[i])}</td></tr>`).reverse().join("")}</tbody></table></details></div>
    ${m ? `<h3>Kommuner med størst ændring i nye virksomheder</h3><div class="brto"><section class="boks"><h4>Mest op</h4>${kl(l.slice(0, m))}</section><section class="boks"><h4>Mest ned</h4>${kl(l.slice(-m).reverse())}</section></div><p class="note">Kommuner med mindst ${PUMINDST} nye året før.</p>` : ""}
    <div class="brto puto">${brancher.length ? `<div class="boks"><h3 class="bover">Brancher</h3>${puTabel("Branche", brancher)}<p class="note">Procenten er mod året før. En streg betyder, at der var under 20.</p></div>` : ""}
    <div>${former.length ? `<div class="boks"><h3 class="bover">Virksomhedsformer</h3>${puTabel("Form", former)}</div>` : ""}
    ${kendt ? `<div class="boks"><h3 class="bover">Sådan lukkede de</h3><p class="note">Tryk på en linje for at se selskaberne.</p><ul class="pus2">${PUAARSAG.filter(([k]) => x.s[k]?.[0]).map(([k, t]) => puRk("l", k, t, x.s[k][0], puTegn(...x.s[k]))).join("")}${luk > kendt ? puRk("l", "andet", "Ophørt på anden vis", luk - kendt, "CVR oplyser ikke mere") : ""}</ul></div>` : ""}${puUnder(P, x, o)}</div></div>${puAnsatte(A, o, iReg)}${puFrem(F, o, iReg)}${puKapital(K, o)}${puSkift(Z, o, iReg)}
    <p class="note"><a href="/erhvervspulsen">Læs historierne med toplister, nye regnskaber og analyser</a></p>
    <details><summary>Hvad er talt med?</summary><p class="note"><b>Ny</b> betyder, at stiftelsesdatoen i CVR ligger i måneden. En virksomhed, der åbner igen, er ikke ny. <b>Lukket</b> betyder, at virksomheden er ophørt i CVR med en dato i måneden. Er den åbnet igen senere, er den stadig talt med.</p><p class="note">Alle virksomhedsformer er med, også holdingselskaber og foreninger. En ny virksomhed er ikke altid en ny forretning. Den kan være et nyt selskab i en gammel. Sted og branche er dem, der står i CVR i dag. Mangler kommunen, tæller den kun i hele Danmark. Grønland er ikke med.</p><p class="note">De seneste måneder kan stige lidt endnu, for nogle bliver først skrevet ind i CVR senere. Kilde: CVR hos Erhvervsstyrelsen. Talt op ${esc(dato(P.dato))}.</p></details>`;
  document.title = `Erhvervspulsen ${iOmr(o)} · Regnskabskompasset`; puLaes(n - 1); if (puAaben) for (const D of S.querySelectorAll(".pusd")) if ([o, D.dataset.s, D.dataset.k, D.dataset.g || ""].join() === puAaben) D.open = true; if (paNu) paLaes(paNu.l.length - 1);
}
$("puside").addEventListener("change", e => { if (e.target.id === "puSted"){ history.replaceState(null, "", "#puls/" + encodeURIComponent(e.target.value)); visPuls(e.target.value).then(() => $("puSted")?.focus()); } });
$("puside").addEventListener("pointermove", puPeg); $("puside").addEventListener("pointerdown", puPeg);
function puPeg(e){
  const s = e.target.closest?.("#puKurve"); if (!s) return; const r = s.getBoundingClientRect(), n = puNu.mdr.length - 1, i = Math.max(0, Math.min(n - 1, Math.round((e.clientX - r.left) / r.width * (n - 1)))), X = i * 640 / (n - 1);
  const l = $("puStreg"); l.setAttribute("x1", X); l.setAttribute("x2", X); l.setAttribute("visibility", "visible"); puLaes(i);
}
