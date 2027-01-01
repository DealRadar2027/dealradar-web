// Tæller sidevisninger og fejl i vores egen kode. Sender kun tre ting: hvilken side, hvilken slags sted man kom fra, og datoen på et af vores egne opslag.
// Ingen cookies, ingen besøgs-id, og intet bliver gemt i browseren. Søgeord, navne og adressen på den forrige side bliver aldrig sendt.
(() => {
  const n = navigator, hent = window.fetch.bind(window), SIDST = {}, B = "https://dczaokqolbcdsktqnjzk.supabase.co/rest/v1/rpc/tael_side", K = "sb_publishable_FAJiCtREWmau1bIzPJGy7Q_hj_AfUg2";
  if (n.globalPrivacyControl || n.doNotTrack === "1" || n.webdriver && !window.PROEVE || /bot|crawl|spider|slurp|preview|lighthouse/i.test(n.userAgent) || location.hostname !== "regnskabskompasset.dk") return;
  const STEDER = [["google", /(^|\.)google\.(com|[a-z]{2}|(com|co)\.[a-z]{2})$/], ["bing", /(^|\.)bing\.com$/], ["facebook", /(^|\.)(facebook|fb)\.com$/], ["instagram", /(^|\.)instagram\.com$/], ["linkedin", /(^|\.)linkedin\.com$|^lnkd\.in$/]];
  const q = new URLSearchParams(location.search), mrk = q.get("utm_source"), dag = q.get("utm_campaign") || "";
  let kilde = "direkte", opslag = "";
  // Apps på Android melder sig med appens navn i stedet for en adresse
  const APPS = {"com.google.android.googlequicksearchbox":"google", "com.facebook.katana":"facebook", "com.instagram.android":"instagram", "com.linkedin.android":"linkedin"};
  try { const v = new URL(document.referrer).hostname; kilde = v === location.hostname ? "intern" : APPS[v] || (STEDER.find(x => x[1].test(v)) || ["anden"])[0]; } catch {}
  if (["facebook", "instagram", "linkedin"].includes(mrk)){ kilde = mrk; if (/^\d{4}-\d\d-\d\d$/.test(dag)) opslag = dag; }
  // Mærket fra opslaget bliver fjernet fra adressen, så det ikke følger med, når man deler siden
  if (mrk){ for (const k of [...q.keys()]) if (k.startsWith("utm_")) q.delete(k); history.replaceState(history.state, "", location.pathname + (q.size ? "?" + q : "") + location.hash); }
  // Kun sider, alle kan se. Personer, møder, koncerner, Watchlist og konto bliver ikke talt
  const side = () => {
    const h = location.hash.slice(1), p = location.pathname.replace(/(\.html|\/)$/, "");
    if (p && p !== "/index") return p;
    if (!h) return "/";
    if (/^\d{8}$/.test(h)) return "/virksomhed/" + h;
    return {soeg:"/soeg", lister:"/toplister", top:"/toplister", mod:"/sammenlign", "om-watchlist":"/om-watchlist"}[h.split("/")[0]];
  };
  const tael = () => {
    const s = side(); if (!s || SIDST.s === s) return; SIDST.s = s;
    hent(B, {method:"POST", keepalive:true, credentials:"omit", referrerPolicy:"no-referrer", headers:{apikey:K, "Content-Type":"application/json"}, body:JSON.stringify({p_side:s, p_kilde:kilde, p_opslag:opslag})}).catch(() => {});
    kilde = "intern"; opslag = "";
  };
  if (document.prerendering) document.addEventListener("prerenderingchange", tael, {once:true}); else tael();
  addEventListener("hashchange", tael);
  // Fejl: kun slags, sted i vores egen kode og hvilken slags side. Aldrig fejlens tekst, for den kan indeholde det, man søgte på
  const SET = new Set(), slagsSide = () => { const s = side(); return s ? "/" + s.split("/")[1] : /^#watchlist/.test(location.hash) ? "/watchlist" : "/anden"; };
  const fejl = (slags, sted) => {
    if (!/^[\w$.]{1,40}(:\d{1,6})?$/.test(sted) || SET.has(slags + sted) || SET.size >= 5) return; SET.add(slags + sted);
    hent(B.replace("tael_side", "tael_fejl"), {method:"POST", keepalive:true, credentials:"omit", referrerPolicy:"no-referrer", headers:{apikey:K, "Content-Type":"application/json"}, body:JSON.stringify({p_slags:slags, p_sted:sted, p_side:slagsSide()})}).catch(() => {});
  };
  // Den første linje i vores egen fil. Udvidelser i browseren er ikke vores fejl og bliver ikke talt
  const kode = (e, linje) => {
    const navn = ["TypeError", "ReferenceError", "RangeError", "SyntaxError", "Error"].includes(e?.name) ? e.name : "anden";
    for (const l of String(e?.stack || "").split("\n")){
      if (/(chrome|moz|safari-web)-extension:/.test(l)) return; if (!l.includes(location.origin + "/")) continue;
      const nr = l.match(/:(\d+):\d+\)?$/)?.[1], f = (l.match(/^\s*at (?:async )?(?:\w+\.)?([\w$]+) \(/) || l.match(/^(?:async\*)?([\w$]+)@/))?.[1];
      if (nr) return fejl(navn, (f || "side").slice(0, 40) + ":" + nr);
    }
    if (linje) fejl(navn, "side:" + linje);
  };
  addEventListener("error", e => { if (e.filename?.startsWith(location.origin + "/")) kode(e.error, e.lineno); });
  addEventListener("unhandledrejection", e => { if (e.reason instanceof Error && e.reason.name !== "AbortError") kode(e.reason); });
  // Svarer databasen med en fejl, tæller vi den også. Kun navnet på tabellen og koden, ikke hvad der blev spurgt om
  window.fetch = async (...a) => {
    const r = await hent(...a);
    try { const u = new URL(r.url); if (r.status >= 500 && u.origin === new URL(B).origin) fejl("svar", u.pathname.split("/").pop().replace(/\W/g, "_").slice(0, 30) + "." + r.status); } catch {}
    return r;
  };
})();
