// ---------- jádro na WebGPU. Navenek má stejné příkazy jako WebGL2 (jen ty, které útes používá), takže scéna je pro obě jádra jedna.
// Bez WebGPU, nebo s adresou ?webgl, vrátí null a útes běží na WebGL2 jako dřív.

// Chrome na Linuxu s novými kartami Intel (Xe3) čte plátno WebGPU s jiným rozložením paměti, než s jakým ho karta zapsala, a obraz je rozsypaný na dlaždice.
// Zkušební plátno má v každém poli 16 × 16 bodů jinou šedou; když se pole vrátí jinde, vada tu je. Na plátně 64 × 64 se neprojeví.
const platnoRozsypane = (d, format) => {
  const N = 256,
    seda = (x, y) => (y >> 4) * 16 + (x >> 4),
    data = new Uint8Array(N * N * 4);
  for (let i = 0; i < N * N; i++) {
    data.fill(seda(i % N, Math.floor(i / N)), i * 4, i * 4 + 3);
    data[i * 4 + 3] = 255;
  }
  const zk = new OffscreenCanvas(N, N),
    x = zk.getContext('webgpu'),
    k = new OffscreenCanvas(N, N).getContext('2d');
  x.configure({
    device: d,
    format,
    alphaMode: 'opaque',
    usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_DST,
  });
  d.queue.writeTexture({ texture: x.getCurrentTexture() }, data, { bytesPerRow: N * 4 }, [N, N]);
  k.drawImage(zk, 0, 0);
  const b = k.getImageData(0, 0, N, N).data;
  for (let y = 8; y < N; y += 16)
    for (let x = 8; x < N; x += 16) if (Math.abs(b[(y * N + x) * 4] - seda(x, y)) > 2) return true;
  return false;
};

const jadroWebGPU = async (cv) => {
  const DOTAZ = new URLSearchParams(location.search),
    MERI_ROURY = DOTAZ.has('roury'),
    STARE_ROURY = DOTAZ.get('roury') == 'stare';
  let zpet = null;
  try {
    zpet = sessionStorage.getItem('utes-webgl');
  } catch (e) {}
  if (DOTAZ.has('webgl') || zpet || !navigator.gpu) return null;
  let d, umi, adapterInfo = '';
  try {
    const a = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
    if (!a) return null;
    if (a.info)
      adapterInfo = [a.info.vendor, a.info.architecture, a.info.device, a.info.description].filter(Boolean).join(' / ');
    umi = ['rg11b10ufloat-renderable', 'float32-filterable'].filter((x) => a.features.has(x));
    d = await a.requestDevice({ requiredFeatures: umi });
    if (navigator.userAgent.includes('Linux') && platnoRozsypane(d, navigator.gpu.getPreferredCanvasFormat())) {
      console.warn('WebGPU tu rozsypává obraz, zůstávám u WebGL2');
      d.destroy();
      return null;
    }
  } catch (e) {
    console.warn('WebGPU nejde spustit, zůstávám u WebGL2', e);
    return null;
  }
  const ctx = cv.getContext('webgpu');
  if (!ctx) return null;
  const FP = navigator.gpu.getPreferredCanvasFormat();
  ctx.configure({ device: d, format: FP, alphaMode: 'opaque' });
  // když cokoli selže (ztracená karta, shader, který prohlížeč neumí), stránka se jednou obnoví a do zavření panelu pojede na WebGL2
  let konecny = false;
  const selhani = (co, m) => {
    console.error('WebGPU ' + co, m);
    if (konecny) return;
    konecny = true;
    try {
      sessionStorage.setItem('utes-webgl', '1');
      location.reload();
    } catch (e) {}
  };
  d.lost.then((i) => {
    if (i.reason != 'destroyed') selhani('ztraceno', i.message);
  });
  d.onuncapturederror = (e) => selhani('chyba', e.error.message);

  const C = {};
  {
    const q = WebGL2RenderingContext;
    for (const k of Object.getOwnPropertyNames(q)) if (typeof q[k] == 'number') C[k] = q[k];
  }
  const BU = GPUBufferUsage,
    TU = GPUTextureUsage,
    FV = GPUShaderStage.VERTEX,
    FF = GPUShaderStage.FRAGMENT;
  const RG = umi.includes('rg11b10ufloat-renderable') ? 'rg11b10ufloat' : 'rgba16float',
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
      this.id = ++cisla;
      this.m = C.NEAREST_MIPMAP_LINEAR;
      this.M = C.LINEAR;
      this.s = this.t = C.REPEAT;
      this.an = 1;
      this.cmp = false;
    }
  } // textura i plátno s vyhlazením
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
      this.id = ++cisla;
    }
  }
  class Prg {
    constructor() {
      this.sh = [];
      this.cache = new Map();
      this.ceka = new Set();
      this.id = ++cisla;
    }
  }
  let cisla = 0,
    zaznam = false,
    bezi = false,
    ulozS = null;
  const cekaP = new Map(),
    rouryStat = {
      stare: STARE_ROURY,
      rezim: STARE_ROURY ? 'stare' : 'oprava',
      adapter: adapterInfo,
      nacteno: false,
      nacteniMs: 0,
      pripravaMs: 0,
      pred: { sync: 0, async: 0, ms: 0 },
      po: { sync: 0, async: 0, ms: 0 },
      snimek: { sync: 0, async: 0, ms: 0, vynech: 0 },
      udalosti: [],
    },
    zaznamenejRouru = (typ, ms, jm) => {
      const c = rouryStat.nacteno ? rouryStat.po : rouryStat.pred;
      c[typ]++;
      c.ms += ms;
      if (rouryStat.nacteno) {
        rouryStat.snimek[typ]++;
        rouryStat.snimek.ms += ms;
      }
      if (MERI_ROURY && rouryStat.udalosti.length < 200)
        rouryStat.udalosti.push({
          t: performance.now(),
          po: rouryStat.nacteno,
          typ,
          ms: +ms.toFixed(1),
          jm,
        });
    },
    vytvorRouruSync = (desc, jm) => {
      const t0 = performance.now(),
        r = d.createRenderPipeline(desc);
      zaznamenejRouru('sync', performance.now() - t0, jm);
      return r;
    },
    vytvorRouruAsync = async (desc, jm) => {
      const t0 = performance.now();
      try {
        const r = await d.createRenderPipelineAsync(desc);
        zaznamenejRouru('async', performance.now() - t0, jm);
        return r;
      } catch (e) {
        selhani('roura', (e && e.message) || String(e));
        return null;
      }
    };
  const HLOUB = (t) => t.f == 'depth24plus';

  // ---- příkazy se skládají do jednoho seznamu a odešlou se na konci snímku
  let enc = null,
    pas = null,
    pasK = null,
    rozvrh = false,
    obrNov = false;
  const E = () => {
      if (!enc) {
        enc = d.createCommandEncoder();
        if (!rozvrh) {
          rozvrh = true;
          queueMicrotask(konec);
        }
      }
      return enc;
    },
    konciPas = () => {
      if (pas) {
        pas.end();
        pas = null;
        pasK = null;
      }
    };
  const UV = 1 << 22,
    ucpu = new ArrayBuffer(UV),
    uf = new Float32Array(ucpu),
    ubuf = d.createBuffer({ size: UV, usage: BU.UNIFORM | BU.COPY_DST });
  let uo = 0;
  function odesli() {
    konciPas();
    if (uo) {
      d.queue.writeBuffer(ubuf, 0, ucpu, 0, uo);
      uo = 0;
    }
    if (enc) {
      d.queue.submit([enc.finish()]);
      enc = null;
    }
  }
  function konec() {
    rozvrh = false;
    if (obrNov && PL.g) {
      konciPas();
      const p = E().beginRenderPass({
        colorAttachments: [
          { view: ctx.getCurrentTexture().createView(), loadOp: 'clear', storeOp: 'store', clearValue: [0, 0, 0, 1] },
        ],
      });
      p.setPipeline(ukazP);
      p.setBindGroup(
        0,
        d.createBindGroup({ layout: ukazP.getBindGroupLayout(0), entries: [{ binding: 0, resource: PL.w }] }),
      );
      p.draw(3);
      p.end();
      obrNov = false;
    }
    odesli();
    for (const b of data) b.data = null;
    data.clear();
    rozvrh = false;
  }
  const data = new Set();

  // ---- textury
  const zaloz = (t, w, h, f, mip, ms = 1) => {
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
  const PL = new Txt(); // plátno okna, na displej se na konci snímku překlopí
  const platno = () => {
    if (!PL.g || PL.wd != cv.width || PL.h != cv.height) {
      if (PL.g) {
        odesli();
        PL.g.destroy();
      }
      zaloz(PL, cv.width, cv.height, 'rgba8unorm', 1);
    }
    return PL;
  };
  const smaz = (t) => {
    if (!t) return;
    if (t.g) {
      odesli();
      t.g.destroy();
      t.g = null;
      for (const p of programy) for (const [k, b] of p.bg || []) if (b.ids.includes(t.id)) p.bg.delete(k);
    }
  };
  const SAM = new Map(),
    vzor = (t) => {
      if (t.sam) return t.sam;
      const hl = HLOUB(t) && !t.cmp,
        k = [t.m, t.M, t.s, t.t, t.an, t.cmp, hl].join();
      if (!SAM.has(k)) {
        const L = (x) =>
            x == C.LINEAR || x == C.LINEAR_MIPMAP_LINEAR || x == C.LINEAR_MIPMAP_NEAREST ? 'linear' : 'nearest',
          W = (x) => (x == C.REPEAT ? 'repeat' : 'clamp-to-edge');
        SAM.set(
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
      return (t.sam = SAM.get(k));
    };
  const PRAZ = zaloz(new Txt(), 1, 1, 'rgba8unorm', 1),
    PRAZH = zaloz(new Txt(), 1, 1, 'depth24plus', 1);
  PRAZH.cmp = true;
  // odložené mazání, které ještě žádné kreslení neprovedlo
  const promitni = (t) => {
    if (!t.cl) return;
    konciPas();
    const p = E().beginRenderPass(
      HLOUB(t)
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

  // ---- pomocné programy: ukázání na displeji, zmenšeniny, kopie hloubky
  const TRI =
      '@vertex fn vs(@builtin(vertex_index) i:u32)->@builtin(position) vec4<f32>{return vec4<f32>(f32((i<<1u)&2u)*2.0-1.0,f32(i&2u)*2.0-1.0,0.0,1.0);}\n',
    popisPom = (k, cil, o = {}) => {
      const m = d.createShaderModule({ code: TRI + k });
      return {
        layout: 'auto',
        vertex: { module: m },
        fragment: { module: m, targets: cil },
        ...o,
      };
    },
    ukazK =
      '@group(0)@binding(0) var t:texture_2d<f32>;@fragment fn fs(@builtin(position) p:vec4<f32>)->@location(0) vec4<f32>{let q=vec2<i32>(p.xy);return vec4<f32>(textureLoad(t,vec2<i32>(q.x,i32(textureDimensions(t).y)-1-q.y),0).rgb,1.0);}',
    mipK =
      '@group(0)@binding(0) var t:texture_2d<f32>;@group(0)@binding(1) var s:sampler;@group(0)@binding(2) var<uniform> r:vec4<f32>;@fragment fn fs(@builtin(position) p:vec4<f32>)->@location(0) vec4<f32>{return textureSampleLevel(t,s,p.xy/r.xy,0.0);}',
    hlK = (ms) =>
      `@group(0)@binding(0) var t:texture_depth_${ms ? 'multisampled_' : ''}2d;@group(0)@binding(1) var<uniform> r:vec4<i32>;@fragment fn fs(@builtin(position) p:vec4<f32>)->@builtin(frag_depth) f32{return textureLoad(t,vec2<i32>(p.xy)-r.xy,0);}`;
  let ukazP = null;
  const mipP = {},
    mipCeka = new Set(),
    mipS = d.createSampler({ minFilter: 'linear', magFilter: 'linear' }),
    mipPrg = (f) => {
      if (mipP[f]) return mipP[f];
      if (!STARE_ROURY && bezi) {
        if (!mipCeka.has(f)) {
          mipCeka.add(f);
          vytvorRouruAsync(popisPom(mipK, [{ format: f }]), 'mip:' + f).then((r) => {
            mipCeka.delete(f);
            if (r) mipP[f] = r;
          });
        }
        return null;
      }
      return (mipP[f] = vytvorRouruSync(popisPom(mipK, [{ format: f }]), 'mip:' + f));
    };
  function mipy(t) {
    if (zaznam) return;
    promitni(t);
    konciPas();
    const P = mipPrg(t.f);
    if (!P) {
      gl.vynechane++;
      rouryStat.snimek.vynech++;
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
    hlCeka = new Set(),
    hlPrg = (ms) => {
      if (HLP[ms]) return HLP[ms];
      const o = { depthStencil: { format: 'depth24plus', depthWriteEnabled: true, depthCompare: 'always' } };
      if (!STARE_ROURY && bezi) {
        if (!hlCeka.has(ms)) {
          hlCeka.add(ms);
          vytvorRouruAsync(popisPom(hlK(ms), [], o), 'hl:' + +ms).then((r) => {
            hlCeka.delete(ms);
            if (r) HLP[ms] = r;
          });
        }
        return null;
      }
      return (HLP[ms] = vytvorRouruSync(popisPom(hlK(ms), [], o), 'hl:' + +ms));
    };
  if (STARE_ROURY) ukazP = vytvorRouruSync(popisPom(ukazK, [{ format: FP }]), 'ukaz');
  else {
    const tPom0 = performance.now(),
      mipFormy = [...new Set(['rgba8unorm', 'rgba8unorm-srgb', 'r16float', 'rgba16float', 'r8unorm', RG])],
      hlO = { depthStencil: { format: 'depth24plus', depthWriteEnabled: true, depthCompare: 'always' } };
    const [u, h0, h1, ...mp] = await Promise.all([
      vytvorRouruAsync(popisPom(ukazK, [{ format: FP }]), 'ukaz'),
      vytvorRouruAsync(popisPom(hlK(false), [], hlO), 'hl:0'),
      vytvorRouruAsync(popisPom(hlK(true), [], hlO), 'hl:1'),
      ...mipFormy.map((f) => vytvorRouruAsync(popisPom(mipK, [{ format: f }]), 'mip:' + f)),
    ]);
    rouryStat.pripravaMs += performance.now() - tPom0;
    if (konecny || !u) return null;
    ukazP = u;
    HLP[false] = h0;
    HLP[true] = h1;
    mipFormy.forEach((f, i) => {
      if (mp[i]) mipP[f] = mp[i];
    });
  }
  // barvy s vyhlazením se slévají přímo kartou, hloubka se bere z prvního vzorku, jako ve WebGL
  function kopie(z, c, sx, sy, w, h, dx, dy) {
    promitni(z);
    if (c.cl) promitni(c);
    konciPas();
    if (HLOUB(z)) {
      const P = hlPrg(z.ms > 1);
      if (!P) {
        gl.vynechane++;
        rouryStat.snimek.vynech++;
        return;
      }
      if (uo + 256 > UV) odesli();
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
      if (sx || sy || dx || dy || z.wd != c.wd || z.h != c.h) throw Error('slití jen celého plátna');
      E()
        .beginRenderPass({ colorAttachments: [{ view: z.w, resolveTarget: c.w0, loadOp: 'load', storeOp: 'store' }] })
        .end();
      return;
    }
    E().copyTextureToTexture({ texture: z.g, origin: [sx, sy] }, { texture: c.g, origin: [dx, dy] }, [w, h]);
  }

  // ---- stav
  const S = {
    bl: false,
    dt: false,
    cu: false,
    po: false,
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
  const programy = [],
    nic = () => {},
    PRAZB = d.createBuffer({ size: 64, usage: BU.VERTEX, mappedAtCreation: true });
  new Float32Array(PRAZB.getMappedRange()).set([0, 0, 0, 1]);
  PRAZB.unmap();
  const RVAO = new Vao(),
    POR = { [C.LESS]: 'less', [C.LEQUAL]: 'less-equal', [C.ALWAYS]: 'always' },
    SMI = {
      [C.ONE]: 'one',
      [C.ZERO]: 'zero',
      [C.ONE_MINUS_SRC_ALPHA]: 'one-minus-src-alpha',
      [C.SRC_ALPHA]: 'src-alpha',
    };
  const cile = (f) => (f ? { c: f.c.map((x, i) => (f.db[i] ? x : null)), d: f.d } : { c: [platno(), null], d: null });
  function otevri() {
    const f = S.fw,
      q = cile(f),
      c0 = q.c.filter(Boolean),
      K = (f ? c0.map((t) => t.id).join('+') : 'okno' + PL.wd + 'x' + PL.h) + '/' + (q.d ? q.d.id : '');
    if (!f) obrNov = true;
    if (pas && pasK == K && !c0.some((t) => t.cl) && !(q.d && q.d.cl)) return q;
    konciPas();
    const n = (x) =>
        x ? { view: x.w0, loadOp: x.cl ? 'clear' : 'load', clearValue: x.cl || undefined, storeOp: 'store' } : null,
      ca = q.c[1] ? q.c.map(n) : [n(q.c[0])];
    pas = E().beginRenderPass({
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
    pasK = K;
    for (const t of c0) t.cl = null;
    if (q.d) q.d.cl = null;
    pas.st = {};
    return q;
  }

  // ---- programy
  function sestavPrg(p) {
    const [v, f] = p.sh[0].t == C.VERTEX_SHADER ? p.sh : [p.sh[1], p.sh[0]];
    const x = glslNaWgsl(v.s, f.s);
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
    p.u = new ArrayBuffer(x.vel);
    p.uF = new Float32Array(p.u);
    p.uI = new Int32Array(p.u);
    p.bg = new Map();
    p.zm = true;
    p.jt = x.tex.map(() => 0);
    p.l0 = d.createBindGroupLayout({
      entries: [
        { binding: 0, visibility: FV | FF, buffer: { type: 'uniform', hasDynamicOffset: true, minBindingSize: x.vel } },
      ],
    });
    p.b0 = d.createBindGroup({
      layout: p.l0,
      entries: [{ binding: 0, resource: { buffer: ubuf, offset: 0, size: x.vel } }],
    });
    p.rp = new Map();
    p.akt = [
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
      ...x.tex.map((t, i) => ({ name: t.n, type: t.stin ? C.SAMPLER_2D_SHADOW : C.SAMPLER_2D, l: { p, tx: i } })),
    ];
    programy.push(p);
  }
  const rozvT = (p, druhy) => {
    const k = druhy.join();
    let r = p.rp.get(k);
    if (!r) {
      const l1 = d.createBindGroupLayout({
        entries: p.x.tex.flatMap((t, i) => {
          const visibility = (t.vid & 1 ? FV : 0) | (t.vid & 2 ? FF : 0);
          return [
            {
              binding: t.b,
              visibility,
              texture: { sampleType: t.stin ? 'depth' : druhy[i] ? 'unfilterable-float' : 'float' },
            },
            {
              binding: t.b + 1,
              visibility,
              sampler: { type: t.stin ? 'comparison' : druhy[i] ? 'non-filtering' : 'filtering' },
            },
          ];
        }),
      });
      p.rp.set(k, (r = { l1, pl: d.createPipelineLayout({ bindGroupLayouts: [p.l0, l1] }) }));
    }
    return r;
  };
  const rozl = (p, va) =>
      p.x.vst
        .map((a) => {
          const z = va.a[a.l];
          return z && z.on ? `${z.st}:${z.o}:${z.f}:${z.div || p.x.body ? 1 : 0}` : '-';
        })
        .join('|'),
    popisRoury = (p, q, ro, va) => {
      const bufs = p.x.vst.map((a) => {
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
              color: { srcFactor: SMI[S.bs], dstFactor: SMI[S.bd] },
              alpha: { srcFactor: SMI[S.bs], dstFactor: SMI[S.bd] },
            }
          : undefined,
        cs = q.c[1] ? q.c : [q.c[0]],
        targets = cs.some(Boolean)
          ? cs.map((t, i) =>
              t ? { format: t.f, ...(blend ? { blend } : {}), writeMask: p.x.vys.includes(i) ? 15 : 0 } : null,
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
                depthCompare: S.dt ? POR[S.df] : 'always',
                ...(S.po ? { depthBias: S.pb, depthBiasSlopeScale: S.ps } : {}),
              },
            }
          : {}),
      };
    },
    roura = (p, q, ro, dk, va, top) => {
      const k = [
        dk,
        STARE_ROURY ? va.id : rozl(p, va),
        top,
        S.bl ? S.bs + '.' + S.bd : 0,
        q.d && S.dt ? S.df + '.' + S.dm : 0,
        S.cu ? S.cf : 0,
        S.po ? S.pb + '.' + S.ps : 0,
        ...q.c.map((t) => (t ? t.f + t.ms : 0)),
        q.d ? q.d.ms : 0,
      ].join();
      let r = p.cache.get(k);
      if (r) return r;
      if (zaznam) {
        const pk = p.id + ':' + k;
        if (!p.ceka.has(k) && !cekaP.has(pk)) cekaP.set(pk, { p, k, desc: popisRoury(p, q, ro, va) });
        return null;
      }
      if (!STARE_ROURY && bezi) {
        if (!p.ceka.has(k)) {
          p.ceka.add(k);
          vytvorRouruAsync(popisRoury(p, q, ro, va), p.jm || 'beh').then((r) => {
            p.ceka.delete(k);
            if (r) p.cache.set(k, r);
          });
        }
        return null;
      }
      r = vytvorRouruSync(popisRoury(p, q, ro, va), p.jm || 'sync');
      p.cache.set(k, r);
      return r;
    };

  function kresli(n, inst, ind, od) {
    if (!n || !inst) return;
    const p = S.p,
      va = S.va || RVAO,
      x = p.x;
    // textury programu; co je připojené jako cíl, se číst nesmí a WebGPU to ohlásí
    let id = '';
    const tt = x.tex.map((t, i) => {
      let q = S.tx[p.jt[i]];
      if (!q || !q.g) q = t.stin ? PRAZH : PRAZ;
      id += q.id + '.' + (q.sv || 0) + ',';
      return q;
    });
    const q0 = cile(S.fw),
      druhy = tt.map((t) =>
        (HLOUB(t) && !t.cmp) || (t.f == 'rgba32float' && !umi.includes('float32-filterable')) ? 1 : 0,
      ),
      dk = druhy.join(''),
      ro = rozvT(p, druhy),
      P = roura(p, q0, ro, dk, va, x.body ? 1 : 0);
    if (!P) {
      if (!zaznam) {
        gl.vynechane++;
        rouryStat.snimek.vynech++;
      }
      return;
    }
    for (const q of tt) if (q.cl) promitni(q);
    if (uo + x.vel + 256 > UV) odesli();
    const q = otevri(),
      cil = q.c[0] || q.c[1] || q.d,
      st = pas.st;
    if (st.P != P) {
      pas.setPipeline(P);
      st.P = P;
    }
    // výřez smí ve WebGL přesahovat plátno; pak se místo něj posune obraz už ve vertex shaderu
    const [X, Y, w, h] = S.vp,
      W = cil.wd,
      H = cil.h,
      uv = X >= 0 && Y >= 0 && X + w <= W && Y + h <= H,
      vk = uv ? X + ',' + Y + ',' + w + ',' + h : 'cele';
    if (st.vk != vk) {
      uv ? pas.setViewport(X, Y, w, h, 0, 1) : pas.setViewport(0, 0, W, H, 0, 1);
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
      pas.setScissorRect(...s);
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
      p.po = uo;
      uo = (uo + x.vel + 255) & ~255;
      p.zm = false;
      p.gen = gen;
    }
    pas.setBindGroup(0, p.b0, [p.po]);
    const bk = dk + '/' + id;
    let g = p.bg.get(bk);
    if (!g) {
      g = d.createBindGroup({
        layout: ro.l1,
        entries: x.tex.flatMap((t, i) => [
          { binding: t.b, resource: tt[i].w },
          { binding: t.b + 1, resource: vzor(tt[i]) },
        ]),
      });
      g.ids = tt.map((t) => t.id);
      p.bg.set(bk, g);
    }
    pas.setBindGroup(1, g);
    x.vst.forEach((a, i) => {
      const z = va.a[a.l];
      pas.setVertexBuffer(i, z && z.on ? z.b.g : PRAZB);
    });
    if (ind) {
      const e = va.e;
      if (st.e != e || st.it != ind) {
        pas.setIndexBuffer(e.g, ind == C.UNSIGNED_SHORT ? 'uint16' : 'uint32');
        st.e = e;
        st.it = ind;
      }
      pas.drawIndexed(n, inst, od / (ind == C.UNSIGNED_SHORT ? 2 : 4));
    } else if (x.body) pas.draw(6, n);
    else pas.draw(n, inst, od);
  }
  let gen = 0;
  {
    const o = odesli;
    odesli = () => {
      o();
      gen++;
    };
  } // po odeslání se místo pro uniformy používá znovu od začátku

  const nahraj = (b, dt, usage) => {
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
  const CTI = {
    [C.SHORT]: [Int16Array, 32767],
    [C.UNSIGNED_SHORT]: [Uint16Array, 65535],
    [C.BYTE]: [Int8Array, 127],
    [C.UNSIGNED_BYTE]: [Uint8Array, 255],
  };
  function ukazatel(l, n, t, nor, st, o) {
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
    // tvar, který WebGPU neumí číst přímo (lichá délka záznamu, celá čísla jako desetinná), se jednou přepíše na desetinná čísla
    if (!b.data) throw Error('data vrcholů už nejsou v paměti');
    const [K, m] = CTI[t],
      V = b.data,
      s = K.BYTES_PER_ELEMENT,
      k = Math.floor((V.byteLength - o - n * s) / st) + 1,
      D = new DataView(V.buffer, V.byteOffset),
      cti = (q) =>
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
        const v = cti(o + i * st + j * s);
        F[i * n + j] = nor ? Math.max(v / m, -1) : v;
      }
    const nb = new Buf();
    nahraj(nb, F, BU.VERTEX);
    z.b = nb;
    z.st = n * 4;
    z.o = 0;
    z.f = VF[C.FLOAT][n];
  }

  const zap = (l, F, n, I) => {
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
        S.po = v;
        break;
      case C.SCISSOR_TEST:
        S.sc = v;
        break;
      default:
        throw Error('enable ' + k);
    }
  };
  const akt = () => S.tx[S.tj],
    ram = (t) => (t == C.READ_FRAMEBUFFER ? S.fr : S.fw),
    prip = (f, k, t) => {
      if (k == C.DEPTH_ATTACHMENT) f.d = t;
      else f.c[k - C.COLOR_ATTACHMENT0] = t;
    };
  const gl = {
    ...C,
    jadro: 'WebGPU',
    roury: rouryStat,
    vynechane: 0,
    zaznamRour: (v) => {
      if (v) {
        if (!zaznam) ulozS = { ...S, vp: [...S.vp], sr: [...S.sr], cc: [...S.cc], tx: [...S.tx] };
        zaznam = true;
      } else {
        zaznam = false;
        if (ulozS) {
          Object.assign(S, ulozS);
          ulozS = null;
        }
      }
    },
    pripravRoury: async () => {
      const polozky = [...cekaP.values()];
      cekaP.clear();
      if (!polozky.length) return;
      const t0 = performance.now();
      for (const { p, k } of polozky) p.ceka.add(k);
      await Promise.all(
        polozky.map(async ({ p, k, desc }) => {
          const r = await vytvorRouruAsync(desc, p.jm || 'predem');
          p.ceka.delete(k);
          if (r) p.cache.set(k, r);
        }),
      );
      if (!rouryStat.nacteno) rouryStat.pripravaMs += performance.now() - t0;
    },
    spustRoury: () => {
      bezi = !STARE_ROURY;
      rouryStat.nacteno = true;
      rouryStat.nacteniMs = performance.now();
    },
    dokresleno: () => d.queue.onSubmittedWorkDone(),
    Textura: Txt,
    Ramec: Ram,
    canvas: cv,
    zarizeni: d,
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
    compileShader: nic,
    attachShader: (p, o) => {
      p.sh.push(o);
    },
    linkProgram: (p) => {
      try {
        sestavPrg(p);
      } catch (e) {
        p.ch = e.message;
        selhani('překlad shaderu', e.message);
      }
    },
    getProgramParameter: (p, k) => (k == C.ACTIVE_UNIFORMS ? p.akt.length : k == C.LINK_STATUS ? !p.ch : true),
    getProgramInfoLog: (p) => p.ch || '',
    getShaderInfoLog: () => '',
    getActiveUniform: (p, i) => p.akt[i],
    getUniformLocation: (p, n) => (p.akt.find((u) => u.name == n) || { l: null }).l,
    useProgram: (p) => {
      S.p = p;
    },
    deleteProgram: (p) => {
      const i = programy.indexOf(p);
      if (i >= 0) programy.splice(i, 1);
    },
    uniform1f: (l, v) => zap(l, v, 1),
    uniform1i: (l, v) => zap(l, v, 1, true),
    uniform2f: (l, a, b) => zap(l, [a, b], 2),
    uniform2fv: (l, v) => zap(l, v, 2),
    uniform3fv: (l, v) => zap(l, v, 3),
    uniform4fv: (l, v) => zap(l, v, 4),
    uniformMatrix4fv: (l, t, v) => zap(l, v, 16),
    activeTexture: (k) => {
      S.tj = k - C.TEXTURE0;
    },
    bindTexture: (k, t) => {
      S.tx[S.tj] = t;
    },
    texStorage2D: (k, m, i, w, h) => {
      zaloz(akt(), w, h, FORM[i], m);
    },
    texParameteri: (k, p, v) => {
      const t = akt();
      t.sam = null;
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
      const t = akt();
      t.sam = null;
      t.sv = (t.sv || 0) + 1;
      t.an = v;
    },
    pixelStorei: nic,
    texImage2D: (k, l, i, f, t, im) => {
      const x = akt(),
        w = im.naturalWidth,
        h = im.naturalHeight,
        sr = i == C.SRGB8_ALPHA8;
      zaloz(x, w, h, FORM[i], Math.floor(Math.log2(Math.max(w, h))) + 1);
      let z = im;
      const nah = () =>
        d.queue.copyExternalImageToTexture(
          { source: z },
          { texture: x.g, colorSpace: 'srgb', premultipliedAlpha: false },
          [w, h],
        );
      try {
        nah();
      } catch (e) {
        z = document.createElement('canvas');
        z.width = w;
        z.height = h;
        z.getContext('2d').drawImage(im, 0, 0);
        nah();
      }
    },
    texSubImage2D: (k, l, x, y, w, h, f, t, dt) => {
      if (zaznam) return;
      odesli();
      d.queue.writeTexture({ texture: akt().g, origin: [x, y] }, dt, { bytesPerRow: w * 16 }, [w, h]);
    },
    generateMipmap: () => mipy(akt()),
    deleteTexture: smaz,
    // paměť zmizelého úlomku korálu; příkazy, které ji ještě čtou, se nejdřív odešlou
    deleteBuffer: (b) => {
      if (!b || !b.g) return;
      odesli();
      b.g.destroy();
      b.g = null;
    },
    deleteVertexArray: () => {},
    deleteRenderbuffer: smaz,
    deleteFramebuffer: nic,
    bindRenderbuffer: (k, r) => {
      S.rb = r;
    },
    renderbufferStorageMultisample: (k, n, i, w, h) => {
      zaloz(S.rb, w, h, FORM[i], 1, 4);
    }, // WebGPU zná jen čtyři vzorky
    bindFramebuffer: (k, f) => {
      if (k != C.DRAW_FRAMEBUFFER) S.fr = f;
      if (k != C.READ_FRAMEBUFFER) S.fw = f;
    },
    framebufferTexture2D: (k, a, q, t) => prip(ram(k), a, t),
    framebufferRenderbuffer: (k, a, q, r) => prip(ram(k), a, r),
    checkFramebufferStatus: () => C.FRAMEBUFFER_COMPLETE,
    drawBuffers: (l) => {
      S.fw.db = [l[0] == C.COLOR_ATTACHMENT0, l[1] == C.COLOR_ATTACHMENT1];
    },
    readBuffer: (k) => {
      if (S.fr) S.fr.cte = k == C.NONE ? -1 : k - C.COLOR_ATTACHMENT0;
    },
    // mazání se provede až se začátkem dalšího kreslení, to je pro kartu nejlevnější. Maže vždy celé plátno: jediné výřezy jsou u ryb, kde se zbytek nečte
    clear: (m) => {
      if (zaznam) return;
      const q = cile(S.fw);
      if (!S.fw) obrNov = true;
      if (m & C.COLOR_BUFFER_BIT) for (const t of q.c) if (t) t.cl = [...S.cc];
      if (m & C.DEPTH_BUFFER_BIT && q.d && S.dm) q.d.cl = [1];
      if (pas) konciPas();
    },
    clearColor: (...c) => {
      S.cc = c;
    },
    blitFramebuffer: (a, b, c, e, x, y, X, Y, m) => {
      if (zaznam) return;
      const r = S.fr,
        w = S.fw;
      if (c - a != X - x || e - b != Y - y) throw Error('kopie se změnou velikosti');
      if (m & C.COLOR_BUFFER_BIT) {
        const z = r.c[r.cte || 0];
        w.c.forEach((t, i) => {
          if (t && w.db[i]) {
            const cele = z.ms > 1;
            kopie(z, t, cele ? 0 : a, cele ? 0 : b, c - a, e - b, cele ? 0 : x, cele ? 0 : y);
          }
        });
      }
      if (m & C.DEPTH_BUFFER_BIT) kopie(r.d, w.d, a, b, c - a, e - b, x, y);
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
      nahraj(b, dt, el ? BU.INDEX : BU.VERTEX);
      if (!el && ArrayBuffer.isView(dt)) {
        b.data = dt;
        data.add(b);
        E();
      }
    },
    bufferSubData: (k, o, dt) => {
      if (zaznam) return;
      odesli();
      d.queue.writeBuffer(S.ab.g, o, dt.buffer, dt.byteOffset, dt.byteLength);
    },
    enableVertexAttribArray: (l) => {
      (S.va.a[l] || (S.va.a[l] = { div: 0 })).on = true;
    },
    vertexAttribPointer: ukazatel,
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
    drawArrays: (m, o, n) => kresli(n, 1, 0, o),
    drawElements: (m, n, t, o) => kresli(n, 1, t, o),
    drawElementsInstanced: (m, n, t, o, i) => kresli(n, i, t, o),
  };
  return gl;
};
