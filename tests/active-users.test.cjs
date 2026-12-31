const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const code=fs.readFileSync(path.join(root,'active-users.js'),'utf8');
function fixture(role='user'){
  let writes=[],deletes=[],listeners=[],shown=[],timers=[],events={},accepted=true,stopped=0,confirmCalls=0;
  const nodes=new Map();
  const element=()=>({hidden:true,textContent:'',classList:{toggle(){}},setAttribute(){},scrollIntoView(){}});
  const doc={hidden:false,getElementById(id){if(!nodes.has(id))nodes.set(id,element());return nodes.get(id);},createElement:element,addEventListener:(event,fn)=>events[event]=fn};
  const user={uid:'tester',emailVerified:true};
  const f={doc:(_db,col,uid)=>({col,uid}),serverTimestamp:()=>({server:true}),Timestamp:{fromMillis:n=>({toMillis:()=>n})},setDoc:async(ref,data)=>writes.push({ref,data}),deleteDoc:async ref=>deletes.push(ref),collection:(_db,col)=>col,where:(...args)=>args,query:(...args)=>args,onSnapshot:(q,_opts,cb,err)=>{listeners.push({q,cb,err});return()=>stopped++;}};
  const context={document:doc,window:{addEventListener:(event,fn)=>events[event]=fn},backend:{auth:{currentUser:user},pandal:{},f},currentAuth:{uid:user.uid,role},isPujaAdminEmail:()=>role==='admin',navigator:{geolocation:{getCurrentPosition:success=>success({coords:{latitude:22.5726,longitude:88.3639,accuracy:35},timestamp:Date.now()})}},confirm:()=>{confirmCalls++;return accepted},showToast(){},map:{},mapboxgl:{Marker:class{constructor({element}){this.el=element}setLngLat(coords){this.coords=coords;return this}addTo(){shown.push(this);return this}remove(){shown=shown.filter(m=>m!==this);}}},setInterval:cb=>{timers.push(cb);return timers.length},clearInterval(){},requestAnimationFrame:fn=>fn(),Date,Promise};
  vm.runInNewContext(code,context);
  return {p:context.window.PujaPresence,context,nodes,writes,deletes,listeners,events,timers,get shown(){return shown},get stopped(){return stopped},get confirmations(){return confirmCalls},reject(){accepted=false}};
}
const flush=()=>new Promise(resolve=>setImmediate(resolve));
test('regular users cannot subscribe; no location is sent until consent',async()=>{
  const x=fixture();assert.equal(x.nodes.get('active-users-filter-group').hidden,true);
  x.p.toggleAdmin();assert.equal(x.listeners.length,0);assert.equal(x.writes.length,0);
  x.reject();x.p.toggleSharing();await flush();assert.equal(x.confirmations,1);assert.equal(x.writes.length,0);
});
test('opt-in writes only coarse current cell; stopping deletes owned record',async()=>{
  const x=fixture();x.p.toggleSharing();await flush();assert.equal(x.writes.length,1);
  const {data,ref}=x.writes[0];assert.equal(ref.col,'active_user_presence');assert.equal(ref.uid,'tester');assert.equal(data.latCell,2257);assert.equal(data.lngCell,8836);
  assert.deepEqual(Object.keys(data).sort(),['expiresAt','latCell','lngCell','updatedAt']);
  assert(data.expiresAt.toMillis()>Date.now());
  await x.p.stopSharing();assert.equal(x.deletes.length,1);assert.equal(x.nodes.get('presence-sharing-status').hidden,true);
  x.timers[0]();await flush();assert.equal(x.writes.length,1);
});
test('admin-only live view groups current cells, ignores old/cached data and clears on sign-out',()=>{
  const x=fixture('admin');assert.equal(x.nodes.get('active-users-filter-group').hidden,false);
  x.p.toggleAdmin();assert.equal(x.listeners.length,1);
  const n=Date.now(),d=(expiry,cell=2257)=>({data:()=>({latCell:cell,lngCell:8836,updatedAt:{toMillis:()=>n},expiresAt:{toMillis:()=>expiry}})});
  x.listeners[0].cb({metadata:{fromCache:false},docs:[d(n+90000),d(n+90000),d(n-1)]});assert.equal(x.shown.length,1);assert.equal(x.shown[0].el.textContent,'2');
  x.listeners[0].cb({metadata:{fromCache:true},docs:[d(n+90000)]});assert.equal(x.shown.length,0);
  x.context.backend.auth.currentUser=null;x.context.currentAuth={role:'guest'};x.p.syncAuth();assert.equal(x.stopped,1);assert.equal(x.nodes.get('active-users-filter-group').hidden,true);
  x.listeners[0].cb({metadata:{fromCache:false},docs:[d(n+90000)]});assert.equal(x.shown.length,0);
});
test('backgrounding ends sharing and unsubscribes admin',async()=>{
  const x=fixture('admin');x.p.toggleSharing();x.p.toggleAdmin();await flush();
  x.context.document.hidden=true;x.events.visibilitychange();await flush();
  assert.equal(x.stopped,1);assert.equal(x.deletes.length,1);assert.equal(x.nodes.get('presence-sharing-status').hidden,true);
});
