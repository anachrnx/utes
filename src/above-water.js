// ---------- pohled nad hladinu: moře shora, nebe, čára hladiny, kapky po vynoření a zvuk na vzduchu
const NAD_TEXTY = {
    cs: { nad: 'Nad hladinou' },
    en: { nad: 'Above the surface' },
  },
  nadT = () => NAD_TEXTY[typeof JAZYK == 'string' && NAD_TEXTY[JAZYK] ? JAZYK : 'cs'];
const NAD_HY = 74;
// zkušební parametr v adrese: #nad=vyska[,sklon[,film]] (vyska od HY=74, sklon ve stupních, film vody 0..1)
// volnou kameru řeší samostatný úkol (#52), hráčovy meze kamery v camera.js zůstávají beze změny
const NAD_TEST = (() => {
  if (!H.has('nad')) return null;
  const p = H.get('nad')
      .split(',')
      .map((x) => (x === '' ? NaN : +x)),
    y = Number.isFinite(p[0]) ? p[0] : 6,
    sk = Number.isFinite(p[1]) ? p[1] : y > 0.8 ? -4 : y < -0.5 ? 4 : 0,
    film = Number.isFinite(p[2]) ? Math.max(0, Math.min(1, p[2])) : 0;
  return { y, sk, film };
})();
if (NAD_TEST) {
  kam.y = kam.cy = NAHORE;
  const nadKam0 = kamera;
  kamera = (px = kam.x, py = kam.y) => {
    nadKam0(px, py);
    const a = cv.width / cv.height,
      f = a > 1.25 ? 0.5 : 2 * Math.atan((Math.tan(0.25) * 1.25) / a);
    TGY = Math.tan(f / 2);
    TGX = TGY * a;
    const dlaz = PRES[0] != 1 || PRES[1] != 1,
      y = dlaz ? Math.min(NAD_HY - 1, NAD_HY + NAD_TEST.y) : NAD_HY + NAD_TEST.y,
      sk = (dlaz ? Math.min(0, NAD_TEST.sk) - 3 : NAD_TEST.sk) * (Math.PI / 180),
      x0 = -4 + px * 17,
      x1 = -5.5 + px * 2.5;
    OKO = [x0, y, 79];
    const cil = [x1, y + Math.tan(sk) * 79, 0],
      v = pohled(OKO, cil),
      m = persp(f, a, NEAR, FAR);
    if (!dlaz && H.has('lupa')) {
      const [lx, ly, lk] = H.get('lupa').split(',').map(Number);
      for (const c of [0, 4, 8, 12]) {
        m[c] = (m[c] + lx * (c == 8 ? 1 : 0)) * lk;
        m[c + 1] = (m[c + 1] + ly * (c == 8 ? 1 : 0)) * lk;
      }
    }
    for (const c of [0, 4, 8, 12]) {
      m[c] *= PRES[0];
      m[c + 1] *= PRES[1];
    }
    VP = mul(m, v);
    IVP = inv(VP);
  };
}

const NAD_GLSL = `
uniform vec3 uSlSm,uMeSm;
uniform vec4 uNeb,uBou,uFilm;
uniform vec4 uZivot; // úhlová velikost bodu obrazu, viditelnost do dálky, světlo na rybě, rezerva
uniform vec4 uPt[16]; // čtyři rybáci po čtyřech: střed, dosah a krytí / levé křídlo / pravé křídlo / tělo a světlo na křídlech
uniform vec4 uRy[2]; // ryba ve skoku: střed, délka, krytí / směr těla, prohnutí, vzdálenost
uniform vec4 uSp[2],uKr[2]; // výskok a dopad: směr k místu, vzdálenost a stáří / místo na hladině, stáří a síla kruhů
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
// výška hladiny pro čáru na skle i jemnou paralaxu blízkých vln: plynulá a bez skoků
float vlnaVys(vec2 p){
  float t=uT,a=.13+.18*uVit,h=0.;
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
// sklon a výška vln při pohledu shora: iracionální směry i kmitočty, žádné opakování k obzoru
vec3 vlnaNad(vec2 p,float d){
  float t=uT,a=.082+.135*uVit;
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
  if(uDes>.01){
    for(int v=0;v<2;v++){
      vec2 q=p/(v==0?6.2:3.9)+float(v)*3.7,c=floor(q),e=fract(q)-.5;
      float r=has2(c+float(v)*19.3),k=t*1.25+r*7.,fz=fract(k);
      float jd=step(has2(c+vec2(floor(k)*.618,float(v)*7.1)),uDes*.82);
      vec2 o=(has22(c+vec2(floor(k)*.37,float(v)*5.3))-.5)*.34;
      e-=o;
      float l=length(e),R=fz*.34;
      g+=e/(l+.015)*sin((l-R)*44.)*exp(-pow((l-R)*13.,2.))*(1.-fz)*jd*.50*exp(-d*.008);
    }
  }
  return vec3(g,h*a);
}
vec2 oblaky(vec3 d,float mr,vec3 svSmer){
  float y=max(d.y,.004);
  vec2 uv=d.xz/(y+.16)*1.25+vec2(1.,.32)*uT*(.010+.032*uVit);
  float n1=fbm2(uv*1.15),n2=fbm2(uv*2.45+vec2(n1*.70,-n1*.50)+vec2(3.1,5.7));
  float t=n1*.62+n2*.38;
  float prah=mix(.65,.18,pow(clamp(mr,0.,1.),.72));
  float h=smoothstep(prah,prah+.26,t)*smoothstep(.0,.07,d.y);
  // směrové prosvětlení okrajů mraků směrem ke slunci nebo měsíci
  vec2 pos=svSmer.xz/(max(svSmer.y,.15)+.35)*.16;
  float nS=fbm2((uv+pos)*1.15)*.62+fbm2((uv+pos)*2.45+vec2(3.1,5.7))*.38;
  float sv=clamp(.52+(t-nS)*2.8,0.,1.);
  return vec2(h,sv);
}
vec3 hvezdy(vec3 d,float sil){
  if(sil<.01||d.y<.008)return vec3(0.);
  vec2 sph=vec2(atan(d.x,-d.z),asin(clamp(d.y,0.,1.)));
  vec3 c=vec3(0.);
  for(int vr=0;vr<2;vr++){
    float m=vr==0?170.:290.;
    vec2 g=sph*m,id=floor(g),f=fract(g)-.5;
    vec2 o=(has22(id+float(vr)*31.7)-.5)*.68;
    float l=length(f-o),r=has2(id+float(vr)*53.1+7.3);
    float j=step(vr==0?.982:.988,r);
    float br=pow(max((r-(vr==0?.982:.988))/(vr==0?.018:.012),1e-6),1.7);
    float mh=.82+.18*sin(uT*(1.4+r*2.8)+r*41.);
    vec3 bar=mix(vec3(.78,.88,1.15),vec3(1.12,.96,.80),has2(id+13.9));
    c+=bar*j*br*mh*exp(-l*l*(vr==0?42.:58.))*(vr==0?1.7:1.05);
  }
  // jemná Mléčná dráha za bezměsíčné noci
  float ml=exp(-pow((sph.y-.35-sph.x*.45)*2.6,2.))*fbm2(sph*3.2+vec2(4.,1.));
  c+=vec3(.018,.026,.048)*ml*smoothstep(.04,.35,d.y)*(1.-uBou.x);
  return c*sil*smoothstep(.008,.14,d.y);
}
// ---------- život nad hladinou. Atol je tak daleko, že záleží jen na směru pohledu
float okrajB(float w,float d){
  float b=uZivot.x;
  return clamp((max(w,b*.35)-d)/b+.5,0.,1.)*min(1.,.35+w/b);
}
// jak vysoko sahá porost: blízký ostrov vpravo, dva vzdálené nízké pruhy a další stranou, ať není prázdno ani po otočení
float ostrov(float a,float s,float k){
  float x=abs(a-s)/k;
  return x>=1.?0.:1.-pow(x,2.6);
}
vec2 atolTvar(float a){
  float bl=ostrov(a,.155,.082)+.8*ostrov(a,-1.02,.07),
    da=ostrov(a,-.015,.045)+.8*ostrov(a,.44,.1)+.9*ostrov(a,-.62,.09)+ostrov(a,.95,.12);
  return vec2(bl,da);
}
float palmy(vec2 p,vec2 t,float rada){
  // jedna řada palem: kmen a koruna z prohnutých listů
  float v=0.,B=.0082+.0021*rada;
  float g=p.x/B+rada*.37,g0=floor(g);
  for(int j=-1;j<2;j++){
    float id=g0+float(j);
    vec2 h=has22(vec2(id,3.3+rada*7.1)),h2=has22(vec2(id,17.9+rada*3.7));
    // palmy rostou v hloučcích, mezi nimi jsou mezery
    if(h2.y<.06+.8*smoothstep(.5,.2,sum2(vec2(id*.31+rada*4.,6.1))))continue;
    float x0=(id+.5+(h.x-.5)*.9-rada*.37)*B,ob=atolTvar(x0).x;
    if(ob<.25)continue;
    float vy=(.0050+.0085*h.y*h.y+.0016*h2.x)*(.45+.55*ob),nak=(h2.x-.45)*.0046,vel=.72+.5*fract(h.x*7.3);
    float s=clamp((p.y-.001)/(vy-.001),0.,1.);
    if(p.y<vy)v=max(v,okrajB(.00016+.00012*(1.-s),abs(p.x-x0-nak*s*s)));
    vec2 q=p-vec2(x0+nak,vy);
    if(dot(q,q)>3.6e-5)continue;
    for(int k=0;k<9;k++){
      float u=-.62+float(k)*.548+(fract(h.y*(5.+float(k)*2.7))-.5)*.5,L=(.0030+.0016*fract(h.y*(7.+float(k)*3.1)))*vel;
      vec2 sm=vec2(cos(u),sin(u));
      float w=clamp(dot(q,sm)/L,0.,1.);
      w=clamp(dot(q+vec2(0.,.0023*vel*w*w),sm)/L,0.,1.);
      vec2 m=sm*w*L-vec2(0.,.0023*vel*w*w);
      v=max(v,okrajB(.00052*vel*sin(3.14159*min(w*.8+.16,1.)),length(q-m)));
    }
  }
  return v;
}
vec3 atol(vec3 c,vec3 d,vec3 opar,float odr){
  if(d.y>.022||uZivot.y<.01)return c;
  vec2 p=vec2(atan(d.x,-d.z),d.y);
  vec2 t=atolTvar(p.x);
  if(t.x+t.y<=0.&&abs(p.x-.2)>.42)return c;
  float den=uNeb.x,sou=uNeb.y,meF=uBou.x,mr=clamp(uNeb.w,0.,1.);
  vec3 krov=mix(mix(vec3(.0022,.0042,.008),vec3(.006,.011,.02),meF),mix(vec3(.085,.045,.05),vec3(.065,.15,.075),den),sou);
  if(odr>.5){
    // v odrazu na vlnách zbude jen rozmazaný tmavší pruh pod ostrovem
    float k=t.x*smoothstep(.014,.001,p.y)*.5+t.y*smoothstep(.006,.0,p.y)*.22;
    return mix(c,mix(krov,opar,.3),k*uZivot.y);
  }
  // vzdálený nízký pruh, skoro rozpuštěný v oparu
  float hd=t.y*(.0021+.0011*sum2(vec2(p.x*230.,1.7))+.0009*sum2(vec2(p.x*760.,5.1)));
  float kd=smoothstep(uZivot.x*.6,-uZivot.x*.6,p.y-hd)*step(1e-5,t.y);
  c=mix(c,mix(krov,opar,.66),kd*.9*uZivot.y);
  // příboj na vnějším útesu: tenká bílá linka mezi ostrovy
  float pr=smoothstep(-.12,-.02,p.x)*smoothstep(.62,.48,p.x)*smoothstep(.35,.62,sum2(vec2(p.x*90.,uT*.22))),
    b=smoothstep(.0009+uZivot.x*.5,.0004,p.y);
  vec3 pena=mix(mix(vec3(.016,.024,.04),vec3(.06,.085,.13),meF),mix(vec3(1.5,.78,.42),vec3(1.7,1.75,1.8),den),sou)*(1.-.4*mr);
  c=mix(c,pena,b*pr*.5*uZivot.y);
  if(t.x<=0.)return c;
  // blízký ostrov: písek, křoví a nad ním palmy ve dvou řadách
  float hk=.0009*smoothstep(0.,.3,t.x)+t.x*(.0014+.0032*sum2(vec2(p.x*310.,2.9))+.0011*sum2(vec2(p.x*1100.,8.3)));
  float kk=smoothstep(uZivot.x*.6,-uZivot.x*.6,p.y-hk);
  float zad=palmy(p,t,1.),pred=palmy(p,t,0.);
  float list=.72+.55*sum2(p*vec2(1500.,2300.))*smoothstep(.0,.004,p.y);
  vec3 zel=krov*list;
  // slunce zezadu trochu prosvítí koruny
  zel+=krov*vec3(1.5,1.1,.6)*pow(max(dot(d,uSlSm),0.),6.)*sou*.5;
  c=mix(c,mix(zel*1.15,opar,.46),zad*uZivot.y);
  c=mix(c,mix(zel,opar,.30),max(pred,kk)*uZivot.y);
  float pis=smoothstep(.0011+.0004*sum2(vec2(p.x*140.,.3)),.0006,p.y)*smoothstep(.0,.12,t.x);
  vec3 pisek=mix(mix(vec3(.008,.011,.018),vec3(.03,.041,.06),meF),mix(vec3(.75,.36,.22),vec3(1.5,1.36,1.1),den),sou)*(1.-.45*mr);
  return mix(c,mix(pisek,opar,.25),pis*uZivot.y);
}
float usek(vec2 q,vec2 a,vec2 b,float r0,float r1){
  vec2 u=b-a;
  float t=clamp(dot(q-a,u)/max(dot(u,u),1e-12),0.,1.);
  return okrajB(mix(r0,r1,t),length(q-a-u*t));
}
vec3 ptaci(vec3 c,vec2 p){
  float den=uNeb.x,sou=uNeb.y;
  // bílý pták: osvětlená plocha, plocha ve stínu a černá čepička
  vec3 sv=mix(vec3(1.5,.72,.36),vec3(4.2,4.3,4.4),den)*(.25+.75*sou)*(1.-.35*clamp(uNeb.w,0.,1.)),
    st=mix(vec3(.30,.15,.15),vec3(.31,.42,.55),den)*(.25+.75*sou);
  for(int i=0;i<4;i++){
    vec4 A=uPt[i*4];
    vec2 q=p-A.xy;
    if(A.w<.01||dot(q,q)>A.z*A.z)continue;
    vec4 l=uPt[i*4+1],r=uPt[i*4+2],t=uPt[i*4+3];
    float s=A.z;
    vec2 ko=t.xy*.10;
    // dlouhá úzká křídla zalomená v zápěstí
    float a=max(usek(q,ko,l.xy,s*.125,s*.1),usek(q,l.xy,l.zw,s*.1,s*.006));
    float b=max(usek(q,ko,r.xy,s*.125,s*.1),usek(q,r.xy,r.zw,s*.1,s*.006));
    float sp=smoothstep(.55,1.,length(q)/(s*.9));
    c=mix(c,mix(st,sv,t.z)*(1.-.35*sp),a*A.w);
    c=mix(c,mix(st,sv,t.w)*(1.-.35*sp),b*A.w);
    vec2 bok=vec2(-t.y,t.x)*.10;
    float oc=max(usek(q,-t.xy*.24,-t.xy*.62+bok,s*.035,s*.004),usek(q,-t.xy*.24,-t.xy*.62-bok,s*.035,s*.004));
    float te=max(usek(q,t.xy*.34,-t.xy*.30,s*.085,s*.035),oc);
    c=mix(c,mix(st,sv,.45),te*A.w);
    c=mix(c,st*.14,usek(q,t.xy*.36,t.xy*.47,s*.045,s*.008)*A.w);
  }
  return c;
}
// ryba ve vzduchu a voda, kterou zvedne; vše blízko, proto až před hladinou i nebem
vec3 skok(vec3 c,vec3 d){
  if(uSp[0].w<0.&&uSp[1].w<0.)return c;
  vec2 p=vec2(atan(d.x,-d.z),asin(clamp(d.y,-1.,1.)));
  float jas=uZivot.z,den=uNeb.x;
  vec3 svetlo=mix(mix(vec3(.30,.40,.62),vec3(1.7,.82,.42),clamp(uNeb.y*1.4,0.,1.)),vec3(2.7,3.0,3.2),den)*jas;
  vec4 A=uRy[0],B=uRy[1];
  vec2 q=p-A.xy;
  // hladina v místě skoku
  float hla=smoothstep(-uZivot.x,uZivot.x,p.y-uSp[0].y);
  if(A.w>.01&&dot(q,q)<A.z*A.z*.5){
    float k=dot(B.xy,B.xy);
    vec2 n=vec2(-B.y,B.x)/sqrt(max(k,1e-12))*(B.x<0.?-1.:1.);
    float x=dot(q,B.xy)/max(k,1e-12)+.5,y=dot(q,n)/A.z+B.z*(x-.5)*(x-.5);
    float u=clamp((x-.13)/.87,0.,1.);
    float h=.098*pow(sin(3.14159*pow(u,.82)),.8);
    float vid=okrajB(h*A.z,abs(y)*A.z)*step(.13,x)*step(x,1.);
    // vykrojený ocas a hřbetní ploutev
    float oc=x>=0.&&x<.2?clamp((mix(.125,.022,x/.2)-abs(y))*A.z/uZivot.x+.5,0.,1.)*clamp((abs(y)-(.075-x*1.1))*A.z/uZivot.x+.5,0.,1.):0.;
    float pl=x>.44&&x<.58?clamp((h+.028*(.58-x)/.14-abs(y-.0))*A.z/uZivot.x+.5,0.,1.)*step(0.,y):0.;
    float v=max(vid,max(oc,pl));
    float hr=smoothstep(-.035,.055,y);
    vec3 b=mix(svetlo*vec3(.62,.66,.68),svetlo*vec3(.07,.12,.15),hr);
    b+=svetlo*.55*exp(-pow((y-.004)/.018,2.))*smoothstep(.2,.5,x);
    b*=1.-.75*smoothstep(.013,.007,length(vec2(x-.90,y-.018)));
    c=mix(c,b,v*hla*A.w);
  }
  for(int k=0;k<2;k++){
    vec4 S=uSp[k];
    if(S.w<0.||S.w>1.3)continue;
    vec2 w=(p-S.xy)*S.z; // v délkách světa
    float si=uKr[k].w,t=S.w;
    if(abs(w.x)>46.||w.y>34.||w.y<-3.)continue;
    // nízká koruna zpěněné vody
    float v=11.*si*sin(min(t*7.,1.57))*exp(-t*3.4),sir=(3.+16.*t)*si+2.;
    float ko=smoothstep(1.,.35,abs(w.x)/sir)*smoothstep(v*(.55+.7*sum2(vec2(w.x*.9+float(k)*9.,t*5.))),0.,w.y)*step(.05,v);
    c=mix(c,svetlo*.8,ko*.55*exp(-t*2.6)*step(-.6,w.y));
    // kapky letí vlastním obloukem
    for(int j=0;j<18;j++){
      vec2 h=has22(vec2(float(j)*3.1+1.7,float(k)*11.3+uKr[k].x)),g=has22(vec2(float(j)*7.7,uKr[k].y));
      vec2 m=vec2((h.x-.5)*(5.+52.*t),(35.+105.*h.y)*t-340.*t*t)*si;
      if(m.y<0.)continue;
      float rr=(.16+.48*g.x*g.x)*si/S.z;
      c=mix(c,svetlo*(.6+.6*g.y),okrajB(rr,length(w-m)/S.z)*.85);
    }
  }
  return c;
}
vec3 nebe(vec3 d,float odr){
  float den=uNeb.x,sou=uNeb.y,rano=uNeb.z,mr=uNeb.w;
  float meF=uBou.x,noc=uBou.y,blesk=uBou.z,slVid=uBou.w;
  float zlat=sou*(1.-den);
  float y=clamp(d.y,0.,1.);
  // barva jasného nebe: den, svítání/západ, měsíc, nov
  vec3 dZen=vec3(.05,.38,1.58),dStr=vec3(.14,.68,1.68),dHor=vec3(.58,1.02,1.56);
  vec3 zZen=mix(vec3(.06,.11,.40),vec3(.10,.18,.48),rano),
       zStr=mix(vec3(.54,.24,.36),vec3(.58,.30,.48),rano),
       zHor=mix(vec3(1.85,.60,.16),vec3(1.55,.68,.44),rano);
  vec3 nZen=mix(vec3(.003,.007,.020),vec3(.008,.019,.052),meF),
       nStr=mix(vec3(.006,.012,.028),vec3(.015,.034,.076),meF),
       nHor=mix(vec3(.012,.022,.042),vec3(.030,.058,.112),meF);
  vec3 zen=mix(nZen,mix(zZen,dZen,den),sou);
  vec3 str=mix(nStr,mix(zStr,dStr,den),sou);
  vec3 hor=mix(nHor,mix(zHor,dHor,den),sou);
  vec3 c=mix(hor,str,smoothstep(.0,.22,y));
  c=mix(c,zen,smoothstep(.12,.82,y));
  // zataženo a bouřka posunou tón oblohy k břidlicové šedi
  float ztm=pow(clamp(mr,0.,1.),1.25);
  float dSila=clamp(uDes,0.,1.);
  vec3 bDen=vec3(.38,.46,.56)*mix(1.,.46,dSila)*(.35+.65*den);
  vec3 bNoc=mix(vec3(.010,.017,.030),vec3(.020,.034,.058),meF);
  vec3 bHor=mix(bNoc,bDen,sou);
  c=mix(c,mix(bHor*1.12,bHor*.50,smoothstep(.0,.7,y)),ztm*.78);
  // rozptyl a kotouč slunce
  float sd=max(dot(d,uSlSm),0.);
  float pruSl=(1.-.90*pow(clamp(mr,0.,1.),1.4))*sou;
  if(sou>.01){
    vec3 sBar=mix(vec3(2.8,1.05,.32),vec3(1.6,1.45,1.25),den);
    vec3 zBar=mix(vec3(1.9,.62,.18),vec3(1.7,.82,.56),rano);
    c+=zBar*pow(max(sd,1e-6),4.)*(.28+1.15*zlat)*pruSl*smoothstep(-.15,.08,uSlSm.y);
    c+=sBar*pow(max(sd,1e-6),28.)*(.45+1.4*zlat)*pruSl*smoothstep(-.08,.05,uSlSm.y);
    if(slVid>.01){
      float kot=smoothstep(.99935,.99972,dot(d,uSlSm));
      c+=mix(vec3(14.,5.5,1.8),vec3(18.,16.5,14.),den)*kot*slVid*pruSl*smoothstep(-.01,.02,d.y);
    }
  }
  // hvězdy před mraky
  float hvSil=noc*(1.-.65*meF)*(1.-.94*ztm);
  if(odr<.5)c+=hvezdy(d,hvSil);
  else if(hvSil>.15)c+=hvezdy(d,hvSil*.35);
  // měsíc: kotouč s měsíčními moři, fází a jemným halem (při zataženu ztlumený)
  if(meF>.02&&uMeSm.y>-.05){
    float md=dot(d,uMeSm),pruMe=1.-.88*pow(clamp(mr,0.,1.),1.2);
    c+=vec3(.07,.11,.19)*pow(max(md,1e-6),6.)*meF*(.35+.65*pruMe);
    c+=vec3(.24,.31,.45)*pow(max(md,1e-6),48.)*meF*pruMe;
    vec3 mR=normalize(cross(vec3(0.,1.,0.),uMeSm)),mU=cross(uMeSm,mR);
    vec2 mp=vec2(dot(d,mR),dot(d,mU))/.021;
    float mr2=dot(mp,mp);
    if(mr2<1.&&md>0.){
      float mz=sqrt(max(0.,1.-mr2));
      float moreM=fbm2(mp*2.6+vec2(1.7,2.3));
      float alb=mix(.74,1.06,smoothstep(.35,.68,moreM));
      // fáze: uBou.x=1 úplněk, menší hodnota odhaluje srpek
      float faz=smoothstep(-.18,.28,mp.x+(meF*2.-1.)*.95);
      float okr=smoothstep(1.,.84,sqrt(mr2));
      float jas=alb*mix(.08,1.,faz)*(.55+.45*mz)*okr*pruMe*smoothstep(-.01,.02,d.y);
      c=mix(c,c+vec3(2.8,3.1,3.7)*jas,okr);
    }
  }
  // mraky; těsně u obzoru vidět nejsou, tak se tam ani nepočítají
  if(mr>.015&&d.y>.005){
    vec3 svS=sou>.1?uSlSm:uMeSm;
    vec2 ob=oblaky(d,mr,svS);
    float obH=ob.x,obS=ob.y;
    vec3 obTmD=mix(vec3(.26,.38,.58),vec3(.13,.16,.22),dSila)*(.4+.6*den)+vec3(.20,.10,.18)*zlat;
    vec3 obSvD=mix(vec3(2.25,2.30,2.42),vec3(.44,.50,.58),dSila*ztm)*den+mix(vec3(2.4,.85,.32),vec3(2.0,.92,.66),rano)*zlat;
    vec3 obTmN=mix(vec3(.004,.008,.016),vec3(.008,.015,.028),meF);
    vec3 obSvN=mix(vec3(.018,.028,.048),vec3(.042,.064,.105),meF);
    vec3 obTm=mix(obTmN,obTmD,sou),obSv=mix(obSvN,obSvD,sou);
    // prosvětlení okraje mraku kolem slunce / měsíce
    float lem=pow(max(dot(d,svS),1e-6),8.)*(1.-.35*obH);
    vec3 obB=mix(obTm,obSv,obS)+obSv*lem*(.48+1.1*zlat);
    // vzdálený bouřkový záblesk uvnitř mraků
    if(blesk>.005){
      float bz=exp(-pow((d.x-uFilm.w)*2.6,2.)-pow((d.y-.16)*4.8,2.));
      obB+=vec3(.35,.44,.68)*blesk*bz*(.55+1.1*obS);
    }
    c=mix(c,obB,clamp(obH*(1.+.25*ztm),0.,1.)*smoothstep(.0,.06,d.y));
  }
  // jemný opar na obzoru sjednocuje moře a nebe do dokonale rovné linky
  vec3 opBar=mix(hor,bHor,ztm*.70);
  c=mix(c,opBar,exp(-y*20.)*(.22+.38*ztm));
  // odr: 0 přímý pohled, 1 odraz na vlnách, 2 jen barva oblohy bez ostrova a ptáků
  if(odr<1.5)c=atol(c,d,opBar,odr);
  if(odr<.5)c=ptaci(c,vec2(atan(d.x,-d.z),asin(y)));
  return c;
}
vec3 destVzduch(vec2 q,vec3 e,vec3 c){
  if(uDes<.01)return c;
  float des=clamp(uDes,0.,1.),vit=clamp(uVit,0.,1.);
  float sou=uNeb.y,meF=uBou.x,blesk=uBou.z;
  float kap=0.;
  for(int vr=0;vr<3;vr++){
    float sc=vr==0?24.:vr==1?42.:66.;
    float sk=.12+.24*vit;
    vec2 u=vec2(q.x+q.y*sk,q.y)*vec2(sc,sc*.14);
    u.y+=uT*(5.5+float(vr)*2.4+vit*2.5);
    vec2 id=floor(u),f=fract(u);
    float r=has2(id+float(vr)*47.3);
    float pr=step(1.-des*(vr==0?.18:vr==1?.24:.30),r);
    float xo=.18+.64*has2(id+vec2(13.1,float(vr)*9.7));
    float yo=.15+.70*has2(id+vec2(29.3,float(vr)*5.1));
    float dx=abs(f.x-xo),dy=abs(f.y-yo);
    float cr=smoothstep(.045,.006,dx)*smoothstep(.34,.02,dy)*pr;
    kap+=cr*(vr==0?.55:vr==1?.38:.24);
  }
  vec3 bar=mix(mix(vec3(.08,.12,.19),vec3(.16,.22,.32),meF),vec3(.82,.88,.95),sou)+vec3(.30,.38,.58)*blesk;
  return c+bar*kap*des*.34*smoothstep(-.6,.15,e.y);
}
// voda na objektivu po vynoření: nejdřív přes sklo steče souvislá vrstva, pak zůstanou kapky.
// Každá kapka je malá čočka, která obraz obrátí; velké se utrhnou a stékají, malé na místě oschnou.
// Vrací posun paprsku (xy), odlesk (z) a ztmavení okraje (w)
void kapka(vec2 d,float rr,float sil,inout vec4 v){
  float l=length(d)/rr;
  if(l>=1.)return;
  float m=smoothstep(1.,.86,l)*sil;
  vec2 n=d/rr;
  v.xy=mix(v.xy,-n*(.16+.30*l*l),m);
  v.z=mix(v.z,.75*smoothstep(.30,.05,length(n-vec2(-.34,.42)))+.22*smoothstep(.55,.95,l)*max(-n.y,0.),m);
  v.w=mix(v.w,.50*smoothstep(.55,1.,l)*(.55+.45*n.y),m);
}
vec4 filmKapky(vec2 q){
  if(uFilm.x<.002)return vec4(0.);
  float cas=uFilm.y;
  vec2 rz=vec2(textureSize(uPa,0));
  vec2 u=vec2(q.x*rz.x/rz.y,q.y);
  vec4 v=vec4(0.);
  // drobné kapičky a střední kapky v náhodné mřížce
  for(int k=0;k<3;k++){
    float S=k==0?34.:k==1?17.:8.5;
    // natočená mřížka, střed kdekoli v buňce a čtyři nejbližší buňky: pravidelnost není vidět
    float uh=.6+1.1*float(k);
    vec2 g=mat2(cos(uh),sin(uh),-sin(uh),cos(uh))*u*S+float(k)*vec2(7.3,3.1);
    vec2 g0=floor(g-.5);
    for(int j=0;j<4;j++){
      vec2 id=g0+vec2(j&1,j>>1);
      vec2 h=has22(id+float(k)*31.7);
      float r=has2(id+11.3+float(k)*17.1);
      if(r<(k==0?.52:k==1?.66:.76))continue;
      float sch=1.3+4.*h.y; // kdy oschne
      float zb=1.-smoothstep(sch-1.1,sch,cas);
      float rr=(.09+.27*fract(r*37.))*(.35+.65*zb)/S;
      vec2 d=g-id-vec2(h.x,fract(h.y*17.));
      d=mat2(cos(uh),-sin(uh),sin(uh),cos(uh))*d/S;
      d.x+=rr*.12*sin(d.y/rr*2.+r*40.);
      d.y*=.86;
      kapka(d,rr,zb,v);
    }
  }
  // stékající kapky: chvíli drží, pak popojedou a nechají za sebou mokrou stopu
  for(int k=0;k<2;k++){
    float S=k==0?7.:11.;
    float sl=floor(u.x*S+float(k)*.5);
    vec2 h=has22(vec2(sl,3.7+float(k)*9.1));
    float r=has2(vec2(sl,21.3+float(k)*5.));
    if(r<.36)continue;
    float t=max(0.,cas-.25-h.x*1.7);
    float jede=t*(.16+.22*h.y)+.045*sin(t*4.3+h.x*20.);
    float hy=1.02-.55*h.x-max(jede,0.);
    float xs=(sl+.5-float(k)*.5+(h.y-.5)*.4+.10*sin(u.y*17.+h.x*30.)+.05*sin(u.y*41.))/S;
    vec2 d=vec2(u.x-xs,u.y-hy);
    float rr=(.016+.012*h.y)*smoothstep(0.,.25,t);
    if(rr<.002)continue;
    float nad=1.02-.55*h.x-u.y;
    if(d.y>0.&&nad>0.){
      float st=smoothstep(rr*.62,rr*.28,abs(d.x))*exp(-d.y*5.5);
      v.x=mix(v.x,-d.x/rr*.10,st);
      v.z+=st*.05;
      // zbytkové kapičky ve stopě
      float ry=fract(u.y*46.+h.x*9.)-.5;
      kapka(vec2(d.x,ry/46.),rr*.30,step(.5,has2(vec2(floor(u.y*46.+h.x*9.),sl)))*exp(-d.y*3.5),v);
    }
    d.y*=d.y>0.?.62:1.;
    kapka(d,rr,1.,v);
  }
  // souvislá vrstva vody, která hned po vynoření odteče dolů
  float vl=.10*sum2(vec2(u.x*5.,cas*1.2))+.05*sum2(vec2(u.x*17.,cas*2.));
  float hr=1.12-cas*1.15+vl;
  float pod=smoothstep(hr+.012,hr-.03,q.y)*(1.-smoothstep(.9,1.5,cas));
  if(pod>.001){
    vec2 w=vec2(u.x*6.,u.y*2.4+cas*3.2);
    vec2 gr=vec2(sum2(w+vec2(.12,0.))-sum2(w-vec2(.12,0.)),sum2(w+vec2(0.,.12))-sum2(w-vec2(0.,.12)));
    float okr=exp(-pow((q.y-hr)/.016,2.));
    v.xy=mix(v.xy,gr*.85+vec2(0.,-.16*okr),pod);
    v.z=mix(v.z,.16*smoothstep(.12,.32,length(gr))+.55*okr,pod);
    v.w=mix(v.w,.16,pod);
  }
  float zan=smoothstep(0.,.12,uFilm.x);
  return vec4(v.xy*zan*uFilm.z,v.zw*zan*(.4+.6*uFilm.z));
}
vec3 moreNad(vec3 ro,vec3 e,vec3 cPod,vec3 p,float d,float z){
  float ey=min(e.y,-1e-4);
  float t0=max(0.,(HY-ro.y)/ey);
  vec2 s0=ro.xz+e.xz*t0;
  float hv=vlnaVys(s0*.18)*smoothstep(180.,24.,t0);
  float t=max(0.,(HY+hv-ro.y)/ey);
  float dist=t+3.;
  vec3 s=ro+e*t;
  vec3 vl=vlnaNad(s.xz,dist);
  vec2 g=vl.xy*(.38+.62*smoothstep(0.,.22,-e.y));
  float hreb=vl.z;
  // kruhy po výskoku a dopadu ryby
  for(int k=0;k<2;k++){
    vec4 K=uKr[k];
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
  vec3 odraz=nebe(normalize(ref),1.);
  // přímý třpyt slunce a měsíce na vlnách
  float den=uNeb.x,sou=uNeb.y,mr=uNeb.w,meF=uBou.x;
  float pru=1.-.85*pow(clamp(mr,0.,1.),1.4);
  vec3 lesk=vec3(0.);
  if(sou>.02&&uSlSm.y>-.04){
    vec3 H1=normalize(V+uSlSm);
    float nh=max(dot(n,H1),0.);
    vec3 slB=mix(vec3(3.4,1.25,.36),vec3(2.4,2.2,1.9),den);
    lesk+=slB*(pow(max(nh,1e-6),260.)*2.4+pow(max(nh,1e-6),28.)*.22)*sou*pru*smoothstep(-.04,.06,uSlSm.y);
  }
  if(meF>.02&&uMeSm.y>-.03){
    vec3 H2=normalize(V+uMeSm);
    float nh=max(dot(n,H2),0.);
    lesk+=vec3(.75,.92,1.25)*(pow(max(nh,1e-6),180.)*1.25+pow(max(nh,1e-6),22.)*.14)*meF*pru*smoothstep(-.03,.05,uMeSm.y);
  }
  // lom do hloubky a útes matně prosvítající pod hladinou
  vec3 lo=normalize(refract(e,n,.75));
  vec3 hlub=mix(uDol*.85+uHor*.32,uHor*.95+uNah*.28,smoothstep(-.88,-.06,lo.y));
  // podpovrchové prosvětlení tenkých hřebenů vln
  float prosv=max(hreb+.04,0.)*pow(max(dot(e,uSlSm)*.5+.5,1e-6),2.)*sou*pru;
  hlub+=vec3(.04,.34,.40)*uSl*.028*prosv*(1.-.45*mr);
  vec3 spodek=hlub;
  if(z<.99999&&p.y<HY-2.&&d>dist){
    float dw=d-dist,hloub=max(0.,HY-p.y);
    vec3 pruV=exp(-uSig*(dw*.014+hloub*.013));
    float kraj=smoothstep(55.6,50.5,p.y);
    float vid=smoothstep(220.,28.,dw)*kraj*(1.-.45*uVit);
    spodek=mix(hlub,cPod*.75*uWB,pruV*vid);
  }
  // jemná krajkovitá pěna na ostrých hřebenech vln za silného větru a bouřky
  vec3 pena=vec3(0.);
  if(uVit>.38){
    float fn=fbm2(s.xz*.52+vec2(uT*.16,-uT*.10))*fbm2(s.xz*1.65+vec2(-uT*.22,uT*.14));
    float ost=hreb*.65+length(g)*.42;
    float pf=smoothstep(.45,.95,uVit)*smoothstep(.18,.44,ost)*smoothstep(.16,.42,fn)*smoothstep(240.,20.,dist);
    vec3 pBar=mix(vec3(.07,.11,.17)*(1.+1.1*meF+2.0*uBou.z),vec3(.78,.86,.92)*(.45+.55*den),sou);
    pena=pBar*pf*.85;
  }
  vec3 vodaB=mix(spodek,odraz,F)+lesk+pena;
  // vzdušná perspektiva k obzoru plynule splyne s barvou nebe na horizontu
  float mlh=1.-exp(-dist*(.00055+.0013*uDes+.00065*mr));
  vec3 horB=nebe(normalize(vec3(e.x,.004,e.z)),2.);
  return mix(vodaB,horB,mlh);
}
vec3 nadObraz(vec3 cPod,vec3 p,float d,float z,vec2 q){
  vec3 e=(p-uOko)/max(d,1e-4);
  float R_dom=3.;
  vec3 pd=uOko+e*R_dom;
  float yHl=HY+vlnaVys(pd.xz);
  float sHl=pd.y-yHl;
  float men=.052+.024*uVit;
  vec3 pod=cPod;
  if(sHl<men){
    // útes sahá až nad vodu: u hladiny se rozplyne do toho, co je za ním, tedy do vody i hladiny
    float roz=z<.99999?smoothstep(HY-18.,HY-1.,p.y):1.;
    if(roz>0.){
      vec3 zad=z<.99999?voda(e):pod;
      if(e.y>.006){
        float ts=max(0.,(yHl-pd.y)/e.y)+R_dom;
        zad=mix(zad,hladina(e,ts),smoothstep(.006,.048,e.y)*smoothstep(560.,180.,ts));
      }
      pod=mix(pod,zad,roz);
    }
    // skála, která se u hladiny rozplývá ve vodě, paprsky nezakrývá (stejně jako v pPap)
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
    pod+=aa/ww*smoothstep(0.,-.35,sHl);
  }
  vec3 nad=vec3(0.);
  if(sHl>-men){
    vec3 ea=e;
    vec4 fk=vec4(0.);
    if(uFilm.x>.005){
      fk=filmKapky(q);
      vec3 vp=normalize(cross(e,vec3(0.,1.,0.)));
      vec3 na=cross(vp,e);
      ea=normalize(e+vp*fk.x+na*fk.y);
    }
    nad=ea.y>=0.?nebe(ea,0.):moreNad(pd,ea,cPod,p,d,z);
    nad=skok(nad,ea);
    nad=destVzduch(q,ea,nad);
    if(fk.z>.001)nad+=nebe(normalize(vec3(ea.x,max(ea.y,.12)+.18,ea.z)),2.)*fk.z*.8;
    nad*=1.-fk.w;
    // vyruší podvodní posun vyvážení bílé (uWB), aby denní obloha zůstala čistě modrá
    nad/=max(uWB,vec3(.5));
  }
  if(sHl<=-men)return pod;
  if(sHl>=men)return nad;
  // stabilní meniskus vodní čáry přes čočku: tmavý spodní lem a jasný horní odlesk
  float k=smoothstep(-men,men,sHl);
  float pas=exp(-pow(sHl/(men*.48),2.));
  float tmav=exp(-pow((sHl+men*.38)/(men*.36),2.));
  float jas=exp(-pow((sHl-men*.34)/(men*.32),2.));
  vec3 horSv=nebe(normalize(vec3(e.x,.14,e.z)),2.)/max(uWB,vec3(.5));
  vec3 vysl=mix(pod,nad,k);
  return vysl*(1.-.42*tmav)+horSv*(.30*jas+.09*pas);
}
`;

// shader nad hladinou sdílí s pFin celý výpočet útesu, ale pFin pod vodou zůstává zcela nedotčený
const NAD_FIN_T = (() => {
  const m = FIN_T.indexOf('void main(){'),
    a = FIN_T.indexOf('  {\n    vec3 e=(p-uOko)/d;'),
    b = FIN_T.indexOf('  c=film(');
  if (m < 0 || a < 0 || b < 0) throw Error('chybí háček v FIN_T');
  return (
    FIN_T.slice(0, m) +
    NAD_GLSL +
    FIN_T.slice(m, a).replace('if(f<.999){', 'if(f<.999&&p.y<HY-1.5){') +
    '  c=nadObraz(c,p,d,z,q);\n' +
    FIN_T.slice(b)
  );
})();
const pNad = prog(VQ, HL + VODA + STIN + HLADINA + FILM + NAD_FIN_T, 'nad hladinou');
PREDEM.push(pNad);

// ---- ponoření: poslední vrstva přes celý obraz i ryby. Zpěněná voda a bubliny, které vyletí vzhůru
const pPonor = prog(
  VQ,
  HL +
    VODA +
    FILM +
    `out vec4 o;
uniform vec2 uRoz;
uniform vec3 uPon; // čas od přechodu, síla, 1 = dolů pod vodu
float haP(vec2 p){
  vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float suP(vec2 p){
  vec2 i=floor(p),f=p-i;
  f=f*f*(3.-2.*f);
  return mix(mix(haP(i),haP(i+vec2(1.,0.)),f.x),mix(haP(i+vec2(0.,1.)),haP(i+vec2(1.,1.)),f.x),f.y);
}
void main(){
  vec2 q=gl_FragCoord.xy/uRoz;
  vec2 u=vec2(q.x*uRoz.x/uRoz.y,q.y);
  float t=uPon.x;
  vec3 sv=okoli(vec3(0.,1.,0.))*1.5+uSl*.07;
  // zpěněná voda těsně po dopadu
  vec2 w=u*vec2(5.,3.6)-vec2(0.,t*2.6);
  float n=suP(w)*.55+suP(w*2.3+7.)*.3+suP(w*5.1+3.)*.15;
  float a=smoothstep(.30,.72,n+.42*exp(-t*3.2))*exp(-t*(uPon.z>.5?2.6:7.))*.85;
  vec3 c=sv*a;
  if(uPon.z>.5)for(int k=0;k<5;k++){
    float S=k==0?9.:k==1?15.:k==2?25.:k==3?40.:62.;
    float uh=.5+1.3*float(k),cu=cos(uh),su=sin(uh);
    vec2 x=u;
    x.y-=t*(2.2/S+.42)+t*t*.6/S;
    x+=.012*vec2(sin(x.y*21.+t*7.+float(k)*2.),sin(x.x*17.+float(k)));
    // natočená mřížka, střed kdekoli v buňce a čtyři nejbližší buňky: pravidelnost není vidět
    vec2 g=mat2(cu,su,-su,cu)*x*S+float(k)*vec2(5.7,2.9);
    vec2 g0=floor(g-.5);
    for(int j=0;j<4;j++){
      vec2 id=g0+vec2(j&1,j>>1);
      float r=haP(id+float(k)*13.7),h=haP(id+41.3);
      // letí v chuchvalcích; velké zmizí první
      float chuch=smoothstep(.36,.68,suP(id/S*4.6+float(k)*3.3));
      float zije=step(r,.03+.62*chuch*(k==0?.4:1.))*(1.-smoothstep(.25+.8*h*(.5+.12*float(k)),.6+.9*h,t));
      if(zije<=.001)continue;
      float rr=.06+.30*h*h;
      vec2 d=(g-id-vec2(haP(id+3.1),haP(id+8.9)))/rr;
      d=mat2(cu,-su,su,cu)*d;
      d.y*=1.+.25*sin(t*11.+r*30.);
      float l=length(d);
      if(l>=1.)continue;
      // bublina je průhledná: svítí hlavně okraj a malý odlesk nahoře
      float kr=smoothstep(.55,.93,l)*smoothstep(1.,.95,l);
      float le=smoothstep(.34,.08,length(d-vec2(-.3,.42)));
      float b=(kr*(.22+.38*max(d.y,0.))+le*.75+.10)*zije;
      c=c*(1.-b*.5)+sv*b;
      a=a+(1.-a)*b*.6;
    }
  }
  o=vec4(film(c/max(a,1e-3),q)*a,a)*uPon.y;
}`,
  'ponoření',
);
PREDEM.push(pPonor);

// předehřátí WebGPU rour při startu (bez zásahu do loading-screen.js)
{
  const ukol = () => {};
  ukol.zaznam = () => {
    const s0 = svet(SVL),
      m0 = OBRAZY[0],
      u = {
        ...s0,
        uIVP: IVP,
        uHl: R.pd,
        uPa: R.p1,
        uZ0: m0.v0,
        uZ1: m0.v1,
        uVPa: VP,
        uHa: m0.d,
        uMk: m0.mk,
        uGa: m0.g1,
        uOa: OKO,
        uW0: m0.v0,
        uW1: m0.v1,
        uVPb: VP,
        uHb: m0.d,
        uMl: m0.mk,
        uGb: m0.g1,
        uOb: OKO,
        uA: SVL.S,
        uKA: SVL.uKau,
        uDet: T_DET,
        uPr: 0,
        uAl: 1,
        uZa: 0,
        uDes: 0,
        uVit: 0.2,
        ...nadUniformy(),
      };
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.BLEND);
    post(null, W, Hh, pNad, u);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    post(null, W, Hh, pNad, u);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    post(null, W, Hh, pPonor, { ...s0, uRoz: [W, Hh], uPon: [0, 0, 1] });
    gl.disable(gl.BLEND);
  };
  KUZE_POZDEJI.push(ukol);
}

// předem alokované uniformy (bez alokace v každém snímku)
const NAD_SL = [0, 0.5, -0.86],
  NAD_ME = [0, 0.2, -0.98],
  NAD_NEB = [1, 1, 0, 0.15],
  NAD_BOU = [0, 0, 0, 1],
  NAD_FILM = [0, 0, 1, 0],
  NAD_ZIVOT = [0.001, 1, 1, 0],
  NAD_PT = new Float32Array(64),
  NAD_RY = new Float32Array(8),
  NAD_SP = new Float32Array(8).fill(-1),
  NAD_KR = new Float32Array(8).fill(-1),
  NAD_U = {
    uSlSm: NAD_SL,
    uMeSm: NAD_ME,
    uNeb: NAD_NEB,
    uBou: NAD_BOU,
    uFilm: NAD_FILM,
    uZivot: NAD_ZIVOT,
    uPt: NAD_PT,
    uRy: NAD_RY,
    uSp: NAD_SP,
    uKr: NAD_KR,
  };
const nadSetV3 = (o, x, y, z) => {
  const l = Math.hypot(x, y, z) || 1;
  o[0] = x / l;
  o[1] = y / l;
  o[2] = z / l;
};
const nadRedukce = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

// ---------- život nad hladinou: rybáci a skok ryby. Vše plyne jen z času T, proto je v obou jádrech stejné
const nadHod = (a, b) => {
  const x = Math.sin(a * 127.1 + b * 311.7 + 7.3) * 43758.5453;
  return x - Math.floor(x);
};
// Rybáci krouží desítky metrů daleko, takže posun kamery o pár centimetrů na nich není poznat.
// [vzdálenost, výška, azimut středu, poloměr kruhu, rychlost (m/s), rozpětí] v metrech
const NAD_RYBACI = [
  [27, 4.3, -0.13, 6.5, 5.2, 0.86],
  [38, 5.2, 0.1, 9, -5.8, 0.84],
  [52, 5.6, 0.27, 12, 6.4, 0.88],
  [44, 9.4, -0.3, 11, -6.1, 0.84],
];
function nadPtaciKrok(t, pocet, klid) {
  for (let i = 0; i < NAD_RYBACI.length; i++) {
    const [D, V, A, R, rych, sp] = NAD_RYBACI[i],
      o = i * 16,
      kryt = Math.max(0, Math.min(1, pocet - i));
    NAD_PT[o + 3] = kryt;
    if (!kryt) continue;
    const w = rych / R,
      f = t * w + i * 2.4 + 0.35 * Math.sin(t * 0.13 + i),
      df = w + 0.0455 * Math.cos(t * 0.13 + i),
      az = A + 0.07 * Math.sin(t * 0.021 + i * 1.9),
      // poloha: x vpravo, y nahoru, z od pozorovatele
      px = Math.sin(az) * D + Math.cos(f) * R,
      pz = Math.cos(az) * D + Math.sin(f) * R * 0.8,
      // série úderů střídá klouzání; při klouzání pták mírně klesá
      ser = klid ? 0 : ss(-0.35, 0.3, Math.sin(t * (0.47 + 0.05 * i) + i * 2.1)),
      py = V + 0.9 * Math.sin(t * 0.31 + i * 1.3) + 0.5 * ser,
      // křídlo jde dolů rychleji než nahoru a zápěstí předbíhá špičku
      fa = t * (17.5 + 1.3 * i),
      m1 = 0.17 + ser * 0.52 * Math.sin(fa),
      m2 = -0.1 + ser * 0.62 * Math.sin(fa - 0.95),
      vx = -Math.sin(f) * R * df,
      vz = Math.cos(f) * R * 0.8 * df,
      vl = Math.hypot(vx, vz) || 1,
      hx = vx / vl,
      hz = vz / vl,
      // náklon do zatáčky; záporný směr kruhu točí na druhou stranu
      na = Math.sign(df) * Math.min(0.6, (vl * Math.abs(df)) / 9.8),
      cn = Math.cos(na),
      sn = Math.sin(na),
      vz3 = Math.hypot(px, py, pz),
      vod = Math.hypot(px, pz),
      // osy obrazu v místě ptáka
      ux = pz / vod,
      uz = -px / vod,
      wx = (-px * py) / vod / vz3,
      wy = vod / vz3,
      wz = (-pz * py) / vod / vz3,
      prum = (x, y, z, k) => {
        NAD_PT[k] = (x * ux + z * uz) / vz3;
        NAD_PT[k + 1] = (x * wx + y * wy + z * wz) / vz3;
      };
    NAD_PT[o] = Math.atan2(px, pz);
    NAD_PT[o + 1] = Math.asin(py / vz3);
    NAD_PT[o + 2] = (sp * 0.5) / vz3;
    for (let k = 0; k < 2; k++) {
      // bok ptáka (kolmo na let) a směr vzhůru, obojí nakloněné do zatáčky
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
      prum(bx * c1 + nx * s1 + hx * a1, by * c1 + ny * s1, bz * c1 + nz * s1 + hz * a1, q);
      prum(bx * c2 + nx * s2 + hx * a2, by * c2 + ny * s2, bz * c2 + nz * s2 + hz * a2, q + 2);
      // zdola je vidět zastíněný spodek křídla, líc jen při náklonu k pozorovateli nebo při úderu dolů
      const kn = Math.cos(m1) * ny - Math.sin(m1) * by,
        kx = Math.cos(m1) * nx - Math.sin(m1) * bx,
        kz = Math.cos(m1) * nz - Math.sin(m1) * bz,
        lic = -(kx * px + kn * py + kz * pz) / vz3,
        slu = Math.abs(kx * NAD_SL[0] + kn * NAD_SL[1] - kz * NAD_SL[2]);
      NAD_PT[o + 14 + k] = 0.12 + 0.88 * ss(-0.12, 0.2, lic) * (0.45 + 0.55 * slu);
    }
    prum(hx * 0.42 * sp, 0, hz * 0.42 * sp, o + 12);
  }
}
// Skok ryby: v každém úseku 32 s jeden, jeho okamžik, místo a směr určuje číslo úseku
// O něco menší tíha než skutečná: skok trvá půl vteřiny a oko ho stihne
const NAD_SKOK_USEK = 32,
  NAD_TIHA = 680;
function nadSkok(t) {
  const n = Math.floor(t / NAD_SKOK_USEK),
    az = -0.24 + 0.5 * nadHod(n, 2),
    D = 430 + 260 * nadHod(n, 3),
    vy = 150 + 45 * nadHod(n, 4),
    sm = (nadHod(n, 5) < 0.5 ? 0 : Math.PI) + (nadHod(n, 6) - 0.5) * 1.1,
    vh = 70 + 45 * nadHod(n, 7);
  return {
    t0: n * NAD_SKOK_USEK + 5 + 20 * nadHod(n, 1),
    x: -4 + Math.sin(az) * D,
    z: 79 - Math.cos(az) * D,
    vx: Math.cos(sm) * vh,
    vz: Math.sin(sm) * vh,
    vy,
    dl: 14 + 5 * nadHod(n, 8),
    let: (2 * vy) / NAD_TIHA,
  };
}
function nadSkokKrok(t, muze) {
  NAD_RY[3] = 0;
  for (let k = 0; k < 2; k++) NAD_SP[k * 4 + 3] = NAD_KR[k * 4 + 2] = -1;
  if (!muze) return;
  const s = nadSkok(t),
    v = t - s.t0;
  if (v < 0 || v > s.let + 4) return;
  for (let k = 0; k < 2; k++) {
    const st = v - k * s.let;
    if (st < 0 && k) break;
    const x = s.x + s.vx * s.let * k,
      z = s.z + s.vz * s.let * k,
      dx = x - OKO[0],
      dz = OKO[2] - z,
      vod = Math.hypot(dx, dz);
    NAD_SP[k * 4] = Math.atan2(dx, dz);
    NAD_SP[k * 4 + 1] = Math.atan2(NAD_HY - OKO[1], vod);
    NAD_SP[k * 4 + 2] = vod;
    NAD_SP[k * 4 + 3] = st;
    NAD_KR[k * 4] = x;
    NAD_KR[k * 4 + 1] = z;
    NAD_KR[k * 4 + 2] = st;
    NAD_KR[k * 4 + 3] = k ? 1 : 0.6;
  }
  if (v > s.let + 0.12) return;
  const px = s.x + s.vx * v - OKO[0],
    py = NAD_HY + s.vy * v - 0.5 * NAD_TIHA * v * v - OKO[1],
    pz = OKO[2] - s.z - s.vz * v,
    vod = Math.hypot(px, pz),
    vz3 = Math.hypot(vod, py),
    kl = s.vy - NAD_TIHA * v,
    r = Math.hypot(s.vx, kl, s.vz),
    // hlava míří po dráze
    bok = (s.vx * pz + s.vz * px) / vod / r;
  NAD_RY[0] = Math.atan2(px, pz);
  NAD_RY[1] = Math.asin(py / vz3);
  NAD_RY[2] = s.dl / vz3;
  NAD_RY[3] = 1;
  NAD_RY[4] = (bok * s.dl) / vz3;
  NAD_RY[5] = ((kl / r) * s.dl) / vz3;
  NAD_RY[6] = 0.26 * Math.sin(v * 23);
  NAD_RY[7] = vz3;
}
function nadZivot(den, sou, mr, des, meF) {
  const klid = nadRedukce(),
    vit = Math.min(1, (POC.vitr || 0) / 50),
    necas = Math.max(ss(0.15, 0.6, des), ss(0.6, 0.9, vit));
  NAD_ZIVOT[0] = (2 * TGY) / Math.max(1, Hh);
  // déšť a mlha schovají ostrov, noc jen ztlumí barvy
  NAD_ZIVOT[1] = (1 - 0.8 * ss(0.1, 0.9, des)) * (1 - 0.25 * ss(0.6, 1, mr));
  NAD_ZIVOT[2] = Math.max(sou * (0.55 + 0.45 * den) * (1 - 0.4 * mr), 0.03 + 0.16 * meF);
  // ve dne čtyři ptáci, při svítání a západu dva, v noci a v nečase žádný
  nadPtaciKrok(T * (klid ? 0.4 : 1), sou > 0.05 ? (2 + 2 * ss(0.1, 0.5, den)) * ss(0.05, 0.4, sou) * (1 - necas) : 0, klid);
  nadSkokKrok(T, !klid && necas < 0.5);
}

// stav oblohy ze slunce, měsíce a počasí (nebo pevného presetu #stav=...)
function nadUniformy() {
  const pev = !(typeof FILM_MISTO != 'undefined' && FILM_MISTO) && (H.has('stav') || NAS.scena !== ''), // film má vlastní oblohu, i když má hráč světlo zvolené napevno
    mrZakl = POC.mraky || 0,
    des = Math.min(1, (POC.dest || 0) / 3);
  let den = 1,
    sou = 1,
    rano = 0,
    mr = mrZakl,
    meF = 0,
    slAlt = 48,
    slAz = -0.22,
    meAlt = -30,
    meAz = 0.22;
  if (pev) {
    const jm = L.jm || STAVY[idx]?.jm || 'poledne';
    if (jm == 'zataženo') {
      den = 0.72;
      sou = 1;
      mr = Math.max(mrZakl, 0.88);
      slAlt = 42;
      slAz = -0.18;
    } else if (jm == 'západ') {
      den = 0;
      sou = 0.88;
      mr = Math.max(mrZakl, 0.28);
      slAlt = 4.6;
      slAz = -0.24;
    } else if (jm == 'měsíc') {
      den = 0;
      sou = 0;
      meF = 1;
      slAlt = -25;
      meAlt = 6.2;
      meAz = 0.2;
    } else if (jm == 'nov') {
      den = 0;
      sou = 0;
      meF = 0;
      slAlt = -45;
      meAlt = -30;
    }
  } else {
    const t = TED(),
      s = slunce(t),
      m = mesic(t),
      souP = ss(-9, -0.5, s.alt),
      vec = vecerni(s);
    den = ss(1, 26, s.alt);
    sou = Math.max(souP, vec);
    rano = s.h < 0 ? 1 : 0;
    slAlt = vec > souP ? -2 + 7.2 * vec : s.alt;
    slAz = Math.max(-0.48, Math.min(0.48, -Math.sin(s.h) * 0.36));
    meF = m.faze * ss(-3, 8, m.alt);
    meAlt = m.alt;
    meAz = 0.22;
  }
  const sRad = Math.max(-25, Math.min(85, slAlt)) * (Math.PI / 180),
    sC = Math.cos(sRad),
    sX = slAz * sC,
    sY = Math.sin(sRad);
  nadSetV3(NAD_SL, sX, sY, -Math.sqrt(Math.max(0.01, 1 - sX * sX - sY * sY)));
  const mRad = Math.max(-35, Math.min(85, meAlt)) * (Math.PI / 180),
    mC = Math.cos(mRad),
    mX = meAz * mC,
    mY = Math.sin(mRad);
  nadSetV3(NAD_ME, mX, mY, -Math.sqrt(Math.max(0.01, 1 - mX * mX - mY * mY)));
  // bouřkový záblesk v mracích (deterministický z času T pro shodu WebGL2 a WebGPU)
  const bour = des * ss(0.65, 0.95, mr),
    zabl = bour > 0.05 ? Math.pow(Math.max(0, Math.sin(T * 0.73 + 0.4) * Math.sin(T * 1.91 + 0.2)), 14) : 0,
    blesk = bour * (0.16 + 0.84 * zabl) * (nadRedukce() ? 0.2 : 1);
  NAD_NEB[0] = den;
  NAD_NEB[1] = sou;
  NAD_NEB[2] = rano;
  NAD_NEB[3] = mr;
  NAD_BOU[0] = meF;
  NAD_BOU[1] = 1 - sou;
  NAD_BOU[2] = blesk;
  NAD_BOU[3] = ss(-1.2, 1.5, slAlt) * sou;
  NAD_FILM[0] = nadFilmMokry;
  NAD_FILM[1] = nadFilmCas;
  NAD_FILM[2] = nadRedukce() ? 0.35 : 1;
  NAD_FILM[3] = 0.28 * Math.sin(Math.floor(T * 0.23) * 2.1 + 0.7);
  nadZivot(den, sou, mr, des, meF);
  return NAD_U;
}

// přechod přes hladinu a stékající film vody po čočce
const NAD_SCHNE = 6; // za kolik vteřin objektiv úplně oschne
let nadPonor = !(NAD_TEST && NAD_TEST.y > 0.1),
  nadFilmMokry = NAD_TEST ? NAD_TEST.film : 0,
  nadFilmCas = NAD_TEST && NAD_TEST.film > 0 ? (1 - NAD_TEST.film) * NAD_SCHNE : 0,
  nadPrechod = null; // { t, dolu }: šplouchnutí přes obraz
function nadKrok(dt) {
  if (!OKO) return null;
  const h = OKO[1] - NAD_HY;
  if (nadPrechod && !PEV) {
    nadPrechod.t += dt;
    if (nadPrechod.t > 1.8) nadPrechod = null;
  }
  if (h < -0.2 && !nadPonor) {
    nadPrechod = { t: 0, dolu: 1 };
    nadSplech(0);
  }
  if (h < -8 && nadFilmMokry <= 0.005) {
    nadPonor = true;
    return null;
  }
  if (h <= 0.1) {
    if (h < -0.2) nadPonor = true;
    nadFilmMokry = 0;
    nadFilmCas = 0;
  } else {
    if (nadPonor) {
      nadPonor = false;
      nadFilmMokry = 1;
      nadFilmCas = 0;
      nadPrechod = { t: 0, dolu: 0 };
      nadSplech(1);
    } else if (nadFilmMokry > 0 && !PEV) {
      nadFilmCas += dt;
      nadFilmMokry = Math.max(0, 1 - nadFilmCas / NAD_SCHNE);
    }
  }
  return nadUniformy();
}
// střih filmu na druhou stranu hladiny: kamera jí neproplula, tak není šplouchnutí ani mokrý objektiv
function nadStrih() {
  if (!OKO) return;
  nadPonor = OKO[1] - NAD_HY <= 0.1;
  nadFilmMokry = nadFilmCas = 0;
  nadPrechod = null;
}
// poslední vrstva snímku; kreslí se jen necelé dvě vteřiny po přechodu
function nadPrechodKresli(s) {
  if (!nadPrechod) return;
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  post(null, W, Hh, pPonor, {
    ...s,
    uRoz: [W, Hh],
    uPon: [nadPrechod.t, (nadRedukce() ? 0.35 : 1) * (1 - ss(1.4, 1.8, nadPrechod.t)), nadPrechod.dolu],
  });
  gl.disable(gl.BLEND);
}
const nadSkryjZivot = () => !!(OKO && OKO[1] > NAD_HY + 0.5);

// ---------- zvuk na vzduchu: vítr, otevřené moře, déšť a přechod přes hladinu (všechno počítané)
let AU_NAD = null,
  AU_NAD_AKT = false;
function nadZvukZaloz() {
  const { a, g } = AU,
    nahoda = rng('hladina'),
    sr = a.sampleRate;
  const sum = (s, ruzovy) => {
    const b = a.createBuffer(2, sr * s, sr);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c),
        n = d.length,
        p = (sr * 0.4) | 0,
        x = new Float32Array(n + p);
      let l = 0;
      for (let i = 0; i < n + p; i++) {
        const w = nahoda() * 2 - 1;
        l = ruzovy ? (l + 0.06 * w) / 1.06 : w;
        x[i] = ruzovy ? l * 2.2 : w * 0.32;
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
  // otevřený vítr nad hladinou
  const viF = fl('bandpass', 620, 0.9),
    viG = gn();
  sum(9, true).connect(viF).connect(viG).connect(g);
  // široký šum vln na hladině (jasnější než tlumené vlny pod vodou)
  const moF = fl('bandpass', 1100, 0.45),
    moG = gn();
  sum(7, true).connect(moF).connect(moG).connect(g);
  // otevřený déšť na vzduchu
  const deF = fl('highpass', 1500, 0.5),
    deL = fl('lowpass', 7200, 0.5),
    deG = gn();
  sum(5, false).connect(deF).connect(deL).connect(deG).connect(g);
  AU_NAD = { viF, viG, moF, moG, deG };
}
function nadSplech(nahoru) {
  if (!zvukBezi() || !hlasC || document.hidden) return;
  const { a, g } = AU,
    nahoda = rng('hladina'),
    t = a.currentTime,
    sr = a.sampleRate,
    dl = nahoru ? 0.55 : 0.45,
    B = a.createBuffer(1, (sr * dl) | 0, sr),
    d = B.getChannelData(0);
  for (let i = 0; i < d.length; i++) {
    const k = i / d.length;
    d[i] = (nahoda() * 2 - 1) * Math.sin(Math.min(1, k * 6) * Math.PI * 0.5) * Math.exp(-k * 4.5);
  }
  const s = a.createBufferSource(),
    f = a.createBiquadFilter(),
    x = a.createGain();
  s.buffer = B;
  f.type = 'bandpass';
  f.Q.value = 0.8;
  f.frequency.setValueAtTime(nahoru ? 480 : 1800, t);
  f.frequency.exponentialRampToValueAtTime(nahoru ? 2100 : 340, t + dl);
  x.gain.value = 0.28;
  s.connect(f).connect(x).connect(g);
  s.start(t);
}
function nadZvukKrok(dt) {
  if (!AU || !OKO) return;
  const nad = ss(NAD_HY - 1.5, NAD_HY + 1.5, OKO[1]);
  if (nad <= 0.001 && !AU_NAD_AKT) return;
  if (!AU_NAD) nadZvukZaloz();
  AU_NAD_AKT = nad > 0.001;
  const t = AU.a.currentTime,
    n = (p, v, c = 0.35) => p.setTargetAtTime(v, t, c),
    w = Math.min(1, (POC.vitr || 0) / 45),
    des = Math.min(1, (POC.dest || 0) / 3),
    vl = 0.65 + 0.35 * Math.sin(T * 0.43) * Math.sin(T * 0.17 + 0.6),
    sil = nad * (filmZvuk ? 3 : 1); // film začíná jen větrem a vlnami, bez hudby: musí být slyšet od první vteřiny
  // pod vodou tlumené složky ustoupí otevřenému vzduchu
  n(AU.hlg.gain, 0.42 * (1 - nad * 0.92), 0.3);
  n(AU.vlg.gain, (0.16 + 0.5 * w) * vl * (1 - nad * 0.88), 0.3);
  n(AU.deg.gain, Math.min(0.2, (POC.dest || 0) * 0.09) * (1 - nad * 0.85), 0.3);
  n(AU_NAD.viF.frequency, 420 + 980 * w + 160 * Math.sin(T * 0.31), 0.4);
  n(AU_NAD.viG.gain, sil * (0.08 + 0.42 * w), 0.35);
  n(AU_NAD.moF.frequency, 900 + 700 * w, 0.4);
  n(AU_NAD.moG.gain, sil * (0.16 + 0.36 * w) * vl, 0.35);
  n(AU_NAD.deG.gain, nad * 0.24 * des, 0.3);
  if (HU && HU.hf) n(HU.hf.frequency, 2600 + 6800 * nad, 0.4);
}
