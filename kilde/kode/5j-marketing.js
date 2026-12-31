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
  if (nr !== mkNr) return;
  if (!l.length){ P.innerHTML = `${top}<p>Der er ingen rapport at vise her.</p>`; return; }
  const {dato:nu, data:d} = l[0], g = d.google, s = d.sider?.slags, b = d.buffer, foer = l.find(x => new Date(nu) - new Date(x.dato) >= 27 * 864e5), fk = foer?.data.buffer?.kanaler;
  const sek = (t, x) => `<section class="mkb"><h3>${t}</h3>${x}</section>`, væk = n => `<p>Ikke tilgængeligt. ${esc(d.mangler?.[n] ? "Kilden kunne ikke læses, da rapporten blev lavet." : "Vi måler det ikke endnu.")}</p>`;
  P.innerHTML = `${top}<p class="intro">Rapport fra ${esc(dato(nu))}. Den bliver lavet hver mandag. Kun du kan se den.</p>
    ${sek("Det kan du gøre nu", d.forslag?.length ? `<ol class="gv">${d.forslag.map(x => `<li>${esc(x)}</li>`).join("")}</ol>` : "<p>Der er ikke noget, du skal gøre.</p>")}
    ${sek("Google", g ? `<div class="dkg"><div><b>${mkTal(g.indekseret)}</b><span>sider er med i Google</span></div><div><b>${mkTal(g.ikke_indekseret)}</b><span>sider er fundet, men ikke med</span></div><div><b>${mkTal(g.visninger)}</b><span>visninger</span></div><div><b>${mkTal(g.klik)}</b><span>klik</span></div></div><p class="note">${esc(g.kilde)} den ${esc(dato(g.dato))}. Søgeord og landingssider er ikke tilgængelige endnu.</p>` : væk("google"))}
    ${sek("Sider, som Google må vise", s ? mkTabel(["Slags", "Sider", "Må vises", "Størrelse"], Object.entries(s).map(([k, x]) => [esc(MKNAVN[k] || k), mkTal(x.sider), mkTal(x.google), `${x.kb.toLocaleString("da-DK")} KB`])) + `<p class="note">${d.fejl_paa_siden == null ? "Adresserne kunne ikke tjekkes." : d.fejl_paa_siden.length ? `<b>Fejl:</b> ${d.fejl_paa_siden.map(esc).join(". ")}` : "De vigtigste adresser virker."}</p>` : væk("sider"))}
    ${sek("Sociale medier, 30 dage", b ? mkTabel(["Kanal", "Sendt", "I kø", "Fejl", "Reaktioner"], Object.entries(b.kanaler).map(([k, x]) => [esc({facebook:"Facebook", instagram:"Instagram", linkedin:"LinkedIn"}[k] || k) + (x.forbundet ? "" : " (ikke forbundet)"), mkTal(x.sendt) + (fk?.[k] ? ` <span class="note">(${fmt(fk[k].sendt)})</span>` : ""), mkTal(x.i_koe), mkTal(x.fejlet), x.engagement == null ? '<span class="note">Ikke målt</span>' : fmt(x.engagement)]))
      + (foer ? `<p class="note">I parentes: rapporten fra ${esc(dato(foer.dato))}.</p>` : "") + (b.fejl.length ? `<p><b>Fejl:</b> ${b.fejl.map(esc).join(". ")}</p>` : "") + (b.bedste.length ? `<h4>Bedste opslag</h4><ol class="gv">${b.bedste.map(x => `<li>${esc(x.tekst)} <span class="note">${esc(x.kanal)}, ${esc(dato(x.dag))}: ${fmt(x.engagement)}</span></li>`).join("")}</ol>` : "") + '<p class="note">Reaktioner er også kommentarer, delinger og klik. Følgere er ikke tilgængelige.</p>' : væk("buffer"))}
    ${sek("Besøg på hjemmesiden", væk("besoeg"))}
    ${sek("De andre", `<ul class="gv">${(d.andre || []).map(x => `<li><b>${esc(x.navn)}</b>: ${x.fejl ? "Kunne ikke læses." : `${esc(x.titel || "Ingen titel")}${x.beskrivelse ? `<br><span class="note">${esc(x.beskrivelse)}</span>` : ""}${x.priser?.length ? `<br>Beløb på deres prisside: ${x.priser.map(fmt).join(", ")} kr.` : ""}${x.aendret?.length ? `<br><b>Ændret siden sidst:</b> ${x.aendret.map(esc).join(", ")}` : ""}`}</li>`).join("")}</ul><p class="note">Kun overskrift, beskrivelse og de priser, de selv viser. Vi henter ikke deres data eller tekster. Dem, der ikke vil læses af robotter, lader vi være.</p>`)}`;
}
// Linket under Min konto kommer kun frem, når der er en rapport at se
async function mkLink(){ const a = $("mkVej"); a.hidden = true; try { if ((await min("marketing_rapport?select=dato&limit=1")).length && login()) a.hidden = false; } catch {} }
