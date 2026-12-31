const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const code=fs.readFileSync(path.join(__dirname,'../accounts.js'),'utf8');
function setup(fetch){
 const fields={
  'account-email':{value:'  TEST@example.test  ',checkValidity:()=>true},
  'btn-forgot-password':{disabled:false},
  'account-message':{hidden:true,textContent:'',dataset:{}}
 };
 const ctx=vm.createContext({PujaArt:{avatars:[]},document:{getElementById:id=>fields[id]||null},window:{PUJA_SUPABASE_URL:'https://example.test',PUJA_SUPABASE_PUBLISHABLE_KEY:'test-key'},fetch,AbortSignal,console});
 vm.runInContext(code,ctx);
 return {fields,run:()=>vm.runInContext('resetPujaPassword()',ctx)};
}
test('signed-out password reset uses actual public account API and generic success',async()=>{
 let calls=0;
 const app=setup(async(url,options)=>{
  calls++;assert.equal(url,'https://example.test/functions/v1/puja-accounts');
  assert.equal(options.method,'POST');assert.equal(options.headers.Authorization,undefined);
  assert.equal(options.headers.apikey,'test-key');
  assert.deepEqual(JSON.parse(options.body),{action:'send-reset',email:'test@example.test'});
  return {ok:true,json:async()=>({ok:true})};
 });
 await app.run();assert.equal(calls,1);assert.equal(app.fields['account-message'].dataset.kind,'success');
 assert.match(app.fields['account-message'].textContent,/If the account exists/);
 assert.equal(app.fields['btn-forgot-password'].disabled,false);
});
test('invalid email never calls the backend',async()=>{
 const app=setup(async()=>{throw Error('unexpected call');});app.fields['account-email'].value='';
 await app.run();assert.equal(app.fields['account-message'].dataset.kind,'error');
 assert.match(app.fields['account-message'].textContent,/email address/);
});
test('backend error is displayed and reset button recovers',async()=>{
 const app=setup(async()=>({ok:false,json:async()=>({error:'Could not send password reset email right now.'})}));
 await app.run();assert.equal(app.fields['account-message'].dataset.kind,'error');assert.match(app.fields['account-message'].textContent,/Could not send/);
 assert.equal(app.fields['btn-forgot-password'].disabled,false);
});
test('rapid double click sends a single reset request',async()=>{
 let finish,calls=0;const app=setup(()=>{calls++;return new Promise(r=>finish=r);});
 const first=app.run();await app.run();assert.equal(calls,1);assert.equal(app.fields['btn-forgot-password'].disabled,true);
 finish({ok:true,json:async()=>({ok:true})});await first;assert.equal(app.fields['btn-forgot-password'].disabled,false);
});
