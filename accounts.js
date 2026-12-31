'use strict';
// Account, contribution, and moderation subsystem. No password hashes or local roles.
const BADGES = [
  ['🪔','New Hopper',0], ['🧭','Puja Explorer',100], ['📍','Pandal Scout',250],
  ['🏅','Festival Hero',500], ['🛡️','Puja Guardian',1000], ['👑','Bengal Legend',2500]
];
const AVATARS = PujaArt.avatars;
const ADMIN_EMAIL = 'itsbaloon404@gmail.com';
// Add selected helper / co-admin emails (lowercase) here — only the admin grants helper access.
const HELPER_EMAILS = new Set([]);
const SUPREME_ADMIN_AVATAR = 'png:b:ad3_08';
const HELPER_AVATAR = 'png:b:ad3_09';
// Special admin avatar emblem placeholder — change this emoji/text anytime you decide your custom logo.
const ADMIN_BADGE_ICON = '👑';
function isPujaAdminEmail(user) {
  return Boolean(user && user.emailVerified && typeof user.email === 'string' && user.email.trim().toLowerCase() === ADMIN_EMAIL);
}
function isPujaHelperEmail(email) {
  return Boolean(typeof email === 'string' && HELPER_EMAILS.has(email.trim().toLowerCase()));
}
const DEFAULT_AVATAR='png:a:diya';
let avatarPhotoBusy=false;
const REWARDS = {new:50, photo:15, edit:20, crowd:10, queue:10, review:5, duplicate:20};
const LABELS = {new:'Add a new spot',photo:'Photo',edit:'Information correction',crowd:'Crowd report',queue:'Queue report',review:'Rating',duplicate:'Duplicate report'};
const $p = id => document.getElementById(id);
let backend, connecting, profile = null, stats = null, authUnsub, publicUnsubs = [], personalUnsubs = [], accountReady = false;
let profileReady=false, retryProfileSync=null, loginSuccessTimer=null;
let entered = false, mapStarted = false, authEpoch = 0, loginMode = 'login', authBusy = false, planWrite = Promise.resolve(), moderationBusy = false;
let signupStep = 'email', signupEmail = '', signupName = '', signupToken = '', resendCooldown = 0, resendTimer = null;
let mySubmissions = [], myReceipts = [], myPlanReady = false, pendingPlanWrites = 0, profileEditing = false, selectedAvatar = DEFAULT_AVATAR, selectedFrame = "";
const inFlight = new Set();
// Account API: verified Firebase ID token for account ops; public key only, no database credentials.
const PUBLIC_ACCOUNT_ACTIONS = new Set(['leaderboard', 'send-otp', 'verify-otp', 'complete-signup', 'send-reset']);
async function accountApi(action, data={}, expectedUid=null) {
  const isPublic = PUBLIC_ACCOUNT_ACTIONS.has(action);
  const user=backend?.auth.currentUser;
  if(!isPublic && (!user || (expectedUid && user.uid!==expectedUid))) throw Error('Sign in again.');
  const headers={'Content-Type':'application/json',apikey:window.PUJA_SUPABASE_PUBLISHABLE_KEY};
  if(!isPublic)headers.Authorization='Bearer '+await user.getIdToken();
  let response;
  try {
    response = await fetch(window.PUJA_SUPABASE_URL+'/functions/v1/puja-accounts',{method:'POST',headers,body:JSON.stringify({action,...data}),signal:AbortSignal.timeout(25000)});
  } catch (err) {
    if (err?.name === 'AbortError' || err?.name === 'TimeoutError') throw Error('Account service timed out. Please try again.');
    throw Error('Could not reach the Supabase account service. Make sure puja-accounts is deployed with Verify JWT turned OFF, and that the project is active.');
  }
  const result=await response.json().catch(()=>({error:'Account API not deployed or unavailable.'}));
  if(!response.ok)throw Error(result.error||'Account service request failed.');
  return result;
}
const pandalDoc = (collection, id) => backend.f.doc(backend.pandal, collection, id);
const timestamp = () => backend.f.serverTimestamp();

function safePujaId(v) { return typeof v === 'string' && /^[A-Za-z0-9_-]{1,140}$/.test(v); }
function safePujaText(v, max=250) {
  return typeof v === 'string' ? v.replace(/[<>"'&`\\\u0000-\u001f\u007f]/g, c => ({'<':'‹','>':'›','"':'”',"'":'’','&':'＆','`':'’','\\':'／'}[c] || ' ')).trim().slice(0,max) : '';
}
function safePujaImage(v) {
  if (typeof v !== 'string' || v.length > 180000 || /[<>"'`\\\s]/.test(v) || /&(?:#|[a-z]+;)/i.test(v)) return '';
  if(v==='assets/location-placeholder.svg')return v;
  if (v === 'assets/pandal-placeholder.png' || v === 'assets/durga_pujo_idol.jpg') return 'assets/pandal-placeholder.png';
  if (/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v)) return v;
  try { const u = new URL(v); if (u.protocol === 'https:' && !u.username && !u.password) return v; } catch {}
  return '';
}
function normalizePujaPandal(raw) {
  const p = {...raw};
  if (!safePujaId(p.id)) p.id='pandal-invalid';
  if (p.contributorUid) p.contributorUid = safePujaId(p.contributorUid) ? p.contributorUid : '';
  for (const key of ['name','pujaName','clubName','phone','theme','description','address','zone','city','customEmoji','icon','createdBy','contributedBy','authorName','category','pujaType']) p[key] = safePujaText(p[key], key === 'description' ? 1500 : 300);
  p.name ||= 'Unnamed location'; p.zone ||= 'West Bengal'; p.theme ||= 'Festival location';
  p.category = Object.hasOwn(MARKER_CATEGORY_CONFIG,p.category) ? p.category : 'pandal_durga';
  if(p.category==='pandal')p.category='pandal_durga';
  p.customEmoji=p.icon=PujaArt.markerValue(p.category,p.customEmoji||p.icon);
  p.pujaType=p.category.startsWith('pandal_')?p.category.slice(7):p.category;
  const lat = Number(p.location?.lat), lng = Number(p.location?.lng);
  p.location = {lat: Number.isFinite(lat) && Math.abs(lat)<=90 ? lat : 22.5726, lng: Number.isFinite(lng) && Math.abs(lng)<=180 ? lng : 88.3639};
  p.thumbnail = safePujaImage(p.thumbnail) || 'assets/pandal-placeholder.png';
  p.images = Array.isArray(p.images) ? p.images.map(safePujaImage).filter(Boolean).slice(0,15) : [];
  p.userPhotos = Array.isArray(p.userPhotos) ? p.userPhotos.filter(x=>x && safePujaImage(x.url)).slice(0,20).map((x,i)=>({id:safePujaId(x.id)?x.id:'legacy-photo-'+i,url:safePujaImage(x.url),caption:safePujaText(x.caption,180),authorName:safePujaText(x.authorName,60)||'Hopper',authorRole:x.authorRole==='Admin'?'Admin':'Hopper',timestamp:safePujaText(x.timestamp,60),year:Number(x.year)||2026,createdAt:Number(x.createdAt)||0,authorId:safePujaId(x.authorId)?x.authorId:''})) : [];
  p.userRatings = Array.isArray(p.userRatings) ? p.userRatings.filter(x=>x && safePujaId(x.userId)&&Number.isInteger(x.rating)&&x.rating>=1&&x.rating<=5).map(x=>({userId:x.userId,userName:safePujaText(x.userName,60),rating:x.rating,note:safePujaText(x.note,500),timestamp:Number(x.timestamp)||0})) : [];
  for (const k of ['rating','reviewCount','ratingCount','ratingSum','visitCount','photosPostedCount','estimatedQueueMins','initialBaseRating','initialReviewCount']) if (p[k]!==undefined) p[k] = Math.max(0, Number.isFinite(Number(p[k]))?Number(p[k]):0);
  p.rating ||= 0; p.reviewCount ||= 0; p.visitCount ||= 0; p.estimatedQueueMins ||= 0;
  if (!['low','moderate','heavy','jam'].includes(p.trafficLevel)) p.trafficLevel='low';
  return p;
}
function readablePujaError(err) {
  const code=err?.code||'';
  const messages={'auth/configuration-not-found':'Firebase Authentication is not enabled yet for this project. Open Firebase Console → Authentication → Get started, and enable Email/Password and Google sign-in.','auth/popup-closed-by-user':'Google sign-in popup was closed before completing.','auth/cancelled-popup-request':'Google sign-in was cancelled. Please try again.','auth/popup-blocked':'Popup was blocked by your browser. Allow popups for this site and try again.','auth/unauthorized-domain':'This domain is not authorized in Firebase Authentication → Settings → Authorized domains.','auth/invalid-credential':'Invalid email or password.','auth/wrong-password':'Invalid email or password.','auth/user-not-found':'Invalid email or password.','auth/email-already-in-use':'An account with this email already exists. Sign in or reset your password.','auth/weak-password':'Choose a stronger password.','auth/invalid-email':'Enter a valid email address.','auth/too-many-requests':'Too many attempts. Please wait and try again.','auth/network-request-failed':'Network connection failed. Please try again.','auth/operation-not-allowed':'Enable this sign-in provider in Firebase Authentication → Sign-in method.','permission-denied':'Access denied. Check your account verification and deployed Firebase rules.','unavailable':'Online database unavailable. Please try again when connected.'};
  return messages[code] || safePujaText(err?.message,220) || 'The request failed. Please try again.';
}
function textPuja(id, text) { if ($p(id)) $p(id).textContent = text; }
function setAuthMessage(message, kind='info') { const el=$p('account-message'); if(el){el.textContent=message;el.dataset.kind=kind;el.hidden=!message;} }
function showLanding() {
  entered=false; clearTimeout(loginSuccessTimer); if($p('puja-login-success'))$p('puja-login-success').hidden=true; stopGeolocationTracking();
  $p('puja-landing').hidden=false; $p('puja-front-auth').hidden=true;
  $p('app-container').hidden=true; $p('app-container').inert=true;
  document.body.classList.add('puja-front-visible');
  document.querySelectorAll('.modal-overlay.active').forEach(el=>el.classList.remove('active'));
  toggleTrinetraBloom(false);
}
function toggleTrinetraBloom(force) {
  const dock = $p('trinetra-dock');
  const core = $p('trinetra-core');
  if (!dock) return;
  const open = typeof force === 'boolean' ? force : !dock.classList.contains('is-open');
  dock.classList.toggle('is-open', open);
  if (core) core.setAttribute('aria-expanded', String(open));
}
function showSignIn(mode='login') {
  if (currentAuth.uid && accountReady && backend?.auth.currentUser?.uid===currentAuth.uid && backend.auth.currentUser.emailVerified) { enterPujaApp(); showMapLoginSuccess(); return; }
  entered=false; closeProfile(); stopGeolocationTracking();
  $p('puja-landing').hidden=false; $p('puja-front-auth').hidden=false;
  $p('app-container').hidden=true; $p('app-container').inert=true;
  document.body.classList.add('puja-front-visible');
  switchUserMode(mode);
  setAuthMessage('');
  $p('account-email').focus();
  if (backend?.auth.currentUser && !accountReady) $p('account-switch-user').hidden=false;
}
function renderSignupStep() {
  const isSignup = loginMode === 'signup';
  const showName = isSignup && signupStep === 'email';
  const showEmailInput = !isSignup || signupStep === 'email';
  const showEmailChip = isSignup && signupStep !== 'email';
  const showOtp = isSignup && signupStep === 'code';
  const showPassword = !isSignup || signupStep === 'password';
  const showConfirm = isSignup && signupStep === 'password';

  if ($p('signup-stepper')) $p('signup-stepper').hidden = !isSignup;
  if ($p('account-name-row')) $p('account-name-row').hidden = !showName;
  if ($p('account-name')) $p('account-name').required = showName;
  if ($p('account-email-row')) $p('account-email-row').hidden = !showEmailInput;
  if ($p('account-email')) $p('account-email').required = showEmailInput;
  if ($p('signup-verified-email-row')) {
    $p('signup-verified-email-row').hidden = !showEmailChip;
    $p('signup-verified-email-row').classList.toggle('verified', signupStep === 'password');
  }
  textPuja('signup-email-status', signupStep === 'password' ? 'Email verified ✓' : 'Code sent to');
  textPuja('signup-email-preview', signupEmail);
  if ($p('account-otp-row')) $p('account-otp-row').hidden = !showOtp;
  if ($p('account-otp-links')) $p('account-otp-links').hidden = !showOtp;
  if ($p('account-otp')) $p('account-otp').required = showOtp;
  if ($p('account-password-row')) $p('account-password-row').hidden = !showPassword;
  if ($p('account-confirm-row')) $p('account-confirm-row').hidden = !showConfirm;
  if ($p('account-password-links')) $p('account-password-links').hidden = !showPassword;
  if ($p('btn-forgot-password')) $p('btn-forgot-password').hidden = isSignup;
  if ($p('account-password')) {
    $p('account-password').required = showPassword;
    $p('account-password').autocomplete = isSignup ? 'new-password' : 'current-password';
    $p('account-password').minLength = isSignup ? 8 : 1;
    $p('account-password').placeholder = isSignup ? 'Create a password (min 8 chars)' : 'Your password';
  }
  if ($p('account-password-confirm')) $p('account-password-confirm').required = showConfirm;

  const pills = ['email', 'code', 'password'];
  const idx = pills.indexOf(signupStep);
  pills.forEach((step, i) => {
    const el = $p('step-pill-' + step);
    if (!el) return;
    el.classList.toggle('active', i === idx);
    el.classList.toggle('done', i < idx);
  });

  if (!isSignup) {
    textPuja('account-submit', 'Sign in');
    textPuja('account-heading', 'Welcome back');
  } else if (signupStep === 'email') {
    textPuja('account-submit', 'Send verification code');
    textPuja('account-heading', 'Create your account');
  } else if (signupStep === 'code') {
    textPuja('account-submit', 'Verify code');
    textPuja('account-heading', 'Enter verification code');
  } else {
    textPuja('account-submit', 'Create account');
    textPuja('account-heading', 'Set your password');
  }
}
function stopResendCooldown() {
  if (resendTimer) { clearInterval(resendTimer); resendTimer = null; }
  resendCooldown = 0;
  const btn = $p('btn-resend-otp');
  if (btn) { btn.disabled = false; btn.textContent = 'Resend code'; }
}
function startResendCooldown(seconds=45) {
  stopResendCooldown();
  resendCooldown = seconds;
  const btn = $p('btn-resend-otp');
  const tick = () => {
    if (!btn) return;
    if (resendCooldown <= 0) { stopResendCooldown(); return; }
    btn.disabled = true;
    btn.textContent = `Resend in ${resendCooldown}s`;
    resendCooldown--;
  };
  tick();
  resendTimer = setInterval(tick, 1000);
}
function resetSignupStep() {
  signupStep = 'email';
  signupToken = '';
  stopResendCooldown();
  if ($p('account-otp')) $p('account-otp').value = '';
  if ($p('account-password')) $p('account-password').value = '';
  if ($p('account-password-confirm')) $p('account-password-confirm').value = '';
  renderSignupStep();
  setAuthMessage('');
  $p('account-email')?.focus();
}
function togglePujaPassword(btn) {
  const p = $p('account-password');
  const c = $p('account-password-confirm');
  const show = p && p.type === 'password';
  if (p) p.type = show ? 'text' : 'password';
  if (c) c.type = show ? 'text' : 'password';
  if (btn) btn.textContent = show ? 'Hide password' : 'Show password';
}
function switchUserMode(mode) {
  loginMode = mode === 'signup' ? 'signup' : 'login';
  if (loginMode === 'login') {
    stopResendCooldown();
  }
  $p('account-mode-login')?.classList.toggle('active', loginMode === 'login');
  $p('account-mode-signup')?.classList.toggle('active', loginMode === 'signup');
  renderSignupStep();
  setAuthMessage('');
}
function safeAuthView(label,fn){try{return fn();}catch(err){console.warn(label,err);}}
function showMapLoginSuccess(message='Signed in successfully.'){
  const el=$p('puja-login-success');if(!el)return;
  clearTimeout(loginSuccessTimer);el.textContent=message;el.hidden=false;
  loginSuccessTimer=setTimeout(()=>{el.hidden=true;},3500);
}
function enterPujaApp() {
  // The authenticated map is the primary screen. No profile/permission modal blocks entry.
  entered=true;
  $p('puja-front-auth').hidden=true;
  $p('puja-landing').hidden=true;
  $p('app-container').hidden=false; $p('app-container').inert=false;
  document.body.classList.remove('puja-front-visible');
  document.querySelectorAll('.modal-overlay.active').forEach(el=>el.classList.remove('active'));
  profileEditing=false;
  safeAuthView('Select map',()=>switchTab('map'));
  safeAuthView('Reset front page scroll',()=>window.scrollTo(0,0));
  // Select and reveal the map before optional components start.
  if (!mapStarted || !map) {
    try { initMap(); mapStarted=Boolean(map); } catch(err) { console.warn('Map initialization:',err); textPuja('map','Map unavailable. Use Explore and try again when connected.'); }
  }
  safeAuthView('Map resize',()=>map?.resize());
  safeAuthView('GPS',()=>startGeolocationTracking());
  safeAuthView('Refresh map views',refreshPujaViews);
  safeAuthView('Update account controls',updateAuthUI);
}
function enterGuest() {
  if (currentAuth.uid && accountReady) { enterPujaApp(); return; }
  if (backend?.auth.currentUser) { signOutPuja(true); return; }
  currentAuth={role:'guest',name:'Guest'};
  visitPlans=loadStoredPlans(); myPlanReady=true;
  enterPujaApp();
}
function openAuthModal() { closeToolboxWindow(); if (currentAuth.uid && accountReady) openProfile(); else showSignIn(); }
function requirePujaAccount() {
  if (currentAuth.uid && backend?.auth.currentUser && backend.auth.currentUser.uid===currentAuth.uid) return true;
  showSignIn(); setAuthMessage('Sign in to mark or update locations.'); return false;
}
function requirePujaVerifiedAccount() {
  if (requirePujaAccount() && backend?.auth.currentUser?.emailVerified) return true;
  showToast('Verify your email to access your cloud profile & XP.'); return false;
}
function canEditPandal(p) {
  if (!p || !currentAuth?.uid || !backend?.auth.currentUser) return false;
  if (currentAuth.role === 'admin') return true;
  return Boolean(p.contributorUid && p.contributorUid === currentAuth.uid);
}
function canDeletePandal(p) {
  return canEditPandal(p);
}
function requirePujaAdmin() {
  if (currentAuth.role==='admin' && requirePujaVerifiedAccount()) return true;
  showToast('Administrator access is required.'); return false;
}
function refreshPujaViews() {
  for (const f of [renderPandalMarkers,renderPandalList,populateRouteLocationDropdowns,renderShortestFinder,renderAdminManagerList,renderItineraryList,updatePlanCounter,updateCloudPandalsCount]) {
    try { f(); } catch(err){ console.warn('View update failed:',err); }
  }
  if (selectedPandal && $p('modal-pandal-detail')?.classList.contains('active')) {
    const p=pandals.find(x=>x.id===selectedPandal.id);
    try{if(p){const body=$p('modal-pandal-detail')?.querySelector('.modal-body');const scroll=body?.scrollTop||0;openPandalDetail(p);if(body)body.scrollTop=scroll;}else closePandalDetail();}catch(err){console.warn('Detail refresh failed:',err);}
  }
}
function applyAdminAvatarBadge(el, isAdmin) {
  if (!el) return;
  el.classList.toggle('puja-admin-avatar-wrap', Boolean(isAdmin));
  let badge = el.querySelector('.puja-admin-avatar-badge');
  if (isAdmin) {
    if (!badge) {
      badge = document.createElement('span');
      badge.className = 'puja-admin-avatar-badge';
      badge.title = 'Administrator';
      badge.setAttribute('aria-label', 'Administrator');
      el.appendChild(badge);
    }
    badge.textContent = ADMIN_BADGE_ICON;
  } else if (badge) {
    badge.remove();
  }
}
function updateAuthUI() {
  window.PujaPresence?.syncAuth();
  window.PujaRoadMapper?.syncAuth();
  window.PujaMapImport?.syncAuth();
  if(typeof syncAdminSpotVisibility==='function')syncAdminSpotVisibility();
  const admin=currentAuth.role==='admin';
  const helper=!admin && Boolean(currentAuth.uid) && isPujaHelperEmail(currentAuth.email);
  const roleLabel=admin?'Administrator':helper?'Helper':currentAuth.uid?'Regular User':'Guest';
  paintPujaAvatar($p('toolbox-avatar-icon'),profile?.avatar,profile?.avatarFrame);
  applyAdminAvatarBadge($p('toolbox-avatar-icon'),admin);
  textPuja('toolbox-profile-name',currentAuth.name || 'Guest');
  textPuja('toolbox-role-tag',roleLabel);
  if ($p('btn-tool-admin-manager')) $p('btn-tool-admin-manager').hidden=!admin;
  if ($p('btn-review-contributions')) $p('btn-review-contributions').hidden=!admin;
  if ($p('btn-admin-delete-pandal')) $p('btn-admin-delete-pandal').style.display=admin?'inline-flex':'none';
  const header=$p('header-account-button');
  if(header){
    header.replaceChildren();
    if(currentAuth.uid){
      header.classList.add('icon-only');
      header.title=roleLabel+' · Open profile';
      header.setAttribute('aria-label',roleLabel+' profile');
      const icon=document.createElement('span');
      icon.className='puja-header-avatar';
      paintPujaAvatar(icon,profile?.avatar,profile?.avatarFrame);
      applyAdminAvatarBadge(icon,admin);
      header.append(icon);
    }else{
      header.classList.remove('icon-only');
      header.title='Sign in or create account';
      header.setAttribute('aria-label','Sign in');
      header.textContent='Sign in';
    }
  }
}
function updateCloudPandalsCount(){ textPuja('cloud-pandals-count',pandals.length+' visible locations'); textPuja('header-pandal-count',pandals.length); }
function updateCloudStatus(status, live) {
  isCloudSyncActive=live;
  textPuja('toolbox-cloud-text',status); textPuja('modal-cloud-status',status);
  $p('toolbox-cloud-indicator')?.classList.toggle('offline',!live);
  $p('modal-cloud-indicator')?.classList.toggle('offline',!live);
}
function openCloudModal(){ closeToolboxWindow(); updateCloudPandalsCount(); $p('modal-cloud-sync')?.classList.add('active'); }
function closeCloudModal(){ $p('modal-cloud-sync')?.classList.remove('active'); }
// App Permissions Prompt (Location, Camera, Files/Drive, Notifications)
function setPermRowState(kind, state, note) {
  const btn = $p('perm-btn-' + kind);
  const status = $p('perm-status-' + kind);
  if (status && note) status.textContent = note;
  if (!btn) return;
  btn.classList.remove('granted', 'denied');
  if (state === 'granted') {
    btn.classList.add('granted'); btn.textContent = 'Allowed ✓'; btn.disabled = true;
  } else if (state === 'denied') {
    btn.classList.add('denied'); btn.textContent = 'Blocked'; btn.disabled = false;
  } else {
    btn.textContent = 'Allow'; btn.disabled = false;
  }
}
async function refreshPermissionStatuses() {
  try {
    if (navigator.permissions?.query) {
      const geo = await navigator.permissions.query({ name: 'geolocation' }).catch(() => null);
      if (geo?.state === 'granted') setPermRowState('location', 'granted', 'Live GPS access enabled');
      else if (geo?.state === 'denied') setPermRowState('location', 'denied', 'Enable location in browser settings');
      const cam = await navigator.permissions.query({ name: 'camera' }).catch(() => null);
      if (cam?.state === 'granted') setPermRowState('camera', 'granted', 'Camera access enabled');
      else if (cam?.state === 'denied') setPermRowState('camera', 'denied', 'Enable camera in browser settings');
    }
  } catch {}
  try {
    if (localStorage.getItem('puja_files_perm_ack') === '1') setPermRowState('files', 'granted', 'File & Drive picker ready');
  } catch {}
  if (typeof Notification !== 'undefined') {
    if (Notification.permission === 'granted') setPermRowState('notifications', 'granted', 'Notifications enabled');
    else if (Notification.permission === 'denied') setPermRowState('notifications', 'denied', 'Enable notifications in browser settings');
  }
}
function openPermissionsModal(fromUser = false) {
  if (fromUser) closeToolboxWindow();
  refreshPermissionStatuses();
  $p('modal-app-permissions')?.classList.add('active');
}
function closePermissionsModal(remember = true) {
  if (remember) { try { localStorage.setItem('puja_permissions_prompted_v1', '1'); } catch {} }
  $p('modal-app-permissions')?.classList.remove('active');
}
async function requestAppPermission(kind) {
  if (kind === 'location') {
    if (!navigator.geolocation) return setPermRowState('location', 'denied', 'GPS not supported on this device');
    await new Promise(resolve => {
      navigator.geolocation.getCurrentPosition(
        () => { setPermRowState('location', 'granted', 'Live GPS access enabled'); try { startGeolocationTracking(); } catch {} resolve(); },
        () => { setPermRowState('location', 'denied', 'Location denied — enable in browser settings'); resolve(); },
        { enableHighAccuracy: true, timeout: 10000 }
      );
    });
  } else if (kind === 'camera') {
    if (!navigator.mediaDevices?.getUserMedia) return setPermRowState('camera', 'denied', 'Camera API unavailable (use HTTPS)');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      stream.getTracks().forEach(t => t.stop());
      setPermRowState('camera', 'granted', 'Camera access enabled');
    } catch {
      setPermRowState('camera', 'denied', 'Camera denied — enable in browser settings');
    }
  } else if (kind === 'files') {
    try { localStorage.setItem('puja_files_perm_ack', '1'); } catch {}
    setPermRowState('files', 'granted', 'File & Drive picker ready for uploads');
  } else if (kind === 'notifications') {
    if (typeof Notification === 'undefined') return setPermRowState('notifications', 'denied', 'Notifications not supported');
    try {
      const res = await Notification.requestPermission();
      if (res === 'granted') setPermRowState('notifications', 'granted', 'Notifications enabled');
      else setPermRowState('notifications', 'denied', 'Notifications blocked in browser settings');
    } catch {
      setPermRowState('notifications', 'denied', 'Could not request notifications');
    }
  }
}
async function requestAllAppPermissions() {
  for (const kind of ['location', 'camera', 'files', 'notifications']) {
    await requestAppPermission(kind);
  }
  showToast('Permission preferences updated!');
  setTimeout(() => closePermissionsModal(true), 500);
}
function stopListeners(list){ for(const unsub of list.splice(0)) try{unsub();}catch{} }
async function connectPuja() {
  if(backend) return backend;
  if(!connecting) connecting=(async()=>{
    const config=window.PUJA_FIREBASE_OVERRIDE||DEFAULT_FIREBASE_CONFIG;

    const m=await import('./firebase-client.mjs');
    backend=m.connect(config);
    return backend;
  })().catch(err=>{connecting=null;throw err;});
  return connecting;
}
function initCloudSync() {
  connectPuja().then(startPublicListeners).catch(()=>updateCloudStatus('Offline · local catalog',false));
}
const catalogState={remote:new Map(),tombstones:new Set(),loadedPandals:false,loadedTombstones:false,livePandals:false,liveTombstones:false};
function combineCatalogSpot(id,raw){
  const builtIn=MASTER_DEFAULT_SPOTS.find(p=>p.id===id);
  return normalizePujaPandal({...builtIn,...raw,id});
}
function applyCloudCatalog(){
  const c=catalogState;
  if(!c.loadedPandals||!c.loadedTombstones)return;
  const merged=new Map(MASTER_DEFAULT_SPOTS.map(p=>[p.id,normalizePujaPandal(p)]));
  for(const [id,p] of c.remote)merged.set(id,combineCatalogSpot(id,p));
  for(const id of c.tombstones)merged.delete(id);
  try{localStorage.setItem(STORAGE_KEYS.DELETED_IDS,JSON.stringify([...c.tombstones]));}catch{}
  savePandals([...merged.values()].map(sanitizePandalImages));
  refreshPujaViews();
}
function publishCommittedSpot(spot){publishCommittedSpots([spot]);}
function publishCommittedSpots(spots){
  // Only confirmed writes are published locally.
  const merged=new Map(pandals.map(p=>[p.id,p]));
  for(const spot of spots){const p=combineCatalogSpot(spot.id,spot);catalogState.remote.set(p.id,p);merged.set(p.id,sanitizePandalImages(p));if(selectedPandal&&selectedPandal.id===p.id)selectedPandal=p;}
  savePandals([...merged.values()]);
  try{refreshPujaViews();}catch(err){console.warn('Location saved; view refresh failed:',err);}
}
function startPublicListeners(){
  window.PujaRoadMapper?.sync();
  stopListeners(publicUnsubs);
  const f=backend.f,c=catalogState;
  c.livePandals=c.liveTombstones=false;
  const status=()=>updateCloudStatus(c.livePandals&&c.liveTombstones?'Online · live catalog':'Connecting / offline · cached catalog',c.livePandals&&c.liveTombstones);
  publicUnsubs.push(f.onSnapshot(f.collection(backend.pandal,'pandals'),{includeMetadataChanges:true},snap=>{
    c.livePandals=!snap.metadata.fromCache;status();
    if(snap.metadata.fromCache||snap.metadata.hasPendingWrites)return;
    c.remote=new Map(snap.docs.filter(d=>safePujaId(d.id)).map(d=>[d.id,d.data()]));
    c.loadedPandals=true;applyCloudCatalog();
  },err=>{c.livePandals=false;console.warn(err);updateCloudStatus('Catalog sync unavailable',false);}));
  publicUnsubs.push(f.onSnapshot(f.collection(backend.pandal,'deleted_pandals'),{includeMetadataChanges:true},snap=>{
    c.liveTombstones=!snap.metadata.fromCache;status();
    if(snap.metadata.fromCache||snap.metadata.hasPendingWrites)return;
    c.tombstones=new Set(snap.docs.map(d=>d.id));c.loadedTombstones=true;applyCloudCatalog();
  },err=>{c.liveTombstones=false;console.warn(err);updateCloudStatus('Deletion sync unavailable',false);}));
}
async function initAuth() {
  // Clear old, forgeable session + credential caches. Never migrate password hashes.
  try {
    for(const k of Object.keys(localStorage)) if(k==='puja_parikrama_auth_v1'||k.startsWith('puja_user_cache_')||['puja_user_ratings','puja_hopper_id','puja_last_author','puja_firebase_config_v1','puja_community_sync_v2'].includes(k)) localStorage.removeItem(k);
  } catch {}
  safeAuthView('Initial account controls',updateAuthUI); showLanding();
  try {
    await connectPuja();
    // Register auth before optional road/catalog listeners, so a catalog error cannot block login.
    authUnsub=backend.a.onIdTokenChanged(backend.auth,user=>handlePujaSession(user).catch(err=>{
      console.warn('Auth session:',err);
      if(user?.uid && backend?.auth.currentUser?.uid===user.uid && !entered){
        setAuthMessage('Could not open the app. Tap Sign in to retry. '+readablePujaError(err),'error');
        $p('account-switch-user').hidden=false;
      }
    }));
    safeAuthView('Public catalog sync',startPublicListeners);
  } catch { updateCloudStatus('Offline · local catalog',false); setAuthMessage('Online authentication is unavailable. Check connection and Firebase setup; guest browsing is still available.','error'); }
}
async function handlePujaSession(user, explicit=false) {
  // Both credential results and Firebase's observer call this function. A token refresh
  // must never reopen the profile or reset the user's current tab.
  const liveUser=backend?.auth.currentUser;
  if((user?.uid||null)!==(liveUser?.uid||null))return;
  if(user?.uid && accountReady && currentAuth.uid===user.uid && currentAuth.emailVerified===Boolean(user.emailVerified)){
    currentAuth.role=isPujaAdminEmail(user)?'admin':'user';
    if(explicit||(user.emailVerified&&(!entered||$p('app-container').hidden))){
      enterPujaApp();if(user.emailVerified)showMapLoginSuccess();
    }else safeAuthView('Refresh account controls',updateAuthUI);
    return;
  }
  if(!user && !currentAuth.uid)return;
  const wasVerified=currentAuth.uid===user?.uid&&currentAuth.emailVerified===true;
  const needsFreshToken=currentAuth.uid===user?.uid&&!currentAuth.emailVerified&&user?.emailVerified;
  const hadAccount=Boolean(currentAuth.uid), epoch=++authEpoch;
  // Do not await a road lease release or any network/profile request before revealing the map.
  if(hadAccount && currentAuth.uid!==user?.uid){
    window.PujaPresence?.resetSession();
    try{Promise.resolve(window.PujaRoadMapper?.discard(false)).catch(err=>console.warn('Discard road draft:',err));}catch(err){console.warn('Discard road draft:',err);}
  }
  closeProfile();stopListeners(personalUnsubs);
  accountReady=false;profileReady=false;retryProfileSync=null;myPlanReady=false;
  profile=null;stats=null;mySubmissions=[];myReceipts=[];profileEditing=false;
  if(!user){
    currentAuth={role:'guest',name:'Guest'};visitPlans=loadStoredPlans();myPlanReady=true;
    $p('verification-actions').hidden=true;$p('account-switch-user').hidden=true;
    safeAuthView('Signed out controls',updateAuthUI);showLanding();return;
  }
  const verified=Boolean(user.emailVerified),isAdmin=isPujaAdminEmail(user);
  const defaultAvatar=isAdmin?SUPREME_ADMIN_AVATAR:DEFAULT_AVATAR;
  const name=safePujaText(user.displayName,48)||safePujaText(user.email?.split('@')[0],48)||'Puja Hopper';
  profile={uid:user.uid,displayName:name,avatar:defaultAvatar,avatarFrame:''};
  selectedAvatar=defaultAvatar;selectedFrame='';stats={xp:0,approved:0};
  currentAuth={uid:user.uid,name,role:isAdmin?'admin':'user',email:user.email||'',emailVerified:verified};
  // Do not display or save another user's plans while the authenticated profile loads.
  visitPlans=verified?[]:loadStoredPlans();myPlanReady=!verified;accountReady=true;
  $p('verification-actions').hidden=verified;$p('account-switch-user').hidden=true;
  enterPujaApp();
  if(verified)showMapLoginSuccess(wasVerified?'Signed in successfully.':'Signed in successfully. Welcome to the map!');
  else {showToast('Signed in. Verify your email to unlock cloud profile & XP.');return;}
  let refreshing=false,refreshToken=Boolean(needsFreshToken);
  const stillCurrent=()=>epoch===authEpoch&&backend?.auth.currentUser?.uid===user.uid;
  const syncSession=async()=>{
    if(refreshing||!stillCurrent()||pendingPlanWrites||profileEditing)return;
    refreshing=true;
    try{
      if(refreshToken){await user.getIdToken(true);refreshToken=false;}
      if(!stillCurrent())return;
      const next=await accountApi('session',{},user.uid);
      if(!stillCurrent()||pendingPlanWrites||profileEditing)return;
      if(!next.profile||typeof next.profile!=='object')throw Error('Cloud profile is unavailable.');
      stats=next.stats||{xp:0,approved:0};
      profile={...next.profile,avatar:PujaArt.resolveAvatar(next.profile.avatar,Number(stats?.xp)||0)};
      if(currentAuth.role==='admin'&&(!profile.avatar||profile.avatar==='png:a:diya'))profile.avatar=SUPREME_ADMIN_AVATAR;
      selectedAvatar=profile.avatar;selectedFrame=profile.avatarFrame||'';
      myReceipts=Array.isArray(next.receipts)?next.receipts:[];
      currentAuth.name=safePujaText(profile.displayName,48)||'Puja Hopper';
      visitPlans=normalizePlans(next.plans);myPlanReady=true;profileReady=true;
      safeAuthView('Cloud account controls',updateAuthUI);
      if($p('modal-profile')?.classList.contains('active'))safeAuthView('Cloud profile display',()=>renderProfile());
      safeAuthView('Cloud itinerary display',renderItineraryList);safeAuthView('Plan count',updatePlanCounter);
    }catch(err){if(stillCurrent())console.warn('Account sync will retry:',err.message);}
    finally{refreshing=false;}
  };
  retryProfileSync=syncSession;
  // Defer cloud work until after the current login-to-map task has completed.
  const first=setTimeout(()=>syncSession(),0),timer=setInterval(()=>syncSession(),30000);
  personalUnsubs.push(()=>clearTimeout(first),()=>clearInterval(timer));
  safeAuthView('Contribution history subscription',()=>{
    const {f}=backend;
    personalUnsubs.push(f.onSnapshot(f.query(f.collection(backend.pandal,'submissions'),f.where('uid','==',user.uid)),snap=>{
      if(!stillCurrent())return;mySubmissions=snap.docs.map(d=>({id:d.id,...d.data()}));
      if($p('modal-profile')?.classList.contains('active'))safeAuthView('Contribution history',()=>renderProfile());
    },()=>{if(stillCurrent())textPuja('profile-history-status','Contribution history unavailable.');}));
  });
}
async function resendSignupOtp() {
  if (authBusy || resendCooldown > 0 || !signupEmail) return;
  authBusy = true;
  if ($p('btn-resend-otp')) $p('btn-resend-otp').disabled = true;
  setAuthMessage('Sending a new verification code…');
  try {
    await accountApi('send-otp', { email: signupEmail, displayName: signupName });
    startResendCooldown(45);
    setAuthMessage('A new 6-digit code has been sent to ' + signupEmail + '.', 'success');
  } catch (err) {
    setAuthMessage(readablePujaError(err), 'error');
    if ($p('btn-resend-otp')) $p('btn-resend-otp').disabled = false;
  } finally {
    authBusy = false;
  }
}
async function handleUserLogin(e) {
  e.preventDefault(); if(authBusy)return; authBusy=true;
  $p('account-submit').disabled=true;
  try {
    if(loginMode==='signup'){
      if(signupStep==='email'){
        const name=safePujaText($p('account-name').value,48);
        const email=$p('account-email').value.trim().toLowerCase();
        if(!name)throw Error('Enter your display name first.');
        if(!email||!$p('account-email').checkValidity())throw Error('Enter a valid email address.');
        setAuthMessage('Sending verification code to your email…');
        await accountApi('send-otp',{email,displayName:name});
        signupEmail=email; signupName=name; signupToken=''; signupStep='code';
        renderSignupStep();
        startResendCooldown(45);
        setAuthMessage('We sent a 6-digit code to '+email+'. Enter it below to unlock the password step.','success');
        $p('account-otp')?.focus();
      }else if(signupStep==='code'){
        const code=$p('account-otp').value.replace(/\D/g,'').slice(0,6);
        if(code.length!==6)throw Error('Enter the 6-digit verification code sent to your email.');
        setAuthMessage('Verifying code…');
        const res=await accountApi('verify-otp',{email:signupEmail,code});
        signupToken=res.verificationToken;
        if(res.displayName)signupName=res.displayName;
        signupStep='password';
        stopResendCooldown();
        renderSignupStep();
        setAuthMessage('Email verified! Now set your password to finish creating your account.','success');
        $p('account-password')?.focus();
      }else{
        const password=$p('account-password').value;
        const confirmPw=$p('account-password-confirm').value;
        if(password.length<8)throw Error('Choose a password of at least 8 characters.');
        if(password!==confirmPw)throw Error('Passwords do not match.');
        setAuthMessage('Creating your account…');
        await accountApi('complete-signup',{email:signupEmail,verificationToken:signupToken,password});
        await connectPuja();
        const result=await backend.a.signInWithEmailAndPassword(backend.auth,signupEmail,password);
        signupStep='email'; signupToken=''; signupEmail=''; signupName='';
        if($p('account-otp'))$p('account-otp').value='';
        if($p('account-password'))$p('account-password').value='';
        if($p('account-password-confirm'))$p('account-password-confirm').value='';
        setAuthMessage('Account created and verified! Opening app…','success');
        await handlePujaSession(result.user,true);
      }
    }else{
      setAuthMessage('Connecting securely…');
      await connectPuja();
      const email=$p('account-email').value.trim(),password=$p('account-password').value;
      const result=await backend.a.signInWithEmailAndPassword(backend.auth,email,password);
      if(!result.user.emailVerified){$p('verification-actions').hidden=false;setAuthMessage('Verify your email before contributing.','info');}
      else{setAuthMessage('Signed in! Opening app…','success');}
      $p('account-password').value='';
      await handlePujaSession(result.user,true);
    }
  }catch(err){setAuthMessage(readablePujaError(err),'error');}
  finally{authBusy=false;$p('account-submit').disabled=false;}
}
async function signInWithPujaGoogle() {
  if (authBusy) return;
  authBusy = true;
  const gBtn = $p('btn-google-signin');
  const sBtn = $p('account-submit');
  if (gBtn) gBtn.disabled = true;
  if (sBtn) sBtn.disabled = true;
  setAuthMessage('Opening Google sign-in…');
  try {
    await connectPuja();
    const provider = new backend.a.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    const result = await backend.a.signInWithPopup(backend.auth, provider);
    stopResendCooldown();
    signupStep = 'email'; signupToken = ''; signupEmail = ''; signupName = '';
    if (!result.user.emailVerified) {
      $p('verification-actions').hidden = false;
      setAuthMessage('Verify your email before contributing.', 'info');
    } else {
      setAuthMessage('Signed in with Google! Opening app…', 'success');
    }
    await handlePujaSession(result.user,true);
  } catch (err) {
    setAuthMessage(readablePujaError(err), 'error');
  } finally {
    authBusy = false;
    if (gBtn) gBtn.disabled = false;
    if (sBtn) sBtn.disabled = false;
  }
}
async function resetPujaPassword(){
  const input=$p('account-email'),btn=$p('btn-forgot-password');
  const email=input.value.trim().toLowerCase();
  if(!email||!input.checkValidity())return setAuthMessage('Enter your email address first.','error');
  if(authBusy||btn?.disabled)return;
  authBusy=true;
  if(btn)btn.disabled=true;
  setAuthMessage('Sending Puja-themed reset link…');
  try{
    await accountApi('send-reset',{email});
    setAuthMessage('If the account exists, a Puja-themed reset link has been sent to your email. Check Inbox (and Spam/Promotions).','success');
  }catch(err){
    setAuthMessage(readablePujaError(err),'error');
  }finally{
    authBusy=false;
    if(btn)btn.disabled=false;
  }
}
async function resendPujaVerification(){try{const u=backend.auth.currentUser;if(!u)throw Error('Sign in first.');await backend.a.sendEmailVerification(u);setAuthMessage('Verification email sent.','success');}catch(err){setAuthMessage(readablePujaError(err),'error');}}
async function checkPujaVerification(){try{const u=backend.auth.currentUser;if(!u)throw Error('Sign in first.');await u.reload();if(!u.emailVerified)throw Error('Email is not verified yet. Check your inbox.');setAuthMessage('Email verified! Opening app…','success');await handlePujaSession(u,true);}catch(err){setAuthMessage(readablePujaError(err),'error');}}
async function signOutPuja(asGuest=false){
  try { await Promise.race([Promise.resolve(window.PujaPresence?.stopSharing()),new Promise(resolve=>setTimeout(resolve,1200))]); window.PujaPresence?.resetSession(); await window.PujaRoadMapper?.discard(false); if(backend)await backend.a.signOut(backend.auth);
    ++authEpoch;stopListeners(personalUnsubs);profile=null;stats=null;accountReady=false;profileReady=false;retryProfileSync=null;profileEditing=false;mySubmissions=[];myReceipts=[];
    currentAuth={role:'guest',name:'Guest'};visitPlans=loadStoredPlans();myPlanReady=true;
    closeProfile();updateAuthUI();refreshPujaViews();showLanding();
    if(asGuest)enterPujaApp();
  }catch(err){showToast(readablePujaError(err));}
}
function normalizePlans(plans){
  if(!Array.isArray(plans))return [];
  return plans.filter(p=>p&&safePujaId(p.id)&&safePujaId(p.pandalId)).slice(0,200).map(p=>({id:p.id,pandalId:p.pandalId,time:safePujaText(p.time,80),date:safePujaText(p.date,30),completed:p.completed===true}));
}
function persistPujaPlans(plans){
  const items=normalizePlans(plans);
  if(!currentAuth.uid){try{localStorage.setItem('puja_guest_plans_v3',JSON.stringify(items));}catch{showToast('Could not save guest itinerary on this device.');}return;}
  if(!accountReady||!myPlanReady)return showToast('Account itinerary is not ready. Try again.');
  const uid=currentAuth.uid; pendingPlanWrites++;
  planWrite=planWrite.catch(()=>{}).then(()=>accountApi('plans',{items},uid)).catch(async err=>{
    showToast('Itinerary was not saved online: '+readablePujaError(err));
    try{const snap=await accountApi('session',{},uid);if(currentAuth.uid===uid){visitPlans=normalizePlans(snap.plans);renderItineraryList();updatePlanCounter();}}catch{}
  }).finally(()=>pendingPlanWrites--);
}
function getBadge(xp){return BADGES.filter(b=>xp>=b[2]).at(-1)||BADGES[0];}
function openProfile(){
  if(!requirePujaAccount())return;
  if(!backend?.auth.currentUser?.emailVerified){
    closeToolboxWindow(); showSignIn(); $p('verification-actions').hidden=false;
    setAuthMessage('Verify your email to unlock your Supabase cloud profile, avatar & XP.','info'); return;
  }
  if(!profileReady){retryProfileSync?.();showToast('Cloud profile is still loading. The map is ready; open Profile again shortly.');return;}
  closeToolboxWindow();profileEditing=false;selectedAvatar=profile?.avatar||DEFAULT_AVATAR;renderProfile(true);$p('modal-profile').classList.add('active');
}
function closeProfile(){ $p('modal-profile')?.classList.remove('active');profileEditing=false; }
function renderProfile(force=false){
  if(!profile||!$p('modal-profile')||(!force&&!$p('modal-profile').classList.contains('active')))return;
  if(force||!profileEditing){$p('profile-displayname').value=profile.displayName;const previous=selectedAvatar;selectedAvatar=PujaArt.resolveAvatar(profile.avatar,Number(stats?.xp)||0);selectedFrame=profile.avatarFrame||'';const tier=$p('profile-avatar-tier');if(tier&&force)tier.value='all';renderAvatarOptions();}
  paintPujaAvatar($p('profile-avatar-large'),profile.avatar,profile.avatarFrame);
  applyAdminAvatarBadge($p('profile-avatar-large'),currentAuth.role==='admin');
  textPuja('profile-title',profile.displayName);
  textPuja('profile-email',currentAuth.email||'');textPuja('profile-uid',currentAuth.uid);
  const xp=Math.max(0,Number(stats?.xp)||0), badge=getBadge(xp), next=BADGES.find(b=>b[2]>xp);
  textPuja('profile-xp',xp+' XP');textPuja('profile-badge',badge[1]);
  textPuja('profile-next',next?`${next[2]-xp} XP until ${next[1]}`:'All badges unlocked!');
  $p('profile-progress').value=next?100*(xp-badge[2])/(next[2]-badge[2]):100;
  textPuja('profile-approved',String(stats?.approved||0));textPuja('profile-pending',String(mySubmissions.filter(s=>s.status==='pending').length));
  const badges=$p('profile-badges');badges.replaceChildren();
  BADGES.forEach(b=>{const node=document.createElement('div');node.className='puja-badge '+(xp>=b[2]?'earned':'locked');const emoji=document.createElement('span');emoji.innerHTML=PujaArt.emblem(['em:a:diya','em:a:chakra','em:b:temple','em:g:bell','em:r:trishul','em:r:crown'][BADGES.indexOf(b)]);const title=document.createElement('strong');title.textContent=b[1];const small=document.createElement('small');small.textContent=b[2]+' XP · '+(xp>=b[2]?'Earned':'Locked');node.append(emoji,title,small);badges.append(node);});
  const history=$p('profile-history');history.replaceChildren();
  const receipts=new Map(myReceipts.map(r=>[r.id,r]));
  const all=[...mySubmissions,...myReceipts.filter(r=>!mySubmissions.some(s=>s.id===r.id))].sort((a,b)=>(b.createdAt?.seconds||0)-(a.createdAt?.seconds||0));
  textPuja('profile-history-status',all.length?'':'No contributions yet. Add a spot, photo, or report to start earning.');
  all.slice(0,75).forEach(s=>{const r=receipts.get(s.id);const row=document.createElement('div');row.className='puja-history-row';const title=document.createElement('div');title.textContent=(LABELS[s.type]||'Contribution')+' · '+(s.targetName||r?.targetName||s.targetId||'Spot');const status=document.createElement('strong');status.textContent=s.status==='approved'?(r?'+'+r.points+' XP':'Approved · XP pending'):s.status==='rejected'?'Rejected':'Pending review';status.className='status-'+s.status;row.append(title,status);history.append(row);});
}
function paintPujaAvatar(node,value,frame=''){
  if(!node)return;
  node.replaceChildren();
  const composite=document.createElement('span');composite.className='puja-avatar-composite';
  const portrait=document.createElement('span');portrait.className='puja-avatar-portrait';
  if(PujaArt.safePhoto(value)){
    const img=document.createElement('img');img.className='puja-personal-avatar';img.alt='Profile photo';img.referrerPolicy='no-referrer';img.src=value;
    img.onerror=()=>{portrait.innerHTML=PujaArt.emblem(DEFAULT_AVATAR);};portrait.append(img);
  }else portrait.innerHTML=PujaArt.emblem(value);
  if(PujaArt.frameById.has(frame)){
    composite.classList.add('has-frame');const ring=document.createElement('span');ring.className='puja-avatar-ring';ring.innerHTML=PujaArt.frameImage(frame);composite.append(ring);
  }
  composite.append(portrait);node.append(composite);
}
function renderAvatarPreview(){
  const value=selectedAvatar==='google'?profile?.googlePicture:selectedAvatar;
  paintPujaAvatar($p('profile-avatar-preview'),value,selectedFrame);
  const art=PujaArt.byId.get(selectedAvatar);
  const name=art?art.name+' · '+art.tier:PujaArt.safePhoto(value)?'Personal photo':'Classic avatar';
  textPuja('profile-avatar-selection',name+(PujaArt.frameById.has(selectedFrame)?' · '+PujaArt.frameById.get(selectedFrame).name+' frame':''));
}
function renderFrameOptions(){
  const box=$p('profile-frame-options');if(!box)return;
  const isAdmin=currentAuth?.role==='admin';
  const xp=isAdmin?Infinity:Math.max(0,Number(stats?.xp)||0);box.replaceChildren();
  for(const frame of [{id:'',name:'No frame',xp:0},...PujaArt.frames]){
    const unlocked=isAdmin||xp>=frame.xp;
    const b=document.createElement('button');b.type='button';b.className='puja-avatar-tile';
    b.disabled=!unlocked;b.classList.toggle('active',frame.id===selectedFrame);b.classList.toggle('avatar-locked',!unlocked);
    b.setAttribute('aria-pressed',String(frame.id===selectedFrame));b.title=frame.name+' — '+(isAdmin?'Unlocked (Admin)':unlocked?'Available':frame.xp+' XP required');
    const visual=document.createElement('span');visual.className='puja-frame-tile-preview';paintPujaAvatar(visual,selectedAvatar==='google'?profile?.googlePicture:selectedAvatar,frame.id);
    const name=document.createElement('strong');name.textContent=frame.name;const status=document.createElement('small');status.textContent=frame.id===selectedFrame?'Selected':isAdmin?'Admin':unlocked?'Available':frame.xp.toLocaleString()+' XP';
    b.append(visual,name,status);b.onclick=()=>{selectedFrame=frame.id;profileEditing=true;renderFrameOptions();renderAvatarPreview();};box.append(b);
  }
  textPuja('profile-frame-count',isAdmin?'All '+PujaArt.frames.length+' frames unlocked (Admin)':PujaArt.frames.filter(f=>xp>=f.xp).length+' / '+PujaArt.frames.length+' frames available');
}
function renderAvatarOptions(){
  const box=$p('profile-avatar-options');if(!box)return;
  const tier=$p('profile-avatar-tier')?.value||'all';
  const isAdmin=currentAuth?.role==='admin';
  const xp=isAdmin?Infinity:Math.max(0,Number(stats?.xp)||0);
  const isHelper=isPujaHelperEmail(currentAuth?.email);
  const eligible=AVATARS.filter(a=>{
    if(a.id===SUPREME_ADMIN_AVATAR)return isAdmin;
    if(a.id===HELPER_AVATAR)return isAdmin||isHelper;
    return true;
  });
  const catalog=eligible.filter(a=>tier==='all'||PujaArt.avatarCollection(a)===tier).sort((a,b)=>a.xp-b.xp);
  box.replaceChildren();
  for(const a of catalog){
    const unlocked=isAdmin||xp>=a.xp;
    const b=document.createElement('button');b.type='button';b.className='puja-avatar-tile';b.classList.toggle('active',a.id===selectedAvatar);b.classList.toggle('avatar-locked',!unlocked);
    b.setAttribute('aria-pressed',String(a.id===selectedAvatar));
    b.title=a.name+' — '+(a.id===SUPREME_ADMIN_AVATAR?'Admin Only (Default)':isAdmin?'Unlocked (Admin)':a.id===HELPER_AVATAR?(unlocked?'Approved Helper':'Helper · '+a.xp+' XP required'):unlocked?'Available':a.xp+' XP required');
    b.disabled=!unlocked;
    const image=document.createElement('span');image.innerHTML=PujaArt.emblem(a.id);
    const label=document.createElement('strong');label.textContent=a.name;
    const status=document.createElement('small');status.textContent=a.id===selectedAvatar?'Selected':a.id===SUPREME_ADMIN_AVATAR?'Admin Only':isAdmin?'Admin':unlocked?'Available':a.xp+' XP';
    b.append(image,label,status);
    b.onclick=()=>{selectedAvatar=a.id;profileEditing=true;renderAvatarOptions();};
    box.append(b);
  }
  textPuja('profile-avatar-count',isAdmin?'All '+eligible.length+' avatars unlocked (Admin)':eligible.filter(a=>xp>=a.xp).length+' / '+eligible.length+' unlocked · '+catalog.length+' shown · '+xp+' XP');
  const google=$p('avatar-google');if(google)google.hidden=!PujaArt.safePhoto(profile?.googlePicture);
  renderFrameOptions();renderAvatarPreview();
}
function chooseGoogleAvatar(){
  if(!PujaArt.safePhoto(profile?.googlePicture))return showToast('Sign in with Google to use its profile photo.');
  selectedAvatar='google';profileEditing=true;renderAvatarOptions();
}
async function chooseDeviceAvatar(event){
  const file=event.target.files?.[0];event.target.value='';
  if(!file||avatarPhotoBusy)return;
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>10*1024*1024)return showToast('Choose a JPG, PNG or WebP photo under 10 MB.');
  const uid=currentAuth.uid;avatarPhotoBusy=true;profileEditing=true;$p('profile-save').disabled=true;
  try{
    const url=URL.createObjectURL(file);
    try{
      const img=new Image();img.src=url;await img.decode();
      if(!img.naturalWidth||!img.naturalHeight||img.naturalWidth*img.naturalHeight>40000000)throw Error('Photo dimensions are too large.');
      const canvas=document.createElement('canvas');canvas.width=canvas.height=160;
      const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,160,160);
      const side=Math.min(img.naturalWidth,img.naturalHeight);ctx.drawImage(img,(img.naturalWidth-side)/2,(img.naturalHeight-side)/2,side,side,0,0,160,160);
      let data=canvas.toDataURL('image/jpeg',0.82);if(!PujaArt.safePhoto(data))data=canvas.toDataURL('image/jpeg',0.55);
      if(!PujaArt.safePhoto(data))throw Error('Could not prepare this photo.');
      if(currentAuth.uid!==uid||!$p('modal-profile').classList.contains('active'))return;
      selectedAvatar=data;profileEditing=true;renderAvatarOptions();showToast('Photo selected. Save profile to store it online.');
    }finally{URL.revokeObjectURL(url);}
  }catch(err){showToast('Could not use photo: '+readablePujaError(err));}
  finally{avatarPhotoBusy=false;$p('profile-save').disabled=false;}
}
async function savePujaProfile(e){
  e.preventDefault();if(avatarPhotoBusy||!requirePujaAccount())return;
  if(!profileReady)return showToast('Wait for your cloud profile before saving.');
  const name=safePujaText($p('profile-displayname').value,48);if(!name)return showToast('Enter a display name.');
  if($p('profile-save').disabled)return;
  const uid=currentAuth.uid,button=$p('profile-save');button.disabled=true;
  try{const result=await accountApi('profile',{displayName:name,avatar:selectedAvatar==='google'?selectedAvatar:PujaArt.resolveAvatar(selectedAvatar,Number(stats?.xp)||0),avatarFrame:selectedFrame},uid);if(currentAuth.uid===uid){profile=result.profile;currentAuth.name=profile.displayName;profileEditing=false;updateAuthUI();renderProfile(true);showToast('Profile saved online.');}}
  catch(err){showToast(readablePujaError(err));}finally{button.disabled=false;}
}
async function copyPujaId(){try{await navigator.clipboard.writeText(currentAuth.uid);showToast('User ID copied.');}catch{showToast('Select and copy the ID shown in your profile.');}}

function validateContribution(type,targetId,payload){
  if(!Object.hasOwn(REWARDS,type)||!safePujaId(targetId)||!payload||typeof payload!=='object')throw Error('Invalid contribution.');
  const t=(v,max=300)=>safePujaText(v,max);
  const integer=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
  if(type==='new'){
    const lat=Number(payload.location?.lat),lng=Number(payload.location?.lng);
    if(!t(payload.name)||!Number.isFinite(lat)||!Number.isFinite(lng)||Math.abs(lat)>90||Math.abs(lng)>180)throw Error('Enter a spot name and valid map location.');
    if(!targetId.startsWith('pandal-custom-'))throw Error('Invalid new spot ID.');
    const p=normalizePujaPandal({id:targetId,name:payload.name,pujaName:payload.pujaName,clubName:payload.clubName,phone:payload.phone,category:payload.category,pujaType:payload.pujaType,customEmoji:payload.customEmoji,icon:payload.icon,theme:payload.theme,description:payload.description,location:{lat,lng},address:payload.address,zone:payload.zone,city:payload.city,images:Array.isArray(payload.images)?payload.images.slice(0,1):[],thumbnail:payload.thumbnail,trafficLevel:payload.trafficLevel,estimatedQueueMins:integer(payload.estimatedQueueMins,0,600)?payload.estimatedQueueMins:0,rating:0,reviewCount:0,ratingCount:0,ratingSum:0,userRatings:[],userPhotos:[],visitCount:0,isBeautyPick:false,isHeritage:false});
    return p;
  }
  if(type==='review'){if(!integer(payload.rating,1,5))throw Error('Select 1–5 stars.');const note=t(payload.note,500);return note?{rating:payload.rating,note}:{rating:payload.rating};}
  if(type==='queue'){if(!integer(payload.minutes,0,600))throw Error('Queue must be 0–600 minutes.');return {minutes:payload.minutes};}
  if(type==='crowd'){if(!['low','moderate','heavy','jam'].includes(payload.level))throw Error('Select a crowd level.');return {level:payload.level};}
  if(type==='duplicate'){const reason=t(payload.reason,500);if(reason.length<8)throw Error('Describe the duplicate spot (at least 8 characters).');return {reason};}
  if(type==='photo'){const url=safePujaImage(payload.url);if(!url)throw Error('Image invalid or too large. Use a compressed image or HTTPS URL.');return {url,caption:t(payload.caption,180)};}
  if(type==='edit'){
    const p={}; for(const key of ['name','theme','zone','city','pujaName','phone','address','description','category','customEmoji','icon']) if(payload[key]!==undefined) p[key]=t(payload[key],key==='description'?1500:300);
    if(!p.name)throw Error('A spot name is required.');
    if(p.category && !Object.hasOwn(MARKER_CATEGORY_CONFIG,p.category))throw Error('Invalid place category.');
    if(payload.location!==undefined){const lat=payload.location?.lat,lng=payload.location?.lng;if(!Number.isFinite(lat)||!Number.isFinite(lng)||Math.abs(lat)>90||Math.abs(lng)>180)throw Error('Invalid map coordinates.');p.location={lat,lng};}
    if(p.customEmoji||p.icon){p.customEmoji=p.icon=PujaArt.markerValue(p.category||'other',p.customEmoji||p.icon);}
    if(['low','moderate','heavy','jam'].includes(payload.trafficLevel))p.trafficLevel=payload.trafficLevel;
    if(!integer(payload.estimatedQueueMins,0,600))throw Error('Invalid waiting time (0–600 minutes).');
    p.estimatedQueueMins=payload.estimatedQueueMins;
    if(payload.thumbnail!==undefined){const url=safePujaImage(payload.thumbnail);if(!url)throw Error('Invalid cover image.');p.thumbnail=url;}
    return p;
  }
}
function contributionPatch(type,data,updated){
  if(type==='edit')return {...data};
  const keys={
    photo:['userPhotos','thumbnail','photosPostedCount'],
    queue:['estimatedQueueMins','trafficLevel','crowdUpdatedAt'],
    crowd:['trafficLevel','crowdUpdatedAt'],
    review:['userRatings','initialBaseRating','initialReviewCount','rating','reviewCount','ratingCount']
  }[type]||[];
  return Object.fromEntries(keys.filter(k=>updated[k]!==undefined).map(k=>[k,updated[k]]));
}
async function submitContribution(type,target,payload){
  if(!requirePujaAccount())throw Error('Sign in required.');
  const uid=currentAuth.uid, targetId=target.id, data=validateContribution(type,targetId,payload);
  const date=new Date().toISOString().slice(0,10);
  const id=['review','duplicate'].includes(type)?uid+'_'+type+'_'+targetId:['edit','crowd','queue'].includes(type)?uid+'_'+type+'_'+targetId+'_'+date:crypto.randomUUID();
  if(inFlight.has(id))throw Error('This contribution is already being submitted.');
  inFlight.add(id);
  try{
    const f=backend.f;
    // Duplicate reports stay in submissions for admin review.
    if(type==='duplicate'){
      const ref=pandalDoc('submissions',id);
      await f.runTransaction(backend.pandal,async tx=>{
        const prior=await tx.get(ref);
        if(prior.exists())throw Error('You already submitted a duplicate report for this spot.');
        tx.set(ref,{uid,type,targetId,targetName:safePujaText(target.name,150)||'Spot',authorName:safePujaText(currentAuth.name,48),avatar:'🪔',payload:data,status:'pending',rewarded:false,createdAt:timestamp()});
      });
      showToast('Duplicate report sent to administrator.'); return id;
    }
    // Live community contributions publish directly to Firestore so everyone sees them immediately.
    const item={id,uid,type,targetId,authorName:safePujaText(currentAuth.name,48)||'Puja Hopper',payload:data};
    const targetRef=pandalDoc('pandals',targetId);
    const admin=currentAuth.role==='admin'&&backend.auth.currentUser.emailVerified;
    const pendingId=type==='review'?id:crypto.randomUUID();
    const committed=await f.runTransaction(backend.pandal,async tx=>{
      const [remote,deleted]=await Promise.all([tx.get(targetRef),tx.get(pandalDoc('deleted_pandals',targetId))]);
      if(deleted.exists())throw Error('This location has been removed.');
      if(type==='new'){
        if(remote.exists())throw Error('A spot already exists with this ID.');
        const created=applyApprovedContribution(item,null);
        tx.set(targetRef,created);return created;
      }else{
        const builtin=MASTER_DEFAULT_SPOTS.find(p=>p.id===targetId);
        const original=remote.exists()?{...builtin,...remote.data(),id:targetId}:builtin;
        if(!original)throw Error('Location not found.');
        if(!admin && type==='edit' && data.location===undefined && (!remote.exists() || original.contributorUid!==uid)){
          throw Error('Only the admin or the user who marked this location can edit its details.');
        }
        if(!admin && (!remote.exists() || (type==='edit' && data.location!==undefined))){
          if(!backend.auth.currentUser.emailVerified)throw Error('Verify your email before submitting this change for approval.');
          const ref=pandalDoc('submissions',pendingId);
          const prior=await tx.get(ref);
          if(prior.exists())throw Error('This contribution is already awaiting review.');
          tx.set(ref,{uid,type,targetId,targetName:safePujaText(target.name,150)||'Spot',authorName:item.authorName,avatar:'🪔',payload:data,status:'pending',rewarded:false,createdAt:timestamp()});
          return {pendingSubmission:pendingId};
        }
        const updated=applyApprovedContribution(item,original);
        const patch=contributionPatch(type,data,updated);
        if(remote.exists())tx.update(targetRef,patch);else tx.set(targetRef,updated);
        return remote.exists()?{...original,...patch,id:targetId}:updated;
      }
    });
    if(committed.pendingSubmission){showToast('Sent for administrator approval. The map updates automatically once approved.');return committed.pendingSubmission;}
    publishCommittedSpot(committed);
    // Record verified live contribution receipt in Supabase so XP, badges & leaderboard update immediately.
    let xpToast='';
    if(backend?.auth.currentUser?.emailVerified && Object.hasOwn(REWARDS,type) && type!=='duplicate'){
      try{
        const awarded=await accountApi('award-live',{targetId,type,submissionId:id},uid);
        if(awarded?.stats && currentAuth.uid===uid){
          stats=awarded.stats;
          if(awarded.receipt && !myReceipts.some(r=>r.id===awarded.receipt.id)){
            myReceipts=[awarded.receipt,...myReceipts].slice(0,100);
            xpToast=` · +${awarded.receipt.points} XP`;
          }
          if($p('modal-profile')?.classList.contains('active')) renderProfile();
        }
      }catch(xpErr){console.warn('XP receipt sync deferred:',xpErr.message);}
    }
    showToast((type==='new'?'Location marked · live on everyone’s map!':'Update saved · live on everyone’s map!')+xpToast);
    return id;
  }finally{inFlight.delete(id);}
}
async function reportPujaCrowd(){
  if(!selectedPandal||!requirePujaAccount())return;
  const p=selectedPandal;
  const level=prompt('Crowd level (low, moderate, heavy, jam):',p.trafficLevel);
  if(level===null)return;
  try{await submitContribution('crowd',p,{level:level.trim().toLowerCase()});}catch(err){showToast(readablePujaError(err));}
}
async function reportPujaDuplicate(){
  if(!selectedPandal||!requirePujaAccount())return;
  const p=selectedPandal;const reason=prompt('Describe which existing spot this duplicates and why:');
  if(reason===null)return;
  try{await submitContribution('duplicate',p,{reason});}catch(err){showToast(readablePujaError(err));}
}
// Unified Report & Suggest modal
const REPORT_NON_PUJA = new Set(['food','streetfood','mela','medical','grocery','activity','icecream','bookstall','other']);
function openPujaReportModal() {
  if (!selectedPandal || !requirePujaAccount()) return;
  const p = selectedPandal;
  textPuja('report-spot-subtitle', `Spot: ${p.name}`);
  const isNonPuja = REPORT_NON_PUJA.has(p.category) || Boolean(p.phone);
  const canEdit = canEditPandal(p);
  if ($p('report-opt-phone')) $p('report-opt-phone').hidden = !isNonPuja;
  if ($p('report-opt-editform')) $p('report-opt-editform').hidden = !canEdit;
  if ($p('report-opt-refill')) $p('report-opt-refill').hidden = canEdit;
  if ($p('report-crowd-select')) $p('report-crowd-select').value = p.trafficLevel || 'low';
  if ($p('report-queue-input')) $p('report-queue-input').value = Number(p.estimatedQueueMins) || 0;
  if ($p('report-phone-input')) $p('report-phone-input').value = p.phone || '';
  if ($p('report-value-input')) $p('report-value-input').value = '';
  if ($p('report-note-input')) $p('report-note-input').value = '';
  if ($p('report-kind')) $p('report-kind').value = '';
  if ($p('report-dynamic-panel')) $p('report-dynamic-panel').hidden = true;
  if ($p('report-error')) { $p('report-error').textContent = ''; $p('report-error').hidden = true; }
  if ($p('report-submit-btn')) { $p('report-submit-btn').disabled = true; $p('report-submit-btn').textContent = 'Submit'; }
  document.querySelectorAll('#report-options-grid .report-opt-btn').forEach(b => b.classList.remove('active'));
  const catSel = $p('report-category-select');
  if (catSel && catSel.options.length === 0 && typeof MARKER_CATEGORY_CONFIG !== 'undefined') {
    for (const [k, cfg] of Object.entries(MARKER_CATEGORY_CONFIG)) {
      const opt = document.createElement('option');
      opt.value = k; opt.textContent = cfg.label || k;
      catSel.appendChild(opt);
    }
  }
  if (catSel) catSel.value = p.category || 'pandal_durga';
  $p('modal-report-spot')?.classList.add('active');
}
function closePujaReportModal() {
  $p('modal-report-spot')?.classList.remove('active');
}
function selectReportOption(kind) {
  if (kind === 'edit_form') {
    closePujaReportModal();
    if (typeof openEditPandalModal === 'function') openEditPandalModal(selectedPandal?.id, false);
    return;
  }
  if (kind === 'refill_form') {
    closePujaReportModal();
    if (typeof openEditPandalModal === 'function') openEditPandalModal(selectedPandal?.id, true);
    return;
  }
  if (kind === 'reviews') {
    closePujaReportModal();
    openSpotReviewsModal();
    return;
  }
  document.querySelectorAll('#report-options-grid .report-opt-btn').forEach(b => b.classList.toggle('active', b.dataset.kind === kind));
  if ($p('report-kind')) $p('report-kind').value = kind;
  if ($p('report-dynamic-panel')) $p('report-dynamic-panel').hidden = false;
  if ($p('report-error')) { $p('report-error').textContent = ''; $p('report-error').hidden = true; }
  for (const id of ['report-field-crowd','report-field-queue','report-field-phone','report-field-value','report-field-category','report-field-note','report-field-photo-shortcut']) {
    if ($p(id)) $p(id).hidden = true;
  }
  const btn = $p('report-submit-btn');
  if (btn) btn.disabled = false;
  if (kind === 'crowd') {
    if ($p('report-field-crowd')) $p('report-field-crowd').hidden = false;
    if (btn) btn.textContent = 'Update Crowd';
  } else if (kind === 'queue') {
    if ($p('report-field-queue')) $p('report-field-queue').hidden = false;
    if (btn) btn.textContent = 'Update Queue Time';
  } else if (kind === 'duplicate') {
    if ($p('report-field-note')) $p('report-field-note').hidden = false;
    textPuja('report-note-label', 'Which existing spot does this duplicate?');
    if ($p('report-note-input')) $p('report-note-input').placeholder = 'Name the duplicate spot and why (min 8 chars)...';
    if (btn) btn.textContent = 'Report Duplicate';
  } else if (kind === 'wrong_place') {
    if ($p('report-field-note')) $p('report-field-note').hidden = false;
    textPuja('report-note-label', 'Correct address / landmark or location issue');
    if ($p('report-note-input')) $p('report-note-input').placeholder = 'Describe where this spot actually is...';
    if (btn) btn.textContent = 'Send Location Report';
  } else if (kind === 'wrong_picture') {
    if ($p('report-field-note')) $p('report-field-note').hidden = false;
    if ($p('report-field-photo-shortcut')) $p('report-field-photo-shortcut').hidden = false;
    textPuja('report-note-label', 'What is wrong with the picture?');
    if ($p('report-note-input')) $p('report-note-input').placeholder = 'Wrong place photo, blurry, outdated...';
    if (btn) btn.textContent = 'Report Picture';
  } else if (kind === 'wrong_phone') {
    if ($p('report-field-phone')) $p('report-field-phone').hidden = false;
    if ($p('report-field-note')) $p('report-field-note').hidden = false;
    textPuja('report-note-label', 'Note (optional)');
    if ($p('report-note-input')) $p('report-note-input').placeholder = 'e.g. Old number disconnected';
    if (btn) btn.textContent = 'Suggest Phone Update';
  } else if (kind === 'wrong_name') {
    if ($p('report-field-value')) $p('report-field-value').hidden = false;
    textPuja('report-value-label', 'Correct spot name / spelling');
    if ($p('report-value-input')) { $p('report-value-input').value = selectedPandal?.name || ''; $p('report-value-input').placeholder = 'Enter correct name'; }
    if ($p('report-field-note')) $p('report-field-note').hidden = false;
    textPuja('report-note-label', 'Note (optional)');
    if ($p('report-note-input')) $p('report-note-input').placeholder = 'Spelling fix or official name...';
    if (btn) btn.textContent = 'Suggest Name Fix';
  } else if (kind === 'wrong_category') {
    if ($p('report-field-category')) $p('report-field-category').hidden = false;
    if ($p('report-field-note')) $p('report-field-note').hidden = false;
    textPuja('report-note-label', 'Note (optional)');
    if ($p('report-note-input')) $p('report-note-input').placeholder = 'Why should the category change?';
    if (btn) btn.textContent = 'Suggest Category';
  } else if (kind === 'wrong_marker') {
    if ($p('report-field-value')) $p('report-field-value').hidden = false;
    textPuja('report-value-label', 'Which marker icon should be used?');
    if ($p('report-value-input')) { $p('report-value-input').value = ''; $p('report-value-input').placeholder = 'e.g. Temple icon, Food stall icon, Pharmacy...'; }
    if ($p('report-field-note')) $p('report-field-note').hidden = false;
    textPuja('report-note-label', 'Additional details (optional)');
    if ($p('report-note-input')) $p('report-note-input').placeholder = 'Describe the marker issue...';
    if (btn) btn.textContent = 'Report Wrong Marker';
  } else if (kind === 'refill_form') {
    if ($p('report-field-note')) $p('report-field-note').hidden = false;
    textPuja('report-note-label', 'Full updated details for this spot');
    if ($p('report-note-input')) $p('report-note-input').placeholder = 'Write corrected name, address, timings, phone, category, description...';
    if (btn) btn.textContent = 'Submit Full Form Suggestion';
  } else if (kind === 'suggestion') {
    if ($p('report-field-note')) $p('report-field-note').hidden = false;
    textPuja('report-note-label', 'Your suggestion or small detail change');
    if ($p('report-note-input')) $p('report-note-input').placeholder = 'Timings, spelling, landmarks, menu items...';
    if (btn) btn.textContent = 'Send Suggestion';
  }
}
// Live Reviews Panel (any signed-in user can add/view; ONLY admin can delete)
let reviewDraftStars = 0;
function setReviewDraftStars(val) {
  reviewDraftStars = Number(val) || 0;
  document.querySelectorAll('#review-star-picker button').forEach(b => {
    b.classList.toggle('active', Number(b.dataset.val) <= reviewDraftStars);
  });
  const labels = ['', '1 · Poor', '2 · Fair', '3 · Good', '4 · Very Good', '5 · Amazing!'];
  textPuja('review-star-label', labels[reviewDraftStars] || 'Tap stars');
}
function openSpotReviewsModal() {
  if (!selectedPandal) return;
  const p = pandals.find(x => x.id === selectedPandal.id) || selectedPandal;
  selectedPandal = p;
  textPuja('reviews-spot-subtitle', `Reviews for: ${p.name}`);
  const mine = (p.userRatings || []).find(r => currentAuth?.uid && r.userId === currentAuth.uid);
  setReviewDraftStars(mine ? mine.rating : 0);
  if ($p('review-note-input')) $p('review-note-input').value = mine?.note || '';
  if ($p('review-form-error')) { $p('review-form-error').textContent = ''; $p('review-form-error').hidden = true; }
  textPuja('review-submit-btn', mine ? 'Update My Review' : 'Post Review');
  renderSpotReviewsList(p);
  $p('modal-spot-reviews')?.classList.add('active');
}
function closeSpotReviewsModal() {
  $p('modal-spot-reviews')?.classList.remove('active');
}
function renderSpotReviewsList(p) {
  const listEl = $p('spot-reviews-list');
  if (!listEl) return;
  const reviews = Array.isArray(p?.userRatings) ? [...p.userRatings].sort((a,b) => (b.timestamp||0) - (a.timestamp||0)) : [];
  textPuja('reviews-total-count', `${reviews.length} review${reviews.length===1?'':'s'}`);
  listEl.replaceChildren();
  if (!reviews.length) {
    const empty = document.createElement('p');
    empty.className = 'puja-muted';
    empty.style.textAlign = 'center';
    empty.textContent = 'No reviews yet. Be the first to share your review!';
    listEl.appendChild(empty);
    return;
  }
  const isAdmin = currentAuth?.role === 'admin';
  reviews.forEach(r => {
    const item = document.createElement('article');
    item.className = 'spot-review-item';
    const top = document.createElement('div');
    top.className = 'spot-review-top';
    const author = document.createElement('span');
    author.className = 'spot-review-author';
    author.textContent = r.userName || 'Hopper';
    const stars = document.createElement('span');
    stars.className = 'spot-review-stars';
    stars.textContent = '★'.repeat(r.rating) + '☆'.repeat(Math.max(0, 5 - r.rating));
    top.append(author, stars);
    item.appendChild(top);
    if (r.note) {
      const note = document.createElement('p');
      note.className = 'spot-review-note';
      note.textContent = r.note;
      item.appendChild(note);
    }
    const foot = document.createElement('div');
    foot.className = 'spot-review-foot';
    const dateSpan = document.createElement('span');
    dateSpan.textContent = r.timestamp ? new Date(r.timestamp).toLocaleDateString('en-IN', { day:'numeric', month:'short', year:'numeric' }) : '';
    foot.appendChild(dateSpan);
    if (isAdmin) {
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'btn-delete-review';
      del.textContent = '🗑️ Delete';
      del.onclick = () => deletePujaReview(r.userId);
      foot.appendChild(del);
    }
    item.appendChild(foot);
    listEl.appendChild(item);
  });
}
async function submitSpotReviewForm(e) {
  e.preventDefault();
  if (!requirePujaAccount() || !selectedPandal) return;
  const errEl = $p('review-form-error');
  const setErr = m => { if (errEl) { errEl.textContent = m; errEl.hidden = !m; } };
  setErr('');
  if (reviewDraftStars < 1 || reviewDraftStars > 5) return setErr('Please tap 1–5 stars first.');
  const note = safePujaText($p('review-note-input')?.value, 500);
  const btn = $p('review-submit-btn');
  if (btn?.disabled) return;
  if (btn) btn.disabled = true;
  try {
    await submitContribution('review', selectedPandal, { rating: reviewDraftStars, note });
    const latest = pandals.find(x => x.id === selectedPandal.id) || selectedPandal;
    selectedPandal = latest;
    renderSpotReviewsList(latest);
    textPuja('review-submit-btn', 'Update My Review');
  } catch (err) {
    setErr(readablePujaError(err));
  } finally {
    if (btn) btn.disabled = false;
  }
}
async function deletePujaReview(reviewerUid) {
  if (!requirePujaAdmin() || !selectedPandal) return;
  if (!confirm('Permanently delete this user review?')) return;
  const p = pandals.find(x => x.id === selectedPandal.id) || selectedPandal;
  const nextRatings = (p.userRatings || []).filter(r => r.userId !== reviewerUid);
  const baseRating = p.initialBaseRating ?? p.rating ?? 0;
  const baseCount = p.initialReviewCount ?? 0;
  const weight = baseCount > 0 ? 3 : 0;
  const sum = nextRatings.reduce((a, x) => a + x.rating, 0);
  const denom = nextRatings.length + weight;
  const nextAvg = denom > 0 ? Number(((sum + baseRating * weight) / denom).toFixed(1)) : 0;
  const nextCount = baseCount + nextRatings.length;
  try {
    const patch = { userRatings: nextRatings, rating: nextAvg, reviewCount: nextCount, ratingCount: nextCount };
    await backend.f.updateDoc(pandalDoc('pandals', p.id), patch);
    const updated = { ...p, ...patch };
    publishCommittedSpot(updated);
    selectedPandal = pandals.find(x => x.id === p.id) || updated;
    renderSpotReviewsList(selectedPandal);
    showToast('Review deleted.');
  } catch (err) {
    showToast('Could not delete review: ' + readablePujaError(err));
  }
}

async function submitPujaReportForm(e) {
  e.preventDefault();
  if (!selectedPandal || !requirePujaAccount()) return;
  const p = selectedPandal;
  const kind = $p('report-kind')?.value || '';
  const errEl = $p('report-error');
  const setErr = (m) => { if (errEl) { errEl.textContent = m; errEl.hidden = !m; } };
  setErr('');
  const btn = $p('report-submit-btn');
  if (btn?.disabled) return;
  if (btn) btn.disabled = true;
  try {
    if (kind === 'crowd') {
      const level = ($p('report-crowd-select')?.value || 'low').trim().toLowerCase();
      await submitContribution('crowd', p, { level });
    } else if (kind === 'queue') {
      const minutes = Math.round(Number($p('report-queue-input')?.value));
      if (!Number.isInteger(minutes) || minutes < 0 || minutes > 600) throw Error('Enter wait time between 0 and 600 minutes.');
      await submitContribution('queue', p, { minutes });
    } else if (kind === 'duplicate') {
      const reason = safePujaText($p('report-note-input')?.value, 500);
      if (reason.length < 8) throw Error('Please describe the duplicate spot (at least 8 characters).');
      await submitContribution('duplicate', p, { reason });
    } else {
      const note = safePujaText($p('report-note-input')?.value, 500);
      const phone = safePujaText($p('report-phone-input')?.value, 20);
      const suggestedName = safePujaText($p('report-value-input')?.value, 150);
      const suggestedCategory = safePujaText($p('report-category-select')?.value, 80);
      const reportPayload = { reportKind: kind, note };
      if (kind === 'wrong_phone') {
        if (!phone) throw Error('Enter the corrected phone number.');
        reportPayload.suggestedPhone = phone;
      } else if (kind === 'wrong_name') {
        if (!suggestedName) throw Error('Enter the corrected spot name.');
        reportPayload.suggestedName = suggestedName;
      } else if (kind === 'wrong_category') {
        reportPayload.suggestedCategory = suggestedCategory;
      } else if (kind === 'wrong_marker') {
        if (!suggestedName && note.length < 4) throw Error('Describe which marker icon should be used.');
        if (suggestedName) reportPayload.suggestedMarker = suggestedName;
      } else if (note.length < 5) {
        throw Error('Please add a short description (at least 5 characters).');
      }
      const id = crypto.randomUUID();
      await backend.f.setDoc(pandalDoc('submissions', id), {
        uid: currentAuth.uid,
        type: 'edit',
        targetId: p.id,
        targetName: safePujaText(p.name, 150) || 'Spot',
        authorName: safePujaText(currentAuth.name, 48) || 'Puja Hopper',
        avatar: '🪔',
        payload: reportPayload,
        status: 'pending',
        rewarded: false,
        createdAt: timestamp()
      });
      showToast('Report / suggestion sent to administrator!');
    }
    closePujaReportModal();
  } catch (err) {
    setErr(readablePujaError(err));
  } finally {
    if (btn) btn.disabled = false;
  }
}
function applyApprovedContribution(s,existing){
  const type=s.type,payload=validateContribution(type,s.targetId,s.payload);
  if(type==='new'){
    if(existing)throw Error('A spot already exists with this ID.');
    return {...payload,contributedBy:safePujaText(s.authorName,48),contributorUid:s.uid};
  }
  if(!existing)throw Error('Target is missing or was deleted.');
  const p=normalizePujaPandal(existing);
  if(type==='edit')Object.assign(p,payload);
  else if(type==='photo'){
    p.userPhotos=[{id:s.id,url:payload.url,caption:payload.caption,authorName:safePujaText(s.authorName,48),authorId:s.uid,authorRole:'Hopper',timestamp:new Date().toLocaleString('en-IN'),year:new Date().getFullYear(),createdAt:Date.now()},...p.userPhotos.filter(x=>x.id!==s.id)].slice(0,20);
    p.thumbnail=payload.url;
  }else if(type==='queue'){
    p.estimatedQueueMins=payload.minutes;
    p.trafficLevel=payload.minutes<=10?'low':payload.minutes<=30?'moderate':payload.minutes<=60?'heavy':'jam';
    p.crowdUpdatedAt=new Date().toISOString();
  }else if(type==='crowd'){p.trafficLevel=payload.level;p.crowdUpdatedAt=new Date().toISOString();}
  else if(type==='review'){
    p.userRatings=[{userId:s.uid,userName:safePujaText(s.authorName,48),rating:payload.rating,note:safePujaText(payload.note,500),timestamp:Date.now()},...p.userRatings.filter(x=>x.userId!==s.uid)];
    const sum=p.userRatings.reduce((a,x)=>a+x.rating,0);
    p.initialBaseRating=p.initialBaseRating??p.rating??0;
    p.initialReviewCount=p.initialReviewCount??p.reviewCount??0;
    const weight=p.initialReviewCount>0?3:0;
    p.rating=Number(((sum+p.initialBaseRating*weight)/(p.userRatings.length+weight)).toFixed(1));
    p.reviewCount=p.initialReviewCount+p.userRatings.length;
    p.ratingCount=p.reviewCount;
  }
  // Keep documents below Firestore's size cap, without repeating community photos in images.
  p.photosPostedCount=p.userPhotos.length+p.images.length;
  const bytes=()=>new TextEncoder().encode(JSON.stringify(p)).length;
  while(bytes()>820000&&p.userPhotos.length>1)p.userPhotos.pop();
  while(bytes()>820000&&p.images.length>0)p.images.pop();
  if(bytes()>820000)throw Error('This pandal record is too large; remove old images before approving.');
  return p;
}
async function settleContribution(id,decision){
  if(!requirePujaAdmin())return;
  if(moderationBusy)return;moderationBusy=true;
  try{
    const f=backend.f,ref=pandalDoc('submissions',id),adminUid=currentAuth.uid;
    const candidate=await f.getDocFromServer(ref);
    if(!candidate.exists())throw Error('Submission not found.');
    const candidateData=candidate.data();
    if(!safePujaId(candidateData.uid)) throw Error('Invalid contributor ID.');
    const verifiedProfile=await accountApi('moderation-profile',{uid:candidateData.uid},adminUid);
    if(!verifiedProfile.profile)throw Error('Contributor profile no longer exists.');
    const verifiedName=safePujaText(verifiedProfile.profile.displayName,48)||'Puja Hopper';
    // First transaction is atomic with the public data change. Tombstones prevent resurrection.
    const s=await f.runTransaction(backend.pandal,async tx=>{
      const snap=await tx.get(ref);if(!snap.exists())throw Error('Submission not found.');
      const item={...snap.data(),id,authorName:verifiedName};
      if(!safePujaId(item.uid)||!Object.hasOwn(REWARDS,item.type)||!safePujaId(item.targetId))throw Error('Malformed submission. Reject in Firebase console.');
      if(item.status!=='pending')return item;
      if(!['approved','rejected'].includes(decision))throw Error('Select an approval decision.');
      if(decision==='approved'){
        const targetRef=pandalDoc('pandals',item.targetId);
        const [remote,deleted]=await Promise.all([tx.get(targetRef),tx.get(pandalDoc('deleted_pandals',item.targetId))]);
        if(deleted.exists())throw Error('Target has been deleted.');
        const builtin=MASTER_DEFAULT_SPOTS.find(p=>p.id===item.targetId);
        const original=remote.exists()?{...builtin,...remote.data(),id:item.targetId}:builtin;
        const updated=applyApprovedContribution(item,original);
        // Duplicate report is informational; the admin can use the separate deletion manager.
        if(item.type!=='duplicate'){tx.set(targetRef,updated);item.committedSpot=updated;}
      }
      tx.update(ref,{status:decision,moderatedAt:timestamp(),moderatedBy:adminUid});
      return {...item,status:decision};
    });
    if(s.committedSpot)publishCommittedSpot(s.committedSpot);
    // Second DB transaction is idempotent. Retrying an already-reviewed submission never pays twice.
    if(!s.rewarded){
      await accountApi('receipt',{submissionId:id},adminUid);
      await f.updateDoc(ref,{rewarded:true});
    }
    showToast(s.status==='approved'?'Approved · reward recorded.':'Rejected · no reward.');
  }catch(err){showToast('Moderation not fully completed: '+readablePujaError(err)+' · retry if already reviewed.');}
  finally{moderationBusy=false;openModeration();}
}
function openModeration(){
  if(!requirePujaAdmin())return;
  closeToolboxWindow();$p('modal-moderation').classList.add('active');
  const list=$p('moderation-list');list.textContent='Loading submissions…';
  const f=backend.f;
  // A single query includes pending as well as reviewed but not yet credited submissions.
  f.getDocsFromServer(f.query(f.collection(backend.pandal,'submissions'),f.where('rewarded','==',false),f.limit(100))).then(snap=>{
    list.replaceChildren();
    if(snap.empty){list.textContent='No pending or uncredited contributions.';return;}
    for(const d of snap.docs){
      const s={...d.data(),id:d.id},card=document.createElement('article');card.className='moderation-card';
      const title=document.createElement('h4');title.textContent=(LABELS[s.type]||'Unknown')+' · '+(s.targetName||s.targetId);card.append(title);
      const meta=document.createElement('small');meta.textContent=(s.authorName||'Hopper')+' · '+s.uid+' · '+s.status;card.append(meta);
      const detail=document.createElement('pre');const sanitized={...s.payload};for(const key of ['url','thumbnail','images'])delete sanitized[key];detail.textContent=JSON.stringify(sanitized,null,2).slice(0,3000);card.append(detail);
      const url=safePujaImage(s.payload?.url||s.payload?.thumbnail);if(url){const img=document.createElement('img');img.src=url;img.alt='Submitted image';img.loading='lazy';card.append(img);}
      const buttons=document.createElement('div');buttons.className='puja-actions';
      for(const decision of s.status==='pending'?['approved','rejected']:[s.status]){const b=document.createElement('button');b.type='button';b.className=decision==='approved'?'puja-primary':'puja-secondary';b.textContent=s.status!=='pending'?'Retry recording outcome':decision==='approved'?'Approve + '+(REWARDS[s.type]||0)+' XP':'Reject';b.onclick=()=>{if(confirm('Confirm '+decision+'?'))settleContribution(d.id,decision);};buttons.append(b);}
      card.append(buttons);list.append(card);
    }
  }).catch(err=>list.textContent=readablePujaError(err));
}
function closeModeration(){$p('modal-moderation').classList.remove('active');}
async function openVerifiedLeaderboard(){
  closeToolboxWindow();$p('modal-contributors').classList.add('active');const body=$p('contributors-modal-body');body.textContent='Loading verified contributors…';
  try{
    await connectPuja();const result=await accountApi('leaderboard');
    body.replaceChildren();
    if(!result.rows.length){body.textContent='No approved contributions yet. Be the first!';return;}
    result.rows.forEach((s,i)=>{const row=document.createElement('div');row.className='puja-rank-row';const icon=document.createElement('span');icon.className='puja-leader-avatar';const em=document.createElement('span');paintPujaAvatar(em,PujaArt.safePhoto(s.avatar)?DEFAULT_AVATAR:PujaArt.resolveAvatar(s.avatar,Number(s.xp)||0),s.avatarFrame);icon.append(document.createTextNode((i+1)+'. '),em);const details=document.createElement('div');const name=document.createElement('strong');name.textContent=s.displayName||'Hopper';const badge=document.createElement('small');badge.textContent=getBadge(Number(s.xp)||0)[1]+' · '+(s.approved||0)+' accepted';details.append(name,badge);const score=document.createElement('strong');score.textContent=(s.xp||0)+' XP';row.append(icon,details,score);body.append(row);});
  }catch(err){body.textContent='Leaderboard unavailable. '+readablePujaError(err);}
}
async function deletePandalOnline(id){
  const p=pandals.find(x=>x.id===id);
  if(currentAuth.role==='admin' && requirePujaAdmin()){
    const f=backend.f,batch=f.writeBatch(backend.pandal);
    batch.delete(pandalDoc('pandals',id));batch.set(pandalDoc('deleted_pandals',id),{deletedAt:timestamp()});
    await batch.commit();
    catalogState.remote.delete(id);catalogState.tombstones.add(id);
    return;
  }
  if(p && canDeletePandal(p)){
    await backend.f.deleteDoc(pandalDoc('pandals',id));
    catalogState.remote.delete(id);
    return;
  }
  throw Error('Only the administrator or the user who marked this spot can delete it.');
}
async function updatePandalOnline(p){
  if(!requirePujaAdmin())throw Error('Admin required.');
  await backend.f.runTransaction(backend.pandal,async tx=>{
    const deleted=await tx.get(pandalDoc('deleted_pandals',p.id));if(deleted.exists())throw Error('Pandal has been deleted.');
    tx.set(pandalDoc('pandals',p.id),normalizePujaPandal(p));
  });
  publishCommittedSpot(p);
}


// Existing administrator authorization is required; never overwrite a cloud record or resurrect a deleted one.
let builtInSyncBusy=false;
async function seedMissingBuiltInSpots(){
  if(!requirePujaAdmin()||builtInSyncBusy)return;
  if(!confirm('Sync missing built-in locations to Firestore? Existing records and deletions will be preserved.'))return;
  builtInSyncBusy=true;
  const button=$p('admin-sync-builtins');
  if(button)button.disabled=true;
  let created=0;
  try{
    const f=backend.f;
    for(let i=0;i<MASTER_DEFAULT_SPOTS.length;i+=10){
      const batch=MASTER_DEFAULT_SPOTS.slice(i,i+10);
      const committed=await f.runTransaction(backend.pandal,async tx=>{
        const checked=await Promise.all(batch.map(async p=>{
          const ref=pandalDoc('pandals',p.id);
          const [existing,deleted]=await Promise.all([tx.get(ref),tx.get(pandalDoc('deleted_pandals',p.id))]);
          return {p,ref,skip:existing.exists()||deleted.exists()};
        }));
        const added=[];
        for(const {p,ref,skip} of checked){if(!skip){const spot=normalizePujaPandal(p);tx.set(ref,spot);added.push(spot);}}
        return added;
      });
      created+=committed.length;
      if(committed.length)publishCommittedSpots(committed);
      if(button)button.textContent='Syncing '+Math.min(i+10,MASTER_DEFAULT_SPOTS.length)+' / '+MASTER_DEFAULT_SPOTS.length;
    }
    showToast('Built-in catalog synced · '+created+' missing locations added.');
  }catch(err){showToast('Sync stopped after '+created+' additions: '+readablePujaError(err));}
  finally{builtInSyncBusy=false;if(button){button.disabled=false;button.textContent='Sync missing built-in locations';}}
}

