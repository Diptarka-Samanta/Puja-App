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
 function el(id){if(!elements.has(id))elements.set(id,{hidden:true,disabled:false,style:{},dataset:{},scrollLeft:0,scrollTop:0,clientWidth:w,clientHeight:h,value:'',checked:false,files:[],options:[],add(o){this.options.push(o)},replaceChildren(){this.options=[]},getContext(){return ctxDraw},getBoundingClientRect(){if(id==='map-import-canvas'){const scale=parseFloat(this.style.width||'100')/100,box=el('map-import-image-scroll');return {left:-box.scrollLeft,top:-box.scrollTop,width:w*scale,height:h*scale};}return {left:0,top:0,width:w,height:h}},addEventListener(name,fn,opts){this[name]=fn;this[name+'Options']=opts;}});return elements.get(id);}
 const markers=[];class Marker{constructor(opts){this.opts=opts;markers.push(this)}setLngLat(p){this.p=p;return this}addTo(){return this}on(name,fn){this[name]=fn;return this}getLngLat(){return {lng:this.p[0],lat:this.p[1]}}remove(){this.removed=true;}}
 const map={isStyleLoaded:()=>true,getSource:id=>sources.get(id),addSource:(id,s)=>sources.set(id,{data:s.data,setData(v){this.data=v}}),getLayer:id=>layers.get(id),addLayer:l=>layers.set(l.id,l),removeLayer:id=>layers.delete(id),removeSource:id=>sources.delete(id),setPaintProperty(){}};
 const db=new Map([['existing',{name:'Previously published'}]]);let txCount=0,failWrite=false;
 let lastRectify=null;const env={mapboxgl:{Marker},PujaRoadCore:C,PujaRoadImageCore:{...I,rectify(...args){lastRectify={points:JSON.parse(JSON.stringify(args[3])),geo:JSON.parse(JSON.stringify(args[4])),context:args[5]};return I.rectify(...args)}},document:{getElementById:el,createElement:()=>({width:0,height:0,getContext:()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){}}),toDataURL:()=> 'data:image/png;base64,synthetic'}),body:{classList:{toggle(){}}}},currentAuth:{role:'admin'},backend:{pandal:{},auth:{currentUser:{emailVerified:true}},f:{doc:(_,col,id)=>col+'/'+id,serverTimestamp:()=>123,runTransaction:async(_,fn)=>{txCount++;const writes=[];await fn({get:async id=>({exists:()=>db.has(id)}),set:(id,v)=>writes.push([id,v])});if(failWrite)throw Error('simulated transaction failure');for(const [id,v] of writes)db.set(id,v);}}},crypto:require('node:crypto').webcrypto,map,confirm:()=>true,requirePujaAdmin:()=>true,PujaRoadMapper:{closeAdmin:()=>true,close(){},closeReport(){}},closeToolboxWindow(){},switchTab(){},Option:function(t,v){this.text=t;this.value=v},URL:{createObjectURL:()=>'',revokeObjectURL(){}},Image:class{width=w;height=h;async decode(){}},console,setTimeout};
 env.window=env;vm.runInNewContext(fs.readFileSync('road-image-import.js','utf8'),env);const M=env.PujaMapImport;M.open();el('map-import-rights').checked=true;el('map-import-file').files=[{size:100,type:'image/png'}];await M.load();
 M.zoomImage(1);assert.equal(el('map-import-canvas').style.width,'200%');assert.equal(el('map-import-zoom-level').textContent,'200%');M.zoomImage(0);assert.equal(el('map-import-canvas').style.width,'100%');
 const box=el('map-import-image-scroll'),cv=el('map-import-canvas');assert.equal(box.wheelOptions.passive,false);let prevented=0,stopped=0;const target={clientX:47,clientY:152,deltaY:-120,deltaMode:0,preventDefault(){prevented++},stopPropagation(){stopped++}};
 const pixel=()=>{const b=cv.getBoundingClientRect();return [(target.clientX-b.left)/b.width*w,(target.clientY-b.top)/b.height*h];};
 const before=pixel();box.wheel(target);assert.ok(parseFloat(cv.style.width)>100);assert.ok(Math.hypot(...pixel().map((v,i)=>v-before[i]))<1e-8);
 box.wheel(target);assert.ok(Math.hypot(...pixel().map((v,i)=>v-before[i]))<1e-8);const zoomed=parseFloat(cv.style.width);box.wheel({...target,deltaY:120});assert.ok(parseFloat(cv.style.width)<zoomed);assert.ok(Math.hypot(...pixel().map((v,i)=>v-before[i]))<1e-8);assert.equal(prevented,3);assert.equal(stopped,3);M.zoomImage(0);assert.equal(box.scrollLeft,0);assert.equal(box.scrollTop,0);
 const image=[[20,20],[220,20],[220,180],[20,180]],geo=[[23.181,88.56],[23.181,88.562],[23.179,88.562],[23.179,88.56]];
 for(let i=0;i<4;i++){M.clickImage({clientX:image[i][0],clientY:image[i][1]});assert.equal(el('map-import-panel').dataset.picking,'true');assert.equal(M.handleMapClick({lngLat:{lat:geo[i][0],lng:geo[i][1]}}),true);assert.equal(el('map-import-panel').dataset.picking,'false');}
 assert.equal(el('map-import-progress').textContent,'4 / 4 pairs matched');
 assert.equal(el('map-import-panel').dataset.unlocked,'true');assert.equal(el('map-import-detect').disabled,true);assert.ok(sources.has('puja-map-image-overlay'));assert.equal(M.draftLines().length,0);
 assert.equal(markers.filter(m=>!m.removed).length,4);assert.ok(markers.at(-1).opts.element.className.includes('image-side'));
 await M.detect();assert.equal(M.draftLines().length,0);
 const fixed=JSON.stringify(sources.get('puja-map-import').data.features.filter(f=>f.properties.kind==='anchor'));
 const moved=I.calibrate(image,geo)([25,23]);const marker=markers[0];marker.setLngLat([moved[1],moved[0]]);marker.dragend();assert.equal(JSON.stringify(sources.get('puja-map-import').data.features.filter(f=>f.properties.kind==='anchor')),fixed);
 assert.ok(C.distance([marker.getLngLat().lat,marker.getLngLat().lng],geo[0])<.01);assert.match(el('map-import-status').textContent,/corrected/);
 assert.equal(M.moveImagePoint(0,geo[2]),false);M.togglePoints();assert.equal(el('map-import-detect').disabled,false);assert.equal(M.draftLines().length,0);
 await M.detect();const features=sources.get('puja-map-import').data.features;assert.equal(features.filter(x=>x.properties.kind==='anchor').length,4);assert.ok(features.filter(x=>x.properties.kind==='road').length>=4);assert.equal(el('map-import-results').hidden,false);
 assert.ok(features.filter(f=>f.properties.kind==='road').every(f=>f.properties.color==='#ffc400'));
 const project=p=>[(p[1]-88.56)*1e6,(p[0]-23.179)*1e6],point=(lat,lng)=>[lat,lng];
 const baseCount=M.draftLines().length,manual=[point(23.18065,88.56035),point(23.18065,88.56065),point(23.18065,88.56085)];
 assert.equal(M.pencilStroke(manual,project,10),true);assert.equal(M.draftLines().length,baseCount+1);
 const manualId=M.currentDraft().id;assert.equal(M.currentDraft().origin,'manual');
 const blue=sources.get('puja-map-import').data.features.find(f=>f.properties.id===manualId);assert.equal(blue.properties.color,'#008fc9');
 M.toggleGenerated();assert.ok(sources.get('puja-map-import').data.features.filter(f=>f.properties.kind==='road').every(f=>f.properties.origin==='manual'));
 assert.equal(M.eraseAcross([project(manual[1])],project,16),true);assert.equal(M.draftLines().length,baseCount+2);M.undoArea();assert.equal(M.draftLines().length,baseCount+1);assert.equal(M.currentDraft().origin,'manual');
 M.toggleGenerated();assert.ok(sources.get('puja-map-import').data.features.some(f=>f.properties.origin==='generated'));
 const generated=M.draftLines().find(d=>d.id!==manualId&&C.length(d.points)>20),mid=generated.points[Math.floor(generated.points.length/2)];const dot=generated.points.length>2?mid:generated.points[0].map((v,i)=>(v+generated.points[1][i])/2);
 assert.equal(M.pencilStroke([dot],project,10,true),true);assert.ok(sources.get('puja-map-import').data.features.some(f=>f.properties.kind==='dot'));M.undoArea();
 // Starting on a generated road and ending off it must retain the pencil stroke.
 assert.equal(M.pencilStroke([dot,[23.18035,88.56035]],project,10),true);assert.equal(M.currentDraft().origin,'manual');M.undoArea();
 // One brush touching both generated and manual draft roads erases both; undo restores both.
 const beforeBrush=M.draftLines().length;assert.equal(M.eraseAcross([project(dot),project(manual[1])],project,18),true);M.undoArea();assert.equal(M.draftLines().length,beforeBrush);
 M.undoArea();assert.equal(M.draftLines().length,baseCount);
 // Two touching blue sections can be merged, including short connecting paths.
 M.toggleGenerated();assert.equal(M.pencilStroke(manual,project,10),true);
 assert.equal(M.pencilStroke([manual.at(-1),[23.18065,88.561]],project,10),true);
 assert.equal(M.mergeTouching(),true);assert.equal(M.draftLines().length,baseCount+1);assert.equal(M.currentDraft().category,'');
 M.undoArea();assert.equal(M.draftLines().length,baseCount+2);M.undoArea();M.undoArea();assert.equal(M.draftLines().length,baseCount);M.toggleGenerated();

 const beforeMove=M.draftLines();M.togglePoints();M.setAdjustSide('map');assert.equal(el('map-import-panel').dataset.unlocked,'true');assert.equal(el('map-import-detect').disabled,true);
 assert.equal(M.movePoint(0,[23.18105,88.55998]),true);assert.equal(M.draftLines().length,beforeMove.length);assert.notEqual(JSON.stringify(M.draftLines()[0].points),JSON.stringify(beforeMove[0].points));
 assert.equal(M.movePoint(0,geo[2]),false);await M.save();assert.equal(txCount,0);M.togglePoints();assert.equal(el('map-import-panel').dataset.unlocked,'false');
 M.undo();assert.equal(el('map-import-progress').textContent,'3 / 4 pairs matched');assert.equal(sources.get('puja-map-import').data.features.filter(x=>x.properties.kind==='road').length,0);
 M.clickImage({clientX:20,clientY:180});M.handleMapClick({lngLat:{lat:23.179,lng:88.56}});M.togglePoints();await M.detect();
 el('map-import-source').value='Synthetic fixture';
 await M.save();assert.equal(txCount,0);
 const original=M.draftLines();assert.ok(original.length>=4);
 const first=original[0];assert.equal(M.eraseDraft(first.id,[]),true);assert.equal(M.draftLines().length,original.length-1);
 const second=M.draftLines()[0];const patch=d=>({name:d.name,category:'foot',color:C.COLORS[0],direction:'both',width:0,points:d.points,circles:[]});
 assert.equal(M.stageDraft(second.id,{...patch(second),name:'Other road reviewed'}),true);
 M.undoArea();assert.equal(M.draftLines().length,original.length);assert.equal(M.draftLines().find(d=>d.id===second.id).name,'Other road reviewed');
 for(const d of M.draftLines()){if(C.validTrace(d.points))assert.equal(M.stageDraft(d.id,patch(d)),true);else M.eraseDraft(d.id,[]);}
 const n=M.draftLines().length;assert.ok(n>0);assert.equal(db.size,1);
 failWrite=true;await M.save();assert.equal(db.size,1);assert.equal(M.draftLines().length,n);
 failWrite=false;await M.saveOne();assert.equal(db.size,2);assert.equal(M.draftLines().length,n-1);await M.save();assert.equal(db.size,n+1);assert.equal(M.draftLines().length,0);assert.equal(db.get('existing').name,'Previously published');
 assert.ok([...db.entries()].filter(([k])=>k!=='existing').every(([,v])=>v.verified===false&&v.importSource==='Synthetic fixture'&&typeof v.turnMarkers==='string'));

 // Coordinate frame stays fixed and is never automatically filled by the whole screenshot.
 M.close(true);M.open();assert.equal(M.setMethod('coordinates'),true);
 geo.forEach((p,i)=>el('map-import-coord-'+i).value=p.join(', '));assert.equal(M.applyCoordinates(),true,el('map-import-status').textContent);
 assert.equal(M.active(),false);assert.equal(el('map-import-panel').dataset.area,'false');assert.equal(el('map-import-detect').disabled,true);
 const frame=()=>JSON.stringify(sources.get('puja-map-import').data.features.filter(f=>['anchor','boundary'].includes(f.properties.kind)));
 const fixedFrame=frame();assert.equal(sources.get('puja-map-import').data.features.filter(f=>f.properties.kind==='anchor').length,4);
 assert.equal(sources.has('puja-map-image-overlay'),false);
 el('map-import-rights').checked=true;el('map-import-file').files=[{size:100,type:'image/png'}];await M.load();
 assert.equal(M.active(),false);assert.equal(sources.has('puja-map-image-overlay'),false);assert.equal(frame(),fixedFrame);assert.equal(el('map-import-detect').disabled,true);
 for(const p of image)M.clickImage({clientX:p[0],clientY:p[1]});
 assert.equal(M.active(),true);assert.equal(el('map-import-panel').dataset.unlocked,'true');assert.ok(sources.has('puja-map-image-overlay'));assert.equal(M.draftLines().length,0);assert.equal(frame(),fixedFrame);
 assert.deepEqual(lastRectify.points,image);assert.equal(lastRectify.context,false);assert.equal(M.movePoint(0,[23.18105,88.56]),false);assert.equal(frame(),fixedFrame);
 const pointer=(x,y)=>({pointerId:1,clientX:x,clientY:y,button:0,isPrimary:true,preventDefault(){}});
 M.sourcePointerDown(pointer(20,20));M.sourcePointerMove(pointer(25,25));M.sourcePointerUp(pointer(25,25));assert.deepEqual(lastRectify.points[0],[25,25]);assert.deepEqual(lastRectify.points[1],[220,20]);assert.equal(frame(),fixedFrame);
 // The side handle moves both adjacent corners, but not the geographic reference points.
 M.sourcePointerDown(pointer(122.5,22.5));M.sourcePointerMove(pointer(122.5,28.5));M.sourcePointerUp(pointer(122.5,28.5));assert.deepEqual(lastRectify.points[0],[25,31]);assert.deepEqual(lastRectify.points[1],[220,26]);assert.equal(frame(),fixedFrame);
 M.togglePoints();assert.equal(el('map-import-detect').disabled,false);await M.detect();assert.ok(M.draftLines().length>=4);assert.equal(frame(),fixedFrame);
 el('map-import-source').value='Synthetic coordinate fixture';for(const d of M.draftLines()){if(C.validTrace(d.points))assert.equal(M.stageDraft(d.id,patch(d)),true);else M.eraseDraft(d.id,[]);}await M.save();
 assert.equal(M.draftLines().length,0);assert.equal(frame(),fixedFrame);assert.equal(el('map-import-detect').disabled,true);
 M.close(true);M.open();assert.equal(M.setMethod('manual'),true);
 env.currentAuth.role='user';M.syncAuth();assert.equal(el('map-import-panel').hidden,true);assert.equal(sources.get('puja-map-import').data.features.length,0);assert.equal(sources.has('puja-map-image-overlay'),false);
});
test('transparent overlay clips outside the aligned four-point region',()=>{
 const w=100,h=100,data=new Uint8ClampedArray(w*h*4);data.fill(255);
 const p=[[10,10],[90,20],[80,90],[20,80]],g=[[23.181,88.56],[23.1812,88.562],[23.1798,88.5619],[23.1796,88.5602]];
 const r=I.rectify(data,w,h,p,g);assert.equal(r.coordinates.length,4);let transparent=0,opaque=0;for(let i=3;i<r.data.length;i+=4){if(r.data[i]===0)transparent++;if(r.data[i]===255)opaque++;}assert.ok(transparent>0);assert.ok(opaque>0);assert.ok(opaque>transparent);
 const expanded=I.rectify(data,w,h,p,g,true);assert.notDeepEqual(r.coordinates,expanded.coordinates);
 const convert=I.calibrate(p,g),inverse=I.unprojectImage(p,g),pixel=[42.3,73.2],back=inverse(convert(pixel));assert.ok(Math.hypot(back[0]-pixel[0],back[1]-pixel[1])<.001);
});
test('road brush removes a middle span, keeps both ends and leaves neighboring lines unchanged',()=>{
 const path=[[0,0],[100,0]],neighbor=[[0,6],[100,6]],brush=[[50,0]];
 const parts=I.eraseLine(path,p=>p,brush,10);
 assert.equal(parts.length,2);assert.deepEqual(parts[0],[[0,0],[40,0]]);assert.deepEqual(parts[1],[[60,0],[100,0]]);assert.deepEqual(path,[[0,0],[100,0]]);assert.deepEqual(neighbor,[[0,6],[100,6]]);
 const trimmed=I.eraseLine(path,p=>p,[[0,0]],10);assert.deepEqual(trimmed,[[[10,0],[100,0]]]);
 assert.deepEqual(I.eraseLine(path,p=>p,[[50,0]],60),[]);
});

test('high resolution images are downsampled for detection but paths retain original pixel coordinates',()=>{
 const w=1500,h=600,d=new Uint8ClampedArray(w*h*4);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const gray=Math.abs(y-300)<12||Math.abs(x-750)<12?160:245;d.set([gray,gray,gray,255],(y*w+x)*4);}
 const poly=[[100,100],[1400,100],[1400,500],[100,500]],paths=I.detectFull(d,w,h,poly,true);assert.ok(paths.length>=4);assert.ok(paths.every(p=>p.every(q=>I.inside(q,poly))));assert.ok(paths.some(p=>p.some(q=>q[0]>1200&&Math.abs(q[1]-300)<10)));
});

test('pasted coordinate pairs accept decimal lat-long and validate clockwise non-crossing order',()=>{
 assert.deepEqual(I.parseCoordinate('23.180000, 88.560000'),[23.18,88.56]);
 assert.deepEqual(I.parseCoordinate(' -23.5  88.25 '),[-23.5,88.25]);
 assert.throws(()=>I.parseCoordinate('23, invalid'));assert.throws(()=>I.parseCoordinate('88.56, 23.18'));
 const p=['23.181,88.56','23.181,88.562','23.179,88.562','23.179,88.56'];assert.equal(I.validateCoordinates(p).length,4);assert.throws(()=>I.validateCoordinates([p[0],p[2],p[1],p[3]]));assert.throws(()=>I.validateCoordinates(p.slice().reverse()));
 assert.deepEqual(I.imageEdges(240,200),[[0,0],[239,0],[239,199],[0,199]]);
});

test('coordinate alignment uses only the selected interior region, not surrounding screenshot pixels',()=>{
 const w=120,h=100,data=new Uint8ClampedArray(w*h*4),p=[[25,20],[95,20],[95,80],[25,80]],g=[[23.181,88.56],[23.181,88.562],[23.179,88.562],[23.179,88.56]];
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)data.set(x>=25&&x<=95&&y>=20&&y<=80?[10,180,70,255]:[245,0,0,255],(y*w+x)*4);
 const r=I.rectify(data,w,h,p,g,false);let opaque=0;for(let i=0;i<r.data.length;i+=4)if(r.data[i+3]){opaque++;assert.ok(r.data[i]<100,'screenshot margin leaked into selected overlay');}assert.ok(opaque>100);
});
