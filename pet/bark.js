'use strict';
let soundCtx=null;
let barkNodes=[];
function stopBark(){
  for(const node of barkNodes){try{node.stop();}catch{}}
  barkNodes=[];
}
function bark(start,isCurrent){
  try{
    const ctx=soundCtx||(soundCtx=new AudioContext());
    ctx.resume().then(()=>{
      if(!isCurrent())return;
      const zero=ctx.currentTime-(performance.now()-start)/1000;
      for(const [delay,pitch] of [[.185,245],[.565,223]]){
        const t=zero+delay;
        if(t<ctx.currentTime)continue;
        const osc=ctx.createOscillator(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();
        const real=new Float32Array(13),imag=new Float32Array([0,1,.62,.48,.38,.31,.17,.19,.1,.09,.08,.05,.04]);
        osc.setPeriodicWave(ctx.createPeriodicWave(real,imag));
        osc.frequency.setValueAtTime(pitch*.86,t);osc.frequency.exponentialRampToValueAtTime(pitch*1.28,t+.035);
        osc.frequency.exponentialRampToValueAtTime(pitch*.59,t+.15);
        filter.type='bandpass';filter.Q.value=.78;filter.frequency.setValueAtTime(1050,t);
        filter.frequency.exponentialRampToValueAtTime(610,t+.15);
        gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(.31,t+.017);
        gain.gain.exponentialRampToValueAtTime(.0001,t+.17);
        osc.connect(filter).connect(gain).connect(ctx.destination);
        barkNodes.push(osc);osc.start(t);osc.stop(t+.18);
        osc.onended=()=>{osc.disconnect();filter.disconnect();gain.disconnect();barkNodes=barkNodes.filter(n=>n!==osc);};
      }
    }).catch(()=>{});
  }catch{}
}
