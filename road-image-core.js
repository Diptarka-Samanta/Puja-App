// Automatic shape-based road extraction for authorized top-down map images.
(function(root){
'use strict';
const hypot=Math.hypot,R=6378137,rad=Math.PI/180;
function cross(a,b,c){return (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);}
function area(p){return Math.abs(p.reduce((s,a,i)=>{const b=p[(i+1)%p.length];return s+a[0]*b[1]-a[1]*b[0];},0))/2;}
function quad(p){if(!Array.isArray(p)||p.length!==4||!Array.from(p).every(q=>Array.isArray(q)&&q.length===2&&q.every(Number.isFinite)))throw Error('Match all four landmarks first.');const signs=p.map((a,i)=>cross(a,p[(i+1)%4],p[(i+2)%4]));if(signs.some(s=>Math.abs(s)<1e-9)||!signs.every(s=>Math.sign(s)===Math.sign(signs[0])))throw Error('Choose four outer corners in order around the area (no crossing or overlapping points).');return Math.sign(signs[0]);}
function inside(p,q){const s=Math.sign(cross(q[0],q[1],q[2]));return q.every((a,i)=>s*cross(a,q[(i+1)%4],p)>=-1e-7);}
function merc(p){return [p[1]*rad*R,-Math.log(Math.tan(Math.PI/4+p[0]*rad/2))*R];}
function unmerc(p){return [(2*Math.atan(Math.exp(-p[1]/R))-Math.PI/2)/rad,p[0]/R/rad];}
function solve(a){const n=a.length;for(let i=0;i<n;i++){let p=i;for(let j=i+1;j<n;j++)if(Math.abs(a[j][i])>Math.abs(a[p][i]))p=j;if(Math.abs(a[p][i])<1e-10)throw Error('Landmarks are too close together.');[a[i],a[p]]=[a[p],a[i]];const v=a[i][i];for(let k=i;k<=n;k++)a[i][k]/=v;for(let j=0;j<n;j++)if(j!==i){const f=a[j][i];for(let k=i;k<=n;k++)a[j][k]-=f*a[i][k];}}return a.map(r=>r[n]);}
function parseCoordinate(value){const match=String(value).trim().match(/^([+-]?(?:\d+(?:\.\d*)?|\.\d+))[\s,;]+([+-]?(?:\d+(?:\.\d*)?|\.\d+))$/);if(!match)throw Error('Enter decimal latitude, longitude.');const p=[Number(match[1]),Number(match[2])];if(Math.abs(p[0])>=85||Math.abs(p[1])>180)throw Error('Coordinate is outside the supported map range.');return p;}
function validateCoordinates(values){if(values.length!==4)throw Error('Enter four coordinates.');const geo=values.map(parseCoordinate),m=geo.map(merc);if(quad(m)!==1)throw Error('Enter corners clockwise: top left, top right, bottom right, bottom left.');const scale=Math.max(...m.map(p=>hypot(p[0]-m[0][0],p[1]-m[0][1])));if(area(m)<100||area(m)/(scale*scale)<.035)throw Error('Choose four well-spaced corners enclosing a usable area.');return geo;}
function imageEdges(w,h){return [[0,0],[w-1,0],[w-1,h-1],[0,h-1]];}
function calibrate(p,g){
 const sign=quad(p);if(!Array.isArray(g)||g.length!==4||!Array.from(g).every(q=>q?.length===2&&q.every(Number.isFinite)&&Math.abs(q[0])<85&&Math.abs(q[1])<=180))throw Error('Match all four map landmarks.');
 const m=g.map(merc);if(quad(m)!==sign)throw Error('Map corners must follow the same order as image corners.');
 if(area(p)<400||area(m)<100)throw Error('Choose a larger area with well-spaced landmarks.');
 const scale=q=>Math.max(...q.map(v=>hypot(v[0]-q[0][0],v[1]-q[0][1]))),s=scale(p),t=scale(m);
 if(t/s>100||t/s<0.005||area(p)/(s*s)<.035||area(m)/(t*t)<.035)throw Error('Landmarks form a very narrow or implausibly scaled area.');
 const fit=homography(p,m);
 return q=>unmerc(fit(q));
}
function homography(p,m){
 const scale=q=>Math.max(...q.map(v=>hypot(v[0]-q[0][0],v[1]-q[0][1]))),s=scale(p),t=scale(m);
 const rows=[];for(let i=0;i<4;i++){const x=(p[i][0]-p[0][0])/s,y=(p[i][1]-p[0][1])/s,u=(m[i][0]-m[0][0])/t,v=(m[i][1]-m[0][1])/t;rows.push([x,y,1,0,0,0,-u*x,-u*y,u],[0,0,0,x,y,1,-v*x,-v*y,v]);}
 const h=solve(rows),den=q=>1+h[6]*(q[0]-p[0][0])/s+h[7]*(q[1]-p[0][1])/s;
 if(p.some(q=>den(q)<.15||den(q)>7))throw Error('Alignment is too distorted. Recheck matching corners.');
 return q=>{const x=(q[0]-p[0][0])/s,y=(q[1]-p[0][1])/s,z=den(q);return [m[0][0]+t*(h[0]*x+h[1]*y+h[2])/z,m[0][1]+t*(h[3]*x+h[4]*y+h[5])/z];};
}
// Rectify the selected image polygon onto a north-up Web Mercator rectangle.
// Pixels outside the four corners remain transparent; the texture is local only.
function realign(oldGeo,newGeo){const fit=homography(oldGeo.map(merc),newGeo.map(merc));return p=>unmerc(fit(merc(p)));}
function unprojectImage(p,g){calibrate(p,g);const back=homography(g.map(merc),p);return q=>back(merc(q));}
function rectify(data,w,h,p,g,context=false){
 calibrate(p,g);const m=g.map(merc),back=homography(m,p),xs=m.map(q=>q[0]),ys=m.map(q=>q[1]),pad=context?Math.max(Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys))*.18:0,x0=Math.min(...xs)-pad,x1=Math.max(...xs)+pad,y0=Math.min(...ys)-pad,y1=Math.max(...ys)+pad,dx=x1-x0,dy=y1-y0;
 const size=Math.min(1800,Math.max(w,h)),ow=Math.max(2,Math.round(size*dx/Math.max(dx,dy))),oh=Math.max(2,Math.round(size*dy/Math.max(dx,dy))),out=new Uint8ClampedArray(ow*oh*4);
 for(let y=0;y<oh;y++)for(let x=0;x<ow;x++){const q=[x0+(x+.5)*dx/ow,y0+(y+.5)*dy/oh];if(!context&&!inside(q,m))continue;const v=back(q),ix=Math.round(v[0]),iy=Math.round(v[1]);if(!Number.isFinite(ix)||!Number.isFinite(iy)||ix<0||iy<0||ix>=w||iy>=h)continue;const k=(iy*w+ix)*4,i=(y*ow+x)*4;out.set(data.subarray(k,k+4),i);}
 const coordinates=[[x0,y0],[x1,y0],[x1,y1],[x0,y1]].map(q=>unmerc(q).reverse());
 return {data:out,width:ow,height:oh,coordinates};
}
// Erase a brush stroke from exactly one polyline. Retain continuous pieces
// using intersection intervals, so sparse vertices do not cause whole-edge loss.
function clipGeoLine(points,geo){
 const poly=geo.map(merc),sign=Math.sign(cross(poly[0],poly[1],poly[2])),out=[];let current=null;
 for(let i=1;i<points.length;i++){const a=merc(points[i-1]),b=merc(points[i]);let lo=0,hi=1;
 for(let j=0;j<4;j++){const u=poly[j],v=poly[(j+1)%4],f=sign*cross(u,v,a),g=sign*cross(u,v,b);if(f<0&&g<0){lo=1;hi=0;break;}if(f<0)lo=Math.max(lo,f/(f-g));if(g<0)hi=Math.min(hi,f/(f-g));}
 if(lo>=hi){current=null;continue;}const at=t=>unmerc(a.map((v,k)=>v+(b[k]-v)*t)),start=at(lo),end=at(hi);
 if(!current||lo>1e-8){current=[start];out.push(current);}current.push(end);if(hi<1-1e-8)current=null;
 }return out;
}
function eraseLine(points,project,brush,radius){
 if(points.length<2||!brush.length||radius<=0)return [points];
 const out=[];let active=null;
 const add=(a,b)=>{if(!active||hypot(active.at(-1)[0]-a[0],active.at(-1)[1]-a[1])>1e-10){active=[a];out.push(active);}active.push(b);};
 for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],u=project(a),v=project(b),dx=v[0]-u[0],dy=v[1]-u[1],aa=dx*dx+dy*dy;
 if(aa<1e-12)continue;const cuts=[];
 for(const q of brush){if(q[0]<Math.min(u[0],v[0])-radius||q[0]>Math.max(u[0],v[0])+radius||q[1]<Math.min(u[1],v[1])-radius||q[1]>Math.max(u[1],v[1])+radius)continue;const x=u[0]-q[0],y=u[1]-q[1],bb=2*(x*dx+y*dy),cc=x*x+y*y-radius*radius,disc=bb*bb-4*aa*cc;if(disc<0)continue;const t0=Math.max(0,(-bb-Math.sqrt(disc))/(2*aa)),t1=Math.min(1,(-bb+Math.sqrt(disc))/(2*aa));if(t1>t0)cuts.push([t0,t1]);}
 const at=t=>a.map((n,k)=>n+(b[k]-n)*t);let end=0;for(const [lo,hi] of cuts.sort((x,y)=>x[0]-y[0])){if(lo>end+1e-9)add(at(end),at(lo));if(hi>end){end=hi;active=null;}}
 if(end<1-1e-9)add(at(end),b);else active=null;
 }return out.filter(p=>p.length>=2);
}
function pixelLength(p){return p.reduce((s,q,i)=>s+(i?hypot(q[0]-p[i-1][0],q[1]-p[i-1][1]):0),0);}
function simplify(p,t){if(p.length<=2)return p;const a=p[0],b=p.at(-1),dx=b[0]-a[0],dy=b[1]-a[1];let max=0,ix=0;for(let i=1;i<p.length-1;i++){const q=p[i],f=Math.max(0,Math.min(1,((q[0]-a[0])*dx+(q[1]-a[1])*dy)/(dx*dx+dy*dy||1))),d=hypot(q[0]-a[0]-f*dx,q[1]-a[1]-f*dy);if(d>max){max=d;ix=i;}}return max<=t?[a,b]:[...simplify(p.slice(0,ix+1),t).slice(0,-1),...simplify(p.slice(ix),t)];}
// Zhang-Suen thinning; preserve skeleton topology of narrow, connected strokes.
function thin(mask,w,h){const off=[-w,-w+1,1,w+1,w,w-1,-1,-w-1];for(let pass=0;pass<100;pass++){let change=0;for(let step=0;step<2;step++){const remove=[];for(let i=w+1;i<mask.length-w-1;i++)if(mask[i]){
 const a=mask[i-w],b=mask[i-w+1],c=mask[i+1],d=mask[i+w+1],e=mask[i+w],f=mask[i+w-1],g=mask[i-1],j=mask[i-w-1],sum=a+b+c+d+e+f+g+j;if(sum<2||sum>6)continue;
 const turns=(!a&&b)+(!b&&c)+(!c&&d)+(!d&&e)+(!e&&f)+(!f&&g)+(!g&&j)+(!j&&a);if(turns!==1)continue;
 if(step===0?(a*c*e||c*e*g):(a*c*g||a*e*g))continue;remove.push(i);
 }for(const i of remove)mask[i]=0;change+=remove.length;}if(!change)break;}return off;}
function components(mask,w,h,min){const result=[],seen=new Uint8Array(mask.length);for(let i=w+1;i<mask.length-w-1;i++)if(mask[i]&&!seen[i]){const q=[i];seen[i]=1;let x1=i%w,x2=x1,y1=Math.floor(i/w),y2=y1;for(let j=0;j<q.length;j++){let a=q[j],x=a%w,y=Math.floor(a/w);x1=Math.min(x,x1);x2=Math.max(x,x2);y1=Math.min(y,y1);y2=Math.max(y,y2);for(const b of [a-1,a+1,a-w,a+w])if(mask[b]&&!seen[b]){seen[b]=1;q.push(b);}}if(q.length>=min)result.push({q,x1,x2,y1,y2});}return result;}
function skeletonPaths(mask,w,h){const offsets=thin(mask,w,h),adj=i=>offsets.map((o,k)=>[i+o,k]).filter(([j,k])=>mask[j]&&(!(k%2)||(!mask[i+offsets[(k+7)%8]]&&!mask[i+offsets[(k+1)%8]]))).map(([j])=>j),seen=new Set(),paths=[],key=(a,b)=>Math.min(a,b)*mask.length+Math.max(a,b);
 function trace(i,j){const nodes=[i];let a=i,b=j;while(!seen.has(key(a,b))){seen.add(key(a,b));nodes.push(b);const ns=adj(b);if(ns.length!==2||b===i)break;const c=ns.find(v=>v!==a);a=b;b=c;}if(nodes.length>=2)paths.push(nodes.map(n=>[n%w,Math.floor(n/w)]));}
 for(let i=0;i<mask.length;i++)if(mask[i]){const ns=adj(i);if(ns.length!==2)for(const j of ns)if(!seen.has(key(i,j)))trace(i,j);}
 for(let i=0;i<mask.length;i++)if(mask[i])for(const j of adj(i))if(!seen.has(key(i,j)))trace(i,j);return paths;
}
// Estimate a palette automatically; candidate strokes must be elongated,
// not isolated compact buildings, labels, solid water or background regions.
function detect(data,w,h,polygon,silverOnly=false){
 if(w<3||h<3||w*h>1300000||data.length!==w*h*4)throw Error('Invalid image dimensions.');
 quad(polygon);if(area(polygon)<400||polygon.some(p=>p[0]<0||p[1]<0||p[0]>=w||p[1]>=h))throw Error('Choose four corners within the uploaded image.');
 const minX=Math.max(1,Math.floor(Math.min(...polygon.map(p=>p[0])))),maxX=Math.min(w-2,Math.ceil(Math.max(...polygon.map(p=>p[0])))),minY=Math.max(1,Math.floor(Math.min(...polygon.map(p=>p[1])))),maxY=Math.min(h-2,Math.ceil(Math.max(...polygon.map(p=>p[1]))));
 const rw=maxX-minX+3,rh=maxY-minY+3,ox=minX-1,oy=minY-1,roi=new Uint8Array(rw*rh),bins=new Map();let count=0;
 for(let y=minY;y<=maxY;y++)for(let x=minX;x<=maxX;x++){if(!inside([x,y],polygon))continue;const i=(y*w+x)*4;if(data[i+3]<128)continue;roi[(y-oy)*rw+x-ox]=1;count++;const r=data[i],g=data[i+1],b=data[i+2],key=(r>>4)*256+(g>>4)*16+(b>>4),v=bins.get(key)||[0,0,0,0];v[0]+=r;v[1]+=g;v[2]+=b;v[3]++;bins.set(key,v);}
 const palette=[];for(const v of [...bins.values()].sort((a,b)=>b[3]-a[3])){if(v[3]<Math.max(12,count*.0015))break;const rgb=v.slice(0,3).map(x=>x/v[3]);if(!palette.some(p=>hypot(...rgb.map((x,i)=>x-p[i]))<24))palette.push(rgb);if(palette.length>=12)break;}
 if(!palette.length)return [];
 const assignment=new Int8Array(roi.length);assignment.fill(-1);const fractions=new Uint32Array(palette.length);
 for(let i=0;i<roi.length;i++)if(roi[i]){const y=Math.floor(i/rw)+oy,x=i%rw+ox,k=(y*w+x)*4;let best=-1,d=26*26;for(let j=0;j<palette.length;j++){const p=palette[j],s=(data[k]-p[0])**2+(data[k+1]-p[1])**2+(data[k+2]-p[2])**2;if(s<d){d=s;best=j;}}if(best>=0){assignment[i]=best;fractions[best]++;}}
 const networks=[];for(let j=0;j<palette.length;j++){
 if(fractions[j]>count*.55||fractions[j]<40)continue;
 if(silverOnly){const p=palette[j],avg=(p[0]+p[1]+p[2])/3;if(avg<85||avg>232||Math.max(...p)-Math.min(...p)>55)continue;}
 const mask=new Uint8Array(roi.length);for(let i=0;i<mask.length;i++)if(assignment[i]===j)mask[i]=1;
 for(const c of components(mask,rw,rh,36)){
 const cw=c.x2-c.x1+3,ch=c.y2-c.y1+3,span=Math.max(cw,ch);if(span<15||c.q.length>count*.35)continue;
 const local=new Uint8Array(cw*ch);for(const i of c.q)local[(Math.floor(i/rw)-c.y1+1)*cw+i%rw-c.x1+1]=1;
 const paths=skeletonPaths(local,cw,ch),len=paths.reduce((s,p)=>s+pixelLength(p),0),width=c.q.length/Math.max(1,len);
 // Reject solid polygons, tiny label strokes, and short building-shaped blobs.
 if(len<20||width<2.2||width>Math.min(52,Math.min(rw,rh)*.18)||len/width<4.5||span<width*3.3)continue;
 const good=paths.filter(p=>pixelLength(p)>=Math.max(5,width*.65));if(!good.length)continue;
 networks.push({color:j,len,width,paths:good.map(p=>simplify(p,1.15).map(q=>[q[0]+c.x1-1+ox,q[1]+c.y1-1+oy]))});
 }}
 // Prefer palette classes that form a substantial street network. This filters
 // isolated label strokes while allowing multiple road styles.
 const scores=new Map();for(const n of networks)scores.set(n.color,(scores.get(n.color)||0)+n.len*Math.min(1,n.width/4));
 const best=Math.max(0,...scores.values()),accepted=networks.filter(n=>scores.get(n.color)>=Math.max(20,best*.12));
 return accepted.flatMap(n=>n.paths).filter(p=>p.length>=2&&p.every(q=>inside(q,polygon))).sort((a,b)=>pixelLength(b)-pixelLength(a)).slice(0,240);
}
function detectFull(data,w,h,polygon,silverOnly=false){
 const scale=Math.min(1,1100/Math.max(w,h));if(scale===1)return detect(data,w,h,polygon,silverOnly);
 const W=Math.max(3,Math.round(w*scale)),H=Math.max(3,Math.round(h*scale)),sx=(W-1)/(w-1),sy=(H-1)/(h-1),small=new Uint8ClampedArray(W*H*4);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(Math.round(y/sy)*w+Math.round(x/sx))*4;small.set(data.subarray(i,i+4),(y*W+x)*4);}
 return detect(small,W,H,polygon.map(p=>[p[0]*sx,p[1]*sy]),silverOnly).map(path=>path.map(p=>[p[0]/sx,p[1]/sy]));
}
function transform(path,convert,C,preview=false){const pts=path.map(convert),out=[pts[0]];for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],n=Math.ceil(C.distance(a,b)/25);if(out.length+n>C.MAX_POINTS)return null;for(let j=1;j<=n;j++)out.push(a.map((v,k)=>v+(b[k]-v)*j/n));}return (preview?out.length>=2&&out.length<=C.MAX_POINTS&&out.every(q=>C.valid(q))&&C.length(out)>=0.15&&C.length(out)<=15000:C.validTrace(out))?out:null;}
root.PujaRoadImageCore=Object.freeze({parseCoordinate,validateCoordinates,imageEdges,detect,detectFull,calibrate,transform,inside,quad,rectify,realign,unprojectImage,clipGeoLine,eraseLine,withinGeo:(p,g)=>{const q=merc(p),poly=g.map(merc),sign=Math.sign(cross(poly[0],poly[1],poly[2]));return poly.every((a,i)=>{const b=poly[(i+1)%4];return sign*cross(a,b,q)>=-0.0001*hypot(b[0]-a[0],b[1]-a[1]);});}});
})(globalThis);
