/* ---------- Hurtig søgning: Cmd/Ctrl + K ---------- */
{
  const D = $("kc"), Q = $("kcQ"), L = $("kcL"); let l = [], n = 0, ur, stop;
  if (!/Mac|iPhone|iPad/.test(navigator.platform)) $("kcKnap").querySelector("kbd").textContent = "Ctrl K";
  const til = h => () => { location.hash = h; };
  const handlinger = () => {
    const c = /^#(\d{8})$/.exec(location.hash)?.[1], navn = c && $("fi").querySelector("h2")?.textContent, inde = !!login();
    return [...(c && $("pFaner") ? [["Sammenlign " + navn + " med en anden", "Handling", til("#mod/" + c)], ["Se regnskabet", "Handling", () => { visPf("regnskab", true); }], ["Se ejere og ledelse", "Handling", () => { visPf("ejere", true); }]] : []),
      ...(inde ? [["Watchlist", "Gå til", til("#watchlist")], ["Mine virksomheder", "Gå til", til("#watchlist/virksomheder")], ["Mulighedskompasset", "Gå til", til("#watchlist/muligheder")], ["Opfølgning", "Gå til", til("#watchlist/opfoelgning")], ["Mine søgninger", "Gå til", til("#watchlist/soegninger")]] : []),
      ["Overblik", "Gå til", til("#")], ["Find virksomhed", "Gå til", til("#soeg")], ["Toplister", "Gå til", til("#lister")], ["Erhvervspulsen", "Gå til", til("#puls")], ["Brancher", "Gå til", til("#branche")], ["Sammenlign virksomheder", "Gå til", til("#mod")], ["Om Watchlist", "Gå til", til("#om-watchlist")], ["Så meget er med", "Gå til", til("#daekning")], [inde ? "Min konto" : "Log ind", "Gå til", til(inde ? "#watchlist/konto" : "#raadgiver")],
      document.documentElement.dataset.tema === "moerk" ? ["Skift til lys", "Udseende", () => saetTema("lys")] : ["Skift til mørk", "Udseende", () => saetTema("moerk")]].map(([t, s, f]) => ({t, s, f}));
  };
  const maerk = i => { n = i; [...L.children].forEach((x, j) => x.setAttribute("aria-selected", j === i)); if (l[i]){ Q.setAttribute("aria-activedescendant", "kc" + i); L.children[i].scrollIntoView({block:"nearest"}); } else Q.removeAttribute("aria-activedescendant"); };
  const vis = (firmaer, tekst) => {
    const q = Q.value.trim().toLowerCase();
    l = [...firmaer, ...handlinger().filter(x => !q || x.t.toLowerCase().includes(q))];
    L.innerHTML = l.length ? l.map((x, i) => `<li role="option" id="kc${i}" data-i="${i}"><span>${esc(x.t)}</span><small>${esc(x.s)}</small></li>`).join("") : `<li role="presentation">${tekst || "Vi fandt ingen."}</li>`;
    maerk(0);
  };
  const soeg = async () => {
    const q = Q.value.trim(); stop?.abort(); if (q.length < 2) return vis([]);
    const c = stop = new AbortController(); let f = [];
    try { f = await hentForslag(q, c.signal); } catch(e){ if (e.name === "AbortError") return; if (D.open) vis([], "Søgningen virker ikke lige nu. Prøv igen."); return; }
    if (c.signal.aborted || !D.open) return;
    const u = f.map(r => ({t:r.navn, s:(r.gaet ? "Mente du? · " : "") + [r.bynavn, "CVR " + r.cvr].filter(Boolean).join(" · "), f:til("#" + r.cvr)}));
    if (erPerson(q)) u[f[0]?.gaet ? "unshift" : "push"]({t:`Søg efter personen “${q}”`, s:"Person", f:() => { pValgt = true; nyt = null; kunNye = false; writeForm({q}); listeTop = 0; if (location.hash === "#soeg") load(true); else { listeHentet = false; location.hash = "#soeg"; } }});
    vis(u);
  };
  const aabn = () => { if (D.open) return; Q.value = ""; vis([]); D.showModal(); Q.focus(); };
  const vaelg = i => { const x = l[i]; if (!x) return; stop?.abort(); D.close(); x.f(); };
  $("kcKnap").onclick = aabn;
  addEventListener("keydown", e => {
    if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === "k"){ e.preventDefault(); D.open ? D.close() : aabn(); }
    else if (e.key === "/" && !e.metaKey && !e.ctrlKey && !e.altKey && !D.open && !e.target.closest?.("input,textarea,select")){ e.preventDefault(); aabn(); }
  });
  Q.addEventListener("input", () => { clearTimeout(ur); ur = setTimeout(soeg, 180); });
  Q.addEventListener("keydown", e => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp"){ e.preventDefault(); if (l.length) maerk((n + (e.key === "ArrowDown" ? 1 : l.length - 1)) % l.length); }
    else if (e.key === "Enter"){ e.preventDefault(); vaelg(n); }
    else if (e.key === "Escape"){ e.preventDefault(); D.close(); }
  });
  L.onclick = e => { const x = e.target.closest("[data-i]"); if (x) vaelg(+x.dataset.i); };
  D.addEventListener("click", e => { if (e.target === D) D.close(); });
}
