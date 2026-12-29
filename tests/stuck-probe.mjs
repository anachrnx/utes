// Měření zaseknutých ryb, které se vkládá do běžícího útesu (tests/live-reef.mjs). Používá ho tests/stuck-fish.mjs a scripts/find-repro.mjs.
export const KOD = (sec) => `{
  UVOD=false;
  const dt=1/60, TOTAL=Math.round(${sec}*60), KROK=6, WIN=25, RING=31;
  const AKT=new Set(['toulka','hejno','navrat','zvedavost','utek','lov','hajeni']);
  const aktivni=(F)=>{
    if(F.mimo||F.odch||F.chycen||F.doma||F.cist||F.klient||F.usk||F.zr||F.zas||F.ukr) return false;
    if((F.spi||0)>0.5) return false;
    if(LOV && (LOV.D===F || LOV.K===F) && LOV.faze && LOV.faze!=='plizi') return false;
    return AKT.has(F.po.stav);
  };
  const S2=new WeakMap(), epizody=[];
  let minOd=99, nRyby=0;
  const blizko=(F,o)=>{
    if(o < F.dl*0.45+1.6) return true;
    if(F.dotekT!==undefined && T-F.dotekT<0.6) return true;
    return false;
  };
  function vzorek(time){
    const vsechny=[];
    for(const F of RYBY) if(!F.mimo&&!F.chycen) vsechny.push(F);
    for(const h of HEJNA) for(const F of h.F) if(!F.mimo&&!F.chycen) vsechny.push(F);
    nRyby=Math.max(nRyby,vsechny.length);
    for(const F of vsechny){
      let st=S2.get(F);
      if(!st){ st={ring:new Float32Array(RING*7), n:0, ep:null}; S2.set(F,st); }
      const o=odstup(...F.p), act=aktivni(F), clo=blizko(F,o);
      if(o<minOd) minOd=o;
      const slot=st.n%RING, off=slot*7;
      st.ring[off]=F.p[0]; st.ring[off+1]=F.p[1]; st.ring[off+2]=F.p[2];
      st.ring[off+3]=act?1:0; st.ring[off+4]=clo?1:0; st.ring[off+5]=o; st.ring[off+6]=F.rych;
      if(st.n>=WIN){
        const old=((st.n-WIN)%RING)*7,
          net=Math.hypot(F.p[0]-st.ring[old],F.p[1]-st.ring[old+1],F.p[2]-st.ring[old+2]);
        let actN=0, cloN=0;
        for(let k=0;k<=WIN;k++){
          const q=((st.n-k)%RING)*7;
          if(st.ring[q+3]>0.5) actN++;
          if(st.ring[q+4]>0.5) cloN++;
        }
        const stuck=act && clo && actN===WIN+1 && cloN>0 && net < 0.2*F.rych*2.5;
        if(stuck){
          if(!st.ep){
            st.ep={first:time,last:time,cislo:F.cislo,sp:F.n,stav:F.po.stav,minNet:net,rych:F.rych,minOd:o,hej:F.hejno?1:0};
            epizody.push(st.ep);
          } else {
            st.ep.last=time;
            if(net<st.ep.minNet) st.ep.minNet=net;
            if(o<st.ep.minOd) st.ep.minOd=o;
            st.ep.stav=F.po.stav;
          }
        } else if(st.ep && time-st.ep.last>0.25){
          st.ep=null;
        }
      }
      st.n++;
    }
  }
  for(let i=0;i<TOTAL;i++){
    T+=dt; TK+=dt; krokZivota(dt);
    if(i%KROK===0) vzorek(T);
  }
  for(const e of epizody) e.span=e.last-e.first+0.1;
  const souhrn=(E)=>{
    let cas=0, span=0, maxC=0, maxS=0;
    const by={};
    for(const e of E){
      const plna=e.last-e.first+2.5;
      cas+=plna; span+=e.span;
      if(plna>maxC) maxC=plna;
      if(e.span>maxS) maxS=e.span;
      const k=e.sp+'/'+e.stav;
      if(!by[k]) by[k]={n:0,cas:0,max:0};
      by[k].n++; by[k].cas+=plna; by[k].max=Math.max(by[k].max,plna);
    }
    return {
      n:E.length, cas:+cas.toFixed(1), span:+span.toFixed(1), max:+maxC.toFixed(1), maxSpan:+maxS.toFixed(1), by,
      top:E.slice().sort((a,b)=>(b.last-b.first)-(a.last-a.first)).slice(0,5).map(e=>({
        sp:e.sp,stav:e.stav,cislo:e.cislo,od:+e.first.toFixed(1),dur:+(e.last-e.first+2.5).toFixed(1),span:+e.span.toFixed(1),
        minNet:+e.minNet.toFixed(2),rych:+e.rych.toFixed(1),minOd:+e.minOd.toFixed(1)
      }))
    };
  };
  window.VEN={
    vse:souhrn(epizody),
    kanic:souhrn(epizody.filter((e)=>e.sp==='kanic')),
    minOd:+minOd.toFixed(2), nRyby
  };
}`;
