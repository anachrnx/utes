let shadowP = null; // shadows in progress
function shadowsStep(l) {
  const S = l.S,
    k = S.map((x) => x.toFixed(4)).join() + DAYS + '/' + CORAL_LOSS;
  if (k == shadowK) return true;
  if (!shadowP || shadowP.k != k) {
    const up = Math.abs(S[1]) > 0.95 ? [0, 0, 1] : [0, 1, 0],
      c = [0, -60, 0],
      e = [-10, -60, -140],
      ko = CORALS.filter((q) => q.v);
    const chunk = [];
    for (let i = 0; i < REEF_PARTS_MESH.length; i += 2) chunk.push({ u: REEF_PARTS_MESH.slice(i, i + 2) });
    for (let i = 0; i < ko.length; i += 9) chunk.push({ k: ko.slice(i, i + 9) });
    chunk.push({ d: [WALL, ...REEF_PARTS_MESH.slice(0, 2)] }, { d: REEF_PARTS_MESH.slice(2) });
    shadowP = {
      k,
      chunk,
      i: 0,
      MB: mul(ortho(62, 1, 420, 124), viewDir([c[0] + S[0] * 210, c[1] + S[1] * 210, c[2] + S[2] * 210], c, up)),
      MD: mul(ortho(290, 1, 1100), viewDir([e[0] + S[0] * 550, e[1] + S[1] * 550, e[2] + S[2] * 550], e, up)),
      d0: true,
    };
  }
  const p = shadowP,
    q = p.chunk[p.i],
    v0 = gl.omitted || 0;
  identityOf(pShadow);
  gl.enable(gl.DEPTH_TEST);
  gl.depthMask(true);
  gl.depthFunc(gl.LEQUAL);
  gl.disable(gl.CULL_FACE);
  gl.enable(gl.POLYGON_OFFSET_FILL);
  gl.polygonOffset(1.5, 2);
  un({ uM: IDENTITY });
  if (q.d) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, SV2.f);
    gl.viewport(0, 0, SD, SD);
    if (p.d0) {
      gl.clear(gl.DEPTH_BUFFER_BIT);
      p.d0 = false;
    }
    un({ uVP: p.MD });
    for (const s of q.d) {
      un({ uScale: s.scale });
      draw(s, s.visibleNow);
    }
  } else {
    gl.bindFramebuffer(gl.FRAMEBUFFER, SM2.f);
    gl.viewport(0, 0, SB, SHADOW_H);
    if (!p.i) gl.clear(gl.DEPTH_BUFFER_BIT);
    un({ uVP: p.MB });
    for (const s of q.u || []) {
      un({ uScale: s.scale });
      draw(s);
    }
    for (const c of q.k || []) {
      const t = c.kind == 'coral' ? CORAL : TV[c.kind];
      un({ uM: c.M, uScale: t.scale });
      draw(t);
    }
    un({ uM: IDENTITY });
  }
  gl.disable(gl.POLYGON_OFFSET_FILL);
  if ((gl.omitted || 0) != v0) {
    shadowP = null;
    return false;
  }
  if (++p.i < p.chunk.length) return false;
  [SM, SM2] = [SM2, SM];
  [SV, SV2] = [SV2, SV];
  MB = p.MB;
  MD = p.MD;
  shadowK = k;
  shadowP = null;
  return true;
}
function shadowFish() {
  const S = L.S,
    up = Math.abs(S[1]) > 0.95 ? [0, 0, 1] : [0, 1, 0];
  gl.bindFramebuffer(gl.FRAMEBUFFER, F_SHADOW_FISH);
  gl.viewport(0, 0, SR, SR);
  gl.enable(gl.DEPTH_TEST);
  gl.depthMask(true);
  gl.depthFunc(gl.LEQUAL);
  gl.clear(gl.DEPTH_BUFFER_BIT);
  if (window.fishShadow && !X('fish0')) MR = fishShadow(S, up);
}
