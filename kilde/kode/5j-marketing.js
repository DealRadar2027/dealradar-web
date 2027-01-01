// Marketingkompasset (#marketing): ugens tal om Google, sociale medier og siden selv. Databasen giver kun rapporten til ejeren
const MKNAVN = {virksomhed:"Virksomheder", liste:"Branche i en kommune", kommune:"Kommuner", region:"Regioner", branche:"Brancher", ordbog:"Ordbog", skole:"Regnskabsskolen", erhvervspulsen:"Erhvervspulsen", analyse:"Analyser", presse:"Presse", virksomheder:"Hele Danmark"};
let mkNr = 0;
const mkTal = v => v == null ? '<span class="note">Ikke tilgængeligt</span>' : fmt(v);
function mkTabel(hoved, r){ return `<div class="rul"><table class="aet dkt"><thead><tr>${hoved.map(h => `<th scope="col">${h}</th>`).join("")}</tr></thead><tbody>${r.map(([a, ...x]) => `<tr><th scope="row">${a}</th>${x.map(v => `<td>${v}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`; }
async function visMarketing(){
  const P = $("marketing"), top = "<h2>Marketingkompasset</h2>", nr = ++mkNr;
  if (!login()){ P.innerHTML = `${top}<p>Log ind for at se siden.</p><p><a class="btn" href="#watchlist/konto">Log ind</a></p>`; return; }
  P.innerHTML = `${top}<p role="status">Henter…</p>`;
  let l; try{ l = await min("marketing_rapport?select=dato,data&order=dato.desc&limit=6"); }catch{ if (nr === mkNr) P.innerHTML = `${top}<p>Tallene kunne ikke hentes lige nu. Prøv igen om lidt.</p>`; return; }
  const [tal, dr, dk, mi, fe, ny] = l.length ? await Promise.all([min("rpc/besoeg_tal"), min("rpc/drift_tal"), hentTop("daekning"), min("rpc/drift_minutter"), min("rpc/fejl_tal"), mkHent()].map(x => x.catch(() => null))) : [];
  if (nr !== mkNr) return;
  if (!l.length){ P.innerHTML = `${top}<p>Der er ingen rapport at vise her.</p>`; return; }
  mkD = {d:l[0].data, indhold:ny?.indhold, obs:ny?.obs, opslag_til:l[0].data.opslag_til};
  const tegn = () => { const aabne = new Set([...P.querySelectorAll("details[open][data-id]")].map(x => x.dataset.id)), y = scrollY; mkTegn(P, l, {tal, dr, dk, mi, fe, br:ny?.brugere}, aabne); mkKnapper(P, tegn); scrollTo(0, y); };
  tegn();
}
function mkTegn(P, l, {tal, dr, dk, mi, fe, br}, aabne){
  const top = "<h2>Marketingkompasset</h2>";
  const {dato:nu, data:d} = l[0], g = d.google, s = d.sider?.slags, b = d.buffer, foer = l.find(x => new Date(nu) - new Date(x.dato) >= 27 * 864e5), fk = foer?.data.buffer?.kanaler;
  const faner = [], sek = (t, x) => { faner.push(t); return `<section class="mkb" id="mk-${faner.length}" tabindex="-1"><h3>${t}</h3>${x}</section>`; }, væk = n => `<p>Ikke tilgængeligt. ${esc(d.mangler?.[n] ? "Kilden kunne ikke læses, da rapporten blev lavet." : "Vi måler det ikke endnu.")}</p>`;
  const krop = `${sek("Overblik", mkTavle(d, tal, br, mkPer))}
    ${sek("Det kan du gøre nu", mkForbedring(d))}
    ${sek("Til godkendelse", mkGodkend(mkD.indhold))}
    ${sek("Kalender", mkKalender(mkD.indhold, b?.kommer))}
    ${sek("Google", g ? `<div class="dkg"><div><b>${mkTal(g.indekseret)}</b><span>sider er med i Google</span></div><div><b>${mkTal(g.ikke_indekseret)}</b><span>sider er fundet, men ikke med</span></div><div><b>${mkTal(g.visninger)}</b><span>visninger</span></div><div><b>${mkTal(g.klik)}</b><span>klik</span></div></div><p class="note">${esc(g.kilde)} den ${esc(dato(g.dato))}. ${g.soeg ? `Visninger og klik er fra ${esc(dato(g.soeg.fra))} til ${esc(dato(g.soeg.til))}, aflæst den ${esc(dato(g.soeg.aflaest))}. Vi blev vist på ${fmt(g.soeg.soegninger)} forskellige søgninger. Den gennemsnitlige placering var nummer ${fmt(g.soeg.placering)}.` : "Søgeord og landingssider er ikke tilgængelige endnu."}</p>` : væk("google")).replace("</section>", () => mkSoeg(d.soeg) + mkFart(d.fart) + "</section>")}
    ${sek("Sider, som Google må vise", s ? mkTabel(["Slags", "Sider", "Må vises", "Størrelse"], Object.entries(s).map(([k, x]) => [esc(MKNAVN[k] || k), mkTal(x.sider), mkTal(x.google), `${x.kb.toLocaleString("da-DK")} KB`])) + `<p class="note">${d.fejl_paa_siden == null ? "Adresserne kunne ikke tjekkes." : d.fejl_paa_siden.length ? `<b>Fejl:</b> ${d.fejl_paa_siden.map(esc).join(". ")}` : "De vigtigste adresser virker."}</p>` : væk("sider"))}
    ${sek("Sociale medier, 30 dage", b ? mkTabel(["Kanal", "Sendt", "I kø", "Fejl", "Reaktioner"], Object.entries(b.kanaler).map(([k, x]) => [esc({facebook:"Facebook", instagram:"Instagram", linkedin:"LinkedIn"}[k] || k) + (x.forbundet ? "" : " (ikke forbundet)"), mkTal(x.sendt) + (fk?.[k] ? ` <span class="note">(${fmt(fk[k].sendt)})</span>` : ""), mkTal(x.i_koe), mkTal(x.fejlet), x.engagement == null ? '<span class="note">Ikke målt</span>' : fmt(x.engagement)]))
      + (foer ? `<p class="note">I parentes: rapporten fra ${esc(dato(foer.dato))}.</p>` : "") + (b.fejl.length ? `<p><b>Fejl:</b> ${b.fejl.map(esc).join(". ")}</p>` : "") + (b.bedste.length ? `<h4>Bedste opslag</h4><ol class="gv">${b.bedste.map(x => `<li>${esc(x.tekst)} <span class="note">${esc(x.kanal)}, ${esc(dato(x.dag))}: ${fmt(x.engagement)}</span></li>`).join("")}</ol>` : "") + '<p class="note">Reaktioner er også kommentarer, delinger og klik. Følgere er ikke tilgængelige.</p>' : væk("buffer"))}
    ${sek("Sidevisninger", mkBesoeg(tal))}
    ${sek("AI-tjenester", mkGeo(mkD.obs))}
    ${sek("Omtale", mkOmtale(d, mkD.obs))}
    ${sek("De andre", `${mkAndre(mkD.obs)}<h4>Sådan ser deres forsider ud nu</h4><ul class="gv">${(d.andre || []).map(x => `<li><b>${esc(x.navn)}</b>: ${x.fejl ? "Kunne ikke læses." : `${esc(x.titel || "Ingen titel")}${x.beskrivelse ? `<br><span class="note">${esc(x.beskrivelse)}</span>` : ""}${x.priser?.length ? `<br>Beløb på deres prisside: ${x.priser.map(fmt).join(", ")} kr.` : ""}${x.aendret?.length ? `<br><b>Ændret siden sidst:</b> ${x.aendret.map(esc).join(", ")}` : ""}`}</li>`).join("")}</ul><p class="note">Kun overskrift, beskrivelse og de priser, de selv viser. Vi henter ikke deres data eller tekster. Dem, der ikke vil læses af robotter, lader vi være.</p>`)}
    ${sek("Ugens rapport", mkMail(d))}
    ${sek("Drift", mkDrift(dr, dk, mi, fe))}`;
  P.innerHTML = `${top}<p class="intro">Rapport fra ${esc(dato(nu))}. Den bliver lavet hver mandag. Kun du kan se den.</p><nav class="mknav" aria-label="Afsnit">${faner.map((t, i) => `<button type="button" class="ghost" data-gaa="mk-${i + 1}">${t}</button>`).join("")}</nav>${krop}`;
  for (const x of P.querySelectorAll("[data-gaa]")) x.onclick = () => { const m = $(x.dataset.gaa); m.scrollIntoView(); m.focus({preventScroll:true}); };
  for (const x of P.querySelectorAll("details[data-id]")) x.open = aabne.has(x.dataset.id);
}
// Sidevisninger, talt af t.js. Ikke unikke besøgende: den samme person kan tælle flere gange
const MKKILDE = {google:"Google", bing:"Bing", facebook:"Facebook", instagram:"Instagram", linkedin:"LinkedIn", anden:"Andre hjemmesider", direkte:"Direkte eller ukendt", intern:"Videre fra vores egne sider"};
function mkSide(sti, navn){
  const [, a, b] = sti.split("/"), t = navn || (b || "").replace(/-/g, " ").replace(/ae/g, "æ").replace(/oe/g, "ø").replace(/aa/g, "å");
  return `<a href="${esc(a === "virksomhed" ? "#" + b : sti)}">${esc(t.charAt(0).toUpperCase() + t.slice(1))}</a>${navn ? "" : ` <span class="note">${esc({kommune:"kommune", region:"region", branche:"branche", liste:"branche i en kommune", ordbog:"ordbog", skole:"skole", analyse:"analyse", erhvervspulsen:"Erhvervspulsen"}[a] || "")}</span>`}`;
}
function mkBesoeg(b){
  if (!b) return "<p>Ikke tilgængeligt. Tallene kunne ikke hentes.</p>";
  if (!b.fra) return "<p>Ikke tilgængeligt endnu. Der er ikke talt nogen visninger.</p>";
  const idag = new Date(new Date().toLocaleDateString("sv", {timeZone:"Europe/Copenhagen"})), d = new Map(b.dage), iso = n => new Date(idag - n * 864e5).toISOString().slice(0, 10), fra = b.fra;
  // Før tælleren startede, er der ingen tal. Det er noget andet end nul
  const sum = (n, spring = 0) => iso(n + spring - 1) < fra ? null : [...Array(n)].reduce((s, _, i) => s + (d.get(iso(i + spring)) || 0), 0);
  const dage = [...Array(30)].map((_, i) => [iso(29 - i), iso(29 - i) < fra ? null : d.get(iso(29 - i)) || 0]), top = Math.max(1, ...dage.map(x => x[1] || 0));
  const liste = (t, l, f) => `<h4>${t}</h4>${l.length ? `<ol class="gv">${l.map(f).join("")}</ol>` : '<p class="note">Ingen endnu.</p>'}`, md = b.maaneder.slice(-6), k = Object.entries(MKKILDE);
  const uge = b.uger.slice(-8);
  return `<div class="dkg"><div><b>${fmt(d.get(iso(0)) || 0)}</b><span>visninger i dag</span></div><div><b>${mkTal(sum(7))}</b><span>de sidste 7 dage</span></div><div><b>${mkTal(sum(30))}</b><span>de sidste 30 dage</span></div><div><b>${mkTal(sum(30, 30))}</b><span>de 30 dage før</span></div></div>
    <h4>Dag for dag</h4><div class="mkd" role="img" aria-label="Sidevisninger de sidste 30 dage. Flest på en dag: ${fmt(top)}">${dage.map(([x, n]) => `<i style="height:${n == null ? 0 : Math.max(2, 100 * n / top)}%" title="${esc(dato(x))}: ${n == null ? "ikke målt" : fmt(n)}"></i>`).join("")}</div><p class="note">Flest på en dag: ${fmt(top)}.</p>
    <h4>Uge for uge</h4>${mkTabel(["Uge fra", "Visninger"], uge.map(([x, n]) => [esc(dato(x)), fmt(n)]))}
    <h4>Hvor kommer de fra?</h4>${mkTabel(["", "30 dage", ...md.map(m => new Date(m[0]).toLocaleDateString("da-DK", {month:"short", timeZone:"UTC"}))], [...k.map(([x, n]) => [n, fmt(b.kilder[x] || 0), ...md.map(m => fmt(m[2][x] || 0))]), ["I alt", fmt(k.reduce((s, [x]) => s + (b.kilder[x] || 0), 0)), ...md.map(m => fmt(m[1]))]])}
    ${liste("Mest sete virksomheder, 30 dage", b.virksomheder, ([s, n, v]) => `<li>${mkSide(s, v)}: ${fmt(n)}</li>`)}${liste("Mest sete kommuner og brancher, 30 dage", b.steder, ([s, n]) => `<li>${mkSide(s)}: ${fmt(n)}</li>`)}${liste("Mest læste artikler, 30 dage", b.artikler, ([s, n]) => `<li>${mkSide(s)}: ${fmt(n)}</li>`)}
    <h4>Besøg fra opslag, 90 dage</h4>${b.opslag.length ? mkTabel(["Opslag fra", "Kanal", "Visninger"], b.opslag.map(([x, y, n]) => [esc(dato(x)), esc(MKKILDE[y] || y), fmt(n)])) : '<p class="note">Ingen endnu.</p>'}
    <p class="note">Talt siden ${esc(dato(fra))}. Det er sidevisninger, ikke antal personer. Vi gemmer intet om, hvem der ser siden. Dem, der har slået sporing fra, er ikke med. Links på Instagram kan ikke føres tilbage til et bestemt opslag.</p>`;
}
// Linket under Min konto kommer kun frem, når der er en rapport at se
async function mkLink(){ const a = $("mkVej"); a.hidden = true; try { if ((await min("marketing_rapport?select=dato&limit=1")).length && login()) a.hidden = false; } catch {} }
