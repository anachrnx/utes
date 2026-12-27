// ---------- konec načítání. První obraz se chystá po kouscích a mezi nimi se čeká na grafiku, aby se načítací obrazovka hýbala dál.
// Po prvním snímku se tmavá voda rozplyne. Vzhled je v scripts/loading-screen.mjs
const nadech = async () => {
  if (document.hidden) return; // na pozadí prohlížeč časovače brzdí a nikdo se nedívá
  const f = gl.jadro ? null : gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  gl.flush && gl.flush();
  do await new Promise((r) => setTimeout(r));
  while (f && !document.hidden && gl.clientWaitSync(f, 0, 0) == gl.TIMEOUT_EXPIRED);
  if (f) gl.deleteSync(f);
  else await gl.dokresleno();
};
{
  const podil = (v) => document.documentElement.style.setProperty('--pripraveno', v.toFixed(2)),
    P = PROGRAMY.filter((p) => !PREDEM.includes(p)),
    nk = KUZE.length;
  for (const [i, p] of P.entries()) {
    while (PKO && !document.hidden && !gl.getProgramParameter(p.p, PKO.COMPLETION_STATUS_KHR))
      await new Promise((r) => setTimeout(r, 8));
    p.U;
    podil((0.3 * i) / P.length);
  }
  await nadech();
  while (KUZE.length) {
    KUZE.shift()();
    podil(0.3 + 0.3 * (1 - KUZE.length / nk));
    await nadech();
  }
  zmerPlatno();
  platna();
  kamera();
  zadej(Ld, 0);
  for (let i = 0; prace; i++) {
    pracuj(false);
    podil(1 - 0.4 * Math.exp(-i / 20));
    await nadech();
  }
  L = { ...Ld };
  Lt = 1;
  podil(1);
}
requestAnimationFrame(() =>
  requestAnimationFrame(() => {
    const n = document.getElementById('nacitani');
    n.classList.add('pryc');
    setTimeout(() => n.remove(), 1500);
  }),
);
