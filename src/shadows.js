let stinP = null; // rozpracované stíny
function stinyKrok(l) {
  const S = l.S,
    k = S.map((x) => x.toFixed(4)).join() + DNU + '/' + KORUB;
  if (k == stinK) return true;
  if (!stinP || stinP.k != k) {
    const up = Math.abs(S[1]) > 0.95 ? [0, 0, 1] : [0, 1, 0],
      c = [0, -60, 0],
      e = [-10, -60, -140],
      ko = KOR.filter((q) => q.v);
    const kus = [];
    for (let i = 0; i < UTES.length; i += 2) kus.push({ u: UTES.slice(i, i + 2) });
    for (let i = 0; i < ko.length; i += 9) kus.push({ k: ko.slice(i, i + 9) });
    kus.push({ d: [STENA, ...UTES.slice(0, 2)] }, { d: UTES.slice(2) });
    stinP = {
      k,
      kus,
      i: 0,
      MB: mul(orto(62, 1, 420, 124), pohled([c[0] + S[0] * 210, c[1] + S[1] * 210, c[2] + S[2] * 210], c, up)),
      MD: mul(orto(290, 1, 1100), pohled([e[0] + S[0] * 550, e[1] + S[1] * 550, e[2] + S[2] * 550], e, up)),
      d0: true,
    };
  }
  const p = stinP,
    q = p.kus[p.i],
    v0 = gl.vynechane || 0;
  jed(pStin);
  gl.enable(gl.DEPTH_TEST);
  gl.depthMask(true);
  gl.depthFunc(gl.LEQUAL);
  gl.disable(gl.CULL_FACE);
  gl.enable(gl.POLYGON_OFFSET_FILL);
  gl.polygonOffset(1.5, 2);
  un({ uM: JED });
  if (q.d) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, SV2.f);
    gl.viewport(0, 0, SD, SD);
    if (p.d0) {
      gl.clear(gl.DEPTH_BUFFER_BIT);
      p.d0 = false;
    }
    un({ uVP: p.MD });
    for (const s of q.d) {
      un({ uMer: s.mer });
      kresli(s, s.vid);
    }
  } else {
    gl.bindFramebuffer(gl.FRAMEBUFFER, SM2.f);
    gl.viewport(0, 0, SB, SBH);
    if (!p.i) gl.clear(gl.DEPTH_BUFFER_BIT);
    un({ uVP: p.MB });
    for (const s of q.u || []) {
      un({ uMer: s.mer });
      kresli(s);
    }
    for (const c of q.k || []) {
      const t = c.jm == 'koral' ? KORAL : TV[c.jm];
      un({ uM: c.M, uMer: t.mer });
      kresli(t);
    }
    un({ uM: JED });
  }
  gl.disable(gl.POLYGON_OFFSET_FILL);
  if ((gl.vynechane || 0) != v0) {
    stinP = null;
    return false;
  }
  if (++p.i < p.kus.length) return false;
  [SM, SM2] = [SM2, SM];
  [SV, SV2] = [SV2, SV];
  MB = p.MB;
  MD = p.MD;
  stinK = k;
  stinP = null;
  return true;
}
function stinRyby() {
  const S = L.S,
    up = Math.abs(S[1]) > 0.95 ? [0, 0, 1] : [0, 1, 0];
  gl.bindFramebuffer(gl.FRAMEBUFFER, F_SR);
  gl.viewport(0, 0, SR, SR);
  gl.enable(gl.DEPTH_TEST);
  gl.depthMask(true);
  gl.depthFunc(gl.LEQUAL);
  gl.clear(gl.DEPTH_BUFFER_BIT);
  if (window.rybaStin && !X('ryba0')) MR = rybaStin(S, up);
}
