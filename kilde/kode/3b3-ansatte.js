/* Ansatte på arbejdspladserne, en del af Erhvervspulsen (beskaeftigelse.json fra dealradar/beskaeftigelse.py). Et tal pr. måned for hvert område.
   Ændringen er de tre nyeste måneder mod de samme tre måneder året før, så sæson ikke forstyrrer. */
const paSnit = (l, k) => (l[k] + l[k - 1] + l[k - 2]) / 3, paVaekst = l => { const n = l.length - 1, foer = paSnit(l, n - 12); return foer ? 100 * (paSnit(l, n) / foer - 1) : null; };
const paPct = v => v == null ? "–" : Math.abs(v) < .05 ? "0 %" : `${v > 0 ? "+" : "−"}${Math.abs(v).toLocaleString("da-DK", {minimumFractionDigits:1, maximumFractionDigits:1})} %`;
function paKurve(l, mdr){
  const n = l.length, B = 640, H = innerWidth <= 480 ? 300 : 190, t = 22, b = 26, hoej = Math.max(...l), lav = Math.min(...l), luft = (hoej - lav || 1) * .08, px = i => (i * B / (n - 1)).toFixed(1), py = v => (t + (H - t - b) * (1 - (v - lav + luft) / (hoej - lav + 2 * luft || 1))).toFixed(1);
  return `<svg class="pukurve" id="paKurve" viewBox="0 0 ${B} ${H}" role="img" aria-label="Ansatte måned for måned, fra ${fmt(lav)} til ${fmt(hoej)}. Tallene står i tabellen nedenfor."><line class="pug" x1="0" x2="${B}" y1="${py(hoej)}" y2="${py(hoej)}"/><line class="pug" x1="0" x2="${B}" y1="${py(lav)}" y2="${py(lav)}"/>
    ${mdr.map((m, i) => m.endsWith("-01") ? `<text x="${px(i)}" y="${H - 6}"${i > n - 4 ? ' text-anchor="end"' : ""}>${m.slice(0, 4)}</text>` : "").join("")}<path class="pun" d="${l.map((v, i) => `${i ? "L" : "M"}${px(i)} ${py(v)}`).join("")}"/><text class="put" x="0" y="${py(hoej) - 5}">${fmt(hoej)}</text><text class="put" x="0" y="${py(lav) - 5}">${fmt(lav)}</text><line id="paStreg" class="pus" y1="${t}" y2="${H - b}" visibility="hidden"/></svg>`;
}
let paNu = null;
const paLaes = i => { $("paLaes").textContent = `${puStort(puMd(paNu.mdr[i]))}: ${fmt(paNu.l[i])} ansatte`; };
function paPeg(e){
  const s = e.target.closest?.("#paKurve"); if (!s || !paNu) return; const r = s.getBoundingClientRect(), n = paNu.l.length, i = Math.max(0, Math.min(n - 1, Math.round((e.clientX - r.left) / r.width * (n - 1)))), X = i * 640 / (n - 1), l = $("paStreg");
  l.setAttribute("x1", X); l.setAttribute("x2", X); l.setAttribute("visibility", "visible"); paLaes(i);
}
function puAnsatte(A, o, iReg){
  const l = A?.o?.[o], n = (A?.mdr?.length || 0) - 1; paNu = null; if (!l || n < 15 || l.length !== n + 1) return ""; paNu = {l, mdr:A.mdr};
  const v = paVaekst(l), forskel = Math.round(paSnit(l, n) - paSnit(l, n - 12)), md = i => puMd(A.mdr[i]), kom = Object.entries(A.o).filter(([k]) => k.startsWith("k-") && OMR[k]).map(([k, x]) => [k, paVaekst(x), x[n]]).filter(x => x[1] != null).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "da")), nr = kom.findIndex(k => k[0] === o) + 1;
  const vis = o === "dk" ? kom : o.startsWith("r-") && iReg.size ? kom.filter(k => iReg.has(k[0])) : [], m = Math.min(5, vis.length >> 1), li = x => `<ol class="puk">${x.map(([k, p, a]) => `<li><a href="#puls/${encodeURIComponent(k)}">${esc(OMR[k])}</a><span>${paPct(p)}<small>${fmt(a)} ansatte</small></span></li>`).join("")}</ol>`;
  const br = Object.entries(A.b?.[o] || {}).map(([k, [nu, foer]]) => [HOVED.find(h => h[0] === k)?.[1], nu, 100 * (nu / foer - 1)]).filter(x => x[0]).sort((a, b) => b[1] - a[1]);
  return `<section id="puAnsatte"><div class="boks"><h3 class="bover">Ansatte på arbejdspladserne</h3><p class="brudv"><b>${fmt(l[n])}</b> ansatte ${iOmr(o)} i ${esc(md(n))}.</p>
    <p><b>${paPct(v)}</b> mod året før. ${Math.abs(forskel) < 1 ? "Det er det samme antal." : `Det er cirka ${fmt(Math.abs(forskel))} ${forskel > 0 ? "flere" : "færre"}.`}${nr ? ` <b>Nr. ${nr} af ${kom.length}</b> kommuner.` : ""}</p><p id="paLaes" aria-live="polite"></p>${paKurve(l, A.mdr)}
    <p class="note">Kurven starter ikke ved nul, så små udsving ser store ud. Ændringen er gennemsnittet af ${esc(md(n - 2).split(" ")[0])}, ${esc(md(n - 1).split(" ")[0])} og ${esc(md(n).split(" ")[0])} mod de samme måneder året før.</p>
    <details><summary>Se tallene i en tabel</summary><table class="aet"><thead><tr><th scope="col">Måned</th><th scope="col">Ansatte</th></tr></thead><tbody>${l.map((x, i) => `<tr><th scope="row">${puStort(md(i))}</th><td>${fmt(x)}</td></tr>`).reverse().join("")}</tbody></table></details></div>
    ${m ? `<h3>Kommuner med størst ændring i ansatte</h3><div class="brto"><section class="boks"><h4>Mest op</h4>${li(vis.slice(0, m))}</section><section class="boks"><h4>Mest ned</h4>${li(vis.slice(-m).reverse())}</section></div>` : ""}
    ${br.length ? `<div class="boks"><h3 class="bover">Her arbejder folk ${iOmr(o)}</h3><table class="aet"><thead><tr><th scope="col">Branche</th><th scope="col">Ansatte</th><th scope="col">Mod året før</th></tr></thead><tbody>${br.slice(0, 12).map(([navn, a, p]) => `<tr><th scope="row">${esc(navn)}</th><td>${fmt(a)}</td><td>${paPct(p)}</td></tr>`).join("")}</tbody></table><p class="note">De største brancher med mindst 200 ansatte.</p></div>` : ""}
    <details><summary>Hvordan er ansatte talt?</summary><p class="note">Ansatte tæller i den kommune, hvor arbejdspladsen ligger, og ikke ved firmaets hovedkontor. Det offentlige er også med. Har en person to job, tæller personen to gange. Tallet siger ikke, hvor folk bor.</p><p class="note">Lukkede arbejdspladser er med i de måneder, de var åbne. Sted og branche er dem, der står i CVR i dag. Flytter et stort firma sine ansatte til et nyt arbejdssted i CVR, kan en kommune stige eller falde, uden at job er kommet til eller forsvundet. Den nyeste måned kan ændre sig lidt endnu. Kilde: CVR hos Erhvervsstyrelsen. Talt op ${esc(dato(A.dato))}.</p></details></section>`;
}
$("puside").addEventListener("pointermove", paPeg); $("puside").addEventListener("pointerdown", paPeg);
