// Než se útes stáhne a nakreslí: tmavá voda, paprsky od hladiny a stoupající bubliny. Rozplyne ji src/loading-screen.js.
// Všechno je v CSS a hýbe se jen transform a opacity, takže animace nestojí na hlavním vlákně. Bez masek a filtrů: brzdily by přípravu útesu.
// Voda se prosvětluje sama časem a k tomu podle dvou proměnných na <html> (0 až 1): --nacteno je podíl staženého (src/loader.js), --pripraveno podíl připravené scény.
// Když se stahování nepovede, loader přidá třídu nestazeno: bubliny a paprsky zmizí a objeví se zpráva.

import { TEXTY } from './texts.mjs';

// [vodorovně od středu v px, průměr v px, posun v čase v s, doba výstupu v s]; záporný posun: první bubliny stoupají hned
const BUBBLES = [
  [-8, 13, -1.6, 6],
  [10, 7, -2.4, 5.2],
  [-20, 9, -4.2, 6.8],
  [6, 20, -0.3, 7.6],
  [22, 8, -3.4, 5.8],
  [-14, 6, -0.9, 5],
  [0, 10, -5.4, 7],
];
// [vodorovně v %, šířka v %, náklon ve stupních, posun v čase v s, doba v s]
const RAYS = [
  [12, 16, 14, -2, 7],
  [36, 22, 5, -5, 9],
  [58, 13, -5, -1, 6],
  [74, 19, -13, -4, 8],
];

export const LOADING_HTML = `<div id="nacitani" role="status" aria-label="${TEXTY.cs['loading.label']}">${RAYS.map(
  ([x, w, angle, delay, time]) =>
    `<u style="left:${x}%;width:${w}%;rotate:${angle}deg;animation-delay:${delay}s;animation-duration:${time}s"></u>`,
).join('')}${BUBBLES.map(
  ([x, size, delay, time]) =>
    `<i style="--x:${x}px;--r:${size}px;animation-delay:${delay}s;animation-duration:${time}s"><b></b></i>`,
).join('')}<p role="alert">${TEXTY.cs['loading.failed']}<br>${TEXTY.cs['loading.retry']}</p></div>`;

const LIGHT =
  'content:"";position:absolute;inset:0;background:radial-gradient(max(110vw,640px) 80vh at 50% 0,rgba(122,205,224,.55),rgba(64,150,178,.24) 40%,rgba(20,80,108,0));';

export const LOADING_CSS =
  '#nacitani{position:fixed;inset:0;z-index:10;overflow:hidden;pointer-events:none;background:linear-gradient(#0a3247,#062131 45%,#03121c);transition:opacity 1.4s ease-in-out}' +
  '#nacitani.pryc{opacity:0}' +
  '.duo #nacitani{position:absolute;inset:0 auto auto 0;width:var(--w);height:var(--h)}' +
  `#nacitani::before{${LIGHT}animation:svita 14s cubic-bezier(.2,.6,.4,1) both}` +
  `#nacitani::after{${LIGHT}opacity:calc(.35*var(--nacteno,0) + .45*var(--pripraveno,0));transition:opacity .8s ease-out}` +
  '#nacitani u{position:absolute;top:-12%;height:85%;transform-origin:50% 0;background:radial-gradient(50% 100% at 50% 0,rgba(170,228,240,.32),rgba(130,205,225,.13) 50%,rgba(120,200,220,0));animation:paprsek 7s ease-in-out infinite alternate}' +
  '#nacitani i{position:absolute;left:calc(50% + var(--x) - var(--r)/2);top:66%;width:var(--r);height:var(--r);opacity:0;animation:stoupa 6s linear infinite}' +
  '#nacitani b{display:block;height:100%;border-radius:50%;background:radial-gradient(circle at 34% 28%,rgba(255,255,255,.95) 0 9%,rgba(255,255,255,0) 26%),radial-gradient(circle,rgba(170,226,240,.1) 45%,rgba(190,236,248,.7) 100%);animation:houpe 1.9s ease-in-out infinite alternate}' +
  '#nacitani p{display:none;position:absolute;left:24px;right:24px;top:44%;margin:0;color:#dcebf0;text-align:center;font:16px/24px ui-rounded,"SF Pro Rounded",system-ui,sans-serif}' +
  '.nestazeno #nacitani p{display:block}.nestazeno #nacitani :is(i,u){display:none}' +
  '@keyframes svita{from{opacity:.3}to{opacity:.75}}' +
  '@keyframes paprsek{from{opacity:.25;transform:translateX(-12%) rotate(-2deg)}to{opacity:.9;transform:translateX(12%) rotate(2deg)}}' +
  '@keyframes stoupa{0%{opacity:0;transform:translateY(0) scale(.5)}12%{opacity:.95}75%{opacity:.7}100%{opacity:0;transform:translateY(-38vh) scale(1.15)}}' +
  '@keyframes houpe{from{transform:translateX(-4px)}to{transform:translateX(4px)}}' +
  '@media(prefers-reduced-motion:reduce){#nacitani i{display:none}#nacitani u{animation:none;opacity:.5}}';
