'use strict';
const canvas=document.getElementById('body'),pet=new Puppet(canvas),api=window.desktop;
let prefs={auto:true,sound:false},mix=behavior([]).weights,down=null,dragging=false,interactive=true,singleTimer=0,lastClick=0,ambientTimer=0;
function resizeBackingCanvas(){
  const scale=Math.max(2,Math.min(8,canvas.clientWidth/W*window.devicePixelRatio));
  const width=Math.round(W*scale),height=Math.round(H*scale);
  if(canvas.width===width && canvas.height===height)return;
  canvas.width=width;canvas.height=height;
  pet.ctx.setTransform(width/W,0,0,height/H,0,0);
  pet.draw(performance.now());
}
new ResizeObserver(resizeBackingCanvas).observe(canvas);
let manualNap=false;
function play(action,automatic=false){
  stopBark();
  if(pet.play(action,start=>{if(action==='bark'&&prefs.sound)bark(start,()=>pet.action==='bark'&&pet.start===start&&prefs.sound);})===false){if(!automatic)api.napSetup();return;}
  manualNap=!automatic&&pet.action==='sleep';
  schedule();
}
function schedule(){clearTimeout(ambientTimer);if(!prefs.auto||manualNap)return;ambientTimer=setTimeout(()=>{const arr=Object.entries(mix).filter(([k])=>k!=='sleep'||pet.rig?.nap||pet.rig?.resting);let v=Math.random()*arr.reduce((s,a)=>s+a[1],0);let action=arr.find(z=>(v-=z[1])<=0)?.[0]||'wag';play(action,true);},14000+Math.random()*21000);}
async function apply(s){stopBark();prefs=s.settings;const p=s.profile,ph=p?.useStarter?null:p?.photos[p.avatar];mix=behavior(ph?p.photos:[]).weights;await pet.load(activeAppearance(p));manualNap=false;schedule();}
api.onEvent(data=>{if(data.type==='action')play(data.action);if(data.type==='settings'){prefs=data.settings;if(!prefs.sound)stopBark();schedule();}if(data.type==='profile')apply(data.state);});
function hover(active){if(active!==interactive){interactive=active;api.hover(active);}}
function overPet(e){const b=canvas.getBoundingClientRect(),x=Math.floor((e.clientX-b.left)*canvas.width/b.width),y=Math.floor((e.clientY-b.top)*canvas.height/b.height);if(x<0||y<0||x>=canvas.width||y>=canvas.height)return false;return pet.ctx.getImageData(x,y,1,1).data[3]>22;}
canvas.onpointermove=e=>{if(!down){hover(overPet(e));return;}if(!dragging&&Math.hypot(e.screenX-down.x,e.screenY-down.y)>4){dragging=true;clearTimeout(singleTimer);lastClick=0;}if(dragging)api.drag('move');};
canvas.onpointerdown=e=>{if(e.button!==0||!overPet(e))return;down={x:e.screenX,y:e.screenY};dragging=false;canvas.setPointerCapture(e.pointerId);api.drag('start');};
canvas.onpointerup=e=>{if(!down)return;api.drag('end');down=null;if(dragging){dragging=false;return;}const now=performance.now();if(lastClick&&now-lastClick<340){clearTimeout(singleTimer);lastClick=0;play('love');}else{lastClick=now;singleTimer=setTimeout(()=>play('alert'),340);}};
canvas.onpointercancel=()=>{if(down)api.drag('end');down=null;dragging=false;};canvas.oncontextmenu=e=>{e.preventDefault();api.menu();};
(async()=>{await apply(await api.state());runPuppet(pet);})();

// Forwarded Windows mouse moves continue to arrive when the pointer is in a transparent margin.
window.addEventListener('mousemove',e=>{if(!down)hover(overPet(e));});
