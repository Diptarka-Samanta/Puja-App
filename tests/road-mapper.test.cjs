const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
test('GPS drafts, overlapping lease rejection, confirmed publication and admin-only control (mock)', async()=>{
  const nodes=new Map(),db=new Map(),listeners=new Map();let gps;
  class Element{constructor(){this.children=[];this.options=[];this.value='';this.hidden=false;this.disabled=false;this.checked=true;this.style={};this.textContent='';}append(...x){this.children.push(...x);this.options.push(...x);}replaceChildren(){this.children=[];this.options=[];}}
  const element=id=>{if(!nodes.has(id))nodes.set(id,new Element());return nodes.get(id);};
  element('road-category').options.push({value:''});element('road-filter').options.push({value:'all'});element('road-filter').value='all';
  const now=()=>Date.now(),timestamp=n=>({toMillis:()=>n});
  const snap=key=>({exists:()=>db.has(key),data:()=>db.get(key)});
  let chain=Promise.resolve();
  const backend={pandal:{},auth:{currentUser:{uid:'walker',emailVerified:true}},f:{
    doc:(_,col,id)=>col+'/'+id,collection:(_,col)=>col,Timestamp:{fromMillis:timestamp},serverTimestamp:()=>timestamp(now()),
    onSnapshot:(col,opts,cb)=>{listeners.set(col,cb);return()=>listeners.delete(col);},
    runTransaction:(_,fn)=>{const result=chain.then(async()=>{const writes=[];const res=await fn({get:async k=>snap(k),set:(k,v)=>writes.push([k,v]),delete:k=>writes.push([k,undefined])});for(const [k,v] of writes)v===undefined?db.delete(k):db.set(k,v);return res;});chain=result.catch(()=>{});return result;},
    updateDoc:async(k,patch)=>db.set(k,{...db.get(k),...patch}),deleteDoc:async k=>db.delete(k)
  }};
  const ctx=vm.createContext({console,window:null,document:{getElementById:element,createElement:()=>new Element()},backend,currentAuth:{role:'user'},map:null,isSimulating:false,isSecureContext:true,navigator:{geolocation:{watchPosition:cb=>{gps=cb;return 1;},clearWatch:()=>{gps=null;}}},crypto:require('node:crypto').webcrypto,confirm:()=>true,requirePujaVerifiedAccount:()=>true,requirePujaAdmin:()=>false,showToast:()=>{},switchTab:()=>{},closeToolboxWindow:()=>{},setInterval:()=>1,clearInterval:()=>{},addEventListener:()=>{},getModeMeta:()=>({speedKmH:4.5,trafficMul:1}),readablePujaError:e=>e.message});
  ctx.window=ctx;
  for(const file of ['road-core.js','road-mapper.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'..',file),'utf8'),ctx);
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
  assert.equal(roads.length,1);assert.equal(roads[0][1].verified,false);assert.equal(roads[0][1].category,'cycle');
  assert.equal([...db.keys()].filter(k=>k.startsWith('road_recording_locks/')).length,0);
  assert.equal(M.candidate({lat:24,lng:88},{lat:24,lng:88.00018},[],'walk'),null);
  const [key,value]=roads[0];listeners.get('community_roads')({metadata:{fromCache:false,hasPendingWrites:false},docs:[{id:key.split('/')[1],data:()=>({...value,verified:true})}]});
  assert.ok(M.candidate({lat:24,lng:88},{lat:24,lng:88.00018},[],'walk'));
  assert.equal(M.candidate({lat:24,lng:88},{lat:24,lng:88.00018},[],'car'),null);
  assert.equal(element('road-library').children[0].children.length,1);
});
