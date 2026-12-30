// GPS drive/walk trace. Only finished geometry is published; no account data is copied to the road catalog.
(function(){
  'use strict';
  const C=PujaRoadCore, $=id=>document.getElementById(id), LEASE=180000, MAX_CELLS=120;
  let roads=new Map(), unsubscribe=null, session=null, shown=true, cloudReady=false, filter='all', busy=false, catalogVersion=0;
  const text=(id,v)=>{const el=$(id);if(el)el.textContent=v;};
  function status(message){text('road-status',message);}
  const fdoc=(col,id)=>backend.f.doc(backend.pandal,col,id);
  function owns(s){return !!s&&backend?.auth.currentUser?.uid===s.uid&&backend.auth.currentUser.emailVerified;}
  function active(s){return session===s&&owns(s)&&s.phase==='recording';}
  function parse(id,d){
    if(!d||typeof d.name!=='string'||!Object.hasOwn(C.CATEGORIES,d.category)||!C.COLORS.includes(d.color)||!['both','forward'].includes(d.direction))return null;
    const points=C.decode(d.geometry);if(!points||C.length(points)<15||C.length(points)>15000||points.some((p,i)=>i&&C.distance(points[i-1],p)>46))return null;
    return {id,name:d.name.slice(0,80),category:d.category,color:d.color,direction:d.direction,width:Number(d.width)||0,verified:d.verified===true,points};
  }
  const fc=features=>({type:'FeatureCollection',features});
  const feature=(geometry,properties)=>({type:'Feature',geometry,properties});
  function render(){
    if(typeof map==='undefined'||!map||!map.isStyleLoaded())return;
    const lines=[],dots=[];
    const add=(r,draft=false)=>{
      const p=r.points.map(p=>[p[1],p[0]]);
      if(p.length>1)lines.push(feature({type:'LineString',coordinates:p},{color:r.color,label:draft?'Recording':r.name+' · '+C.CATEGORIES[r.category].short,verified:r.verified||draft}));
      for(const i of C.turns(r.points))dots.push(feature({type:'Point',coordinates:p[i]},{color:r.color}));
    };
    if(shown)for(const road of roads.values())if(filter==='all'||road.category===filter)add(road);
    if(session?.points.length)add({points:session.points,color:$('road-color')?.value||C.COLORS[0],category:$('road-category')?.value||'foot'},true);
    try{
      for(const [id,data] of [['puja-community-roads',fc(lines)],['puja-road-turns',fc(dots)]]){
        const source=map.getSource(id);if(source)source.setData(data);else map.addSource(id,{type:'geojson',data});
      }
      if(!map.getLayer('puja-community-road-outline'))map.addLayer({id:'puja-community-road-outline',type:'line',source:'puja-community-roads',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#fff','line-width':6,'line-opacity':0.75}});
      if(!map.getLayer('puja-community-road-lines'))map.addLayer({id:'puja-community-road-lines',type:'line',source:'puja-community-roads',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':['get','color'],'line-width':4,'line-dasharray':[0.5,1.6],'line-opacity':['case',['get','verified'],1,0.6]}});
      if(!map.getLayer('puja-road-turn-circles'))map.addLayer({id:'puja-road-turn-circles',type:'circle',source:'puja-road-turns',paint:{'circle-radius':5,'circle-color':'#fff','circle-stroke-color':['get','color'],'circle-stroke-width':2.5}});
      if(!map.getLayer('puja-community-road-labels'))map.addLayer({id:'puja-community-road-labels',type:'symbol',source:'puja-community-roads',minzoom:14,layout:{'symbol-placement':'line-center','text-field':['get','label'],'text-size':11,'text-offset':[0,1.2]},paint:{'text-color':['get','color'],'text-halo-color':'#fff','text-halo-width':1.5}});
    }catch(err){console.warn('Community road rendering:',err);}
  }
  function refreshList(){
    const list=$('road-library');if(!list)return;list.replaceChildren();
    text('road-count',roads.size+' published roads · '+[...roads.values()].filter(r=>r.verified).length+' verified');
    const admin=typeof currentAuth!=='undefined'&&currentAuth.role==='admin';
    const q=($('road-search')?.value||'').toLowerCase();
    for(const road of [...roads.values()].filter(r=>(filter==='all'||r.category===filter)&&r.name.toLowerCase().includes(q)).slice(0,100)){
      const row=document.createElement('div');row.className='road-list-row';
      const info=document.createElement('button');info.type='button';info.className='road-locate';
      const name=document.createElement('strong');name.textContent=road.name;name.style.color=road.color;
      const detail=document.createElement('small');detail.textContent=C.CATEGORIES[road.category].label+' · '+Math.round(C.length(road.points))+' m · '+(road.verified?'Verified':'Awaiting verification')+(road.direction==='forward'?' · One-way':'');
      info.append(name,detail);info.onclick=()=>{switchTab('map');map?.flyTo({center:[road.points[0][1],road.points[0][0]],zoom:17});};row.append(info);
      if(admin){
        if(!road.verified){const approve=document.createElement('button');approve.type='button';approve.textContent='Verify';approve.onclick=()=>adminAction(road,'verify');row.append(approve);}
        const del=document.createElement('button');del.type='button';del.textContent='Delete';del.onclick=()=>adminAction(road,'delete');row.append(del);
      }
      list.append(row);
    }
    if(!list.children.length){const p=document.createElement('p');p.textContent='No matching roads.';list.append(p);}
  }
  function sync(){
    if(!backend)return;unsubscribe?.();cloudReady=false;
    const version=++catalogVersion;
    unsubscribe=backend.f.onSnapshot(backend.f.collection(backend.pandal,'community_roads'),{includeMetadataChanges:true},snap=>{
      if(version!==catalogVersion||snap.metadata.fromCache||snap.metadata.hasPendingWrites)return;
      cloudReady=true;roads=new Map(snap.docs.map(d=>[d.id,parse(d.id,d.data())]).filter(([,r])=>r));render();refreshList();ui();if(!session)status('Ready to record a public road.');
    },err=>{if(version!==catalogVersion)return;cloudReady=false;ui();status('Road sync unavailable. Check connection and Firestore rules.');console.warn(err);});
  }
  function ui(){
    const phase=session?.phase||'idle',recording=phase==='recording',draft=phase==='draft',starting=phase==='starting';
    $('road-start').disabled=!!session||busy||!cloudReady;
    $('road-stop').disabled=!(recording||starting)||busy;
    $('road-discard').hidden=!session; $('road-discard').disabled=busy;
    $('road-compose').hidden=!draft;$('road-publish').disabled=busy;
    $('road-close').disabled=busy;
    text('road-distance',Math.round(C.length(session?.points||[]))+' m · '+(session?.points.length||0)+' GPS points');
    $('road-progress').hidden=!session;
    $('road-start').textContent=starting?'Acquiring GPS…':'Start marking';
    render();
  }
  function options(){
    const cat=$('road-category'),flt=$('road-filter'),col=$('road-color');
    if(cat.options.length>1)return;
    for(const [id,c] of Object.entries(C.CATEGORIES)){for(const el of [cat,flt]){const opt=document.createElement('option');opt.value=id;opt.textContent=c.label;el.append(opt);}}
    for(const color of C.COLORS){const opt=document.createElement('option');opt.value=color;opt.textContent=color;opt.style.backgroundColor=color;col.append(opt);}
    col.value=C.COLORS[0];
  }
  function open(){closeToolboxWindow();switchTab('map');options();$('road-mapper-panel').hidden=false;refreshList();ui();if(!session)status(cloudReady?'Ready to record a public road.':'Connecting to road database…');}
  function close(){if(session){status('Finish or discard your recording before closing Road Mapper.');return;}$('road-mapper-panel').hidden=true;}
  function stopWatch(s){if(s?.watch!==null&&s?.watch!==undefined){navigator.geolocation.clearWatch(s.watch);s.watch=null;}}
  // Transactional area reservation. The 3x3 cell ring prevents neighboring recordings
  // within roughly 100–300m; all visited cells remain reserved until publish/discard.
  async function reserve(s,ids){
    if(!owns(s))throw Error('Sign in again to record.');
    const all=[...new Set([...s.cells,...ids])];if(all.length>MAX_CELLS)throw Error('Area limit reached. Finish this road and record another segment.');
    const f=backend.f,expires=f.Timestamp.fromMillis(Date.now()+LEASE);
    for(let i=0;i<all.length;i+=15){
      const group=all.slice(i,i+15); // renew older cells and reserve the new area
      await f.runTransaction(backend.pandal,async tx=>{
        const refs=group.map(id=>fdoc('road_recording_locks',id)),snaps=await Promise.all(refs.map(ref=>tx.get(ref)));
        for(const snap of snaps){if(!snap.exists())continue;const d=snap.data();if(d.sessionId!==s.id&&d.expiresAt?.toMillis()>Date.now())throw Error('Another user is currently marking this area. Stop here or try later.');}
        for(let j=0;j<refs.length;j++)tx.set(refs[j],{uid:s.uid,sessionId:s.id,expiresAt:expires});
      });
      group.forEach(id=>s.cells.add(id));
    }
  }
  async function release(s){
    if(!owns(s))return;const f=backend.f;
    await Promise.all([...s.cells].map(async id=>{try{await f.runTransaction(backend.pandal,async tx=>{const ref=fdoc('road_recording_locks',id),snap=await tx.get(ref);if(snap.exists()&&snap.data().sessionId===s.id&&snap.data().uid===s.uid)tx.delete(ref);});}catch{}}));
    s.cells.clear();
  }
  function enqueue(s,fn){s.queue=s.queue.then(fn).catch(err=>{if(session===s){stopWatch(s);s.phase='draft';s.draftAt ||= Date.now();status(err.message||'Recording interrupted. Finish or discard this trace.');ui();}});return s.queue;}
  function position(s,pos){
    if(!active(s)||s.processing||Date.now()-pos.timestamp>20000)return;
    const {latitude,longitude,accuracy}=pos.coords,p=[latitude,longitude],last=s.points.at(-1);
    const decision=C.GPSDecision(last,p,accuracy,(pos.timestamp-(s.lastTime||pos.timestamp))/1000);
    if(decision==='poor'){status('Weak GPS signal. Wait for accuracy within 20 m.');return;}
    if(decision==='stationary')return;
    if(decision==='gap'){stopWatch(s);s.phase='draft';s.draftAt=Date.now();status('GPS gap or fast movement detected. Save the valid section or discard it.');ui();return;}
    if(s.points.length>=C.MAX_POINTS){stopRecording();return;}
    s.processing=true;enqueue(s,async()=>{
      try{
        if(!active(s))return;
        const cells=C.neighborhood(p);if(cells.some(id=>!s.cells.has(id)))await reserve(s,cells);
        if(!active(s))return;
        s.points.push(p);s.lastTime=pos.timestamp;status('Recording · GPS accuracy '+Math.round(accuracy)+' m');ui();
        if(map)map.panTo([p[1],p[0]]);
      }finally{s.processing=false;}
    });
  }
  async function startRecording(){
    if(session||busy||!cloudReady)return;
    if(!requirePujaVerifiedAccount())return;
    if(!navigator.geolocation||!window.isSecureContext){status('GPS recording needs location permission and HTTPS.');return;}
    if(typeof isSimulating!=='undefined'&&isSimulating){status('Stop simulated location before recording a real road.');return;}
    if(!confirm('Record a real public road using GPS? Only the finished path will be shared publicly. Do not record private property or your home.'))return;
    const s={id:crypto.randomUUID(),uid:backend.auth.currentUser.uid,phase:'starting',points:[],cells:new Set(),queue:Promise.resolve(),watch:null,timer:null,processing:false,lastTime:0,startedAt:Date.now(),draftAt:0};
    session=s;options();$('road-name').value='';$('road-category').value='';$('road-width').value='';$('road-direction').value='both';$('road-color').value=C.COLORS[0];ui();status('Waiting for an accurate GPS fix…');
    // A watcher retries inaccurate initial fixes without using simulated app coordinates.
    s.watch=navigator.geolocation.watchPosition(pos=>{
      if(session!==s||!owns(s))return;
      if(typeof isSimulating!=='undefined'&&isSimulating){stopRecording();status('Recording stopped because simulation is active.');return;}
      if(s.phase==='starting'){if(!Number.isFinite(pos.coords.accuracy)||pos.coords.accuracy>20){status('Waiting for GPS accuracy within 20 m…');return;}s.phase='recording';ui();}
      position(s,pos);
    },err=>{if(session===s){status(err.code===1?'Location permission denied. Discard and enable GPS.':'GPS unavailable. Waiting for a fix…');if(err.code===1){stopWatch(s);s.phase='draft';s.draftAt=Date.now();ui();}}},{enableHighAccuracy:true,maximumAge:0,timeout:15000});
    s.timer=setInterval(()=>{if(session!==s||!owns(s))return;if(s.phase==='draft'&&Date.now()-s.draftAt>300000){discard(false);return;}if((s.phase==='starting'||s.phase==='recording')&&Date.now()-s.startedAt>1800000){stopRecording();return;}if(s.cells.size&&!s.processing&&(s.phase==='recording'||s.phase==='draft'))enqueue(s,()=>reserve(s,[]));},45000);
  }
  async function stopRecording(){
    const s=session;if(!s||!['recording','starting'].includes(s.phase))return;
    stopWatch(s);s.phase='draft';s.draftAt=Date.now();await s.queue;if(session!==s)return;
    status(s.points.length>=2&&C.length(s.points)>=15?'Trace stopped. Name, categorize and publish it.':'Trace is too short. Discard and record at least 15 metres.');ui();
  }
  async function discard(ask=true){
    const s=session;if(!s)return;if(ask&&!confirm('Discard this unfinished recording?'))return;
    stopWatch(s);clearInterval(s.timer);s.phase='discarded';session=null;await s.queue;await release(s);status('Recording discarded. No road was published.');ui();
  }
  async function publish(e){
    e.preventDefault();const s=session;if(!s||s.phase!=='draft'||busy||!owns(s))return;
    const name=$('road-name').value.trim(),category=$('road-category').value,color=$('road-color').value,direction=$('road-direction').value,width=Number($('road-width').value||0),meters=C.length(s.points);
    if(!name||name.length>80||!Object.hasOwn(C.CATEGORIES,category)||!C.COLORS.includes(color)||!['both','forward'].includes(direction)||!Number.isFinite(width)||width<0||width>100||s.points.length<2||meters<15||meters>15000){status('Enter a name, select a road category, and record at least 15 m.');return;}
    busy=true;ui();status('Saving completed road…');
    try{
      await s.queue;await reserve(s,[]);
      if(!owns(s)||session!==s)throw Error('Recording session ended.');
      const f=backend.f,road={name,category,color,direction,width,geometry:C.encode(s.points),startCell:C.cellId(s.points[0]),endCell:C.cellId(s.points.at(-1)),recordingId:s.id,verified:false,createdAt:f.serverTimestamp()};
      await f.runTransaction(backend.pandal,async tx=>{
        const refs=[...s.cells].map(id=>fdoc('road_recording_locks',id));const snapshots=await Promise.all(refs.map(ref=>tx.get(ref)));
        if(snapshots.some(x=>!x.exists()||x.data().uid!==s.uid||x.data().sessionId!==s.id||x.data().expiresAt.toMillis()<=Date.now()))throw Error('The area reservation expired. Reconnect and try again.');
        const target=fdoc('community_roads',s.id),prior=await tx.get(target);
        if(!prior.exists())tx.set(target,road);
      });
      const saved=parse(s.id,road);if(saved)roads.set(s.id,saved);
      stopWatch(s);clearInterval(s.timer);s.phase='published';session=null;render();refreshList();status('Road published. It is visible to everyone; navigation awaits admin verification.');showToast('Community road saved online.');
      await release(s);
    }catch(err){status('Road not confirmed: '+(err.message||'Try again.'));}finally{busy=false;ui();}
  }
  async function adminAction(r,action){
    if(!requirePujaAdmin())return;
    if(!confirm(action==='verify'?'Confirm this is a real, publicly accessible road and its allowed vehicles, direction and connections are correct?':'Permanently delete this community road?'))return;
    try{const ref=fdoc('community_roads',r.id);if(action==='verify'){await backend.f.updateDoc(ref,{verified:true});roads.set(r.id,{...r,verified:true});}else{await backend.f.deleteDoc(ref);roads.delete(r.id);}render();refreshList();showToast(action==='verify'?'Road verified for navigation.':'Road deleted.');}catch(err){showToast(readablePujaError(err));}
  }
  function candidate(origin,dest,base,mode){
    const result=C.shortest([origin.lat,origin.lng],[dest.lat,dest.lng],base,[...roads.values()],mode);
    if(!result)return null;const meta=getModeMeta(mode),km=result.distanceMeters/1000,durationMins=Math.max(1,Math.ceil(km/meta.speedKmH*60*meta.trafficMul));
    return {coordinates:result.coordinates,distanceKm:km,durationMins,community:true};
  }
  function addCandidate(origin,dest,routes,mode){
    const r=candidate(origin,dest,routes.map(x=>x.coordinates),mode);
    if(!r||routes.some(x=>x.distKm*1000<=r.distanceKm*1000+15))return routes;
    const c={...r,id:0,distKm:+r.distanceKm.toFixed(2),title:'Shortest verified community road',tag:'COMMUNITY ROAD · ESTIMATED ETA',tagClass:'tag-green',tagColor:'#047857',tagBg:'#d1fae5',color:'#10b981',casingColor:'#047857',trafficStatus:'Traffic not verified',corridor:'Includes community-mapped roads',stopages:[{name:'Origin',type:'origin',time:'0 min',desc:'Start trip'},{name:'Destination',type:'destination',time:r.durationMins+' min',desc:'Community route · estimated'}]};
    const colors=[['#eab308','#b45309','tag-yellow'],['#f97316','#c2410c','tag-orange'],['#ef4444','#991b1b','tag-red']];
    return [c,...routes.slice(0,3).map((x,i)=>({...x,id:i+1,color:colors[i][0],casingColor:colors[i][1],tagClass:colors[i][2],title:'Provider alternative '+(i+1),tag:'PROVIDER ROUTE'}))];
  }
  window.PujaRoadMapper={sync,render,open,close,startRecording,stopRecording,discard,publish,refreshList,candidate,addCandidate,categoryChanged(){let c=C.CATEGORIES[$('road-category').value];if(c)$('road-color').value=c.color;render();},filterChanged(){filter=$('road-filter').value;render();refreshList();},toggle(){shown=$('road-show').checked;render();}};
  // No upload on page close; the remaining leases expire automatically.
  window.addEventListener('pagehide',()=>{if(session){stopWatch(session);clearInterval(session.timer);session.phase='discarded';session=null;}});
  window.addEventListener('pageshow',()=>{if($('road-start'))ui();});
})();
