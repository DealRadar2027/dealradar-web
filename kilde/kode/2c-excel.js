/* ---------- Excel: hele regnskabet med rigtige tal og formler ---------- */
// Filen bliver lavet her i browseren. Et ark er {navn, br:[bredder], rk:[rækker]}, og en celle er tekst, et tal eller {v, f:formel, s:stil}
const XL = {fed:1, tal:2, pct:3, fedtal:4, een:5, hoved:6};
const xlKol = i => (i > 25 ? String.fromCharCode(64 + Math.floor(i / 26)) : "") + String.fromCharCode(65 + i % 26);
const xlEsc = t => String(t).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, "").replace(/[&<>"]/g, c => ({"&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;"})[c]);
function xlZip(filer, art = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"){   // en zip uden pakning. Det er alt, hvad Excel kræver
  const tab = xlZip.t ??= Uint32Array.from({length:256}, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ n >>> 1 : n >>> 1; return n; });
  const dele = [], reg = []; let pos = 0;
  const hoved = (sig, felter) => { const b = new DataView(new ArrayBuffer(felter.reduce((a, x) => a + x[0], 4))); let p = 4; b.setUint32(0, sig, true); for (const [n, v] of felter){ n === 2 ? b.setUint16(p, v, true) : b.setUint32(p, v, true); p += n; } return new Uint8Array(b.buffer); };
  for (const [navn, tekst] of filer){
    const n = new TextEncoder().encode(navn), d = typeof tekst === "string" ? new TextEncoder().encode(tekst) : tekst; let c = -1; for (const x of d) c = tab[(c ^ x) & 255] ^ c >>> 8; c = (c ^ -1) >>> 0;
    const faelles = [[2, 20], [2, 2048], [2, 0], [2, 0], [2, 33], [4, c], [4, d.length], [4, d.length], [2, n.length], [2, 0]];
    dele.push(hoved(0x04034b50, faelles), n, d); reg.push(hoved(0x02014b50, [[2, 20], ...faelles, [2, 0], [2, 0], [2, 0], [4, 0], [4, pos]]), n); pos += 30 + n.length + d.length;
  }
  const str = reg.reduce((a, x) => a + x.length, 0);
  return new Blob([...dele, ...reg, hoved(0x06054b50, [[2, 0], [2, 0], [2, filer.length], [2, filer.length], [4, str], [4, pos], [2, 0]])], {type:art});
}
function xlFil(ark){
  const H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', M = "http://schemas.openxmlformats.org/spreadsheetml/2006/main", R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships", P = "http://schemas.openxmlformats.org/package/2006/";
  const celle = (c, i, r) => { if (c == null || c === "") return ""; const o = typeof c === "object" ? c : {v:c}, a = `r="${xlKol(i)}${r}"${o.s ? ` s="${o.s}"` : ""}`;
    return typeof o.v === "number" ? `<c ${a}>${o.f ? `<f>${xlEsc(o.f)}</f>` : ""}<v>${o.v}</v></c>` : `<c ${a} t="inlineStr"><is><t xml:space="preserve">${xlEsc(o.v)}</t></is></c>`; };
  const xf = (n, f, b = 0) => `<xf numFmtId="${n}" fontId="${f}" fillId="${b}" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1"/>`;
  return xlZip([
    ["[Content_Types].xml", `${H}<Types xmlns="${P}content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${ark.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>`],
    ["_rels/.rels", `${H}<Relationships xmlns="${P}relationships"><Relationship Id="r1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ["xl/workbook.xml", `${H}<workbook xmlns="${M}" xmlns:r="${R}"><sheets>${ark.map((a, i) => `<sheet name="${xlEsc(a.navn)}" sheetId="${i + 1}" r:id="r${i + 1}"/>`).join("")}</sheets></workbook>`],
    ["xl/_rels/workbook.xml.rels", `${H}<Relationships xmlns="${P}relationships">${ark.map((_, i) => `<Relationship Id="r${i + 1}" Type="${R}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="r${ark.length + 1}" Type="${R}/styles" Target="styles.xml"/></Relationships>`],
    ["xl/styles.xml", `${H}<styleSheet xmlns="${M}"><numFmts count="2"><numFmt numFmtId="164" formatCode="0.0%"/><numFmt numFmtId="165" formatCode="#,##0.0"/></numFmts><fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF101F35"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="7">${xf(0, 0)}${xf(0, 1)}${xf(3, 0)}${xf(164, 0)}${xf(3, 1)}${xf(165, 0)}${xf(0, 2, 2)}</cellXfs></styleSheet>`],
    ...ark.map((a, i) => [`xl/worksheets/sheet${i + 1}.xml`, `${H}<worksheet xmlns="${M}">${a.fast ? `<sheetViews><sheetView workbookViewId="0"${i ? "" : ' tabSelected="1"'}><pane xSplit="1" ySplit="${a.fast}" topLeftCell="B${a.fast + 1}" activePane="bottomRight" state="frozen"/></sheetView></sheetViews>` : ""}<cols>${a.br.map((b, j) => `<col min="${j + 1}" max="${j + 1}" width="${b}" customWidth="1"/>`).join("")}</cols><sheetData>${a.rk.map((r, j) => `<row r="${j + 1}">${r.map((c, k) => celle(c, k, j + 1)).join("")}</row>`).join("")}</sheetData></worksheet>`])]);
}
function hentFilNed(blob, navn){ const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = navn; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
const filNavn = t => t.toLowerCase().replace(/æ/g, "ae").replace(/ø/g, "oe").replace(/å/g, "aa").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);

function hrArk(s, d, navn, cvr){
  const f = (v, st) => ({v, s:st}), t1 = (x, v) => hrAnt(x) ? v : v / 1000, aar = s.aar, sted = new Map(), dele = HR_DEL.filter(([k]) => s.afsnit[k]?.length);
  const top = (t, sidst) => [[f(t, XL.hoved), ...aar.map(a => f(a.slut, XL.hoved)), ...(sidst ? [f(sidst, XL.hoved)] : [])], ["Beløb i", ...aar.map(hrVa)], ["Dage i regnskabet", ...aar.map(a => a.dage || "")]];
  const ark = dele.map(([k, t]) => { const rk = top(t, "Navn i datafilen");
    for (const x of s.afsnit[k]){ rk.push([x.niveau ? f(x.navn, XL.fed) : x.navn, ...aar.map((_, i) => x.celler[i] ? f(t1(x, x.celler[i].v), x.niveau ? XL.fedtal : XL.tal) : null), x.beregnet ? "Regnet ud af os" : [...new Set(x.celler.map(c => c?.tag).filter(Boolean))].join(", ")]); sted.set(x, [t, rk.length]); }
    return {navn:t, fast:3, br:[52, ...aar.map(() => 17), 46], rk}; });
  const nr = new Map(), ref = (tag, i) => { if (typeof tag === "object") return "(" + hrSum(s, tag, i).dele.map((d, k) => (d.g < 0 ? "-" : k ? "+" : "") + (d.n ? xlKol(i + 1) + nr.get(d.navn) : `'${sted.get(d.r)[0]}'!${xlKol(i + 1)}${sted.get(d.r)[1]}`)).join("") + ")"; const x = sted.get(hrFind(s, tag)); return `'${x[0]}'!${xlKol(i + 1)}${x[1]}`; }, rk = top("Nøgletal", "Sådan er det regnet ud");
  for (const n of HR_NOEGLE){ const v = aar.map((_, i) => hrN(s, n, i)); if (v.every(x => x == null)) continue;
    rk.push([n[0], ...v.map((x, i) => { if (x == null) return null;
      const A = ref(n[3], i), foer = n[4] === "foer", B = foer ? ref(n[3], i + 1) : n[4] === "" ? "" : ref(n[4], i), plus = n[0] === "EBITDA" && /^Adjust/.test(hrFind(s, n[4]).celler[i].tag);
      return {v:n[1] === "k" ? x / 1000 : x, f:(plus ? "A+B" : n[5]).replace(/[ABD]/g, c => c === "A" ? A : c === "B" ? B : aar[i].dage || 365), s:n[1] === "p" ? XL.pct : n[1] === "x" ? XL.een : XL.tal}; }), n[2]]); nr.set(n[0], rk.length); }
  const skaev = aar.filter(a => a.tjek.some(t => !t.ok)).map(a => a.slut.slice(0, 4)), ret = dele.flatMap(([k, t]) => s.afsnit[k].flatMap(x => x.celler.map((c, i) => c?.rettet !== undefined ? [t, x.navn, aar[i].slut, f(t1(x, c.v), XL.tal), f(t1(x, c.rettet), XL.tal)] : null).filter(Boolean)));
  const info = [[f(navn, XL.hoved), f("", XL.hoved)], ["CVR-nummer", String(cvr)], ["Tallene gælder", s.art === "koncern" ? "Hele koncernen" : "Kun selskabet selv"], ["Regnskabsregler", d.ifrs ? "IFRS" : "Årsregnskabsloven"], ["Beløb", "Tusinder, fx t.DKK. Det står øverst i hver kolonne"], ["Kilde", "Erhvervsstyrelsen, offentliggjorte årsregnskaber"], ["Hentet fra", "regnskabskompasset.dk, " + iDag()],
    [], ["En tom celle betyder, at tallet ikke er oplyst. 0 betyder, at selskabet har oplyst nul."], ["Omkostninger står med minus. Nøgletallene er formler, så du kan se, hvor de kommer fra."], ["Tallene er ikke en kreditvurdering."], ...(skaev.length ? [[f(`Tjek tallene for ${skaev.join(", ")}. En sum i datafilen stemmer ikke med delene. Vi har ikke rettet noget.`, XL.fed)]] : []),
    [], [f("Regnskab", XL.fed), f("Offentliggjort", XL.fed)], ...aar.map(a => [`${a.start || ""} til ${a.slut}${a.kunSammenligning ? " (fra regnskabet året efter)" : ""}`, a.offentliggjort || ""])];
  return [{navn:"Om filen", br:[58, 58], rk:info}, ...ark.slice(0, 1), {navn:"Nøgletal", fast:3, br:[44, ...aar.map(() => 17), 80], rk}, ...ark.slice(1), ...(ret.length ? [{navn:"Rettede tal", br:[18, 52, 14, 20, 26], rk:[["Del", "Post", "Regnskab", "Tal dengang", "Ændret til året efter"].map(x => f(x, XL.hoved)), ...ret]}] : [])];
}
// De nyeste årsrapporter i én zip-fil. Serveren giver højst 12 rapporter i minuttet, så vi tager fem, én ad gangen
const RAP_ANTAL = 5, RAP_MB = 25, HENT_MB = 70;
const hrTilZip = () => hr.d.dok.filter(x => x.pdf || x.web && !(x.mb > RAP_MB)).slice(0, RAP_ANTAL);
async function hrZip(knap){
  const A = $("helregn"), l = hrTilZip(), navn = `${filNavn(A.dataset.navn)}-${A.dataset.cvr}`; if (A.dataset.rb || knap.disabled) return;
  const filer = [], brugt = new Set(); let mangler = 0; knap.disabled = true;
  for (const [i, x] of l.entries()){
    knap.textContent = `Henter ${i + 1} af ${l.length}…`;
    try{
      const r = await fetch(hrDok(x.pdf || x.web), {headers:{apikey:SUPABASE_KEY}, signal:AbortSignal.timeout(90000)}); if (!r.ok) throw new Error(r.status);
      let n = `${navn}-aarsrapport-${x.slut}`; while (brugt.has(n)) n += "-tidligere"; brugt.add(n);
      filer.push([n + (x.pdf ? ".pdf" : ".xhtml"), new Uint8Array(await r.arrayBuffer())]);
    }catch(e){ console.error(e); mangler++; }
  }
  if (filer.length) hentFilNed(xlZip(filer, "application/zip"), `${navn}-aarsrapporter.zip`);
  if (knap.isConnected){ knap.disabled = false; knap.textContent = !filer.length ? "Rapporterne kunne ikke hentes. Prøv igen om lidt" : mangler ? `Filen er hentet. ${mangler} rapport${mangler > 1 ? "er" : ""} mangler` : "Filen er hentet"; }
}
function hrExcel(knap){
  const A = $("helregn"); if (A.dataset.rb) return;   // reklamebeskyttede må ikke med i filer
  try{ hentFilNed(xlFil(hrArk(hr.d.saet[hr.art], hr.d, A.dataset.navn, A.dataset.cvr)), `${filNavn(A.dataset.navn)}-${A.dataset.cvr}${hr.art === "koncern" ? "-koncern" : ""}.xlsx`); knap.textContent = "Filen er hentet"; }
  catch(e){ console.error(e); knap.textContent = "Filen kunne ikke laves. Prøv igen"; }
}
