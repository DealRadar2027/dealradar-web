
/* Forslag i felterne til branche og sted, og fravalg af brancher og virksomhedsformer. */
// Navne, der begynder med teksten, kommer først. Så ord, der begynder med den, og til sidst resten
const naer = (navn, s) => { const n = ens(navn); return n.startsWith(s) ? 0 : n.includes(" " + s) ? 1 : 2; };
const foerst = (l, q) => { const s = ens(q); return l.filter(x => har(x.navn, q) || x.v.startsWith(q)).sort((a, b) => naer(a.navn, s) - naer(b.navn, s)); };
const under = x => ({v:x.branchekode, navn:x.branche, under:[x.branchekode, hovedAf(x.branchekode)?.[1]].filter(Boolean).join(" · ")});
const iHoved = v => (brancher || []).filter(x => hovedAf(x.branchekode)?.[0] === v).map(x => ({v:x.branchekode, navn:x.branche, under:x.branchekode})).sort((a, b) => a.navn.localeCompare(b.navn, "da"));
const HOLDING = {v:"6421", navn:SAMLET["6421"], under:"Finansielle og ikke-finansielle"};
// Uden tekst: de store grupper. Et tryk åbner gruppen med alle dens underbrancher. Med tekst: søg i det hele på én gang
const grupper = o => HOVED.map(([v, navn], i) => { const n = iHoved(v).length; return {v, navn, under:n > 1 ? `${n} underbrancher` : "Hele gruppen", gaa:n > 1 ? v : null, ...(i ? {} : {o})}; });
function brancheForslag(q, gaa){
  if (gaa){ const navn = brNavn(gaa); return [{tilbage:1, v:"tilbage", navn:"‹ Alle brancher", under:"Tilbage til grupperne"}, {v:gaa, navn:"Hele " + navn, under:"Alle underbrancher på én gang"}, ...iHoved(gaa).map((x, i) => i ? x : {...x, o:"Underbrancher"})]; }
  if (!q) return grupper("Vælg en gruppe, eller skriv i feltet");
  const h = [HOLDING, ...HOVED.map(([v, navn]) => ({v, navn, under:"Hele gruppen"}))].filter(x => naer(x.navn, ens(q)) < 2 || x.v.startsWith(q)), kom = new Set();
  const l = [...foerst((brancher || []).map(under), q), ...h.filter(x => x.v !== "6421").flatMap(x => iHoved(x.v).map(y => ({...y, under:`${y.v} · ${x.navn}`})))].filter(x => !kom.has(x.v) && kom.add(x.v));
  return [...h, ...l].slice(0, 60);
}
function stedForslag(q){
  const a = steder || [], kom = [...new Set(a.map(x => x.kommune).filter(Boolean))].map(k => ({v:penKommune(k), navn:penKommune(k), under:"Hele kommunen"})).sort((x, y) => x.navn.localeCompare(y.navn, "da"));
  if (!q) return kom;
  const byer = new Map(a.filter(x => x.postnr && x.bynavn).map(x => [x.postnr + " " + x.bynavn, {v:x.postnr + " " + x.bynavn, navn:x.bynavn, under:[x.postnr, x.kommune && penKommune(x.kommune)].filter(Boolean).join(" · ")}]));
  return [...foerst(kom, q), ...foerst([...byer.values()], q)].slice(0, 20);
}
const nySoeg = () => { nyt = null; kunNye = false; load(true); };
forslagTil($("branche"), r => { $("branche").value = r.v; brValg(); nySoeg(); }, brancheForslag);
forslagTil($("sted"), r => { $("sted").value = r.v; stedAuto = ""; $("stedNote").hidden = true; $("omr").value = ""; nySoeg(); }, stedForslag);

// Vælg noget fra: ét felt til både brancher og virksomhedsformer. Det valgte står som "Uden ..." under boksen og kan fjernes igen
const formForslag = () => Object.entries(UDENFORM).map(([k, t]) => ({v:"f:" + k, navn:t[0].toUpperCase() + t.slice(1), under:k === "PROC" ? "Står i CVR" : "Virksomhedsform"}));
function udenForslag(q, gaa){
  const valgt = new Set([...dele($("uden").value), ...dele($("udenForm").value).map(x => "f:" + x)]), fri = l => l.filter(x => !valgt.has(x.v)), med = (l, o) => l.map((x, i) => i ? x : {...x, o});
  if (gaa) return fri(brancheForslag("", gaa));
  const f = formForslag();
  if (q) return fri([...f.filter(x => naer(x.navn, ens(q)) < 2 || x.navn.includes("(" + q)), ...brancheForslag(q)]).slice(0, 60);
  const ofte = [HOLDING, {v:"68-68", navn:"Fast ejendom", under:"Hele gruppen"}, ...["PROC", "ENK", "FOR", "FON", "OFF"].map(k => f.find(x => x.v === "f:" + k))], o = new Set(ofte.map(x => x.v));
  return [...med(fri(ofte), "Ofte valgt fra"), ...med(fri(f.filter(x => !o.has(x.v))), "Andre virksomhedsformer"), ...med(fri(grupper().filter(x => !o.has(x.v))), "Brancher")];
}
forslagTil($("udenQ"), r => {
  const form = r.v.startsWith("f:"), felt = $(form ? "udenForm" : "uden"), v = form ? r.v.slice(2) : r.v, l = dele(felt.value);
  $("udenQ").value = ""; if (!l.includes(v)) felt.value = [...l, v].slice(-15).join(","); nySoeg();
}, udenForslag);
$("udenQ").addEventListener("change", e => { e.stopPropagation(); });   // teksten er kun til at finde det rigtige med
$("udenQ").addEventListener("keydown", e => { if (e.key === "Enter" && !e.defaultPrevented) e.preventDefault(); });
$("udenQ").addEventListener("blur", () => { $("udenQ").value = ""; });

/* Excel. En .xlsx er en zip med nogle få tekstfiler. Pakkes uden komprimering, så vi ikke skal bruge et bibliotek. */
const crcTabel = Array.from({length:256}, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ n >>> 1 : n >>> 1; return n >>> 0; });
const crc = u => { let c = ~0; for (const b of u) c = crcTabel[(c ^ b) & 255] ^ c >>> 8; return ~c >>> 0; };
function zip(filer){
  const enc = new TextEncoder(), ud = [], slut = []; let pos = 0;
  for (const [navn, tekst] of filer){
    const n = enc.encode(navn), d = enc.encode(tekst), h = new DataView(new ArrayBuffer(30)), c = new DataView(new ArrayBuffer(46)), sum = crc(d);
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x800, true); h.setUint16(12, 0x21, true); h.setUint32(14, sum, true); h.setUint32(18, d.length, true); h.setUint32(22, d.length, true); h.setUint16(26, n.length, true);
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x800, true); c.setUint16(14, 0x21, true); c.setUint32(16, sum, true); c.setUint32(20, d.length, true); c.setUint32(24, d.length, true); c.setUint16(28, n.length, true); c.setUint32(42, pos, true);
    ud.push(h, n, d); slut.push(c, n); pos += 30 + n.length + d.length;
  }
  const e = new DataView(new ArrayBuffer(22)), str = slut.reduce((s, x) => s + x.byteLength, 0);
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, filer.length, true); e.setUint16(10, filer.length, true); e.setUint32(12, str, true); e.setUint32(16, pos, true);
  return new Blob([...ud, ...slut, e], {type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"});
}
// [overskrift, bredde, stil, værdi]. Stil: 0 tekst, 2 hele tal, 3 dato, 4 én decimal, 5 tal uden punktum. Beløb er i t.DKK, altså tusinde kroner
const exDato = d => d ? Math.round(Date.parse(d + "T00:00:00Z") / 864e5) + 25569 : null;
const EXCEL = [["Virksomhed",38,0,r => r.navn],["CVR-nummer",13,5,r => Number(r.cvr_nummer)],["Virksomhedsform",22,0,r => r.form],["Branche",38,0,r => r.branche],["Branchekode",13,0,r => r.branchekode],["Postnr.",9,0,r => r.postnr],["By",18,0,r => r.bynavn],["Kommune",20,0,r => r.kommune && penKommune(r.kommune)],["Stiftet",12,3,r => exDato(r.startdato)],["Ansatte",10,2,r => r.ansatte],["Regnskab slutter",16,3,r => exDato(r.periode_slut)],["Omsætning, t.DKK",18,2,r => r.omsaetning],["Bruttofortjeneste, t.DKK",21,2,r => r.brutto],["Vækst i bruttofortjeneste, %",27,2,r => r.vaekst],["Primært resultat (EBIT), t.DKK",26,2,r => r.ebit],["Årets resultat, t.DKK",19,2,r => r.resultat],["Egenkapital, t.DKK",18,2,r => r.egenkapital],["Balance, t.DKK",18,2,r => r.balance],["Soliditetsgrad, %",17,4,r => r.soliditet],["Regnskabsklasse",16,0,r => r.klasse],["Status i CVR",24,0,r => PROCES[r.proces]],["Bank ifølge årsrapporten",26,0,r => (r.bank || []).join(", ")],["Bemærkning",34,0,r => r.tjek_tal ? "Beløbene ser forkerte ud og er udeladt" : val(r) ? (omregnet(r) ? "Omregnet fra " : "Regnskab i ") + valTekst(val(r)) : null]];
const kolB = i => (i >= 26 ? String.fromCharCode(64 + Math.floor(i / 26)) : "") + String.fromCharCode(65 + i % 26);
function excel(all){
  const x = s => esc(String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, "")).replace(/&#39;/g, "&apos;"), ord = (a, s, v) => `<c r="${a}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${x(v)}</t></is></c>`;
  const celle = (a, s, v) => v == null || v === "" ? "" : typeof v === "number" ? isFinite(v) ? `<c r="${a}" s="${s}"><v>${v}</v></c>` : "" : ord(a, 0, v);
  const HD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', M = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"', R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships", P = "http://schemas.openxmlformats.org/package/2006", omr = `A1:${kolB(EXCEL.length - 1)}${all.length + 1}`;
  const ark = `${HD}<worksheet ${M}><sheetViews><sheetView workbookViewId="0" tabSelected="1"><pane xSplit="1" ySplit="1" topLeftCell="B2" activePane="bottomRight" state="frozen"/></sheetView></sheetViews><cols>${EXCEL.map((k, i) => `<col min="${i + 1}" max="${i + 1}" width="${k[1]}" customWidth="1"/>`).join("")}</cols><sheetData><row r="1">${EXCEL.map((k, i) => ord(kolB(i) + 1, 1, k[0])).join("")}</row>${all.map((r, n) => `<row r="${n + 2}">${EXCEL.map((k, i) => celle(kolB(i) + (n + 2), k[2], k[3](r))).join("")}</row>`).join("")}</sheetData><autoFilter ref="${omr}"/></worksheet>`;
  const om = [["Hentet", new Date().toLocaleDateString("da-DK")], ["Virksomheder i filen", fmt(all.length)], ["Dine krav", kravTekst(readForm()) || "Ingen"], ["Kilde", "CVR og offentliggjorte regnskaber hos Erhvervsstyrelsen, samlet af regnskabskompasset.dk"], ["Beløb", "Alle beløb er i t.DKK, altså tusinde kroner. 1.000 betyder 1 mio. kr."], ["Tomme felter", "Oplysningen findes ikke hos os. Det betyder ikke nul."], ["Reklamebeskyttede", "Er ikke med i filen. Tjek altid i CVR, før du kontakter nogen med reklame."]];
  const ark2 = `${HD}<worksheet ${M}><cols><col min="1" max="1" width="24" customWidth="1"/><col min="2" max="2" width="100" customWidth="1"/></cols><sheetData>${om.map((l, n) => `<row r="${n + 1}">${ord("A" + (n + 1), 6, l[0])}${ord("B" + (n + 1), 0, l[1])}</row>`).join("")}</sheetData></worksheet>`;
  const T = "application/vnd.openxmlformats-officedocument.spreadsheetml.";
  gemFil(zip([
    ["[Content_Types].xml", `${HD}<Types xmlns="${P}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${T}sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${T}worksheet+xml"/><Override PartName="/xl/worksheets/sheet2.xml" ContentType="${T}worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="${T}styles+xml"/></Types>`],
    ["_rels/.rels", `${HD}<Relationships xmlns="${P}/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ["xl/workbook.xml", `${HD}<workbook ${M} xmlns:r="${R}"><sheets><sheet name="Virksomheder" sheetId="1" r:id="rId1"/><sheet name="Om filen" sheetId="2" r:id="rId2"/></sheets><definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">Virksomheder!${omr.replace(/([A-Z]+)(\d+)/g, "$$$1$$$2")}</definedName></definedNames></workbook>`],
    ["xl/_rels/workbook.xml.rels", `${HD}<Relationships xmlns="${P}/relationships"><Relationship Id="rId1" Type="${R}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${R}/worksheet" Target="worksheets/sheet2.xml"/><Relationship Id="rId3" Type="${R}/styles" Target="styles.xml"/></Relationships>`],
    ["xl/styles.xml", `${HD}<styleSheet ${M}><numFmts count="1"><numFmt numFmtId="164" formatCode="0.0"/></numFmts><fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF101F35"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="7"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="3" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="14" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="1" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`],
    ["xl/worksheets/sheet1.xml", ark], ["xl/worksheets/sheet2.xml", ark2]
  ]), "xlsx");
}
