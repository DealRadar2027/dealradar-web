/* ---------- Levende dele på forsiden: linjen med nye regnskaber, gættespillet og bevægelser ---------- */
const naarSet = (el, f, t = .25) => { const o = new IntersectionObserver(l => { if (l.some(x => x.isIntersecting)){ o.disconnect(); f(); } }, {threshold:t}); o.observe(el); return o; };
// Linjen: de største nye regnskaber i hele landet. Den står stille uden for skærmen, under musen, og når man trykker på pause
async function visLinje(){
  const L = $("linje"); if (L.dataset.klar) return;
  let d; try { d = await hentTop("nye"); } catch { return; }
  const l = d.o.dk?.res?.t || []; if (l.length < 4 || L.dataset.klar) return;
  L.dataset.klar = 1;
  const del = kopi => `<ul${kopi ? ' aria-hidden="true"' : ""}>${l.map(([i, v]) => { const c = d.s[i]; return `<li><a href="#${c[0]}"${kopi ? ' tabindex="-1"' : ""}><b>${esc(c[1])}</b> <span>${esc(kr(v))} i overskud</span></a></li>`; }).join("")}</ul>`;
  $("linjeSpor").innerHTML = del(false) + (roligt() ? "" : del(true));
  if (roligt()) return;
  const P = $("linjePause"); P.hidden = false;
  P.onclick = () => { const s = L.classList.toggle("stop"); P.textContent = s ? "▶" : "❚❚"; P.setAttribute("aria-label", s ? "Start linjen igen" : "Sæt linjen på pause"); };
  new IntersectionObserver(x => L.classList.toggle("ude", !x[0].isIntersecting)).observe(L);
  L.classList.add("koer");
}
// Gættespillet: to virksomheder fra toplisten over årets resultat. Følger valgt område og branche
let spil = null, stime = 0;
async function visSpil(){
  const nu = {...valg}, G = $("spil"); let d;
  try { d = await hentValg(nu); } catch { G.hidden = true; return; }
  if (nu.o !== valg.o || nu.b !== valg.b) return;
  spil = {n:nu, i:[], ...spilListe(d, nu.o)}; stime = 0;
  G.hidden = spil.l.length < 4; if (!G.hidden) nytSpil();
}
const spilListe = (d, o) => ({s:d.s, l:(d.o[o]?.res?.t || []).filter(x => x[1] > 0)});
function nytSpil(){
  const l = spil.l, par = [];
  for (let a = 0; a < l.length; a++) for (let b = a + 1; b < Math.min(l.length, a + 9); b++) if (l[a][1] > l[b][1] * 1.02) par.push([a, b]);
  if (!par.length){ $("spil").hidden = true; return; }
  let frie = par.filter(p => !spil.i.includes(p.join())); if (!frie.length){ spil.i = []; frie = par; }
  const p = frie[Math.floor(Math.random() * frie.length)]; spil.i.push(p.join());
  spil.p = Math.random() < .5 ? p : [p[1], p[0]]; spil.svar = null;
  $("spilSted").textContent = `Fra toplisten ${iOmr(valg.o)}${valg.b === "alle" ? "" : " · " + $("tBranche").selectedOptions[0].text}. Årets resultat i det nyeste regnskab.`;
  $("spilValg").innerHTML = spil.p.map((x, i) => { const c = spil.s[l[x][0]]; return `<button type="button" data-g="${i}"><b>${esc(c[1])}</b><small>${esc([c[2], c[4] && "Hele koncernen", c[3] && "Reklamebeskyttet"].filter(Boolean).join(" · "))}</small><span class="sm"><i></i></span><span class="st"></span></button>`; }).join("");
  $("spilSvar").textContent = stime ? `${stime} rigtige i træk` : "Tryk på den, du tror tjener mest."; $("spilNaeste").hidden = true; $("spilLinks").innerHTML = "";
}
function gaet(g){
  if (!spil || spil.svar != null) return; spil.svar = g;
  const v = spil.p.map(x => spil.l[x][1]), bedst = v[0] > v[1] ? 0 : 1, rigtigt = g === bedst, maks = Math.max(...v);
  stime = rigtigt ? stime + 1 : 0;
  [...$("spilValg").children].forEach((b, i) => { b.classList.add(i === bedst ? "vandt" : "tabte"); b.setAttribute("aria-disabled", "true"); b.setAttribute("aria-pressed", i === g); b.querySelector("i").style.width = Math.max(2, 100 * v[i] / maks) + "%"; b.querySelector(".st").textContent = kr(v[i]); });
  const navn = i => spil.s[spil.l[spil.p[i]][0]];
  $("spilSvar").textContent = `${rigtigt ? "Rigtigt!" : "Ikke denne gang."} ${navn(bedst)[1]} tjener mest.${stime > 1 ? ` ${stime} rigtige i træk.` : ""}`;
  $("spilLinks").innerHTML = [0, 1].map(i => `<a href="#${navn(i)[0]}">Se ${esc(navn(i)[1])}</a>`).join("");
  $("spilNaeste").hidden = false;
  const s = spil, f = topFilNavn({...s.n, n:100});   // flere at vælge mellem, når man først er i gang
  if (!s.stor){ s.stor = true; hentTop(f).then(d => { const x = spilListe(d, s.n.o); if (spil === s && x.l.length > s.l.length) s.ny = x; }).catch(() => {}); }
}
$("spilValg").onclick = e => { const b = e.target.closest("[data-g]"); if (b) gaet(+b.dataset.g); };
$("spilNaeste").onclick = () => { if (spil.ny){ Object.assign(spil, spil.ny, {ny:null, i:[]}); } nytSpil(); $("spilValg").firstElementChild?.focus({preventScroll:true}); };
// Søjlerne på toplisten vokser frem, og raketternes tal tæller op, første gang man ser dem
let barSet = null, rakSet = null;
function bevaeg(){
  if (roligt()) return;
  const T = $("tListe"); barSet?.disconnect(); T.classList.remove("gro"); barSet = naarSet(T, () => T.classList.add("gro"), .05);
  const R = $("rListe"); if (rakSet || !R.children.length) return;
  rakSet = naarSet(R, () => R.querySelectorAll("b").forEach(b => {
    const hel = b.textContent, m = hel.match(/\d[\d.]*/); if (!m) return; const til = +m[0].replace(/\./g, ""), fra = performance.now();
    const trin = nu => { const k = Math.min(1, (nu - fra) / 900); b.textContent = k < 1 ? hel.replace(m[0], fmt(Math.round(til * (1 - (1 - k) ** 3)))) : hel; if (k < 1) requestAnimationFrame(trin); }; requestAnimationFrame(trin);
  }), .3);
}
