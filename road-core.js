// Pure geometry and access policy shared by the mapper and route finder.
(function(root){
  'use strict';
  const CATEGORIES=Object.freeze({
    foot:{label:'Pedestrian only',short:'WALK',color:'#0d9488',modes:['walk']},
    cycle:{label:'Walking & cycling',short:'CYCLE',color:'#2563eb',modes:['walk','cycle']},
    motorcycle:{label:'Motorcycle / scooter lane',short:'MOTO',color:'#9333ea',modes:['walk','cycle','bike']},
    auto:{label:'Auto-rickshaw / e-rickshaw lane',short:'AUTO',color:'#d97706',modes:['walk','cycle','bike','auto']},
    car:{label:'Car-accessible road',short:'CAR',color:'#e11d48',modes:['walk','cycle','bike','auto','car']},
    heavy:{label:'Wide road / bus access',short:'WIDE',color:'#475569',modes:['walk','cycle','bike','auto','car','bus']}
  });
  const COLORS=['#0d9488','#2563eb','#9333ea','#d97706','#e11d48','#475569','#059669','#db2777','#0891b2','#7c3aed'];
  const MAX_POINTS=1200, JOIN_METERS=12, R=6371000, deg=Math.PI/180;
  const COLOR_NAMES=['Teal','Royal blue','Purple','Amber','Rose red','Slate grey','Emerald green','Pink','Cyan','Violet'];
  const valid=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&Math.abs(p[0])<=90&&Math.abs(p[1])<=180;
  function distance(a,b){const x=(b[0]-a[0])*deg,y=(b[1]-a[1])*deg;const t=Math.sin(x/2)**2+Math.cos(a[0]*deg)*Math.cos(b[0]*deg)*Math.sin(y/2)**2;return 2*R*Math.asin(Math.sqrt(Math.min(1,t)));}
  const length=pts=>pts.reduce((sum,p,i)=>sum+(i?distance(pts[i-1],p):0),0);
  function cell(p){return [Math.floor((p[0]+90)*1000),Math.floor((p[1]+180)*1000)];}
  const cellId=p=>cell(p).join('_');
  function neighborhood(p){const [a,b]=cell(p),out=[];for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)out.push((a+x)+'_'+(b+y));return out;}
  function encode(pts){return pts.map(p=>p.map(n=>n.toFixed(6)).join(',')).join(';');}
  function decode(s){if(typeof s!=='string'||s.length>33000||!/^[-0-9.,;]+$/.test(s))return null;const pts=s.split(';').map(p=>p.split(',').map(v=>v!==''?Number(v):NaN));return pts.length>=2&&pts.length<=MAX_POINTS&&pts.every(valid)?pts:null;}
  function turn(a,b,c){const lat=b[0]*deg,k=Math.cos(lat);const u=[(b[1]-a[1])*k,b[0]-a[0]],v=[(c[1]-b[1])*k,c[0]-b[0]];let d=Math.hypot(...u)*Math.hypot(...v);return d?Math.acos(Math.min(1,Math.max(-1,(u[0]*v[0]+u[1]*v[1])/d)))/deg:0;}
  function turns(pts){if(!pts.length)return [];let ids=[0];for(let i=1;i<pts.length-1;i++){if(distance(pts[ids.at(-1)],pts[i])>=8&&turn(pts[i-1],pts[i],pts[i+1])>=35)ids.push(i);}if(pts.length>1)ids.push(pts.length-1);return ids;}
  function GPSDecision(last,p,accuracy,elapsed){if(!valid(p)||!Number.isFinite(accuracy)||accuracy>20)return 'poor';if(!last)return 'accept';const d=distance(last,p);if(d<4)return 'stationary';if(d>45||d/Math.max(1,elapsed)>5)return 'gap';return 'accept';}
  function project(p,a,b){const k=Math.cos(p[0]*deg),x=(b[1]-a[1])*k,y=b[0]-a[0],dx=(p[1]-a[1])*k,dy=p[0]-a[0];const t=Math.max(0,Math.min(1,(dx*x+dy*y)/(x*x+y*y||1)));const q=[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])];return {t,q,d:distance(p,q)};}
  // Only attach the ends of a trace to real, nearby road segments. Never modify
  // the target road. The caller supplies the available community/map road lines.
  function joinEndpoints(points,targets,ownId,limit=JOIN_METERS){
    if(!Array.isArray(points)||points.length<2||!points.every(valid))return {points,joins:[]};
    const out=points.map(p=>p.slice()),joins=[];
    for(const side of ['start','end']){
      const p=side==='start'?out[0]:out.at(-1);let best=null;
      for(const target of targets){if((ownId&&target.id===ownId)||!Array.isArray(target.points))continue;
        for(let i=1;i<target.points.length;i++){const a=target.points[i-1],b=target.points[i];if(!valid(a)||!valid(b)||distance(a,b)<0.05)continue;
          const m=project(p,a,b);if(m.d<=limit&&(!best||m.d<best.d))best={...m,name:target.name||'Nearby road'};
        }
      }
      if(!best)continue;
      if(best.d>0.25&&out.length<MAX_POINTS){if(side==='start')out.unshift(best.q);else out.push(best.q);}
      else if(best.d<=0.25){out[side==='start'?0:out.length-1]=best.q;}
      else continue;
      joins.push({side,name:best.name,meters:best.d});
    }
    if(!validTrace(out))return {points,joins:[]};
    return {points:out,joins};
  }
  const validTrace=pts=>Array.isArray(pts)&&pts.length>=2&&pts.length<=MAX_POINTS&&pts.every(valid)&&length(pts)>=15&&length(pts)<=15000&&pts.every((p,i)=>!i||distance(pts[i-1],p)<=46);
  // Locally remove tiny detours, retaining endpoints, known junction points and
  // substantive bends. Never create a long gap; preview before admin approval.
  function smooth(points,tolerance=4,protectedIndices=[]){
    if(!validTrace(points))return points;
    const keep=new Set([0,points.length-1,...protectedIndices]),out=[points[0]];
    const tol=Math.max(1,Math.min(5,Number(tolerance)||4));
    for(let i=0;i<points.length-1;){
      let best=i+1,arc=0;
      for(let j=i+1;j<points.length;j++){
        arc+=distance(points[j-1],points[j]);if(arc>40||distance(points[i],points[j])>40)break;
        if(j>i+1&&points.slice(i+1,j).every((p,k)=>!keep.has(i+k+1)&&project(p,points[i],points[j]).d<=tol))best=j;
        if(keep.has(j))break;
      }
      out.push(points[best]);i=best;
    }
    return validTrace(out)?out:points;
  }
  // Directed baseline routes plus verified community roads. Snap only road ENDPOINTS,
  // not a crossing in the middle (which may be a bridge). Never reverse a baseline.
  function shortest(origin,dest,baseRoutes,roads,mode){
    if(!valid(origin)||!valid(dest)||!Object.values(CATEGORIES).some(c=>c.modes.includes(mode)))return null;
    const direct=distance(origin,dest), maxDetour=Math.max(1500,direct*2+1000);
    const allowed=roads.filter(r=>r.verified===true&&CATEGORIES[r.category]?.modes.includes(mode)&&Array.isArray(r.points)&&r.points.length>=2&&r.points.every(valid)&&distance(origin,r.points[0])+distance(dest,r.points.at(-1))<=maxDetour).slice(0,100);
    if(!allowed.length)return null;
    const N=[], E=[], lookup=new Map(), segs=[], endpoints=[];
    function node(p){let key=p.map(n=>n.toFixed(7)).join(',');if(lookup.has(key))return lookup.get(key);let i=N.length;N.push(p);E.push([]);lookup.set(key,i);return i;}
    function edge(a,b,custom=false){if(a!==b)E[a].push({to:b,w:distance(N[a],N[b]),custom});}
    const start=node(origin),finish=node(dest);
    for(const route of baseRoutes.slice(0,4)){
      const pts=route.filter(valid);if(pts.length<2||pts.length>8000)continue;
      const idx=pts.map(node);edge(start,idx[0]);edge(idx.at(-1),finish);
      for(let i=1;i<idx.length;i++)segs.push({a:idx[i-1],b:idx[i],cuts:[],custom:false,reverse:false});
    }
    for(const r of allowed){
      const idx=r.points.map(node);for(let i=1;i<idx.length;i++)segs.push({a:idx[i-1],b:idx[i],cuts:[],custom:true,reverse:r.direction!=='forward',road:r});
      endpoints.push({v:idx[0],road:r},{v:idx.at(-1),road:r});
    }
    // Preserve the old 12m behavior only for legacy roads; new roads must
    // physically meet another line after the contributor/admin opts to join.
    for(const {v:ep,road} of endpoints){
      const p=N[ep],limit=typeof road.joinNearby==='boolean'?0.3:JOIN_METERS;
      if(distance(p,origin)<=limit)edge(start,ep);if(distance(p,dest)<=limit)edge(ep,finish);
      const nearest=[null,null];
      for(const seg of segs){
        if(seg.road===road)continue;
        const max=seg.road&&typeof seg.road.joinNearby==='boolean'?Math.min(limit,0.3):limit,kind=seg.custom?1:0;
        const m=project(p,N[seg.a],N[seg.b]);if(m.d<=max&&(!nearest[kind]||m.d<nearest[kind].d))nearest[kind]={...m,seg};
      }
      for(const best of nearest)if(best){const v=node(best.q);best.seg.cuts.push({t:best.t,v});edge(v,ep);edge(ep,v);}
    }
    for(const s of segs){let last=s.a;for(const c of s.cuts.sort((a,b)=>a.t-b.t)){edge(last,c.v,s.custom);if(s.reverse)edge(c.v,last,s.custom);last=c.v;}edge(last,s.b,s.custom);if(s.reverse)edge(s.b,last,s.custom);}
    // Two states per vertex ensure a candidate actually traverses community geometry.
    // Binary min-heap keeps routing bounded even for long polylines.
    const D=new Float64Array(N.length*2).fill(Infinity),prev=new Int32Array(N.length*2).fill(-1),heap=[];
    function push(v,d){let i=heap.length;heap.push([v,d]);while(i){let p=(i-1)>>1;if(heap[p][1]<=d)break;heap[i]=heap[p];i=p;}heap[i]=[v,d];}
    function pop(){const top=heap[0],last=heap.pop();if(heap.length){let i=0;while(i*2+1<heap.length){let c=i*2+1;if(c+1<heap.length&&heap[c+1][1]<heap[c][1])c++;if(heap[c][1]>=last[1])break;heap[i]=heap[c];i=c;}heap[i]=last;}return top;}
    D[start*2]=0;push(start*2,0);const goal=finish*2+1;
    while(heap.length){const [v,d]=pop();if(d!==D[v])continue;if(v===goal)break;for(const e of E[v>>1]){const w=e.to*2+((v&1)||e.custom?1:0),nd=d+e.w;if(nd<D[w]){D[w]=nd;prev[w]=v;push(w,nd);}}}
    if(!Number.isFinite(D[goal]))return null;const path=[];for(let v=goal;v!==-1;v=prev[v])path.push(N[v>>1]);path.reverse();
    const coords=path.filter((p,i)=>!i||distance(p,path[i-1])>0.05);
    if(coords.length<2)return null;return {coordinates:coords,distanceMeters:D[goal]};
  }
  root.PujaRoadCore=Object.freeze({CATEGORIES,COLORS,COLOR_NAMES,MAX_POINTS,JOIN_METERS,valid,validTrace,distance,length,cellId,neighborhood,encode,decode,turns,GPSDecision,project,joinEndpoints,smooth,shortest});
})(typeof globalThis!=='undefined'?globalThis:this);

