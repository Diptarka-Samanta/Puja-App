const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const code=fs.readFileSync(path.join(__dirname,'../accounts.js'),'utf8');
function setup(){
 const elements=new Map(),timers=new Map(),bodyClasses=new Set(['puja-front-visible']);let timerId=0,tab='landing',entries=0,profileOpens=0,requestCount=0,toast='';
 const classes=(set=new Set())=>({add:x=>set.add(x),remove:x=>set.delete(x),contains:x=>set.has(x),toggle:(x,on)=>on?set.add(x):set.delete(x)});
 function el(id){if(!elements.has(id))elements.set(id,{hidden:false,inert:false,value:'',disabled:false,dataset:{},classList:classes(),textContent:'',focus(){},setAttribute(){},checkValidity:()=>true});return elements.get(id);}
 el('app-container').hidden=true;el('app-container').inert=true;el('modal-profile').classList.add('active');el('modal-app-permissions').classList.add('active');
 const user={uid:'verified-person',emailVerified:true,email:'example@example.test',displayName:'Test',getIdToken(){return Promise.resolve('test-token');}};
 const auth={currentUser:null},firebase={auth,pandal:{},a:{signInWithEmailAndPassword:async()=>{auth.currentUser=user;return {user};},signInWithPopup:async()=>{auth.currentUser=user;return {user};},GoogleAuthProvider:class{setCustomParameters(){}}},f:{collection:()=>{},where:()=>{},query:()=>{},onSnapshot:()=>()=>{}}};
 let cloudResolve,cloudReject;const cloud=new Promise((r,j)=>{cloudResolve=r;cloudReject=j;});
 const context=vm.createContext({console:{warn(){},log(){}},PujaArt:{avatars:[],resolveAvatar:a=>a},currentAuth:{role:'guest',name:'Guest'},visitPlans:[],map:null,document:{getElementById:el,body:{classList:classes(bodyClasses)},querySelectorAll:s=>s==='.modal-overlay.active'?[el('modal-profile'),el('modal-app-permissions')].filter(e=>e.classList.contains('active')):[]},window:{scrollTo(){},PujaRoadMapper:{discard:()=>new Promise(()=>{})}},setTimeout:(cb,delay)=>{const id=++timerId;timers.set(id,{cb,delay});return id;},clearTimeout:id=>timers.delete(id),setInterval:()=>++timerId,clearInterval(){},localStorage:{getItem:()=>null,removeItem(){}},loadStoredPlans:()=>[{pandalId:'guest-only'}],stopGeolocationTracking(){},startGeolocationTracking(){},switchTab:t=>{tab=t;entries++;},initMap(){context.map={resize(){}};},renderItineraryList(){},updatePlanCounter(){},showToast:m=>toast=m,mock:firebase,cloudCall:()=>{requestCount++;return cloud;},profileOpened:()=>profileOpens++});
 vm.runInContext(code,context);
 const run=s=>vm.runInContext(s,context);
 run('backend=mock; updateAuthUI=()=>{}; refreshPujaViews=()=>{}; accountApi=(action)=>action==="complete-signup"?Promise.resolve({}):cloudCall(); renderProfile=profileOpened;');
 function checkMap(){assert.equal(el('puja-landing').hidden,true);assert.equal(el('puja-front-auth').hidden,true);assert.equal(el('app-container').hidden,false);assert.equal(el('app-container').inert,false);assert.equal(tab,'map');assert.equal(bodyClasses.has('puja-front-visible'),false);assert.equal(el('modal-profile').classList.contains('active'),false);assert.equal(el('modal-app-permissions').classList.contains('active'),false);}
 function startCloud(){for(const [id,t] of [...timers])if(t.delay===0){timers.delete(id);t.cb();}}
 return {run,el,user,auth,checkMap,startCloud,resolve:cloudResolve,reject:cloudReject,get entries(){return entries;},get requests(){return requestCount;},get profileOpens(){return profileOpens;},get toast(){return toast;}};
}
const tick=()=>new Promise(r=>setImmediate(r));
test('email login opens map directly without waiting for observer or Supabase',async()=>{
 const a=setup();a.el('account-email').value='example@example.test';a.el('account-password').value='test-password';
 await a.run('handleUserLogin({preventDefault(){}})');a.checkMap();
 assert.equal(a.el('puja-login-success').hidden,false);assert.match(a.el('puja-login-success').textContent,/Signed in/);
 assert.equal(a.requests,0);assert.equal(a.run('accountReady'),true);assert.equal(a.run('profileReady'),false);assert.equal(a.run('visitPlans.length'),0);
 a.startCloud();assert.equal(a.requests,1);
 // A token refresh cannot switch tabs or open the XP panel.
 a.run('switchTab("explore")');const entries=a.entries;await a.run('handlePujaSession(mock.auth.currentUser)');assert.equal(a.entries,entries);
 a.resolve({profile:{uid:a.user.uid,avatar:'png:a:diya',displayName:'Test'},stats:{xp:125},plans:[],receipts:[]});await tick();
 assert.equal(a.run('profileReady'),true);assert.equal(a.run('stats.xp'),125);assert.equal(a.profileOpens,0);
});
test('Google sign-in and completed verified signup open map independently of auth observer',async()=>{
 let a=setup();await a.run('signInWithPujaGoogle()');a.checkMap();
 a=setup();a.el('account-password').value='test-password';a.el('account-password-confirm').value='test-password';
 a.run('loginMode="signup";signupStep="password";signupEmail="example@example.test";signupToken="test"');
 await a.run('handleUserLogin({preventDefault(){}})');a.checkMap();
});
test('verified returning session and duplicate credential event do not show profile',async()=>{
 const a=setup();a.auth.currentUser=a.user;await a.run('handlePujaSession(mock.auth.currentUser)');a.checkMap();
 await a.run('handlePujaSession(mock.auth.currentUser,true)');a.checkMap();a.run('showSignIn()');a.checkMap();assert.equal(a.profileOpens,0);
 a.startCloud();assert.equal(a.requests,1);
});
test('email verification opens map even when token refresh is pending',async()=>{
 const a=setup();a.user.emailVerified=false;a.auth.currentUser=a.user;await a.run('handlePujaSession(mock.auth.currentUser)');
 a.user.reload=async()=>{a.user.emailVerified=true;};a.user.getIdToken=()=>new Promise(()=>{});
 a.run('showSignIn()');assert.equal(a.el('app-container').hidden,true);
 await a.run('checkPujaVerification()');a.checkMap();assert.equal(a.run('currentAuth.emailVerified'),true);
 a.startCloud();assert.equal(a.requests,0);a.checkMap();
});
test('cloud failure and optional UI failure leave map open; cannot save placeholder profile',async()=>{
 const a=setup();a.auth.currentUser=a.user;
 a.run('updateAuthUI=()=>{throw Error("optional widget")};refreshPujaViews=()=>{throw Error("optional renderer")}');
 await a.run('handlePujaSession(mock.auth.currentUser)');a.checkMap();
 a.startCloud();a.reject(Error('offline'));await tick();a.checkMap();assert.equal(a.run('accountReady'),true);assert.equal(a.run('profileReady'),false);
 a.run('savePujaProfile({preventDefault(){}})');assert.match(a.toast,/cloud profile/);
});
test('stale profile response cannot replace newly signed-out account',async()=>{
 const a=setup();a.auth.currentUser=a.user;await a.run('handlePujaSession(mock.auth.currentUser)');a.startCloud();
 a.auth.currentUser=null;await a.run('handlePujaSession(null)');a.resolve({profile:{displayName:'Old account',avatar:'png:a:diya'},stats:{xp:125},plans:[],receipts:[]});await tick();
 assert.equal(a.run('currentAuth.role'),'guest');assert.equal(a.run('profile'),null);assert.equal(a.el('app-container').hidden,true);
});
