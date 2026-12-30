// Transaction simulation: exercises actual client code, not deployed Firebase permissions.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const root=path.join(__dirname,'..'),cache=new Map(),documents=new Map(),listeners=new Map(),writes=[];
const browser={addEventListener(){},getElementById(){return null},querySelectorAll(){return[]}};
const ctx=vm.createContext({console,window:browser,document:browser,localStorage:{getItem:k=>cache.get(k)||null,setItem:(k,v)=>cache.set(k,v),removeItem:k=>cache.delete(k)},URL,TextEncoder,crypto:require('node:crypto').webcrypto,setTimeout,clearTimeout,atob,confirm:()=>true});
for(const script of ['puja-art.js','app.js','accounts.js']){
 vm.runInContext(fs.readFileSync(path.join(root,script),'utf8'),ctx);
 if(script==='puja-art.js')ctx.PujaArt=browser.PujaArt;
}
const run=s=>vm.runInContext(s,ctx);
let fail=false, refreshes=0;
const snapshot=key=>({exists:()=>documents.has(key), data:()=>structuredClone(documents.get(key))});
ctx.mockBackend={auth:{currentUser:{uid:'user-one',emailVerified:true}},pandal:{},f:{
 doc:(_,col,id)=>col+'/'+id,collection:(_,col)=>col,serverTimestamp:()=>123,
 onSnapshot:(col,options,cb)=>{listeners.set(col,cb);return()=>listeners.delete(col)},
 runTransaction:async(_,fn)=>{
   const staged=[];
   const result=await fn({get:async key=>snapshot(key),set:(key,v)=>staged.push(['set',key,v]),update:(key,v)=>staged.push(['update',key,v])});
   if(fail)throw Object.assign(Error('Denied'),{code:'permission-denied'});
   for(const [method,key,value] of staged){
     const data=JSON.parse(JSON.stringify(value));
     if(method==='update'){assert.ok(documents.has(key));documents.set(key,{...documents.get(key),...data});}
     else documents.set(key,data);
     writes.push({method,key,data});
   }
   return result;
 }
}};
ctx.refreshCounter=()=>refreshes++;
run("backend=mockBackend;currentAuth={uid:'user-one',name:'Test',role:'user'};pandals=loadStoredPandals();refreshPujaViews=refreshCounter;showToast=()=>{};startPublicListeners()");
function push(col,rows,fromCache=false,pending=false){
 listeners.get(col)({metadata:{fromCache,hasPendingWrites:pending},docs:rows.map(([id,data])=>({id,data:()=>data}))});
}
(async()=>{
 // The first server snapshots may arrive independently; no refresh is required after saves.
 push('pandals',[]);push('deleted_pandals',[]);
 await run("submitContribution('new',{id:'pandal-custom-test',name:'Test shop'},{name:'Test shop',location:{lat:24,lng:88},category:'medical',customEmoji:'art:png_pharmacy',estimatedQueueMins:0,trafficLevel:'low'})");
 assert.equal(run("pandals.find(x=>x.id==='pandal-custom-test').name"),'Test shop');
 assert.equal(documents.get('pandals/pandal-custom-test').contributorUid,'user-one');
 const afterCreate=refreshes;
 // Update an existing cloud doc while preserving ownership, server-only metadata and unrelated fields.
 documents.get('pandals/pandal-custom-test').serverMetadata='keep-me';
 await run("submitContribution('edit',{id:'pandal-custom-test',name:'Test shop'},{name:'Updated shop',category:'grocery',customEmoji:'art:png_grocery',estimatedQueueMins:20,trafficLevel:'moderate'})");
 assert.equal(writes.at(-1).method,'update');
 assert.equal(writes.at(-1).data.contributorUid,undefined);
 assert.equal(writes.at(-1).data.serverMetadata,undefined);
 assert.equal(documents.get('pandals/pandal-custom-test').serverMetadata,'keep-me');
 assert.equal(run("pandals.find(x=>x.id==='pandal-custom-test').name"),'Updated shop');
 assert.equal(run("pandals.find(x=>x.id==='pandal-custom-test').location.lat"),24);
 assert.ok(refreshes>afterCreate);
 // Coordinate edits and first edits of bundled records remain protected.
 await run("submitContribution('edit',{id:'pandal-custom-test',name:'Updated shop'},{name:'Updated shop',estimatedQueueMins:20,location:{lat:24.1,lng:88.1}})");
 assert.match(writes.at(-1).key,/^submissions\//);
 assert.equal(writes.at(-1).data.payload.location.lat,24.1);
 assert.equal(run("pandals.find(x=>x.id==='pandal-custom-test').location.lat"),24);
 await assert.rejects(()=>run("submitContribution('edit',{id:'pandal-1',name:'Original'},{name:'Renamed built-in',estimatedQueueMins:0,trafficLevel:'low'})"),/Only the admin or the user who marked this location can edit/);
 assert.equal(documents.has('pandals/pandal-1'),false);
 run("currentAuth.role='admin'");
 await run("submitContribution('edit',{id:'pandal-1',name:'Original'},{name:'Renamed built-in',estimatedQueueMins:0,trafficLevel:'low'})");
 assert.equal(writes.at(-1).key,'pandals/pandal-1');
 assert.equal(writes.at(-1).data.contributorUid,undefined);
 assert.equal(run("pandals.find(x=>x.id==='pandal-1').name"),'Renamed built-in');
 assert.ok(Number.isFinite(run("pandals.find(x=>x.id==='pandal-1').location.lat")));
 const other=run("MASTER_DEFAULT_SPOTS.find(x=>x.id!=='pandal-1').id");
 documents.set('deleted_pandals/'+other,{deletedAt:123});
 await run('seedMissingBuiltInSpots()');
 assert.equal(documents.has('pandals/'+other),false);
 assert.equal(documents.get('pandals/pandal-1').name,'Renamed built-in');
 const beforeRepeat=writes.length;
 await run('seedMissingBuiltInSpots()');
 assert.equal(writes.length,beforeRepeat);
 run("currentAuth.role='user'");
 // Partial remote data merges with built-in base; latest server snapshot updates other clients.
 push('pandals',[['pandal-1',{name:'Remote rename'}],['pandal-custom-test',documents.get('pandals/pandal-custom-test')]]);
 assert.equal(run("pandals.find(x=>x.id==='pandal-1').name"),'Remote rename');
 assert.ok(Number.isFinite(run("pandals.find(x=>x.id==='pandal-1').location.lat")));
 push('deleted_pandals',[],true); // other listener becoming cached must not block incoming confirmed updates
 push('pandals',[['pandal-1',{name:'Remote second rename'}],['pandal-custom-test',documents.get('pandals/pandal-custom-test')]]);
 assert.equal(run("pandals.find(x=>x.id==='pandal-1').name"),'Remote second rename');
 // Rejected or pending saves never show unconfirmed content.
 fail=true;
 await assert.rejects(run("submitContribution('edit',{id:'pandal-custom-test',name:'Updated shop'},{name:'Rejected name',estimatedQueueMins:0})"));
 assert.equal(run("pandals.find(x=>x.id==='pandal-custom-test').name"),'Updated shop');
 push('pandals',[['pandal-custom-test',{name:'Unconfirmed'}]],false,true);
 assert.equal(run("pandals.find(x=>x.id==='pandal-custom-test').name"),'Updated shop');
 assert.throws(()=>run("validateContribution('edit','pandal-1',{name:'X',estimatedQueueMins:0,location:{lat:91,lng:88}})"));
 console.log('PASS: protected edits, admin-only missing-record sync, existing spot field patch, instant new pin/edit, server snapshots and rejected writes.');
})().catch(err=>{console.error(err);process.exitCode=1;});
