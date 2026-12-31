const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
test('GPS drafts, overlapping lease rejection, confirmed publication and admin-only control (mock)', async()=>{
  const nodes=new Map(),db=new Map(),listeners=new Map();let gps;
  class Element{constructor(){this.children=[];this.options=[];this.dataset={};this.value='';this.hidden=false;this.disabled=false;this.checked=true;this.style={};this.textContent='';}append(...x){this.children.push(...x);this.options.push(...x);}replaceChildren(){this.children=[];this.options=[];}}
  const element=id=>{if(!nodes.has(id))nodes.set(id,new Element());return nodes.get(id);};
  element('road-admin-panel').hidden=true;element('road-report-panel').hidden=true;
  element('road-category').options.push({value:''});element('road-filter').options.push({value:'all'});element('road-filter').value='all';
  const now=()=>Date.now(),timestamp=n=>({toMillis:()=>n});
  const snap=key=>({exists:()=>db.has(key),data:()=>db.get(key)});
  let chain=Promise.resolve();
  const backend={pandal:{},auth:{currentUser:{uid:'walker',emailVerified:true}},f:{
    doc:(_,col,id)=>col+'/'+id,collection:(_,col)=>col,Timestamp:{fromMillis:timestamp},serverTimestamp:()=>timestamp(now()),
    onSnapshot:(col,opts,cb)=>{listeners.set(col,cb);return()=>listeners.delete(col);},
    runTransaction:(_,fn)=>{const result=chain.then(async()=>{const writes=[];const res=await fn({get:async k=>snap(k),set:(k,v)=>writes.push([k,v]),delete:k=>writes.push([k,undefined])});for(const [k,v] of writes)v===undefined?db.delete(k):db.set(k,v);return res;});chain=result.catch(()=>{});return result;},
    setDoc:async(k,v)=>db.set(k,v),updateDoc:async(k,patch)=>db.set(k,{...db.get(k),...patch}),deleteDoc:async k=>db.delete(k),
    query:(col)=>col,where:()=>{},limit:()=>{},getDocs:async col=>({docs:[...db].filter(([k,v])=>k.startsWith(col+'/')&&v.status==='pending').map(([k,v])=>({id:k.split('/')[1],data:()=>v}))})
  }};
  const ctx=vm.createContext({console,window:null,document:{getElementById:element,createElement:()=>new Element()},backend,currentAuth:{role:'user'},map:null,isSimulating:false,isSecureContext:true,navigator:{geolocation:{watchPosition:cb=>{gps=cb;return 1;},clearWatch:()=>{gps=null;}}},crypto:require('node:crypto').webcrypto,confirm:()=>true,requirePujaVerifiedAccount:()=>true,requirePujaAdmin:()=>false,showToast:()=>{},switchTab:()=>{},closeToolboxWindow:()=>{},setInterval:()=>1,clearInterval:()=>{},addEventListener:()=>{},getModeMeta:()=>({speedKmH:4.5,trafficMul:1}),readablePujaError:e=>e.message});
  ctx.window=ctx;
  for(const file of ['road-core.js','road-image-core.js','road-mapper.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'..',file),'utf8'),ctx);
  const M=ctx.PujaRoadMapper,C=ctx.PujaRoadCore;
  M.sync();listeners.get('community_roads')({metadata:{fromCache:false,hasPendingWrites:false},docs:[]});M.open();
  const first=[24,88],second=[24,88.00018],cell=C.cellId(first);
  db.set('road_recording_locks/'+cell,{uid:'other',sessionId:'other-session',expiresAt:timestamp(now()+120000)});
  await M.startRecording();gps({coords:{latitude:first[0],longitude:first[1],accuracy:5},timestamp:now()-10000});
  await chain;await new Promise(resolve=>setImmediate(resolve));
  assert.match(element('road-status').textContent,/Another user/);
  assert.equal([...db.keys()].filter(k=>k.startsWith('community_roads/')).length,0);
  await M.discard(false);assert.equal(db.get('road_recording_locks/'+cell).uid,'other');db.clear();
  await M.startRecording();gps({coords:{latitude:first[0],longitude:first[1],accuracy:5},timestamp:now()-10000});
  await chain;await new Promise(resolve=>setImmediate(resolve));
  assert.equal([...db.keys()].filter(k=>k.startsWith('road_recording_locks/')).length,9);
  gps({coords:{latitude:second[0],longitude:second[1],accuracy:5},timestamp:now()});
  await chain;await new Promise(resolve=>setImmediate(resolve));
  assert.equal([...db.keys()].filter(k=>k.startsWith('community_roads/')).length,0);
  await M.stopRecording();element('road-name').value='Test passage';element('road-color').value=C.COLORS[0];
  await M.publish({preventDefault(){}});assert.match(element('road-status').textContent,/select a road category/);
  element('road-category').value='cycle';await M.publish({preventDefault(){}});
  const roads=[...db].filter(([k])=>k.startsWith('community_roads/'));
  assert.equal(roads.length,1);assert.equal(roads[0][1].verified,false);assert.equal(roads[0][1].category,'cycle');assert.equal(roads[0][1].joinNearby,false);
  assert.equal([...db.keys()].filter(k=>k.startsWith('road_recording_locks/')).length,0);
  assert.equal(M.candidate({lat:24,lng:88},{lat:24,lng:88.00018},[],'walk'),null);
  const [key,value]=roads[0];listeners.get('community_roads')({metadata:{fromCache:false,hasPendingWrites:false},docs:[{id:key.split('/')[1],data:()=>({...value,verified:true})}]});
  assert.ok(M.candidate({lat:24,lng:88},{lat:24,lng:88.00018},[],'walk'));
  assert.equal(M.candidate({lat:24,lng:88},{lat:24,lng:88.00018},[],'car'),null);
  assert.equal(element('road-library').children[0].children.length,2);
  assert.equal(element('road-library').children[0].children[1].textContent,'Report');
  // Normal users can complain but cannot get the admin UI or edit a published road.
  const roadId=key.split('/')[1];db.set(key,{...value,verified:true});
  M.openAdmin(roadId);assert.equal(element('road-admin-panel').hidden,true);
  M.openReport(roadId);element('road-report-kind').value='name';element('road-report-detail').value='Please correct the street name.';
  await M.submitReport({preventDefault(){}});assert.equal([...db.keys()].filter(k=>k.startsWith('road_reports/')).length,1);
  assert.equal(db.get(key).name,value.name);
  ctx.currentAuth.role='admin';ctx.requirePujaAdmin=()=>true;M.syncAuth();assert.equal(element('btn-admin-roads').hidden,false);
  M.openAdmin(roadId);assert.equal(element('road-admin-form').hidden,false);
  element('road-admin-name').value='Corrected passage';element('road-admin-color').value=C.COLORS[1];element('road-admin-width').value='3';
  await M.saveAdmin({preventDefault(){}});assert.equal(db.get(key).name,'Corrected passage');assert.equal(db.get(key).width,3);
  assert.equal(db.get(key).verified,false);assert.equal(db.get(key).geometry,value.geometry);
  const revisions=[...db].filter(([k])=>k.startsWith('community_road_revisions/'));
  assert.equal(revisions.length,1);assert.equal(revisions[0][1].before.name,value.name);
  await M.verifySelected();assert.equal(db.get(key).verified,true);
  assert.equal([...db.keys()].filter(k=>k.startsWith('community_roads/')).length,1);
  // The image workbench uses the same toolbar/form and restores their original parents.
  const move=(parent,node,before=null)=>{if(node.parentNode){const old=node.parentNode.children;old.splice(old.indexOf(node),1);}const n=before?parent.children.indexOf(before):-1;parent.children.splice(n<0?parent.children.length:n,0,node);node.parentNode=parent;};
  for(const id of ['road-admin-panel','road-admin-toolbar','map-import-editor-host','map-import-toolbar-host','road-admin-form','workbench-test-root']){
    const node=element(id);node.appendChild=child=>move(node,child);node.insertBefore=(child,before)=>move(node,child,before);node.querySelectorAll=()=>[];node.setAttribute=()=>{};
    Object.defineProperty(node,'nextSibling',{get(){return node.parentNode?.children[node.parentNode.children.indexOf(node)+1]||null;}});
  }
  for(const mode of ['pan','bend','ends','pencil','eraser','remove'])element('road-mode-'+mode).setAttribute=()=>{};
  const root=element('workbench-test-root'),adminPanel=element('road-admin-panel'),toolbar=element('road-admin-toolbar'),form=element('road-admin-form');
  root.appendChild(adminPanel);adminPanel.appendChild(toolbar);adminPanel.appendChild(form);
  assert.equal(M.mountWorkbench(true),true);assert.equal(adminPanel.parentNode,element('map-import-editor-host'));assert.equal(toolbar.parentNode,element('map-import-toolbar-host'));assert.equal(toolbar.hidden,false);assert.equal(form.hidden,false);
  assert.equal(M.mountWorkbench(false),false);assert.equal(adminPanel.parentNode,root);assert.equal(toolbar.parentNode,adminPanel);assert.equal(adminPanel.children.indexOf(toolbar)<adminPanel.children.indexOf(form),true);
  // Mouse and touch gestures use the same pointer protocol, and do not write until save.
  const handlers=new Map(),source=new Map(),layers=new Map();
  let captured=null,pan=true,zoom=true;
  const canvas={style:{},getBoundingClientRect:()=>({left:0,top:0}),addEventListener:(n,fn)=>handlers.set(n,fn),removeEventListener:n=>handlers.delete(n),setPointerCapture:id=>captured=id,hasPointerCapture:id=>captured===id,releasePointerCapture:()=>captured=null};
  const control=(read,write)=>({isEnabled:read,disable:()=>write(false),enable:()=>write(true)});
  ctx.map={isStyleLoaded:()=>true,getCanvas:()=>canvas,getSource:id=>source.get(id),addSource:(id,d)=>source.set(id,{data:d.data,setData(data){this.data=data;}}),getLayer:id=>layers.get(id),addLayer:d=>layers.set(d.id,d),fitBounds(){},getZoom:()=>18,queryRenderedFeatures:()=>[],project:([lng,lat])=>({x:(lng-88)*1e6,y:(24-lat)*1e6}),unproject:([x,y])=>({lng:88+x/1e6,lat:24-y/1e6}),dragPan:control(()=>pan,v=>pan=v),touchZoomRotate:control(()=>zoom,v=>zoom=v)};
  const fire=(type,x,y,kind='mouse')=>handlers.get(type)({pointerId:1,pointerType:kind,isPrimary:true,button:0,clientX:x,clientY:y,preventDefault(){},stopImmediatePropagation(){}});
  const line=()=>source.get('puja-road-edit-preview').data.features.find(x=>x.properties.kind==='line').geometry.coordinates;
  M.render();
  const original=JSON.stringify(db.get(key)),oldLine=JSON.stringify(line());
  M.setEditMode('bend');fire('pointerdown',90,0);assert.equal(pan,false);fire('pointermove',90,22);fire('pointerup',90,22);
  assert.equal(pan,true);assert.equal(zoom,true);assert.notEqual(JSON.stringify(line()),oldLine);assert.equal(JSON.stringify(db.get(key)),original);
  M.undoAdminStep();assert.equal(JSON.stringify(line()),oldLine);
  M.setEditMode('bend');fire('pointerdown',90,0,'touch');fire('pointermove',90,22,'touch');fire('pointerup',90,22,'touch');
  M.setEditMode('ends');fire('pointerdown',180,0);fire('pointermove',210,0);fire('pointerup',210,0);assert.ok(line().at(-1)[0]>88.0002);
  M.setEditMode('circle');const midpoint=line()[Math.floor(line().length/2)],screen=ctx.map.project(midpoint);fire('pointerdown',screen.x,screen.y,'touch');fire('pointerup',screen.x,screen.y,'touch');
  assert.ok(source.get('puja-road-edit-preview').data.features.some(x=>x.properties.kind==='circle'));
  const controlPoint=source.get('puja-road-edit-preview').data.features.find(x=>x.properties.kind==='circle').geometry.coordinates;
  const cxy=ctx.map.project(controlPoint),beforeErase=JSON.stringify(line());
  M.setEditMode('eraser');fire('pointerdown',cxy.x,cxy.y);fire('pointerup',cxy.x,cxy.y);
  assert.equal(JSON.stringify(line()),beforeErase);
  assert.equal(source.get('puja-road-edit-preview').data.features.filter(x=>x.properties.kind==='circle').length,0);
  M.undoAdminStep();
  assert.ok(source.get('puja-road-edit-preview').data.features.some(x=>x.properties.kind==='circle'));
  assert.equal(JSON.stringify(db.get(key)),original);
  await M.saveAdmin({preventDefault(){}});assert.notEqual(db.get(key).geometry,value.geometry);assert.equal(db.get(key).verified,false);assert.equal(typeof db.get(key).turnMarkers,'string');assert.ok(C.decodeCircles(db.get(key).turnMarkers).length);
  M.setEditMode('ends');const ep=ctx.map.project(line()[0]);fire('pointerdown',ep.x,ep.y);assert.equal(pan,false);fire('pointercancel',ep.x,ep.y);assert.equal(pan,true);
  assert.equal([...db.keys()].filter(k=>k.startsWith('community_roads/')).length,1);

  // Import workspace uses the same one-road editor without touching Firestore.
  const drafts=[{id:'a',name:'Draft A',category:'',color:C.COLORS[0],direction:'both',width:0,points:[[24,88],[24,88.0004]],circles:null},{id:'b',name:'Draft B',category:'',color:C.COLORS[0],direction:'both',width:0,points:[[24.00002,88],[24.00002,88.0004]],circles:null}];
  const beforeArea=JSON.stringify([...db]);let staged=null,erased=null;
  ctx.PujaMapImport={active:()=>true,render(){},draftLines:()=>drafts,currentDraft:()=>drafts[1],stageDraft:(id,p)=>{staged={id,p};return true},eraseDraft:(id,p)=>{erased={id,p};return true}};
  assert.equal(M.openDraft(drafts[0]),true);assert.equal(M.activeDraftId(),'a');assert.equal(element('road-mode-remove').hidden,false);
  M.setEditMode('pencil');fire('pointerdown',100,0);fire('pointerup',100,0);
  assert.ok(source.get('puja-road-edit-preview').data.features.some(x=>x.properties.kind==='circle'));
  M.setEditMode('bend');fire('pointerdown',200,120);assert.equal(pan,true);
  M.setEditMode('remove');fire('pointerdown',200,0);fire('pointerup',200,0);assert.equal(erased.id,'a');assert.equal(erased.p.length,2);assert.equal(M.activeDraftId(),'b');assert.equal(element('road-admin-panel').hidden,false);assert.equal(element('road-admin-panel').dataset.editMode,'remove');
  assert.equal(M.openDraft(drafts[1]),true);element('road-admin-category').value='foot';await M.saveAdmin({preventDefault(){}});assert.equal(staged.id,'b');assert.equal(staged.p.category,'foot');assert.equal(M.hasDraftEdit(),false);
  assert.equal(JSON.stringify([...db]),beforeArea);
  let drawn=null,removed=null;ctx.PujaMapImport={active:()=>true,workable:()=>true,render(){},modeChanged(){},previewErase(){},clearErase(){},pencilStroke:(stroke,project,r,tap)=>{drawn={stroke,tap};return true},eraseAcross:(brush)=>{removed=brush;return true}};
  assert.equal(M.setAreaMode('pencil'),true);fire('pointerdown',30,30);fire('pointermove',80,50);fire('pointerup',100,90);assert.ok(drawn.stroke.length>=3);assert.equal(drawn.tap,false);assert.equal(pan,true);
  fire('pointerdown',50,50);fire('pointerup',50,50);assert.equal(drawn.tap,true);
  assert.equal(M.setAreaMode('remove'),true);fire('pointerdown',100,0);fire('pointermove',100,80);fire('pointerup',100,100);assert.ok(removed.length>2);assert.equal(pan,true);assert.equal(JSON.stringify([...db]),beforeArea);M.stopAreaMode();
  delete ctx.PujaMapImport;
  ctx.currentAuth.role='user';M.syncAuth();assert.equal(element('road-admin-panel').hidden,true);assert.equal(element('btn-admin-roads').hidden,true);

});


test('full draft form, named color swatches, admin tile and opt-in join remain present',()=>{
 const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8'),css=fs.readFileSync(path.join(__dirname,'../road-mapper.css'),'utf8'),js=fs.readFileSync(path.join(__dirname,'../road-mapper.js'),'utf8'),rules=fs.readFileSync(path.join(__dirname,'../firestore.pandals.rules'),'utf8');
 assert.match(html,/id="road-join" onchange="PujaRoadMapper.previewJoin\(\)"/);
 assert.doesNotMatch(html,/id="road-join"[^>]*checked/);
 assert.match(html,/id="road-color-swatch"/);assert.match(js,/opt.textContent=C.COLOR_NAMES\[i\]/);
 assert.match(css,/\.road-panel\[data-phase="draft"\][^}]*#road-catalog\{display:none\}/);
 assert.match(html,/id="btn-admin-roads" hidden/);assert.match(html,/PujaRoadMapper.smoothAdmin\(\)/);assert.match(html,/PujaRoadMapper.joinAdmin\(\)/);
 assert.match(rules,/match \/community_road_revisions\/\{id\}/);
 assert.match(rules,/match \/road_reports\/\{id\}/);
 assert.doesNotMatch(js,/deleteDoc\(/);
});
