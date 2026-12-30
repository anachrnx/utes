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
// na WebGPU se během načítání nasucho projdou všechny kreslicí cesty útesu a sesbírané roury se přeloží souběžně přes createRenderPipelineAsync
async function pripravRouryWebGPU() {
  for (const p of PROGRAMY) p.U;
  zelTex();
  const sn0 = SNIM,
    l0 = L,
    sv0 = SVIT,
    vy0 = VYR;
  SNIM = -1;
  L = { ...SVL, noc: 1 };
  SVIT = 0;
  gl.zaznamRour(true);
  try {
    for (const f of [...KUZE, ...KUZE_POZDEJI]) if (f.zaznam) f.zaznam();
    // stíny útesu, ryb i murény
    stinyKrok(SVL);
    stinP = null;
    stinK = '';
    const vzorD = Object.values(HOTOVE)[0];
    gl.bindFramebuffer(gl.FRAMEBUFFER, F_SR);
    gl.viewport(0, 0, SR, SR);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.depthFunc(gl.LEQUAL);
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.BLEND);
    jed(pMuSt);
    un({ uVP: MR, uBo: new Float32Array(96), uNa: new Float32Array(96), uMu: [0, 0, 0, 0] });
    kresli(MUSIT);
    if (vzorD) {
      jed(pRSt);
      un({ uStR: 1, uVP: MR });
      kresli(vzorD.DAL.TELO);
    }
    // tvar útesu (s ořezem zadních stěn i bez něj)
    tvar();
    gl.bindFramebuffer(gl.FRAMEBUFFER, R.pf);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.depthFunc(gl.LEQUAL);
    gl.disable(gl.CULL_FACE);
    jed(pTvar);
    kresli(KORAL);
    tvarK = '';
    // dílek útesu a jeho dokončení (pTvor/pKoral/pRasy i na prvním dni nebo mimo korály)
    dilek(OBRAZY[0], 0, 0, SVL, 1, 1, 0, JIZVY);
    const s0 = svet(SVL);
    gl.bindFramebuffer(gl.FRAMEBUFFER, R.ms.f);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.depthFunc(gl.LEQUAL);
    gl.disable(gl.BLEND);
    gl.disable(gl.CULL_FACE);
    jed(pKoral);
    un({ ...s0, uPN: T_PN, uPA: T_PA });
    kresli(KORAL);
    jed(pTvor);
    un({ ...s0, uDet: T_DET });
    kresli(TV.vetev);
    if (RASY.length) {
      jed(pRasy);
      un({ ...s0, uTl: 1 });
      gl.bindVertexArray(RASY[0].va);
      gl.drawElementsInstanced(gl.TRIANGLES, RASY[0].m, gl.UNSIGNED_SHORT, 0, 1);
    }
    gl.disable(gl.DEPTH_TEST);
    dokonci(OBRAZY[0], SVL, 0);
    OBRAZY[0].hot = false;
    // kaustika, paprsky, rozmaz a závěrečné složení (jedna vrstva i prolnutí dvou vrstev)
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, F_KAU);
    gl.viewport(0, 0, KN, KN);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    jed(pKau);
    kresli(kau);
    gl.disable(gl.BLEND);
    post(R.fp1, R.qw, R.qh, pPap, { ...s0, uIVP: IVP, uHl: R.pd });
    post(R.fp2, R.qw, R.qh, pRoH, { uX: R.p1, uD: [1 / R.qw, 0] });
    const m0 = OBRAZY[0],
      finU = {
        ...s0,
        uIVP: IVP,
        uHl: R.pd,
        uPa: R.p1,
        uZ0: m0.v0,
        uZ1: m0.v1,
        uVPa: VP,
        uHa: m0.d,
        uMk: m0.mk,
        uGa: m0.g1,
        uOa: OKO,
        uW0: m0.v0,
        uW1: m0.v1,
        uVPb: VP,
        uHb: m0.d,
        uMl: m0.mk,
        uGb: m0.g1,
        uOb: OKO,
        uA: SVL.S,
        uKA: SVL.uKau,
        uDet: T_DET,
        uPr: 0,
        uAl: 1,
        uZa: 0,
      };
    post(null, W, Hh, pFin, finU);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    post(null, W, Hh, pFin, finU);
    gl.disable(gl.BLEND);
    // vrstva života: ryby, svítící orgán, sasanka, muréna s dírou, drobní živočichové, nepořádek, úlomek, kareta, manta a složení pVrs
    const s = { ...s0, uVPc: VP, uIVPc: IVP, uHl: R.pd, uPa: R.p1 },
      bod = [OKO[0], OKO[1], 0],
      mRyba = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, ...bod, 1]),
      sk = [
        OBD(1, bod, 2, { M: JED, f: 0 }),
        OBD(4, bod, 2, { M: JED, N: { typ: 'hvezda', p: bod, obr: 0 } }),
        OBD(5, bod, 2, { M: JED, N: { typ: 'lahev', p: bod, obr: 0 } }),
        OBD(8, bod, 2, { M: JED, u: { sit: SIT.hvezda } }),
        {
          had: { B: new Float32Array(96), N: new Float32Array(96), mu: 0, sous: 0, sou: 0, de: 0 },
          dira: DIRY[0] || { p: bod, n: [0, 0, 1], r: 2, f: 0 },
          p: bod,
          rr: 9,
          dl: 9,
          d: { vel: 1 },
          k: 1,
        },
        { manta: true, kdo: 'zelva', p: bod, rr: 29, fl: 0, gl: 0, zab: 1, hy: 0, hx: 0, MF: JED },
        { manta: true, kdo: 'manta', p: bod, rr: 62, fl: 0, zb: 1, MF: JED },
      ];
    if (SAS) sk.push({ sas: true, p: bod, rr: 9, d: { vel: 1 }, k: 1 });
    if (vzorD) {
      const fz = [0, 0.35, 0.7, 1.05].find((x) => Math.sin(T * (1.1 + x * 0.12) + x * 5 + bod[0] * 0.05) > 0.2) || 0;
      sk.push({
        p: bod,
        rr: 9,
        dl: 5,
        k: 1,
        d: { ...vzorD, cis: 5, kuze: true },
        MF: mRyba,
        PLV: [0, 0, 0, 1],
        OH: [0, 0, 0, 0],
        fl: 0,
        cf: 0,
        fz,
        ind: [0, 1, 0, 0],
      });
    }
    if (window.rybaVrstva) rybaVrstva(s, sk);
    // medúzy (přední stěna, třásně a ramena, zadní stěna)
    if (SMECKY.length) {
      SMECKY.push({ c: bod, R: [1, 1, 1], M: [{ ...SMECKY[0].M[0], p: bod, al: 1, k: 2 }] });
      try {
        medVrstvy(s)(0);
      } finally {
        SMECKY.pop();
      }
    }
    // částice (sníh, krmení, tření, bubliny)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, W, Hh);
    jed(pBod);
    un({ ...s, uRoz: [W, Hh] });
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.bindVertexArray(B_VA);
    gl.drawArrays(gl.POINTS, 0, 1);
    gl.bindVertexArray(null);
    gl.disable(gl.BLEND);
    treniKresli(s, true);
  } finally {
    gl.zaznamRour(false);
    SNIM = sn0;
    L = l0;
    SVIT = sv0;
    VYR = vy0;
  }
  await gl.pripravRoury();
}
{
  const podil = (v) => document.documentElement.style.setProperty('--pripraveno', v.toFixed(2)),
    P = PROGRAMY.filter((p) => !PREDEM.includes(p)),
    nk = KUZE.length;
  if (gl.zaznamRour && !gl.roury.stare) {
    zmerPlatno();
    platna();
    kamera();
    odZacatku();
    podil(0.1);
    await pripravRouryWebGPU();
    podil(0.3);
    await nadech();
    while (KUZE.length) {
      KUZE.shift()();
      podil(0.3 + 0.3 * (1 - KUZE.length / nk));
      await nadech();
    }
    // co se změnilo, než se přeložily roury, je v prvním obraze rovnou; vydání se číslují znovu, stejně jako na WebGL2
    vydN = 0;
    odZacatku();
  } else {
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
    odZacatku();
  }
  for (let i = 0; pripravuj(); i++) {
    podil(1 - 0.4 * Math.exp(-i / 20));
    await nadech();
  }
  L = { ...Ld };
  Lt = 1;
  podil(1);
  if (gl.spustRoury) gl.spustRoury();
}
requestAnimationFrame(() =>
  requestAnimationFrame(() => {
    const n = document.getElementById('nacitani');
    n.classList.add('pryc');
    setTimeout(() => n.remove(), 1500);
  }),
);
