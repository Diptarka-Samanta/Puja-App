const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
require('../road-core.js');require('../road-image-core.js');
const C=global.PujaRoadCore,I=global.PujaRoadImageCore;
test('automatically detects roads within four corners and rejects compact buildings',()=>{
 const w=300,h=220,d=new Uint8ClampedArray(w*h*4),poly=[[20,20],[280,20],[280,200],[20,200]];
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const road=(Math.abs(y-110)<6&&x>5&&x<295)||(Math.abs(x-145)<5&&y>12&&y<207)||(Math.abs(y-(.48*x+22))<5&&x>35&&x<145);
  const outsideRoad=Math.abs(y-8)<4;
  const building=(x%40>7&&x%40<22&&y%39>8&&y%39<23);
  const rgb=road||outsideRoad?[165,178,192]:building?[216,221,226]:[245,244,242];
  d.set([...rgb,255],(y*w+x)*4);
 }
 const paths=I.detect(d,w,h,poly);
 assert.ok(paths.length>=4,JSON.stringify(paths));
 assert.ok(paths.every(p=>p.every(q=>I.inside(q,poly))));
 assert.ok(paths.some(p=>p.some(q=>Math.abs(q[0]-145)<4&&q[1]<80)));
 assert.ok(paths.some(p=>p.some(q=>q[0]>230&&Math.abs(q[1]-110)<5)));
 assert.ok(paths.every(p=>p.every(q=>Math.abs(q[1]-110)<8||Math.abs(q[0]-145)<8||Math.abs(q[1]-(.48*q[0]+22))<8)),JSON.stringify(paths));
 const geo=[[23.181,88.56],[23.1812,88.562],[23.1797,88.5621],[23.1799,88.5601]];
 const project=I.calibrate(poly,geo);
 poly.forEach((p,i)=>assert.ok(C.distance(project(p),geo[i])<.01));
 assert.ok(paths.map(p=>I.transform(p,project,C)).some(Boolean));
 assert.throws(()=>I.calibrate([poly[0],poly[2],poly[1],poly[3]],geo));
 assert.throws(()=>I.calibrate(poly,[geo[0],geo[3],geo[2],geo[1]]));
 const blank=new Uint8ClampedArray(d.length).fill(255);assert.deepEqual(I.detect(blank,w,h,poly),[]);
});
test('four-point calibration handles rotation, skew and unequal scale without shifting landmarks',()=>{
 const img=[[12,16],[218,29],[206,183],[27,194]],geo=[[23.181,88.56],[23.1812,88.562],[23.1796,88.5622],[23.1799,88.5598]];
 const f=I.calibrate(img,geo);img.forEach((p,i)=>assert.ok(C.distance(f(p),geo[i])<.01));assert.ok(f([110,100]).every(Number.isFinite));
 assert.throws(()=>I.calibrate(img,geo.slice(0,3)));
});
test('pencil preserves outside span and refuses to overwrite a protected junction',()=>{
 const p=[[23.18,88.56],[23.18,88.5602],[23.18,88.5604],[23.18,88.5606]],a=C.distance(p[0],p[1]),b=a+C.distance(p[1],p[2]);
 const q=C.replaceSection(p,a,b,[[23.180045,88.5603]],[]);
 assert.notDeepEqual(q,p);assert.deepEqual(q[0],p[0]);assert.deepEqual(q.at(-1),p.at(-1));assert.ok(q.some(x=>C.distance(x,p[1])<.01));assert.ok(q.some(x=>C.distance(x,p[2])<.01));
 assert.equal(C.replaceSection(p,a,b,[[23.180045,88.5603]],[a+(b-a)/2]),p);
});
test('image importer is explicit and admin-only, and new roads require review',()=>{
 const rules=fs.readFileSync('firestore.pandals.rules','utf8'),html=fs.readFileSync('index.html','utf8');
 assert.match(rules,/function validAdminImportedRoad\(id\)[\s\S]*?return admin\(\)/);
 assert.match(rules,/allow create: if validNewRoad\(id\) \|\| validAdminImportedRoad\(id\)/);
 assert.match(html,/id="btn-map-import" hidden/);assert.match(html,/id="map-import-rights" type="checkbox"/);assert.doesNotMatch(html,/id="map-import-tolerance"|PujaMapImport.pick\(/);assert.match(html,/0 \/ 4 pairs matched/);
});
test('admin can pair four points sequentially and preview without a database write',async()=>{
 const vm=require('node:vm'),w=240,h=200,d=new Uint8ClampedArray(w*h*4);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const v=(Math.abs(y-100)<6||Math.abs(x-120)<6)?160:245;d.set([v,v,v,255],(y*w+x)*4);}
 const elements=new Map(),sources=new Map(),layers=new Map(),ctxDraw={drawImage(){},getImageData(){return {data:d,width:w,height:h}},putImageData(){},beginPath(){},moveTo(){},lineTo(){},closePath(){},stroke(){},arc(){},fill(){},fillText(){}};
 function el(id){if(!elements.has(id))elements.set(id,{hidden:true,disabled:false,style:{},dataset:{},value:'',checked:false,files:[],options:[],add(o){this.options.push(o)},replaceChildren(){this.options=[]},getContext(){return ctxDraw},getBoundingClientRect(){return {left:0,top:0,width:w,height:h}}});return elements.get(id);}
 const map={isStyleLoaded:()=>true,getSource:id=>sources.get(id),addSource:(id,s)=>sources.set(id,{data:s.data,setData(v){this.data=v}}),getLayer:id=>layers.get(id),addLayer:l=>layers.set(l.id,l)};
 const env={PujaRoadCore:C,PujaRoadImageCore:I,document:{getElementById:el,body:{classList:{toggle(){}}}},currentAuth:{role:'admin'},backend:{auth:{currentUser:{emailVerified:true}}},map,requirePujaAdmin:()=>true,PujaRoadMapper:{closeAdmin:()=>true,close(){},closeReport(){}},closeToolboxWindow(){},switchTab(){},Option:function(t,v){this.text=t;this.value=v},URL:{createObjectURL:()=>'',revokeObjectURL(){}},Image:class{width=w;height=h;async decode(){}},console,setTimeout};
 env.window=env;vm.runInNewContext(fs.readFileSync('road-image-import.js','utf8'),env);const M=env.PujaMapImport;M.open();el('map-import-rights').checked=true;el('map-import-file').files=[{size:100,type:'image/png'}];await M.load();
 const image=[[20,20],[220,20],[220,180],[20,180]],geo=[[23.181,88.56],[23.181,88.562],[23.179,88.562],[23.179,88.56]];
 for(let i=0;i<4;i++){M.clickImage({clientX:image[i][0],clientY:image[i][1]});assert.equal(el('map-import-panel').dataset.picking,'true');assert.equal(M.handleMapClick({lngLat:{lat:geo[i][0],lng:geo[i][1]}}),true);assert.equal(el('map-import-panel').dataset.picking,'false');}
 assert.equal(el('map-import-progress').textContent,'4 / 4 pairs matched');assert.equal(el('map-import-detect').disabled,false);
 await M.detect();const features=sources.get('puja-map-import').data.features;assert.equal(features.filter(x=>x.properties.kind==='anchor').length,4);assert.ok(features.filter(x=>x.properties.kind==='road').length>=4);assert.equal(el('map-import-results').hidden,false);
 M.undo();assert.equal(el('map-import-progress').textContent,'3 / 4 pairs matched');assert.equal(sources.get('puja-map-import').data.features.filter(x=>x.properties.kind==='road').length,0);
 env.currentAuth.role='user';M.syncAuth();assert.equal(el('map-import-panel').hidden,true);assert.equal(sources.get('puja-map-import').data.features.length,0);
});
