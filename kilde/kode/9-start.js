/* ---------- Start ---------- */
try {
  const s = JSON.parse(localStorage.getItem("dealradar3") || "null");
  if (s){ writeForm(s.f || {}); if (s.sort) sort = s.sort; }
} catch {}
head();
history.scrollRestoration = "manual";
fraMail().finally(() => { visLogin(); vis(); setTimeout(() => { if ($("raadgiver").hidden) tjekNyt(); }, 1500); });
}
