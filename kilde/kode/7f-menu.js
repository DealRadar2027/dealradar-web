/* ---------- Menuen med de tre streger, og genveje til de enkelte dele af forsiden ---------- */
const HOP = [["toplister", "Top 10", "De største virksomheder"], ["kamp", "Lokalt opgør", "To virksomheder dyster"], ["loeb", "Kapløbet", "Fem år på få sekunder"], ["duel", "Kommune-duel", "Din kommune mod en anden"], ["spil", "Hvem tjener mest?", "Gæt med"], ["plus", "Fra minus til plus", "De vendte underskud til overskud"], ["nye", "Nye regnskaber", "De seneste, der er kommet"], ["frem", "Største fremgang", "Målt i kroner"], ["raketter", "Årets raketter", "Én fra hver region"], ["forstaa", "Forstå et regnskab", "På 1 minut"]];
for (const id of ["menuHop", "skufHop"]) $(id).innerHTML = HOP.map(([k, t, u]) => `<li><button type="button" data-hop="${k}"><span>${t}<small>${u}</small></span></button></li>`).join("");
let hopNr = 0;
function hopHen(id){   // ruller hen til delen og retter til, mens resten af siden bliver hentet
  const el = $(id), nr = ++hopNr, slut = performance.now() + 5000; let set = 0, stop = false; const af = () => { stop = true; };
  if (id === "duel" || id === "loeb"){ sjovSet = true; visSjov(); }
  for (const x of ["wheel", "touchstart", "keydown"]) addEventListener(x, af, {once:true, passive:true});
  const t = () => {
    if (stop || nr !== hopNr || $("forside").hidden) return;
    if (!el.hidden && Math.abs(el.getBoundingClientRect().top - 16) > 4){ scrollTo({top:el.getBoundingClientRect().top + scrollY - 16, behavior:"instant"}); }
    if (!el.hidden && !set){ set = performance.now(); el.setAttribute("tabindex", "-1"); el.focus({preventScroll:true}); if (!roligt()) el.animate([{outline:"3px solid var(--champ)", outlineOffset:"4px"}, {outline:"3px solid transparent", outlineOffset:"4px"}], {duration:1600}); }
    if (performance.now() < (set ? set + 1800 : slut)) setTimeout(t, 120);
  }; t();
}
function tilWidget(id){
  const o = id === "duel" && valg.o.startsWith("k-") ? "dk" : valg.o, her = !$("forside").hidden && !kunTop && !$("forside").classList.contains("venter");
  if (her && o === valg.o) return hopHen(id);
  hopTil = id; const h = hashTil(false, {...valg, o}, o !== valg.o);
  if (her){ history.pushState(null, "", h); vis(); } else location.hash = h;
}
addEventListener("click", e => { const b = e.target.closest?.("[data-hop]"); if (!b) return; if ($("skuffe").open) $("skuffe").close(); tilWidget(b.dataset.hop); });
$("menuFold").onclick = () => { const U = $("menuUnder"); U.hidden = !U.hidden; $("menuFold").setAttribute("aria-expanded", !U.hidden); $("menuO").href = hashTil(false); };
$("skufKnap").onclick = () => {
  $("skufO").href = hashTil(false); $("skufL").href = hashTil(true);
  const klar = !$("forside").hidden && !$("forside").classList.contains("venter") && !kunTop;   // dele uden tal i det valgte område bliver ikke vist som genvej
  for (const b of $("skufHop").querySelectorAll("button")) b.parentNode.hidden = klar && ["spil", "raketter"].includes(b.dataset.hop) && $(b.dataset.hop).hidden;
  $("skuffe").showModal(); $("skuffe").scrollTop = 0;
};
$("skufLuk").onclick = () => $("skuffe").close();
$("skuffe").onclick = e => { if (e.target === $("skuffe") && e.clientX > $("skuffe").getBoundingClientRect().right || e.target.closest("a")) $("skuffe").close(); };
addEventListener("hashchange", () => { if ($("skuffe").open) $("skuffe").close(); });
if (new URLSearchParams(location.search).has("spil")){ hopTil = "spil"; history.replaceState(null, "", location.pathname + location.hash); }   // delt fra gættespillet
