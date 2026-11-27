'use strict';
const W=196,H=160;
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
function makeCanvas(w,h){ const c=document.createElement('canvas'); c.width=w;c.height=h;return c; }
function readImage(url){return new Promise((resolve,reject)=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=()=>reject(new Error('The image could not be opened.'));i.src=url;});}
const SAMPLE = {
  name: 'Pocket Pet', style: 'photo', source: defaultCutout, cut: defaultCutout,
  points: {nose: [.22, .27], base: [.70, .82], tip: [.97, .80]}, tail: true
};
function boundsOf(data,w,h){
  let l=w,r=-1,t=h,b=-1;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(data[(y*w+x)*4+3]>24){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);}
  if(r<l)throw new Error('The cutout is empty. Restore part of the photo first.');
  return {x:l,y:t,w:r-l+1,h:b-t+1};
}
// Sample colour at photo resolution while computing the deformation once per logical pixel.
function photoLayer(img,box,x,y,width,height){
  const density=Math.max(1,Math.min(4,Math.ceil(box.w/width),Math.ceil(box.h/height)));
  const canvas=makeCanvas(W*density,H*density),ctx=canvas.getContext('2d',{willReadFrequently:true});
  ctx.imageSmoothingQuality='high';
  ctx.drawImage(img,box.x,box.y,box.w,box.h,x*density,y*density,width*density,height*density);
  const frame=ctx.createImageData(canvas.width,canvas.height);
  return {density,canvas,ctx,source:new Uint32Array(ctx.getImageData(0,0,canvas.width,canvas.height).data.buffer),
    pixels:new Uint32Array(frame.data.buffer),frame,mapX:new Float32Array(W*H),mapY:new Float32Array(W*H)};
}
function deformPhoto(r,hx,hy,ha,tx,ty,pivotX,pivotY){
  const {density,canvas,ctx,source,pixels,frame,mapX,mapY}=r.photo;
  for(let y=0,k=0;y<H;y++)for(let x=0;x<W;x++,k++){
    mapX[k]=x-(hx-(y-pivotY)*ha)*r.head[k]-tx*r.tail[k];
    mapY[k]=y-(hy+(x-pivotX)*ha)*r.head[k]-ty*r.tail[k];
  }
  // Pad for maximum head and tail travel. Areas outside these bounds stay transparent.
  const x0=Math.max(0,r.x-36),x1=Math.min(W-1,r.x+r.w+36);
  const y0=Math.max(0,r.y-32),y1=Math.min(H-1,r.y+r.h+32);
  const stride=canvas.width;
  for(let y=y0;y<y1;y++)for(let subY=0;subY<density;subY++){
    const f=(subY+.5)/density;
    let output=(y*density+subY)*stride+x0*density;
    for(let x=x0;x<x1;x++){
      const k=y*W+x;
      let sx=mapX[k]+f*(mapX[k+W]-mapX[k]);
      let sy=mapY[k]+f*(mapY[k+W]-mapY[k]);
      const dx=mapX[k+1]+f*(mapX[k+W+1]-mapX[k+1])-sx;
      const dy=mapY[k+1]+f*(mapY[k+W+1]-mapY[k+1])-sy;
      sx=sx*density+dx*.5;sy=sy*density+dy*.5;
      for(let subX=0;subX<density;subX++,sx+=dx,sy+=dy){
        pixels[output++]=sx>=0&&sy>=0&&sx<stride&&sy<canvas.height?source[Math.floor(sy)*stride+Math.floor(sx)]:0;
      }
    }
  }
  ctx.putImageData(frame,0,0);
  return canvas;
}
class Puppet{
  constructor(canvas){this.ctx=canvas.getContext('2d');canvas.width=W*2;canvas.height=H*2;this.ctx.scale(2,2);this.action='idle';this.start=performance.now();this.last=0;this.version=0;}
  async load(p){
    this.clearClip();
    const version=++this.version;
    const isStarter=p.cut===defaultCutout || await matchesImportedStarter(p.source);
    if(isStarter)p={...SAMPLE,style:p.style};
    const [img,nap,rest]=await Promise.all([
      readImage(p.cut),isStarter?getBundledNap():null,p.restCut?readImage(p.restCut):null
    ]);
    let resting=null;
    if(rest){
      const c=makeCanvas(rest.width,rest.height),ctx=c.getContext('2d');
      ctx.drawImage(rest,0,0);
      resting={img:rest,box:boundsOf(ctx.getImageData(0,0,c.width,c.height).data,c.width,c.height)};
    }
    if(version!==this.version)return;
    const source=makeCanvas(img.width,img.height),sc=source.getContext('2d',{willReadFrequently:true});sc.drawImage(img,0,0);
    const b=boundsOf(sc.getImageData(0,0,img.width,img.height).data,img.width,img.height);
    const scale=Math.min(139/b.w,112/b.h), w=Math.round(b.w*scale),h=Math.round(b.h*scale),x=Math.round((W-w)/2),y=134-h;
    const layer=makeCanvas(W,H),lc=layer.getContext('2d',{willReadFrequently:true});
    if(p.style==='pixel'){
      const tile=makeCanvas(Math.max(1,Math.round(w/2.6)),Math.max(1,Math.round(h/2.6))), tc=tile.getContext('2d');
      tc.drawImage(img,b.x,b.y,b.w,b.h,0,0,tile.width,tile.height);
      const bits=tc.getImageData(0,0,tile.width,tile.height);
      for(let i=0;i<bits.data.length;i+=4){for(let c=0;c<3;c++)bits.data[i+c]=Math.round(bits.data[i+c]/12)*12;bits.data[i+3]=bits.data[i+3]>110?255:0;}
      tc.putImageData(bits,0,0);lc.imageSmoothingEnabled=false;lc.drawImage(tile,x,y,w,h);
    }else lc.drawImage(img,b.x,b.y,b.w,b.h,x,y,w,h);
    const point=a=>[x+(a[0]*img.width-b.x)*w/b.w,y+(a[1]*img.height-b.y)*h/b.h];
    const nose=point(p.points.nose),base=point(p.points.base),tip=point(p.points.tip);
    const dx=tip[0]-base[0],dy=tip[1]-base[1],d2=Math.max(4,dx*dx+dy*dy),width=clamp(Math.sqrt(d2)*.50,8,26);
    const tail=new Float32Array(W*H),head=new Float32Array(W*H),headRadius=Math.max(14,Math.min(w,h)*.47);
    for(let j=0;j<H;j++)for(let i=0;i<W;i++){
      const k=j*W+i, along=((i-base[0])*dx+(j-base[1])*dy)/d2;
      const perp=Math.hypot(i-base[0]-clamp(along,0,1.15)*dx,j-base[1]-clamp(along,0,1.15)*dy);
      tail[k]=p.tail?clamp(along*1.6,0,1)*Math.exp(-.65*(perp/width)**2):0;
      head[k]=Math.exp(-.8*(((i-nose[0])/headRadius)**2+((j-nose[1])/headRadius)**2));
    }
    this.action='idle';
    this.start=performance.now();
    this.rig={nap,resting,img,b,x,y,photo:p.style==='pixel'?null:photoLayer(img,b,x,y,w,h),raw:new Uint32Array(lc.getImageData(0,0,W,H).data.buffer),layer,lc,frame:lc.createImageData(W,H),tail,head,nose,base,tip,dx,dy,w,h,pixel:p.style==='pixel',dir:nose[0]<W/2?-1:1};
    this.draw(performance.now());
  }
  clearClip(){
    this.clipRequest=(this.clipRequest||0)+1;
    if(this.clip){for(const frame of this.clip)frame.image.close();this.clip=null;}
  }
  play(action,onStart){
    if(!ACTIONS[action])return false;
    const rig=this.rig;
    if(action==='sleep'&&!rig?.nap&&!rig?.resting)return false;
    this.clearClip();
    if(rig?.nap&&PHOTO_ACTIONS.includes(action)){
      const request=this.clipRequest;
      this.action=action;
      this.start=performance.now();
      // Queue decoding so repeated clicks cannot allocate many simultaneous WebP sequences.
      this.decodeQueue=(this.decodeQueue||Promise.resolve()).then(async()=>{
        if(request!==this.clipRequest)return;
        const frames=await decodeClip(action);
        if(request!==this.clipRequest||rig!==this.rig){for(const frame of frames)frame.image.close();return;}
        this.clip=frames;
        this.start=performance.now();
        this.draw(this.start);
        onStart?.(this.start);
      }).catch(error=>{
        if(request!==this.clipRequest)return;
        this.action='idle';
        console.error(error);
        this.ctx.canvas.dispatchEvent(new CustomEvent('reactionerror',{detail:'Could not open the '+ACTIONS[action][0]+' animation.'}));
      });
      return true;
    }
    this.action=action==='sleep'&&this.action==='sleep'?'idle':action;
    this.start=performance.now();this.draw(this.start);onStart?.(this.start);return true;
  }
  draw(now){
    const r=this.rig;if(!r)return;
    let t=(now-this.start)/1000,a=this.action,d=ACTIONS[a][1]/1000;
    if(a==='sleep'){
      const c=this.ctx;
      c.clearRect(0,0,W,H);
      c.imageSmoothingEnabled=true;
      c.imageSmoothingQuality='high';
      if(r.nap){
        const side=r.h*512/430;
        c.drawImage(napFrame(r.nap,t*1000).image,(W-side)/2,134-side*482/512,side,side);
      }else if(r.resting){
        const {img,box}=r.resting;
        const scale=Math.min(139/box.w,112/box.h);
        const width=box.w*scale,height=box.h*scale*(1+.006*Math.sin(t*2));
        c.drawImage(img,box.x,box.y,box.w,box.h,(W-width)/2,134-height,width,height);
      }
      return;
    }
    if(r.nap && PHOTO_ACTIONS.includes(a)){
      if(!this.clip){a='idle';t=d=0;}
      else if(t*1000<this.clip.at(-1).end){
        const c=this.ctx,img=napFrame(this.clip,t*1000).image,side=r.h*400/305;
        c.clearRect(0,0,W,H);c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
        c.drawImage(img,(W-side)/2,134-side*386/400,side,side);
        return;
      }else{this.clearClip();this.action=a='idle';this.start=now;t=d=0;}
    }
    if(d&&t>=d){this.action=a='idle';this.start=now;t=d=0;}
    const p=d?clamp(t/d,0,1):0, env=Math.min(1,t*5,(d-t)*5),wave=Math.sin,pi=Math.PI, pulse=wave(pi*p)**1.4;
    let sx=1,sy=1+wave(now/720)*.009,ang=0,mx=0,my=0,hx=0,hy=0,ha=0,tw=0;
    if (a === 'idle' && !r.pixel) {
      const c=this.ctx;
      c.clearRect(0,0,W,H);
      c.imageSmoothingEnabled=true;
      c.imageSmoothingQuality='high';
      c.drawImage(r.img,r.b.x,r.b.y,r.b.w,r.b.h,r.x,134-r.h*sy,r.w,r.h*sy);
      return;
    }
    switch(a){
      case 'wag':tw=wave(t*22)*.48*env;ang=.027*wave(t*11)*env;break;
      case 'bark':{let v=Math.max(0,wave(t*13))**2*env;hx=r.dir*5*v;hy=-6*v;sx+=.04*v;my=-2*v;break;}
      case 'yawn':hy=6*pulse;ha=r.dir*.16*pulse;sy+=.065*pulse;break;
      case 'eat':hy=(5+4*wave(t*12))*env;ha=-r.dir*.25*env;sy-=.08*env;break;
      case 'sniff':hx=r.dir*(3+3*wave(t*17))*env;hy=(4+3*wave(t*9))*env;ang=r.dir*.045*env;break;
      case 'tilt':ha=-r.dir*.39*pulse;hy=-2*pulse;break;
      case 'stretch':sx+=.16*pulse;sy-=.13*pulse;hx=r.dir*9*pulse;hy=5*pulse;break;
      case 'shake':ang=.075*wave(t*38)*env;ha=.22*wave(t*38+.7)*env;tw=.3*wave(t*33)*env;break;
      case 'play':hy=13*pulse;ha=-r.dir*.32*pulse;sy-=.09*pulse;tw=.28*wave(t*19)*env;break;
      case 'zoom':mx=wave(t*8)*15*env;my=-Math.abs(wave(t*12))*11*env;ang=.1*wave(t*8+1)*env;tw=.28*wave(t*23)*env;break;
      case 'love':hy=-4*pulse;ha=.11*wave(t*5)*env;tw=.38*wave(t*19)*env;break;
      case 'alert':sy+=.055*pulse;hy=-6*pulse;ha=r.dir*.12*pulse;break;
    }
    const warp=new Uint32Array(r.frame.data.buffer),tx=-r.dy*tw,ty=r.dx*tw, pivotX=r.nose[0]-r.dir*r.w*.17,pivotY=r.nose[1]+r.h*.13;
    let reactionLayer;
    if(r.photo){
      reactionLayer=deformPhoto(r,hx,hy,ha,tx,ty,pivotX,pivotY);
    }else{
      for(let y=0,k=0;y<H;y++)for(let x=0;x<W;x++,k++){
        const v=r.head[k],q=r.tail[k],xx=Math.round(x-(hx-(y-pivotY)*ha)*v-tx*q),yy=Math.round(y-(hy+(x-pivotX)*ha)*v-ty*q);
        warp[k]=xx>=0&&xx<W&&yy>=0&&yy<H?r.raw[yy*W+xx]:0;
      }
      r.lc.putImageData(r.frame,0,0);
      reactionLayer=r.layer;
    }
    const c=this.ctx;c.clearRect(0,0,W,H);c.save();c.translate(W/2+mx,134+my);c.rotate(ang);c.scale(sx,sy);c.translate(-W/2,-134);c.imageSmoothingEnabled=!r.pixel;c.drawImage(reactionLayer,0,0,W,H);
    const nx=r.nose[0]+hx,ny=r.nose[1]+hy,dir=r.dir;
    c.lineCap='round';c.lineJoin='round';c.lineWidth=1.8;
    if(a==='bark'&&wave(t*13)>.1){c.strokeStyle='#f8b941';for(let i=-1;i<=1;i++){c.beginPath();c.moveTo(nx+dir*8,ny+3*i);c.lineTo(nx+dir*(15-Math.abs(i)*2),ny+7*i);c.stroke();}}
    if(a==='yawn'&&pulse>.15){c.fillStyle='#603c43';c.beginPath();c.ellipse(nx-dir*2,ny+4,2.6,4*pulse,0,0,pi*2);c.fill();}
    if(a==='eat'){let bx=clamp(nx+dir*8,14,W-14),by=clamp(ny+8,24,148);c.fillStyle='#8b5456';c.fillRect(bx-8,by-2,16,4);c.fillStyle='#e1a457';for(let j=0;j<3;j++)c.fillRect(bx-6+j*4,by-4-(j%2),3,3);c.fillStyle='#699f9c';c.beginPath();c.moveTo(bx-8,by);c.lineTo(bx+8,by);c.lineTo(bx+11,by+6);c.lineTo(bx-11,by+6);c.fill();}
    if(a==='love'){for(let j=0;j<3;j++){let f=(t*.56+j/3)%1;c.globalAlpha=Math.sin(pi*f)*clamp(env,0,1);c.font='bold '+(8+Math.round(4*f))+'px sans-serif';c.fillStyle='#ee8490';c.fillText('♥',clamp(nx+dir*6+Math.sin(f*5)*4,5,W-14),Math.max(10,ny-7-f*24));}c.globalAlpha=1;}
    if(a==='sniff'){c.strokeStyle='#98c3ab';for(let j=0;j<2;j++){let f=(t*1.2+j*.5)%1;c.globalAlpha=wave(pi*f)*env;c.beginPath();let bx=nx+dir*(7+13*(1-f));c.moveTo(bx,ny-5+j*6);c.quadraticCurveTo(bx+dir*4,ny-3+j*6,bx+dir*6,ny-6+j*6);c.stroke();}c.globalAlpha=1;}
    c.restore();
  }
}
function runPuppet(puppet){let prev=0;function tick(now){if(now-prev>32){puppet.draw(now);prev=now;}requestAnimationFrame(tick);}requestAnimationFrame(tick);}
