// ---------- ekosystém: světlo, počasí, živiny, plankton, řasy, korály, sasanka a ryby se drží navzájem
// Všechno se blíží k rovnováze a má dno, takže útes může zeslábnout, ale nic v něm neumře a vždy se vrátí.
const EKO0=()=>({z:.48,p:.40,r:Array(12).fill(.32),k:.90,s:.73,a:.96,h:1,kal:0,sp:[],zp:0,pe:1,kh:0,hl:0,oc:[],sn:[],st:[]});
// zp zpustlost, pe jak nedávno se někdo staral, kh hlína ve vodě, hl hlína na útesu; u každého korálu oc očištěno, sn sežráno hvězdicí, st zastíněno odpadem
const EKOP=['oc','sn','st'],rocni=()=>Math.cos((TED().getMonth()+TED().getDate()/30-7.5)/12*2*Math.PI); // 1 vrchol léta, -1 zima
let EKO=EKO0(),ekoRych=1;const e01=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),eS=(a,b,x)=>{x=e01((x-a)/(b-a));return x*x*(3-2*x)},ekoRas=e=>e.r.reduce((a,b)=>a+b,0)/e.r.length;
// z živiny, p plankton, r řasy po devatenácti centimetrech výšky, k korály, s sytost ryb, a sasanka, h kolik ryb se tu drží, kal zákal. Čas ve dnech, v={sv světlo, bour bouřka, klaun}
function ekoKrok(e,v,dny){for(let t=dny;t>1e-9;){const d=Math.min(t,.05);t-=d;const R=ekoRas(e),k=(c,x,r)=>c+(x-c)*(1-Math.exp(-r*d));
 {const de=v.des||0;e.kh=k(e.kh,de,de>e.kh?3:1.4);e.hl=e01(e.hl+d*(.9*e.kh*(1-e.hl)-.10*e.hl));if(e.hl<.03&&!e.kh)e.oc=[];else for(const i in e.oc)e.oc[i]=e01(e.oc[i]-d*1.2*e.kh);for(const i in e.sn)e.sn[i]=e01(e.sn[i]-d*.07*e.k);for(const i in e.st)e.st[i]=e01(e.st[i]+d*(i==v.stin?.09:-.25))}
 e.pe=k(e.pe,0,.30);e.zp=e01(e.zp+d*(e.pe<.06?1/30:e.pe>.2?-1/6:0));const RO=v.rok||0,zp=e.zp;
 e.kal=k(e.kal,v.bour,v.bour>e.kal?2.5:1.1);
 e.z=e01(e.z+d*(.070+.03*e.s+.24*v.bour-e.z*(.12+.25*R)));
 e.p=k(e.p,e01((.08+.95*e.z*(.4+.6*v.sv)+.22*v.bour-.08*e.h)*(1+.15*RO)+.35*zp),.6);
 for(let i=0;i<e.r.length;i++){const g=.50*(1-.035*i)*(.5+.5*v.sv)*(.35+1.1*e.z)*(1-.4*e.kal)*(1+.18*RO)*(1+1.2*zp);e.r[i]=e01(e.r[i]+d*(g*e.r[i]*(1-e.r[i])-e.r[i]*.215*e.h),.06,.97)}
 const kt=.25*(1-.5*zp)+.75*(.30+.70*v.sv)*(1-.85*eS(.45,.82,R))*(1-.45*e.kal)*(.62+.38*e.h)*(1-.6*zp)*(1-.40*e.hl*(1-e.oc.reduce((a,b)=>a+(b||0),0)/50))*(1-.22*eS(.6,.95,e.p));e.k=k(e.k,kt,kt>e.k?.24:.13);
 e.s=k(e.s,.10+.18*R+.08*e.p,.22);
 const ht=(.30+.70*eS(.30,.70,.35*e.k+.65*e.s))*(1-eS(.30,.90,zp));e.h=k(e.h,ht,ht>e.h?.55:.20);
 const at=.30+.70*(v.klaun?.40+.60*e.h:.35)*(.45+.55*e.k);e.a=k(e.a,at,.35);
 for(const q of e.sp)q[3]-=d*2.2;e.sp=e.sp.filter(q=>q[3]>.8)}return e}
const ekoPece=x=>{EKO.pe=e01(EKO.pe+x)},ekoSnez=()=>{EKO.s=e01(EKO.s+.055*(1-EKO.s))},ekoZbytek=()=>{EKO.z=e01(EKO.z+.014)};
// co je právě vidět na útesu: mění se jen po krocích, aby se hotový obraz překreslil a prolnul najednou
const ekoVid=()=>({r:new Float32Array(EKO.r),k:EKO.k,sp:new Float32Array(32).map((_,i)=>(EKO.sp[i>>2]||[0,0,0,0])[i&3]),n:EKO.sp.length,hl:EKO.hl,oc:[...EKO.oc],sn:[...EKO.sn],st:[...EKO.st]});let EKV=ekoVid(),ekoT=0,ekoUl=0;
const ekoNum=()=>EKO.h,ekoVstup=()=>{const b=Math.max(BOUR,POC.dest/6);return{sv:.92-.62*Math.pow(POC.mraky,1.4),bour:e01(BOUR),klaun:DNU>=6,des:e01((POC.dest-1.2)/2.5),rok:rocni(),stin:NEPO&&NEPO.st=='lezi'&&NEPO.typ!='hvezda'?NEPO.c:-1}};
// spasené místo na skále: bodlok tu ukousl řasy
function ekoPase(F){const q=[0,1,2].map(i=>F.p[i]+F.f[i]*F.dl),i=e01(Math.floor((56-q[1])/19),0,11);zvukJev('pase',q);EKO.r[i]=e01(EKO.r[i]-.006,.06,.97);EKO.s=e01(EKO.s+.012*(1-EKO.s));const b=EKO.sp.find(s=>Math.hypot(s[0]-q[0],s[1]-q[1],s[2]-q[2])<4);if(b)b[3]=Math.min(7,b[3]+.9);else{EKO.sp.push([...q,3.6+rn()*1.4]);if(EKO.sp.length>8)EKO.sp.shift()}}
const ekoHost=k=>{if(k=='zelva')for(let i=0;i<5;i++)EKO.r[i]=e01(EKO.r[i]-.10*EKO.r[i],.06,.97);else EKO.p=e01(EKO.p*.82)};
function ekoNacti(){if(NAHLED){if(H.has('pust')){ekoKrok(EKO,{sv:.8,bour:0,klaun:true},+H.get('pust'));EKV=ekoVid()}return}const o=ST.eko;if(o&&Array.isArray(o.r)&&o.r.length==12&&['z','p','k','s','a','h','kal'].every(q=>isFinite(o[q]))){EKO={...EKO0(),...o,...Object.fromEntries(EKOP.map(q=>[q,Array.isArray(o[q])?Array.from(o[q],x=>e01(+x||0)):[]])),...Object.fromEntries(['zp','kh','hl'].map(q=>[q,e01(+o[q]||0)])),pe:o.pe===undefined?1:e01(+o.pe||0),r:o.r.map(x=>e01(+x||0,.06,.97)),sp:(Array.isArray(o.sp)?o.sp:[]).filter(q=>q.length==4&&q.every(isFinite)).slice(0,8)};const d=e01((TED()-(ST.ekoT||0))/864e5,0,120);if(ST.ekoT)ekoKrok(EKO,{sv:.8,bour:0,klaun:ST.dny>=6,rok:rocni()},d)}EKV=ekoVid()}
const ekoUloz=()=>{if(NAHLED)return;const z=x=>+x.toFixed(4);ST.eko={...EKO,r:EKO.r.map(z),...Object.fromEntries(EKOP.map(q=>[q,Array.from(EKO[q],x=>z(x||0))])),sp:EKO.sp.map(q=>q.map(z))};ST.ekoT=+TED();ulozST()};addEventListener('pagehide',ekoUloz);document.addEventListener('visibilitychange',()=>{if(document.hidden)ekoUloz()});
function ekoTik(dt){ekoKrok(EKO,ekoVstup(),dt/86400*ekoRych);ekoUl+=dt;if(ekoUl>60){ekoUl=0;ekoUloz()}ekoT-=dt;if(ekoT>0||prace||pohyb||PROL)return;ekoT=2;const n=ekoVid();let m=Math.abs(n.k-EKV.k);for(let i=0;i<12;i++)m=Math.max(m,Math.abs(n.r[i]-EKV.r[i]));for(let i=0;i<32;i++)m=Math.max(m,Math.abs(n.sp[i]-EKV.sp[i])*((i&3)==3?.05:.012));for(let i=0;i<KOR.length;i++)m=Math.max(m,Math.abs((n.sn[i]||0)-(EKV.sn[i]||0))*.5,Math.abs((n.st[i]||0)-(EKV.st[i]||0))*.4);m=Math.max(m,Math.abs(n.hl-EKV.hl)*.6);if(m>.03){EKV=n;ekoT=ekoRych>1?1.2:8;zadej(Ld,ekoRych>1?1:3)}if((m>.03||ekoRych>1)&&!H.has('stav'))noveSvetlo(ekoRych>1?1.2:9)}
