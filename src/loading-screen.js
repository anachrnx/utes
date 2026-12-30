// ---------- end of loading. The first picture is prepared in pieces and between them it waits for the graphics, so that the loading screen keeps moving.
// After the first frame the dark water fades away. The look is in scripts/loading-screen.mjs
const inhale = async () => {
  if (document.hidden) return; // in the background the browser slows timers down and nobody is watching
  const f = gl.engine ? null : gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  gl.flush && gl.flush();
  do await new Promise((r) => setTimeout(r));
  while (f && !document.hidden && gl.clientWaitSync(f, 0, 0) == gl.TIMEOUT_EXPIRED);
  if (f) gl.deleteSync(f);
  else await gl.drawnDone();
};
// on WebGPU all the drawing paths of the reef are walked through dry during loading and the collected pipelines are compiled in parallel through createRenderPipelineAsync
async function preparePipelinesWebGPU() {
  for (const p of PROGRAMS) p.U;
  turtleTex();
  const frame0 = FRAME_NO,
    l0 = L,
    glow0 = GLOW,
    view0 = VIEW_RECT;
  FRAME_NO = -1;
  L = { ...NOW_LIGHT, night: 1 };
  GLOW = 0;
  gl.pipelineRecord(true);
  try {
    for (const f of [...SKINS, ...SKINS_LATER]) if (f.recording) f.recording();
    // shadows of the reef, fish and the moray
    shadowsStep(NOW_LIGHT);
    shadowP = null;
    shadowK = '';
    const patternD = Object.values(READY)[0];
    gl.bindFramebuffer(gl.FRAMEBUFFER, F_SHADOW_FISH);
    gl.viewport(0, 0, SR, SR);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.depthFunc(gl.LEQUAL);
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.BLEND);
    identityOf(pMorayShadow);
    un({ uVP: MR, uBo: new Float32Array(96), uNa: new Float32Array(96), uMu: [0, 0, 0, 0] });
    draw(MORAY_MESH);
    if (patternD) {
      identityOf(pFishShadow);
      un({ uStR: 1, uVP: MR });
      draw(patternD.FARTHER.BODY);
    }
    // shape of the reef (with the back walls clipped and without)
    resizeAll();
    gl.bindFramebuffer(gl.FRAMEBUFFER, R.pf);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.depthFunc(gl.LEQUAL);
    gl.disable(gl.CULL_FACE);
    identityOf(pShape);
    draw(CORAL);
    shapeK = '';
    // a tile of the reef and its finishing (pCreature/pCoral/pAlgae even on the first day or outside corals)
    segmentPart(PICTURES[0], 0, 0, NOW_LIGHT, 1, 1, 0, SCARS);
    const s0 = world(NOW_LIGHT);
    gl.bindFramebuffer(gl.FRAMEBUFFER, R.ms.f);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.depthFunc(gl.LEQUAL);
    gl.disable(gl.BLEND);
    gl.disable(gl.CULL_FACE);
    identityOf(pCoral);
    un({ ...s0, uPN: T_ROCK_NORMAL, uPA: T_ROCK_ALGAE });
    draw(CORAL);
    identityOf(pCreature);
    un({ ...s0, uDet: T_DET });
    draw(TV.branch);
    if (ALGAE_PATCHES.length) {
      identityOf(pAlgae);
      un({ ...s0, uTl: 1 });
      gl.bindVertexArray(ALGAE_PATCHES[0].va);
      gl.drawElementsInstanced(gl.TRIANGLES, ALGAE_PATCHES[0].m, gl.UNSIGNED_SHORT, 0, 1);
    }
    gl.disable(gl.DEPTH_TEST);
    finish(PICTURES[0], NOW_LIGHT, 0);
    PICTURES[0].hot = false;
    // caustics, rays, blur and the final composition (one layer and a cross-fade of two layers)
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, F_CAUSTICS);
    gl.viewport(0, 0, KN, KN);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    identityOf(pCaustics);
    draw(causticsPass);
    gl.disable(gl.BLEND);
    post(R.fp1, R.qw, R.qh, pRays, { ...s0, uIVP: IVP, uDepth: R.pd });
    post(R.fp2, R.qw, R.qh, pRoH, { uX: R.p1, uD: [1 / R.qw, 0] });
    const m0 = PICTURES[0],
      finU = {
        ...s0,
        uIVP: IVP,
        uDepth: R.pd,
        uPa: R.p1,
        uZ0: m0.v0,
        uZ1: m0.v1,
        uVPa: VP,
        uHa: m0.d,
        uMk: m0.mk,
        uGa: m0.g1,
        uOa: EYE,
        uW0: m0.v0,
        uW1: m0.v1,
        uVPb: VP,
        uHb: m0.d,
        uMl: m0.mk,
        uGb: m0.g1,
        uOb: EYE,
        uA: NOW_LIGHT.S,
        uKA: NOW_LIGHT.uCaustics,
        uDet: T_DET,
        uPr: 0,
        uAl: 1,
        uZa: 0,
      };
    post(null, W, Hh, pFinal, finU);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    post(null, W, Hh, pFinal, finU);
    gl.disable(gl.BLEND);
    // layer of life: fish, light organ, anemone, moray with its hole, small creatures, litter, fragment, turtle, manta and composition pVrs
    const s = { ...s0, uVPc: VP, uIVPc: IVP, uDepth: R.pd, uPa: R.p1 },
      point = [EYE[0], EYE[1], 0],
      mFish = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, ...point, 1]),
      sk = [
        OBSTACLE_BODY(1, point, 2, { M: IDENTITY, f: 0 }),
        OBSTACLE_BODY(4, point, 2, { M: IDENTITY, N: { type: 'starfish', p: point, image: 0 } }),
        OBSTACLE_BODY(5, point, 2, { M: IDENTITY, N: { type: 'bottle', p: point, image: 0 } }),
        OBSTACLE_BODY(8, point, 2, { M: IDENTITY, u: { mesh: MESH.starfish } }),
        {
          eel: { B: new Float32Array(96), N: new Float32Array(96), mu: 0, neighbors: 0, sunUp: 0, de: 0 },
          hole: HOLES[0] || { p: point, n: [0, 0, 1], r: 2, f: 0 },
          p: point,
          rr: 9,
          len: 9,
          d: { sizeF: 1 },
          k: 1,
        },
        { manta: true, who: 'turtle', p: point, rr: 29, fl: 0, gl: 0, onceFired: 1, hy: 0, hx: 0, MF: IDENTITY },
        { manta: true, who: 'manta', p: point, rr: 62, fl: 0, zb: 1, MF: IDENTITY },
      ];
    if (ANEMONE) sk.push({ homeAnemone: true, p: point, rr: 9, d: { sizeF: 1 }, k: 1 });
    if (patternD) {
      const fz = [0, 0.35, 0.7, 1.05].find((x) => Math.sin(T * (1.1 + x * 0.12) + x * 5 + point[0] * 0.05) > 0.2) || 0;
      sk.push({
        p: point,
        rr: 9,
        len: 5,
        k: 1,
        d: { ...patternD, numParam: 5, skin: true },
        MF: mFish,
        SWIM: [0, 0, 0, 1],
        OH: [0, 0, 0, 0],
        fl: 0,
        cf: 0,
        fz,
        ind: [0, 1, 0, 0],
      });
    }
    if (window.fishLayer) fishLayer(s, sk);
    // jellyfish (front wall, tentacles and arms, back wall)
    if (JELLY_GROUPS.length) {
      JELLY_GROUPS.push({ c: point, R: [1, 1, 1], M: [{ ...JELLY_GROUPS[0].M[0], p: point, al: 1, k: 2 }] });
      try {
        jellyLayers(s)(0);
      } finally {
        JELLY_GROUPS.pop();
      }
    }
    // particles (snow, feeding, spawning, bubbles)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, W, Hh);
    identityOf(pPoint);
    un({ ...s, uRes: [W, Hh] });
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.bindVertexArray(BLOOD_VA);
    gl.drawArrays(gl.POINTS, 0, 1);
    gl.bindVertexArray(null);
    gl.disable(gl.BLEND);
    spawningDraw(s, true);
  } finally {
    gl.pipelineRecord(false);
    FRAME_NO = frame0;
    L = l0;
    GLOW = glow0;
    VIEW_RECT = view0;
  }
  await gl.preparePipelines();
}
{
  const ratio = (v) => document.documentElement.style.setProperty('--prepared', v.toFixed(2)),
    P = PROGRAMS.filter((p) => !AHEAD.includes(p)),
    nk = SKINS.length;
  if (gl.pipelineRecord && !gl.pipelines.old) {
    measureCanvas();
    resizeTargets();
    camera();
    sinceStart();
    ratio(0.1);
    await preparePipelinesWebGPU();
    ratio(0.3);
    await inhale();
    while (SKINS.length) {
      SKINS.shift()();
      ratio(0.3 + 0.3 * (1 - SKINS.length / nk));
      await inhale();
    }
    // what changed before the pipelines were compiled is in the first picture right away; releases are numbered again, same as on WebGL2
    issueN = 0;
    sinceStart();
  } else {
    for (const [i, p] of P.entries()) {
      while (
        PARALLEL_COMPILE &&
        !document.hidden &&
        !gl.getProgramParameter(p.p, PARALLEL_COMPILE.COMPLETION_STATUS_KHR)
      )
        await new Promise((r) => setTimeout(r, 8));
      p.U;
      ratio((0.3 * i) / P.length);
    }
    await inhale();
    while (SKINS.length) {
      SKINS.shift()();
      ratio(0.3 + 0.3 * (1 - SKINS.length / nk));
      await inhale();
    }
    measureCanvas();
    resizeTargets();
    camera();
    sinceStart();
  }
  for (let i = 0; preparing(); i++) {
    ratio(1 - 0.4 * Math.exp(-i / 20));
    await inhale();
  }
  L = { ...Ld };
  Lt = 1;
  ratio(1);
  if (gl.launchPipelines) gl.launchPipelines();
}
requestAnimationFrame(() =>
  requestAnimationFrame(() => {
    const n = document.getElementById('loading');
    n.classList.add('gone');
    setTimeout(() => n.remove(), 1500);
  }),
);
