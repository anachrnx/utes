// ---------- konec načítání. První obraz se chystá po kouscích a mezi nimi se čeká na grafiku, aby se načítací obrazovka hýbala dál.
// Po prvním snímku se tmavá voda rozplyne. Vzhled je v scripts/loading-screen.mjs
const clona = document.getElementById('nacitani'),
  cekat = () => clona && !document.hidden, // bez clony (testy) nebo na pozadí se nečeká, připraví se vše najednou
  nadech = async () => {
    const f = gl.jadro ? null : gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush && gl.flush();
    do await new Promise((r) => setTimeout(r));
    while (f && cekat() && gl.clientWaitSync(f, 0, 0) == gl.TIMEOUT_EXPIRED);
    if (f) gl.deleteSync(f);
    else await gl.dokresleno();
  };
{
  const podil = (v) => clona && document.documentElement.style.setProperty('--pripraveno', v.toFixed(2)),
    P = PROGRAMY.filter((p) => !PREDEM.includes(p)),
    nk = KUZE.length;
  for (const [i, p] of P.entries()) {
    while (PKO && cekat() && !gl.getProgramParameter(p.p, PKO.COMPLETION_STATUS_KHR))
      await new Promise((r) => setTimeout(r, 8));
    p.U;
    podil((0.3 * i) / P.length);
  }
  if (cekat()) await nadech();
  while (KUZE.length) {
    KUZE.shift()();
    podil(0.3 + 0.3 * (1 - KUZE.length / nk));
    if (cekat()) await nadech();
  }
  zmerPlatno();
  platna();
  kamera();
  odZacatku();
  for (let i = 0; pripravuj(); i++) {
    podil(1 - 0.4 * Math.exp(-i / 20));
    if (cekat()) await nadech();
  }
  L = { ...Ld };
  Lt = 1;
  podil(1);
}
if (clona)
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      clona.classList.add('pryc');
      setTimeout(() => clona.remove(), 1500);
    }),
  );
