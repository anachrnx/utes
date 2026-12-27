// Než se útes stáhne a nakreslí: tmavá voda, světlo od hladiny a pár bublin. Rozplyne ji src/loading-screen.js.
// Všechno je v CSS a hýbe se jen transform a opacity, takže se animace nezastaví, ani když příprava scény zabere celé hlavní vlákno.
// Světlo řídí proměnná --nacteno na <html> (0 až 1, kolik je staženo). Když ji nikdo nenastaví, svítí napůl.

// [vodorovně od středu v px, průměr v px, prodleva v s, doba výstupu v s]
const BUBBLES = [
  [-5, 11, 0, 6],
  [8, 6, 0.6, 5.2],
  [-12, 8, 2.1, 6.6],
  [4, 16, 3.1, 7.4],
  [15, 7, 4, 5.8],
];
const DELAY = 0.7; // z cache je útes hotový dřív a bubliny by jen problikly

export const LOADING_HTML = `<div id="nacitani" role="status" aria-label="Útes se načítá">${BUBBLES.map(
  ([x, size, delay, time]) =>
    `<i style="--x:${x}px;--r:${size}px;animation-delay:${(DELAY + delay).toFixed(1)}s;animation-duration:${time}s"><b></b></i>`,
).join('')}</div>`;

export const LOADING_CSS =
  '#nacitani{position:fixed;inset:0;z-index:8;overflow:hidden;pointer-events:none;background:linear-gradient(#0a3247,#062131 45%,#03121c);transition:opacity 1.4s ease-in-out}' +
  '#nacitani.pryc{opacity:0}' +
  '#nacitani::before{content:"";position:absolute;inset:0;background:radial-gradient(max(110vw,640px) 72vh at 50% 0,rgba(122,205,224,.55),rgba(64,150,178,.22) 38%,rgba(20,80,108,0));opacity:calc(.2 + .8*var(--nacteno,.45));transition:opacity 1s ease-out}' +
  '#nacitani i{position:absolute;left:calc(50% + var(--x) - var(--r)/2);top:58%;width:var(--r);height:var(--r);opacity:0;animation:stoupa 5s linear infinite}' +
  '#nacitani b{display:block;height:100%;border-radius:50%;background:radial-gradient(circle at 34% 28%,rgba(255,255,255,.9) 0 9%,rgba(255,255,255,0) 26%),radial-gradient(circle,rgba(170,226,240,.08) 45%,rgba(190,236,248,.6) 100%);animation:houpe 2.3s ease-in-out infinite alternate}' +
  '@keyframes stoupa{0%{opacity:0;transform:translateY(0) scale(.6)}18%{opacity:.9}70%{opacity:.65}100%{opacity:0;transform:translateY(-22vh) scale(1.1)}}' +
  '@keyframes houpe{from{transform:translateX(-3px)}to{transform:translateX(3px)}}' +
  '@media(prefers-reduced-motion:reduce){#nacitani i{display:none}}';
