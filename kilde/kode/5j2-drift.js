/* Drift, en del af Marketingkompasset. Tidspunkterne kommer fra databasen (drift_tal, kun til ejeren). Et tidspunkt, der mangler, er aldrig "i orden". */
// [navn, hvor tidspunktet står, hvor mange timer der højst må gå, hvad det betyder, når den er forsinket]
const DRIFT = [
  ["Nye regnskaber", d => d.kilder?.regnskaber, 36, "Nye regnskaber mangler på siden."],
  ["CVR og toplister", d => d.filer?.["daekning.json"], 36, "Oplysninger fra CVR kan være gamle."],
  ["Erhvervspulsen", d => d.filer?.["puls.json"], 36, "Tallene i Erhvervspulsen er gamle."],
  ["Data til Google-siderne", d => d.filer?.["sider.json"], 36, "Siderne til Google viser gamle tal."],
  ["Historier til artikler og opslag", d => d.filer?.["artikler.json"], 36, "Der kommer ikke nye historier."],
  ["Årsrapporter som PDF", d => d.filer?.["rapportpdf.json"], 36, "Nogle store årsrapporter kan ikke hentes som PDF."],
  ["Marketingrapporten", d => d.marketing, 24 * 9, "Tallene øverst på siden er gamle."],
];
const DRPLADS = 8000;   // MB, der er med i vores aftale med Supabase
const DRSKJULT = {mulig:"Opdag nye virksomheder", traek:"Overskud flere år i træk", noegle:"Søg på nøgletal", bankv:"Søg på vækst i bankgæld", lagerv:"Søg på vækst i varelager", penge:"Søg på likvide midler", papir:"Søg på værdipapirer", bib:"Bibrancher"};
function driftLinjer(d){
  return DRIFT.map(([navn, f, timer, foelge]) => { const t = f(d), h = t ? (Date.parse(d.nu) - Date.parse(t)) / 36e5 : null; return {navn, t:t || null, ok:h != null && h <= timer, foelge}; });
}
// Gratis minutter i GitHub. Et arkiv, der ikke melder ind, står som "Ikke målt" og aldrig som nul
function mkMinutter(l){
  const s = l?.find(x => x.samlet); if (!s) return `<p>${mkTal(null)}</p>`; const {brugt, loft, skoen, mangler = []} = s.samlet, mdr = x => new Date(x.maaned + "T12:00").toLocaleDateString("da-DK", {month:"long", year:"numeric"}), nu = l.filter(x => x.maaned === s.maaned), pct = Math.round(100 * brugt / loft), navne = {};
  for (const x of nu) for (const [k, [f, a]] of Object.entries(x.navne || {})){ const n = navne[k] ??= [0, 0]; n[0] += f; n[1] += a; }
  return `<p>I ${esc(mdr(s))} har vi brugt <b>${fmt(brugt)} af ${fmt(loft)}</b> gratis minutter (${fmt(pct)} %).${pct >= 50 ? ` <b>Vi er over ${pct >= 90 ? 90 : pct >= 75 ? 75 : 50} %.</b>` : ""} ${skoen == null ? "Et skøn for hele måneden kommer i morgen." : `Skøn for hele måneden: ${fmt(skoen)}.${skoen > loft ? " <b>Det er for mange.</b>" : ""}`}</p>
    ${mangler.length ? `<p class="note">Ikke målt: ${mangler.length === 1 ? "ét arkiv" : `${fmt(mangler.length)} arkiver`}. Det rigtige tal er altså højere.</p>` : ""}
    ${mkTabel(["Kørsel", "Faste", "Ekstra"], Object.entries(navne).sort((a, b) => b[1][0] + b[1][1] - a[1][0] - a[1][1]).slice(0, 8).map(([k, [f, a]]) => [esc(k), fmt(f), fmt(a)]))}`;
}
// Fejl, som besøgende har mødt de sidste 14 dage. Der er ingen oplysninger om, hvem det var
function mkFejl(f){
  if (!f) return `<p>${mkTal(null)}</p>`; if (!f.antal) return `<p>${f.visninger ? "Ingen fejl på 14 dage." : "Ingen fejl, men der er heller ikke talt visninger endnu."}</p>`;
  return `<p><b>${fmt(f.antal)}</b> fejl på 14 dage og ${fmt(f.visninger)} sidevisninger.</p>
    ${mkTabel(["Hvad og hvor", "Side", "Antal", "Sidst"], f.linjer.map(([slags, sted, side, n, dag]) => [`${slags === "svar" ? "Databasen svarede ikke" : slags === "anden" ? "Fejl" : esc(slags)}<br><span class="note">${esc(sted)}</span>`, esc(side === "/" ? "forsiden" : side.slice(1)), fmt(n), esc(new Date(dag + "T12:00").toLocaleDateString("da-DK", {day:"numeric", month:"short"}))]))}`;
}
function mkDrift(d, dk, mi, fe){
  if (!d) return "<p>Ikke tilgængeligt. Tallene kunne ikke hentes.</p>";
  const l = driftLinjer(d), sen = l.filter(x => !x.ok), v = Object.entries(d.versioner || {}).map(([k, n]) => [Number(k), n]), ialt = v.reduce((s, x) => s + x[1], 0), top = Math.max(0, ...v.map(x => x[0])), nye = v.filter(x => x[0] === top).reduce((s, x) => s + x[1], 0);
  const naar = t => new Date(t).toLocaleString("da-DK", {day:"numeric", month:"short", hour:"2-digit", minute:"2-digit", timeZone:"Europe/Copenhagen"}), skjult = dk ? Object.entries(DRSKJULT).filter(([k]) => !dk[k]).map(x => x[1]) : null;
  return `<p>${sen.length ? `<b>${sen.length === 1 ? "Én ting er forsinket" : `${fmt(sen.length)} ting er forsinket`} eller mangler.</b></p><ul class="gv">${sen.map(x => `<li>${esc(x.navn)}: ${esc(x.foelge)}</li>`).join("")}</ul><p>` : "<b>Alt har kørt til tiden.</b>"}</p>
    ${mkTabel(["Kørsel", "Sidst klar", "Status"], l.map(x => [esc(x.navn), x.t ? esc(naar(x.t)) : '<span class="note">Ukendt</span>', x.ok ? "I orden" : `<b>${x.t ? "Forsinket" : "Mangler"}</b>`]))}
    <h4>Regnskaber</h4><div class="dkg"><div><b>${mkTal(d.laest?.ialt)}</b><span>regnskaber er læst</span></div><div><b>${mkTal(d.laest?.fejl)}</b><span>kunne ikke læses</span></div><div><b>${ialt ? (100 * nye / ialt).toLocaleString("da-DK", {maximumFractionDigits:1}) + " %" : mkTal(null)}</b><span>er læst med den nyeste læser</span></div></div>
    <h4>Plads i Supabase</h4><p>${d.plads_mb == null ? mkTal(null) : `Databasen fylder ${fmt(d.plads_mb)} af ${fmt(DRPLADS)} MB (${fmt(Math.round(100 * d.plads_mb / DRPLADS))} %).${d.plads_mb > .85 * DRPLADS ? " <b>Der er snart ikke mere plads.</b>" : ""}`}${d.pdf ? ` Årsrapporter som PDF: ${fmt(d.pdf.antal)} filer, ${fmt(d.pdf.mb)} MB.` : ""}</p>
    <h4>Skjult, til tallene er klar</h4><p>${skjult == null ? mkTal(null) : skjult.length ? esc(skjult.join(", ")) + "." : "Intet er skjult."}</p>
    <h4>Fejl hos besøgende</h4>${mkFejl(fe)}
    <h4>Minutter i GitHub</h4>${mkMinutter(mi)}`;
}
