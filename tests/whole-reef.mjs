// Test logiky oddáleného pohledu na celý útes (#53) bez prohlížeče: node tests/whole-reef.mjs
import assert from 'assert';
import fs from 'fs';
import vm from 'vm';

const src = fs.readFileSync('src/whole-reef.js', 'utf8');

function nacti(hash) {
  const ctx = {
    H: new URLSearchParams(hash),
    OKO: [-4, 5.5, 79],
    TGY: 0.46,
    lerp: (a, b, t) => a + (b - a) * t,
  };
  vm.createContext(ctx);
  vm.runInContext(src, ctx, { filename: 'src/whole-reef.js' });
  return ctx;
}

// 1. Výchozí pohled se nesmí ani o vlas změnit
{
  const c = nacti('cas=2026-12-26T11:30:00&mraky=0&dni=60');
  const sig = [0.62, 0.17, 0.105];
  for (const tgy of [0.255, 0.319, 0.46, 0.691]) {
    assert.strictEqual(c.oddalZ(tgy), 79, 'výchozí oddalZ musí být 79');
  }
  for (const py of [-119, -40, 0, 36]) {
    assert.strictEqual(c.oddalY(py, 79), 5.5 + py, 'výchozí oddalY musí být 5.5 + py');
  }
  const os0 = c.ostrostCely(79);
  assert.strictEqual(os0.uOs, 77);
  assert.strictEqual(os0.uBl, 1);
  assert.strictEqual(c.mlhaCely(sig, 79), sig, 'výchozí mlhaCely vrací původní pole');
  assert.strictEqual(c.pasVidet(24), 24);
  assert.strictEqual(c.pasVidet(32), 32);
  assert.strictEqual(c.pasVidet(44), 44);
}

// 2. Oddálený pohled (?oddal=1) pojme celou výšku útesu na všech poměrech stran
{
  const c = nacti('oddal=1');
  const displeje = [
    ['telefon 390x844', 390 / 844],
    ['Duo vnější 430x620', 430 / 620],
    ['Duo vnitřní 860x620', 860 / 620],
    ['široký 1280x720', 1280 / 720],
  ];
  for (const [jm, a] of displeje) {
    const f = a > 1.25 ? 0.5 : 2 * Math.atan((Math.tan(0.25) * 1.25) / a);
    const tgy = Math.tan(f / 2);
    const z = c.oddalZ(tgy);
    const y = c.oddalY(0, z);
    const yT = y - 2.5;
    const pol = tgy * z;
    assert(yT - pol <= -160, `${jm}: spodek útesu se nevejde (${(yT - pol).toFixed(1)})`);
    assert(yT + pol >= 66, `${jm}: vršek útesu se nevejde (${(yT + pol).toFixed(1)})`);
    const os = c.ostrostCely(z);
    assert.strictEqual(os.uOs, z - 2, `${jm}: ostrost musí sledovat vzdálenost kamery`);
    assert.strictEqual(os.uBl, 0, `${jm}: celý útes musí být ostrý`);
    const sig = [0.62, 0.17, 0.105];
    const ms = c.mlhaCely(sig, z);
    assert(ms[0] < sig[0] && ms[0] > 0, `${jm}: mlha se musí úměrně zeslabit`);
    c.OKO = [-4, y, z];
    c.TGY = tgy;
    assert(c.pasVidet(24) >= tgy * z + 24 - 1e-6, `${jm}: dosah živočichů musí pokrýt celý záběr`);
  }
}

// 3. Síť střední stěny (data/wall.bin) navazuje na pravý okraj bez svislého řezu a stáčí se dozadu
{
  const b = fs.readFileSync('data/wall.bin');
  const d = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const n = d.getUint32(0, true);
  const m = d.getUint32(4, true);
  const mer = d.getFloat32(8, true);
  const ib = d.getUint32(12, true);
  assert.strictEqual(b.length, 20 + n * 20 + m * ib, 'neplatná délka data/wall.bin');
  assert(mer >= 200, 'měřítko wall.bin musí pojmout rozšířenou stěnu');

  let maNavaznost = 0;
  let maOhybVzadu = 0;
  let uvnitrBlizkeho = 0;
  for (let i = 0; i < n; i++) {
    const o = 20 + i * 20;
    const x = (d.getInt16(o, true) / 32767) * mer;
    const y = (d.getInt16(o + 2, true) / 32767) * mer;
    const z = (d.getInt16(o + 4, true) / 32767) * mer;
    if (x >= 55 && x <= 75 && z >= 35 && y >= -176 && y <= 56) maNavaznost++;
    if (x >= 165 && z <= -220) maOhybVzadu++;
    if (x <= 50 && z >= -42 && z <= 25 && y >= -160 && y <= 48) uvnitrBlizkeho++;
  }
  assert(maNavaznost > 500, `chybí navazující stěna za pravým okrajem (jen ${maNavaznost} bodů)`);
  assert(maOhybVzadu > 200, `stěna se vpravo nestáčí dozadu do oparu (jen ${maOhybVzadu} bodů)`);
  assert.strictEqual(uvnitrBlizkeho, 0, `wall.bin nesmí zasahovat do vnitřku blízkého útesu (${uvnitrBlizkeho} bodů)`);
}

// 4. Nárůst velikosti stahování nepřekračuje 10 %
{
  const BASE = 15938601;
  const files = fs.readdirSync('web/assets');
  let total = fs.statSync('web/index.html').size;
  for (const f of files) total += fs.statSync('web/assets/' + f).size;
  const pct = ((total - BASE) / BASE) * 100;
  assert(pct <= 10, `velikost stahování narostla o ${pct.toFixed(2)} % (> 10 %)`);
  console.log(`OK: whole-reef testy prošly (stahování ${(total / 1e6).toFixed(2)} MB, +${pct.toFixed(2)} %)`);
}
