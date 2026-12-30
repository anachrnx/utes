// Before the reef downloads and draws: dark water, rays from the surface and rising bubbles. src/loading-screen.js fades it out.
// Everything is in CSS and only transform and opacity move, so the animation does not depend on the main thread. No masks or filters: they would slow the preparation of the reef.
// The water brightens by itself over time and also by two variables on <html> (0 to 1): --loaded is the share downloaded (src/loader.js), --ready the share of the scene prepared.
// When the download fails, the loader adds the class not-downloaded: the bubbles and rays disappear and a message shows up.

import { TEXTS } from './texts.mjs';

// [horizontally from the centre in px, diameter in px, time offset in s, rise time in s]; negative offset: the first bubbles rise right away
const BUBBLES = [
  [-8, 13, -1.6, 6],
  [10, 7, -2.4, 5.2],
  [-20, 9, -4.2, 6.8],
  [6, 20, -0.3, 7.6],
  [22, 8, -3.4, 5.8],
  [-14, 6, -0.9, 5],
  [0, 10, -5.4, 7],
];
// [horizontally in %, width in %, tilt in degrees, time offset in s, duration in s]
const RAYS = [
  [12, 16, 14, -2, 7],
  [36, 22, 5, -5, 9],
  [58, 13, -5, -1, 6],
  [74, 19, -13, -4, 8],
];

export const LOADING_HTML = `<div id="loading" role="status" aria-label="${TEXTS.cs['loading.label']}">${RAYS.map(
  ([x, w, angle, delay, time]) =>
    `<u style="left:${x}%;width:${w}%;rotate:${angle}deg;animation-delay:${delay}s;animation-duration:${time}s"></u>`,
).join('')}${BUBBLES.map(
  ([x, size, delay, time]) =>
    `<i style="--x:${x}px;--r:${size}px;animation-delay:${delay}s;animation-duration:${time}s"><b></b></i>`,
).join('')}<p role="alert">${TEXTS.cs['loading.failed']}<br>${TEXTS.cs['loading.retry']}</p></div>`;

const LIGHT =
  'content:"";position:absolute;inset:0;background:radial-gradient(max(110vw,640px) 80vh at 50% 0,rgba(122,205,224,.55),rgba(64,150,178,.24) 40%,rgba(20,80,108,0));';

export const LOADING_CSS =
  '#loading{position:fixed;inset:0;z-index:10;overflow:hidden;pointer-events:none;background:linear-gradient(#0a3247,#062131 45%,#03121c);transition:opacity 1.4s ease-in-out}' +
  '#loading.gone{opacity:0}' +
  '.duo #loading{position:absolute;inset:0 auto auto 0;width:var(--w);height:var(--h)}' +
  `#loading::before{${LIGHT}animation:brighten 14s cubic-bezier(.2,.6,.4,1) both}` +
  `#loading::after{${LIGHT}opacity:calc(.35*var(--loaded,0) + .45*var(--prepared,0));transition:opacity .8s ease-out}` +
  '#loading u{position:absolute;top:-12%;height:85%;transform-origin:50% 0;background:radial-gradient(50% 100% at 50% 0,rgba(170,228,240,.32),rgba(130,205,225,.13) 50%,rgba(120,200,220,0));animation:ray 7s ease-in-out infinite alternate}' +
  '#loading i{position:absolute;left:calc(50% + var(--x) - var(--r)/2);top:66%;width:var(--r);height:var(--r);opacity:0;animation:rise 6s linear infinite}' +
  '#loading b{display:block;height:100%;border-radius:50%;background:radial-gradient(circle at 34% 28%,rgba(255,255,255,.95) 0 9%,rgba(255,255,255,0) 26%),radial-gradient(circle,rgba(170,226,240,.1) 45%,rgba(190,236,248,.7) 100%);animation:sway 1.9s ease-in-out infinite alternate}' +
  '#loading p{display:none;position:absolute;left:24px;right:24px;top:44%;margin:0;color:#dcebf0;text-align:center;font:16px/24px ui-rounded,"SF Pro Rounded",system-ui,sans-serif}' +
  '.not-loaded #loading p{display:block}.not-loaded #loading :is(i,u){display:none}' +
  '@keyframes brighten{from{opacity:.3}to{opacity:.75}}' +
  '@keyframes ray{from{opacity:.25;transform:translateX(-12%) rotate(-2deg)}to{opacity:.9;transform:translateX(12%) rotate(2deg)}}' +
  '@keyframes rise{0%{opacity:0;transform:translateY(0) scale(.5)}12%{opacity:.95}75%{opacity:.7}100%{opacity:0;transform:translateY(-38vh) scale(1.15)}}' +
  '@keyframes sway{from{transform:translateX(-4px)}to{transform:translateX(4px)}}' +
  '@media(prefers-reduced-motion:reduce){#loading i{display:none}#loading u{animation:none;opacity:.5}}';
