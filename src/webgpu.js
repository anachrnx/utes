// ---------- WebGPU engine. Outwards it has the same commands as WebGL2 (only those the reef uses), so there is one scene for both engines.
// Without WebGPU, or with the address ?webgl, it returns null and the reef runs on WebGL2 as before.

// Chrome on Linux with new Intel cards (Xe3) reads the WebGPU canvas with a different memory layout than the one the card wrote it with, and the picture is scattered into tiles.
// The test canvas has a different grey in every 16 × 16 pixel cell; when a cell comes back elsewhere, the fault is here. It does not show on a 64 × 64 canvas.
const scatteredCanvas = (d, format) => {
  const N = 256,
    bayer = (x, y) => (y >> 4) * 16 + (x >> 4),
    data = new Uint8Array(N * N * 4);
  for (let i = 0; i < N * N; i++) {
    data.fill(bayer(i % N, Math.floor(i / N)), i * 4, i * 4 + 3);
    data[i * 4 + 3] = 255;
  }
  const trial = new OffscreenCanvas(N, N),
    x = trial.getContext('webgpu'),
    k = new OffscreenCanvas(N, N).getContext('2d');
  x.configure({
    device: d,
    format,
    alphaMode: 'opaque',
    usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_DST,
  });
  d.queue.writeTexture({ texture: x.getCurrentTexture() }, data, { bytesPerRow: N * 4 }, [N, N]);
  k.drawImage(trial, 0, 0);
  const b = k.getImageData(0, 0, N, N).data;
  for (let y = 8; y < N; y += 16)
    for (let x = 8; x < N; x += 16) if (Math.abs(b[(y * N + x) * 4] - bayer(x, y)) > 2) return true;
  return false;
};

const webgpuCore = async (cv) => {
  const QUERY = new URLSearchParams(location.search),
    MEASURES_PIPELINES = QUERY.has('pipelines'),
    OLD_PIPELINES = QUERY.get('pipelines') == 'old';
  let back = null;
  try {
    back = sessionStorage.getItem('utes-webgl');
  } catch (e) {}
  if (QUERY.has('webgl') || back || !navigator.gpu) return null;
  let d, supported, adapterInfo = '';
  try {
    const a = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
    if (!a) return null;
    if (a.info)
      adapterInfo = [a.info.vendor, a.info.architecture, a.info.device, a.info.description].filter(Boolean).join(' / ');
    supported = ['rg11b10ufloat-renderable', 'float32-filterable'].filter((x) => a.features.has(x));
    d = await a.requestDevice({ requiredFeatures: supported });
    if (navigator.userAgent.includes('Linux') && scatteredCanvas(d, navigator.gpu.getPreferredCanvasFormat())) {
      console.warn('WebGPU scatters the picture here, staying with WebGL2');
      d.destroy();
      return null;
    }
  } catch (e) {
    console.warn('WebGPU cannot start, staying with WebGL2', e);
    return null;
  }
  const ctx = cv.getContext('webgpu');
  if (!ctx) return null;
  const FP = navigator.gpu.getPreferredCanvasFormat();
  ctx.configure({ device: d, format: FP, alphaMode: 'opaque' });
  // when anything fails (a lost card, a shader the browser cannot handle), the page reloads once and runs on WebGL2 until the tab is closed
  let final = false;
  const failure = (what, m) => {
    console.error('WebGPU ' + what, m);
    if (final) return;
    final = true;
    try {
      sessionStorage.setItem('utes-webgl', '1');
      location.reload();
    } catch (e) {}
  };
  d.lost.then((i) => {
    if (i.reason != 'destroyed') failure('lost', i.message);
  });
  d.onuncapturederror = (e) => failure('error', e.error.message);

  const C = {};
  {
    const q = WebGL2RenderingContext;
    for (const k of Object.getOwnPropertyNames(q)) if (typeof q[k] == 'number') C[k] = q[k];
  }
  const BU = GPUBufferUsage,
    TU = GPUTextureUsage,
    FV = GPUShaderStage.VERTEX,
    FF = GPUShaderStage.FRAGMENT;
  const RG = supported.includes('rg11b10ufloat-renderable') ? 'rg11b10ufloat' : 'rgba16float',
    FORM = {
      [C.RGBA8]: 'rgba8unorm',
      [C.SRGB8_ALPHA8]: 'rgba8unorm-srgb',
      [C.R8]: 'r8unorm',
      [C.R16F]: 'r16float',
      [C.RGBA16F]: 'rgba16float',
      [C.RGBA32F]: 'rgba32float',
      [C.R11F_G11F_B10F]: RG,
      [C.DEPTH_COMPONENT24]: 'depth24plus',
    };
  class Txt {
    constructor() {
      this.id = ++numbers;
      this.m = C.NEAREST_MIPMAP_LINEAR;
      this.M = C.LINEAR;
      this.s = this.t = C.REPEAT;
      this.an = 1;
      this.cmp = false;
    }
  } // both a texture and a multisampled canvas
  class Ram {
    constructor() {
      this.c = [null, null];
      this.d = null;
      this.db = [true, false];
    }
  }
  class Buf {}
  class Vao {
    constructor() {
      this.a = [];
      this.e = null;
      this.id = ++numbers;
    }
  }
  class Prg {
    constructor() {
      this.sh = [];
      this.cache = new Map();
      this.waits = new Set();
      this.id = ++numbers;
    }
  }
  let numbers = 0,
    recording = false,
    running = false,
    saveS = null;
  const waitsPrograms = new Map(),
    pipelineStats = {
      old: OLD_PIPELINES,
      mode: OLD_PIPELINES ? 'old' : 'repair',
      adapter: adapterInfo,
      loaded: false,
      loadMs: 0,
      prepMs: 0,
      before: { sync: 0, async: 0, ms: 0 },
      after: { sync: 0, async: 0, ms: 0 },
      renderFrame: { sync: 0, async: 0, ms: 0, omit: 0 },
      events: [],
    },
    recordPipeline = (type, ms, kind) => {
      const c = pipelineStats.loaded ? pipelineStats.after : pipelineStats.before;
      c[type]++;
      c.ms += ms;
      if (pipelineStats.loaded) {
        pipelineStats.renderFrame[type]++;
        pipelineStats.renderFrame.ms += ms;
      }
      if (MEASURES_PIPELINES && pipelineStats.events.length < 200)
        pipelineStats.events.push({
          t: performance.now(),
          after: pipelineStats.loaded,
          type,
          ms: +ms.toFixed(1),
          kind,
        });
    },
    createPipelineSync = (desc, kind) => {
      const t0 = performance.now(),
        r = d.createRenderPipeline(desc);
      recordPipeline('sync', performance.now() - t0, kind);
      return r;
    },
    createPipelineAsync = async (desc, kind) => {
      const t0 = performance.now();
      try {
        const r = await d.createRenderPipelineAsync(desc);
        recordPipeline('async', performance.now() - t0, kind);
        return r;
      } catch (e) {
        failure('pipeline', (e && e.message) || String(e));
        return null;
      }
    };
  const IS_DEPTH = (t) => t.f == 'depth24plus';

  // ---- commands are put into one list and sent at the end of the frame
  let enc = null,
    band = null,
    passK = null,
    schedule = false,
    imageNew = false;
  const E = () => {
      if (!enc) {
        enc = d.createCommandEncoder();
        if (!schedule) {
          schedule = true;
          queueMicrotask(end);
        }
      }
      return enc;
    },
    stripEnding = () => {
      if (band) {
        band.end();
        band = null;
        passK = null;
      }
    };
  const UV = 1 << 22,
    ucpu = new ArrayBuffer(UV),
    uf = new Float32Array(ucpu),
    ubuf = d.createBuffer({ size: UV, usage: BU.UNIFORM | BU.COPY_DST });
  let uo = 0;
  function sendOff() {
    stripEnding();
    if (uo) {
      d.queue.writeBuffer(ubuf, 0, ucpu, 0, uo);
      uo = 0;
    }
    if (enc) {
      d.queue.submit([enc.finish()]);
      enc = null;
    }
  }
  function end() {
    schedule = false;
    if (imageNew && PL.g) {
      stripEnding();
      const p = E().beginRenderPass({
        colorAttachments: [
          { view: ctx.getCurrentTexture().createView(), loadOp: 'clear', storeOp: 'store', clearValue: [0, 0, 0, 1] },
        ],
      });
      p.setPipeline(showP);
      p.setBindGroup(
        0,
        d.createBindGroup({ layout: showP.getBindGroupLayout(0), entries: [{ binding: 0, resource: PL.w }] }),
      );
      p.draw(3);
      p.end();
      imageNew = false;
    }
    sendOff();
    for (const b of data) b.data = null;
    data.clear();
    schedule = false;
  }
  const data = new Set();

  // ---- textures
  const createTex = (t, w, h, f, mip, ms = 1) => {
    t.f = f;
    t.wd = w;
    t.h = h;
    t.mip = mip;
    t.ms = ms;
    t.g = d.createTexture({
      size: [w, h],
      format: f,
      mipLevelCount: mip,
      sampleCount: ms,
      usage: TU.RENDER_ATTACHMENT | TU.TEXTURE_BINDING | (ms > 1 ? 0 : TU.COPY_SRC | TU.COPY_DST),
    });
    t.w = t.g.createView();
    t.w0 = mip > 1 ? t.g.createView({ baseMipLevel: 0, mipLevelCount: 1 }) : t.w;
    t.cl = null;
    return t;
  };
  const PL = new Txt(); // canvas of the window, it is flipped to the display at the end of the frame
  const canvas = () => {
    if (!PL.g || PL.wd != cv.width || PL.h != cv.height) {
      if (PL.g) {
        sendOff();
        PL.g.destroy();
      }
      createTex(PL, cv.width, cv.height, 'rgba8unorm', 1);
    }
    return PL;
  };
  const destroyTex = (t) => {
    if (!t) return;
    if (t.g) {
      sendOff();
      t.g.destroy();
      t.g = null;
      for (const p of programs) for (const [k, b] of p.bg || []) if (b.ids.includes(t.id)) p.bg.delete(k);
    }
  };
  const SAMPLERS = new Map(),
    samplerFor = (t) => {
      if (t.alone) return t.alone;
      const hl = IS_DEPTH(t) && !t.cmp,
        k = [t.m, t.M, t.s, t.t, t.an, t.cmp, hl].join();
      if (!SAMPLERS.has(k)) {
        const L = (x) =>
            x == C.LINEAR || x == C.LINEAR_MIPMAP_LINEAR || x == C.LINEAR_MIPMAP_NEAREST ? 'linear' : 'nearest',
          W = (x) => (x == C.REPEAT ? 'repeat' : 'clamp-to-edge');
        SAMPLERS.set(
          k,
          d.createSampler(
            hl
              ? { addressModeU: W(t.s), addressModeV: W(t.t) }
              : {
                  minFilter: L(t.m),
                  magFilter: L(t.M),
                  mipmapFilter: t.m == C.LINEAR_MIPMAP_LINEAR || t.m == C.NEAREST_MIPMAP_LINEAR ? 'linear' : 'nearest',
                  lodMaxClamp: t.m == C.LINEAR || t.m == C.NEAREST ? 0 : 32,
                  addressModeU: W(t.s),
                  addressModeV: W(t.t),
                  maxAnisotropy: t.an,
                  ...(t.cmp ? { compare: 'less-equal' } : {}),
                },
          ),
        );
      }
      return (t.alone = SAMPLERS.get(k));
    };
  const EMPTY_TEX = createTex(new Txt(), 1, 1, 'rgba8unorm', 1),
    EMPTY_DEPTH = createTex(new Txt(), 1, 1, 'depth24plus', 1);
  EMPTY_DEPTH.cmp = true;
  // a postponed clear that no drawing has done yet
  const projectTo = (t) => {
    if (!t.cl) return;
    stripEnding();
    const p = E().beginRenderPass(
      IS_DEPTH(t)
        ? {
            colorAttachments: [],
            depthStencilAttachment: {
              view: t.w0,
              depthLoadOp: 'clear',
              depthClearValue: t.cl[0],
              depthStoreOp: 'store',
            },
          }
        : { colorAttachments: [{ view: t.w0, loadOp: 'clear', clearValue: t.cl, storeOp: 'store' }] },
    );
    p.end();
    t.cl = null;
  };

  // ---- helper programs: showing on the display, mipmaps, copying depth
  const TRI =
      '@vertex fn vs(@builtin(vertex_index) i:u32)->@builtin(position) vec4<f32>{return vec4<f32>(f32((i<<1u)&2u)*2.0-1.0,f32(i&2u)*2.0-1.0,0.0,1.0);}\n',
    descriptionEl = (k, target, o = {}) => {
      const m = d.createShaderModule({ code: TRI + k });
      return {
        layout: 'auto',
        vertex: { module: m },
        fragment: { module: m, targets: target },
        ...o,
      };
    },
    showK =
      '@group(0)@binding(0) var t:texture_2d<f32>;@fragment fn fs(@builtin(position) p:vec4<f32>)->@location(0) vec4<f32>{let q=vec2<i32>(p.xy);return vec4<f32>(textureLoad(t,vec2<i32>(q.x,i32(textureDimensions(t).y)-1-q.y),0).rgb,1.0);}',
    mipK =
      '@group(0)@binding(0) var t:texture_2d<f32>;@group(0)@binding(1) var s:sampler;@group(0)@binding(2) var<uniform> r:vec4<f32>;@fragment fn fs(@builtin(position) p:vec4<f32>)->@location(0) vec4<f32>{return textureSampleLevel(t,s,p.xy/r.xy,0.0);}',
    resolveKey = (ms) =>
      `@group(0)@binding(0) var t:texture_depth_${ms ? 'multisampled_' : ''}2d;@group(0)@binding(1) var<uniform> r:vec4<i32>;@fragment fn fs(@builtin(position) p:vec4<f32>)->@builtin(frag_depth) f32{return textureLoad(t,vec2<i32>(p.xy)-r.xy,0);}`;
  let showP = null;
  const mipP = {},
    mipWaits = new Set(),
    mipS = d.createSampler({ minFilter: 'linear', magFilter: 'linear' }),
    mipPrg = (f) => {
      if (mipP[f]) return mipP[f];
      if (!OLD_PIPELINES && running) {
        if (!mipWaits.has(f)) {
          mipWaits.add(f);
          createPipelineAsync(descriptionEl(mipK, [{ format: f }]), 'mip:' + f).then((r) => {
            mipWaits.delete(f);
            if (r) mipP[f] = r;
          });
        }
        return null;
      }
      return (mipP[f] = createPipelineSync(descriptionEl(mipK, [{ format: f }]), 'mip:' + f));
    };
  function makeMips(t) {
    if (recording) return;
    projectTo(t);
    stripEnding();
    const P = mipPrg(t.f);
    if (!P) {
      gl.omitted++;
      pipelineStats.renderFrame.omit++;
      return;
    }
    if (!t.mk) {
      t.mk = [];
      for (let i = 1; i < t.mip; i++) {
        const b = d.createBuffer({ size: 16, usage: BU.UNIFORM, mappedAtCreation: true });
        new Float32Array(b.getMappedRange()).set([Math.max(1, t.wd >> i), Math.max(1, t.h >> i)]);
        b.unmap();
        t.mk.push([
          t.g.createView({ baseMipLevel: i, mipLevelCount: 1 }),
          d.createBindGroup({
            layout: P.getBindGroupLayout(0),
            entries: [
              { binding: 0, resource: t.g.createView({ baseMipLevel: i - 1, mipLevelCount: 1 }) },
              { binding: 1, resource: mipS },
              { binding: 2, resource: { buffer: b } },
            ],
          }),
        ]);
      }
    }
    for (const [v, g] of t.mk) {
      const p = E().beginRenderPass({ colorAttachments: [{ view: v, loadOp: 'clear', storeOp: 'store' }] });
      p.setPipeline(P);
      p.setBindGroup(0, g);
      p.draw(3);
      p.end();
    }
  }
  const HLP = {},
    voiceWaits = new Set(),
    depthPrg = (ms) => {
      if (HLP[ms]) return HLP[ms];
      const o = { depthStencil: { format: 'depth24plus', depthWriteEnabled: true, depthCompare: 'always' } };
      if (!OLD_PIPELINES && running) {
        if (!voiceWaits.has(ms)) {
          voiceWaits.add(ms);
          createPipelineAsync(descriptionEl(resolveKey(ms), [], o), 'hl:' + +ms).then((r) => {
            voiceWaits.delete(ms);
            if (r) HLP[ms] = r;
          });
        }
        return null;
      }
      return (HLP[ms] = createPipelineSync(descriptionEl(resolveKey(ms), [], o), 'hl:' + +ms));
    };
  if (OLD_PIPELINES) showP = createPipelineSync(descriptionEl(showK, [{ format: FP }]), 'show');
  else {
    const tPhase0 = performance.now(),
      mipFormats = [...new Set(['rgba8unorm', 'rgba8unorm-srgb', 'r16float', 'rgba16float', 'r8unorm', RG])],
      depthOnly = { depthStencil: { format: 'depth24plus', depthWriteEnabled: true, depthCompare: 'always' } };
    const [u, h0, h1, ...mp] = await Promise.all([
      createPipelineAsync(descriptionEl(showK, [{ format: FP }]), 'show'),
      createPipelineAsync(descriptionEl(resolveKey(false), [], depthOnly), 'hl:0'),
      createPipelineAsync(descriptionEl(resolveKey(true), [], depthOnly), 'hl:1'),
      ...mipFormats.map((f) => createPipelineAsync(descriptionEl(mipK, [{ format: f }]), 'mip:' + f)),
    ]);
    pipelineStats.prepMs += performance.now() - tPhase0;
    if (final || !u) return null;
    showP = u;
    HLP[false] = h0;
    HLP[true] = h1;
    mipFormats.forEach((f, i) => {
      if (mp[i]) mipP[f] = mp[i];
    });
  }
  // multisampled colours are resolved by the card itself, depth is taken from the first sample as in WebGL
  function copy(z, c, sx, sy, w, h, dx, dy) {
    projectTo(z);
    if (c.cl) projectTo(c);
    stripEnding();
    if (IS_DEPTH(z)) {
      const P = depthPrg(z.ms > 1);
      if (!P) {
        gl.omitted++;
        pipelineStats.renderFrame.omit++;
        return;
      }
      if (uo + 256 > UV) sendOff();
      const o = uo;
      uo += 256;
      new Int32Array(ucpu, o, 2).set([dx - sx, dy - sy]);
      const p = E().beginRenderPass({
        colorAttachments: [],
        depthStencilAttachment: { view: c.w0, depthLoadOp: 'load', depthStoreOp: 'store' },
      });
      p.setPipeline(P);
      p.setBindGroup(
        0,
        d.createBindGroup({
          layout: P.getBindGroupLayout(0),
          entries: [
            { binding: 0, resource: z.w },
            { binding: 1, resource: { buffer: ubuf, offset: o, size: 16 } },
          ],
        }),
      );
      p.setScissorRect(dx, dy, w, h);
      p.draw(3);
      p.end();
      return;
    }
    if (z.ms > 1) {
      if (sx || sy || dx || dy || z.wd != c.wd || z.h != c.h) throw Error('resolving only of a whole canvas');
      E()
        .beginRenderPass({ colorAttachments: [{ view: z.w, resolveTarget: c.w0, loadOp: 'load', storeOp: 'store' }] })
        .end();
      return;
    }
    E().copyTextureToTexture({ texture: z.g, origin: [sx, sy] }, { texture: c.g, origin: [dx, dy] }, [w, h]);
  }

  // ---- state
  const S = {
    bl: false,
    dt: false,
    cu: false,
    offsetOn: false,
    sc: false,
    dm: true,
    df: C.LESS,
    cf: C.BACK,
    bs: C.ONE,
    bd: C.ZERO,
    pb: 0,
    ps: 0,
    vp: [0, 0, 1, 1],
    sr: [0, 0, 1, 1],
    cc: [0, 0, 0, 0],
    tj: 0,
    tx: [],
    p: null,
    va: null,
    ab: null,
    fr: null,
    fw: null,
    rb: null,
    ru: 0,
  };
  const programs = [],
    nothing = () => {},
    EMPTY_BUF = d.createBuffer({ size: 64, usage: BU.VERTEX, mappedAtCreation: true });
  new Float32Array(EMPTY_BUF.getMappedRange()).set([0, 0, 0, 1]);
  EMPTY_BUF.unmap();
  const PLAIN_VAO = new Vao(),
    COMPARE_FN = { [C.LESS]: 'less', [C.LEQUAL]: 'less-equal', [C.ALWAYS]: 'always' },
    ALLOWED_FORMATS = {
      [C.ONE]: 'one',
      [C.ZERO]: 'zero',
      [C.ONE_MINUS_SRC_ALPHA]: 'one-minus-src-alpha',
      [C.SRC_ALPHA]: 'src-alpha',
    };
  const targets = (f) => (f ? { c: f.c.map((x, i) => (f.db[i] ? x : null)), d: f.d } : { c: [canvas(), null], d: null });
  function open() {
    const f = S.fw,
      q = targets(f),
      c0 = q.c.filter(Boolean),
      K = (f ? c0.map((t) => t.id).join('+') : 'window' + PL.wd + 'x' + PL.h) + '/' + (q.d ? q.d.id : '');
    if (!f) imageNew = true;
    if (band && passK == K && !c0.some((t) => t.cl) && !(q.d && q.d.cl)) return q;
    stripEnding();
    const n = (x) =>
        x ? { view: x.w0, loadOp: x.cl ? 'clear' : 'load', clearValue: x.cl || undefined, storeOp: 'store' } : null,
      ca = q.c[1] ? q.c.map(n) : [n(q.c[0])];
    band = E().beginRenderPass({
      colorAttachments: ca[0] || ca[1] ? ca : [],
      ...(q.d
        ? {
            depthStencilAttachment: {
              view: q.d.w0,
              depthLoadOp: q.d.cl ? 'clear' : 'load',
              depthClearValue: q.d.cl ? q.d.cl[0] : undefined,
              depthStoreOp: 'store',
            },
          }
        : {}),
    });
    passK = K;
    for (const t of c0) t.cl = null;
    if (q.d) q.d.cl = null;
    band.st = {};
    return q;
  }

  // ---- programs
  function assemblePrg(p) {
    const [v, f] = p.sh[0].t == C.VERTEX_SHADER ? p.sh : [p.sh[1], p.sh[0]];
    const x = glslToWgsl(v.s, f.s);
    p.x = x;
    const mod = (c) => {
      const m = d.createShaderModule({ code: c });
      m.getCompilationInfo().then((i) => {
        for (const z of i.messages)
          if (z.type == 'error')
            console.error('WGSL', z.lineNum, z.message, c.split('\n')[z.lineNum - 1]?.slice(0, 300));
      });
      return m;
    };
    p.mv = mod(x.vs);
    p.mf = x.fs ? mod(x.fs) : null;
    p.u = new ArrayBuffer(x.sizeF);
    p.uF = new Float32Array(p.u);
    p.uI = new Int32Array(p.u);
    p.bg = new Map();
    p.zm = true;
    p.jt = x.tex.map(() => 0);
    p.l0 = d.createBindGroupLayout({
      entries: [
        { binding: 0, visibility: FV | FF, buffer: { type: 'uniform', hasDynamicOffset: true, minBindingSize: x.sizeF } },
      ],
    });
    p.b0 = d.createBindGroup({
      layout: p.l0,
      entries: [{ binding: 0, resource: { buffer: ubuf, offset: 0, size: x.sizeF } }],
    });
    p.rp = new Map();
    p.active = [
      ...x.uni.map((u) => ({
        name: u.n + (/\[/.test(u.t) ? '[0]' : ''),
        type: {
          mat4: C.FLOAT_MAT4,
          vec4: C.FLOAT_VEC4,
          vec3: C.FLOAT_VEC3,
          vec2: C.FLOAT_VEC2,
          float: C.FLOAT,
          int: C.INT,
        }[u.t.replace(/\[.*/, '')],
        l: { p, o: u.o / 4 },
      })),
      ...x.tex.map((t, i) => ({ name: t.n, type: t.shadowAt ? C.SAMPLER_2D_SHADOW : C.SAMPLER_2D, l: { p, tx: i } })),
    ];
    programs.push(p);
  }
  const layoutT = (p, kinds) => {
    const k = kinds.join();
    let r = p.rp.get(k);
    if (!r) {
      const l1 = d.createBindGroupLayout({
        entries: p.x.tex.flatMap((t, i) => {
          const visibility = (t.visibleNow & 1 ? FV : 0) | (t.visibleNow & 2 ? FF : 0);
          return [
            {
              binding: t.b,
              visibility,
              texture: { sampleType: t.shadowAt ? 'depth' : kinds[i] ? 'unfilterable-float' : 'float' },
            },
            {
              binding: t.b + 1,
              visibility,
              sampler: { type: t.shadowAt ? 'comparison' : kinds[i] ? 'non-filtering' : 'filtering' },
            },
          ];
        }),
      });
      p.rp.set(k, (r = { l1, pl: d.createPipelineLayout({ bindGroupLayouts: [p.l0, l1] }) }));
    }
    return r;
  };
  const pipelineLayout = (p, va) =>
      p.x.entry
        .map((a) => {
          const z = va.a[a.l];
          return z && z.on ? `${z.st}:${z.o}:${z.f}:${z.div || p.x.body ? 1 : 0}` : '-';
        })
        .join('|'),
    describePipeline = (p, q, ro, va) => {
      const bufs = p.x.entry.map((a) => {
        const z = va.a[a.l];
        return z && z.on
          ? {
              arrayStride: z.st,
              stepMode: z.div || p.x.body ? 'instance' : 'vertex',
              attributes: [{ shaderLocation: a.l, offset: z.o, format: z.f }],
            }
          : { arrayStride: 0, attributes: [{ shaderLocation: a.l, offset: 0, format: 'float32x4' }] };
      });
      const blend = S.bl
          ? {
              color: { srcFactor: ALLOWED_FORMATS[S.bs], dstFactor: ALLOWED_FORMATS[S.bd] },
              alpha: { srcFactor: ALLOWED_FORMATS[S.bs], dstFactor: ALLOWED_FORMATS[S.bd] },
            }
          : undefined,
        cs = q.c[1] ? q.c : [q.c[0]],
        targets = cs.some(Boolean)
          ? cs.map((t, i) =>
              t ? { format: t.f, ...(blend ? { blend } : {}), writeMask: p.x.explanation.includes(i) ? 15 : 0 } : null,
            )
          : [];
      return {
        layout: ro.pl,
        vertex: { module: p.mv, buffers: bufs },
        ...(p.mf ? { fragment: { module: p.mf, targets } } : {}),
        primitive: {
          topology: 'triangle-list',
          frontFace: 'cw',
          cullMode: S.cu ? (S.cf == C.BACK ? 'back' : 'front') : 'none',
        },
        multisample: { count: (q.c[0] || q.c[1] || q.d).ms },
        ...(q.d
          ? {
              depthStencil: {
                format: 'depth24plus',
                depthWriteEnabled: S.dt && S.dm,
                depthCompare: S.dt ? COMPARE_FN[S.df] : 'always',
                ...(S.offsetOn ? { depthBias: S.pb, depthBiasSlopeScale: S.ps } : {}),
              },
            }
          : {}),
      };
    },
    pipeline = (p, q, ro, dk, va, top) => {
      const k = [
        dk,
        OLD_PIPELINES ? va.id : pipelineLayout(p, va),
        top,
        S.bl ? S.bs + '.' + S.bd : 0,
        q.d && S.dt ? S.df + '.' + S.dm : 0,
        S.cu ? S.cf : 0,
        S.offsetOn ? S.pb + '.' + S.ps : 0,
        ...q.c.map((t) => (t ? t.f + t.ms : 0)),
        q.d ? q.d.ms : 0,
      ].join();
      let r = p.cache.get(k);
      if (r) return r;
      if (recording) {
        const pk = p.id + ':' + k;
        if (!p.waits.has(k) && !waitsPrograms.has(pk)) waitsPrograms.set(pk, { p, k, desc: describePipeline(p, q, ro, va) });
        return null;
      }
      if (!OLD_PIPELINES && running) {
        if (!p.waits.has(k)) {
          p.waits.add(k);
          createPipelineAsync(describePipeline(p, q, ro, va), p.kind || 'run').then((r) => {
            p.waits.delete(k);
            if (r) p.cache.set(k, r);
          });
        }
        return null;
      }
      r = createPipelineSync(describePipeline(p, q, ro, va), p.kind || 'sync');
      p.cache.set(k, r);
      return r;
    };

  function draw(n, inst, ind, from) {
    if (!n || !inst) return;
    const p = S.p,
      va = S.va || PLAIN_VAO,
      x = p.x;
    // textures of the program; what is attached as a target must not be read and WebGPU reports it
    let id = '';
    const tt = x.tex.map((t, i) => {
      let q = S.tx[p.jt[i]];
      if (!q || !q.g) q = t.shadowAt ? EMPTY_DEPTH : EMPTY_TEX;
      id += q.id + '.' + (q.sv || 0) + ',';
      return q;
    });
    const q0 = targets(S.fw),
      kinds = tt.map((t) =>
        (IS_DEPTH(t) && !t.cmp) || (t.f == 'rgba32float' && !supported.includes('float32-filterable')) ? 1 : 0,
      ),
      dk = kinds.join(''),
      ro = layoutT(p, kinds),
      P = pipeline(p, q0, ro, dk, va, x.body ? 1 : 0);
    if (!P) {
      if (!recording) {
        gl.omitted++;
        pipelineStats.renderFrame.omit++;
      }
      return;
    }
    for (const q of tt) if (q.cl) projectTo(q);
    if (uo + x.sizeF + 256 > UV) sendOff();
    const q = open(),
      target = q.c[0] || q.c[1] || q.d,
      st = band.st;
    if (st.P != P) {
      band.setPipeline(P);
      st.P = P;
    }
    // in WebGL a viewport may reach past the canvas; the picture is then shifted already in the vertex shader instead
    const [X, Y, w, h] = S.vp,
      W = target.wd,
      H = target.h,
      uv = X >= 0 && Y >= 0 && X + w <= W && Y + h <= H,
      vk = uv ? X + ',' + Y + ',' + w + ',' + h : 'whole';
    if (st.vk != vk) {
      uv ? band.setViewport(X, Y, w, h, 0, 1) : band.setViewport(0, 0, W, H, 0, 1);
      st.vk = vk;
    }
    let s = [0, 0, W, H];
    if (S.sc) {
      const a = Math.max(0, S.sr[0]),
        b = Math.max(0, S.sr[1]);
      s = [a, b, Math.max(0, Math.min(W, S.sr[0] + S.sr[2]) - a), Math.max(0, Math.min(H, S.sr[1] + S.sr[3]) - b)];
    }
    const sk = s.join();
    if (st.sk != sk) {
      band.setScissorRect(...s);
      st.sk = sk;
    }
    const F = p.uF,
      a = uv ? 1 : w / W,
      b = uv ? 1 : h / H,
      c = uv ? 0 : (2 * X + w) / W - 1,
      e = uv ? 0 : (2 * Y + h) / H - 1;
    if (
      p.zm ||
      p.gen != gen ||
      F[0] != Math.fround(a) ||
      F[1] != Math.fround(b) ||
      F[2] != Math.fround(c) ||
      F[3] != Math.fround(e) ||
      F[4] != w ||
      F[5] != h
    ) {
      F[0] = a;
      F[1] = b;
      F[2] = c;
      F[3] = e;
      F[4] = w;
      F[5] = h;
      uf.set(F, uo / 4);
      p.offset = uo;
      uo = (uo + x.sizeF + 255) & ~255;
      p.zm = false;
      p.gen = gen;
    }
    band.setBindGroup(0, p.b0, [p.offset]);
    const bk = dk + '/' + id;
    let g = p.bg.get(bk);
    if (!g) {
      g = d.createBindGroup({
        layout: ro.l1,
        entries: x.tex.flatMap((t, i) => [
          { binding: t.b, resource: tt[i].w },
          { binding: t.b + 1, resource: samplerFor(tt[i]) },
        ]),
      });
      g.ids = tt.map((t) => t.id);
      p.bg.set(bk, g);
    }
    band.setBindGroup(1, g);
    x.entry.forEach((a, i) => {
      const z = va.a[a.l];
      band.setVertexBuffer(i, z && z.on ? z.b.g : EMPTY_BUF);
    });
    if (ind) {
      const e = va.e;
      if (st.e != e || st.it != ind) {
        band.setIndexBuffer(e.g, ind == C.UNSIGNED_SHORT ? 'uint16' : 'uint32');
        st.e = e;
        st.it = ind;
      }
      band.drawIndexed(n, inst, from / (ind == C.UNSIGNED_SHORT ? 2 : 4));
    } else if (x.body) band.draw(6, n);
    else band.draw(n, inst, from);
  }
  let gen = 0;
  {
    const o = sendOff;
    sendOff = () => {
      o();
      gen++;
    };
  } // after submitting, the space for uniforms is used again from the start

  const uploadTo = (b, dt, usage) => {
    const u = ArrayBuffer.isView(dt) ? new Uint8Array(dt.buffer, dt.byteOffset, dt.byteLength) : null,
      n = u ? u.length : dt;
    const g = d.createBuffer({ size: Math.ceil(n / 4) * 4 || 4, usage: usage | BU.COPY_DST, mappedAtCreation: !!u });
    if (u) {
      new Uint8Array(g.getMappedRange()).set(u);
      g.unmap();
    }
    b.g = g;
    b.n = n;
  };
  const VF = { [C.FLOAT]: { 1: 'float32', 2: 'float32x2', 3: 'float32x3', 4: 'float32x4' } },
    VN = {
      [C.BYTE]: { 4: 'snorm8x4' },
      [C.UNSIGNED_BYTE]: { 4: 'unorm8x4' },
      [C.UNSIGNED_SHORT]: { 4: 'unorm16x4', 2: 'unorm16x2' },
      [C.SHORT]: { 4: 'snorm16x4', 2: 'snorm16x2', 3: 'snorm16x4' },
    };
  const READERS = {
    [C.SHORT]: [Int16Array, 32767],
    [C.UNSIGNED_SHORT]: [Uint16Array, 65535],
    [C.BYTE]: [Int8Array, 127],
    [C.UNSIGNED_BYTE]: [Uint8Array, 255],
  };
  function indicator(l, n, t, nor, st, o) {
    const b = S.ab,
      z = S.va.a[l] || (S.va.a[l] = { div: 0 });
    z.b = b;
    st = st || n * 4;
    const f = t == C.FLOAT ? VF[t][n] : nor ? (VN[t] || {})[n] : null;
    if (f && st % 4 == 0 && o % 4 == 0) {
      z.st = st;
      z.o = o;
      z.f = f;
      return;
    }
    // a format WebGPU cannot read directly (an odd record length, integers as floats) is rewritten to floats once
    if (!b.data) throw Error('the vertex data are no longer in memory');
    const [K, m] = READERS[t],
      V = b.data,
      s = K.BYTES_PER_ELEMENT,
      k = Math.floor((V.byteLength - o - n * s) / st) + 1,
      D = new DataView(V.buffer, V.byteOffset),
      readSaved = (q) =>
        s == 2
          ? K == Int16Array
            ? D.getInt16(q, true)
            : D.getUint16(q, true)
          : K == Int8Array
            ? D.getInt8(q)
            : D.getUint8(q),
      F = new Float32Array(k * n);
    for (let i = 0; i < k; i++)
      for (let j = 0; j < n; j++) {
        const v = readSaved(o + i * st + j * s);
        F[i * n + j] = nor ? Math.max(v / m, -1) : v;
      }
    const nb = new Buf();
    uploadTo(nb, F, BU.VERTEX);
    z.b = nb;
    z.st = n * 4;
    z.o = 0;
    z.f = VF[C.FLOAT][n];
  }

  const store = (l, F, n, I) => {
    if (!l) return;
    const p = l.p;
    if (l.tx !== undefined) {
      p.jt[l.tx] = F;
      return;
    }
    const c = I ? p.uI : p.uF;
    p.zm = true;
    if (n == 1) c[l.o] = F;
    else c.set(F, l.o);
  };
  const cap = (k, v) => {
    switch (k) {
      case C.BLEND:
        S.bl = v;
        break;
      case C.DEPTH_TEST:
        S.dt = v;
        break;
      case C.CULL_FACE:
        S.cu = v;
        break;
      case C.POLYGON_OFFSET_FILL:
        S.offsetOn = v;
        break;
      case C.SCISSOR_TEST:
        S.sc = v;
        break;
      default:
        throw Error('enable ' + k);
    }
  };
  const active = () => S.tx[S.tj],
    frame = (t) => (t == C.READ_FRAMEBUFFER ? S.fr : S.fw),
    connectTo = (f, k, t) => {
      if (k == C.DEPTH_ATTACHMENT) f.d = t;
      else f.c[k - C.COLOR_ATTACHMENT0] = t;
    };
  const gl = {
    ...C,
    engine: 'WebGPU',
    pipelines: pipelineStats,
    omitted: 0,
    pipelineRecord: (v) => {
      if (v) {
        if (!recording) saveS = { ...S, vp: [...S.vp], sr: [...S.sr], cc: [...S.cc], tx: [...S.tx] };
        recording = true;
      } else {
        recording = false;
        if (saveS) {
          Object.assign(S, saveS);
          saveS = null;
        }
      }
    },
    preparePipelines: async () => {
      const items = [...waitsPrograms.values()];
      waitsPrograms.clear();
      if (!items.length) return;
      const t0 = performance.now();
      for (const { p, k } of items) p.waits.add(k);
      await Promise.all(
        items.map(async ({ p, k, desc }) => {
          const r = await createPipelineAsync(desc, p.kind || 'ahead');
          p.waits.delete(k);
          if (r) p.cache.set(k, r);
        }),
      );
      if (!pipelineStats.loaded) pipelineStats.prepMs += performance.now() - t0;
    },
    launchPipelines: () => {
      running = !OLD_PIPELINES;
      pipelineStats.loaded = true;
      pipelineStats.loadMs = performance.now();
    },
    drawnDone: () => d.queue.onSubmittedWorkDone(),
    GpuTexture: Txt,
    GpuFramebuffer: Ram,
    canvas: cv,
    device: d,
    getExtension: (n) =>
      n == 'EXT_texture_filter_anisotropic'
        ? { TEXTURE_MAX_ANISOTROPY_EXT: 34046 }
        : n == 'KHR_parallel_shader_compile'
          ? { COMPLETION_STATUS_KHR: 37297 }
          : {},
    createTexture: () => new Txt(),
    createRenderbuffer: () => new Txt(),
    createFramebuffer: () => new Ram(),
    createBuffer: () => new Buf(),
    createVertexArray: () => new Vao(),
    createProgram: () => new Prg(),
    createShader: (t) => ({ t }),
    shaderSource: (o, s) => {
      o.s = s;
    },
    compileShader: nothing,
    attachShader: (p, o) => {
      p.sh.push(o);
    },
    linkProgram: (p) => {
      try {
        assemblePrg(p);
      } catch (e) {
        p.ch = e.message;
        failure('compiling a shader', e.message);
      }
    },
    getProgramParameter: (p, k) => (k == C.ACTIVE_UNIFORMS ? p.active.length : k == C.LINK_STATUS ? !p.ch : true),
    getProgramInfoLog: (p) => p.ch || '',
    getShaderInfoLog: () => '',
    getActiveUniform: (p, i) => p.active[i],
    getUniformLocation: (p, n) => (p.active.find((u) => u.name == n) || { l: null }).l,
    useProgram: (p) => {
      S.p = p;
    },
    deleteProgram: (p) => {
      const i = programs.indexOf(p);
      if (i >= 0) programs.splice(i, 1);
    },
    uniform1f: (l, v) => store(l, v, 1),
    uniform1i: (l, v) => store(l, v, 1, true),
    uniform2f: (l, a, b) => store(l, [a, b], 2),
    uniform2fv: (l, v) => store(l, v, 2),
    uniform3fv: (l, v) => store(l, v, 3),
    uniform4fv: (l, v) => store(l, v, 4),
    uniformMatrix4fv: (l, t, v) => store(l, v, 16),
    activeTexture: (k) => {
      S.tj = k - C.TEXTURE0;
    },
    bindTexture: (k, t) => {
      S.tx[S.tj] = t;
    },
    texStorage2D: (k, m, i, w, h) => {
      createTex(active(), w, h, FORM[i], m);
    },
    texParameteri: (k, p, v) => {
      const t = active();
      t.alone = null;
      t.sv = (t.sv || 0) + 1;
      switch (p) {
        case C.TEXTURE_MIN_FILTER:
          t.m = v;
          break;
        case C.TEXTURE_MAG_FILTER:
          t.M = v;
          break;
        case C.TEXTURE_WRAP_S:
          t.s = v;
          break;
        case C.TEXTURE_WRAP_T:
          t.t = v;
          break;
        case C.TEXTURE_COMPARE_MODE:
          t.cmp = v == C.COMPARE_REF_TO_TEXTURE;
          break;
        case C.TEXTURE_COMPARE_FUNC:
          break;
        default:
          throw Error('texParameter ' + p);
      }
    },
    texParameterf: (k, p, v) => {
      const t = active();
      t.alone = null;
      t.sv = (t.sv || 0) + 1;
      t.an = v;
    },
    pixelStorei: nothing,
    texImage2D: (k, l, i, f, t, im) => {
      const x = active(),
        w = im.naturalWidth,
        h = im.naturalHeight,
        sr = i == C.SRGB8_ALPHA8;
      createTex(x, w, h, FORM[i], Math.floor(Math.log2(Math.max(w, h))) + 1);
      let z = im;
      const upMask = () =>
        d.queue.copyExternalImageToTexture(
          { source: z },
          { texture: x.g, colorSpace: 'srgb', premultipliedAlpha: false },
          [w, h],
        );
      try {
        upMask();
      } catch (e) {
        z = document.createElement('canvas');
        z.width = w;
        z.height = h;
        z.getContext('2d').drawImage(im, 0, 0);
        upMask();
      }
    },
    texSubImage2D: (k, l, x, y, w, h, f, t, dt) => {
      if (recording) return;
      sendOff();
      d.queue.writeTexture({ texture: active().g, origin: [x, y] }, dt, { bytesPerRow: w * 16 }, [w, h]);
    },
    generateMipmap: () => makeMips(active()),
    deleteTexture: destroyTex,
    // memory of a coral fragment that has disappeared; the commands that still read it are sent first
    deleteBuffer: (b) => {
      if (!b || !b.g) return;
      sendOff();
      b.g.destroy();
      b.g = null;
    },
    deleteVertexArray: () => {},
    deleteRenderbuffer: destroyTex,
    deleteFramebuffer: nothing,
    bindRenderbuffer: (k, r) => {
      S.rb = r;
    },
    renderbufferStorageMultisample: (k, n, i, w, h) => {
      createTex(S.rb, w, h, FORM[i], 1, 4);
    }, // WebGPU knows only four samples
    bindFramebuffer: (k, f) => {
      if (k != C.DRAW_FRAMEBUFFER) S.fr = f;
      if (k != C.READ_FRAMEBUFFER) S.fw = f;
    },
    framebufferTexture2D: (k, a, q, t) => connectTo(frame(k), a, t),
    framebufferRenderbuffer: (k, a, q, r) => connectTo(frame(k), a, r),
    checkFramebufferStatus: () => C.FRAMEBUFFER_COMPLETE,
    drawBuffers: (l) => {
      S.fw.db = [l[0] == C.COLOR_ATTACHMENT0, l[1] == C.COLOR_ATTACHMENT1];
    },
    readBuffer: (k) => {
      if (S.fr) S.fr.reads = k == C.NONE ? -1 : k - C.COLOR_ATTACHMENT0;
    },
    // clearing is done only at the start of the next drawing, which is cheapest for the card. It always clears the whole canvas: the only viewports are for fish, where the rest is not read
    clear: (m) => {
      if (recording) return;
      const q = targets(S.fw);
      if (!S.fw) imageNew = true;
      if (m & C.COLOR_BUFFER_BIT) for (const t of q.c) if (t) t.cl = [...S.cc];
      if (m & C.DEPTH_BUFFER_BIT && q.d && S.dm) q.d.cl = [1];
      if (band) stripEnding();
    },
    clearColor: (...c) => {
      S.cc = c;
    },
    blitFramebuffer: (a, b, c, e, x, y, X, Y, m) => {
      if (recording) return;
      const r = S.fr,
        w = S.fw;
      if (c - a != X - x || e - b != Y - y) throw Error('a copy with a change of size');
      if (m & C.COLOR_BUFFER_BIT) {
        const z = r.c[r.reads || 0];
        w.c.forEach((t, i) => {
          if (t && w.db[i]) {
            const whole = z.ms > 1;
            copy(z, t, whole ? 0 : a, whole ? 0 : b, c - a, e - b, whole ? 0 : x, whole ? 0 : y);
          }
        });
      }
      if (m & C.DEPTH_BUFFER_BIT) copy(r.d, w.d, a, b, c - a, e - b, x, y);
    },
    bindVertexArray: (v) => {
      S.va = v;
    },
    bindBuffer: (k, b) => {
      if (k == C.ELEMENT_ARRAY_BUFFER) S.va.e = b;
      else S.ab = b;
    },
    bufferData: (k, dt) => {
      const el = k == C.ELEMENT_ARRAY_BUFFER,
        b = el ? S.va.e : S.ab;
      uploadTo(b, dt, el ? BU.INDEX : BU.VERTEX);
      if (!el && ArrayBuffer.isView(dt)) {
        b.data = dt;
        data.add(b);
        E();
      }
    },
    bufferSubData: (k, o, dt) => {
      if (recording) return;
      sendOff();
      d.queue.writeBuffer(S.ab.g, o, dt.buffer, dt.byteOffset, dt.byteLength);
    },
    enableVertexAttribArray: (l) => {
      (S.va.a[l] || (S.va.a[l] = { div: 0 })).on = true;
    },
    vertexAttribPointer: indicator,
    vertexAttribDivisor: (l, n) => {
      S.va.a[l].div = n;
    },
    enable: (k) => cap(k, true),
    disable: (k) => cap(k, false),
    viewport: (...v) => {
      S.vp = v;
    },
    scissor: (...v) => {
      S.sr = v;
    },
    depthMask: (v) => {
      S.dm = v;
    },
    depthFunc: (v) => {
      S.df = v;
    },
    cullFace: (v) => {
      S.cf = v;
    },
    blendFunc: (a, b) => {
      S.bs = a;
      S.bd = b;
    },
    polygonOffset: (a, b) => {
      S.ps = a;
      S.pb = b;
    },
    drawArrays: (m, o, n) => draw(n, 1, 0, o),
    drawElements: (m, n, t, o) => draw(n, 1, t, o),
    drawElementsInstanced: (m, n, t, o, i) => draw(n, i, t, o),
  };
  return gl;
};
