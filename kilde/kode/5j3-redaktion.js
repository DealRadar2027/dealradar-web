/* Marketingkompasset, del 2: nøgletal for en periode, kladder til godkendelse, kalender, forbedringer, AI-tjenester, de andre og ugens rapport.
   Alt ligger i tabeller, kun ejeren kan læse. Findes de ikke endnu, står der "Ikke tilgængeligt". Siden godkender aldrig noget selv. */
const MKSTATUS = {ide:"Idé", kladde:"Kladde", venter:"Afventer godkendelse", godkendt:"Godkendt", planlagt:"Planlagt", publiceret:"Publiceret", evalueret:"Evalueret", afvist:"Nej tak"}, MKKANAL = {facebook:"Facebook", instagram:"Instagram", linkedin:"LinkedIn"};
const MKSPOERG = ["Hvor finder jeg danske virksomheders regnskaber gratis?", "Hvordan undersøger jeg en dansk virksomheds økonomi?", "Hvor finder jeg oplysninger om danske virksomheder?", "Hvilke alternativer findes der til Proff?", "Hvordan analyserer jeg en virksomheds soliditet?", "Hvor finder jeg danske brancheanalyser?", "Hvad er en god soliditetsgrad?", "Hvor mange virksomheder går konkurs i Danmark?"], MKAI = ["ChatGPT", "Gemini", "Perplexity", "Copilot", "Google AI"];
let mkPer = 30, mkD = null;
const mkIdag = () => new Date().toLocaleDateString("sv", {timeZone:"Europe/Copenhagen"}), mkPlus = (d, n) => new Date(Date.parse(d + "T12:00Z") + n * 864e5).toISOString().slice(0, 10);
const mkUrl = u => /^https?:\/\//.test(u || "") ? u : "";
async function mkHent(){
  const [indhold, obs, brugere] = await Promise.all([min("marketing_indhold?select=id,slags,emne,titel,status,plan,aftryk,lavet,data&status=neq.erstattet&order=lavet.desc&limit=60"), min("marketing_observation?select=id,dato,slags,emne,kilde,tekst,data&slags=neq.google&order=dato.desc,id.desc&limit=200"), min("rpc/marketing_brugere", "POST", {})].map(x => x.catch(() => null)));
  return {indhold:Array.isArray(indhold) ? indhold : null, obs:Array.isArray(obs) ? obs : null, brugere:brugere?.nye ? brugere : null};
}
// Et tal for en periode. Dækker målingen ikke hele perioden, er tallet ikke tilgængeligt
function mkPeriode(dage, fra, n, spring = 0, til = mkIdag()){
  const slut = mkPlus(til, -spring), start = mkPlus(slut, 1 - n); if (!fra || start < fra) return null;
  return dage.reduce((s, [d, v]) => s + (d >= start && d <= slut ? v : 0), 0);
}
// Er målingen yngre end perioden, viser vi det, der er talt, og skriver fra hvornår
const mkDel = (dage, fra, til = mkIdag()) => fra && dage.length ? [dage.reduce((s, [d, v]) => s + (d <= til ? v : 0), 0), null, "Kun talt siden " + esc(dato(fra))] : [null];
function mkTavle(d, besoeg, br, n){
  const i = [7, 30, 90].indexOf(n), s = d.soeg, kk = s?.dage?.length ? k => [mkPeriode(s.dage.map(x => [x[0], x[k]]), s.fra, Math.min(n, 28), 0, s.til), mkPeriode(s.dage.map(x => [x[0], x[k]]), s.fra, n, n, s.til)] : () => [null, null], hel = l => l[0] != null, hg = d.google?.soeg?.fra ? k => [d.google[k], null, `${esc(dato(d.google.soeg.fra))} til ${esc(dato(d.google.soeg.til))}, aflæst i hånden`] : () => [null], gd = k => { if (!s) return hg(k === 1 ? "klik" : "visninger"); const t = n === 90 ? [null, null] : kk(k); return hel(t) ? [...t, n === 30 ? "28 dage" : ""] : s?.dage?.length && s.dage[0][0] > mkPlus(s.til, 1 - n) ? mkDel(s.dage.map(x => [x[0], x[k]]), s.dage[0][0], s.til) : [null]; }, gk = gd(1), gv = gd(2);
  const b0 = besoeg?.fra ? [mkPeriode(besoeg.dage, besoeg.fra, n), mkPeriode(besoeg.dage, besoeg.fra, n, n)] : [null, null], b = hel(b0) || !besoeg?.fra ? b0 : mkDel(besoeg.dage, besoeg.fra), sendt = n === 30 && d.buffer ? Object.values(d.buffer.kanaler).reduce((x, k) => x + k.sendt, 0) : null;
  const felt = (navn, [nu, foer = null, n2 = ""], note = n2) => `<div><b>${mkTal(nu)}</b><span>${navn}${nu != null && foer != null ? `<br>Perioden før: ${fmt(foer)}` : ""}${note ? `<br>${note}` : ""}</span></div>`;
  const B = k => br ? br[k][i] : null;
  return `<div class="mkper" role="group" aria-label="Periode">${[7, 30, 90].map(x => `<button type="button" class="ghost" data-per="${x}" aria-pressed="${x === n}">${x} dage</button>`).join("")}</div><div class="dkg">
    ${felt("sidevisninger", b)}${felt("klik fra Google", gk)}${felt("visninger i Google", gv)}${felt("nye brugere", br ? [br.nye[i], br.nye_foer[i]] : [null])}${felt("aktive brugere", [B("aktive")])}${felt("kommet igen", [B("igen")])}${felt("brugere i alt", [br?.ialt ?? null])}${felt("bruger Watchlist", [br?.foelger ?? null])}${felt("opslag sendt", [sendt], n === 30 ? "" : "måles kun for 30 dage")}</div>
    ${s ? "" : `<p class="note">Google-tallene følger ikke 7, 30 og 90 dage endnu. Det gør de, når du lægger en fil ind fra Google. <button type="button" class="link" data-gaa="mkGfil">Læg filen ind</button></p>`}<p class="note">Aktive er brugere, der har logget ind i perioden. Vi gemmer kun det seneste login, så tallet kan være højere. Vi viser kun antal og aldrig, hvem det er.</p>`;
}
const mkMaerke = s => `<span class="mkst mk-${esc(s)}">${esc(MKSTATUS[s] || s)}</span>`;
function mkCelle(x){ if (typeof x !== "object" || !x) return esc(x); return esc(x.t); }
function mkSoejler(p, enhed, dec){ const top = enhed === "%" ? 100 : Math.max(1, ...p.map(x => Math.abs(x[1]))); return `<div class="mksj">${p.map(([n, v, t]) => `<p><span>${esc(n)}</span><i><b style="width:${Math.max(1, 100 * Math.abs(v) / top)}%"></b></i><span>${esc(t ?? v.toLocaleString("da-DK", {maximumFractionDigits:dec}) + " " + enhed)}</span></p>`).join("")}</div>`; }
function mkArtikel(a){
  return `<p>${esc(a.ind)}</p>${a.dele.map(d => `<h5>${esc(d.h)}</h5>${d.graf ? mkSoejler(d.graf.p, d.graf.enhed, d.graf.dec) : ""}${(d.p || []).map(p => `<p>${esc(p)}</p>`).join("")}${d.tabel ? mkTabel(d.tabel.hoved.map(esc), d.tabel.r.map(r => r.map(mkCelle))) : ""}`).join("")}
    <h5>Metode og grænser</h5><ul>${[...a.metode, ...a.graenser].map(x => `<li>${esc(x)}</li>`).join("")}</ul><p class="note">${esc(a.kilde)} Titel i Google: ${esc(a.seo)}. Beskrivelse: ${esc(a.meta)}</p>${a.kontrol ? `<p><b>${fmt(a.kontrol.tal)} tal er regnet ud to gange med samme svar.</b></p>` : ""}`;
}
function mkOpslag(o){
  return `${mkSoejler(o.billede.raekker, o.billede.raekker.some(r => /%/.test(r[2])) ? "%" : "", 1)}<p class="note">${esc(o.billede.note)} ${esc(o.billede.kilde)}. Tallene kommer på et billede i vores design.</p>${Object.entries(o.tekster).map(([k, t]) => `<h5>${esc(MKKANAL[k] || k)}</h5><p class="mktekst">${esc(t.replace(/\?utm_\S+/, ""))}</p>`).join("")}<p class="note">Linket får et mærke med kanal og dag, så vi kan tælle besøgene.</p>`;
}
// "Godkend alle": artiklerne på én gang og opslagene én ad gangen, hver anden dag fra om tre dage. Dage, der er taget, bliver sprunget over
function mkAllePlan(l){
  const v = l.filter(x => ["kladde", "venter"].includes(x.status)), taget = new Set(l.filter(x => x.plan && ["godkendt", "planlagt"].includes(x.status)).map(x => x.plan)); let d = mkPlus(mkIdag(), 3);
  return v.sort((a, b) => a.slags === b.slags ? 0 : a.slags === "artikel" ? -1 : 1).map(x => { if (x.slags !== "opslag") return [x, null]; while (taget.has(d)) d = mkPlus(d, 1); const p = d; taget.add(p); d = mkPlus(d, 2); return [x, p]; }).filter(x => !x[1] || x[1] <= mkPlus(mkIdag(), 60));
}
function mkAlle(l){
  const p = mkAllePlan(l), a = p.filter(x => !x[1]), o = p.filter(x => x[1]); if (p.length < 2) return "";
  const ting = [a.length ? (a.length === 1 ? "1 artikel" : a.length + " artikler") : "", o.length ? o.length + " opslag" : ""].filter(Boolean).join(" og ");
  return `<div class="mkalle"><button type="button" class="btn" id="mkAlle" aria-expanded="false" aria-controls="mkAlleJa">Godkend alle (${p.length})</button><div id="mkAlleJa" hidden><p><b>Vil du godkende ${ting}?</b></p>${a.length ? "<p>Artiklerne kommer på hjemmesiden næste morgen.</p>" : ""}${o.length ? `<p>Opslagene får hver sin dag:</p><ul class="gv">${o.map(([x, d]) => `<li>${esc(dato(d))}: ${esc(x.titel)}</li>`).join("")}</ul>${mkD?.opslag_til ? "" : "<p>De bliver ikke sendt endnu. Afsendelsen er slået fra.</p>"}` : ""}<p class="mkkn"><button type="button" class="btn" id="mkAlleGo">Ja, godkend alle</button><button type="button" class="ghost" id="mkAlleNej">Fortryd</button></p></div></div>`;
}
function mkGodkend(l){
  if (!l) return `<p>Ikke tilgængeligt. Kladderne er ikke slået til endnu.</p>`;
  const k = l.filter(x => ["ide", "kladde", "venter"].includes(x.status)), ja = l.filter(x => ["godkendt", "publiceret"].includes(x.status));
  const en = x => `<details class="mkk" data-id="${esc(x.id)}"><summary><span>${esc(x.slags === "opslag" ? "Opslag: " : "Artikel: ")}${esc(x.titel)}</span> ${mkMaerke(x.status)}</summary><div>${x.slags === "opslag" ? mkOpslag(x.data) : mkArtikel(x.data)}
    ${x.slags === "opslag" ? `<label>Hvilken dag skal det ud?<input type="date" min="${mkPlus(mkIdag(), 1)}" max="${mkPlus(mkIdag(), 60)}" value="${mkPlus(mkIdag(), 3)}"></label>` : ""}
    <p class="mkkn"><button type="button" class="btn" data-til="godkendt">Godkend</button>${x.status !== "venter" ? '<button type="button" class="ghost" data-til="venter">Vent</button>' : ""}${x.status === "kladde" ? '<button type="button" class="ghost" data-til="ide">Gem som idé</button>' : ""}<button type="button" class="ghost" data-til="afvist">Nej tak</button></p><p role="status" class="note"></p></div></details>`;
  return `${mkAlle(l)}<p role="status" class="mkgod" id="mkAlleS"></p>${k.length ? k.map(en).join("") : '<p>Der er ikke noget at godkende lige nu.</p>'}<p class="note">En artikel kommer på hjemmesiden næste morgen, når du har godkendt den. Et opslag bliver lagt i Buffer til den dag, du vælger${mkD?.opslag_til ? "" : ". Afsendelsen af de her opslag er slået fra, så der bliver ikke sendt noget endnu"}.</p>
    ${ja.length ? `<h4>Godkendt</h4>${ja.map(x => `<div class="mkrk" data-id="${esc(x.id)}"><span>${esc(x.titel)} ${mkMaerke(x.status)}</span>${x.slags === "artikel" || x.status === "godkendt" ? '<button type="button" class="ghost" data-til="afvist">Træk tilbage</button>' : ""}${x.status === "publiceret" ? '<button type="button" class="ghost" data-til="evalueret">Evalueret</button>' : ""}<p role="status" class="note"></p></div>`).join("")}` : ""}`;
}
function mkKalender(l, kommer){
  const r = [...(kommer || []).map(([t, k, x]) => { const d = new Date(t); return [d.toLocaleDateString("sv", {timeZone:"Europe/Copenhagen"}), d.toLocaleTimeString("da-DK", {timeZone:"Europe/Copenhagen", hour:"2-digit", minute:"2-digit"}), x, MKKANAL[k] || k, "planlagt"]; }),
    ...(l || []).filter(x => x.plan && ["godkendt", "planlagt"].includes(x.status)).map(x => [x.plan, x.data.tid || "", x.titel, "Alle tre", x.status])], saml = new Map();
  for (const [d, t, x, k, s] of r.sort((a, b) => a[0] + a[1] < b[0] + b[1] ? -1 : 1)){ const n = d + t + s, g = saml.get(n); g ? g[3].push(k) : saml.set(n, [d, t, x, [k], s]); }
  const uden = (l || []).filter(x => !x.plan && !["afvist"].includes(x.status));
  return `${saml.size ? mkTabel(["Dag", "Opslag", "Hvor", "Status"], [...saml.values()].map(([d, t, x, k, s]) => [`${esc(dato(d))}<br><span class="note">${esc(t)}</span>`, `<span class="mkb1">${esc(x)}</span>`, esc(k.length === 3 ? "Alle tre" : k.join(", ")), mkMaerke(s)])) : "<p>Der er ingen planlagte opslag at vise.</p>"}
    ${uden.length ? `<h4>Uden dag</h4><ul class="gv">${uden.map(x => `<li>${esc(x.slags === "opslag" ? "Opslag" : "Artikel")}: ${esc(x.titel)} ${mkMaerke(x.status)}</li>`).join("")}</ul>` : ""}<p class="note">Opslagene i Buffer er dem, der lå der, da rapporten blev lavet.</p>`;
}
function mkForbedring(d){
  const l = d.forbedringer; if (!l) return d.forslag?.length ? `<ol class="gv">${d.forslag.map(x => `<li>${esc(x)}</li>`).join("")}</ol>` : "<p>Der er ikke noget, du skal gøre.</p>";
  const o = ["", "lille", "middel", "stor"];
  return l.length ? `<ol class="gv mkf">${l.map(x => `<li data-f="${esc(x.id)}"><b>${esc(x.hvad)}</b><br>${esc(x.set)} ${esc(x.hvorfor)}${x.klar ? `<br><b>Klar til dig:</b> ${esc(x.klar)}` : ""}<br><span class="note">Forventet effekt: ${o[x.effekt] || "ukendt"}. Arbejde: ${({1:"lidt", 2:"noget", 3:"meget"})[x.arbejde] || "ukendt"}. ${x.hvem === "dig" ? "Det skal du gøre." : "Det kan Claude gøre."}</span><br><button type="button" class="link" data-svar="gjort">Gjort</button> &nbsp; <button type="button" class="link" data-svar="nej">Nej tak</button></li>`).join("")}</ol><p class="note">Forslagene kommer fra faste regler. Effekten er et skøn og ikke et løfte.</p>` : "<p>Der er ikke noget, du skal gøre.</p>";
}
function mkSoeg(s){
  return `<h4>Søgeord og sider</h4>${s ? `<p class="note">${esc(s.kilde)}, ${esc(dato(s.fra))} til ${esc(dato(s.til))}.</p>${mkTabel(["Søgeord", "Vist", "Klik", "Plads"], s.soegeord.slice(0, 15).map(([o, k, v, p]) => [esc(o), fmt(v), fmt(k), esc(p.toLocaleString("da-DK"))]))}<h4>Sider, der bliver vist mest</h4>${mkTabel(["Side", "Vist", "Klik", "Plads"], s.sider.slice(0, 10).map(([u, k, v, p]) => [esc(u.replace(/^https?:\/\/[^/]+/, "") || "/"), fmt(v), fmt(k), esc(p.toLocaleString("da-DK"))]))}` : "<p>Ikke tilgængeligt endnu.</p>"}
    <label>Læg en fil ind fra Google Search Console (Effektivitet, Eksportér, Excel)<input type="file" accept=".xlsx" id="mkGfil"></label><p role="status" class="note" id="mkGsvar"></p>`;
}
function mkFart(f){ return `<h4>Hastighed på telefonen</h4>${f ? `<p>Google giver forsiden ${fmt(f.point.performance)} af 100 for fart. Det største på siden er fremme efter ${esc(f.lcp.toLocaleString("da-DK"))} sekunder.</p>` : "<p>Ikke tilgængeligt. Det kræver en gratis nøgle fra Google.</p>"}`; }
function mkGeo(obs){
  const l = (obs || []).filter(x => x.slags === "ai"), sidst = new Map(); for (const x of l){ const n = x.emne + "|" + x.data.tjeneste; if (!sidst.has(n)) sidst.set(n, x); }
  return `<p>Spørg AI-tjenesterne selv, og skriv svaret her. Vi kan ikke måle det automatisk uden at betale. Tryk på "Ikke prøvet" for at skrive et svar.</p><p class="note">Nævner den os kun, fordi den kender dig, så svar nej. Brug helst en midlertidig chat, så den ikke kender dig.</p>${obs ? `<div class="mkai">${mkTabel(["Spørgsmål", ...MKAI], MKSPOERG.map(q => [esc(q), ...MKAI.map(a => { const x = sidst.get(q + "|" + a); return x ? `${x.data.naevnt ? "<b>Nævnt</b>" : "Ikke nævnt"}<br><span class="note">${esc(dato(x.dato))}</span>` : `<button type="button" class="link mkpr" data-q="${esc(q)}" data-a="${esc(a)}" aria-label="Skriv svar fra ${esc(a)}: ${esc(q)}">Ikke prøvet</button>`; })]))}</div>` : "<p>Ikke tilgængeligt. Den er ikke slået til endnu.</p>"}
    ${obs ? `<form id="mkAi"><label>Spørgsmål<select name="q">${MKSPOERG.map(q => `<option>${esc(q)}</option>`).join("")}</select></label><label>Tjeneste<select name="a">${MKAI.map(a => `<option>${esc(a)}</option>`).join("")}</select></label><label>Blev vi nævnt?<select name="n"><option value="">Vælg</option><option value="1">Ja</option><option value="0">Nej</option></select></label><label>Hvem blev nævnt? (kan springes over)<input name="t" maxlength="300"></label><button class="btn">Gem svaret</button><p role="status" class="note"></p></form>` : ""}
    <p class="note">Det er dine egne prøver. En anden kan få et andet svar, og det siger ikke noget om i morgen.</p>`;
}
function mkObs(obs, slags){
  const l = (obs || []).filter(x => x.slags === slags).slice(0, 15), S = {trussel:"Trussel", mulighed:"Mulighed", uklart:"Uklart"}, v = x => x == null ? "Ikke tilgængeligt" : Array.isArray(x) ? x.map(fmt).join(", ") : typeof x === "number" ? fmt(x) : esc(x);
  return l.length ? `<ul class="gv">${l.map(x => `<li><b>${esc(x.emne)}</b> <span class="note">${esc(dato(x.data.dato || x.dato))}</span>${x.data.hvad ? `<br>${esc(x.data.hvad)}<br><span class="note">Før: ${v(x.data.foer)}<br>Nu: ${v(x.data.nu)}</span><br>${esc(S[x.data.slags] || "Uklart")}. ${esc(x.data.hvorfor)} ${esc(x.data.laere)} ${esc(x.data.goer)} Forventet effekt: ${esc(x.data.effekt)}.` : ""}${x.data.slags && !x.data.hvad ? `<br>${esc(S[x.data.slags] || "")}` : ""}${x.tekst ? `<br>${esc(x.tekst.slice(0, 1500))}` : ""}${mkUrl(x.kilde) ? `<br><a href="${esc(mkUrl(x.kilde))}" rel="noopener noreferrer nofollow" target="_blank">Kilde</a>` : ""}</li>`).join("")}</ul>` : "";
}
function mkAndre(obs){
  if (!obs) return "";
  return `<h4>Det har ændret sig</h4>${mkObs(obs, "konkurrent") || "<p>Vi har ikke set nogen ændringer endnu.</p>"}<p class="note">Vurderingen er lavet af faste regler. Den er en hjælp og ikke en analyse.</p>
    <details><summary>Skriv selv noget ned om en af de andre</summary><form id="mkKo"><label>Hvem?<input name="e" maxlength="100" required></label><label>Hvad har de gjort?<textarea name="t" maxlength="2000" required></textarea></label><label>Hvad er det for os?<select name="s"><option value="uklart">Ved ikke</option><option value="mulighed">En mulighed</option><option value="trussel">En trussel</option></select></label><label>Link (kan springes over)<input name="k" type="url" maxlength="500"></label><button class="btn">Gem</button><p role="status" class="note"></p></form></details>
    <details><summary>Læg en rapport ind fra ChatGPT</summary><form id="mkCh"><label>Sæt hele rapporten ind<textarea name="t" maxlength="20000" rows="8" required></textarea></label><button class="btn">Gem rapporten</button><p role="status" class="note"></p></form></details>
    ${obs.filter(x => x.slags === "chatgpt").slice(0, 5).map(x => `<details><summary>ChatGPT, ${esc(dato(x.dato))}</summary><p class="mktekst">${esc(x.tekst)}</p></details>`).join("")}`;
}
const mkOmtale = (d, obs) => `${d.omtale == null ? `<p>Ikke tilgængeligt. ${d.mangler?.omtale ? "Kilden svarede ikke, da rapporten blev lavet." : "Den er ikke slået til endnu."}</p>` : ""}${mkObs(obs, "omtale") || (d.omtale ? "<p>Vi har ikke fundet nogen nye sider, der nævner os.</p>" : "")}<p class="note">Vi leder i åbne kilder. Ikke alt bliver fundet.</p>`;
const mkMail = d => d.mail ? `<details><summary>${esc(d.mail.emne)}</summary><p class="mktekst">${esc(d.mail.tekst)}</p></details><p class="note">${d.mail_til ? "Den bliver også sendt som mail." : "Den bliver kun vist her. Mail er slået fra, til du siger ja."}</p>` : "<p>Ikke tilgængeligt. Rapporten kommer med næste udgave.</p>";
// Googles fil bliver læst her i browseren. Arkene bliver kendt på indholdet, så dansk og engelsk virker begge
async function mkGoogleFil(f){
  if (!/\.xlsx$/i.test(f.name) || f.size > 5e6) throw new Error("Det skal være Excel-filen fra Google.");
  const z = await udpak(await f.arrayBuffer()), ren = s => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");
  const S = [...(z["xl/sharedStrings.xml"] || "").matchAll(/<si>([\s\S]*?)<\/si>/g)].map(m => ren([...m[1].matchAll(/<t[^>]*>([^<]*)<\/t>/g)].map(x => x[1]).join("")));
  const ark = Object.entries(z).filter(([n]) => /worksheets/.test(n)).sort((a, b) => a[0] < b[0] ? -1 : 1).map(([, x]) => [...x.matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)].map(r => [...r[1].matchAll(/<c\b([^>]*)>(?:<v>([^<]*)<\/v>)?/g)].map(c => /\bt="s"/.test(c[1]) ? S[+c[2]] : c[2] == null ? null : +c[2])));
  const tal = r => r.slice(1).filter(x => typeof x[1] === "number" && typeof x[2] === "number" && typeof x[0] === "string").map(x => [x[0], Math.round(x[1]), Math.round(x[2]), typeof x[4] === "number" ? Math.round(x[4] * 10) / 10 : null]);
  const ord = ark.find(a => /forespørgs|queries|query/i.test(a[0]?.[0] || "") && a[0].length >= 5), sider = ark.find(a => /^https?:/.test(a[1]?.[0] || "") && a[0].length >= 5), dage = ark.find(a => /^\d{4}-\d\d-\d\d$/.test(a[1]?.[0] || ""));
  if (!ord || !sider || !dage) throw new Error("Filen passer ikke. Vælg Effektivitet på søgeresultater i Google, og tryk på Eksportér.");
  const D = tal(dage).sort((a, b) => a[0] < b[0] ? -1 : 1), vis = D.reduce((s, x) => s + x[2], 0), top = l => l.filter(x => x[3] != null).sort((a, b) => b[2] - a[2]).slice(0, 120);
  return {fra:D[0][0], til:D.at(-1)[0], klik:D.reduce((s, x) => s + x[1], 0), visninger:vis, placering:vis ? Math.round(10 * D.reduce((s, x) => s + (x[3] || 0) * x[2], 0) / vis) / 10 : null, dage:D.map(x => x.slice(0, 3)).slice(-100), soegeord:top(tal(ord)), sider:top(tal(sider)), kilde:"Fil fra Google Search Console"};
}
function mkKnapper(P, tegn){
  const gem = (slags, emne, kilde, tekst, data) => min("rpc/observation_gem", "POST", {p_slags:slags, p_emne:emne, p_kilde:kilde, p_tekst:tekst, p_data:data});
  for (const b of P.querySelectorAll("[data-per]")) b.onclick = () => { mkPer = +b.dataset.per; tegn(); $("marketing").querySelector(`[data-per="${mkPer}"]`).focus(); };
  for (const b of P.querySelectorAll("[data-til]")) b.onclick = async () => {
    const k = b.closest("[data-id]"), x = mkD.indhold.find(y => y.id === k.dataset.id), s = k.querySelector("[role=status]"), plan = k.querySelector("input[type=date]")?.value || null; if (!x) return;
    if (x.slags === "opslag" && b.dataset.til === "godkendt" && (!plan || plan <= mkIdag() || plan > mkPlus(mkIdag(), 60))){ s.textContent = "Vælg en dag fra i morgen og højst 60 dage frem."; return; }
    for (const y of k.querySelectorAll("button")) y.disabled = true; s.textContent = "Gemmer…";
    try { x.status = await min("rpc/indhold_beslut", "POST", {p_id:x.id, p_status:b.dataset.til, p_aftryk:x.aftryk, p_plan:b.dataset.til === "godkendt" ? plan : null}); if (b.dataset.til === "godkendt") x.plan = plan; tegn(); }
    catch { for (const y of k.querySelectorAll("button")) y.disabled = false; s.textContent = "Det blev ikke gemt. Åbn siden igen, og prøv en gang til. Måske er der kommet en ny udgave."; }
  };
  const al = P.querySelector("#mkAlle"); if (al){
    const J = P.querySelector("#mkAlleJa"), vis = x => { J.hidden = !x; al.hidden = x; al.setAttribute("aria-expanded", x); (x ? P.querySelector("#mkAlleGo") : al).focus(); }, plan = mkAllePlan(mkD.indhold);
    al.onclick = () => vis(true); P.querySelector("#mkAlleNej").onclick = () => vis(false);
    P.querySelector("#mkAlleGo").onclick = async () => {
      for (const y of P.querySelectorAll(".mkalle button, .mkk button")) y.disabled = true; let ok = 0;
      for (const [x, d] of plan){ P.querySelector("#mkAlleS").textContent = `Godkender ${ok + 1} af ${plan.length}…`; try { x.status = await min("rpc/indhold_beslut", "POST", {p_id:x.id, p_status:"godkendt", p_aftryk:x.aftryk, p_plan:d}); if (d) x.plan = d; ok++; } catch { break; } }
      tegn(); $("mkAlleS").textContent = ok === plan.length ? `${ok} er godkendt.` : `${ok} af ${plan.length} er godkendt. Resten blev ikke gemt. Åbn siden igen, og prøv en gang til.`;
    };
  }
  for (const b of P.querySelectorAll("[data-svar]")) b.onclick = async () => { const l = b.closest("[data-f]"); b.disabled = true; try { await min("rpc/forslag_klaret", "POST", {p_forslag:l.dataset.f, p_svar:b.dataset.svar}); mkD.d.forbedringer = mkD.d.forbedringer.filter(x => x.id !== l.dataset.f); tegn(); } catch { b.disabled = false; b.textContent = "Ikke gemt. Prøv igen"; } };
  for (const b of P.querySelectorAll(".mkpr")) b.onclick = () => { const F = P.querySelector("#mkAi"); F.q.value = b.dataset.q; F.a.value = b.dataset.a; F.n.value = ""; F.scrollIntoView({block:"center"}); F.n.focus({preventScroll:true}); };
  const form = (id, f) => { const F = P.querySelector(id); if (!F) return; F.onsubmit = async e => { e.preventDefault(); const s = F.querySelector("[role=status]"), v = Object.fromEntries(new FormData(F)), fejl = f.tjek?.(v); if (fejl){ s.textContent = fejl; return; } F.querySelector("button").disabled = true; try { await gem(...f.til(v)); mkD.obs = (await mkHent()).obs; tegn(); } catch { s.textContent = "Det blev ikke gemt. Prøv igen."; F.querySelector("button").disabled = false; } }; };
  form("#mkAi", {tjek:v => v.n ? "" : "Vælg, om vi blev nævnt.", til:v => ["ai", v.q, "", "", {tjeneste:v.a, naevnt:v.n === "1", andre:v.t}]});
  form("#mkKo", {tjek:v => v.k && !mkUrl(v.k) ? "Linket skal begynde med https://" : "", til:v => ["konkurrent", v.e, v.k || "", v.t, {slags:v.s}]});
  form("#mkCh", {til:v => ["chatgpt", "Rapport fra ChatGPT", "", v.t, {}]});
  const G = P.querySelector("#mkGfil"); if (G) G.onchange = async () => { const s = P.querySelector("#mkGsvar"); if (!G.files[0]) return; s.textContent = "Læser filen…"; try { const x = await mkGoogleFil(G.files[0]); await gem("google", "Google Search Console", "", "", x); mkD.d.soeg = x; tegn(); $("mkGsvar").textContent = "Filen er gemt."; } catch (e){ s.textContent = /Det skal|Filen passer/.test(e.message) ? e.message : "Filen blev ikke gemt. Prøv igen."; } };
}
