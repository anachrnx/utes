// ---------- yellow tang (Zebrasoma flavescens), traced from photos of live fish; coordinates of the outline in template points
const BM = 17 / 768,
  bx = (p) => (600 - p) * BM,
  by = (p) => (430 - p) * BM;
const hunger = (T, x) => {
  let i = 0;
  while (i < T.length - 2 && x > T[i + 1][0]) i++;
  const a = T[Math.max(0, i - 1)],
    b = T[i],
    c = T[i + 1],
    d = T[Math.min(T.length - 1, i + 2)],
    h = c[0] - b[0],
    t = Math.max(0, Math.min(1, (x - b[0]) / h));
  const m0 = i ? (c[1] - a[1]) / (c[0] - a[0]) : (c[1] - b[1]) / h,
    m1 = i < T.length - 2 ? (d[1] - b[1]) / (d[0] - b[0]) : (c[1] - b[1]) / h,
    q = t * t,
    k = q * t;
  return (2 * k - 3 * q + 1) * b[1] + (k - 2 * q + t) * h * m0 + (3 * q - 2 * k) * c[1] + (k - q) * h * m1;
};
const TANG = {
  UPPER: [
    [279, 490],
    [282, 481],
    [290, 471],
    [305, 458],
    [322, 440],
    [337, 415],
    [349, 386],
    [361, 360],
    [376, 334],
    [396, 305],
    [416, 281],
    [440, 264],
    [480, 256],
    [540, 255],
    [600, 259],
    [660, 271],
    [710, 291],
    [760, 322],
    [800, 352],
    [838, 383],
    [866, 399],
    [888, 403],
    [906, 401],
  ],
  LOWER: [
    [279, 494],
    [283, 503],
    [292, 510],
    [318, 515],
    [345, 523],
    [370, 537],
    [400, 558],
    [430, 576],
    [460, 588],
    [500, 599],
    [560, 603],
    [620, 599],
    [680, 586],
    [740, 558],
    [790, 522],
    [830, 490],
    [860, 469],
    [888, 464],
    [906, 467],
  ],
  WIDTHS: [
    [279, 3],
    [284, 8.5],
    [296, 12.5],
    [318, 16.5],
    [345, 23],
    [372, 31],
    [400, 39],
    [440, 47],
    [500, 52],
    [560, 50.5],
    [620, 46],
    [680, 39],
    [740, 31],
    [800, 23],
    [850, 15.5],
    [888, 10.5],
    [906, 7],
  ],
  // fins: base → edge, the rays point backwards
  DORSAL: [
    [0, 428, 270, 433, 257],
    [0.08, 462, 259, 503, 211],
    [0.18, 505, 257, 588, 198],
    [0.3, 560, 257, 668, 188],
    [0.42, 615, 263, 742, 186],
    [0.55, 675, 278, 796, 225],
    [0.68, 732, 306, 840, 284],
    [0.8, 785, 342, 869, 337],
    [0.9, 828, 376, 884, 376],
    [1, 860, 397, 879, 397],
  ],
  ANAL: [
    [0, 486, 597, 498, 605],
    [0.12, 540, 602, 590, 612],
    [0.25, 590, 600, 656, 629],
    [0.4, 650, 592, 740, 638],
    [0.55, 710, 571, 812, 632],
    [0.7, 765, 540, 863, 592],
    [0.82, 808, 506, 887, 536],
    [0.92, 842, 482, 894, 492],
    [1, 864, 468, 884, 472],
  ],
  TAIL: [
    [0, 884, 404, 1040, 334],
    [0.06, 886, 407, 1047, 343],
    [0.18, 889, 414, 1043, 372],
    [0.34, 892, 424, 1036, 405],
    [0.5, 893, 434, 1033, 434],
    [0.66, 892, 444, 1036, 463],
    [0.82, 889, 454, 1043, 496],
    [0.94, 886, 461, 1047, 525],
    [1, 884, 464, 1040, 534],
  ],
  eye: [382, 372, 24.5],
  skin: 2560,
  prs: [446, 483, 3.75],
  belly: [468, 588],
  sizeF: 1,
  rainbow: [0.3, 0.2, 0.025],
  vy: `float hide(vec2 p){
  return bz(p,vec2(446,388),vec2(462,446),vec2(404,496));
}
float vy(vec2 p){
  vec3 f=pf(p.x);
  float du=p.y-f.x,dd=f.y-p.y,h=0.;
  float tl=smoothstep(395.,470.,p.x)*smoothstep(900.,820.,p.x);
  vec2 u=p/vec2(800.,800.);
  {
    vec3 z=scaleBumps(p+gn(u,9,3)*5.,6.);
    h+=(z.x*.5+smoothstep(0.,.12,z.y)*.5)*.42*smoothstep(430.,500.,p.x);
  }
  h+=fb(u,34,8,3)*.24; // fine scales and ripples of the skin
  float a=clamp((p.x-428.)/432.,0.,1.);
  float pa=sin((p.x+du*.55)*.62);
  h+=(smoothstep(20.,11.,du)*smoothstep(1.,6.,du)*(.30+.13*pa))*tl; // muscles under the dorsal fin
  float pb=sin((p.x+dd*.6)*.60);
  h+=(smoothstep(19.,10.,dd)*smoothstep(1.,6.,dd)*(.26+.12*pb))*smoothstep(500.,560.,p.x)*
    smoothstep(880.,820.,p.x);
  float k=hide(p),kt=smoothstep(395.,476.,p.y);
  h-=1.5*smoothstep(6.5,0.,k)*(.10+.90*kt);
  h+=2.1*smoothstep(26.,3.,k)*smoothstep(455.,425.,p.x)*smoothstep(385.,425.,p.y);
  h-=.9*smoothstep(7.,0.,bz(p,vec2(414,400),vec2(420,452),vec2(352,486)));
  float ll=abs(p.y-mix(f.x,f.y,.17+.20*smoothstep(560.,860.,p.x)));
  h+=.5*smoothstep(3.0,0.,ll)*smoothstep(445.,480.,p.x)*smoothstep(850.,810.,p.x)*(.6+.4*sin(p.x*.9));
  {
    float re=du/(f.y-f.x),
      pz=smoothstep(.17,.03,abs(re-.50-.03*sin(p.x*.02)))*smoothstep(520.,640.,p.x)*smoothstep(868.,790.,p.x);
    vec3 z=wo(u*vec2(1.,1.15)+gn(u,40,31)*.006,150,33);
    h+=pz*(1.-smoothstep(.1,.75,z.x))*.52;
  }
  h+=fb(u*vec2(1.,.6),9,70,2)*2.6*tl;
  h+=sin((p.x-(abs(p.y-430.))*.55)*.115+fb(u,7,75,2)*2.)*.42*smoothstep(500.,580.,p.x)*
    smoothstep(880.,800.,p.x);
  h+=fb(u,60,90,3)*.55*smoothstep(470.,400.,p.x);
  float e=length(p-vec2(382,372)),ea=atan(p.y-372.,p.x-382.);
  float vr=gn(vec2(ea/6.2832+.5,.3),9,61)*1.6;
  for(int i=0;i<3;i++)h+=(1.5-.42*float(i))*smoothstep(3.4,0.,abs(e-28.-float(i)*6.2-vr*(1.+float(i)*.6)))*
    (.65+.35*sin(ea*2.+float(i)*2.1+1.));
  h-=1.6*smoothstep(3.5,0.,abs(e-23.5));
  h-=2.4*smoothstep(2.6,0.,us(p,vec2(277,495),vec2(295,498)));
  h+=1.5*smoothstep(8.,2.,abs(length(p-vec2(293,495))-9.))*step(p.x,303.);
  h-=2.*smoothstep(2.6,.8,length((p-vec2(350,391))*vec2(1.,.8)))+1.6*
    smoothstep(2.2,.6,length(p-vec2(345,399)));
  float o1=us(p,vec2(833,433),vec2(868,434));
  h+=2.6*smoothstep(5.5,1.5,o1+smoothstep(860.,832.,p.x)*2.5);
  h-=.35*smoothstep(4.,0.,abs(o1-7.));
  for(int i=0;i<4;i++)h-=.32*smoothstep(8.,0.,abs(p.y-460.-float(i)*17.-(p.x-470.)*.12+gn(u,7,50+i)*9.))*
    smoothstep(450.,480.,p.x)*smoothstep(640.,540.,p.x);
  return h;
}
`,
  cav: `cav=smoothstep(8.,0.,hide(p))*.55*smoothstep(384.,430.,p.y);
cav=max(cav,smoothstep(3.4,.4,us(p,vec2(277,495),vec2(294,498)))*.9);
cav=max(cav,smoothstep(3.,.6,length((p-vec2(350,391))*vec2(1.,.8)))*.8);
cav=max(cav,smoothstep(3.6,0.,abs(length(p-vec2(382,372))-24.))*.55);
cav=max(cav,smoothstep(16.,3.,length((p-vec2(446,484))*vec2(1.,.7)))*.45);`,
  color: `vec2 u=p/800.;
float du=p.y-f.x,dd=f.y-p.y,rel=du/(f.y-f.x);
vec3 c=vec3(.86,.640,.006);
c=mix(c,vec3(.42,.58,.010),smoothstep(.35,.95,rel+fb(u,5,41,3)*.35)*smoothstep(850.,600.,p.x)*.80);
c=mix(c,vec3(.96,.44,.003),smoothstep(.48,.02,rel+fb(u,6,45,3)*.22)*.75);
c=mix(c,vec3(.93,.560,.006),smoothstep(60.,6.,du)*.65*smoothstep(400.,470.,p.x));
c=mix(c,vec3(.93,.55,.008),smoothstep(34.,4.,dd)*.5*smoothstep(560.,640.,p.x));
c=mix(c,vec3(.80,.72,.10),smoothstep(.70,1.05,rel)*smoothstep(560.,430.,p.x)*.45);
c=mix(c,vec3(.92,.55,.01),smoothstep(345.,290.,p.x)*.6);
{
  vec3 z=scaleBumps(p+gn(u,9,3)*5.,6.);
  c*=mix(1.,(.91+.16*z.z)*mix(.84,1.03,smoothstep(0.,.14,z.y)),smoothstep(430.,500.,p.x));
}
c*=.94+.20*fb(u,9,80,4)+.10*fb(u,90,90,3);
c=mix(c,c*vec3(1.02,.82,.8),smoothstep(.1,.5,fb(u,22,84,3))*.35);
c=mix(c,vec3(.93,.50,.01),smoothstep(34.,4.,length((p-vec2(462,488))*vec2(.7,1.)))*.55);
float k=hide(p);
float kt=smoothstep(400.,468.,p.y)*smoothstep(500.,484.,p.y);
{
  float ll=abs(p.y-mix(f.x,f.y,.17+.20*smoothstep(560.,860.,p.x)));
  c*=1.-.14*smoothstep(2.6,.4,ll)*smoothstep(445.,480.,p.x)*smoothstep(850.,810.,p.x);
  float e=length(p-vec2(382,372));
  c=mix(c,vec3(.62,.44,.02),smoothstep(44.,25.,e)*.45);
};
c=mix(c,vec3(.34,.19,.02),smoothstep(mix(2.,6.5,kt),.2,k)*(.03+.50*kt));
c=mix(c,vec3(.95,.74,.10),smoothstep(7.,3.,abs(k-6.))*step(p.x,470.)*kt*.18);
c=mix(c,vec3(.10,.04,.01),smoothstep(2.4,.2,us(p,vec2(277,495),vec2(293,498)))*.8);
c=mix(c,vec3(.08,.05,.01),smoothstep(2.8,1.,length((p-vec2(350,391))*vec2(1.,.8)))*.85);
float o1=us(p,vec2(836,433),vec2(866,434));
c=mix(c,vec3(.93,.96,.98),smoothstep(4.6,2.6,o1+smoothstep(858.,834.,p.x)*2.2));
float band=smoothstep(.10,.02,abs(rel-.52))*smoothstep(455.,520.,p.x)*smoothstep(850.,780.,p.x);
`,
};

// ---------- other species: outlines from the old aquarium (the head pointed right there), converted to the same coordinates
const OLD_SHAPES = {
  clownfish: {
    B: [
      [872, 436, 462, 8],
      [864, 422, 474, 17],
      [845, 400, 491, 28],
      [815, 374, 508, 39],
      [775, 350, 525, 49],
      [730, 334, 537, 56],
      [680, 326, 543, 59],
      [620, 325, 547, 59],
      [560, 331, 546, 55],
      [500, 345, 538, 47],
      [450, 363, 524, 39],
      [405, 382, 506, 30],
      [370, 393, 494, 21],
      [345, 397, 489, 15],
      [330, 399, 487, 10],
    ],
    pl: [
      [
        [
          [748, 350],
          [700, 342],
          [640, 338],
          [590, 341],
          [540, 350],
          [490, 362],
          [445, 378],
          [410, 394],
          [388, 404],
        ],
        [
          [756, 334],
          [716, 300],
          [668, 284],
          [620, 282],
          [575, 294],
          [535, 296],
          [485, 280],
          [430, 288],
          [392, 322],
          [374, 362],
          [380, 392],
        ],
      ],
      [
        [
          [560, 532],
          [520, 526],
          [480, 516],
          [440, 502],
          [405, 490],
          [388, 484],
        ],
        [
          [556, 548],
          [532, 586],
          [486, 602],
          [436, 594],
          [400, 566],
          [382, 528],
          [382, 496],
        ],
      ],
      [
        [
          [346, 406],
          [344, 424],
          [342, 443],
          [344, 462],
          [346, 480],
        ],
        [
          [296, 356],
          [244, 374],
          [218, 408],
          [211, 443],
          [218, 478],
          [244, 512],
          [296, 530],
        ],
      ],
    ],
  },
  blueTang: {
    B: [
      [874, 452, 474, 8],
      [866, 436, 484, 16],
      [845, 410, 500, 26],
      [815, 376, 520, 35],
      [775, 344, 540, 43],
      [725, 320, 556, 49],
      [670, 306, 566, 52],
      [610, 302, 568, 52],
      [550, 308, 562, 48],
      [490, 324, 548, 42],
      [440, 346, 528, 34],
      [395, 374, 504, 26],
      [360, 396, 486, 18],
      [340, 404, 478, 13],
      [326, 407, 475, 9],
    ],
    pl: [
      [
        [
          [760, 350],
          [745, 342],
          [700, 326],
          [640, 318],
          [580, 319],
          [520, 331],
          [460, 355],
          [410, 382],
          [380, 402],
        ],
        [
          [764, 338],
          [742, 308],
          [700, 284],
          [645, 268],
          [585, 264],
          [520, 271],
          [455, 292],
          [400, 326],
          [368, 364],
          [366, 394],
        ],
      ],
      [
        [
          [600, 554],
          [550, 548],
          [500, 534],
          [450, 514],
          [410, 492],
          [380, 476],
        ],
        [
          [604, 570],
          [560, 595],
          [505, 593],
          [450, 576],
          [402, 549],
          [370, 514],
          [366, 488],
        ],
      ],
      [
        [
          [342, 408],
          [340, 424],
          [338, 440],
          [340, 457],
          [342, 474],
        ],
        [
          [232, 334],
          [250, 388],
          [256, 440],
          [250, 494],
          [232, 548],
        ],
      ],
    ],
  },
  butterflyfish: {
    B: [
      [884, 474, 488, 6],
      [870, 470, 491, 8],
      [845, 464, 496, 11],
      [818, 454, 503, 15],
      [795, 430, 510, 22],
      [775, 396, 520, 30],
      [750, 362, 536, 37],
      [715, 330, 554, 44],
      [670, 308, 570, 49],
      [620, 298, 578, 50],
      [565, 302, 574, 46],
      [510, 320, 556, 40],
      [460, 348, 526, 32],
      [420, 380, 498, 23],
      [392, 398, 482, 16],
      [372, 404, 474, 11],
      [362, 406, 472, 8],
    ],
    pl: [
      [
        [
          [738, 356],
          [715, 342],
          [670, 322],
          [620, 312],
          [565, 316],
          [510, 334],
          [460, 362],
          [425, 388],
          [402, 402],
          [392, 408],
        ],
        [
          [738, 340],
          [702, 292],
          [648, 258],
          [584, 232],
          [520, 224],
          [458, 242],
          [414, 284],
          [390, 338],
          [384, 380],
          [388, 402],
        ],
      ],
      [
        [
          [612, 564],
          [560, 560],
          [510, 542],
          [465, 514],
          [430, 488],
          [404, 474],
          [394, 468],
        ],
        [
          [616, 582],
          [576, 618],
          [520, 638],
          [462, 630],
          [414, 594],
          [390, 544],
          [384, 498],
          [388, 474],
        ],
      ],
      [
        [
          [376, 410],
          [374, 425],
          [373, 440],
          [374, 455],
          [376, 470],
        ],
        [
          [264, 374],
          [256, 405],
          [254, 440],
          [256, 475],
          [264, 506],
        ],
      ],
    ],
  },
  chromis: {
    B: [
      [870, 434, 456, 9],
      [860, 416, 470, 18],
      [838, 394, 486, 28],
      [805, 372, 506, 36],
      [760, 354, 522, 42],
      [705, 342, 532, 45],
      [645, 338, 536, 45],
      [585, 342, 533, 42],
      [525, 352, 524, 37],
      [470, 366, 510, 31],
      [425, 380, 497, 25],
      [390, 390, 487, 19],
      [365, 395, 481, 13],
      [350, 398, 478, 9],
    ],
    pl: [
      [
        [
          [770, 366],
          [755, 362],
          [700, 352],
          [630, 348],
          [560, 356],
          [490, 372],
          [430, 390],
          [396, 402],
        ],
        [
          [776, 352],
          [746, 322],
          [690, 304],
          [625, 300],
          [560, 306],
          [490, 312],
          [424, 330],
          [384, 360],
          [380, 392],
        ],
      ],
      [
        [
          [600, 528],
          [540, 520],
          [490, 506],
          [440, 492],
          [402, 478],
        ],
        [
          [600, 540],
          [560, 566],
          [500, 572],
          [440, 560],
          [394, 534],
          [382, 496],
        ],
      ],
      [
        [
          [366, 400],
          [364, 420],
          [363, 438],
          [364, 456],
          [366, 474],
        ],
        [
          [222, 322],
          [262, 392],
          [284, 438],
          [262, 486],
          [222, 552],
        ],
      ],
    ],
  },
  coralButterfly: {
    B: [
      [880, 452, 474, 8],
      [868, 434, 488, 17],
      [848, 408, 506, 27],
      [818, 370, 528, 37],
      [778, 326, 554, 46],
      [728, 288, 580, 53],
      [668, 266, 598, 56],
      [605, 262, 602, 55],
      [545, 276, 590, 50],
      [490, 304, 566, 43],
      [440, 344, 532, 34],
      [402, 380, 500, 25],
      [374, 398, 484, 18],
      [350, 404, 478, 13],
      [336, 406, 476, 9],
    ],
    pl: [
      [
        [
          [745, 312],
          [700, 288],
          [640, 274],
          [580, 280],
          [520, 298],
          [465, 334],
          [420, 374],
          [392, 398],
        ],
        [
          [752, 292],
          [705, 254],
          [640, 234],
          [570, 230],
          [500, 232],
          [430, 250],
          [378, 292],
          [362, 340],
          [372, 384],
        ],
      ],
      [
        [
          [640, 592],
          [580, 590],
          [520, 572],
          [465, 540],
          [420, 506],
          [392, 486],
        ],
        [
          [644, 606],
          [600, 632],
          [530, 640],
          [460, 630],
          [400, 596],
          [372, 552],
          [372, 502],
        ],
      ],
      [
        [
          [346, 408],
          [344, 424],
          [342, 440],
          [344, 456],
          [346, 472],
        ],
        [
          [252, 372],
          [236, 404],
          [230, 440],
          [236, 476],
          [252, 508],
        ],
      ],
    ],
  },
  powderTang: {
    B: [
      [874, 446, 470, 8],
      [864, 428, 484, 16],
      [842, 398, 504, 26],
      [812, 360, 528, 35],
      [772, 326, 550, 43],
      [722, 300, 568, 48],
      [665, 288, 576, 50],
      [605, 290, 574, 49],
      [545, 304, 562, 45],
      [488, 330, 542, 38],
      [438, 362, 516, 29],
      [400, 388, 494, 21],
      [368, 400, 480, 14],
      [346, 405, 474, 10],
      [332, 406, 473, 8],
    ],
    pl: [
      [
        [
          [750, 322],
          [700, 304],
          [640, 300],
          [580, 306],
          [520, 324],
          [462, 354],
          [412, 386],
          [382, 402],
        ],
        [
          [756, 304],
          [705, 264],
          [645, 246],
          [580, 242],
          [515, 248],
          [450, 268],
          [396, 306],
          [370, 350],
          [368, 392],
        ],
      ],
      [
        [
          [610, 564],
          [555, 558],
          [500, 542],
          [450, 518],
          [408, 496],
          [378, 480],
        ],
        [
          [614, 580],
          [566, 604],
          [508, 606],
          [450, 592],
          [400, 562],
          [368, 522],
          [364, 488],
        ],
      ],
      [
        [
          [342, 410],
          [340, 425],
          [339, 440],
          [340, 455],
          [342, 470],
        ],
        [
          [238, 336],
          [262, 392],
          [270, 440],
          [262, 488],
          [238, 544],
        ],
      ],
    ],
  },
  parrotfish: {
    B: [
      [880, 440, 476, 10],
      [870, 420, 492, 22],
      [850, 396, 508, 34],
      [818, 370, 524, 45],
      [775, 350, 540, 53],
      [720, 338, 550, 57],
      [655, 334, 552, 57],
      [590, 340, 548, 53],
      [525, 352, 538, 46],
      [465, 370, 522, 37],
      [415, 388, 504, 28],
      [378, 398, 492, 20],
      [350, 402, 488, 14],
      [334, 403, 487, 10],
    ],
    pl: [
      [
        [
          [770, 362],
          [710, 348],
          [640, 344],
          [570, 352],
          [500, 368],
          [440, 388],
          [404, 402],
        ],
        [
          [778, 346],
          [735, 316],
          [670, 302],
          [600, 302],
          [530, 310],
          [460, 326],
          [408, 348],
          [388, 386],
        ],
      ],
      [
        [
          [560, 536],
          [510, 528],
          [455, 512],
          [410, 496],
        ],
        [
          [560, 550],
          [520, 566],
          [460, 562],
          [405, 540],
          [390, 506],
        ],
      ],
      [
        [
          [346, 406],
          [344, 424],
          [342, 444],
          [344, 464],
          [346, 484],
        ],
        [
          [236, 356],
          [256, 400],
          [262, 444],
          [256, 488],
          [236, 534],
        ],
      ],
    ],
  },
};
const conversion = (o, d) => {
  const f = (q) => [1160 - q[0], q[1] - 10],
    halfTime = (L, n) => {
      const D = [0];
      for (let i = 1; i < L.length; i++) D.push(D[i - 1] + Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]));
      const o = [];
      for (let k = 0; k < n; k++) {
        const s = (k / (n - 1)) * D.at(-1);
        let i = 1;
        while (i < L.length - 1 && D[i] < s) i++;
        const t = (s - D[i - 1]) / (D[i] - D[i - 1] || 1);
        o.push([0, 1].map((j) => L[i - 1][j] + (L[i][j] - L[i - 1][j]) * t));
      }
      return o;
    },
    pl = ([a, b]) => {
      const n = 12,
        A = halfTime(a.map(f), n),
        C = halfTime(b.map(f), n);
      return A.map((q, i) => [i / (n - 1), ...q, ...C[i]]);
    };
  return {
    UPPER: o.B.map((q) => [1160 - q[0], q[1] - 10]),
    LOWER: o.B.map((q) => [1160 - q[0], q[2] - 10]),
    WIDTHS: o.B.map((q) => [1160 - q[0], q[3]]),
    DORSAL: pl(o.pl[0]),
    ANAL: pl(o.pl[1]),
    TAIL: pl(o.pl[2]),
    ...d,
  };
};
// shared relief: scales, gill covers, mouth, rim of the eye
const SCALE_H = (n) => ({ 96: 14, 170: 7.5, 120: 12, 84: 17, 300: 4.5 })[n].toFixed(1);
const RELIEF = (ex, ey, er, n0, n1, scaleBumps) => `float hide(vec2 p){
  return bz(p,vec2(${ex + 62}.,${ey - 12}.),vec2(${ex + 86}.,${ey + 50}.),vec2(${ex + 34}.,${ey + 100}.));
}
float vy(vec2 p){
  vec3 f=pf(p.x);
  vec2 u=p/800.;
  float h=0.;
  vec3 s=scaleBumps(p+gn(u,9,3)*5.,${SCALE_H(scaleBumps)});
  h+=(s.x*.55+smoothstep(.0,.10,s.y)*.55)*
    ${(SCALE_H(scaleBumps) * 0.085).toFixed(2)}*smoothstep(${ex + 50}.,${ex + 110}.,p.x);
  h+=fb(u,34,8,3)*.3+fb(u*vec2(1.,.6),9,70,2)*1.1;
  float k=hide(p);
  h-=1.5*smoothstep(6.,0.,k);
  h+=1.5*smoothstep(24.,3.,k)*smoothstep(${ex + 90}.,${ex + 50}.,p.x);
  float rel=(p.y-f.x)/(f.y-f.x);
  h+=.35*smoothstep(3.,0.,abs(rel-.36))*0.;
  float e=length(p-vec2(${ex},${ey}));
  h+=1.4*smoothstep(4.,0.,abs(e-${er * 1.16}));
  h-=1.4*smoothstep(3.5,0.,abs(e-${er * 0.97}));
  h-=2.*smoothstep(2.6,0.,us(p,vec2(${n0}.,${n1}.),vec2(${n0 + 24}.,${n1 + 5}.)));
  return h;
}
`;
const CAV = (ex, ey, er, n0, n1) =>
  `cav=smoothstep(7.,0.,hide(p))*.55;
cav=max(cav,smoothstep(3.4,.4,us(p,vec2(${n0}.,${n1}.),vec2(${n0 + 22}.,${n1 + 4}.)))*.9);
cav=max(cav,smoothstep(3.6,0.,abs(length(p-vec2(${ex},${ey}))-${er * 0.98}))*.55);`;
const BAR0 = `vec2 u=p/800.;
float du=p.y-f.x,dd=f.y-p.y,rel=du/(f.y-f.x),band=0.;
vec3 c;
float sum0=.92+.16*fb(u,9,80,4)+.08*fb(u,90,90,3);
{
  vec3 z=scaleBumps(p+gn(u,9,3)*5.,SCALE_R);
  sum0*=mix(1.,(.90+.17*z.z)*mix(.80,1.04,smoothstep(0.,.14,z.y)),smoothstep(430.,500.,p.x));
}`;
TANG.lod = 1.35;
const DR = {
  yellowTang: TANG,
  clownfish: conversion(OLD_SHAPES.clownfish, {
    numParam: 1,
    lod: 1.9,
    sizeF: 0.47,
    eye: [360, 398, 25],
    prs: [458, 432, 4.0],
    belly: [462, 520],
    bellyV: 2.1,
    pair: [20, 13, 13],
    rainbow: [0.42, 0.16, 0.02],
    vy: RELIEF(360, 398, 25, 285, 441, 96),
    cav: CAV(360, 398, 25, 285, 441),
    color:
      BAR0 +
      `c=mix(vec3(.93,.21,.004),vec3(.95,.30,.012),smoothstep(.3,1.,rel));
c=mix(c,vec3(.86,.15,.003),smoothstep(.25,0.,rel)*.6);
float w=gn(u,20,5)*3.;
float y=(p.y-428.)/100.,b1=abs(p.x-436.-16.*(1.-y*y)+w)-20.,
  b2=abs(p.x-592.+42.*exp(-y*y*7.)+w)-(20.+9.*exp(-y*y*7.)),b3=abs(p.x-778.+w)-12.,b=min(b1,min(b2,b3));
c=mix(c,vec3(.008,.006,.006),smoothstep(8.5,5.5,b));
c=mix(c,vec3(.80,.85,.88),smoothstep(1.4,-1.4,b));
c*=sum0;`,
  }),
  blueTang: conversion(OLD_SHAPES.blueTang, {
    numParam: 2,
    lod: 1.35,
    sizeF: 1.08,
    eye: [360, 394, 21],
    prs: [454, 440, 3.6],
    belly: [470, 548],
    bellyV: 1.6,
    pair: [27, 22, 15],
    rainbow: [0.1, 0.09, 0.05],
    // a folding spine at the base of the tail lies in a shallow groove, tip forward
    vy: RELIEF(360, 394, 21, 283, 453, 170).replace(
      'return h;',
      `float o1=us(p,vec2(784,431),vec2(812,431))+smoothstep(812.,780.,p.x)*2.6;
  h+=2.6*smoothstep(4.4,1.,o1);
  h-=.9*smoothstep(3.,0.,abs(o1-5.4));
  return h;`,
    ),
    cav:
      CAV(360, 394, 21, 283, 453) +
      `
cav=max(cav,smoothstep(2.6,0.,abs(us(p,vec2(784,431),vec2(812,431))+smoothstep(812.,780.,p.x)*2.6-5.))*.5);`,
    color:
      BAR0 +
      `c=mix(vec3(.010,.080,.66),vec3(.016,.13,.80),smoothstep(.2,.9,rel));
vec2 w=vec2(gn(u,9,5),gn(u,9,6))*9.;
vec2 q=p+w;
float A=length((q-vec2(596.,374.))/vec2(236.,82.)),D=length((q-vec2(528.,404.))/vec2(96.,33.));
float headMask=smoothstep(1.03,.97,A);
headMask=max(headMask,smoothstep(34.,28.,abs(q.y-424.))*smoothstep(640.,690.,q.x)*smoothstep(822.,808.,q.x));
headMask*=smoothstep(.94,1.02,D);
headMask*=smoothstep(7.,13.,du);
c=mix(c,vec3(.0035,.0045,.012),headMask);
// a yellow wedge from the tail with its tip just before the spine, around it black that passes to the edges of the tail fin
float kl=abs(p.y-431.)-34.*pow(clamp((p.x-766.)/68.,0.,1.),.95);
c=mix(c,vec3(.0035,.0045,.012),smoothstep(15.,9.,kl)*smoothstep(752.,776.,p.x));
c=mix(c,vec3(.93,.66,.01),smoothstep(1.5,-1.5,kl)*smoothstep(765.,769.,p.x));
c*=sum0;
float o1=us(p,vec2(784,431),vec2(812,431))+smoothstep(812.,780.,p.x)*2.6;
c=mix(c,vec3(.42,.22,.006),smoothstep(2.2,.3,abs(o1-4.9))*.6);
c=mix(c,vec3(.96,.72,.05),smoothstep(4.,2.4,o1));`,
  }),
  butterflyfish: conversion(OLD_SHAPES.butterflyfish, {
    numParam: 3,
    lod: 1.45,
    sizeF: 0.86,
    eye: [388, 424, 22],
    prs: [476, 442, 3.0],
    belly: [482, 552],
    bellyV: 2.2,
    pair: [25, 20, 14],
    rainbow: [0.16, 0.07, 0.02],
    vy: RELIEF(388, 424, 22, 274, 471, 120),
    cav: CAV(388, 424, 22, 274, 471),
    color:
      BAR0 +
      `c=mix(vec3(.80,.81,.78),vec3(.88,.88,.84),rel);
float n=gn(u,14,5)*4.,y=(p.y-430.);
float b1=abs(p.x-392.+y*.10+n)-13.,b2=abs(p.x-486.+y*.06+n)-19.,b3=abs(p.x-592.+y*.10+n)-22.,
  b4=abs(p.x-708.+y*.06+n)-28.;
float b=min(min(b1,b2),min(b3,b4));
c=mix(c,vec3(.10,.035,.01),smoothstep(6.5,3.5,b)*.85);
c=mix(c,vec3(.88,.33,.012),smoothstep(2.,-2.,b));
c=mix(c,vec3(.006),smoothstep(7.,5.,abs(p.x-776.)));
c=mix(c,vec3(.72,.52,.26),smoothstep(350.,300.,p.x)*smoothstep(.65,.2,rel)*.75);
c*=sum0;`,
  }),
  chromis: conversion(OLD_SHAPES.chromis, {
    numParam: 4,
    lod: 5,
    skin: 640,
    sizeF: 0.36,
    eye: [356, 404, 25],
    prs: [448, 436, 2.8],
    belly: [440, 500],
    bellyV: 1.7,
    pair: [15, 11, 12],
    rainbow: [0.42, 0.46, 0.4],
    vy: RELIEF(356, 404, 25, 288, 436, 84),
    cav: CAV(356, 404, 25, 288, 436),
    color:
      BAR0 +
      `c=mix(vec3(.07,.40,.42),vec3(.42,.72,.66),smoothstep(.15,.95,rel));
c*=sum0;
c+=vec3(.0,.10,.12)*smoothstep(.75,.2,wo(u,84,4).x);`,
  }),
  cleaner: conversion(
    {
      B: [
        [874, 448, 462, 6],
        [860, 440, 468, 11],
        [835, 431, 476, 17],
        [800, 422, 484, 22],
        [750, 414, 492, 26],
        [690, 410, 496, 27],
        [620, 409, 497, 27],
        [550, 411, 495, 25],
        [480, 416, 490, 21],
        [420, 423, 483, 16],
        [380, 428, 478, 12],
        [350, 431, 476, 8],
      ],
      pl: [
        [
          [
            [740, 417],
            [680, 412],
            [600, 411],
            [520, 415],
            [440, 422],
            [395, 428],
          ],
          [
            [735, 404],
            [675, 390],
            [595, 385],
            [515, 388],
            [435, 396],
            [385, 410],
          ],
        ],
        [
          [
            [560, 494],
            [500, 490],
            [440, 484],
            [395, 478],
          ],
          [
            [552, 508],
            [492, 512],
            [430, 508],
            [383, 494],
          ],
        ],
        [
          [
            [352, 430],
            [350, 442],
            [349, 453],
            [350, 465],
            [352, 477],
          ],
          [
            [262, 410],
            [256, 432],
            [254, 453],
            [256, 475],
            [262, 497],
          ],
        ],
      ],
    },
    {
      numParam: 6,
      lod: 2,
      skin: 1024,
      sizeF: 0.44,
      eye: [326, 433, 10],
      prs: [402, 446, 2.2],
      belly: [414, 480],
      bellyV: 1.1,
      pair: [22, 14, 13],
      rainbow: [0.3, 0.12, 0.03],
      vy: RELIEF(326, 433, 10, 287, 447, 170),
      cav: CAV(326, 433, 10, 287, 447),
      color:
        BAR0 +
        `c=mix(vec3(.80,.82,.66),vec3(.08,.40,.95),smoothstep(380.,720.,p.x));
c=mix(c,vec3(.86,.90,.92),smoothstep(.62,.95,rel)*smoothstep(760.,520.,p.x));
float w=mix(5.,27.,smoothstep(290.,800.,p.x)),
  y=abs(p.y-mix(438.,443.,smoothstep(290.,800.,p.x))+gn(u,12,5)*3.);
c=mix(c,vec3(.004,.005,.012),smoothstep(w+2.,w-1.5,y));
c*=sum0;`,
    },
  ),
  flashlight: conversion(OLD_SHAPES.chromis, {
    numParam: 5,
    lod: 5,
    skin: 512,
    sizeF: 0.42,
    eye: [360, 404, 27],
    prs: [448, 436, 2.8],
    belly: [440, 500],
    bellyV: 1.7,
    pair: [15, 11, 12],
    rainbow: [0.03, 0.035, 0.05],
    vy: RELIEF(360, 404, 27, 288, 436, 84),
    cav: CAV(360, 404, 27, 288, 436),
    color:
      BAR0 +
      `c=mix(vec3(.012,.015,.022),vec3(.03,.035,.048),rel);
c=mix(c,vec3(.16,.2,.24),smoothstep(3.,1.,abs(rel-.36)*100.)*.5);
c=mix(c,vec3(.005,.006,.008),smoothstep(1.15,.9,organ(p)));
c*=sum0;`,
  }),
  // three species that come only when called from the menu
  coralButterfly: conversion(OLD_SHAPES.coralButterfly, {
    numParam: 7,
    lod: 1.45,
    sizeF: 1.2,
    eye: [374, 402, 19],
    prs: [474, 446, 3.4],
    belly: [480, 568],
    bellyV: 2.1,
    pair: [26, 22, 14],
    rainbow: [0.3, 0.2, 0.04],
    vy: RELIEF(374, 402, 19, 284, 455, 170),
    cav: CAV(374, 402, 19, 284, 455),
    color:
      BAR0 +
      `float w=gn(u,14,5)*5.;
c=mix(vec3(.012,.040,.30),vec3(.020,.075,.42),rel);
float s=(p.y+(p.x-560.)*.16+w*.6)/17.5;
float l=abs(fract(s)-.5)*2.;
c=mix(c,vec3(.92,.62,.014),smoothstep(.42,.66,l)*smoothstep(478.,500.,p.x+w));
float ob=p.x+w-20.*sin((p.y-250.)*.0125);
c=mix(c,vec3(.10,.42,.80),smoothstep(436.,442.,ob)*smoothstep(496.,490.,ob)*smoothstep(520.,490.,p.y));
c=mix(c,vec3(.004,.006,.020),smoothstep(443.,449.,ob)*smoothstep(489.,483.,ob)*smoothstep(505.,480.,p.y));
float hl=smoothstep(440.,432.,ob);
c=mix(c,mix(vec3(.62,.62,.16),vec3(.34,.56,.66),smoothstep(360.,480.,p.y)),hl);
float m=abs(p.x+w*.5-374.-(p.y-402.)*.22);
c=mix(c,vec3(.08,.40,.85),smoothstep(31.,27.,m)*smoothstep(490.,470.,p.y));
c=mix(c,vec3(.004,.006,.020),smoothstep(25.,21.,m)*smoothstep(478.,462.,p.y));
c=mix(c,vec3(.80,.84,.82),smoothstep(332.,316.,p.x));
c=mix(c,vec3(.93,.62,.014),smoothstep(796.,812.,p.x));
c*=sum0;`,
  }),
  powderTang: conversion(OLD_SHAPES.powderTang, {
    numParam: 8,
    lod: 1.4,
    sizeF: 0.96,
    eye: [368, 394, 18],
    prs: [452, 440, 3.3],
    belly: [470, 554],
    bellyV: 1.6,
    pair: [28, 24, 15],
    rainbow: [0.1, 0.07, 0.03],
    vy: RELIEF(368, 394, 18, 288, 449, 170),
    cav: CAV(368, 394, 18, 288, 449),
    color:
      BAR0 +
      `float w=gn(u,16,5)*5.;
c=mix(vec3(.055,.27,.80),vec3(.13,.42,.90),smoothstep(.15,.9,rel));
float hl=p.x+w+(p.y-420.)*(p.y-420.)*.0032;
c=mix(c,vec3(.82,.86,.88),smoothstep(462.,452.,hl)*smoothstep(462.,474.,p.y+w));
float br=p.y+w-458.-(p.x-300.)*.17;
c=mix(c,vec3(.005,.007,.014),smoothstep(438.,430.,hl)*smoothstep(6.,-2.,br));
c=mix(c,vec3(.82,.86,.88),smoothstep(2.5,0.,abs(p.x-306.))*smoothstep(440.,450.,p.y));
c=mix(c,vec3(.93,.66,.012),smoothstep(13.,6.,du)*smoothstep(430.,460.,p.x));
c=mix(c,vec3(.93,.66,.012),smoothstep(17.,12.,length((p-vec2(782.,430.))*vec2(.55,1.))));
c*=sum0;`,
  }),
  parrotfish: conversion(OLD_SHAPES.parrotfish, {
    numParam: 9,
    lod: 1.45,
    sizeF: 1.25,
    eye: [352, 398, 15],
    prs: [456, 436, 3.4],
    belly: [470, 530],
    bellyV: 1.8,
    pair: [18, 14, 13],
    rainbow: [0.5, 0.2, 0.04],
    vy: RELIEF(352, 398, 15, 283, 452, 84),
    cav: CAV(352, 398, 15, 283, 452),
    color:
      BAR0 +
      `vec3 z=scaleBumps(p+gn(u,9,3)*5.,SCALE_R);
float w=gn(u,14,5)*5.,te=smoothstep(425.,470.,p.x+w);
vec3 mo=mix(vec3(.010,.30,.42),vec3(.05,.50,.40),smoothstep(.1,.8,rel));
c=mix(mo,vec3(.82,.24,.26),smoothstep(.16,.03,z.y)*.8*te*smoothstep(.05,.2,rel)*smoothstep(1.,.86,rel));
c=mix(c,vec3(.80,.46,.10),(1.-te)*smoothstep(.15,.45,rel)*smoothstep(.95,.7,rel)*smoothstep(300.,345.,p.x)*.85);
float a=min(abs(p.y+w-(p.x-352.)*.10-388.),abs(p.y+w-(p.x-352.)*.16-412.));
c=mix(c,vec3(.01,.42,.50),smoothstep(6.,3.,a)*(1.-te));
c=mix(c,vec3(.01,.40,.52),smoothstep(5.,2.5,abs(length((p-vec2(278.,452.))*vec2(1.,1.25))-38.)));
c=mix(c,vec3(.80,.82,.70),smoothstep(291.,285.,p.x));
c*=sum0;`,
  }),
};

// ---------- light organs of the flashlight fish (Anomalops katoptron): under each eye a bean full of glowing bacteria
// The organ has an opaque mirror at the back, so it shines only outwards on its side: from the side one light is visible, from the front both and nothing through the body. It goes dark by turning its dark side out
const ORGAN = `
float organ(vec2 u){vec2 q=u-vec2(362.,444.);q.y+=q.x*q.x*.016;return length(q/vec2(20.,7.5));}
`;
const organGlows = (F) => {
  if (F.d.numParam != 5) return 0;
  const newMoon = L.night || 0,
    k = Math.sin(T * (1.1 + F.fz * 0.12) + F.fz * 5 + F.p[0] * 0.05);
  return ss(-0.25, 0.05, k) * (0.3 + 0.7 * newMoon) * (1 - GLOW * newMoon * ss(0.12, 0.42, F.fz / 6.283) * 0.96);
};

const SKINS = [], // skins waiting to be drawn; the shaders are compiling meanwhile
  SKINS_LATER = []; // predators and anthias: one per frame, only once the reef stands, so that they do not delay the start
// the skin program of a species. Without the mesh and textures of the species, so that its WebGPU pipeline can be prepared during loading
const SKIN_PROGRAMS = new Map();
function skinPrg(D) {
  let p = SKIN_PROGRAMS.get(D);
  if (p) return p;
  p = prog(
    VQ,
    HL +
      NOISE_GLSL +
      ORGAN +
      `in vec2 q;out vec4 o;uniform int uCo;uniform sampler2D uPr;
vec3 pf(float x){return texture(uPr,vec2((x-270.)/640.,.5)).xyz;}
// overlapping scales: the front one covers the one behind, the free edge points to the tail. Returns the height, the distance from the edge and the number of the scale
vec3 scaleBumps(vec2 p,float s){vec2 q=p/vec2(s*.62,s);float x0=floor(q.x);vec3 o=vec3(0.,1.,.5);for(int i=-1;i<2;i++){float cx=x0+float(i),of=mod(cx,2.)*.5,cy=floor(q.y-of+.5)+of;vec2 d=vec2((q.x-cx)*.62,q.y-cy);float r=length(d);if(d.x>-.0&&r<.64){float id=fract(sin(dot(vec2(cx,cy),vec2(12.9898,78.233)))*43758.5453);o=vec3(r/.64,.64-r,id);break;}}return o;}
float us(vec2 p,vec2 a,vec2 b){vec2 d=b-a;return length(p-a-d*clamp(dot(p-a,d)/dot(d,d),0.,1.));}
float bz(vec2 p,vec2 a,vec2 b,vec2 c){float m=1e9;vec2 l=a;for(int i=1;i<=14;i++){float t=float(i)/14.;vec2 n=mix(mix(a,b,t),mix(b,c,t),t);m=min(m,us(p,l,n));l=n;}return m;}
const float SCALE_R=${(D.vy.match(/gn\(u,9,3\)\*5\.,([\d.]+)\)/) || [0, '6.0'])[1]};${D.vy}void main(){vec2 p=vec2(270.,160.)+q*vec2(800.,480.);vec3 f=pf(p.x);
if(uCo==0){float e=.55,h=vy(p);vec2 g=vec2(vy(p+vec2(e,0))-h,vy(p+vec2(0,e))-h)/e;float cav=0.;${D.cav || ''}o=vec4(clamp(g*.32+.5,0.,1.),cav,mix(.5,scaleBumps(p+gn(p/800.,9,3)*5.,SCALE_R).z,smoothstep(430.,500.,p.x)));return;}
${D.color}o=vec4(c,band);}`,
    'skin',
  );
  SKIN_PROGRAMS.set(D, p);
  return p;
}
function species(D) {
  const { UPPER, LOWER, WIDTHS, DORSAL, ANAL, TAIL } = D;
  const RV = [],
    RI = [],
    PV = [],
    PI = []; // body and eyes; fins
  const [ox, oy, or] = D.eye,
    ok_ = or / 24.5,
    X0 = UPPER[0][0],
    XD = UPPER.at(-1)[0] - X0,
    lod = D.lod || 1;
  const point = (V, p, n, u, e) => {
    V.push(...p, ...n, ...u, ...e);
    return V.length / 12 - 1;
  };
  {
    const NX = Math.round(150 / lod),
      NR = Math.round(64 / lod),
      px = (i) => {
        const t = i / NX;
        return X0 + XD * (t * 0.72 + 0.28 * t * t);
      },
      base = 0;
    const Q = [];
    const at = (i, j) => {
      const x = px(i),
        a = hunger(UPPER, x),
        b = hunger(LOWER, x),
        w = hunger(WIDTHS, x),
        th = (j / NR) * 2 * Math.PI,
        t = Math.sin(th),
        cz = Math.cos(th);
      const pr = Math.max(0, Math.min(1, (x - X0 - 51) / 170)),
        up = t > 0;
      const ex = up ? 1.75 : 1.85 + 0.5 * pr * (1 - Math.max(0, (x - 560) / 340)),
        q = up ? 1.02 : 0.86;
      const s = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t), ex)), q);
      let z = w * s * Math.sign(cz || 1);
      const m = (a + b) / 2,
        h = (b - a) / 2,
        py = m - t * h;
      const de = Math.hypot(x - ox, py - oy) / ok_;
      if (cz != 0)
        z +=
          Math.sign(z) * 5.5 * ok_ * Math.exp((-de * de) / 900) -
          Math.sign(z) * 3.2 * ok_ * Math.exp(-Math.pow((de - 31) / 6, 2));
      return [x, py, z];
    };
    const zt = (x, y) => {
      const a = hunger(UPPER, x),
        q = hunger(LOWER, x),
        w = hunger(WIDTHS, x),
        t = Math.max(-0.98, Math.min(0.98, ((a + q) / 2 - y) / ((q - a) / 2))),
        pr = Math.max(0, Math.min(1, (x - X0 - 51) / 170));
      return w * Math.pow(1 - Math.pow(Math.abs(t), t > 0 ? 1.75 : 1.85 + 0.5 * pr), t > 0 ? 1.02 : 0.86);
    };
    for (let i = 0; i <= NX; i++) for (let j = 0; j < NR; j++) Q.push(at(i, j));
    const N = Q.map(() => [0, 0, 0]),
      tri = [];
    for (let i = 0; i < NX; i++)
      for (let j = 0; j < NR; j++) {
        const a = i * NR + j,
          b = i * NR + ((j + 1) % NR),
          c = a + NR,
          d = b + NR;
        tri.push([a, c, b], [b, c, d]);
      }
    const W = Q.map((q) => [bx(q[0]), by(q[1]), q[2] * BM]);
    for (const [a, b, c] of tri) {
      const u = W[b].map((v, k) => v - W[a][k]),
        v = W[c].map((v, k) => v - W[a][k]),
        n = cross(u, v);
      for (const q of [a, b, c]) for (let k = 0; k < 3; k++) N[q][k] += n[k];
    }
    let sm = 0;
    W.forEach((w, i) => (sm += N[i][2] * Math.sign(w[2] || 0)));
    const zn = sm > 0 ? 1 : -1;
    W.forEach((w, i) => point(RV, w, norm(N[i].map((x) => x * zn)), [Q[i][0], Q[i][1]], [0, 0, 0, Math.abs(Q[i][2])]));
    const c = point(
      RV,
      [bx(X0 - 1.5), by((UPPER[0][1] + LOWER[0][1]) / 2), 0],
      [1, 0, 0],
      [X0, (UPPER[0][1] + LOWER[0][1]) / 2],
      [0, 0, 0, 1],
    );
    for (const t of tri) RI.push(...t);
    for (let j = 0; j < NR; j++) RI.push(c, j, (j + 1) % NR);
    // eyes: a dome above a dimple
    for (const s of [1, -1]) {
      const K = Math.round(12 / lod),
        M = Math.round(36 / lod),
        b = RV.length / 12,
        z0 = zt(ox, oy),
        gx = (zt(ox + 16, oy) - zt(ox - 14, oy)) / 30,
        gy = (zt(ox, oy + 14) - zt(ox, oy - 14)) / 28,
        cz = z0 + 7.2 * ok_;
      for (let k = 0; k <= K; k++)
        for (let m = 0; m < M; m++) {
          const r = k / K,
            a = (m / M) * 2 * Math.PI,
            R = or * r,
            z =
              cz -
              3.6 * ok_ +
              9.4 * ok_ * (Math.sqrt(1 - r * r * 0.86) - Math.sqrt(0.14)) +
              (gx * R * Math.cos(a) - gy * R * Math.sin(a)) * 0.92;
          const n = norm([-Math.cos(a) * r * 0.62 + gx, Math.sin(a) * r * 0.62 + gy, s * Math.sqrt(1 - r * r * 0.4)]);
          point(
            RV,
            [bx(ox + R * Math.cos(a)), by(oy - R * Math.sin(a) * 1.0), s * z * BM],
            n,
            [ox + R * Math.cos(a), oy - R * Math.sin(a)],
            [r * Math.cos(a), r * Math.sin(a), 1, s],
          );
        }
      for (let k = 0; k < K; k++)
        for (let m = 0; m < M; m++) {
          const a = b + k * M + m,
            q = b + k * M + ((m + 1) % M);
          RI.push(a, a + M, q, q, a + M, q + M);
        }
    }
  }
  const list = (T, NT, NH, dr, pair) => {
    const b = PV.length / 12,
      K = [1, 2, 3, 4].map((k) => T.map((r) => [r[0], r[k]]));
    for (let i = 0; i <= NT; i++)
      for (let j = 0; j <= NH; j++) {
        const t = i / NT,
          h = j / NH,
          p = K.map((k) => hunger(k, t));
        const oh = dr == 3 ? 0 : h * (1 - h) * 4;
        const x = p[0] + (p[2] - p[0]) * h - oh * (dr == 3 ? 0 : 5),
          y = p[1] + (p[3] - p[1]) * h;
        point(PV, [bx(x), by(y), 0], [0, 0, 1], [x, y], [t, h, dr, pair]);
      }
    for (let i = 0; i < NT; i++)
      for (let j = 0; j < NH; j++) {
        const a = b + i * (NH + 1) + j;
        PI.push(a, a + NH + 1, a + 1, a + 1, a + NH + 1, a + NH + 2);
      }
  };
  const nl = (n) => Math.max(4, Math.round(n / lod));
  list(DORSAL, nl(150), nl(12), 1, D.pair?.[0] || 28);
  list(ANAL, nl(130), nl(12), 2, D.pair?.[1] || 24);
  list(TAIL, nl(64), nl(18), 3, D.pair?.[2] || 17);
  // pectoral and pelvic fins: a fan around a joint, the shader computes the position
  for (const [dr, s] of [
    [4, 1],
    [4, -1],
    [5, 1],
    [5, -1],
  ]) {
    const b = PV.length / 12,
      NT = nl(22),
      NH = nl(14);
    for (let i = 0; i <= NT; i++)
      for (let j = 0; j <= NH; j++) {
        const t = i / NT,
          h = j / NH;
        point(PV, [0, 0, s], [0, 0, s], [t, h], [t, h, dr, dr == 4 ? 15 : 6]);
      }
    for (let i = 0; i < NT; i++)
      for (let j = 0; j < NH; j++) {
        const a = b + i * (NH + 1) + j;
        PI.push(a, a + NH + 1, a + 1, a + 1, a + NH + 1, a + NH + 2);
      }
  }
  const vao = (V, I) => {
    const va = gl.createVertexArray();
    gl.bindVertexArray(va);
    const b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(V), gl.STATIC_DRAW);
    [
      [3, 0],
      [3, 12],
      [2, 24],
      [4, 32],
    ].forEach(([n, o], i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, n, gl.FLOAT, false, 48, o);
    });
    const e = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(I), gl.STATIC_DRAW);
    return { va, m: I.length, t: gl.UNSIGNED_SHORT };
  };
  const BODY = vao(RV, RI),
    FINS_VAO = vao(PV, PI);
  if (D.meshOnly) return { BODY, FINS_VAO };
  const FARTHER = species({ ...D, lod: lod * (lod > 3 ? 1.7 : 2.1), meshOnly: true }); // a coarser mesh for shadows and distant fish
  const T_PROF = (() => {
    const d = new Float32Array(1024 * 4);
    for (let i = 0; i < 1024; i++) {
      const x = 270 + (i / 1023) * 640,
        c = Math.max(X0, Math.min(X0 + XD, x));
      d.set([hunger(UPPER, c), hunger(LOWER, c), hunger(WIDTHS, c), 0], i * 4);
    }
    const t = tex(1024, 1, gl.RGBA32F);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 1024, 1, gl.RGBA, gl.FLOAT, d);
    return t;
  })();
  const V = { skin: false }; // a finished species; it is not drawn until it has a skin
  const TW = Math.round((D.skin || 1536) * SAVING.textures),
    TH = Math.round(TW * 0.6),
    T_SKIN = tex(TW, TH, gl.RGBA8, 0, 0, { mip: 1, an: 4 }),
    T_SKIN_COLOR = tex(TW, TH, gl.SRGB8_ALPHA8, 0, 0, { mip: 1, an: 4 });
  {
    const p = skinPrg(D);
    const paintIt = (recordingOnly) => {
        const v0 = gl.omitted || 0;
        gl.disable(gl.DEPTH_TEST);
        gl.disable(gl.CULL_FACE);
        [
          [T_SKIN, 0],
          [T_SKIN_COLOR, 1],
        ].forEach(([t, c]) => {
          const f = fbo(t);
          gl.viewport(0, 0, TW, TH);
          identityOf(p);
          un({ uCo: c, uPr: T_PROF });
          patchArea();
          if (!recordingOnly) {
            gl.bindTexture(gl.TEXTURE_2D, t);
            gl.generateMipmap(gl.TEXTURE_2D);
          }
          gl.deleteFramebuffer(f);
        });
        if (recordingOnly) return true;
        if ((gl.omitted || 0) != v0) return false;
        gl.deleteTexture(T_PROF);
        gl.deleteProgram(p.p);
        SKIN_PROGRAMS.delete(D);
        V.skin = true;
        return true;
      },
      noTask = () => paintIt(false);
    noTask.recording = () => paintIt(true);
    (D.numParam > 9 ? SKINS_LATER : SKINS).push(noTask);
  }

  const zz = (p, y) => {
    const a = hunger(UPPER, p),
      q = hunger(LOWER, p),
      t = Math.max(-0.95, Math.min(0.95, ((a + q) / 2 - y) / ((q - a) / 2)));
    return hunger(WIDTHS, p) * Math.pow(1 - Math.pow(Math.abs(t), 1.85), 0.86) * BM;
  };
  Object.assign(V, {
    BODY,
    FINS_VAO,
    FARTHER,
    KU: T_SKIN,
    KC: T_SKIN_COLOR,
    prs: [bx(D.prs[0]), by(D.prs[1]), zz(D.prs[0], D.prs[1]) * 0.95, D.prs[2]],
    belly: [bx(D.belly[0]), by(D.belly[1]), 13 * BM, D.bellyV || 1.75],
    sizeF: D.sizeF,
    rainbow: D.rainbow,
    numParam: D.numParam || 0,
    tc: D.tl || [0, 0, 1, 0],
    fanShape: D.fanShape || 0,
    crescent: D.crescent || 0,
    glassLine: D.glassLine || 0,
  });
  return V;
}
// ---------- movement of the body
const BEND_GLSL = `layout(location=0)in vec3 aP;
layout(location=1)in vec3 aN;
layout(location=2)in vec2 aU;
layout(location=3)in vec4 aE;
uniform mat4 uVP,uMF;
uniform vec4 uPl;
uniform float uFl,uCF,uStR;
uniform vec4 uPrs,uBelly;
uniform vec4 uOh;
uniform vec4 uTc; // mouth in template points: tip and corner
uniform vec4 uSk; // bite of the jaws: where on the body (x), how strong, how much the end behind it bends down and to the side
uniform float uHr; // from where forward (x) the body is squeezed in the predator's throat
uniform vec2 uTv; // opening of the mouth, spreading of the fan-like pectoral fins (0 = ordinary, −1 = long crescent-shaped)
// the transverse wave runs from head to tail; deflection a0+a1.s+a2.s², a small counter-movement at the snout, the largest at the tail. A turn bends the body into an arc
float zz(float x){
  float q=clamp((8.-x)/18.,0.,1.15),c=max(0.,1.-q/.30),e=x-1.;
  return (.08+1.35*q*q+uOh.z*c*c)*uPl.y*sin(uPl.x+x*.34)+e*e*(e>0.?uOh.x*.017:uOh.y*.021);
}
void shape(out vec3 p,out vec3 n){
  p=aP;
  n=aN;
  float dr=aE.z,h=aE.y,t=aE.x;
  if(dr>3.5&&uStR>.5){
    p=vec3(0.);
    n=vec3(0,0,1);
  } else if(dr>3.5){
    float s=aP.z;
    if(dr<4.5){
      float f0=uFl+s*uOh.w,fa=f0+.42*sin(f0)-h*1.15;
      float vn=clamp(s*(uOh.x+uOh.y)*.6,-1.,1.);
      float fi=.60+.56*sin(fa)*uPl.w*(1.-.75*max(vn,0.))+.10*(1.-uPl.w)+.62*max(vn,0.);
      float a=(t-.5)*(.95+.12*cos(fa));
      if(uTv.y>0.){ // lionfish: a fan spread to the sides, only breathes slowly
        fi=mix(.34,1.02,uTv.y)+.07*sin(f0);
        a=(t-.5)*mix(1.5,2.75,uTv.y);
      }
      vec3 z=vec3(uPrs.xy,s*uPrs.z);
      vec3 d=vec3(-cos(fi),0.,s*sin(fi));
      vec3 up=normalize(vec3(-.16,1.,s*.30*cos(fa)));
      float L=(.62+.20*sin(t*3.14159)+.24*t)*uPrs.w*h;
      if(uTv.y<0.){ // trevally: a narrow crescent, the upper rays are the longest and the tip turns down
        L=(.24+.86*t*t)*uPrs.w*h;
        a=(t-.5)*.95-.16-.34*h*h*t;
      } else a+=.20*h*h;
      p=z+(d*cos(a)+up*sin(a)*1.1)*L+up*(t-.5)*.50;
      p.y-=.10*h;
      n=normalize(cross(d,up))*s;
    } else{
      float a=(t-.5)*.42;
      vec3 z=vec3(uBelly.xy,s*uBelly.z);
      float L=(1.15-.55*t)*uBelly.w*h;
      vec3 d=normalize(vec3(-.97,-.20-.10*sin(uFl*.5+s),s*.16));
      vec3 up=vec3(.2,.95,0.);
      p=z+(d*cos(a)+up*sin(a))*L+vec3((.5-t)*.3,0.,0.);
      n=normalize(vec3(.1,0.,s));
    }
  } else if(dr>.5&&dr<2.5){
    p.z+=h*h*(.16*sin(uCF*1.7+aP.x*.95+dr)+.10*sin(uCF*1.1-aP.x*.55))+uPl.z*h*.5;
  } else if(dr>2.5&&dr<3.5){
    float shortV=(t-.5)*2.;
    p.z+=h*h*uPl.y*1.25*sin(uPl.x-2.4-.75)-h*shortV*shortV*uPl.y*.42*cos(uPl.x-2.4)+h*shortV*.13*sin(uCF*1.9)+h*h*uOh.y*
      .55;
    p.y*=1.-.13*h*uPl.y+.05*h*sin(uCF*.7);
  }
  // mouth: the lower jaw turns around the corner, the upper one lifts and slides out, points on the line of the lips move inwards and a cavity appears
  if(uTv.x>0.&&dr<.5&&aU.x<uTc.z){
    float k=(uTc.z-aU.x)/(uTc.z-uTc.x),ry=aU.y-mix(uTc.w,uTc.y,k);
    float lowerPart=smoothstep(0.,5.,ry),horizon=smoothstep(0.,-5.,ry),st=1.-lowerPart-horizon;
    vec2 ko=vec2(600.-uTc.z,430.-uTc.w)*.022135,q=p.xy-ko;
    float u=uTv.x*(.17*horizon*smoothstep(1.,.5,-ry/60.)-.66*lowerPart);
    q=vec2(q.x*cos(u)-q.y*sin(u),q.x*sin(u)+q.y*cos(u));
    q.x+=uTv.x*k*.35*horizon;
    q*=1.-.86*st*uTv.x;
    p.xy=ko+q;
    p.z*=1.+uTv.x*(.22*k*lowerPart-.5*st);
  }
  float e=.05,z0=zz(p.x),dz=(zz(p.x+e)-z0)/e;
  vec3 T=normalize(vec3(1.,0.,dz)),S=vec3(-T.z,0.,T.x);
  float zz0=p.z;
  p=vec3(p.x,p.y,z0)+S*zz0;
  n=normalize(T*n.x+vec3(0.,n.y,0.)+S*n.z);
  // flesh sinks in under the teeth and bulges beside them, and the free end of the body hangs and thrashes
  if(uSk.y>0.){
    float x=p.x-uSk.x,g=exp(-x*x*.55),b=exp(-(x-2.3)*(x-2.3)*.4)+exp(-(x+2.3)*(x+2.3)*.4);
    float sy=1.+uSk.y*(.17*b-.46*g),sz=1.+uSk.y*(.42*g+.10*b);
    p.y*=sy;
    p.z*=sz;
    float v=min(x,0.),d=v/sqrt(v*v+1.4),o=sqrt(v*v+1.4)-1.1832;
    p.y-=uSk.z*o;
    p.z+=uSk.w*o;
    p.x+=o*(1.-inversesqrt(1.+uSk.z*uSk.z+uSk.w*uSk.w));
    n=normalize(vec3(n.x+n.y*uSk.z*d-n.z*uSk.w*d,n.y/sy,n.z/sz));
    p.yz*=mix(1.,.42,smoothstep(uHr-3.,uHr+1.5,x+uSk.x));
  }
}
`;
const VR = (st) =>
  HL +
  BEND_GLSL +
  (st
    ? `void main(){vec3 p,n;shape(p,n);gl_Position=uVP*uMF*vec4(p,1.);}`
    : `centroid out vec3 P,N;
centroid out vec2 U;
centroid out vec4 E;
out mat3 M;
void main(){
  vec3 p,n;
  shape(p,n);
  float dz=(zz(p.x+.05)-zz(p.x))/.05;
  vec3 T=normalize(vec3(1.,0.,dz));
  mat3 R=mat3(uMF);
  M=R*mat3(T,vec3(0,1,0),vec3(-T.z,0.,T.x));
  vec4 w=uMF*vec4(p,1.);
  P=w.xyz;
  N=R*n;
  U=aU;
  E=aE;
  gl_Position=uVP*w;
}`);
const FR =
  HL +
  `centroid in vec3 P,N;
centroid in vec2 U;
centroid in vec4 E;
in mat3 M;
out vec4 o;
uniform vec3 uRainbow;
uniform int uCleaner;
uniform float uNight;
uniform sampler2D uDepth,uPa;
uniform vec2 uShift,uRes;` +
  WATER +
  SHADOW +
  FILM +
  `
uniform float uDark,uMal,uGlass;
uniform vec4 uTc;
uniform vec2 uTv;
uniform vec4 uInd;
uniform vec2 uPoh;
vec4 finished(vec3 c,float a){
  vec2 q=(gl_FragCoord.xy+uShift)/uRes;
  vec4 x=texture(uPa,q);
  float d=length(P-uEye);
  c=fog(c*uDark*ut(P.y),P)+x.rgb*min(d*.0008,1.);
  return vec4(film(c,q)*a,a);
}
uniform mat4 uVPc;
void occluded(){
  if(wholeMask(P)>.15)discard;
  vec4 c=uVPc*vec4(P,1.);
  c.xyz=c.xyz/c.w*.5+.5;
  if(c.z>textureLod(uDepth,c.xy,0.).r+3e-6)discard;
}
vec3 glowGlsl(vec3 p,vec3 n){
  return uSl*shadowM(p)*causticAmount(p,1.);
}`;
const pBody = prog(
  VR(0),
  FR +
    ORGAN +
    `uniform sampler2D uKU,uKC;
uniform float uOrgan;
void main(){
  occluded();
  vec3 n0=normalize(N),v=normalize(uEye-P);
  vec3 sl=glowGlsl(P,n0);
  if(E.z>.5){ // eye: cornea, under it the iris with the pupil
    float s=E.w;
    vec3 lv=transpose(M)*v;
    lv.z*=s;
    vec2 e=E.xy*vec2(1.,1.);
    float r0=length(e);
    vec2 pr=vec2(-lv.x,lv.y)/max(lv.z,.35)*.20*sqrt(max(1.-r0*r0,0.));
    vec2 d=e-pr-uPoh;
    float r=length(d),a=atan(d.y,d.x);
    float vl=sin(a*37.+sin(a*11.)*2.)*.5+sin(a*83.+r*9.)*.3;
    vec3 c=mix(uRainbow,uRainbow*.45,smoothstep(.50,.80,r));
    c*=.86+.22*vl*smoothstep(.45,.7,r);
    c=mix(c,uRainbow*1.7,smoothstep(.605,.575,r)*smoothstep(.53,.555,r)*.8);
    c=mix(c,uRainbow*1.7,smoothstep(.80,.95,r0));
    float zo=smoothstep(.565,.53,r);
    c=mix(c,vec3(.0015,.002,.0035),zo);
    float ok=smoothstep(1.0,.86,r0);
    float nl=max(dot(n0,uS)*.75+.25,0.);
    vec3 k=c*(sl*nl*.8+surroundings(n0)*.95)*mix(.45,1.,ok);
    vec3 nr=normalize(mix(n0,M*normalize(vec3(-E.x*.85,E.y*.85,s)),.7)),rf=reflect(-v,nr);
    float eyeBump=smoothstep(.58,.80,rf.y);
    k+=(uUpColor*1.3+uSl*.22)*eyeBump*.10*ok+uSl*pow(max(dot(rf,uS),0.),260.)*1.5*ok+uSl*pow(max(dot(rf,uS),0.),24.)*
      .035*ok+surroundings(rf)*(.045+.30*pow(1.-max(dot(nr,v),0.),4.))*ok;
    o=finished(k,1.);
    return;
  }
  vec2 uv=(U-vec2(270.,160.))/vec2(800.,480.);
  vec4 ku=texture(uKU,uv),
    kc=texture(uKC,uv+uInd.w*vec2(sin(uv.y*17.+uInd.z),sin(uv.x*13.+uInd.z*1.7)*.6)*smoothstep(.16,.32,uv.x)*smoothstep(.98,.86,uv.x));
  vec3 g=M*vec3(-(ku.x-.5),-(ku.y-.5),0.)*vec3(1.);
  g=M*vec3((.5-ku.x),(.5-ku.y),0.)/.32*.80;
  vec3 n=normalize(n0+(-(g-n0*dot(g,n0)))*1.);
  vec3 alb=kc.rgb*uInd.y*(1.+.09*sin(U.x*.023+uInd.z*5.)*sin(U.y*.031+uInd.z*3.));
  alb*=vec3(1.+uInd.x,1.,1.-uInd.x*1.5);
  float underside=mix(.62,1.,smoothstep(-.75,.35,n.y));
  alb=mix(alb,mix(alb*vec3(.62,.60,2.)+vec3(.03),vec3(.78,.80,.78),kc.a*.85),uNight);
  float ao=1.-ku.z*.8;
  if(uTv.x>.01&&U.x<uTc.z){
    float k=(uTc.z-U.x)/(uTc.z-uTc.x),d=abs(U.y-mix(uTc.w,uTc.y,k)),v=smoothstep(6.5,3.5,d)*min(1.,uTv.x*4.);
    alb=mix(alb,vec3(.30,.07,.055),v);
    ao*=1.-v*mix(.92,.55,smoothstep(2.,5.,d));
  }
  float thickness=E.w;
  alb*=mix(.78,1.,smoothstep(2.,24.,thickness))*.90;
  float thinness=exp(-thickness*.085);
  float nl=dot(n,uS);
  vec3 w=vec3(.30,.18,.04);
  vec3 dif=max((nl+w)/((1.+w)*(1.+w)),0.);
  float alone=1.;
  if(uMal<.5){
    vec4 q=uMR*vec4(P+n0*.55,1.);
    vec3 c=q.xyz*.5+.5-vec3(0,0,.0028);
    alone=0.;
    for(int i=0;i<5;i++)alone+=texture(uSR,vec3(c.xy+K[i*2+1]*.0024,c.z));
    alone*=.2;
  }
  vec3 c=alb*(sl*dif*mix(1.,alone,.85)*ao+surroundings(normalize(n+vec3(0,.1,0)))*ao*underside*(1.+.35*alb));
  c+=alb*vec3(1.,.72,.2)*sl*pow(max(dot(-n0,uS)*.6+.4,0.),2.)*thinness*.55; // thin places showing through
  vec3 h=normalize(v+uS);
  float nh=max(dot(n,h),0.);
  c+=sl*alone*max(nl,0.)*(pow(nh,9.)*.060*vec3(1.,.93,.72)+pow(nh,70.)*.10)*ao;
  if(uMal<.5){
    float id=ku.a-.5;
    vec3 nj=normalize(n+M*vec3(id*.42,sin(id*41.)*.26,0.));
    float g=pow(max(dot(nj,h),0.),48.),sv=smoothstep(2.,22.,thickness);
    vec3 du=.6+.4*cos(6.2832*(vec3(0.,.33,.67)+dot(nj,v)*1.6+id));
    c+=sl*alone*g*ao*sv*mix(vec3(.16),du*.20+alb*.30,.6)*(.35+.65*smoothstep(.0,.12,dot(alb,vec3(.33))));
    c+=surroundings(reflect(-v,nj))*(.035+.05*abs(id))*ao*sv*
      mix(vec3(dot(du,vec3(.33))),du,smoothstep(.0,.12,dot(alb,vec3(.33))));
  } // every scale has a slightly different tilt, during a turn they light up one after another
  c+=surroundings(reflect(-v,n))*uGlass*ao*(.55+.45*underside)*mix(.6,1.,ku.a);
  float fr=pow(1.-max(dot(n,v),0.),3.5);
  c+=surroundings(reflect(-v,n))*(.022+.22*fr)*ao+alb*surroundings(n)*fr*.35;
  o=finished(c,1.);
  if(uOrgan>0.){
    float d=organ(U),w=clamp(fwidth(d),.14,1.);
    o.rgb=mix(o.rgb,mix(vec3(.40,.86,1.),vec3(.80,.99,1.),smoothstep(1.,.2,d)),smoothstep(1.+w,1.-w,d)*min(uOrgan,1.));
  }
}`,
  'body',
);
// glow of the organ in the water. It moves a little towards the camera so that its own head does not cut it; another fish swimming in front hides it
const pGlow = prog(
  HL +
    `uniform mat4 uVP,uVPc;
uniform vec4 uPoint;
uniform float uNear;
uniform vec2 uRes;
uniform sampler2D uDepth;
flat out float J;
flat out vec3 Pw;
void main(){
  Pw=uPoint.xyz;
  vec4 p=uVP*vec4(uPoint.xyz,1.),b=uVP*vec4(uPoint.xyz+normalize(uEye-uPoint.xyz)*uNear,1.);
  gl_Position=vec4(p.xy/p.w,b.z/b.w,1.);
  float r=uPoint.w*uRes.y/p.w*3.917;
  gl_PointSize=clamp(r,1.6,400.);
  J=1.-.9*smoothstep(60.,160.,r); // up close the organ itself is visible, from afar a bright centre stands for it
  vec4 c=uVPc*vec4(uPoint.xyz,1.);
  c.xyz=c.xyz/c.w*.5+.5;
  if(c.z>textureLod(uDepth,c.xy,0.).r+2e-5)gl_Position=vec4(2.,2.,2.,1.);
}`,
  HL +
    `flat in float J;
flat in vec3 Pw;
uniform float uOrgan;
out vec4 o;
void main(){
  if(wholeMask(Pw)>.15)discard;
  float r=length(gl_PointCoord*2.-1.);
  if(r>1.)discard;
  o=vec4(vec3(.42,.86,1.)*(exp(-r*r*7.)*(.22+.33*J)+exp(-r*r*70.)*J)*uOrgan*(1.-r),0.);
}`,
  'glow of the organ',
);
AHEAD.push(pGlow);
function organGlow(s, pl, sk) {
  setOf(pGlow, s, pl);
  gl.bindVertexArray(empties);
  gl.depthMask(false);
  for (const F of sk) {
    const a = organGlows(F) * (1.3 - 0.75 * GLOW),
      M = F.MF;
    if (a < 0.02) continue;
    for (const st of [-1, 1]) {
      const p = [0, 1, 2].map((i) => M[12 + i] + M[i] * bx(362) + M[4 + i] * by(441) + M[8 + i] * st * 0.8),
        v = norm(EYE.map((o, i) => o - p[i])),
        out = norm([0, 1, 2].map((i) => M[i] * 0.35 - M[4 + i] * 0.15 + M[8 + i] * st * 0.92)), // where the organ points: to the side, a little forward and down
        k = a * ss(-0.05, 0.4, out[0] * v[0] + out[1] * v[1] + out[2] * v[2]);
      if (k < 0.02) continue;
      un({ uPoint: [...p, 1.55 * F.k], uNear: 2 * F.k, uOrgan: k });
      gl.drawArrays(gl.POINTS, 0, 1);
    }
  }
  gl.depthMask(true);
}
const pFins = prog(
  VR(0),
  FR +
    `
void main(){
  occluded();
  vec3 n0=normalize(N),v=normalize(uEye-P);
  if(dot(n0,v)<0.)n0=-n0;
  float t=E.x,h=E.y,dr=E.z,nr=E.w;
  float hh=h;
  float r=t*nr,branchy=smoothstep(.45,.75,h);
  float f1=abs(fract(r)-.5)*2.;
  float r2=r+.0;
  float f2=abs(fract(r*2.+.5)-.5)*2.;
  float aa=max(fwidth(r)*1.6,.02);
  float fuse=smoothstep(0.,dr>2.5?.42:.22,h);
  float thickness=mix(.60,.46,h);
  float pap=smoothstep(1.-thickness-aa,1.-thickness+aa*.6+.12,f1);
  float pv=smoothstep(.62-aa,.80+aa,f2)*branchy;
  pap=max(pap,pv*.85);
  pap=mix(pap,.62,clamp(aa*1.3-.35,0.,1.));
  pap=mix(.95,pap,fuse);
  float cl=.90+.10*sin(h*(dr>2.5&&dr<3.5?60.:46.)+sin(r*3.))*smoothstep(.25,.5,h);
  float shortV=.962+.014*f1-.012*sin(r*1.7)-.009*sin(r*4.3+1.);
  float limbFade=1.-smoothstep(shortV,shortV+.016,h);
  float hr=smoothstep(.0,.06,h);
  vec3 alb=mix(dr<1.5?vec3(.95,.44,.003):vec3(.84,.56,.006),vec3(.86,.64,.010),smoothstep(.05,.7,h));
  if(uCleaner==11){ // lionfish: spines and rays are free, the membrane holds only at the root
    float bl=dr<1.5?mix(.34,2.,smoothstep(.70,.76,t)):dr>3.5&&dr<4.5?.52+.10*sin(t*40.):2.;
    if(h>bl-.05*f1&&f1<mix(.52,.80,h))discard;
    shortV+=dr<1.5||dr>3.5?-.16*abs(sin(floor(r+.5)*2.4)):0.;
    limbFade=1.-smoothstep(shortV,shortV+.016,h);
  }
  float farther=smoothstep(.45,1.,t);
  float ne=(dr<2.5)?mix(1.,.72,farther*smoothstep(.05,.7,h)):(dr<3.5?mix(1.,.80,smoothstep(.25,1.,h)):(dr<4.5?.16+.16*(1.-h):.75));
  float al=mix(ne,dr>3.5&&dr<4.5?.70*(1.-h*.35):.99,pap)*limbFade;
  if(dr>3.5&&dr<4.5&&uCleaner==1)al=mix(mix(.50,.88,smoothstep(.62,.78,h)),.94,pap)*limbFade; // the clownfish has a rich pectoral fin with a black edge
  if(dr>3.5&&dr<4.5&&uCleaner>9&&uCleaner<13)al=mix(uCleaner==12?.55:.86,.99,pap)*limbFade;
  al*=mix(1.,(uCleaner==3?mix(.55,1.,pap):uCleaner==4?mix(.50,1.,pap):uCleaner==0||uCleaner==2?mix(.78,1.,pap):.94),smoothstep(.12,.75,h)*step(dr,3.5));
  al=mix(1.,al,dr<3.5?hr:1.);
  if(al<.02)discard;
  vec3 tt=normalize(M*vec3(.35,1.,0.));
  vec3 n=normalize(n0+tt*(fract(r)-.5)*(1.-h*.3)*(f1>.3?1.1:.4)*fuse);
  if(uCleaner==0){
    if(dr>3.5&&dr<4.5)alb=mix(vec3(.80,.40,.03),vec3(.80,.62,.12),h);
  } else if(uCleaner==1){
    alb=vec3(.88,.20,.006);
    float e=dr>3.5?smoothstep(.72,.82,h):smoothstep(.70,.80,h);
    if(dr>2.5&&dr<3.5)alb=mix(vec3(.85,.88,.9),alb,smoothstep(.10,.16,h));
    else if(dr<1.5){
      float b=smoothstep(30.,24.,abs(U.x-590.));
      alb=mix(alb,vec3(.85,.88,.9),b*step(h,.55)*.0);
    }
    alb=mix(alb,vec3(.006),e);
    alb=mix(alb,vec3(.75,.8,.85),smoothstep(.93,.97,h)*.55);
  } else if(uCleaner==2){
    alb=dr<2.5?mix(vec3(.010,.075,.60),vec3(.004,.006,.02),smoothstep(.70,.86,h)):dr<3.5?mix(vec3(.93,.66,.01),vec3(.004,.005,.012),max(smoothstep(.17,.07,t),smoothstep(.83,.93,t))):mix(vec3(.02,.09,.55),vec3(.85,.62,.03),smoothstep(.45,.8,h));
  } else if(uCleaner==3){
    vec2 q=U;
    float b=0.;
    alb=vec3(.80,.80,.74);
    b=max(smoothstep(30.,20.,abs(q.x-592.-(430.-q.y)*.10)),smoothstep(655.,690.,q.x-(430.-q.y)*.06));
    if(dr<2.5)alb=mix(alb,vec3(.86,.36,.015),b);
    if(dr<1.5){
      float e=length((q-vec2(712.,300.))*vec2(1.,.9));
      alb=mix(alb,vec3(.45,.72,.92),smoothstep(25.,21.,e));
      alb=mix(alb,vec3(.004),smoothstep(18.,15.,e));
    }
    if(dr<2.5)alb=mix(alb,vec3(.55,.75,.95),smoothstep(.90,.95,h)*.8);
    if(dr>2.5&&dr<3.5)alb=mix(alb,vec3(.03),smoothstep(.10,.16,h)*smoothstep(.30,.22,h));
  } else if(uCleaner==6)alb=dr>2.5&&dr<3.5?mix(vec3(.004,.005,.012),vec3(.08,.42,.98),
    smoothstep(.28,.36,abs(t-.5))):dr<2.5?mix(vec3(.02,.05,.12),vec3(.10,.45,.98),
    smoothstep(.55,.75,h)):vec3(.7,.75,.75);
  else if(uCleaner==7)alb=dr<1.5?mix(vec3(.93,.62,.014),vec3(.10,.30,.70),smoothstep(.86,.94,h)):
    dr<2.5?mix(vec3(.02,.05,.30),vec3(.16,.44,.80),smoothstep(.55,.75,abs(fract(h*4.)-.5)*2.)*.7):
    dr<3.5?vec3(.93,.60,.012):dr<4.5?vec3(.14,.20,.42):vec3(.03,.08,.34);
  else if(uCleaner==8)alb=dr<1.5?mix(vec3(.93,.66,.012),vec3(.80,.86,.90),smoothstep(.90,.95,h)):
    dr<2.5?mix(vec3(.74,.80,.86),vec3(.10,.34,.80),smoothstep(.90,.95,h)):
    dr<3.5?mix(vec3(.78,.84,.88),vec3(.01,.012,.02),max(smoothstep(.12,.05,h),max(smoothstep(.10,.05,t),smoothstep(.90,.95,t)))):
    dr<4.5?vec3(.90,.62,.03):vec3(.78,.82,.86);
  else if(uCleaner==9)alb=dr<2.5?mix(vec3(.80,.26,.24),vec3(.01,.40,.52),max(smoothstep(.22,.12,h),smoothstep(.72,.82,h))):
    dr<3.5?mix(vec3(.02,.38,.42),vec3(.80,.32,.20),smoothstep(.16,.10,abs(abs(t-.5)-.30))):vec3(.10,.42,.46);
  else if(uCleaner==10){ // grouper: blue dots go on over the fins, the edge of the soft fins is blue
    alb=dr<3.5?mix(vec3(.74,.10,.016),vec3(.40,.030,.012),smoothstep(.2,.95,h)):vec3(.86,.26,.05);
    if(dr<3.5){
      vec2 g=vec2(U.x,U.y)/17.,i0=floor(g);
      float s=9.;
      for(int a=-1;a<2;a++)for(int b=-1;b<2;b++){
        vec2 q=i0+vec2(float(a),float(b));
        vec2 m=fract(sin(vec2(dot(q,vec2(127.1,311.7)),dot(q,vec2(269.5,183.3))))*43758.5453);
        s=min(s,length(g-q-.25-.5*m));
      }
      alb=mix(alb,vec3(.10,.42,.98),smoothstep(.25,.15,s)*smoothstep(.04,.12,h));
      alb=mix(alb,vec3(.10,.34,.90),smoothstep(.93,.96,h)*(dr<1.5?smoothstep(.6,.7,t):1.));
    }
  } else if(uCleaner==11){
    float b=dr<1.5||dr>3.5?smoothstep(.35,.62,abs(fract(h*(dr<1.5?5.:dr<4.5?6.5:4.5)+sin(floor(r+.5)*1.7)*.12)-.5)*2.):
      smoothstep(.45,.2,length(vec2(fract(r)-.5,(fract(h*9.+floor(r)*.5)-.5)*.8)));
    vec3 sv=dr<2.5&&dr>1.5||dr<3.5&&dr>2.5||(dr<1.5&&t>.74)?vec3(.72,.66,.56):vec3(.84,.70,.58);
    if(dr<1.5&&t>.74)b=smoothstep(.45,.2,length(vec2(fract(r)-.5,(fract(h*8.+floor(r)*.5)-.5)*.8)));
    alb=mix(sv,vec3(.30,.030,.018),b);
  } else if(uCleaner==12)alb=dr>3.5?(dr<4.5?mix(vec3(.62,.60,.30),vec3(.72,.70,.40),h):vec3(.5,.55,.55)):
    mix(vec3(.02,.22,.60),vec3(.02,.34,.92),smoothstep(.1,.7,h));
  else if(uCleaner==13)alb=dr>2.5&&dr<3.5?mix(vec3(.95,.38,.05),vec3(.95,.60,.12),smoothstep(.2,.8,abs(t-.5)*2.)):mix(vec3(.95,.34,.03),vec3(.90,.45,.22),h);
  else if(uCleaner==14)alb=dr<1.5?mix(vec3(.72,.12,.18),vec3(.86,.16,.30),h):dr>3.5&&dr<4.5?mix(vec3(.9,.45,.2),vec3(.72,.08,.38),smoothstep(.45,.75,h)):mix(vec3(.72,.12,.22),vec3(.60,.12,.42),h);
  else if(uCleaner==4)alb=mix(vec3(.10,.42,.42),vec3(.25,.62,.62),h);
  else alb=vec3(.018,.022,.032);
  if(uCleaner>0&&dr>3.5&&dr<4.5&&uCleaner!=1&&uCleaner!=2&&uCleaner<6)alb=vec3(.55,.55,.5);
  alb*=mix(.80,1.05,pap)*mix(1.,cl,fuse);
  alb=mix(alb,alb*vec3(.62,.60,1.8)+.02,uNight);
  vec3 sl=glowGlsl(P,n0);
  float nl=dot(n,uS);
  float front=max(nl,0.),rear=max(-nl,0.)*.8+.18*pow(max(dot(-v,uS),0.),2.);
  alb*=uInd.y*vec3(1.+uInd.x,1.,1.-uInd.x*1.5);
  vec3 translucency=pow(alb,vec3(.80))*vec3(1.15,.95,.68)*(1.+.9*pow(max(dot(-v,uS),0.),3.));
  vec3 c=alb*sl*(front*mix(.98,.74,fuse)+.08)+translucency*sl*rear*mix(.95,.60,pap);
  c+=alb*(surroundings(n)*.62+surroundings(-n)*.42);
  vec3 hf=normalize(v+uS);
  c+=sl*pow(max(dot(n,hf),0.),24.)*.05*max(nl,0.);
  if(al<.42&&dr<3.5)discard;
  o=finished(c,clamp(al,0.,1.));
}`,
  'fins',
);
const pFishShadow = prog(
  VR(1),
  `#version 300 es
void main(){}`,
  'shadow of a fish',
);
// ---------- drawing fish: position and movement come from life (life.js)
const INSTANCE = (F) =>
  F.ind ||
  (F.ind = (() => {
    const a = [rn(), rn(), rn(), rn()];
    return [
      F.d.numParam ? (a[0] - 0.5) * (F.d.numParam == 1 ? 0.14 : 0.08) : a[0] * 0.05,
      0.93 + 0.14 * a[1],
      a[2] * 6.28,
      F === FISH[0] ? 0 : (F.d.numParam == 1 ? 0.01 : 0.005) * (a[3] * 2 - 1),
    ];
  })());
// smaller than an eighth of the height of the picture: a coarser mesh and simpler skin
const small = (F) => (((F.len * 2.6 * 3.917) / F.w) * 0.5 * Hh < (F.small ? 70 : 230) ? F.d.FARTHER : F.d);
const NO_PRESS = [0, 0, 0, 0];
const uniR = (F) => ({
  uSk: F.press || NO_PRESS,
  uHr: F.throat ?? 99,
  uInd: INSTANCE(F),
  uPoh: F.motion || [0, 0],
  uMF: F.MF,
  uPl: F.SWIM,
  uOh: F.OH,
  uFl: F.fl,
  uCF: F.cf,
  uPrs: F.d.prs,
  uBelly: F.d.belly,
  uTc: F.d.tc,
  uTv: [F.mouth || 0, F.d.crescent ? -1 : F.d.fanShape && (F.fan ?? 0.7)],
  uGlass: F.d.glassLine,
});
window.fishShadow = (S, up) => {
  const c = [-4, EYE[1] - 3, 2];
  MR = mul(ortho(46, 1, 220), viewDir([c[0] + S[0] * 100, c[1] + S[1] * 100, c[2] + S[2] * 100], c, up));
  gl.disable(gl.CULL_FACE);
  morayShadow(MR);
  identityOf(pFishShadow);
  un({ uStR: 1, uVP: MR });
  for (const F of FISH)
    if (!F.outside && F.OH && Math.abs(F.p[1] - c[1]) < 60) {
      un(uniR(F));
      draw(F.d.FARTHER.BODY);
      draw(F.d.FARTHER.FINS_VAO);
    }
  for (const h of SCHOOLS)
    if (Math.abs(h.c[1] - c[1]) < 50)
      for (const F of h.F)
        if (!F.outside && F.OH && F.MF[15]) {
          un(uniR(F));
          draw(F.d.FARTHER.BODY);
        }
  return MR;
};
// a group of fish gets a shared small smoothed canvas
window.fishBounds = (sk) => {
  const m = VP;
  let b = [1e9, 1e9, -1e9, -1e9],
    z = 1e9,
    yy = 0;
  for (const F of sk) {
    const c = F.p,
      w = m[3] * c[0] + m[7] * c[1] + m[11] * c[2] + m[15];
    if (w < NEAR + 4) continue;
    const x = (((m[0] * c[0] + m[4] * c[1] + m[8] * c[2] + m[12]) / w) * 0.5 + 0.5) * W,
      y = (((m[1] * c[0] + m[5] * c[1] + m[9] * c[2] + m[13]) / w) * 0.5 + 0.5) * Hh,
      r = (((F.rr || 11.5 * F.d.sizeF * F.k) * Math.hypot(m[1], m[5], m[9])) / w) * 0.5 * Hh + 3;
    b = [
      Math.max(0, Math.min(b[0], x - r)),
      Math.max(0, Math.min(b[1], y - r)),
      Math.min(W, Math.max(b[2], x + r)),
      Math.min(Hh, Math.max(b[3], y + r)),
    ];
    const hl = F.manta ? F.rr * 0.6 : 0; // the manta is as deep as half of the reef, for fish the centre is enough
    z = Math.min(z, w - hl);
    yy = Math.max(yy, w + hl);
  }
  return b[2] > b[0] && b[3] > b[1] ? { sk, b, z, y: yy } : null;
};
window.fishLayer = (s, sk) => {
  const m = VP,
    visibleNow = [];
  for (const F of sk) {
    if (F.d && F.d.skin === false) continue;
    const c = F.p,
      w = m[3] * c[0] + m[7] * c[1] + m[11] * c[2] + m[15];
    if (w < NEAR + 4) continue;
    const sx = (((m[0] * c[0] + m[4] * c[1] + m[8] * c[2] + m[12]) / w) * 0.5 + 0.5) * W,
      sy = (((m[1] * c[0] + m[5] * c[1] + m[9] * c[2] + m[13]) / w) * 0.5 + 0.5) * Hh,
      r = (((F.rr || 11.5 * F.d.sizeF * F.k) * Math.hypot(m[1], m[5], m[9])) / w) * 0.5 * Hh + 3;
    if (sx + r < 0 || sx - r > W || sy + r < 0 || sy - r > Hh) continue;
    F.w = w;
    visibleNow.push({ F, b: [sx - r, sy - r, sx + r, sy + r] });
  }
  if (!visibleNow.length) return;
  visibleNow.sort((a, b) => (b.F.homeAnemone ? 1e9 : b.F.w) - (a.F.homeAnemone ? 1e9 : a.F.w));
  const x0 = Math.floor(Math.max(0, Math.min(...visibleNow.map((v) => v.b[0])))),
    y0 = Math.floor(Math.max(0, Math.min(...visibleNow.map((v) => v.b[1])))),
    x1 = Math.ceil(Math.min(W, Math.max(...visibleNow.map((v) => v.b[2])))),
    y1 = Math.ceil(Math.min(Hh, Math.max(...visibleNow.map((v) => v.b[3]))));
  // The fish canvas is smaller than the picture on a fine display. What does not fit (a grouper up close, the manta) is drawn in parts
  for (let y = y0; y < y1; y += R.rh)
    for (let x = x0; x < x1; x += R.rw) {
      const w = Math.min(R.rw, x1 - x),
        h = Math.min(R.rh, y1 - y),
        drawTile = visibleNow.filter(({ b }) => b[0] < x + w && b[2] > x && b[1] < y + h && b[3] > y).map((v) => v.F);
      if (drawTile.length) fishPart(s, drawTile, x, y, w, h);
    }
};
function fishPart(s, visibleNow, x0, y0, w, h) {
  gl.bindFramebuffer(gl.FRAMEBUFFER, R.mr.f);
  gl.viewport(-x0, -y0, W, Hh);
  gl.enable(gl.SCISSOR_TEST);
  gl.scissor(0, 0, w, h);
  gl.enable(gl.DEPTH_TEST);
  gl.depthMask(true);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.disable(gl.CULL_FACE);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const pl = { uShift: [x0, y0], uRes: [W, Hh], uStR: 0 },
    differs = visibleNow.filter((F) => F.homeAnemone || F.smallLife !== undefined || F.manta || F.eel || F.hole),
    fishRow = visibleNow.filter((F) => !differs.includes(F));
  for (const F of differs)
    if (F.homeAnemone) anemoneDraw({ ...s, ...pl });
    else if (F.eel || F.hole) morayDraw(s, F, pl);
    else if (F.smallLife !== undefined) crumbsDraw(s, F, pl);
    else hostDraw({ ...s, ...pl }, F);
  // first all bodies, then fins: depth takes care of the order and the program is switched only once
  if (fishRow.length) {
    const night = L.night || 0,
      uni = fishRow.map((F) => ({
        ...uniR(F),
        uCleaner: F.d.numParam,
        uNight: night * (F.d.numParam ? 0.3 + 0.4 * (F.sleeps || 0) : 0.35 + 0.65 * (F.sleeps || 0)),
        uDark: F.dark || 1,
        uMal: F.small ? 1 : 0,
        uOrgan: organGlows(F),
      })),
      glow = fishRow.filter((F) => F.d.numParam == 5);
    gl.disable(gl.BLEND);
    setOf(pBody, s, pl);
    let kd = null;
    fishRow.forEach((F, i) => {
      un(uni[i]);
      if (F.d !== kd) {
        kd = F.d;
        un({ uKU: kd.KU, uKC: kd.KC, uRainbow: kd.rainbow });
      }
      draw(small(F).BODY);
    });
    gl.enable(gl.BLEND);
    setOf(pFins, s, pl);
    fishRow.forEach((F, i) => {
      un(uni[i]);
      draw(small(F).FINS_VAO);
    });
    if (glow.length) organGlow(s, pl, glow);
  }
  gl.enable(gl.BLEND);
  gl.disable(gl.DEPTH_TEST);
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, R.mr.f);
  gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, R.fr);
  gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.viewport(0, 0, W, Hh);
  gl.scissor(x0, y0, w, h);
  identityOf(pVrs);
  un({ uX: R.rt, uShift: [x0, y0] });
  patchArea();
  gl.disable(gl.BLEND);
  gl.disable(gl.SCISSOR_TEST);
}
