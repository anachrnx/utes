// ---------- predators and their prey: grouper (Cephalopholis miniata), lionfish (Pterois volitans), jack (Caranx melampygus) and the school of anthias (Pseudanthias squamipinnis)
// The outlines are directly in template points: head on the left, [x, back, belly, half of the width]. The mouth is [x,y of the tip, x,y of the corner]
const outline = (B, pl, d) =>
  conversion(
    {
      B: B.map(([x, a, b, w]) => [1160 - x, a + 10, b + 10, w]),
      pl: pl.map((p) => p.map((l) => l.map(([x, y]) => [1160 - x, y + 10]))),
    },
    d,
  );
const mouthOf = ([a, b, c, d]) =>
  `h-=2.6*smoothstep(3.,0.,us(p,vec2(${a}.,${b}.),vec2(${c}.,${d}.)));
  h+=1.4*smoothstep(4.,0.,abs(us(p,vec2(${a}.,${b}.),vec2(${c}.,${d}.))-9.))*step(${b}.,p.y+14.);
  return h;
}
`;
const heightWithMouth = (vy, tl) => vy.replace(/return h;\s*}\s*$/, mouthOf(tl));
const cavWithMouth = (cav, [a, b, c, d]) =>
  cav + `cav=max(cav,smoothstep(3.6,.4,us(p,vec2(${a}.,${b}.),vec2(${c}.,${d}.)))*.95);`;
const MOUTHS = { grouper: [281, 434, 372, 472], lionfish: [281, 446, 356, 476], jack: [281, 446, 336, 466] };
const ANT = (male) =>
  outline(
    [
      [279, 430, 446, 8],
      [290, 414, 462, 17],
      [312, 394, 482, 27],
      [350, 370, 502, 36],
      [400, 350, 518, 42],
      [470, 340, 524, 43],
      [550, 342, 520, 40],
      [640, 354, 508, 33],
      [730, 374, 490, 24],
      [810, 392, 474, 16],
      [870, 400, 466, 11],
      [906, 401, 465, 8],
    ],
    [
      [
        [
          [405, 350],
          [470, 341],
          [550, 343],
          [640, 355],
          [730, 375],
          [810, 393],
        ],
        // the male has a single long ray, thin as a thread
        male
          ? [
              [410, 322],
              [436, 302],
              [452, 172],
              [482, 300],
              [523, 291],
              [562, 293],
              [604, 296],
              [650, 300],
              [700, 306],
              [745, 312],
              [790, 320],
              [828, 340],
              [860, 368],
            ]
          : [
              [418, 318],
              [452, 284],
              [505, 292],
              [600, 296],
              [710, 306],
              [800, 322],
              [860, 368],
            ],
      ],
      [
        [
          [620, 510],
          [690, 498],
          [760, 484],
          [815, 473],
        ],
        [
          [640, 548],
          [700, 572],
          [780, 566],
          [850, 520],
        ],
      ],
      [
        [
          [900, 402],
          [902, 418],
          [902, 433],
          [902, 448],
          [900, 464],
        ],
        [
          [1096, 312],
          [1004, 372],
          [962, 433],
          [1004, 494],
          [1096, 554],
        ],
      ],
    ],
    {
      numParam: male ? 14 : 13,
      lod: 4,
      skin: 640,
      sizeF: male ? 0.52 : 0.44,
      eye: [352, 412, 21],
      prs: [448, 446, 3.0],
      belly: [440, 512],
      bellyV: 1.9,
      pair: [17, 11, 13],
      rainbow: male ? [0.3, 0.12, 0.3] : [0.34, 0.2, 0.36],
      vy: RELIEF(352, 412, 21, 285, 442, 120),
      cav: CAV(352, 412, 21, 285, 442),
      color:
        BAR0 +
        (male
          ? `c=mix(vec3(.62,.07,.20),vec3(.80,.24,.30),smoothstep(.2,.95,rel));
c=mix(c,vec3(.86,.34,.10),smoothstep(420.,300.,p.x)*.55);`
          : `c=mix(vec3(.93,.23,.015),vec3(.97,.47,.10),smoothstep(.15,.95,rel));`) +
        `c=mix(c,vec3(.52,.16,.62),smoothstep(7.,3.,us(p,vec2(372.,424.),vec2(462.,462.)))*.8);
c+=vec3(.12,.05,.02)*smoothstep(.5,.1,length((p-vec2(560.,430.))/vec2(260.,70.)));
c*=sum0;`,
    },
  );
Object.assign(DR, {
  anthias: ANT(false),
  anthiasM: ANT(true),
  // grouper: a massive head with a large mouth, a rounded tail, bright blue dots on the red body and fins
  grouper: outline(
    [
      [279, 428, 440, 6],
      [286, 418, 452, 13],
      [300, 408, 466, 20],
      [325, 392, 482, 29],
      [360, 370, 500, 38],
      [400, 346, 514, 45],
      [450, 322, 526, 50],
      [510, 308, 532, 51],
      [570, 306, 532, 49],
      [640, 314, 524, 44],
      [710, 332, 510, 36],
      [780, 354, 492, 27],
      [840, 372, 478, 19],
      [880, 380, 472, 14],
      [906, 382, 470, 10],
    ],
    [
      [
        [
          [430, 330],
          [500, 311],
          [570, 309],
          [640, 317],
          [710, 335],
          [780, 357],
          [838, 374],
        ],
        [
          [446, 296],
          [510, 262],
          [590, 254],
          [660, 262],
          [722, 268],
          [796, 258],
          [856, 280],
          [884, 320],
          [874, 356],
        ],
      ],
      [
        [
          [660, 521],
          [720, 507],
          [780, 491],
          [834, 478],
        ],
        [
          [678, 556],
          [734, 592],
          [796, 600],
          [848, 572],
          [866, 520],
          [854, 488],
        ],
      ],
      [
        [
          [898, 384],
          [901, 405],
          [902, 426],
          [901, 447],
          [898, 468],
        ],
        [
          [984, 340],
          [1026, 374],
          [1044, 426],
          [1026, 478],
          [984, 512],
        ],
      ],
    ],
    {
      numParam: 10,
      lod: 1.3,
      skin: 1536,
      sizeF: 1.5,
      eye: [382, 394, 18],
      prs: [482, 460, 4.1],
      belly: [474, 522],
      bellyV: 2.5,
      pair: [23, 13, 16],
      rainbow: [0.36, 0.09, 0.02],
      tl: MOUTHS.grouper,
      vy: heightWithMouth(RELIEF(382, 394, 18, 281, 434, 170), MOUTHS.grouper),
      cav: cavWithMouth(CAV(382, 394, 18, 281, 434), MOUTHS.grouper),
      color:
        BAR0 +
        `c=mix(vec3(.50,.045,.010),vec3(.86,.15,.022),smoothstep(.05,.8,rel+fb(u,5,41,3)*.3));
c=mix(c,vec3(.36,.035,.014),smoothstep(.1,.5,fb(u,6,47,3)+.18*sin(p.x*.034))*.45*smoothstep(.9,.4,rel));
c=mix(c,vec3(.90,.30,.08),smoothstep(.75,1.,rel)*smoothstep(560.,400.,p.x)*.4);
c*=sum0;
vec2 g=p+vec2(gn(u,30,61),gn(u,30,62))*2.5;
float bu=20.,s=9.;
vec2 i0=floor(g/bu);
for(int a=-1;a<2;a++)for(int b=-1;b<2;b++){
  vec2 o=i0+vec2(float(a),float(b));
  vec2 n=fract(sin(vec2(dot(o,vec2(127.1,311.7)),dot(o,vec2(269.5,183.3))))*43758.5453);
  s=min(s,length(g/bu-o-.25-.5*n)-.15*(.75+.5*n.x));
}
s*=bu;
c=mix(c,vec3(.03,.012,.05),smoothstep(2.6,.6,s)*.75);
c=mix(c,vec3(.12,.44,.98),smoothstep(.8,-.8,s));`,
    },
  ),
  // lionfish: tall free spines, pectoral fins like a fan, vertical wine-red stripes
  lionfish: outline(
    [
      [279, 440, 452, 6],
      [288, 426, 466, 14],
      [310, 404, 486, 25],
      [340, 380, 502, 35],
      [380, 352, 518, 44],
      [430, 326, 532, 49],
      [490, 312, 540, 49],
      [560, 312, 538, 44],
      [640, 326, 526, 37],
      [720, 350, 508, 28],
      [800, 374, 490, 19],
      [860, 388, 478, 13],
      [906, 392, 474, 8],
    ],
    [
      [
        [
          [396, 346],
          [470, 319],
          [560, 315],
          [640, 329],
          [720, 353],
          [790, 374],
          [838, 385],
        ],
        [
          [404, 176],
          [474, 134],
          [560, 130],
          [650, 158],
          [722, 214],
          [764, 262],
          [820, 252],
          [876, 288],
          [890, 346],
        ],
      ],
      [
        [
          [650, 525],
          [710, 511],
          [770, 498],
          [830, 484],
        ],
        [
          [676, 582],
          [730, 622],
          [806, 628],
          [862, 580],
          [866, 506],
        ],
      ],
      [
        [
          [898, 393],
          [901, 413],
          [902, 433],
          [901, 453],
          [898, 473],
        ],
        [
          [1010, 322],
          [1066, 372],
          [1086, 433],
          [1066, 494],
          [1010, 544],
        ],
      ],
    ],
    {
      numParam: 11,
      lod: 1.4,
      skin: 1536,
      sizeF: 1.15,
      fanShape: 1,
      eye: [364, 392, 18],
      prs: [456, 470, 9.2],
      belly: [462, 530],
      bellyV: 4.2,
      pair: [18, 10, 15],
      rainbow: [0.3, 0.1, 0.05],
      tl: MOUTHS.lionfish,
      vy: heightWithMouth(RELIEF(364, 392, 18, 281, 446, 170), MOUTHS.lionfish),
      cav: cavWithMouth(CAV(364, 392, 18, 281, 446), MOUTHS.lionfish),
      color:
        BAR0 +
        `float w=gn(u,14,5)*9.+gn(u,40,8)*3.,x=p.x-(p.y-430.)*.10*smoothstep(420.,300.,p.x)+w;
float f1=x/47.,k=floor(f1),q=abs(fract(f1)-.5)*2.;
float si=mix(.70,.30,step(.5,fract(k*.5)));
float b=smoothstep(si+.10,si-.06,q);
c=mix(vec3(.84,.74,.64),vec3(.26,.028,.018),b);
c=mix(c,vec3(.50,.10,.05),b*smoothstep(.25,0.,abs(q-si*.5))*.45);
float hl=smoothstep(440.,360.,p.x),st=sin((p.y+p.x*.55)*.17+w*.2);
c=mix(c,mix(vec3(.80,.62,.50),vec3(.30,.035,.02),smoothstep(-.25,.15,st)),hl*.85);
c=mix(c,vec3(.86,.78,.70),smoothstep(.82,.98,rel)*.55);
c*=sum0;`,
    },
  ),
  // jack: a silver hunter of open water, a crescent tail on a thin stalk, blue fins
  jack: outline(
    [
      [279, 440, 452, 5],
      [288, 424, 462, 12],
      [305, 404, 476, 20],
      [335, 378, 492, 29],
      [380, 350, 508, 37],
      [440, 326, 524, 42],
      [520, 312, 534, 43],
      [600, 314, 530, 39],
      [680, 334, 514, 32],
      [760, 366, 492, 22],
      [830, 396, 466, 14],
      [880, 412, 450, 11],
      [906, 410, 452, 8],
    ],
    [
      [
        [
          [560, 315],
          [620, 321],
          [690, 339],
          [770, 372],
          [842, 402],
        ],
        [
          [640, 214],
          [664, 292],
          [716, 320],
          [794, 360],
          [866, 402],
        ],
      ],
      [
        [
          [586, 530],
          [640, 523],
          [710, 507],
          [780, 484],
          [846, 460],
        ],
        [
          [664, 630],
          [684, 558],
          [730, 532],
          [802, 498],
          [868, 460],
        ],
      ],
      [
        [
          [900, 412],
          [903, 422],
          [904, 431],
          [903, 440],
          [900, 450],
        ],
        [
          [1088, 268],
          [992, 372],
          [954, 431],
          [992, 490],
          [1088, 594],
        ],
      ],
    ],
    {
      numParam: 12,
      lod: 1.4,
      skin: 1536,
      sizeF: 1.9,
      glassLine: 0.55,
      eye: [352, 408, 17],
      prs: [470, 446, 4.7],
      crescent: 1,
      belly: [470, 526],
      bellyV: 1.5,
      pair: [24, 20, 18],
      rainbow: [0.42, 0.34, 0.1],
      tl: MOUTHS.jack,
      vy: heightWithMouth(RELIEF(352, 408, 17, 281, 446, 300), MOUTHS.jack),
      cav: cavWithMouth(CAV(352, 408, 17, 281, 446), MOUTHS.jack),
      color:
        BAR0 +
        `c=mix(vec3(.10,.17,.17),vec3(.50,.54,.50),smoothstep(.05,.62,rel));
c=mix(c,vec3(.30,.32,.13),smoothstep(.0,.25,rel)*smoothstep(.55,.28,rel)*.45);
c=mix(c,vec3(.72,.76,.76),smoothstep(.62,1.,rel)*.7);
c=mix(c,vec3(.03,.26,.62),smoothstep(24.,4.,du)*smoothstep(520.,620.,p.x)*.65);
c=mix(c,vec3(.03,.26,.62),smoothstep(20.,3.,dd)*smoothstep(560.,660.,p.x)*.5);
c*=sum0;
vec2 g=p/15.;
vec2 i0=floor(g);
float s=9.;
for(int a=-1;a<2;a++)for(int b=-1;b<2;b++){
  vec2 o=i0+vec2(float(a),float(b));
  vec2 n=fract(sin(vec2(dot(o,vec2(127.1,311.7)),dot(o,vec2(269.5,183.3))))*43758.5453);
  if(fract(n.x*7.3+n.y*3.1)>.42)continue;
  s=min(s,length(g-o-n)-.13);
}
c=mix(c,vec3(.015,.03,.09),smoothstep(.10,-.05,s)*smoothstep(.72,.5,rel)*smoothstep(360.,430.,p.x)*.85);
float ll=abs(p.y-mix(382.,431.,smoothstep(420.,690.,p.x)));
c*=1.-.25*smoothstep(3.,.5,ll)*smoothstep(400.,430.,p.x);
c=mix(c,vec3(.16,.22,.25),smoothstep(6.,3.,ll)*smoothstep(700.,740.,p.x)*(.5+.5*sin(p.x*.9)));`,
    },
  ),
});
