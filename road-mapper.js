// GPS drive/walk trace. Only finished geometry is published; no account data is copied to the road catalog.
(function(){
  'use strict';
  const C=PujaRoadCore, $=id=>document.getElementById(id), LEASE=180000, MAX_CELLS=120;
  let roads=new Map(), unsubscribe=null, session=null, shown=true, cloudReady=false, filter='all', busy=false, catalogVersion=0;
  let edit=null, picking=false, adminBusy=false, reportRoad=null, reportBusy=false;
  let editMode="pan",areaMode="pan",gesture=null,pointerSurface=null;
  const admin=()=>typeof currentAuth!=='undefined'&&currentAuth.role==='admin'&&backend?.auth.currentUser?.emailVerified&&(typeof isPujaAdminEmail!=='function'||isPujaAdminEmail(backend.auth.currentUser));
  const text=(id,v)=>{const el=$(id);if(el)el.textContent=v;};
  function status(message){text('road-status',message);}
  const fdoc=(col,id)=>backend.f.doc(backend.pandal,col,id);
  function owns(s){return !!s&&backend?.auth.currentUser?.uid===s.uid&&backend.auth.currentUser.emailVerified;}
  function active(s){return session===s&&owns(s)&&s.phase==='recording';}
  function parse(id,d){
    if(!d||typeof d.name!=='string'||!Object.hasOwn(C.CATEGORIES,d.category)||!C.COLORS.includes(d.color)||!['both','forward'].includes(d.direction))return null;
    const points=C.decode(d.geometry);if(!C.validTrace(points))return null;
    return {id,name:d.name.slice(0,80),category:d.category,color:d.color,direction:d.direction,width:Number(d.width)||0,verified:d.verified===true,points,geometry:d.geometry,turnMarkers:typeof d.turnMarkers==='string'?d.turnMarkers:undefined,circles:C.projectCircles(points,C.decodeCircles(d.turnMarkers)),joinNearby:typeof d.joinNearby==='boolean'?d.joinNearby:undefined,importSource:typeof d.importSource==='string'?d.importSource.slice(0,240):''};
  }
  const fc=features=>({type:'FeatureCollection',features});
  const feature=(geometry,properties)=>({type:'Feature',geometry,properties});
  function render(){
    if(typeof map==='undefined'||!map||(!map.isStyleLoaded()&&!map.getSource('puja-community-roads')))return;
    const lines=[],dots=[];
    const add=(r,draft=false,preview=false)=>{
      const p=r.points.map(p=>[p[1],p[0]]);
      if(p.length>1)lines.push(feature({type:'LineString',coordinates:p},{roadId:r.id||'',color:r.color,label:preview?'Admin preview':draft?'Recording':r.name+' · '+C.CATEGORIES[r.category].short,verified:r.verified||draft}));
      const marks=r.circles==null?C.turns(r.points).map(i=>r.points[i]):[r.points[0],...r.circles,r.points.at(-1)];
      for(const [i,q] of marks.entries())if(!edit||r.id!==edit.base.id)dots.push(feature({type:'Point',coordinates:[q[1],q[0]]},{color:r.color,end:i===0||i===marks.length-1}));
    };
    if(shown)for(const road of roads.values())if(filter==='all'||road.category===filter)add(road);
    if(session?.points.length)add({points:session.joinPreview?.points||session.points,color:$('road-color')?.value||C.COLORS[0],category:$('road-category')?.value||'foot'},true);
    try{
      for(const [id,data] of [['puja-community-roads',fc(lines)],['puja-road-turns',fc(dots)]]){
        const source=map.getSource(id);if(source)source.setData(data);else map.addSource(id,{type:'geojson',data});
      }
      if(!map.getLayer('puja-community-road-outline'))map.addLayer({id:'puja-community-road-outline',type:'line',source:'puja-community-roads',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#fff','line-width':6,'line-opacity':0.75}});
      if(!map.getLayer('puja-community-road-lines'))map.addLayer({id:'puja-community-road-lines',type:'line',source:'puja-community-roads',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':['get','color'],'line-width':4,'line-dasharray':[0.5,1.6],'line-opacity':['case',['get','verified'],1,0.6]}});
      if(!map.getLayer('puja-road-turn-circles'))map.addLayer({id:'puja-road-turn-circles',type:'circle',source:'puja-road-turns',paint:{'circle-radius':['case',['get','end'],5.5,4],'circle-color':'#fff','circle-stroke-color':['get','color'],'circle-stroke-width':2}});
      if(!map.getLayer('puja-community-road-labels'))map.addLayer({id:'puja-community-road-labels',type:'symbol',source:'puja-community-roads',minzoom:14,layout:{'symbol-placement':'line-center','text-field':['get','label'],'text-size':11,'text-offset':[0,1.2]},paint:{'text-color':['get','color'],'text-halo-color':'#fff','text-halo-width':1.5}});
    }catch(err){console.warn('Community road rendering:',err);}
    renderEdit();installEditPointer();
  }
  function renderEdit(){
    if(typeof map==='undefined'||!map||(!map.isStyleLoaded()&&!map.getSource('puja-road-edit-preview')))return;
    const features=[];
    if(admin()&&edit&&(!edit.draft||window.PujaMapImport?.draftVisible?.(edit.base.id)!==false)){
      const pts=edit.points,marks=edit.circles==null?C.turns(pts).slice(1,-1).map(i=>pts[i]):edit.circles;
      for(const part of gesture?.kind==='remove'&&gesture.remaining?gesture.remaining:[pts])if(part.length>=2)features.push(feature({type:'LineString',coordinates:part.map(p=>[p[1],p[0]])},{kind:'line',color:edit.draft?(($('road-admin-color').value!==edit.base.color?$('road-admin-color').value:window.PujaMapImport?.previewColor?.(edit.base))||'#ffc400'):'#ffd126'}));
      if(gesture?.kind==='pencil'&&gesture.stroke?.length>1)features.push(feature({type:'LineString',coordinates:gesture.stroke.map(p=>[p[1],p[0]])},{kind:'stroke'}));
      for(const p of marks)features.push(feature({type:'Point',coordinates:[p[1],p[0]]},{kind:'circle'}));
      for(const p of [pts[0],pts.at(-1)])features.push(feature({type:'Point',coordinates:[p[1],p[0]]},{kind:'end'}));
    }
    if(admin()&&gesture?.kind==='area-pencil'&&gesture.stroke.length>1)features.push(feature({type:'LineString',coordinates:gesture.stroke.map(p=>[p[1],p[0]])},{kind:'stroke'}));
    try{
      const id='puja-road-edit-preview',source=map.getSource(id);if(source)source.setData(fc(features));else map.addSource(id,{type:'geojson',data:fc(features)});
      if(!map.getLayer('puja-road-edit-casing'))map.addLayer({id:'puja-road-edit-casing',type:'line',source:id,filter:['==',['get','kind'],'line'],layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#fff9e7','line-width':9,'line-opacity':0.9}});
      if(!map.getLayer('puja-road-edit-line'))map.addLayer({id:'puja-road-edit-line',type:'line',source:id,filter:['==',['get','kind'],'line'],layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':['get','color'],'line-width':5}});
      if(!map.getLayer('puja-road-edit-stroke'))map.addLayer({id:'puja-road-edit-stroke',type:'line',source:id,filter:['==',['get','kind'],'stroke'],layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#008fc9','line-width':5}});
      if(!map.getLayer('puja-road-edit-circles'))map.addLayer({id:'puja-road-edit-circles',type:'circle',source:id,filter:['==',['get','kind'],'circle'],paint:{'circle-radius':4,'circle-color':'#fffdf7','circle-stroke-color':'#b97906','circle-stroke-width':2}});
      if(!map.getLayer('puja-road-edit-ends'))map.addLayer({id:'puja-road-edit-ends',type:'circle',source:id,filter:['==',['get','kind'],'end'],paint:{'circle-radius':6,'circle-color':'#fffdf7','circle-stroke-color':'#9d5800','circle-stroke-width':2}});
    }catch(err){console.warn('Admin road preview:',err);}
  }
  function snapshotEdit(){return {points:edit.points.map(p=>p.slice()),circles:edit.circles==null?null:edit.circles.map(p=>p.slice()),joinNearby:edit.joinNearby,dirty:edit.dirty,smoothed:edit.smoothed};}
  function pushHistory(state){edit.history.push(state);if(edit.history.length>20)edit.history.shift();$('road-undo-step').disabled=false;}
  function undoAdminStep(){
    if(!admin()||!edit||adminBusy||gesture||!edit.history.length)return;
    Object.assign(edit,edit.history.pop());$('road-undo-step').disabled=!edit.history.length;text('road-admin-preview','Last edit undone. Nothing saved yet.');renderEdit();
  }
  function lockMeters(points,roadId){
    const out=[],total=C.length(points);
    for(const r of [...roads.values(),...(edit?.draft?window.PujaMapImport?.draftLines?.()||[]:[])])if(r.id!==roadId)for(const ep of [r.points[0],r.points.at(-1)]){const m=C.nearestAlong(points,ep);if(m&&m.d<=1&&m.meter>0.75&&m.meter<total-0.75)out.push(m.meter);}
    return out;
  }
  function persistDraft(){if(!edit?.draft||!hasUnsavedAdmin()||!window.PujaMapImport?.saveLocal)return true;const patch={name:$('road-admin-name').value.trim()||edit.base.name,category:$('road-admin-category').value,color:$('road-admin-color').value,width:Number($('road-admin-width').value||0),direction:$('road-admin-direction').value,points:edit.points.map(p=>p.slice()),circles:edit.circles==null?null:edit.circles.map(p=>p.slice())};if(!window.PujaMapImport.saveLocal(edit.base.id,patch)){adminStatus('Keep draft geometry within the aligned area before switching tools.');return false;}edit.base={...edit.base,...patch};edit.dirty=false;return true;}
  // Move the actual editor, not a duplicate form, into the image workbench.
  let workbenchHomes=null;
  function refreshWorkbench(){
    const panel=$('road-admin-panel'),toolbar=$('road-admin-toolbar'),form=$('road-admin-form'),embedded=!!workbenchHomes;
    if(!toolbar||!form)return;
    toolbar.hidden=!embedded&&!edit;
    if(!embedded)return;
    panel.hidden=false;panel.dataset.draft='true';form.hidden=false;
    for(const el of form.querySelectorAll('input,select,button'))el.disabled=!edit;
    for(const mode of ['bend','ends','eraser'])$('road-mode-'+mode).disabled=!edit;
    $('road-mode-remove').hidden=false;$('road-verify-selected').hidden=true;
    $('road-undo-step').disabled=!edit?.history.length;
    const mode=areaMode!=='pan'?areaMode:edit?editMode:'pan';
    for(const m of ['pan','bend','ends','pencil','eraser','remove'])$('road-mode-'+m).setAttribute('aria-pressed',String(mode===m));
    if(!edit){
      text('road-admin-selected','Select a draft road to edit its details');
      for(const id of ['name','category','width'])$('road-admin-'+id).value='';
      text('road-admin-preview','Select a road to smooth, join, or review it.');
      text('road-mode-tip',mode==='pencil'?'Click to add a circle; drag to draw or redraw roads.':mode==='remove'?'Swipe across any visible draft road to erase it.':'Pan the map, or select a draft road to edit.');
    }
    $('road-admin-save').textContent='Save reviewed draft';
  }
  function mountWorkbench(enabled){
    const panel=$('road-admin-panel'),toolbar=$('road-admin-toolbar'),host=$('map-import-editor-host'),tools=$('map-import-toolbar-host');
    if(!panel?.parentNode||!toolbar?.parentNode||!host?.appendChild||!tools?.appendChild)return false;
    if(enabled&&admin()){
      if(!workbenchHomes){
        workbenchHomes=[panel,toolbar].map(el=>[el,el.parentNode,el.nextSibling]);
        host.appendChild(panel);tools.appendChild(toolbar);panel.dataset.embedded='true';host.hidden=false;tools.hidden=false;
        if(!edit)adminStatus('Select any draft road to edit it.');
      }
      refreshWorkbench();return true;
    }
    if(workbenchHomes){
      for(const [el,parent,next] of workbenchHomes)parent.insertBefore(el,next?.parentNode===parent?next:null);
      workbenchHomes=null;delete panel.dataset.embedded;host.hidden=true;tools.hidden=true;
      for(const el of $('road-admin-form').querySelectorAll('input,select,button'))el.disabled=false;
      for(const mode of ['bend','ends','eraser'])$('road-mode-'+mode).disabled=false;
      panel.hidden=!edit; $('road-admin-form').hidden=!edit;
      $('road-mode-remove').hidden=!edit?.draft; $('road-verify-selected').hidden=!!edit?.draft;
      refreshWorkbench();
    }
    return false;
  }
  function stopAreaMode(){if(gesture?.kind?.startsWith('area-'))cancelGesture();areaMode='pan';window.PujaMapImport?.modeChanged?.('pan');if(pointerSurface?.style)pointerSurface.style.cursor='';}
  function setAreaMode(mode){if(!admin()||adminBusy||!window.PujaMapImport?.workable?.()||!['pan','pencil','remove'].includes(mode))return false;
    cancelGesture();if(!persistDraft())return false;edit=null;picking=false;areaMode=mode;editMode='pan';window.PujaMapImport.modeChanged(mode);
    $('road-admin-form').hidden=true;$('road-admin-panel').dataset.draft='true';$('road-admin-panel').dataset.editMode='pan';
    adminStatus(mode==='pencil'?'Area pencil active. Draw any visible road or add a new blue line.':mode==='remove'?'Area eraser active. Swipe across any visible draft road.':'Pan the map or select a draft to edit its details.');
    if(pointerSurface?.style)pointerSurface.style.cursor=mode==='pan'?'':'crosshair';refreshWorkbench();render();window.PujaMapImport.render();return true;}
  function setEditMode(mode){
    if(window.PujaMapImport?.workable?.()&&((edit?.draft&&['pencil','remove'].includes(mode))||(!edit&&['pan','pencil','remove'].includes(mode)))){setAreaMode(mode);return;}
    stopAreaMode();
    if(!['pan','bend','ends','circle','pencil','eraser','remove'].includes(mode)||!admin()||!edit||adminBusy||(mode==='remove'&&!edit.draft))return;
    cancelGesture();picking=false;editMode=mode;$('road-admin-panel').dataset.editMode=mode;if(mode!=='pan'&&!workbenchHomes)$('road-admin-panel').scrollTop=0;
    for(const id of ['pan','bend','ends','circle','pencil','eraser','remove']){const b=$('road-mode-'+id);if(b?.setAttribute)b.setAttribute('aria-pressed',String(id===mode));}
    text('road-mode-tip',{pan:'Drag anywhere to pan the map.',bend:'Drag the highlighted line to bend it gently; drag empty map to pan.',ends:'Drag either large gold endpoint. An endpoint within 1.5 m of another road snaps into place.',circle:'Tap to toggle a circle.',pencil:'Tap the road to add a dot. Drag from any point on the road to another to redraw. Drag off the road to draw a new draft in the area.',eraser:'Swipe or tap small circles to remove them without changing the road.',remove:'Swipe over the selected draft line to erase just that section. Other roads stay intact.'}[mode]);
    if(pointerSurface?.style)pointerSurface.style.cursor=mode==='pan'?'':['circle','pencil','eraser','remove'].includes(mode)?'crosshair':'grab';
    refreshWorkbench();renderEdit();
  }
  function pointerPoint(e){const bounds=pointerSurface.getBoundingClientRect();return [e.clientX-bounds.left,e.clientY-bounds.top];}
  function geoAt(v){const q=map.unproject(v);return [q.lat,q.lng];}
  function pixelDistance(a,b){return Math.hypot(a.x-b[0],a.y-b[1]);}
  function consume(e){e.preventDefault();e.stopImmediatePropagation();}
  const visibleCircles=(pts,circles)=>circles??C.turns(pts).slice(1,-1).map(i=>pts[i]);
  function closestAnchor(pts,circles,xy,threshold){let best=null;for(const p of [pts[0],...visibleCircles(pts,circles),pts.at(-1)]){const d=pixelDistance(map.project([p[1],p[0]]),xy);if(d<=threshold&&(!best||d<best.d))best={p,d,meter:C.nearestAlong(pts,p).meter};}return best;}
  function eraseAt(g,xy){const marks=visibleCircles(edit.points,edit.circles);const next=marks.filter(p=>pixelDistance(map.project([p[1],p[0]]),xy)>g.threshold);if(next.length!==marks.length){edit.circles=next;edit.dirty=true;g.changed=true;renderEdit();}}
  function beginPointer(e){
    if(admin()&&window.PujaMapImport?.workable?.()&&areaMode!=='pan'&&!gesture&&!adminBusy&&e.isPrimary!==false&&(e.pointerType!=='mouse'||e.button===0)){
      const xy=pointerPoint(e),kind=areaMode==='pencil'?'area-pencil':'area-remove';gesture={id:e.pointerId,kind,xy,maxMove:0,stroke:[geoAt(xy)],brush:[xy],radius:e.pointerType==='touch'?14:9,threshold:e.pointerType==='touch'?19:10,pan:map.dragPan?.isEnabled?.(),zoom:map.touchZoomRotate?.isEnabled?.()};
      if(kind==='area-remove')window.PujaMapImport.previewErase(gesture.brush,screenProject,gesture.radius);
      map.dragPan?.disable();map.touchZoomRotate?.disable();try{pointerSurface.setPointerCapture(e.pointerId);}catch{}consume(e);return;
    }
    if(!admin()||!edit||adminBusy||editMode==='pan'||picking||gesture||e.isPrimary===false||(e.pointerType==='mouse'&&e.button!==0))return;
    const xy=pointerPoint(e),p=geoAt(xy),pts=edit.points,nearest=C.nearestAlong(pts,p);
    if(!nearest)return;
    const project=p=>map.project([p[1],p[0]]),threshold=e.pointerType==='touch'?24:15;
    const start=pixelDistance(project(pts[0]),xy),end=pixelDistance(project(pts.at(-1)),xy),line=pixelDistance(project(nearest.q),xy);
    let kind=['circle','pencil','eraser','remove'].includes(editMode)?editMode:start<=threshold&&start<=end?'start':end<=threshold?'end':'bend';
    if(kind==='circle'||kind==='pencil'&&!edit.draft?line>threshold:kind==='bend'&&(editMode==='ends'||line>threshold))return;
    if(kind==='bend'&&(nearest.meter<1||C.length(pts)-nearest.meter<1))return;
    const before=snapshotEdit(),pan=map.dragPan?.isEnabled?.(),zoom=map.touchZoomRotate?.isEnabled?.(),locks=lockMeters(before.points,edit.base.id);
    if(kind==='bend')locks.push(...visibleCircles(pts,edit.circles).map(p=>C.nearestAlong(pts,p).meter));
    gesture={id:e.pointerId,kind,before,xy,anchor:nearest.meter,locks,pan,zoom,threshold,changed:false};
    if(kind==='pencil'){gesture.from=line<=threshold?(closestAnchor(pts,edit.circles,xy,5)||{p:nearest.q,meter:nearest.meter}):null;gesture.stroke=[gesture.from?.p||p];}
    if(kind==='eraser')eraseAt(gesture,xy);
    if(kind==='remove'){gesture.brush=[xy];gesture.radius=e.pointerType==='touch'?13:9;previewRemoval(gesture,xy);}
    map.dragPan?.disable();map.touchZoomRotate?.disable();try{pointerSurface.setPointerCapture(e.pointerId);}catch{}
    if(pointerSurface.style)pointerSurface.style.cursor=['circle','pencil','eraser','remove'].includes(kind)?'crosshair':'grabbing';consume(e);
  }
  function previewRemoval(g,xy){const last=g.brush.at(-1),n=Math.min(300,Math.ceil(Math.hypot(xy[0]-last[0],xy[1]-last[1])/Math.max(2,g.radius/2)));for(let j=1;j<=n;j++)if(g.brush.length<1800)g.brush.push(last.map((v,k)=>v+(xy[k]-v)*j/n));g.remaining=window.PujaRoadImageCore.eraseLine(g.before.points,p=>{const q=map.project([p[1],p[0]]);return [q.x,q.y];},g.brush,g.radius);g.changed=g.remaining.length!==1||C.encode(g.remaining[0])!==C.encode(g.before.points);renderEdit();}
  function screenProject(p){const q=map.project([p[1],p[0]]);return [q.x,q.y];}
  function updateAreaPointer(g,xy){g.maxMove=Math.max(g.maxMove||0,Math.hypot(xy[0]-g.xy[0],xy[1]-g.xy[1]));if(g.kind==='area-pencil'){const p=geoAt(xy);if(g.stroke.length<1100&&C.distance(g.stroke.at(-1),p)>.12)g.stroke.push(p);renderEdit();}else{const last=g.brush.at(-1),n=Math.min(500,Math.ceil(Math.hypot(xy[0]-last[0],xy[1]-last[1])/Math.max(2,g.radius/2)));for(let j=1;j<=n&&g.brush.length<2400;j++)g.brush.push(last.map((v,k)=>v+(xy[k]-v)*j/n));window.PujaMapImport.previewErase(g.brush,screenProject,g.radius);}}
  function updatePointer(e){
    const g=gesture;if(!g||g.id!==e.pointerId)return;consume(e);
    if(g.kind.startsWith('area-')){if(!admin()||!window.PujaMapImport?.workable?.()){cancelGesture();return;}updateAreaPointer(g,pointerPoint(e));return;}
    if(!admin()||!edit||adminBusy){cancelGesture();return;}
    if(g.kind==='circle')return;
    const xy=pointerPoint(e);
    if(g.kind==='eraser'){eraseAt(g,xy);return;}
    if(g.kind==='remove'){previewRemoval(g,xy);return;}
    if(g.kind==='pencil'){if(g.stroke.length<900){const p=geoAt(xy);if(C.distance(g.stroke.at(-1),p)>0.6)g.stroke.push(p);renderEdit();}return;}
    // Offset relative to the original grab point, avoiding a jump on first drag.
    const origin=g.kind==='start'?g.before.points[0]:g.kind==='end'?g.before.points.at(-1):C.nearestAlong(g.before.points,geoAt(g.xy)).q;
    const pp=map.project([origin[1],origin[0]]),target=geoAt([pp.x+xy[0]-g.xy[0],pp.y+xy[1]-g.xy[1]]);
    const result=C.reshape(g.before.points,g.anchor,target,g.kind,g.locks);
    edit.points=result;edit.circles=C.projectCircles(result,g.before.circles??(g.kind==='bend'?visibleCircles(g.before.points,null):null));g.changed=C.encode(result)!==C.encode(g.before.points);edit.dirty=g.before.dirty||g.changed;
    renderEdit();
  }
  function releasePointer(){
    const g=gesture;gesture=null;if(!g)return;
    try{if(pointerSurface?.hasPointerCapture(g.id))pointerSurface.releasePointerCapture(g.id);}catch{}
    if(g.pan)map.dragPan?.enable();if(g.zoom)map.touchZoomRotate?.enable();
    if(pointerSurface?.style)pointerSurface.style.cursor=areaMode!=='pan'?'crosshair':editMode==='pan'?'':['circle','pencil','eraser','remove'].includes(editMode)?'crosshair':'grab';
  }
  function cancelGesture(){
    if(!gesture)return;const g=gesture;if(g.kind==='area-remove')window.PujaMapImport?.clearErase?.();if(edit&&g.before)Object.assign(edit,g.before);releasePointer();renderEdit();
  }
  function endPointer(e){
    const g=gesture;if(!g||e.pointerId!==g.id)return;consume(e);
    if(g.kind.startsWith('area-')){if(!admin()||!window.PujaMapImport?.workable?.()){cancelGesture();return;}const xy=pointerPoint(e);updateAreaPointer(g,xy);if(g.kind==='area-pencil'){const tap=g.maxMove<=(e.pointerType==='touch'?7:4);const stroke=g.stroke.slice();if(!tap){const end=geoAt(xy);if(C.distance(stroke.at(-1),end)>.01)stroke.push(end);}releasePointer();window.PujaMapImport.pencilStroke(stroke,screenProject,g.threshold,tap);}else{releasePointer();window.PujaMapImport.eraseAcross(g.brush,screenProject,g.radius);}renderEdit();return;}
    if(!admin()||!edit||adminBusy){cancelGesture();return;}
    if(g.kind==='remove'){previewRemoval(g,pointerPoint(e));const id=edit.base.id,parts=g.remaining,changed=g.changed;releasePointer();if(changed&&edit.draft){if(window.PujaMapImport?.eraseDraft?.(id,parts)){edit=null;const next=window.PujaMapImport?.currentDraft?.();if(next){openDraft(next);setEditMode('remove');}else{$('road-admin-form').hidden=true;adminStatus('No draft roads remain. Undo road erasing in the image tool.');render();}}else renderEdit();}else renderEdit();return;}
    if(g.kind==='eraser'){eraseAt(g,pointerPoint(e));if(g.changed)text('road-admin-preview','Control circles erased. Road shape unchanged.');}
    else if(g.kind==='pencil'){
      const xy=pointerPoint(e),pts=g.before.points,near=C.nearestAlong(pts,geoAt(xy));
      if(Math.hypot(xy[0]-g.xy[0],xy[1]-g.xy[1])<=8){if(g.from&&near&&!closestAnchor(pts,g.before.circles,xy,5)){const r=C.toggleCircle(pts,g.before.circles,near.q,0.5);if(r.added){edit.circles=r.circles;g.changed=true;}}}
      else if(g.from){const to=near&&pixelDistance(map.project([near.q[1],near.q[0]]),xy)<=g.threshold?(closestAnchor(pts,g.before.circles,xy,5)||near):null;if(to){const ticks=visibleCircles(pts,g.before.circles);const next=C.replaceSection(pts,g.from.meter,to.meter,g.stroke.slice(1),g.locks);if(next!==pts){edit.points=next;edit.circles=C.projectCircles(next,ticks);g.changed=true;}}}
      else if(edit.draft){const p=geoAt(xy);if(C.distance(g.stroke.at(-1),p)>.15)g.stroke.push(p);if(hasUnsavedAdmin()&&!confirm('Discard unsaved changes to the current road before drawing a new draft?')){releasePointer();renderEdit();return;}const next=window.PujaMapImport?.addDraft?.(g.stroke);if(next){releasePointer();edit=null;openDraft(next);setEditMode('pencil');return;}}
      if(g.changed){edit.dirty=true;text('road-admin-preview','Pencil edit preview. Nothing saved yet.');}else text('road-admin-preview','Tap the selected line to add a dot, or drag between any two points on it.');
    }else if(g.kind==='circle'){
      const xy=pointerPoint(e);
      if(Math.hypot(xy[0]-g.xy[0],xy[1]-g.xy[1])<=8){
        const p=geoAt(xy),near=C.nearestAlong(edit.points,p),tol=Math.max(0.75,Math.min(4,C.distance(p,geoAt([xy[0]+12,xy[1]]))));
        if(near){const r=C.toggleCircle(edit.points,edit.circles,near.q,tol);if(r.changed){edit.circles=r.circles;g.changed=true;edit.dirty=true;text('road-admin-preview',r.added?'Turn circle added.':'Turn circle removed.');}}
      }
    }else{
      updatePointer(e);
      if(g.changed&&(g.kind==='start'||g.kind==='end')){
        const point=edit.points[g.kind==='start'?0:edit.points.length-1];let best=null;
        for(const r of nearbyTargets(edit.points,edit.base.id)){const m=C.nearestAlong(r.points,point);if(m&&m.d<=1.5&&(!best||m.d<best.d))best=m;}
        if(best&&best.d>=0.05){const next=C.reshape(edit.points,0,best.q,g.kind,lockMeters(edit.points,edit.base.id));edit.circles=C.projectCircles(next,edit.circles);edit.points=next;}
      }
      if(g.changed)text('road-admin-preview',g.kind==='bend'?'Gentle curve preview.':'Endpoint moved. Check its road connection.');
    }
    if(g.changed)pushHistory(g.before);releasePointer();renderEdit();
  }
  function cancelPointer(e){if(gesture?.id===e.pointerId)cancelGesture();}
  function installEditPointer(){
    const canvas=map?.getCanvas?.();if(!canvas||canvas===pointerSurface)return;
    if(pointerSurface){cancelGesture();for(const [evt,fn] of pointerEvents)pointerSurface.removeEventListener(evt,fn,true);}
    pointerSurface=canvas;for(const [evt,fn] of pointerEvents)canvas.addEventListener(evt,fn,{capture:true,passive:false});
  }
  const pointerEvents=[['pointerdown',beginPointer],['pointermove',updatePointer],['pointerup',endPointer],['pointercancel',cancelPointer],['lostpointercapture',cancelPointer]];
  function refreshList(){
    const list=$('road-library');if(!list)return;list.replaceChildren();
    text('road-count',roads.size+' published roads · '+[...roads.values()].filter(r=>r.verified).length+' verified');
    const isAdmin=admin();
    const q=($('road-search')?.value||'').toLowerCase();
    for(const road of [...roads.values()].filter(r=>(filter==='all'||r.category===filter)&&r.name.toLowerCase().includes(q)).slice(0,100)){
      const row=document.createElement('div');row.className='road-list-row';
      const info=document.createElement('button');info.type='button';info.className='road-locate';
      const name=document.createElement('strong');name.textContent=road.name;name.style.color=road.color;
      const detail=document.createElement('small');detail.textContent=C.CATEGORIES[road.category].label+' · '+Math.round(C.length(road.points))+' m · '+(road.verified?'Verified':'Awaiting verification')+(road.direction==='forward'?' · One-way':'');
      info.append(name,detail);info.onclick=()=>{switchTab('map');map?.flyTo({center:[road.points[0][1],road.points[0][0]],zoom:17});};row.append(info);
      if(isAdmin){const manage=button('Edit',()=>openAdmin(road.id));row.append(manage);}
      else {row.append(button('Report',()=>openReport(road.id)));}
      list.append(row);
    }
    if(!list.children.length){const p=document.createElement('p');p.textContent='No matching roads.';list.append(p);}
    if(admin()&&!$('road-admin-panel').hidden)refreshAdminList();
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
    const panel=$('road-mapper-panel');if(panel.dataset.phase!==phase&&phase==='draft')panel.scrollTop=0;panel.dataset.phase=phase;
    $('road-start').disabled=!!session||busy||!cloudReady;
    $('road-stop').disabled=!(recording||starting)||busy;
    $('road-discard').hidden=!session; $('road-discard').disabled=busy;
    $('road-compose').hidden=!draft;$('road-publish').disabled=busy;$('road-join').disabled=busy;
    $('road-close').disabled=busy;
    text('road-distance',Math.round(C.length(session?.points||[]))+' m · '+(session?.points.length||0)+' GPS points');
    $('road-progress').hidden=!session;
    $('road-start').textContent=starting?'Acquiring GPS…':'Start marking';
    colorChanged();
  }
  function button(label,handler){const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=handler;return b;}
  function colorFill(id){const el=$(id),swatch=$(id+'-swatch');if(swatch)swatch.style.backgroundColor=C.COLORS.includes(el.value)?el.value:C.COLORS[0];}
  function colorChanged(){colorFill('road-color');render();}
  function options(){
    const cat=$('road-category'),flt=$('road-filter'),col=$('road-color'),adminCat=$('road-admin-category'),adminCol=$('road-admin-color');
    if(!col.options.length){
      for(const [id,c] of Object.entries(C.CATEGORIES)){for(const el of [cat,flt,adminCat]){const opt=document.createElement('option');opt.value=id;opt.textContent=c.label;el.append(opt);}}
      for(const [i,color] of C.COLORS.entries())for(const el of [col,adminCol]){const opt=document.createElement('option');opt.value=color;opt.textContent=C.COLOR_NAMES[i];opt.style.color=color;el.append(opt);}
      col.value=C.COLORS[0];
    }
    colorFill('road-color');colorFill('road-admin-color');
  }
  function open(){if(adminBusy||reportBusy||!closeAdmin()||window.PujaMapImport?.close()===false)return;closeReport();closeToolboxWindow();switchTab('map');options();$('road-mapper-panel').hidden=false;refreshList();ui();if(!session)status(cloudReady?'Ready to record a public road.':'Connecting to road database…');}
  function close(){if(session){status('Finish or discard your recording before closing Road Mapper.');return;}$('road-mapper-panel').hidden=true;}
  // The map only supplies nearby actual street geometry rendered at street zoom.
  // Do not infer a road from a traffic overlay, a building, or an overpass.
  function mapTargets(points){
    const targets=[];
    if(typeof map==='undefined'||!map||!map.isStyleLoaded()||map.getZoom()<14)return targets;
    try{for(const endpoint of [points[0],points.at(-1)]){
      const [lat,lng]=endpoint,center=map.project([lng,lat]),near=map.project([lng,lat+0.0002]);
      const radius=Math.min(1000,Math.max(20,Math.abs(center.y-near.y)+Math.abs(center.x-near.x)));
      const features=map.queryRenderedFeatures([[center.x-radius,center.y-radius],[center.x+radius,center.y+radius]]);
      for(const f of features){
        const d=f.properties||{},g=f.geometry;if((f.sourceLayer||f.layer?.['source-layer'])!=='road'||!g||!['LineString','MultiLineString'].includes(g.type))continue;
        if(['bridge','tunnel'].includes(d.structure)||['motorway','trunk','construction','rail','ferry','aerialway'].includes(d.class)||['no','private'].includes(d.access))continue;
        for(const line of g.type==='LineString'?[g.coordinates]:g.coordinates){const pts=line.map(p=>[p[1],p[0]]);if(pts.length>=2&&pts.every(C.valid))targets.push({name:d.name||'Mapped road',points:pts});}
      }
    }}catch(err){console.warn('Base road query unavailable:',err);}
    return targets;
  }
  function nearbyTargets(points,ownId,cached=[]){return [...roads.values(),...(edit?.draft?window.PujaMapImport?.draftLines?.()||[]:[])].filter(r=>r.id!==ownId).concat(cached,mapTargets(points));}
  const joinText=joins=>joins.length?joins.map(j=>(j.side==='start'?'Start':'End')+' → '+j.name+' ('+Math.round(j.meters)+' m)').join(' · '):'No nearby road found within 12 m. Endpoints remain unchanged.';
  function previewJoin(){
    if(!session||session.phase!=='draft')return;
    session.joinPreview=$('road-join').checked&&session.points.length>=2?C.joinEndpoints(session.points,nearbyTargets(session.points,undefined,session.startTargets||[])):null;
    text('road-join-preview',session.joinPreview?joinText(session.joinPreview.joins):'Unchecked: keep the recorded endpoints unchanged.');
    render();
  }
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
        s.points.push(p);if(s.points.length===1){s.startTargets=mapTargets([p,p]);if(map?.once)map.once('moveend',()=>{if(session===s&&s.points.length&&s.startTargets.length===0)s.startTargets=mapTargets([p,p]);});}s.lastTime=pos.timestamp;status('Recording · GPS accuracy '+Math.round(accuracy)+' m');ui();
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
    session=s;options();$('road-name').value='';$('road-category').value='';$('road-width').value='';$('road-direction').value='both';$('road-color').value=C.COLORS[0];$('road-join').checked=false;text('road-join-preview','Unchecked: keep the recorded endpoints unchanged.');ui();status('Waiting for an accurate GPS fix…');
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
    if($('road-join').checked&&!s.joinPreview)previewJoin();
    const joinNearby=$('road-join').checked===true,name=$('road-name').value.trim(),category=$('road-category').value,color=$('road-color').value,direction=$('road-direction').value,width=Number($('road-width').value||0),points=joinNearby?(s.joinPreview?.points||s.points):s.points,meters=C.length(points);
    if(!name||name.length>80||!Object.hasOwn(C.CATEGORIES,category)||!C.COLORS.includes(color)||!['both','forward'].includes(direction)||!Number.isFinite(width)||width<0||width>100||!C.validTrace(points)||meters<15||meters>15000){status('Enter a name, select a road category, and record at least 15 m.');return;}
    busy=true;ui();status('Saving completed road…');
    try{
      await s.queue;await reserve(s,[...C.neighborhood(points[0]),...C.neighborhood(points.at(-1))]);
      if(!owns(s)||session!==s)throw Error('Recording session ended.');
      const f=backend.f,road={name,category,color,direction,width,geometry:C.encode(points),startCell:C.cellId(points[0]),endCell:C.cellId(points.at(-1)),recordingId:s.id,joinNearby,verified:false,createdAt:f.serverTimestamp()};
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
  function adminStatus(message){text('road-admin-status',message);}
  function syncAuth(){
    if($('btn-admin-roads'))$('btn-admin-roads').hidden=!admin();
    if(!admin()){closeAdmin(true);edit=null;picking=false;text('road-report-count','');}
    if(!backend?.auth.currentUser)closeReport(true);
    refreshList();
  }
  function openAdmin(id){
    if(!admin()||!requirePujaAdmin()||session||adminBusy){if(session)status('Finish or discard the recording before editing roads.');return;}
    if(window.PujaMapImport?.active?.()){window.PujaMapImport.editSelected();return;}
    if(window.PujaMapImport?.close()===false)return;closeReport();closeToolboxWindow();switchTab('map');options();$('road-mapper-panel').hidden=true;$('road-admin-panel').hidden=false;
    refreshAdminList();refreshReports();if(typeof id==='string')selectAdmin(id);
  }
  function closeAdmin(force=false){if(!force&&(adminBusy||(edit?.draft&&window.PujaMapImport?.saveLocal?!persistDraft():hasUnsavedAdmin()&&!confirm('Discard unsaved road changes?'))))return false;stopAreaMode();cancelGesture();editMode='pan';$('road-admin-panel').dataset.editMode='pan';if(pointerSurface?.style)pointerSurface.style.cursor='';edit=null;picking=false;$('road-admin-panel').hidden=true;$('road-admin-panel').dataset.draft='false';$('road-admin-form').hidden=true;$('road-admin-reports').replaceChildren();if(admin())refreshWorkbench();else mountWorkbench(false);render();window.PujaMapImport?.render?.();return true;}
  function refreshAdminList(){
    if(!admin())return;const list=$('road-admin-library');list.replaceChildren();
    const q=$('road-admin-search').value.toLowerCase();
    for(const r of [...roads.values()].filter(r=>r.name.toLowerCase().includes(q)).slice(0,100)){
      const row=document.createElement('div');row.className='road-list-row'+(edit?.base.id===r.id?' is-selected':'');
      const b=button(r.name+' · '+(r.verified?'Verified':'Unverified'),()=>selectAdmin(r.id));b.className='road-locate';b.style.color=r.color;row.append(b);list.append(row);
    }
    if(!list.children.length){const p=document.createElement('p');p.textContent='No matching roads.';list.append(p);}
  }
  function hasUnsavedAdmin(){const r=edit?.base;return !!r&&(edit.dirty||$('road-admin-name').value.trim()!==r.name||$('road-admin-category').value!==r.category||$('road-admin-color').value!==r.color||Number($('road-admin-width').value||0)!==r.width||$('road-admin-direction').value!==r.direction);}
  function selectAdmin(id){
    if(!admin()||adminBusy||!roads.has(id)||window.PujaMapImport?.active?.())return;
    if(hasUnsavedAdmin()&&!confirm('Discard the unsaved road preview and details?'))return;
    cancelGesture();$('road-admin-panel').dataset.draft='false';$('road-mode-remove').hidden=true;$('road-admin-save').textContent='Save road changes';$('road-verify-selected').hidden=false;const r=roads.get(id);shown=true;filter='all';$('road-show').checked=true;$('road-filter').value='all';edit={base:r,points:r.points.map(p=>p.slice()),circles:r.circles==null?null:r.circles.map(p=>p.slice()),joinNearby:r.joinNearby,dirty:false,history:[]};$('road-undo-step').disabled=true;setEditMode('pan');
    $('road-admin-form').hidden=false;text('road-admin-selected',r.name);$('road-admin-name').value=r.name;$('road-admin-category').value=r.category;$('road-admin-color').value=r.color;$('road-admin-width').value=r.width;$('road-admin-direction').value=r.direction;colorFill('road-admin-color');
    adminStatus('Selected: '+r.name);text('road-admin-preview','Gold preview; no change is saved yet.');refreshAdminList();render();
    if(map){const container=map.getContainer?.(),w=container?.clientWidth||800,h=container?.clientHeight||600,padding=w>600?{left:Math.min(460,w*0.48),right:60,top:50,bottom:50}:{left:28,right:28,top:45,bottom:Math.min(250,Math.max(70,h*0.42))};map.fitBounds([[Math.min(...r.points.map(p=>p[1])),Math.min(...r.points.map(p=>p[0]))],[Math.max(...r.points.map(p=>p[1])),Math.max(...r.points.map(p=>p[0]))]],{padding,retainPadding:false,maxZoom:18});}
  }
  function openDraft(d){
    if(!admin()||!window.PujaMapImport?.active?.()||adminBusy||session||!d?.id||!Array.isArray(d.points)||d.points.length<2)return false;
    if(edit?.draft&&edit.base.id===d.id)return true;
    if(edit?.draft&&window.PujaMapImport?.saveLocal){if(!persistDraft())return false;}else if(hasUnsavedAdmin()&&!confirm('Discard the unsaved changes to the previous draft?'))return false;stopAreaMode();
    cancelGesture();closeReport();options();$('road-mapper-panel').hidden=true;$('road-admin-panel').hidden=false;$('road-admin-panel').dataset.draft='true';$('road-admin-form').hidden=false;
    const r={...d,points:d.points.map(p=>p.slice()),circles:d.circles?.map(p=>p.slice())??null};
    edit={base:r,points:r.points.map(p=>p.slice()),circles:r.circles?.map(p=>p.slice())??null,joinNearby:false,dirty:false,history:[],draft:true};
    $('road-undo-step').disabled=true;$('road-mode-remove').hidden=false;$('road-admin-save').textContent='Save reviewed draft';$('road-verify-selected').hidden=true;
    text('road-admin-selected',r.name);$('road-admin-name').value=r.name;$('road-admin-category').value=r.category||'';$('road-admin-color').value=r.color;$('road-admin-width').value=r.width;$('road-admin-direction').value=r.direction;colorFill('road-admin-color');
    setEditMode('pan');adminStatus('Editing one imported road.');text('road-admin-preview','Changes stay in the area draft until Save area. Choose actual road access to review.');render();window.PujaMapImport?.render?.();return true;
  }
  function hasDraftEdit(){return !!edit?.draft;}
  function activeDraftId(){return edit?.draft?edit.base.id:null;}
  function canPickDraft(){return !adminBusy&&!gesture&&areaMode==='pan'&&(!edit||editMode==='pan');}
  function selectOnMap(){if(!admin()||adminBusy)return;if(window.PujaMapImport?.active?.()){if(edit)setEditMode('pan');adminStatus('Tap a yellow draft road.');return;}if(edit)setEditMode('pan');shown=true;filter='all';$('road-show').checked=true;$('road-filter').value='all';render();picking=true;adminStatus('Tap a published road line on the map.');}
  function handleMapClick(e){
    if(!admin())return false;if(areaMode!=='pan'&&window.PujaMapImport?.workable?.())return true;if(edit&&editMode!=='pan'&&!picking)return true;if(!picking)return false;
    if(!map?.getLayer('puja-community-road-lines'))return true;
    const p=e.point,selected=map.queryRenderedFeatures([[p.x-8,p.y-8],[p.x+8,p.y+8]],{layers:['puja-community-road-lines']}).find(f=>roads.has(f.properties?.roadId));
    if(selected){picking=false;selectAdmin(selected.properties.roadId);}else adminStatus('No published road at that point. Tap a colored road line.');
    return true;
  }
  function resetAdmin(){if(admin()&&edit&&!adminBusy){cancelGesture();const r=edit.base,draft=edit.draft;edit=null;if(draft)openDraft(r);else selectAdmin(r.id);}}
  function smoothAdmin(){
    if(!admin()||!edit||adminBusy||gesture)return;
    const before=snapshotEdit();
    if(edit.smoothed){text('road-admin-preview','Smoothing already previewed. Undo preview to start again.');return;}edit.smoothed=true;
    const points=edit.points,protectedIndices=new Set();
    // Retain both vertices around every other road's nearby endpoint junction.
    for(const road of [...roads.values(),...(edit.draft?window.PujaMapImport?.draftLines?.()||[]:[])])if(road.id!==edit.base.id)for(const ep of [road.points[0],road.points.at(-1)])for(let i=1;i<points.length;i++)if(C.project(ep,points[i-1],points[i]).d<=1){protectedIndices.add(i-1);protectedIndices.add(i);}
    const result=C.smooth(points,4,[...protectedIndices]);edit.points=result;edit.dirty ||= result.length!==points.length;if(C.encode(result)!==C.encode(points)){edit.circles=C.projectCircles(result,edit.circles);pushHistory(before);}
    text('road-admin-preview',points.length===result.length?'No small detours found. Larger bends retained.':'Preview: '+(points.length-result.length)+' redundant points removed; endpoints and junctions retained.');render();
  }
  function joinAdmin(){
    if(!admin()||!edit||adminBusy||gesture)return;const before=snapshotEdit(),result=C.joinEndpoints(edit.points,nearbyTargets(edit.points,edit.base.id),edit.base.id);
    if(result.joins.length){edit.points=result.points;edit.circles=C.projectCircles(edit.points,edit.circles);edit.joinNearby=true;edit.dirty=true;pushHistory(before);}text('road-admin-preview',joinText(result.joins));render();
  }
  async function saveAdmin(e){
    e.preventDefault();if(!admin()||!requirePujaAdmin()||!edit||adminBusy||gesture)return;
    const x=edit,r=x.base,name=$('road-admin-name').value.trim(),category=$('road-admin-category').value,color=$('road-admin-color').value,width=Number($('road-admin-width').value||0),direction=$('road-admin-direction').value;
    if(!name||name.length>80||!Object.hasOwn(C.CATEGORIES,category)||!C.COLORS.includes(color)||!['both','forward'].includes(direction)||!Number.isFinite(width)||width<0||width>100||!C.validTrace(x.points)){adminStatus('Check road details and preview before saving.');return;}
    if(x.draft){const patch={name,category,color,width,direction,points:x.points.map(p=>p.slice()),circles:x.circles==null?null:C.projectCircles(x.points,x.circles)};
      if(window.PujaMapImport?.stageDraft?.(r.id,patch)){closeAdmin(true);}else adminStatus('Draft not saved. Check that its geometry stays within the four corners and the road access is selected.');return;
    }
    const geometry=C.encode(x.points),geometryChanged=geometry!==r.geometry,needsReview=geometryChanged||category!==r.category||direction!==r.direction||width!==r.width||x.joinNearby!==r.joinNearby;
    const turnMarkers=x.circles==null?r.turnMarkers:C.encode(C.projectCircles(x.points,x.circles)),changed=needsReview||name!==r.name||color!==r.color||turnMarkers!==r.turnMarkers;
    if(!changed){adminStatus('No changes to save.');return;}
    if(!confirm('Save these changes to the published road? The previous version is retained. Changed geometry/access requires verification again.'))return;
    adminBusy=true;adminStatus('Saving road changes…');
    try{
      const f=backend.f,ref=fdoc('community_roads',r.id),revision=fdoc('community_road_revisions',crypto.randomUUID());let saved;
      await f.runTransaction(backend.pandal,async tx=>{
        const snap=await tx.get(ref),old=snap.data();
        if(!snap.exists()||!old||['name','category','color','width','direction','geometry','verified','joinNearby','turnMarkers'].some(k=>old[k]!==r[k]))throw Error('Road changed since selection. Reopen it before editing.');
        if(!admin())throw Error('Administrator access ended.');
        const patch={name,category,color,width,direction,geometry,startCell:C.cellId(x.points[0]),endCell:C.cellId(x.points.at(-1)),verified:needsReview?false:r.verified};
        if(typeof x.joinNearby==='boolean')patch.joinNearby=x.joinNearby;if(typeof turnMarkers==='string')patch.turnMarkers=turnMarkers;
        saved={...old,...patch};
        tx.set(revision,{roadId:r.id,before:old,editedAt:f.serverTimestamp(),adminUid:backend.auth.currentUser.uid});
        tx.set(ref,saved);
      });
      const updated=parse(r.id,saved);if(updated)roads.set(r.id,updated);edit=null;adminBusy=false;selectAdmin(r.id);refreshList();adminStatus(needsReview?'Saved. Verify the corrected road before routing.':'Road details saved.');
    }catch(err){adminStatus('Save failed: '+readablePujaError(err));}finally{adminBusy=false;}
  }
  async function verifySelected(){
    if(!admin()||!requirePujaAdmin()||!edit||edit.draft||adminBusy||gesture)return;
    const r=edit.base;if(hasUnsavedAdmin()){adminStatus('Save changes before verifying.');return;}
    if(!confirm('Confirm this public road, allowed vehicles, direction and connections are correct?'))return;
    adminBusy=true;
    try{const f=backend.f,ref=fdoc('community_roads',r.id);await f.runTransaction(backend.pandal,async tx=>{const snap=await tx.get(ref),old=snap.data();if(!snap.exists()||!old||['name','category','color','width','direction','geometry','verified','joinNearby','turnMarkers'].some(k=>old[k]!==r[k]))throw Error('Road changed. Select it again.');tx.set(ref,{...old,verified:true});});roads.set(r.id,{...r,verified:true});edit=null;adminBusy=false;selectAdmin(r.id);refreshList();adminStatus('Road verified for navigation.');}catch(err){adminStatus(readablePujaError(err));}finally{adminBusy=false;}
  }
  function openReport(id){if(!roads.has(id)||!requirePujaVerifiedAccount())return;reportRoad=roads.get(id);$('road-report-panel').hidden=false;text('road-report-target',reportRoad.name);$('road-report-detail').value='';$('road-report-kind').value='geometry';text('road-report-status','');}
  function closeReport(force=false){if(reportBusy&&!force)return;reportRoad=null;$('road-report-panel').hidden=true;}
  async function submitReport(e){
    e.preventDefault();if(reportBusy||!reportRoad||!requirePujaVerifiedAccount())return;
    const r=reportRoad,kind=$('road-report-kind').value,detail=$('road-report-detail').value.trim();
    if(!['geometry','name','color','access','direction','width','other'].includes(kind)||detail.length<5||detail.length>600){text('road-report-status','Enter a correction of 5–600 characters.');return;}
    reportBusy=true;$('road-report-send').disabled=true;
    try{const f=backend.f;await f.setDoc(fdoc('road_reports',crypto.randomUUID()),{roadId:r.id,uid:backend.auth.currentUser.uid,kind,detail,status:'pending',createdAt:f.serverTimestamp()});reportBusy=false;closeReport();showToast('Road complaint submitted for admin review.');}catch(err){text('road-report-status',readablePujaError(err));}finally{reportBusy=false;$('road-report-send').disabled=false;}
  }
  async function refreshReports(){
    if(!admin()||$('road-admin-panel').hidden)return;
    const list=$('road-admin-reports');list.replaceChildren();text('road-report-count','Loading…');
    try{
      const f=backend.f,snap=await f.getDocs(f.query(f.collection(backend.pandal,'road_reports'),f.where('status','==','pending'),f.limit(100)));
      if(!admin()||$('road-admin-panel').hidden)return;
      text('road-report-count',snap.docs.length+' pending'+(snap.docs.length===100?' (first 100)':''));
      for(const d of snap.docs){const r=d.data(),row=document.createElement('div');row.className='road-report-row';const title=document.createElement('strong'),detail=document.createElement('p');title.textContent=(roads.get(r.roadId)?.name||'Road unavailable')+' · '+r.kind;detail.textContent=r.detail;row.append(title,detail,button('Open road',()=>selectAdmin(r.roadId)),button('Resolve',()=>resolveReport(d.id,'resolved')),button('Dismiss',()=>resolveReport(d.id,'dismissed')));list.append(row);}
    }catch(err){text('road-report-count','Unavailable — update Firestore rules');}
  }
  async function resolveReport(id,statusValue){if(!admin()||!requirePujaAdmin()||!confirm('Mark this complaint '+statusValue+'?'))return;try{const f=backend.f;await f.updateDoc(fdoc('road_reports',id),{status:statusValue,reviewedAt:f.serverTimestamp(),reviewedBy:backend.auth.currentUser.uid});refreshReports();}catch(err){adminStatus(readablePujaError(err));}}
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
  window.PujaRoadMapper={mountWorkbench,sync,syncAuth,render,open,close,startRecording,stopRecording,discard,publish,refreshList,candidate,addCandidate,previewJoin,colorChanged,openAdmin,openDraft,hasDraftEdit,activeDraftId,canPickDraft,closeAdmin,refreshAdminList,selectOnMap,handleMapClick,setEditMode,setAreaMode,stopAreaMode,undoAdminStep,resetAdmin,smoothAdmin,joinAdmin,saveAdmin,verifySelected,refreshReports,openReport,closeReport,submitReport,adminColorChanged(){colorFill('road-admin-color');renderEdit();},categoryChanged(){let c=C.CATEGORIES[$('road-category').value];if(c)$('road-color').value=c.color;colorChanged();},filterChanged(){filter=$('road-filter').value;render();refreshList();},toggle(){shown=$('road-show').checked;render();}};
  // No upload on page close; the remaining leases expire automatically.
  window.addEventListener('pagehide',()=>{cancelGesture();if(session){stopWatch(session);clearInterval(session.timer);session.phase='discarded';session=null;}});
  window.addEventListener('pageshow',()=>{if($('road-start'))ui();});
})();

