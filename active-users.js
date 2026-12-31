/* Voluntary, foreground-only coarse location presence. No shared exact GPS or route history. */
(function(){
  'use strict';
  const COLLECTION='active_user_presence', PERIOD=30000, MAX_SESSION=15*60*1000, TTL=120000;
  const el=id=>document.getElementById(id);
  let sharing=null, queue=Promise.resolve(), adminOn=false, unlisten=null, adminGeneration=0, markers=[], records=[], refresh=null, search='';
  function identity(){
    const u=backend?.auth.currentUser;
    return u?.emailVerified&&currentAuth?.uid===u.uid?u:null;
  }
  function admin(){const u=identity();return !!u&&currentAuth.role==='admin'&&isPujaAdminEmail(u);}
  function text(id,value){const v=el(id);if(v)v.textContent=value;}
  function notify(message){if(typeof showToast==='function')showToast(message);}
  function cell(lat,lng){
    if(!Number.isFinite(lat)||!Number.isFinite(lng)||lat<-90||lat>90||lng<-180||lng>180)return null;
    return {latCell:Math.min(8999, Math.floor(lat*100)),lngCell:Math.min(17999, Math.floor(lng*100))};
  }
  function validCell(d){
    return Number.isInteger(d?.latCell)&&d.latCell>=-9000&&d.latCell<=8999&&Number.isInteger(d?.lngCell)&&d.lngCell>=-18000&&d.lngCell<=17999;
  }
  function liveGroups(docs, now=Date.now()){
    const groups=new Map();
    for(const d of docs){
      if(!validCell(d)||typeof d.expiresAt?.toMillis!=='function'||typeof d.updatedAt?.toMillis!=='function')continue;
      const expires=d.expiresAt.toMillis(),updated=d.updatedAt.toMillis();
      if(!Number.isFinite(expires)||!Number.isFinite(updated)||expires<=now||updated>now+30000||updated<now-TTL||expires>updated+180000)continue;
      const key=d.latCell+':'+d.lngCell, prev=groups.get(key);
      if(prev)prev.count++;
      else groups.set(key,{lat:(d.latCell+.5)/100,lng:(d.lngCell+.5)/100,count:1});
    }
    return [...groups.values()];
  }
  function syncUI(){
    const canShare=!!identity(), canAdmin=admin();
    if(el('presence-share-tile'))el('presence-share-tile').hidden=!canShare;
    if(el('presence-sharing-status'))el('presence-sharing-status').hidden=!sharing;
    text('presence-share-title',sharing?'Stop approximate location sharing':'Share approximate location');
    if(el('admin-active-users-shortcut'))el('admin-active-users-shortcut').hidden=!canAdmin;
    if(el('active-users-filter-group'))el('active-users-filter-group').hidden=!canAdmin||(!!search&&!('active users live approximate location sharing admin'.includes(search)));
    const b=el('active-users-filter');
    if(b){b.classList.toggle('active',canAdmin&&adminOn);b.setAttribute('aria-checked',String(canAdmin&&adminOn));}
    if(!adminOn){text('active-users-count','Admin');text('active-users-description','See users who opted in to approximate live sharing');}
  }
  function filterSearch(value){search=String(value||'').trim().toLowerCase();syncUI();}
  function syncAuth(){
    const u=identity();
    if(sharing&&sharing.uid!==u?.uid)stopSharing();
    if(adminOn&&!admin())stopAdmin();
    syncUI();
  }
  function serial(task){
    const work=queue.catch(()=>{}).then(task);
    queue=work.catch(()=>{});
    return work;
  }
  function current(s){return sharing===s&&identity()?.uid===s.uid&&!document.hidden&&Date.now()<s.until;}
  function tick(s){
    if(!current(s)){if(sharing===s)stopSharing();return;}
    if(s.busy)return;
    if(!navigator.geolocation){stopSharing();notify('Location sharing is unavailable in this browser.');return;}
    s.busy=true;
    navigator.geolocation.getCurrentPosition(pos=>{
      if(!current(s)){s.busy=false;return;}
      const coords=pos.coords, grid=cell(coords.latitude,coords.longitude);
      if(!grid||!Number.isFinite(coords.accuracy)||coords.accuracy>1500||Date.now()-pos.timestamp>90000){s.busy=false;return;}
      serial(async()=>{
        if(!current(s))return;
        const f=s.db.f;
        await f.setDoc(s.ref,{...grid,updatedAt:f.serverTimestamp(),expiresAt:f.Timestamp.fromMillis(Date.now()+TTL)});
      }).catch(()=>{
        if(sharing===s){stopSharing();notify('Approximate location sharing is unavailable. Check the connection or ask the administrator to publish the presence rules.');}
      }).finally(()=>{s.busy=false;});
    },()=>{
      s.busy=false;
      if(sharing===s){stopSharing();notify('Location sharing stopped: GPS was unavailable or permission was denied.');}
    },{enableHighAccuracy:false,timeout:15000,maximumAge:0});
  }
  function toggleSharing(){
    if(sharing){stopSharing();return;}
    const u=identity();
    if(!u){notify('Sign in with a verified account to share your location.');return;}
    if(document.hidden)return;
    if(!confirm('Share your approximate location (about 1 km grid) with the verified app administrator only? No name, email or precise GPS is sent. Sharing stops when you leave this tab, after 15 minutes, or when you tap Stop. The latest point expires after about 2 minutes; server cleanup may take longer.'))return;
    const db=backend, s={uid:u.uid,db,ref:db.f.doc(db.pandal,COLLECTION,u.uid),until:Date.now()+MAX_SESSION,busy:false,timer:null};
    sharing=s;syncUI();
    s.timer=setInterval(()=>tick(s),PERIOD);
    tick(s);
  }
  function stopSharing(){
    const s=sharing;
    if(!s)return Promise.resolve();
    sharing=null;clearInterval(s.timer);syncUI();
    // Ordered behind any in-flight write; missing/offline deletion falls back to expiry + TTL.
    return serial(()=>s.db.f.deleteDoc(s.ref)).catch(()=>{});
  }
  function clearMarkers(){for(const marker of markers)try{marker.remove();}catch{}markers=[];}
  function draw(){
    clearMarkers();
    if(!adminOn||!admin())return;
    const groups=liveGroups(records);
    const count=groups.reduce((n,g)=>n+g.count,0);
    text('active-users-count',String(count));
    text('active-users-description',count===0?'No opted-in users currently sharing':'Approximate area · '+count+' opted-in '+(count===1?'user':'users'));
    if(!map||typeof mapboxgl==='undefined')return;
    for(const g of groups){
      const node=document.createElement('div');
      node.className='presence-map-marker';node.textContent=g.count===1?'●':String(g.count);
      node.title=g.count+' active '+(g.count===1?'user':'users')+' · approximate area';
      node.setAttribute('aria-label',node.title);
      try{markers.push(new mapboxgl.Marker({element:node,anchor:'center'}).setLngLat([g.lng,g.lat]).addTo(map));}catch{}
    }
  }
  function stopAdmin(){
    ++adminGeneration;adminOn=false;
    if(unlisten)try{unlisten();}catch{}
    unlisten=null;clearInterval(refresh);refresh=null;records=[];clearMarkers();syncUI();
  }
  function toggleAdmin(){
    if(!admin()){stopAdmin();return;}
    if(adminOn){stopAdmin();return;}
    const generation=++adminGeneration;
    const f=backend.f, db=backend.pandal;
    adminOn=true;syncUI();text('active-users-description','Connecting to private presence…');text('active-users-count','…');
    try{
      const q=f.query(f.collection(db,COLLECTION),f.where('expiresAt','>',f.Timestamp.fromMillis(Date.now()-TTL)));
      unlisten=f.onSnapshot(q,{includeMetadataChanges:true},snap=>{
        if(!adminOn||generation!==adminGeneration||!admin()){if(generation===adminGeneration)stopAdmin();return;}
        records=snap.metadata.fromCache?[]:snap.docs.map(doc=>doc.data());
        draw();
        if(snap.metadata.fromCache)text('active-users-description','Waiting for live connection; no cached locations shown');
      },()=>{
        if(generation!==adminGeneration)return;
        stopAdmin();notify('Active Users is unavailable. Publish the updated Firestore rules first.');
      });
      refresh=setInterval(()=>{if(!admin())stopAdmin();else draw();},10000);
    }catch{stopAdmin();notify('Could not open Active Users.');}
  }
  function openAdminFilter(){
    if(!admin())return;
    closeAdminManagerModal();
    switchTab('map');
    const win=el('toolbox-window');
    if(!win?.classList.contains('active'))toggleToolboxWindow();
    openToolboxFilterView();
    const input=el('toolbox-filter-search');
    if(input){input.value='';searchMarkerFilters('');}
    requestAnimationFrame(()=>el('active-users-filter-group')?.scrollIntoView({block:'nearest'}));
  }
  function resetSession(){stopAdmin();return stopSharing();}
  document.addEventListener('visibilitychange',()=>{if(document.hidden){stopSharing();stopAdmin();}});
  window.addEventListener('pagehide',()=>{stopSharing();stopAdmin();});
  window.PujaPresence={toggleSharing,stopSharing,toggleAdmin,syncAuth,resetSession,filterSearch,openAdminFilter};
  syncAuth();
})();
