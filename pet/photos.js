'use strict';
async function decodeFile(file){
  if(file.size>35*1024*1024)throw new Error('Choose a photo smaller than 35 MB.');
  const url=URL.createObjectURL(file);
  try{const im=await readImage(url),s=Math.min(1,480/Math.max(im.width,im.height)),c=makeCanvas(Math.max(1,Math.round(im.width*s)),Math.max(1,Math.round(im.height*s)));c.getContext('2d').drawImage(im,0,0,c.width,c.height);return c;}
  finally{URL.revokeObjectURL(url);}
}
function cutPhoto(src){
  const w=src.width,h=src.height,c=makeCanvas(w,h),ctx=c.getContext('2d'),orig=src.getContext('2d').getImageData(0,0,w,h),data=orig.data,n=w*h;
  let transparent=0;for(let j=3;j<data.length;j+=4)if(data[j]<40)transparent++;
  if(transparent/n>.012){ctx.putImageData(orig,0,0);return {canvas:c,method:'Transparent image'};}
  // Learn a small background palette from the perimeter. Remove only matching regions connected to the edges.
  const samples=[];
  for(let i=0;i<32;i++){const x=Math.round(i*(w-1)/31),y=Math.round(i*(h-1)/31);for(const k of [x,(h-1)*w+x,y*w,y*w+w-1])samples.push(Array.from(data.subarray(k*4,k*4+3)));}
  let colors=[samples[0]];
  const dist=(a,b)=>(a[0]-b[0])**2+(a[1]-b[1])**2+(a[2]-b[2])**2;
  while(colors.length<5){let best=samples[0],far=0;for(const s of samples){const d=Math.min(...colors.map(z=>dist(z,s)));if(d>far){far=d;best=s;}}if(far<450)break;colors.push(best);}
  for(let k=0;k<5;k++){let sums=colors.map(()=>[0,0,0,0]);for(const s of samples){let win=0;for(let i=1;i<colors.length;i++)if(dist(s,colors[i])<dist(s,colors[win]))win=i;const v=sums[win];for(let j=0;j<3;j++)v[j]+=s[j];v[3]++;}colors=colors.map((col,i)=>sums[i][3]?sums[i].slice(0,3).map(v=>v/sums[i][3]):col);}
  const mask=new Uint8Array(n),q=new Int32Array(n);let first=0,last=0;
  for(let k=0;k<n;k++){const o=k*4;let close=Infinity;for(const col of colors){close=Math.min(close,(data[o]-col[0])**2+(data[o+1]-col[1])**2+(data[o+2]-col[2])**2);}
    if(close<2050){mask[k]=1;if(k<w||k>=n-w||k%w===0||k%w===w-1){mask[k]=2;q[last++]=k;}}}
  function add(k){if(mask[k]===1){mask[k]=2;q[last++]=k;}}
  while(first<last){let k=q[first++];if(k%w)add(k-1);if(k%w<w-1)add(k+1);if(k>=w)add(k-w);if(k<n-w)add(k+w);}
  let method='Automatic cutout';
  if(last/n>.055&&last/n<.93){for(let k=0;k<n;k++)if(mask[k]===2)data[k*4+3]=0;ctx.putImageData(orig,0,0);}
  else{method='Portrait crop';ctx.save();ctx.beginPath();ctx.ellipse(w/2,h/2,w*.49,h*.49,0,0,2*Math.PI);ctx.clip();ctx.drawImage(src,0,0);ctx.restore();}
  return {canvas:c,method};
}
function describePhoto(canvas,method){
  const w=canvas.width,h=canvas.height,bits=canvas.getContext('2d').getImageData(0,0,w,h).data,b=boundsOf(bits,w,h),hist=new Map();
  for(let y=b.y;y<b.y+b.h;y+=2)for(let x=b.x;x<b.x+b.w;x+=2){let i=(y*w+x)*4;if(bits[i+3]<180)continue;
    const rgb=[bits[i],bits[i+1],bits[i+2]],key=rgb.map(n=>n>>5).join('-'),v=hist.get(key)||[0,0,0,0];rgb.forEach((n,j)=>v[j]+=n);v[3]++;hist.set(key,v);}
  const pal=[...hist.values()].sort((a,b)=>b[3]-a[3]).slice(0,5).map(a=>a.slice(0,3).map(n=>Math.round(n/a[3])));
  const ratio=b.w/b.h;
  return {pal,cue:method==='Portrait crop'?'neutral':ratio>1.55?'resting':ratio<.86?'watching':'neutral'};
}
function inferPoints(c){
  const w=c.width,h=c.height,bits=c.getContext('2d').getImageData(0,0,w,h).data,b=boundsOf(bits,w,h);
  // Estimate which half carries the head from upper silhouette mass. All landmarks can be placed by the owner.
  let l=0,r=0;for(let y=b.y;y<b.y+b.h*.45;y+=2)for(let x=b.x;x<b.x+b.w;x+=2){if(bits[(y*w+x)*4+3]>120){if(x<b.x+b.w/2)l++;else r++;}}
  const left=l>=r,point=(x,y)=>[(b.x+(left?x:1-x)*b.w)/w,(b.y+y*b.h)/h];
  return {nose:point(.2,.36),base:point(.75,.63),tip:point(.91,.39)};
}
const CUES={auto:'Estimate from pose',neutral:'Neutral',resting:'Resting',watching:'Watching',playing:'Playing',eating:'Eating',sniffing:'Exploring'};
function behavior(photos){
  const weights={wag:3,sniff:3,tilt:1.5,stretch:1.5,alert:1.5,play:1,yawn:1.5,sleep:1,shake:1,zoom:.5,eat:.4};
  const groups={resting:['sleep','yawn','stretch'],watching:['alert','tilt'],playing:['wag','play','zoom'],eating:['eat'],sniffing:['sniff','wag']};
  const labels={resting:'Naps & stretches',watching:'Perks up & tilts',playing:'Play bows & zoomies',eating:'Treat breaks',sniffing:'Sniffs & explores'};
  const counts={},palette=[];
  for(const p of photos){const cue=p.cue==='auto'?p.desc.cue:p.cue;if(groups[cue]){counts[cue]=(counts[cue]||0)+1;for(const a of groups[cue])weights[a]+=p.cue==='auto'?1.4:3;}
  }
  // Consider the dominant color of each photo before secondary colors from any one image.
  for(let rank=0;rank<5;rank++)for(const photo of photos){const rgb=photo.desc.pal[rank];if(rgb&&palette.length<5&&palette.every(k=>k.reduce((sum,v,i)=>sum+(v-rgb[i])**2,0)>1000))palette.push(rgb);}
  const moods=Object.keys(counts).sort((a,b)=>counts[b]-counts[a]).slice(0,2).map(k=>labels[k]);return {weights,palette,moods:moods.length?moods:['Mixed routine']};
}
