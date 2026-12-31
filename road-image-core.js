// Client-side raster road extraction. Operates only on permissioned, uploaded pixels.
(function(root){
'use strict';
function detect(data,w,h,rgb,tolerance=35){
  if(w<3||h<3||w*h>640000||data.length!==w*h*4)throw Error('Invalid image dimensions');
  const mask=new Uint8Array(w*h);let count=0;
  for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){const i=y*w+x,k=i*4;if(data[k+3]>127&&Math.hypot(data[k]-rgb[0],data[k+1]-rgb[1],data[k+2]-rgb[2])<=tolerance){mask[i]=1;count++;}}
  if(count>w*h*.55)throw Error('Too much of the image matches. Pick a road color or lower tolerance.');
  const offsets=[-w,-w+1,1,w+1,w,w-1,-1,-w-1];
  for(let pass=0;pass<100;pass++){let changed=0;for(let step=0;step<2;step++){const remove=[];for(let i=w+1;i<mask.length-w-1;i++)if(mask[i]){
    const n=offsets.map(o=>mask[i+o]),sum=n.reduce((a,b)=>a+b,0);if(sum<2||sum>6)continue;
    if(n.reduce((a,b,k)=>a+(!b&&n[(k+1)%8]?1:0),0)!==1)continue;
    if(step===0?(n[0]*n[2]*n[4]||n[2]*n[4]*n[6]):(n[0]*n[2]*n[6]||n[0]*n[4]*n[6]))continue;
    remove.push(i);
  }for(const i of remove)mask[i]=0;changed+=remove.length;}if(!changed)break;}
  const adjacent=i=>offsets.map((o,k)=>[i+o,k]).filter(([j,k])=>mask[j]&&(!(k%2)||(!mask[i+offsets[(k+7)%8]]&&!mask[i+offsets[(k+1)%8]]))).map(([j])=>j);
  const seen=new Set(),paths=[],key=(a,b)=>Math.min(a,b)*mask.length+Math.max(a,b);
  function trace(i,j){const nodes=[i];let a=i,b=j;while(!seen.has(key(a,b))){seen.add(key(a,b));nodes.push(b);const ns=adjacent(b);if(ns.length!==2||b===i)break;const c=ns.find(v=>v!==a);a=b;b=c;}
    if(nodes.length>=12){const p=nodes.map(n=>[n%w,Math.floor(n/w)]);paths.push(simplify(p,1.25));}}
  for(let i=0;i<mask.length;i++)if(mask[i]){const ns=adjacent(i);if(ns.length!==2)for(const j of ns)if(!seen.has(key(i,j)))trace(i,j);}
  for(let i=0;i<mask.length;i++)if(mask[i])for(const j of adjacent(i))if(!seen.has(key(i,j)))trace(i,j);
  return paths.sort((a,b)=>pixelLength(b)-pixelLength(a)).slice(0,120);
}
function pixelLength(p){return p.reduce((s,q,i)=>s+(i?Math.hypot(q[0]-p[i-1][0],q[1]-p[i-1][1]):0),0);}
function simplify(p,t){if(p.length<=2)return p;const a=p[0],b=p.at(-1),dx=b[0]-a[0],dy=b[1]-a[1];let max=0,ix=0;for(let i=1;i<p.length-1;i++){const q=p[i],f=Math.max(0,Math.min(1,((q[0]-a[0])*dx+(q[1]-a[1])*dy)/(dx*dx+dy*dy||1))),d=Math.hypot(q[0]-a[0]-f*dx,q[1]-a[1]-f*dy);if(d>max){max=d;ix=i;}}return max<=t?[a,b]:[...simplify(p.slice(0,ix+1),t).slice(0,-1),...simplify(p.slice(ix),t)];}
const R=6378137,rad=Math.PI/180;
function merc(p){return [p[1]*rad*R,Math.log(Math.tan(Math.PI/4+p[0]*rad/2))*R];}
function unmerc(p){return [(2*Math.atan(Math.exp(p[1]/R))-Math.PI/2)/rad,p[0]/R/rad];}
function calibrate(p,g){if(p.length!==2||g.length!==2||p.some(q=>!q?.every(Number.isFinite))||g.some(q=>!q?.every(Number.isFinite)||Math.abs(q[0])>85||Math.abs(q[1])>180))throw Error('Choose both matching landmarks.');
  const a=merc(g[0]),b=merc(g[1]),x=p[1][0]-p[0][0],y=p[0][1]-p[1][1],u=b[0]-a[0],v=b[1]-a[1],d=x*x+y*y; if(d<400||Math.hypot(u,v)<10)throw Error('Choose two landmarks farther apart.');
  const c=(x*u+y*v)/d,s=(x*v-y*u)/d;if(Math.hypot(c,s)>100)throw Error('Map scale is too large for safe road extraction.');
  return q=>{const dx=q[0]-p[0][0],dy=p[0][1]-q[1];return unmerc([a[0]+c*dx-s*dy,a[1]+s*dx+c*dy]);};}
function transform(path,convert,C){const pts=path.map(convert),out=[pts[0]];for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],n=Math.ceil(C.distance(a,b)/25);if(out.length+n>C.MAX_POINTS)return null;for(let j=1;j<=n;j++)out.push(a.map((v,k)=>v+(b[k]-v)*j/n));}return C.validTrace(out)?out:null;}
root.PujaRoadImageCore=Object.freeze({detect,calibrate,transform});
})(globalThis);
