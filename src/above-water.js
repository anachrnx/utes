// ---------- view above the surface: sea from above, sky, water line, drops after surfacing and sound in the air
const ABOVE_TEXTS = {
    cs: { above: 'Nad hladinou' },
    en: { above: 'Above the surface' },
  },
  aboveT = () => ABOVE_TEXTS[typeof LANG == 'string' && ABOVE_TEXTS[LANG] ? LANG : 'cs'];
const ABOVE_SURFACE_Y = 74;
// test parameter in the address: #above=height[,tilt[,film]] (height from HY=74, tilt in degrees, water film 0..1)
// the free camera is a separate task (#52), the player's camera limits in camera.js stay as they are
const ABOVE_TEST = (() => {
  if (!H.has('above')) return null;
  const p = H.get('above')
      .split(',')
      .map((x) => (x === '' ? NaN : +x)),
    y = Number.isFinite(p[0]) ? p[0] : 6,
    sk = Number.isFinite(p[1]) ? p[1] : y > 0.8 ? -4 : y < -0.5 ? 4 : 0,
    film = Number.isFinite(p[2]) ? Math.max(0, Math.min(1, p[2])) : 0;
  return { y, sk, film };
})();
if (ABOVE_TEST) {
  whereTo.y = whereTo.cy = TOP;
  const aboveCam0 = camera;
  camera = (px = whereTo.x, py = whereTo.y) => {
    aboveCam0(px, py);
    const a = cv.width / cv.height,
      f = a > 1.25 ? 0.5 : 2 * Math.atan((Math.tan(0.25) * 1.25) / a);
    TGY = Math.tan(f / 2);
    TGX = TGY * a;
    const tiled = OVERSCAN[0] != 1 || OVERSCAN[1] != 1,
      y = tiled ? Math.min(ABOVE_SURFACE_Y - 1, ABOVE_SURFACE_Y + ABOVE_TEST.y) : ABOVE_SURFACE_Y + ABOVE_TEST.y,
      sk = (tiled ? Math.min(0, ABOVE_TEST.sk) - 3 : ABOVE_TEST.sk) * (Math.PI / 180),
      x0 = -4 + px * 17,
      x1 = -5.5 + px * 2.5;
    EYE = [x0, y, 79];
    const target = [x1, y + Math.tan(sk) * 79, 0],
      v = viewDir(EYE, target),
      m = persp(f, a, NEAR, FAR);
    if (!tiled && H.has('magnifier')) {
      const [lx, ly, lk] = H.get('magnifier').split(',').map(Number);
      for (const c of [0, 4, 8, 12]) {
        m[c] = (m[c] + lx * (c == 8 ? 1 : 0)) * lk;
        m[c + 1] = (m[c + 1] + ly * (c == 8 ? 1 : 0)) * lk;
      }
    }
    for (const c of [0, 4, 8, 12]) {
      m[c] *= OVERSCAN[0];
      m[c + 1] *= OVERSCAN[1];
    }
    VP = mul(m, v);
    IVP = inv(VP);
  };
}

const ABOVE_GLSL = `
uniform vec3 uSunDir,uMoonDir;
uniform vec4 uSky,uStormy,uFilm;
uniform vec4 uLife; // angular size of a pixel, visibility into the distance, light on the fish, spare
uniform vec4 uBirds[16]; // four terns, four values each: centre, reach and opacity / left wing / right wing / body and light on the wings
uniform vec4 uJumpFish[2]; // jumping fish: centre, length, opacity / direction of the body, bend, distance
uniform vec4 uSplash[2],uRings[2]; // jump and splash: direction to the place, distance and age / place on the surface, age and strength of the rings
float has2(vec2 p){
  vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
vec2 has22(vec2 p){
  vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.xx+q.yz)*q.zy);
}
float sum2(vec2 p){
  vec2 i=floor(p),f=p-i;
  f=f*f*(3.-2.*f);
  return mix(
    mix(has2(i),has2(i+vec2(1.,0.)),f.x),
    mix(has2(i+vec2(0.,1.)),has2(i+vec2(1.,1.)),f.x),
    f.y
  );
}
float fbm2(vec2 p){
  float a=0.,w=.52;
  mat2 r=mat2(.8,.6,-.6,.8);
  for(int i=0;i<4;i++){
    a+=w*sum2(p);
    p=r*p*2.07+vec2(11.3,7.9);
    w*=.5;
  }
  return a;
}
// height of the surface for the line on the glass and a fine parallax of near waves: smooth and without jumps
float waveHeight(vec2 p){
  float t=uT,a=.13+.18*uWind,h=0.;
  float f=1.45,m=1.;
  for(int i=0;i<4;i++){
    float w=float(i)*2.39996+.38;
    vec2 k=vec2(cos(w),sin(w));
    float ph=dot(p,k)*f+t*sqrt(f)*1.9+float(i)*1.73+.45*sin(dot(p,vec2(-k.y,k.x))*f*.5+t*.28);
    h+=sin(ph)*m;
    f*=1.61;
    m*=.50;
  }
  return h*a;
}
// slope and height of the waves seen from above: irrational directions and frequencies, no repeating towards the horizon
vec3 waveAbove(vec2 p,float d){
  float t=uT,a=.082+.135*uWind;
  vec2 g=vec2(0.);
  float h=0.,f=.078,m=1.;
  for(int i=0;i<8;i++){
    float w=float(i)*2.39996+.35;
    vec2 k=vec2(cos(w),sin(w));
    float tl=exp(-f*d*.0032);
    float wv=dot(p,vec2(-k.y,k.x))*f*.48+t*.30+float(i)*2.1;
    float ph=dot(p,k)*f+t*sqrt(f)*3.4+float(i)*1.9+sin(wv)*.85;
    float sp=sin(ph),cp=cos(ph);
    h+=sp*m*tl;
    g+=k*(cp*m*tl*(1.+.24*sp));
    f*=1.56;
    m*=.69;
  }
  g*=a;
  if(uRain>.01){
    for(int v=0;v<2;v++){
      vec2 q=p/(v==0?6.2:3.9)+float(v)*3.7,c=floor(q),e=fract(q)-.5;
      float r=has2(c+float(v)*19.3),k=t*1.25+r*7.,fz=fract(k);
      float jd=step(has2(c+vec2(floor(k)*.618,float(v)*7.1)),uRain*.82);
      vec2 o=(has22(c+vec2(floor(k)*.37,float(v)*5.3))-.5)*.34;
      e-=o;
      float l=length(e),R=fz*.34;
      g+=e/(l+.015)*sin((l-R)*44.)*exp(-pow((l-R)*13.,2.))*(1.-fz)*jd*.50*exp(-d*.008);
    }
  }
  return vec3(g,h*a);
}
vec2 cloudsAt(vec3 d,float mr,vec3 lightDirection){
  float y=max(d.y,.004);
  vec2 uv=d.xz/(y+.16)*1.25+vec2(1.,.32)*uT*(.010+.032*uWind);
  float n1=fbm2(uv*1.15),n2=fbm2(uv*2.45+vec2(n1*.70,-n1*.50)+vec2(3.1,5.7));
  float t=n1*.62+n2*.38;
  float thresholdAt=mix(.65,.18,pow(clamp(mr,0.,1.),.72));
  float h=smoothstep(thresholdAt,thresholdAt+.26,t)*smoothstep(.0,.07,d.y);
  // directional glow of cloud edges towards the sun or moon
  vec2 pos=lightDirection.xz/(max(lightDirection.y,.15)+.35)*.16;
  float nS=fbm2((uv+pos)*1.15)*.62+fbm2((uv+pos)*2.45+vec2(3.1,5.7))*.38;
  float sv=clamp(.52+(t-nS)*2.8,0.,1.);
  return vec2(h,sv);
}
vec3 stars(vec3 d,float strength){
  if(strength<.01||d.y<.008)return vec3(0.);
  vec2 sphereCoord=vec2(atan(d.x,-d.z),asin(clamp(d.y,0.,1.)));
  vec3 c=vec3(0.);
  for(int vr=0;vr<2;vr++){
    float m=vr==0?170.:290.;
    vec2 g=sphereCoord*m,id=floor(g),f=fract(g)-.5;
    vec2 o=(has22(id+float(vr)*31.7)-.5)*.68;
    float l=length(f-o),r=has2(id+float(vr)*53.1+7.3);
    float j=step(vr==0?.982:.988,r);
    float br=pow(max((r-(vr==0?.982:.988))/(vr==0?.018:.012),1e-6),1.7);
    float mh=.82+.18*sin(uT*(1.4+r*2.8)+r*41.);
    vec3 bar=mix(vec3(.78,.88,1.15),vec3(1.12,.96,.80),has2(id+13.9));
    c+=bar*j*br*mh*exp(-l*l*(vr==0?42.:58.))*(vr==0?1.7:1.05);
  }
  // a faint Milky Way on a moonless night
  float ml=exp(-pow((sphereCoord.y-.35-sphereCoord.x*.45)*2.6,2.))*fbm2(sphereCoord*3.2+vec2(4.,1.));
  c+=vec3(.018,.026,.048)*ml*smoothstep(.04,.35,d.y)*(1.-uStormy.x);
  return c*strength*smoothstep(.008,.14,d.y);
}
// ---------- life above the surface. The atoll is so far away that only the direction of the view matters
float marginB(float w,float d){
  float b=uLife.x;
  return clamp((max(w,b*.35)-d)/b+.5,0.,1.)*min(1.,.35+w/b);
}
// how high the vegetation reaches: a near island on the right, two distant low strips and another one to the side, so that it is not empty even after turning
float island(float a,float s,float k){
  float x=abs(a-s)/k;
  return x>=1.?0.:1.-pow(x,2.6);
}
vec2 atollShape(float a){
  float bl=island(a,.155,.082)+.8*island(a,-1.02,.07),
    da=island(a,-.015,.045)+.8*island(a,.44,.1)+.9*island(a,-.62,.09)+island(a,.95,.12);
  return vec2(bl,da);
}
float palms(vec2 p,vec2 t,float stream){
  // one row of palms: a trunk and a crown of bent leaves
  float v=0.,B=.0082+.0021*stream;
  float g=p.x/B+stream*.37,g0=floor(g);
  for(int j=-1;j<2;j++){
    float id=g0+float(j);
    vec2 h=has22(vec2(id,3.3+stream*7.1)),h2=has22(vec2(id,17.9+stream*3.7));
    // palms grow in clumps with gaps between them
    if(h2.y<.06+.8*smoothstep(.5,.2,sum2(vec2(id*.31+stream*4.,6.1))))continue;
    float x0=(id+.5+(h.x-.5)*.9-stream*.37)*B,ob=atollShape(x0).x;
    if(ob<.25)continue;
    float vy=(.0050+.0085*h.y*h.y+.0016*h2.x)*(.45+.55*ob),lean=(h2.x-.45)*.0046,sizeF=.72+.5*fract(h.x*7.3);
    float s=clamp((p.y-.001)/(vy-.001),0.,1.);
    if(p.y<vy)v=max(v,marginB(.00016+.00012*(1.-s),abs(p.x-x0-lean*s*s)));
    vec2 q=p-vec2(x0+lean,vy);
    if(dot(q,q)>3.6e-5)continue;
    for(int k=0;k<9;k++){
      float u=-.62+float(k)*.548+(fract(h.y*(5.+float(k)*2.7))-.5)*.5,L=(.0030+.0016*fract(h.y*(7.+float(k)*3.1)))*sizeF;
      vec2 sm=vec2(cos(u),sin(u));
      float w=clamp(dot(q,sm)/L,0.,1.);
      w=clamp(dot(q+vec2(0.,.0023*sizeF*w*w),sm)/L,0.,1.);
      vec2 m=sm*w*L-vec2(0.,.0023*sizeF*w*w);
      v=max(v,marginB(.00052*sizeF*sin(3.14159*min(w*.8+.16,1.)),length(q-m)));
    }
  }
  return v;
}
vec3 atoll(vec3 c,vec3 d,vec3 hazeColor,float reflection){
  if(d.y>.022||uLife.y<.01)return c;
  vec2 p=vec2(atan(d.x,-d.z),d.y);
  vec2 t=atollShape(p.x);
  if(t.x+t.y<=0.&&abs(p.x-.2)>.42)return c;
  float day=uSky.x,sunUp=uSky.y,meF=uStormy.x,mr=clamp(uSky.w,0.,1.);
  vec3 crossGlow=mix(mix(vec3(.0022,.0042,.008),vec3(.006,.011,.02),meF),mix(vec3(.085,.045,.05),vec3(.065,.15,.075),day),sunUp);
  if(reflection>.5){
    // in the reflection on the waves only a blurred darker strip is left under the island
    float k=t.x*smoothstep(.014,.001,p.y)*.5+t.y*smoothstep(.006,.0,p.y)*.22;
    return mix(c,mix(crossGlow,hazeColor,.3),k*uLife.y);
  }
  // a distant low strip, almost dissolved in the haze
  float hd=t.y*(.0021+.0011*sum2(vec2(p.x*230.,1.7))+.0009*sum2(vec2(p.x*760.,5.1)));
  float kd=smoothstep(uLife.x*.6,-uLife.x*.6,p.y-hd)*step(1e-5,t.y);
  c=mix(c,mix(crossGlow,hazeColor,.66),kd*.9*uLife.y);
  // surf on the outer reef: a thin white line between the islands
  float pr=smoothstep(-.12,-.02,p.x)*smoothstep(.62,.48,p.x)*smoothstep(.35,.62,sum2(vec2(p.x*90.,uT*.22))),
    b=smoothstep(.0009+uLife.x*.5,.0004,p.y);
  vec3 foam=mix(mix(vec3(.016,.024,.04),vec3(.06,.085,.13),meF),mix(vec3(1.5,.78,.42),vec3(1.7,1.75,1.8),day),sunUp)*(1.-.4*mr);
  c=mix(c,foam,b*pr*.5*uLife.y);
  if(t.x<=0.)return c;
  // near island: sand, bushes and palms above them in two rows
  float hk=.0009*smoothstep(0.,.3,t.x)+t.x*(.0014+.0032*sum2(vec2(p.x*310.,2.9))+.0011*sum2(vec2(p.x*1100.,8.3)));
  float kk=smoothstep(uLife.x*.6,-uLife.x*.6,p.y-hk);
  float rear=palms(p,t,1.),front=palms(p,t,0.);
  float list=.72+.55*sum2(p*vec2(1500.,2300.))*smoothstep(.0,.004,p.y);
  vec3 greenGlow=crossGlow*list;
  // the sun from behind shines through the crowns a little
  greenGlow+=crossGlow*vec3(1.5,1.1,.6)*pow(max(dot(d,uSunDir),0.),6.)*sunUp*.5;
  c=mix(c,mix(greenGlow*1.15,hazeColor,.46),rear*uLife.y);
  c=mix(c,mix(greenGlow,hazeColor,.30),max(front,kk)*uLife.y);
  float sand=smoothstep(.0011+.0004*sum2(vec2(p.x*140.,.3)),.0006,p.y)*smoothstep(.0,.12,t.x);
  vec3 sandV=mix(mix(vec3(.008,.011,.018),vec3(.03,.041,.06),meF),mix(vec3(.75,.36,.22),vec3(1.5,1.36,1.1),day),sunUp)*(1.-.45*mr);
  return mix(c,mix(sandV,hazeColor,.25),sand*uLife.y);
}
float segmentAt(vec2 q,vec2 a,vec2 b,float r0,float r1){
  vec2 u=b-a;
  float t=clamp(dot(q-a,u)/max(dot(u,u),1e-12),0.,1.);
  return marginB(mix(r0,r1,t),length(q-a-u*t));
}
vec3 birds(vec3 c,vec2 p){
  float day=uSky.x,sunUp=uSky.y;
  // a white bird: lit area, area in shadow and a black cap
  vec3 sv=mix(vec3(1.5,.72,.36),vec3(4.2,4.3,4.4),day)*(.25+.75*sunUp)*(1.-.35*clamp(uSky.w,0.,1.)),
    st=mix(vec3(.30,.15,.15),vec3(.31,.42,.55),day)*(.25+.75*sunUp);
  for(int i=0;i<4;i++){
    vec4 A=uBirds[i*4];
    vec2 q=p-A.xy;
    if(A.w<.01||dot(q,q)>A.z*A.z)continue;
    vec4 l=uBirds[i*4+1],r=uBirds[i*4+2],t=uBirds[i*4+3];
    float s=A.z;
    vec2 ko=t.xy*.10;
    // long narrow wings bent at the wrist
    float a=max(segmentAt(q,ko,l.xy,s*.125,s*.1),segmentAt(q,l.xy,l.zw,s*.1,s*.006));
    float b=max(segmentAt(q,ko,r.xy,s*.125,s*.1),segmentAt(q,r.xy,r.zw,s*.1,s*.006));
    float sp=smoothstep(.55,1.,length(q)/(s*.9));
    c=mix(c,mix(st,sv,t.z)*(1.-.35*sp),a*A.w);
    c=mix(c,mix(st,sv,t.w)*(1.-.35*sp),b*A.w);
    vec2 sideV=vec2(-t.y,t.x)*.10;
    float oc=max(segmentAt(q,-t.xy*.24,-t.xy*.62+sideV,s*.035,s*.004),segmentAt(q,-t.xy*.24,-t.xy*.62-sideV,s*.035,s*.004));
    float te=max(segmentAt(q,t.xy*.34,-t.xy*.30,s*.085,s*.035),oc);
    c=mix(c,mix(st,sv,.45),te*A.w);
    c=mix(c,st*.14,segmentAt(q,t.xy*.36,t.xy*.47,s*.045,s*.008)*A.w);
  }
  return c;
}
// a fish in the air and the water it lifts; everything is near, so it comes before the surface and the sky
vec3 jump(vec3 c,vec3 d){
  if(uSplash[0].w<0.&&uSplash[1].w<0.)return c;
  vec2 p=vec2(atan(d.x,-d.z),asin(clamp(d.y,-1.,1.)));
  float brightness=uLife.z,day=uSky.x;
  vec3 lightV=mix(mix(vec3(.30,.40,.62),vec3(1.7,.82,.42),clamp(uSky.y*1.4,0.,1.)),vec3(2.7,3.0,3.2),day)*brightness;
  vec4 A=uJumpFish[0],B=uJumpFish[1];
  vec2 q=p-A.xy;
  // the surface at the place of the jump
  float surfaceMask=smoothstep(-uLife.x,uLife.x,p.y-uSplash[0].y);
  if(A.w>.01&&dot(q,q)<A.z*A.z*.5){
    float k=dot(B.xy,B.xy);
    vec2 n=vec2(-B.y,B.x)/sqrt(max(k,1e-12))*(B.x<0.?-1.:1.);
    float x=dot(q,B.xy)/max(k,1e-12)+.5,y=dot(q,n)/A.z+B.z*(x-.5)*(x-.5);
    float u=clamp((x-.13)/.87,0.,1.);
    float h=.098*pow(sin(3.14159*pow(u,.82)),.8);
    float visibleNow=marginB(h*A.z,abs(y)*A.z)*step(.13,x)*step(x,1.);
    // forked tail and dorsal fin
    float oc=x>=0.&&x<.2?clamp((mix(.125,.022,x/.2)-abs(y))*A.z/uLife.x+.5,0.,1.)*clamp((abs(y)-(.075-x*1.1))*A.z/uLife.x+.5,0.,1.):0.;
    float pl=x>.44&&x<.58?clamp((h+.028*(.58-x)/.14-abs(y-.0))*A.z/uLife.x+.5,0.,1.)*step(0.,y):0.;
    float v=max(visibleNow,max(oc,pl));
    float hr=smoothstep(-.035,.055,y);
    vec3 b=mix(lightV*vec3(.62,.66,.68),lightV*vec3(.07,.12,.15),hr);
    b+=lightV*.55*exp(-pow((y-.004)/.018,2.))*smoothstep(.2,.5,x);
    b*=1.-.75*smoothstep(.013,.007,length(vec2(x-.90,y-.018)));
    c=mix(c,b,v*surfaceMask*A.w);
  }
  for(int k=0;k<2;k++){
    vec4 S=uSplash[k];
    if(S.w<0.||S.w>1.3)continue;
    vec2 w=(p-S.xy)*S.z; // in lengths of the world
    float si=uRings[k].w,t=S.w;
    if(abs(w.x)>46.||w.y>34.||w.y<-3.)continue;
    // a low crown of foamy water
    float v=11.*si*sin(min(t*7.,1.57))*exp(-t*3.4),thickness=(3.+16.*t)*si+2.;
    float ko=smoothstep(1.,.35,abs(w.x)/thickness)*smoothstep(v*(.55+.7*sum2(vec2(w.x*.9+float(k)*9.,t*5.))),0.,w.y)*step(.05,v);
    c=mix(c,lightV*.8,ko*.55*exp(-t*2.6)*step(-.6,w.y));
    // drops fly along their own arc
    for(int j=0;j<18;j++){
      vec2 h=has22(vec2(float(j)*3.1+1.7,float(k)*11.3+uRings[k].x)),g=has22(vec2(float(j)*7.7,uRings[k].y));
      vec2 m=vec2((h.x-.5)*(5.+52.*t),(35.+105.*h.y)*t-340.*t*t)*si;
      if(m.y<0.)continue;
      float rr=(.16+.48*g.x*g.x)*si/S.z;
      c=mix(c,lightV*(.6+.6*g.y),marginB(rr,length(w-m)/S.z)*.85);
    }
  }
  return c;
}
vec3 skyAt(vec3 d,float reflection){
  float day=uSky.x,sunUp=uSky.y,morning=uSky.z,mr=uSky.w;
  float meF=uStormy.x,night=uStormy.y,lightning=uStormy.z,sunVis=uStormy.w;
  float golden=sunUp*(1.-day);
  float y=clamp(d.y,0.,1.);
  // colour of a clear sky: day, dawn/sunset, moon, new moon
  vec3 dayZenith=vec3(.05,.38,1.58),dayMiddle=vec3(.14,.68,1.68),dayHorizon=vec3(.58,1.02,1.56);
  vec3 duskZenith=mix(vec3(.06,.11,.40),vec3(.10,.18,.48),morning),
       duskMiddle=mix(vec3(.54,.24,.36),vec3(.58,.30,.48),morning),
       duskHorizon=mix(vec3(1.85,.60,.16),vec3(1.55,.68,.44),morning);
  vec3 nightZenith=mix(vec3(.003,.007,.020),vec3(.008,.019,.052),meF),
       nightMiddle=mix(vec3(.006,.012,.028),vec3(.015,.034,.076),meF),
       nightHorizon=mix(vec3(.012,.022,.042),vec3(.030,.058,.112),meF);
  vec3 zenith=mix(nightZenith,mix(duskZenith,dayZenith,day),sunUp);
  vec3 str=mix(nightMiddle,mix(duskMiddle,dayMiddle,day),sunUp);
  vec3 horizon=mix(nightHorizon,mix(duskHorizon,dayHorizon,day),sunUp);
  vec3 c=mix(horizon,str,smoothstep(.0,.22,y));
  c=mix(c,zenith,smoothstep(.12,.82,y));
  // overcast and storm shift the sky towards slate grey
  float overcastTone=pow(clamp(mr,0.,1.),1.25);
  float daySunPower=clamp(uRain,0.,1.);
  vec3 cloudDay=vec3(.38,.46,.56)*mix(1.,.46,daySunPower)*(.35+.65*day);
  vec3 cloudNight=mix(vec3(.010,.017,.030),vec3(.020,.034,.058),meF);
  vec3 cloudHorizon=mix(cloudNight,cloudDay,sunUp);
  c=mix(c,mix(cloudHorizon*1.12,cloudHorizon*.50,smoothstep(.0,.7,y)),overcastTone*.78);
  // scattering and the disc of the sun
  float sd=max(dot(d,uSunDir),0.);
  float beamSun=(1.-.90*pow(clamp(mr,0.,1.),1.4))*sunUp;
  if(sunUp>.01){
    vec3 sBar=mix(vec3(2.8,1.05,.32),vec3(1.6,1.45,1.25),day);
    vec3 zBar=mix(vec3(1.9,.62,.18),vec3(1.7,.82,.56),morning);
    c+=zBar*pow(max(sd,1e-6),4.)*(.28+1.15*golden)*beamSun*smoothstep(-.15,.08,uSunDir.y);
    c+=sBar*pow(max(sd,1e-6),28.)*(.45+1.4*golden)*beamSun*smoothstep(-.08,.05,uSunDir.y);
    if(sunVis>.01){
      float disc=smoothstep(.99935,.99972,dot(d,uSunDir));
      c+=mix(vec3(14.,5.5,1.8),vec3(18.,16.5,14.),day)*disc*sunVis*beamSun*smoothstep(-.01,.02,d.y);
    }
  }
  // stars in front of the clouds
  float starPower=night*(1.-.65*meF)*(1.-.94*overcastTone);
  if(reflection<.5)c+=stars(d,starPower);
  else if(starPower>.15)c+=stars(d,starPower*.35);
  // moon: a disc with lunar seas, a phase and a soft halo (muted when overcast)
  if(meF>.02&&uMoonDir.y>-.05){
    float md=dot(d,uMoonDir),beamMoon=1.-.88*pow(clamp(mr,0.,1.),1.2);
    c+=vec3(.07,.11,.19)*pow(max(md,1e-6),6.)*meF*(.35+.65*beamMoon);
    c+=vec3(.24,.31,.45)*pow(max(md,1e-6),48.)*meF*beamMoon;
    vec3 mR=normalize(cross(vec3(0.,1.,0.),uMoonDir)),mU=cross(uMoonDir,mR);
    vec2 mp=vec2(dot(d,mR),dot(d,mU))/.021;
    float mr2=dot(mp,mp);
    if(mr2<1.&&md>0.){
      float mz=sqrt(max(0.,1.-mr2));
      float moreM=fbm2(mp*2.6+vec2(1.7,2.3));
      float alb=mix(.74,1.06,smoothstep(.35,.68,moreM));
      // phase: uStormy.x=1 full moon, a smaller value reveals a crescent
      float moonPhase=smoothstep(-.18,.28,mp.x+(meF*2.-1.)*.95);
      float limbFade=smoothstep(1.,.84,sqrt(mr2));
      float brightness=alb*mix(.08,1.,moonPhase)*(.55+.45*mz)*limbFade*beamMoon*smoothstep(-.01,.02,d.y);
      c=mix(c,c+vec3(2.8,3.1,3.7)*brightness,limbFade);
    }
  }
  // clouds; right at the horizon they cannot be seen, so they are not computed there
  if(mr>.015&&d.y>.005){
    vec3 lightDir=sunUp>.1?uSunDir:uMoonDir;
    vec2 ob=cloudsAt(d,mr,lightDir);
    float obH=ob.x,obS=ob.y;
    vec3 cloudDarkDay=mix(vec3(.26,.38,.58),vec3(.13,.16,.22),daySunPower)*(.4+.6*day)+vec3(.20,.10,.18)*golden;
    vec3 cloudLitDay=mix(vec3(2.25,2.30,2.42),vec3(.44,.50,.58),daySunPower*overcastTone)*day+mix(vec3(2.4,.85,.32),vec3(2.0,.92,.66),morning)*golden;
    vec3 cloudDarkNight=mix(vec3(.004,.008,.016),vec3(.008,.015,.028),meF);
    vec3 cloudLitNight=mix(vec3(.018,.028,.048),vec3(.042,.064,.105),meF);
    vec3 cloudDark=mix(cloudDarkNight,cloudDarkDay,sunUp),cloudLit=mix(cloudLitNight,cloudLitDay,sunUp);
    // glow of the cloud edge around the sun / moon
    float rim=pow(max(dot(d,lightDir),1e-6),8.)*(1.-.35*obH);
    vec3 obB=mix(cloudDark,cloudLit,obS)+cloudLit*rim*(.48+1.1*golden);
    // distant lightning inside the clouds
    if(lightning>.005){
      float bz=exp(-pow((d.x-uFilm.w)*2.6,2.)-pow((d.y-.16)*4.8,2.));
      obB+=vec3(.35,.44,.68)*lightning*bz*(.55+1.1*obS);
    }
    c=mix(c,obB,clamp(obH*(1.+.25*overcastTone),0.,1.)*smoothstep(.0,.06,d.y));
  }
  // a fine haze on the horizon joins sea and sky into a perfectly straight line
  vec3 opBar=mix(horizon,cloudHorizon,overcastTone*.70);
  c=mix(c,opBar,exp(-y*20.)*(.22+.38*overcastTone));
  // refl: 0 direct view, 1 reflection on the waves, 2 only the sky colour without the island and birds
  if(reflection<1.5)c=atoll(c,d,opBar,reflection);
  if(reflection<.5)c=birds(c,vec2(atan(d.x,-d.z),asin(y)));
  return c;
}
vec3 rainAir(vec2 q,vec3 e,vec3 c){
  if(uRain<.01)return c;
  float des=clamp(uRain,0.,1.),wind=clamp(uWind,0.,1.);
  float sunUp=uSky.y,meF=uStormy.x,lightning=uStormy.z;
  float droplets=0.;
  for(int vr=0;vr<3;vr++){
    float sc=vr==0?24.:vr==1?42.:66.;
    float sk=.12+.24*wind;
    vec2 u=vec2(q.x+q.y*sk,q.y)*vec2(sc,sc*.14);
    u.y+=uT*(5.5+float(vr)*2.4+wind*2.5);
    vec2 id=floor(u),f=fract(u);
    float r=has2(id+float(vr)*47.3);
    float pr=step(1.-des*(vr==0?.18:vr==1?.24:.30),r);
    float xo=.18+.64*has2(id+vec2(13.1,float(vr)*9.7));
    float yo=.15+.70*has2(id+vec2(29.3,float(vr)*5.1));
    float dx=abs(f.x-xo),dy=abs(f.y-yo);
    float cr=smoothstep(.045,.006,dx)*smoothstep(.34,.02,dy)*pr;
    droplets+=cr*(vr==0?.55:vr==1?.38:.24);
  }
  vec3 bar=mix(mix(vec3(.08,.12,.19),vec3(.16,.22,.32),meF),vec3(.82,.88,.95),sunUp)+vec3(.30,.38,.58)*lightning;
  return c+bar*droplets*des*.34*smoothstep(-.6,.15,e.y);
}
// water on the lens after surfacing: first a continuous layer runs down the glass, then drops stay.
// Every drop is a small lens that turns the picture upside down; large ones break loose and run down, small ones dry in place.
// Returns the ray shift (xy), the glint (z) and the darkening of the edge (w)
void drop(vec2 d,float rr,float strength,inout vec4 v){
  float l=length(d)/rr;
  if(l>=1.)return;
  float m=smoothstep(1.,.86,l)*strength;
  vec2 n=d/rr;
  v.xy=mix(v.xy,-n*(.16+.30*l*l),m);
  v.z=mix(v.z,.75*smoothstep(.30,.05,length(n-vec2(-.34,.42)))+.22*smoothstep(.55,.95,l)*max(-n.y,0.),m);
  v.w=mix(v.w,.50*smoothstep(.55,1.,l)*(.55+.45*n.y),m);
}
vec4 filmDrops(vec2 q){
  if(uFilm.x<.002)return vec4(0.);
  float time=uFilm.y;
  vec2 rz=vec2(textureSize(uPa,0));
  vec2 u=vec2(q.x*rz.x/rz.y,q.y);
  vec4 v=vec4(0.);
  // tiny droplets and medium drops in a random grid
  for(int k=0;k<3;k++){
    float S=k==0?34.:k==1?17.:8.5;
    // a rotated grid, the centre anywhere in the cell and the four nearest cells: no regularity can be seen
    float uh=.6+1.1*float(k);
    vec2 g=mat2(cos(uh),sin(uh),-sin(uh),cos(uh))*u*S+float(k)*vec2(7.3,3.1);
    vec2 g0=floor(g-.5);
    for(int j=0;j<4;j++){
      vec2 id=g0+vec2(j&1,j>>1);
      vec2 h=has22(id+float(k)*31.7);
      float r=has2(id+11.3+float(k)*17.1);
      if(r<(k==0?.52:k==1?.66:.76))continue;
      float drying=1.3+4.*h.y; // when it dries
      float zb=1.-smoothstep(drying-1.1,drying,time);
      float rr=(.09+.27*fract(r*37.))*(.35+.65*zb)/S;
      vec2 d=g-id-vec2(h.x,fract(h.y*17.));
      d=mat2(cos(uh),-sin(uh),sin(uh),cos(uh))*d/S;
      d.x+=rr*.12*sin(d.y/rr*2.+r*40.);
      d.y*=.86;
      drop(d,rr,zb,v);
    }
  }
  // running drops: they hold for a while, then move on and leave a wet trail behind
  for(int k=0;k<2;k++){
    float S=k==0?7.:11.;
    float sl=floor(u.x*S+float(k)*.5);
    vec2 h=has22(vec2(sl,3.7+float(k)*9.1));
    float r=has2(vec2(sl,21.3+float(k)*5.));
    if(r<.36)continue;
    float t=max(0.,time-.25-h.x*1.7);
    float moves=t*(.16+.22*h.y)+.045*sin(t*4.3+h.x*20.);
    float hy=1.02-.55*h.x-max(moves,0.);
    float xs=(sl+.5-float(k)*.5+(h.y-.5)*.4+.10*sin(u.y*17.+h.x*30.)+.05*sin(u.y*41.))/S;
    vec2 d=vec2(u.x-xs,u.y-hy);
    float rr=(.016+.012*h.y)*smoothstep(0.,.25,t);
    if(rr<.002)continue;
    float above=1.02-.55*h.x-u.y;
    if(d.y>0.&&above>0.){
      float st=smoothstep(rr*.62,rr*.28,abs(d.x))*exp(-d.y*5.5);
      v.x=mix(v.x,-d.x/rr*.10,st);
      v.z+=st*.05;
      // leftover droplets in the trail
      float ry=fract(u.y*46.+h.x*9.)-.5;
      drop(vec2(d.x,ry/46.),rr*.30,step(.5,has2(vec2(floor(u.y*46.+h.x*9.),sl)))*exp(-d.y*3.5),v);
    }
    d.y*=d.y>0.?.62:1.;
    drop(d,rr,1.,v);
  }
  // a continuous layer of water that runs down right after surfacing
  float vl=.10*sum2(vec2(u.x*5.,time*1.2))+.05*sum2(vec2(u.x*17.,time*2.));
  float hr=1.12-time*1.15+vl;
  float under=smoothstep(hr+.012,hr-.03,q.y)*(1.-smoothstep(.9,1.5,time));
  if(under>.001){
    vec2 w=vec2(u.x*6.,u.y*2.4+time*3.2);
    vec2 gr=vec2(sum2(w+vec2(.12,0.))-sum2(w-vec2(.12,0.)),sum2(w+vec2(0.,.12))-sum2(w-vec2(0.,.12)));
    float limbFade=exp(-pow((q.y-hr)/.016,2.));
    v.xy=mix(v.xy,gr*.85+vec2(0.,-.16*limbFade),under);
    v.z=mix(v.z,.16*smoothstep(.12,.32,length(gr))+.55*limbFade,under);
    v.w=mix(v.w,.16,under);
  }
  float drowning=smoothstep(0.,.12,uFilm.x);
  return vec4(v.xy*drowning*uFilm.z,v.zw*drowning*(.4+.6*uFilm.z));
}
vec3 seaAbove(vec3 ro,vec3 e,vec3 cPod,vec3 p,float d,float z){
  float ey=min(e.y,-1e-4);
  float t0=max(0.,(HY-ro.y)/ey);
  vec2 s0=ro.xz+e.xz*t0;
  float hv=waveHeight(s0*.18)*smoothstep(180.,24.,t0);
  float t=max(0.,(HY+hv-ro.y)/ey);
  float dist=t+3.;
  vec3 s=ro+e*t;
  vec3 vl=waveAbove(s.xz,dist);
  vec2 g=vl.xy*(.38+.62*smoothstep(0.,.22,-e.y));
  float crest=vl.z;
  // rings after the jump and splash of the fish
  for(int k=0;k<2;k++){
    vec4 K=uRings[k];
    if(K.z<0.||K.z>4.)continue;
    vec2 o=s.xz-K.xy;
    float r=length(o),b=r-4.-34.*K.z;
    if(b>26.)continue;
    g+=o/(r+.5)*sin(b*.52)*exp(-b*b*.0075)*K.w*.34*exp(-K.z*.85)*smoothstep(4.,3.,K.z);
  }
  vec3 n=normalize(vec3(-g.x,1.,-g.y));
  vec3 V=-e;
  float nv0=dot(n,V);
  if(nv0<.02)n=normalize(n+V*(.02-nv0));
  float NoV=max(dot(n,V),.02);
  float F=.02+.98*pow(max(1.-NoV,1e-6),5.);
  vec3 ref=reflect(e,n);
  ref.y=max(ref.y,.008);
  vec3 mirrored=skyAt(normalize(ref),1.);
  // direct glitter of the sun and moon on the waves
  float day=uSky.x,sunUp=uSky.y,mr=uSky.w,meF=uStormy.x;
  float translucency=1.-.85*pow(clamp(mr,0.,1.),1.4);
  vec3 gloss=vec3(0.);
  if(sunUp>.02&&uSunDir.y>-.04){
    vec3 H1=normalize(V+uSunDir);
    float nh=max(dot(n,H1),0.);
    vec3 sunColor=mix(vec3(3.4,1.25,.36),vec3(2.4,2.2,1.9),day);
    gloss+=sunColor*(pow(max(nh,1e-6),260.)*2.4+pow(max(nh,1e-6),28.)*.22)*sunUp*translucency*smoothstep(-.04,.06,uSunDir.y);
  }
  if(meF>.02&&uMoonDir.y>-.03){
    vec3 H2=normalize(V+uMoonDir);
    float nh=max(dot(n,H2),0.);
    gloss+=vec3(.75,.92,1.25)*(pow(max(nh,1e-6),180.)*1.25+pow(max(nh,1e-6),22.)*.14)*meF*translucency*smoothstep(-.03,.05,uMoonDir.y);
  }
  // refraction into the deep and the reef dimly showing through under the surface
  vec3 lo=normalize(refract(e,n,.75));
  vec3 deepColor=mix(uDown*.85+uHorizon*.32,uHorizon*.95+uUpColor*.28,smoothstep(-.88,-.06,lo.y));
  // subsurface glow of thin wave crests
  float scatter=max(crest+.04,0.)*pow(max(dot(e,uSunDir)*.5+.5,1e-6),2.)*sunUp*translucency;
  deepColor+=vec3(.04,.34,.40)*uSl*.028*scatter*(1.-.45*mr);
  vec3 bottomPart=deepColor;
  if(z<.99999&&p.y<HY-2.&&d>dist){
    float dw=d-dist,waterDepth=max(0.,HY-p.y);
    vec3 waterTint=exp(-uSig*(dw*.014+waterDepth*.013));
    float borderV=smoothstep(55.6,50.5,p.y);
    float visibleNow=smoothstep(220.,28.,dw)*borderV*(1.-.45*uWind);
    bottomPart=mix(deepColor,cPod*.75*uWB,waterTint*visibleNow);
  }
  // fine lacy foam on sharp wave crests in strong wind and storm
  vec3 foam=vec3(0.);
  if(uWind>.38){
    float fn=fbm2(s.xz*.52+vec2(uT*.16,-uT*.10))*fbm2(s.xz*1.65+vec2(-uT*.22,uT*.14));
    float sharpHighlight=crest*.65+length(g)*.42;
    float pf=smoothstep(.45,.95,uWind)*smoothstep(.18,.44,sharpHighlight)*smoothstep(.16,.42,fn)*smoothstep(240.,20.,dist);
    vec3 pBar=mix(vec3(.07,.11,.17)*(1.+1.1*meF+2.0*uStormy.z),vec3(.78,.86,.92)*(.45+.55*day),sunUp);
    foam=pBar*pf*.85;
  }
  vec3 waterB=mix(bottomPart,mirrored,F)+gloss+foam;
  // aerial perspective towards the horizon blends smoothly into the sky colour at the horizon
  float haze=1.-exp(-dist*(.00055+.0013*uRain+.00065*mr));
  vec3 horizonBase=skyAt(normalize(vec3(e.x,.004,e.z)),2.);
  return mix(waterB,horizonBase,haze);
}
vec3 aboveImage(vec3 cPod,vec3 p,float d,float z,vec2 q){
  vec3 e=(p-uEye)/max(d,1e-4);
  float R_dom=3.;
  vec3 pd=uEye+e*R_dom;
  float surfaceYAt=HY+waveHeight(pd.xz);
  float fromSurface=pd.y-surfaceYAt;
  float men=.052+.024*uWind;
  vec3 under=cPod;
  if(fromSurface<men){
    // the reef reaches above the water: at the surface it dissolves into what is behind it, both the water and the surface
    float layoutState=z<.99999?smoothstep(HY-18.,HY-1.,p.y):1.;
    if(layoutState>0.){
      vec3 rear=z<.99999?water(e):under;
      if(e.y>.006){
        float ts=max(0.,(surfaceYAt-pd.y)/e.y)+R_dom;
        rear=mix(rear,surface(e,ts),smoothstep(.006,.048,e.y)*smoothstep(560.,180.,ts));
      }
      under=mix(under,rear,layoutState);
    }
    // rock that dissolves in the water near the surface does not block the rays (same as in pRays)
    float tp=min(mix(d,620.,smoothstep(HY-18.,HY-1.,p.y)),190.);
    vec2 rr=vec2(textureSize(uPa,0)),gg=q*rr-.5,ii=floor(gg),ff=gg-ii;
    vec3 aa=vec3(0.);
    float ww=1e-5;
    for(int k=0;k<4;k++){
      vec2 yy=vec2(k&1,k>>1);
      vec4 xx=texelFetch(uPa,clamp(ivec2(ii+yy),ivec2(0),ivec2(rr)-1),0);
      vec2 bb=mix(1.-ff,ff,yy);
      float vv=bb.x*bb.y*(1e-3+exp(-abs(xx.a-tp)/max(tp,1.)*16.));
      aa+=xx.rgb*vv;
      ww+=vv;
    }
    under+=aa/ww*smoothstep(0.,-.35,fromSurface);
  }
  vec3 above=vec3(0.);
  if(fromSurface>-men){
    vec3 ea=e;
    vec4 fk=vec4(0.);
    if(uFilm.x>.005){
      fk=filmDrops(q);
      vec3 vp=normalize(cross(e,vec3(0.,1.,0.)));
      vec3 na=cross(vp,e);
      ea=normalize(e+vp*fk.x+na*fk.y);
    }
    above=ea.y>=0.?skyAt(ea,0.):seaAbove(pd,ea,cPod,p,d,z);
    above=jump(above,ea);
    above=rainAir(q,ea,above);
    if(fk.z>.001)above+=skyAt(normalize(vec3(ea.x,max(ea.y,.12)+.18,ea.z)),2.)*fk.z*.8;
    above*=1.-fk.w;
    // cancels the underwater white balance shift (uWB) so that the day sky stays pure blue
    above/=max(uWB,vec3(.5));
  }
  if(fromSurface<=-men)return under;
  if(fromSurface>=men)return above;
  // a stable meniscus of the water line across the lens: a dark lower rim and a bright upper glint
  float k=smoothstep(-men,men,fromSurface);
  float band=exp(-pow(fromSurface/(men*.48),2.));
  float darkBand=exp(-pow((fromSurface+men*.38)/(men*.36),2.));
  float brightness=exp(-pow((fromSurface-men*.34)/(men*.32),2.));
  vec3 horizonGlow=skyAt(normalize(vec3(e.x,.14,e.z)),2.)/max(uWB,vec3(.5));
  vec3 resultVec=mix(under,above,k);
  return resultVec*(1.-.42*darkBand)+horizonGlow*(.30*brightness+.09*band);
}
`;

// the shader above the surface shares the whole reef computation with pFinal, but pFinal under water stays completely untouched
const ABOVE_FIN_T = (() => {
  const m = FIN_T.indexOf('void main(){'),
    a = FIN_T.indexOf('  {\n    vec3 e=(p-uEye)/d;'),
    b = FIN_T.indexOf('  c=film(');
  if (m < 0 || a < 0 || b < 0) throw Error('a hook is missing in FIN_T');
  return (
    FIN_T.slice(0, m) +
    ABOVE_GLSL +
    FIN_T.slice(m, a).replace('if(f<.999){', 'if(f<.999&&p.y<HY-1.5){') +
    '  c=aboveImage(c,p,d,z,q);\n' +
    FIN_T.slice(b)
  );
})();
const pAbove = prog(VQ, HL + WATER + SHADOW + SURFACE + FILM + ABOVE_FIN_T, 'above the surface');
AHEAD.push(pAbove);

// ---- submerging: the last layer over the whole picture and the fish. Foamy water and bubbles that shoot upwards
const pDive = prog(
  VQ,
  HL +
    WATER +
    FILM +
    `out vec4 o;
uniform vec2 uRes;
uniform vec3 uDive; // time since the crossing, strength, 1 = down under water
float haP(vec2 p){
  vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float noise2(vec2 p){
  vec2 i=floor(p),f=p-i;
  f=f*f*(3.-2.*f);
  return mix(mix(haP(i),haP(i+vec2(1.,0.)),f.x),mix(haP(i+vec2(0.,1.)),haP(i+vec2(1.,1.)),f.x),f.y);
}
void main(){
  vec2 q=gl_FragCoord.xy/uRes;
  vec2 u=vec2(q.x*uRes.x/uRes.y,q.y);
  float t=uDive.x;
  vec3 sv=surroundings(vec3(0.,1.,0.))*1.5+uSl*.07;
  // foamy water right after the impact
  vec2 w=u*vec2(5.,3.6)-vec2(0.,t*2.6);
  float n=noise2(w)*.55+noise2(w*2.3+7.)*.3+noise2(w*5.1+3.)*.15;
  float a=smoothstep(.30,.72,n+.42*exp(-t*3.2))*exp(-t*(uDive.z>.5?2.6:7.))*.85;
  vec3 c=sv*a;
  if(uDive.z>.5)for(int k=0;k<5;k++){
    float S=k==0?9.:k==1?15.:k==2?25.:k==3?40.:62.;
    float uh=.5+1.3*float(k),cu=cos(uh),su=sin(uh);
    vec2 x=u;
    x.y-=t*(2.2/S+.42)+t*t*.6/S;
    x+=.012*vec2(sin(x.y*21.+t*7.+float(k)*2.),sin(x.x*17.+float(k)));
    // a rotated grid, the centre anywhere in the cell and the four nearest cells: no regularity can be seen
    vec2 g=mat2(cu,su,-su,cu)*x*S+float(k)*vec2(5.7,2.9);
    vec2 g0=floor(g-.5);
    for(int j=0;j<4;j++){
      vec2 id=g0+vec2(j&1,j>>1);
      float r=haP(id+float(k)*13.7),h=haP(id+41.3);
      // they fly in clumps; the large ones disappear first
      float tuft=smoothstep(.36,.68,noise2(id/S*4.6+float(k)*3.3));
      float alive=step(r,.03+.62*tuft*(k==0?.4:1.))*(1.-smoothstep(.25+.8*h*(.5+.12*float(k)),.6+.9*h,t));
      if(alive<=.001)continue;
      float rr=.06+.30*h*h;
      vec2 d=(g-id-vec2(haP(id+3.1),haP(id+8.9)))/rr;
      d=mat2(cu,-su,su,cu)*d;
      d.y*=1.+.25*sin(t*11.+r*30.);
      float l=length(d);
      if(l>=1.)continue;
      // a bubble is transparent: mostly its edge shines and a small glint at the top
      float shortV=smoothstep(.55,.93,l)*smoothstep(1.,.95,l);
      float le=smoothstep(.34,.08,length(d-vec2(-.3,.42)));
      float b=(shortV*(.22+.38*max(d.y,0.))+le*.75+.10)*alive;
      c=c*(1.-b*.5)+sv*b;
      a=a+(1.-a)*b*.6;
    }
  }
  o=vec4(film(c/max(a,1e-3),q)*a,a)*uDive.y;
}`,
  'submerging',
);
AHEAD.push(pDive);

// warm-up of the WebGPU pipelines at start (without touching loading-screen.js)
{
  const noTask = () => {};
  noTask.recording = () => {
    const s0 = world(NOW_LIGHT),
      m0 = PICTURES[0],
      u = {
        ...s0,
        uIVP: IVP,
        uDepth: R.pd,
        uPa: R.p1,
        uZ0: m0.v0,
        uZ1: m0.v1,
        uVPa: VP,
        uHa: m0.d,
        uMk: m0.mk,
        uGa: m0.g1,
        uOa: EYE,
        uW0: m0.v0,
        uW1: m0.v1,
        uVPb: VP,
        uHb: m0.d,
        uMl: m0.mk,
        uGb: m0.g1,
        uOb: EYE,
        uA: NOW_LIGHT.S,
        uKA: NOW_LIGHT.uCaustics,
        uDet: T_DET,
        uPr: 0,
        uAl: 1,
        uZa: 0,
        uRain: 0,
        uWind: 0.2,
        ...aboveUniforms(),
      };
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.BLEND);
    post(null, W, Hh, pAbove, u);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    post(null, W, Hh, pAbove, u);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    post(null, W, Hh, pDive, { ...s0, uRes: [W, Hh], uDive: [0, 0, 1] });
    gl.disable(gl.BLEND);
  };
  SKINS_LATER.push(noTask);
}

// uniforms allocated in advance (no allocation in every frame)
const ABOVE_SUN = [0, 0.5, -0.86],
  ABOVE_MOON = [0, 0.2, -0.98],
  ABOVE_SKY = [1, 1, 0, 0.15],
  ABOVE_STORM = [0, 0, 0, 1],
  ABOVE_FILM = [0, 0, 1, 0],
  ABOVE_LIFE = [0.001, 1, 1, 0],
  ABOVE_BIRDS = new Float32Array(64),
  ABOVE_FISH = new Float32Array(8),
  ABOVE_SPLASHES = new Float32Array(8).fill(-1),
  ABOVE_RINGS = new Float32Array(8).fill(-1),
  ABOVE_U = {
    uSunDir: ABOVE_SUN,
    uMoonDir: ABOVE_MOON,
    uSky: ABOVE_SKY,
    uStormy: ABOVE_STORM,
    uFilm: ABOVE_FILM,
    uLife: ABOVE_LIFE,
    uBirds: ABOVE_BIRDS,
    uJumpFish: ABOVE_FISH,
    uSplash: ABOVE_SPLASHES,
    uRings: ABOVE_RINGS,
  };
const aboveSetV3 = (o, x, y, z) => {
  const l = Math.hypot(x, y, z) || 1;
  o[0] = x / l;
  o[1] = y / l;
  o[2] = z / l;
};
const aboveReduced = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

// ---------- life above the surface: terns and a jumping fish. Everything follows only from the time T, so it is the same in both engines
const aboveRoll = (a, b) => {
  const x = Math.sin(a * 127.1 + b * 311.7 + 7.3) * 43758.5453;
  return x - Math.floor(x);
};
// The terns circle tens of metres away, so a camera shift of a few centimetres cannot be seen on them.
// [distance, height, azimuth of the centre, radius of the circle, speed (m/s), wingspan] in metres
const ABOVE_TERNS = [
  [27, 4.3, -0.13, 6.5, 5.2, 0.86],
  [38, 5.2, 0.1, 9, -5.8, 0.84],
  [52, 5.6, 0.27, 12, 6.4, 0.88],
  [44, 9.4, -0.3, 11, -6.1, 0.84],
];
function aboveBirdsStep(t, count, calm) {
  for (let i = 0; i < ABOVE_TERNS.length; i++) {
    const [D, V, A, R, rate, sp] = ABOVE_TERNS[i],
      o = i * 16,
      cover = Math.max(0, Math.min(1, count - i));
    ABOVE_BIRDS[o + 3] = cover;
    if (!cover) continue;
    const w = rate / R,
      f = t * w + i * 2.4 + 0.35 * Math.sin(t * 0.13 + i),
      df = w + 0.0455 * Math.cos(t * 0.13 + i),
      az = A + 0.07 * Math.sin(t * 0.021 + i * 1.9),
      // position: x right, y up, z away from the viewer
      px = Math.sin(az) * D + Math.cos(f) * R,
      pz = Math.cos(az) * D + Math.sin(f) * R * 0.8,
      // a series of wing beats alternates with gliding; while gliding the bird sinks slightly
      flap = calm ? 0 : ss(-0.35, 0.3, Math.sin(t * (0.47 + 0.05 * i) + i * 2.1)),
      py = V + 0.9 * Math.sin(t * 0.31 + i * 1.3) + 0.5 * flap,
      // the wing goes down faster than up and the wrist is ahead of the tip
      fa = t * (17.5 + 1.3 * i),
      m1 = 0.17 + flap * 0.52 * Math.sin(fa),
      m2 = -0.1 + flap * 0.62 * Math.sin(fa - 0.95),
      vx = -Math.sin(f) * R * df,
      vz = Math.cos(f) * R * 0.8 * df,
      vl = Math.hypot(vx, vz) || 1,
      hx = vx / vl,
      hz = vz / vl,
      // bank into the turn; a negative direction of the circle turns to the other side
      na = Math.sign(df) * Math.min(0.6, (vl * Math.abs(df)) / 9.8),
      cn = Math.cos(na),
      sn = Math.sin(na),
      vz3 = Math.hypot(px, py, pz),
      leadPoint = Math.hypot(px, pz),
      // picture axes at the place of the bird
      ux = pz / leadPoint,
      uz = -px / leadPoint,
      wx = (-px * py) / leadPoint / vz3,
      wy = leadPoint / vz3,
      wz = (-pz * py) / leadPoint / vz3,
      averageOf = (x, y, z, k) => {
        ABOVE_BIRDS[k] = (x * ux + z * uz) / vz3;
        ABOVE_BIRDS[k + 1] = (x * wx + y * wy + z * wz) / vz3;
      };
    ABOVE_BIRDS[o] = Math.atan2(px, pz);
    ABOVE_BIRDS[o + 1] = Math.asin(py / vz3);
    ABOVE_BIRDS[o + 2] = (sp * 0.5) / vz3;
    for (let k = 0; k < 2; k++) {
      // the side of the bird (perpendicular to the flight) and the up direction, both banked into the turn
      const s = k ? 1 : -1,
        bx = s * hz * cn,
        by = -s * sn,
        bz = -s * hx * cn,
        nx = hz * sn,
        ny = cn,
        nz = -hx * sn,
        c1 = Math.cos(m1) * 0.21 * sp,
        s1 = Math.sin(m1) * 0.21 * sp,
        c2 = c1 + Math.cos(m1 + m2) * 0.29 * sp,
        s2 = s1 + Math.sin(m1 + m2) * 0.29 * sp,
        a1 = 0.085 * sp,
        a2 = -0.07 * sp,
        q = o + 4 + k * 4;
      averageOf(bx * c1 + nx * s1 + hx * a1, by * c1 + ny * s1, bz * c1 + nz * s1 + hz * a1, q);
      averageOf(bx * c2 + nx * s2 + hx * a2, by * c2 + ny * s2, bz * c2 + nz * s2 + hz * a2, q + 2);
      // from below the shaded underside of the wing is visible, the upper side only when banked towards the viewer or on a downstroke
      const kn = Math.cos(m1) * ny - Math.sin(m1) * by,
        kx = Math.cos(m1) * nx - Math.sin(m1) * bx,
        kz = Math.cos(m1) * nz - Math.sin(m1) * bz,
        facing = -(kx * px + kn * py + kz * pz) / vz3,
        sunDot = Math.abs(kx * ABOVE_SUN[0] + kn * ABOVE_SUN[1] - kz * ABOVE_SUN[2]);
      ABOVE_BIRDS[o + 14 + k] = 0.12 + 0.88 * ss(-0.12, 0.2, facing) * (0.45 + 0.55 * sunDot);
    }
    averageOf(hx * 0.42 * sp, 0, hz * 0.42 * sp, o + 12);
  }
}
// Fish jump: one in every 32 s segment, its moment, place and direction are given by the segment number
// Slightly less gravity than in reality: the jump takes half a second and the eye can follow it
const ABOVE_JUMP_SEGMENT = 32,
  ABOVE_GRAVITY = 680;
function aboveJump(t) {
  const n = Math.floor(t / ABOVE_JUMP_SEGMENT),
    az = -0.24 + 0.5 * aboveRoll(n, 2),
    D = 430 + 260 * aboveRoll(n, 3),
    vy = 150 + 45 * aboveRoll(n, 4),
    sm = (aboveRoll(n, 5) < 0.5 ? 0 : Math.PI) + (aboveRoll(n, 6) - 0.5) * 1.1,
    vh = 70 + 45 * aboveRoll(n, 7);
  return {
    t0: n * ABOVE_JUMP_SEGMENT + 5 + 20 * aboveRoll(n, 1),
    x: -4 + Math.sin(az) * D,
    z: 79 - Math.cos(az) * D,
    vx: Math.cos(sm) * vh,
    vz: Math.sin(sm) * vh,
    vy,
    len: 14 + 5 * aboveRoll(n, 8),
    flight: (2 * vy) / ABOVE_GRAVITY,
  };
}
function aboveJumpStep(t, may) {
  ABOVE_FISH[3] = 0;
  for (let k = 0; k < 2; k++) ABOVE_SPLASHES[k * 4 + 3] = ABOVE_RINGS[k * 4 + 2] = -1;
  if (!may) return;
  const s = aboveJump(t),
    v = t - s.t0;
  if (v < 0 || v > s.flight + 4) return;
  for (let k = 0; k < 2; k++) {
    const st = v - k * s.flight;
    if (st < 0 && k) break;
    const x = s.x + s.vx * s.flight * k,
      z = s.z + s.vz * s.flight * k,
      dx = x - EYE[0],
      dz = EYE[2] - z,
      leadPoint = Math.hypot(dx, dz);
    ABOVE_SPLASHES[k * 4] = Math.atan2(dx, dz);
    ABOVE_SPLASHES[k * 4 + 1] = Math.atan2(ABOVE_SURFACE_Y - EYE[1], leadPoint);
    ABOVE_SPLASHES[k * 4 + 2] = leadPoint;
    ABOVE_SPLASHES[k * 4 + 3] = st;
    ABOVE_RINGS[k * 4] = x;
    ABOVE_RINGS[k * 4 + 1] = z;
    ABOVE_RINGS[k * 4 + 2] = st;
    ABOVE_RINGS[k * 4 + 3] = k ? 1 : 0.6;
  }
  if (v > s.flight + 0.12) return;
  const px = s.x + s.vx * v - EYE[0],
    py = ABOVE_SURFACE_Y + s.vy * v - 0.5 * ABOVE_GRAVITY * v * v - EYE[1],
    pz = EYE[2] - s.z - s.vz * v,
    leadPoint = Math.hypot(px, pz),
    vz3 = Math.hypot(leadPoint, py),
    kl = s.vy - ABOVE_GRAVITY * v,
    r = Math.hypot(s.vx, kl, s.vz),
    // the head points along the path
    side = (s.vx * pz + s.vz * px) / leadPoint / r;
  ABOVE_FISH[0] = Math.atan2(px, pz);
  ABOVE_FISH[1] = Math.asin(py / vz3);
  ABOVE_FISH[2] = s.len / vz3;
  ABOVE_FISH[3] = 1;
  ABOVE_FISH[4] = (side * s.len) / vz3;
  ABOVE_FISH[5] = ((kl / r) * s.len) / vz3;
  ABOVE_FISH[6] = 0.26 * Math.sin(v * 23);
  ABOVE_FISH[7] = vz3;
}
function aboveLife(day, sunUp, mr, des, meF) {
  const calm = aboveReduced(),
    wind = Math.min(1, (WEATHER.wind || 0) / 50),
    unavailableT = Math.max(ss(0.15, 0.6, des), ss(0.6, 0.9, wind));
  ABOVE_LIFE[0] = (2 * TGY) / Math.max(1, Hh);
  // rain and fog hide the island, night only mutes the colours
  ABOVE_LIFE[1] = (1 - 0.8 * ss(0.1, 0.9, des)) * (1 - 0.25 * ss(0.6, 1, mr));
  ABOVE_LIFE[2] = Math.max(sunUp * (0.55 + 0.45 * day) * (1 - 0.4 * mr), 0.03 + 0.16 * meF);
  // four birds by day, two at dawn and sunset, none at night and in bad weather
  aboveBirdsStep(
    T * (calm ? 0.4 : 1),
    sunUp > 0.05 ? (2 + 2 * ss(0.1, 0.5, day)) * ss(0.05, 0.4, sunUp) * (1 - unavailableT) : 0,
    calm,
  );
  aboveJumpStep(T, !calm && unavailableT < 0.5);
}

// state of the sky from the sun, moon and weather (or a fixed preset #state=...)
function aboveUniforms() {
  const lightFixed = !(typeof FILM_PLACE != 'undefined' && FILM_PLACE) && (H.has('state') || SETTINGS.scene !== ''), // the film has its own sky even when the player has fixed the light
    cloudBase = WEATHER.clouds || 0,
    des = Math.min(1, (WEATHER.rain || 0) / 3);
  let day = 1,
    sunUp = 1,
    morning = 0,
    mr = cloudBase,
    meF = 0,
    sunAlt = 48,
    sunAz = -0.22,
    moonAlt = -30,
    moonAz = 0.22;
  if (lightFixed) {
    const kind = L.kind || LIGHT_STATES[idx]?.kind || 'noon';
    if (kind == 'overcast') {
      day = 0.72;
      sunUp = 1;
      mr = Math.max(cloudBase, 0.88);
      sunAlt = 42;
      sunAz = -0.18;
    } else if (kind == 'sunset') {
      day = 0;
      sunUp = 0.88;
      mr = Math.max(cloudBase, 0.28);
      sunAlt = 4.6;
      sunAz = -0.24;
    } else if (kind == 'moon') {
      day = 0;
      sunUp = 0;
      meF = 1;
      sunAlt = -25;
      moonAlt = 6.2;
      moonAz = 0.2;
    } else if (kind == 'new') {
      day = 0;
      sunUp = 0;
      meF = 0;
      sunAlt = -45;
      moonAlt = -30;
    }
  } else {
    const t = NOW(),
      s = sun(t),
      m = moon(t),
      sunUpP = ss(-9, -0.5, s.alt),
      vec = eveningLike(s);
    day = ss(1, 26, s.alt);
    sunUp = Math.max(sunUpP, vec);
    morning = s.h < 0 ? 1 : 0;
    sunAlt = vec > sunUpP ? -2 + 7.2 * vec : s.alt;
    sunAz = Math.max(-0.48, Math.min(0.48, -Math.sin(s.h) * 0.36));
    meF = m.phase * ss(-3, 8, m.alt);
    moonAlt = m.alt;
    moonAz = 0.22;
  }
  const sRad = Math.max(-25, Math.min(85, sunAlt)) * (Math.PI / 180),
    sC = Math.cos(sRad),
    sX = sunAz * sC,
    sY = Math.sin(sRad);
  aboveSetV3(ABOVE_SUN, sX, sY, -Math.sqrt(Math.max(0.01, 1 - sX * sX - sY * sY)));
  const mRad = Math.max(-35, Math.min(85, moonAlt)) * (Math.PI / 180),
    mC = Math.cos(mRad),
    mX = moonAz * mC,
    mY = Math.sin(mRad);
  aboveSetV3(ABOVE_MOON, mX, mY, -Math.sqrt(Math.max(0.01, 1 - mX * mX - mY * mY)));
  // lightning in the clouds (deterministic from the time T so that WebGL2 and WebGPU match)
  const storminess = des * ss(0.65, 0.95, mr),
    lightningNow =
      storminess > 0.05 ? Math.pow(Math.max(0, Math.sin(T * 0.73 + 0.4) * Math.sin(T * 1.91 + 0.2)), 14) : 0,
    lightning = storminess * (0.16 + 0.84 * lightningNow) * (aboveReduced() ? 0.2 : 1);
  ABOVE_SKY[0] = day;
  ABOVE_SKY[1] = sunUp;
  ABOVE_SKY[2] = morning;
  ABOVE_SKY[3] = mr;
  ABOVE_STORM[0] = meF;
  ABOVE_STORM[1] = 1 - sunUp;
  ABOVE_STORM[2] = lightning;
  ABOVE_STORM[3] = ss(-1.2, 1.5, sunAlt) * sunUp;
  ABOVE_FILM[0] = aboveFilmWet;
  ABOVE_FILM[1] = aboveFilmTime;
  ABOVE_FILM[2] = aboveReduced() ? 0.35 : 1;
  ABOVE_FILM[3] = 0.28 * Math.sin(Math.floor(T * 0.23) * 2.1 + 0.7);
  aboveLife(day, sunUp, mr, des, meF);
  return ABOVE_U;
}

// crossing the surface and a film of water running down the lens
const ABOVE_DRYING = 6; // after how many seconds the lens dries completely
let aboveDive = !(ABOVE_TEST && ABOVE_TEST.y > 0.1),
  aboveFilmWet = ABOVE_TEST ? ABOVE_TEST.film : 0,
  aboveFilmTime = ABOVE_TEST && ABOVE_TEST.film > 0 ? (1 - ABOVE_TEST.film) * ABOVE_DRYING : 0,
  aboveTransition = null; // { t, down }: splash over the picture
function aboveStep(dt) {
  if (!EYE) return null;
  const h = EYE[1] - ABOVE_SURFACE_Y;
  if (aboveTransition && !FIXED_TIME) {
    aboveTransition.t += dt;
    if (aboveTransition.t > 1.8) aboveTransition = null;
  }
  if (h < -0.2 && !aboveDive) {
    aboveTransition = { t: 0, downward: 1 };
    aboveSplash(0);
  }
  if (h < -8 && aboveFilmWet <= 0.005) {
    aboveDive = true;
    return null;
  }
  if (h <= 0.1) {
    if (h < -0.2) aboveDive = true;
    aboveFilmWet = 0;
    aboveFilmTime = 0;
  } else {
    if (aboveDive) {
      aboveDive = false;
      aboveFilmWet = 1;
      aboveFilmTime = 0;
      aboveTransition = { t: 0, downward: 0 };
      aboveSplash(1);
    } else if (aboveFilmWet > 0 && !FIXED_TIME) {
      aboveFilmTime += dt;
      aboveFilmWet = Math.max(0, 1 - aboveFilmTime / ABOVE_DRYING);
    }
  }
  return aboveUniforms();
}
// a film cut to the other side of the surface: the camera did not pass through it, so there is no splash or wet lens
function aboveCut() {
  if (!EYE) return;
  aboveDive = EYE[1] - ABOVE_SURFACE_Y <= 0.1;
  aboveFilmWet = aboveFilmTime = 0;
  aboveTransition = null;
}
// the last layer of the frame; drawn only for just under two seconds after the crossing
function aboveTransitionDraw(s) {
  if (!aboveTransition) return;
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  post(null, W, Hh, pDive, {
    ...s,
    uRes: [W, Hh],
    uDive: [
      aboveTransition.t,
      (aboveReduced() ? 0.35 : 1) * (1 - ss(1.4, 1.8, aboveTransition.t)),
      aboveTransition.downward,
    ],
  });
  gl.disable(gl.BLEND);
}
const aboveHideLife = () => !!(EYE && EYE[1] > ABOVE_SURFACE_Y + 0.5);

// ---------- sound in the air: wind, open sea, rain and crossing the surface (all computed)
let ABOVE_AUDIO = null,
  ABOVE_AUDIO_ACTIVE = false;
function aboveSoundCreate() {
  const { a, g } = AU,
    randomNumber = rng('surface'),
    sr = a.sampleRate;
  const sum = (s, pink) => {
    const b = a.createBuffer(2, sr * s, sr);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c),
        n = d.length,
        p = (sr * 0.4) | 0,
        x = new Float32Array(n + p);
      let l = 0;
      for (let i = 0; i < n + p; i++) {
        const w = randomNumber() * 2 - 1;
        l = pink ? (l + 0.06 * w) / 1.06 : w;
        x[i] = pink ? l * 2.2 : w * 0.32;
      }
      for (let i = 0; i < n; i++) d[i] = i < p ? x[i] * Math.sqrt(i / p) + x[n + i] * Math.sqrt(1 - i / p) : x[i];
    }
    const z = a.createBufferSource();
    z.buffer = b;
    z.loop = true;
    z.start();
    return z;
  };
  const fl = (t, fr, q = 0.7) => {
      const x = a.createBiquadFilter();
      x.type = t;
      x.frequency.value = fr;
      x.Q.value = q;
      return x;
    },
    gn = () => {
      const x = a.createGain();
      x.gain.value = 0;
      return x;
    };
  // open wind above the surface
  const windF = fl('bandpass', 620, 0.9),
    windG = gn();
  sum(9, true).connect(windF).connect(windG).connect(g);
  // broad noise of waves on the surface (brighter than the muted waves under water)
  const moF = fl('bandpass', 1100, 0.45),
    moG = gn();
  sum(7, true).connect(moF).connect(moG).connect(g);
  // open rain in the air
  const deF = fl('highpass', 1500, 0.5),
    deL = fl('lowpass', 7200, 0.5),
    deG = gn();
  sum(5, false).connect(deF).connect(deL).connect(deG).connect(g);
  ABOVE_AUDIO = { windF, windG, moF, moG, deG };
}
function aboveSplash(upward) {
  if (!soundRunning() || !voiceTarget || document.hidden) return;
  const { a, g } = AU,
    randomNumber = rng('surface'),
    t = a.currentTime,
    sr = a.sampleRate,
    len = upward ? 0.55 : 0.45,
    B = a.createBuffer(1, (sr * len) | 0, sr),
    d = B.getChannelData(0);
  for (let i = 0; i < d.length; i++) {
    const k = i / d.length;
    d[i] = (randomNumber() * 2 - 1) * Math.sin(Math.min(1, k * 6) * Math.PI * 0.5) * Math.exp(-k * 4.5);
  }
  const s = a.createBufferSource(),
    f = a.createBiquadFilter(),
    x = a.createGain();
  s.buffer = B;
  f.type = 'bandpass';
  f.Q.value = 0.8;
  f.frequency.setValueAtTime(upward ? 480 : 1800, t);
  f.frequency.exponentialRampToValueAtTime(upward ? 2100 : 340, t + len);
  x.gain.value = 0.28;
  s.connect(f).connect(x).connect(g);
  s.start(t);
}
function aboveSoundStep(dt) {
  if (!AU || !EYE) return;
  const above = ss(ABOVE_SURFACE_Y - 1.5, ABOVE_SURFACE_Y + 1.5, EYE[1]);
  if (above <= 0.001 && !ABOVE_AUDIO_ACTIVE) return;
  if (!ABOVE_AUDIO) aboveSoundCreate();
  ABOVE_AUDIO_ACTIVE = above > 0.001;
  const t = AU.a.currentTime,
    n = (p, v, c = 0.35) => p.setTargetAtTime(v, t, c),
    w = Math.min(1, (WEATHER.wind || 0) / 45),
    des = Math.min(1, (WEATHER.rain || 0) / 3),
    vl = 0.65 + 0.35 * Math.sin(T * 0.43) * Math.sin(T * 0.17 + 0.6),
    strength = above * (filmSound ? 3 : 1); // the film starts only with wind and waves, without music: they have to be heard from the first second
  // the muted underwater parts give way to open air
  n(AU.rumbleG.gain, 0.42 * (1 - above * 0.92), 0.3);
  n(AU.waveGain.gain, (0.16 + 0.5 * w) * vl * (1 - above * 0.88), 0.3);
  n(AU.deg.gain, Math.min(0.2, (WEATHER.rain || 0) * 0.09) * (1 - above * 0.85), 0.3);
  n(ABOVE_AUDIO.windF.frequency, 420 + 980 * w + 160 * Math.sin(T * 0.31), 0.4);
  n(ABOVE_AUDIO.windG.gain, strength * (0.08 + 0.42 * w), 0.35);
  n(ABOVE_AUDIO.moF.frequency, 900 + 700 * w, 0.4);
  n(ABOVE_AUDIO.moG.gain, strength * (0.16 + 0.36 * w) * vl, 0.35);
  n(ABOVE_AUDIO.deG.gain, above * 0.24 * des, 0.3);
  if (HU && HU.hf) n(HU.hf.frequency, 2600 + 6800 * above, 0.4);
}
