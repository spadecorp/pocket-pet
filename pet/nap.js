'use strict';
const defaultCutout='assets/Pocket-Pet-Cutout.png';
let bundledNap;
async function decodeClip(action){
  const bytes=action==='sleep'?await window.desktop.napBytes():await window.desktop.reactionBytes(action);
  const decoder=new ImageDecoder({data:bytes,type:'image/webp',preferAnimation:true});
  const frames=[];
  let end=0;
  try{
    await decoder.tracks.ready;
    for(let i=0;i<decoder.tracks.selectedTrack.frameCount;i++){
      const {image}=await decoder.decode({frameIndex:i});
      try{
        end+=image.duration/1000;
        frames.push({image:await createImageBitmap(image),end});
      }finally{image.close();}
    }
    if(!frames.length || (action==='sleep' && frames.length!==41))throw Error('The animation is incomplete.');
    return frames;
  }catch(error){
    for(const f of frames)f.image.close();
    throw error;
  }finally{decoder.close();}
}
function getBundledNap(){
  if(!bundledNap)bundledNap=decodeClip('sleep').catch(error=>{bundledNap=null;throw error;});
  return bundledNap;
}
const starterMatches=new Map();
async function matchesImportedStarter(url){
  if(!url||!url.startsWith('data:image/'))return false;
  if(starterMatches.has(url))return starterMatches.get(url);
  const im=await readImage(url);
  const c=makeCanvas(16,16),ctx=c.getContext('2d');
  ctx.fillStyle='#444444';ctx.fillRect(0,0,16,16);
  ctx.imageSmoothingQuality='high';ctx.drawImage(im,0,0,16,16);
  const pixels=ctx.getImageData(0,0,16,16).data;
  const matched=starterReferences.some(ref=>{
    if(Math.abs(im.width/im.height-ref.ratio)>.012)return false;
    const rgb=atob(ref.rgb);
    let sum=0;
    for(let i=0;i<256;i++)for(let ch=0;ch<3;ch++)sum+=(pixels[4*i+ch]-rgb.charCodeAt(3*i+ch))**2;
    return sum/(256*3)<8**2;
  });
  if(starterMatches.size>=8)starterMatches.clear();
  starterMatches.set(url,matched);
  return matched;
}
function activeAppearance(p){
  const avatar=p.useStarter?null:p.photos[p.avatar];
  if(!avatar)return {...SAMPLE,style:p.style};
  const rest=p.photos.find(photo=>photo.cue==='resting');
  return {...avatar,style:p.style,restCut:rest?.cut};
}
function napFrame(frames,ms){return frames.find(f=>ms<f.end)||frames.at(-1);}
