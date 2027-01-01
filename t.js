// Tæller sidevisninger. Sender kun tre ting: hvilken side, hvilken slags sted man kom fra, og datoen på et af vores egne opslag.
// Ingen cookies, ingen besøgs-id, og intet bliver gemt i browseren. Søgeord, navne og adressen på den forrige side bliver aldrig sendt.
(() => {
  const n = navigator, SIDST = {}, B = "https://dczaokqolbcdsktqnjzk.supabase.co/rest/v1/rpc/tael_side", K = "sb_publishable_FAJiCtREWmau1bIzPJGy7Q_hj_AfUg2";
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
    fetch(B, {method:"POST", keepalive:true, credentials:"omit", referrerPolicy:"no-referrer", headers:{apikey:K, "Content-Type":"application/json"}, body:JSON.stringify({p_side:s, p_kilde:kilde, p_opslag:opslag})}).catch(() => {});
    kilde = "intern"; opslag = "";
  };
  if (document.prerendering) document.addEventListener("prerenderingchange", tael, {once:true}); else tael();
  addEventListener("hashchange", tael);
})();
