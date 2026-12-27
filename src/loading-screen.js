// ---------- konec načítání: první snímek už je na obrazovce, tmavá voda se nad ním rozplyne. Vzhled je v scripts/loading-screen.mjs
requestAnimationFrame(() =>
  requestAnimationFrame(() => {
    const n = document.getElementById('nacitani');
    n.classList.add('pryc');
    setTimeout(() => n.remove(), 1500);
  }),
);
