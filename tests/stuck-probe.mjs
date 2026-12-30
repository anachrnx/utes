// Measuring stuck fish, inserted into a running reef (tests/live-reef.mjs). tests/stuck-fish.mjs and scripts/find-repro.mjs use it.
export const PROBE_CODE = (sec) => `{
  INTRO=false;
  const dt=1/60, TOTAL=Math.round(${sec}*60), STEP=6, WIN=25, RING=31;
  const ACTIVE=new Set(['wandering','school','return','curiosity','flee','hunt','guarding']);
  const active=(F)=>{
    if(F.outside||F.leaving||F.caught||F.atHome||F.cleaned||F.client||F.rockAction||F.zr||F.knock||F.shelterSpot) return false;
    if((F.sleeps||0)>0.5) return false;
    if(HUNT && (HUNT.D===F || HUNT.K===F) && HUNT.phase && HUNT.phase!=='stalks') return false;
    return ACTIVE.has(F.needState.state);
  };
  const S2=new WeakMap(), episodes=[];
  let minFrom=99, fishCount=0;
  const close=(F,o)=>{
    if(o < F.len*0.45+1.6) return true;
    if(F.touchT!==undefined && T-F.touchT<0.6) return true;
    return false;
  };
  function sample(time){
    const all=[];
    for(const F of FISH) if(!F.outside&&!F.caught) all.push(F);
    for(const h of SCHOOLS) for(const F of h.F) if(!F.outside&&!F.caught) all.push(F);
    fishCount=Math.max(fishCount,all.length);
    for(const F of all){
      let st=S2.get(F);
      if(!st){ st={ring:new Float32Array(RING*7), n:0, ep:null}; S2.set(F,st); }
      const o=clearance(...F.p), act=active(F), clo=close(F,o);
      if(o<minFrom) minFrom=o;
      const slot=st.n%RING, off=slot*7;
      st.ring[off]=F.p[0]; st.ring[off+1]=F.p[1]; st.ring[off+2]=F.p[2];
      st.ring[off+3]=act?1:0; st.ring[off+4]=clo?1:0; st.ring[off+5]=o; st.ring[off+6]=F.rate;
      if(st.n>=WIN){
        const old=((st.n-WIN)%RING)*7,
          net=Math.hypot(F.p[0]-st.ring[old],F.p[1]-st.ring[old+1],F.p[2]-st.ring[old+2]);
        let actN=0, closeN=0;
        for(let k=0;k<=WIN;k++){
          const q=((st.n-k)%RING)*7;
          if(st.ring[q+3]>0.5) actN++;
          if(st.ring[q+4]>0.5) closeN++;
        }
        const stuck=act && clo && actN===WIN+1 && closeN>0 && net < 0.2*F.rate*2.5;
        if(stuck){
          if(!st.ep){
            st.ep={first:time,last:time,number:F.number,sp:F.n,state:F.needState.state,minNet:net,rate:F.rate,minFrom:o,schoolLines:F.school?1:0};
            episodes.push(st.ep);
          } else {
            st.ep.last=time;
            if(net<st.ep.minNet) st.ep.minNet=net;
            if(o<st.ep.minFrom) st.ep.minFrom=o;
            st.ep.state=F.needState.state;
          }
        } else if(st.ep && time-st.ep.last>0.25){
          st.ep=null;
        }
      }
      st.n++;
    }
  }
  for(let i=0;i<TOTAL;i++){
    T+=dt; TK+=dt; lifeStep(dt);
    if(i%STEP===0) sample(T);
  }
  for(const e of episodes) e.span=e.last-e.first+0.1;
  const summary=(E)=>{
    let time=0, span=0, maxC=0, maxS=0;
    const by={};
    for(const e of E){
      const full=e.last-e.first+2.5;
      time+=full; span+=e.span;
      if(full>maxC) maxC=full;
      if(e.span>maxS) maxS=e.span;
      const k=e.sp+'/'+e.state;
      if(!by[k]) by[k]={n:0,time:0,max:0};
      by[k].n++; by[k].time+=full; by[k].max=Math.max(by[k].max,full);
    }
    return {
      n:E.length, time:+time.toFixed(1), span:+span.toFixed(1), max:+maxC.toFixed(1), maxSpan:+maxS.toFixed(1), by,
      top:E.slice().sort((a,b)=>(b.last-b.first)-(a.last-a.first)).slice(0,5).map(e=>({
        sp:e.sp,state:e.state,number:e.number,from:+e.first.toFixed(1),dur:+(e.last-e.first+2.5).toFixed(1),span:+e.span.toFixed(1),
        minNet:+e.minNet.toFixed(2),rate:+e.rate.toFixed(1),minFrom:+e.minFrom.toFixed(1)
      }))
    };
  };
  window.OUT_DIR={
    all:summary(episodes),
    grouper:summary(episodes.filter((e)=>e.sp==='grouper')),
    minFrom:+minFrom.toFixed(2), fishCount
  };
}`;
