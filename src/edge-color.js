// ---------- edge colour on the outer display of the iPhone Duo
// a safety net: where Safari does not let the content, it puts the background colour of the page. The average of the picture at the right edge of the window is taken; it is read through a buffer only next time so that it does not slow things down
let okB = null,
  okN = 0,
  okT = 0,
  okK = 0;
function edgeColor(d) {
  const c = [0, 0, 0];
  for (let i = 0; i < d.length; i++) if (i % 4 < 3) c[i % 4] += (d[i] / d.length) * 4;
  document.documentElement.style.backgroundColor = document.body.style.backgroundColor = `rgb(${c.map(Math.round)})`;
}
function margin() {
  const t = performance.now();
  if (!PL.duo || t - okT < (okK > 2 ? 1500 : 120)) return;
  okT = t;
  okK++;
  // the WebGPU engine cannot read through a buffer: the finished canvas is shrunk to a few points once the frame is submitted at the end of the task
  if (gl.engine) {
    okN = 1;
    queueMicrotask(() => {
      okB = okB || new OffscreenCanvas(1, 8).getContext('2d', { willReadFrequently: true });
      okB.drawImage(cv, Math.min(W - 2, Math.round((W * PL.vw) / PL.w)), 0, 2, Hh, 0, 0, 1, 8);
      edgeColor(okB.getImageData(0, 0, 1, 8).data);
    });
    return;
  }
  if (!okB) okB = gl.createBuffer();
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER, okB);
  if (okN) {
    const d = new Uint8Array(okN * 4);
    gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, d);
    edgeColor(d);
  }
  okN = Hh;
  gl.bufferData(gl.PIXEL_PACK_BUFFER, okN * 4, gl.STREAM_READ);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.readPixels(Math.min(W - 1, Math.round((W * PL.vw) / PL.w)), 0, 1, Hh, gl.RGBA, gl.UNSIGNED_BYTE, 0);
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
}
