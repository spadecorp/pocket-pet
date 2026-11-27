'use strict';
const $=id=>document.getElementById(id),preview=new Puppet($('pet'));
let photos=[],avatar=0,selected=0,busy=false,useStarter=true,lastAction='idle',manualName=false;
const bridge=window.desktop;
const note=s=>$('msg').textContent=s;
$('pet').addEventListener('reactionerror',event=>note(event.detail));
let desktopWidth=148, barkEnabled=false;
function displayWidth(width){
  desktopWidth=width;
  $('sizeSlide').value=width;
  if(document.activeElement!==$('sizeValue'))$('sizeValue').value=width;
}
bridge.onEvent(event=>{
  if(event.type==='focus-nap'){note('Add a photo of your pet lying down, then set its photo activity to Resting.');$('upload').focus();}
  if(event.type==='sound'){barkEnabled=event.enabled;if(!barkEnabled)stopBark();}
  if(event.type==='size')displayWidth(event.width);
  if(event.type==='focus-size'){$('sizeValue').focus();$('sizeValue').select();}
});
$('sizeSlide').oninput=event=>{
  const width=Number(event.target.value);
  $('sizeValue').value=width;
  bridge.resize(width).catch(error=>note(error.message));
};
$('sizeValue').onchange=async event=>{
  const input=event.target;
  if(!input.value || !input.validity.valid){
    input.value=desktopWidth;
    note('Choose a whole number from 64 to 800 pixels.');
    return;
  }
  try{await bridge.resize(Number(input.value));note('');}catch(error){note(error.message);}
};
$('sizeValue').onkeydown=event=>{if(event.key==='Enter')event.target.blur();};
const profile=()=>({...activeAppearance({photos,avatar,useStarter,style:$('style').value}),name:$('name').value.trim()||(useStarter?SAMPLE.name:'Buddy')});
function paintInfo(){
  const p=profile(),b=behavior(useStarter?[]:photos);$('title').textContent=p.name;$('identity').textContent=useStarter?'Default companion':'Your desktop companion';$('count').textContent=photos.length+' / 8';
  $('palette').replaceChildren();for(const rgb of b.palette.length?b.palette:[[239,230,214],[208,194,174],[165,146,122],[53,47,43]]){const sw=document.createElement('i');sw.style.background='rgb('+rgb.join(',')+')';$('palette').append(sw);}
  $('moods').textContent=b.moods.join(' · ');$('detail').hidden=!photos.length;$('refine').hidden=useStarter||!photos.length;$('useStarter').hidden=useStarter||!photos.length;
  $('photos').replaceChildren();photos.forEach((ph,i)=>{const bt=document.createElement('button');bt.className='photo'+(i===selected?' on':'');bt.title='Select photo '+(i+1);bt.setAttribute('aria-label',bt.title+(i===avatar&&!useStarter?', avatar':''));const im=new Image();im.src=ph.source;im.alt='';bt.append(im);if(i===avatar&&!useStarter){const sp=document.createElement('span');sp.textContent='AVATAR';bt.append(sp);}bt.onclick=()=>{selected=i;paintInfo();};$('photos').append(bt);});
  if(photos.length){const ph=photos[selected];$('role').textContent='Photo '+(selected+1)+(selected===avatar&&!useStarter?' · Avatar':' · Reference');$('cue').value=ph.cue;$('asAvatar').hidden=!useStarter&&selected===avatar;}
}
async function refresh(){paintInfo();try{await preview.load(profile());if(preview.action==='idle')play('idle');}catch(e){note(e.message);}}
function play(a){stopBark();if(preview.play(a,start=>{if(a==='bark'&&barkEnabled)bark(start,()=>preview.action==='bark'&&preview.start===start&&barkEnabled);})===false){note('For this pet, add a lying-down photo and set its photo activity to Resting.');$('upload').focus();return;}lastAction=preview.action;$('state').textContent=lastAction==='idle'?'Breathing':ACTIONS[lastAction][0];for(const b of $('actions').children){b.classList.toggle('on',b.dataset.action===lastAction);if(b.dataset.action==='sleep')b.textContent=lastAction==='sleep'?'Wake up':'Nap';}}
for(const [a,v] of Object.entries(ACTIONS)){if(a==='idle')continue;const b=document.createElement('button');b.textContent=v[0];b.dataset.action=a;b.onclick=()=>play(a);$('actions').append(b);}
for(const [k,v] of Object.entries(CUES))$('cue').add(new Option(v,k));
$('pet').onclick=()=>play('love');$('name').oninput=()=>{manualName=true;paintInfo();};$('style').onchange=refresh;
$('cue').onchange=()=>{photos[selected].cue=$('cue').value;refresh();};
$('asAvatar').onclick=()=>{avatar=selected;useStarter=false;refresh();};
$('useStarter').onclick=()=>{useStarter=true;$('style').value=SAMPLE.style;refresh();};
$('remove').onclick=()=>{photos.splice(selected,1);if(!photos.length)useStarter=true;if(selected<avatar)avatar--;else if(selected===avatar)avatar=0;selected=Math.min(selected,Math.max(0,photos.length-1));refresh();};
function setBusy(on){busy=on;$('launch').disabled=on;$('upload').disabled=on;$('refine').disabled=on;}
async function addFiles(list){
  if(busy)return;const files=Array.from(list),room=8-photos.length;if(!room){note('All eight slots are filled. Remove a photo to add another.');return;}
  setBusy(true);let errors=[],added=0;const start=photos.length;
  for(const file of files){if(photos.length===8)break;try{
    if(!/\.(jpe?g|png|webp)$/i.test(file.name)&&!['image/jpeg','image/png','image/webp'].includes(file.type))throw new Error('Use JPG, PNG or WebP.');
    const src=await decodeFile(file),cut=cutPhoto(src),desc=describePhoto(cut.canvas,cut.method);
    photos.push({source:src.toDataURL('image/png'),cut:cut.canvas.toDataURL('image/png'),desc,method:cut.method,cue:'auto',points:inferPoints(cut.canvas),tail:true});
    added++;
  }catch(e){errors.push(file.name+' — '+e.message);}}
  if(added&&!start){avatar=selected=0;useStarter=false;$('style').value='photo';if(!manualName)$('name').value='Buddy';}
  await refresh();note([files.length>room?'Eight-photo limit reached.':'',...errors,added&&!start&&photos[0].method==='Portrait crop'?'Using a portrait crop. Use Refine to trace around your pet.':''].filter(Boolean).join(' '));setBusy(false);
}
$('upload').onclick=()=>$('files').click();$('files').onchange=async e=>{await addFiles(e.target.files);e.target.value='';};
window.addEventListener('dragover',e=>{e.preventDefault();$('upload').classList.add('drag');});window.addEventListener('dragleave',()=>$('upload').classList.remove('drag'));window.addEventListener('drop',e=>{e.preventDefault();$('upload').classList.remove('drag');addFiles(e.dataTransfer.files);});
$('launch').onclick=async()=>{if(busy)return;setBusy(true);try{await bridge.launch({photos,avatar,useStarter,name:profile().name,style:profile().style});note('Your pet is on the desktop. Right-click it for actions.');}catch(e){note('Could not launch the companion. '+e.message);}finally{setBusy(false);}};
const hints={erase:'Brush over background you want to remove.',restore:'Brush to bring pixels back from the original photo.',outline:'Draw a closed outline around the pet. Release to keep the area inside.',nose:'Click the nose to place the head reactions.',base:'Click where the tail joins the body.',tip:'Click the end of the tail.'};
let mode='erase',work,original,points,stack=[],stroke=false,path=[],was;
const mask=$('mask'),view=mask.getContext('2d');
function renderMask(){view.clearRect(0,0,mask.width,mask.height);view.drawImage(work,0,0);if(mode==='outline'&&path.length){view.beginPath();path.forEach(([x,y],i)=>i?view.lineTo(x,y):view.moveTo(x,y));view.lineWidth=2;view.strokeStyle='#ffcc29';view.stroke();}
  if(['nose','base','tip'].includes(mode)){for(const [key,pos] of Object.entries(points)){const x=pos[0]*mask.width,y=pos[1]*mask.height;view.beginPath();view.arc(x,y,Math.max(3,mask.width/70),0,Math.PI*2);view.fillStyle=key===mode?'#ffcc29':'#a9d4da';view.fill();view.lineWidth=2;view.strokeStyle='#171a1d';view.stroke();}}$('undo').disabled=!stack.length;}
function setMode(m){mode=m;$('hint').textContent=hints[m];for(const b of $('brushes').children)b.classList.toggle('on',b.dataset.mode===m);renderMask();}
for(const [k,title] of Object.entries({erase:'Erase',restore:'Restore',outline:'Trace outline',nose:'Nose',base:'Tail base',tip:'Tail tip'})){const b=document.createElement('button');b.textContent=title;b.dataset.mode=k;b.onclick=()=>setMode(k);$('brushes').append(b);}
$('refine').onclick=async()=>{const ph=photos[avatar];if(!ph)return;const [src,cut]=await Promise.all([readImage(ph.source),readImage(ph.cut)]);original=src;mask.width=src.width;mask.height=src.height;work=makeCanvas(src.width,src.height);work.getContext('2d').drawImage(cut,0,0);points=structuredClone(ph.points);stack=[];path=[];$('tail').checked=ph.tail;setMode('erase');$('editor').showModal();};
function pt(e){const r=mask.getBoundingClientRect();return [clamp((e.clientX-r.left)/r.width*mask.width,0,mask.width),clamp((e.clientY-r.top)/r.height*mask.height,0,mask.height)];}
function brush(from,to){const c=work.getContext('2d'),radius=Number($('brushsize').value)/2,n=Math.max(1,Math.ceil(Math.hypot(to[0]-from[0],to[1]-from[1])/Math.max(1,radius*.5)));c.save();c.beginPath();for(let i=0;i<=n;i++){const x=from[0]+(to[0]-from[0])*i/n,y=from[1]+(to[1]-from[1])*i/n;c.moveTo(x+radius,y);c.arc(x,y,radius,0,Math.PI*2);}c.clip();c.clearRect(0,0,mask.width,mask.height);if(mode==='restore')c.drawImage(original,0,0);c.restore();}
mask.onpointerdown=e=>{if(e.button!==0)return;const v=pt(e);stack.push({bmp:work.getContext('2d').getImageData(0,0,mask.width,mask.height),points:structuredClone(points)});if(stack.length>12)stack.shift();
  if(mode in points){points[mode]=[v[0]/mask.width,v[1]/mask.height];renderMask();return;}
  stroke=true;mask.setPointerCapture(e.pointerId);was=v;if(mode==='outline'){path=[v];}else brush(v,v);renderMask();};
mask.onpointermove=e=>{if(!stroke)return;const v=pt(e);if(mode==='outline')path.push(v);else brush(was,v);was=v;renderMask();};
mask.onpointerup=()=>{if(!stroke)return;stroke=false;if(mode==='outline'&&path.length>2){const c=work.getContext('2d');c.clearRect(0,0,mask.width,mask.height);c.save();c.beginPath();path.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.clip();c.drawImage(original,0,0);c.restore();}path=[];renderMask();};
mask.onpointercancel=()=>{stroke=false;path=[];renderMask();};
$('undo').onclick=()=>{const last=stack.pop();if(last){work.getContext('2d').putImageData(last.bmp,0,0);points=last.points;renderMask();}};
$('cancel').onclick=()=>$('editor').close();$('accept').onclick=async()=>{try{const ph=photos[avatar],desc=describePhoto(work,'Edited cutout');Object.assign(ph,{desc,cut:work.toDataURL('image/png'),points,tail:$('tail').checked,method:'Edited cutout'});$('editor').close();await refresh();}catch(e){$('hint').textContent=e.message;}};
(async()=>{const data=await bridge.state();displayWidth(data.settings.size);barkEnabled=data.settings.sound;if(data.profile){const p=data.profile;photos=p.photos;useStarter=!photos.length||p.useStarter===true;avatar=selected=p.avatar;$('name').value=p.name;manualName=p.name!==SAMPLE.name;$('style').value=p.style;}else $('style').value=SAMPLE.style;await refresh();runPuppet(preview);setInterval(()=>{if(preview.action==='idle'&&lastAction!=='idle'){lastAction='idle';$('state').textContent='Breathing';for(const b of $('actions').children)b.classList.remove('on');}},200);})().catch(e=>note(e.message));
