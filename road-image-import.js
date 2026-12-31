(function(){
'use strict';
const $=id=>document.getElementById(id),C=PujaRoadCore,I=PujaRoadImageCore;
let raster=null,points=[],geo=[],waiting=-1,candidates=[],imagePaths=[],selected=0,busy=false,loadVersion=0,renderPending=false,overlay=null,serial=0,history=[],overlaySource=null,renderedOverlay=null,unlocked=false,handles=[],adjustSide="image",imageZoom=1,showImage=false;
const admin=()=>typeof currentAuth!=='undefined'&&currentAuth.role==='admin'&&backend?.auth.currentUser?.emailVerified&&(typeof isPujaAdminEmail!=='function'||isPujaAdminEmail(backend.auth.currentUser));
const panel=()=>$('map-import-panel'),status=s=>$('map-import-status').textContent=s;
function setPicking(value){panel().dataset.picking=String(value);document.body.classList.toggle('map-import-picking',value);}
function syncAuth(){const tile=$('btn-map-import');if(tile)tile.hidden=!admin();if(!admin()&&panel()&&!panel().hidden)close(true);}
function close(force=false){if(panel()?.hidden&&!candidates.length)return true;if(busy&&!force)return false;if(!force&&candidates.length&&!confirm('Discard this unsaved image area and its draft roads?'))return false;if(PujaRoadMapper.hasDraftEdit?.()&&!PujaRoadMapper.closeAdmin(force))return false;if(!panel())return true;lockPoints();loadVersion++;panel().hidden=true;setPicking(false);waiting=-1;raster=null;points=[];geo=[];candidates=[];imagePaths=[];selected=0;overlay=null;history=[];panel().dataset.area='false';$('map-import-file').value='';$('map-import-filename').textContent='PNG, JPG or WebP · up to 20 MB';$('map-import-rights').checked=false;$('map-import-source').value='';$('map-import-results').hidden=true;$('map-import-canvas').hidden=true;controls();render();return true;}
function active(){return admin()&&panel()&&!panel().hidden&&geo.length===4;}
function open(){if(!admin()||!requirePujaAdmin()||busy)return;if(!active()&&!PujaRoadMapper.closeAdmin())return;PujaRoadMapper.close();if(!$('road-mapper-panel').hidden)return;PujaRoadMapper.closeReport();closeToolboxWindow();switchTab('map');panel().hidden=false;controls();status(raster?'Continue working on your image area.':'Upload a map you have permission to digitize.');}
function draft(id){return candidates.find(d=>d.id===id);}
function currentDraft(){return candidates[selected];}
function draftLines(){return candidates.map(d=>({id:d.id,name:d.name,points:d.points}));}
function makeDraft(p,base={}){return {id:'image-draft-'+(++serial),name:base.name||'Imported road '+serial,category:base.category||'',color:base.color||C.COLORS[0],direction:base.direction||'both',width:base.width||0,points:p.map(q=>q.slice()),circles:base.circles??null,ready:false,joinNearby:false};}
function undoArea(){if(busy||unlocked||!history.length||!PujaRoadMapper.closeAdmin())return;const h=history.pop(),ids=new Set(h.created);candidates=candidates.filter(d=>!ids.has(d.id));candidates.splice(Math.min(h.index,candidates.length),0,h.removed);selected=Math.min(h.index,candidates.length-1);populate();status('Area erase undone. Other draft edits are retained.');}
function editSelected(){const d=currentDraft();if(!active()||busy||unlocked||!d)return false;return PujaRoadMapper.openDraft(d);}
function stageDraft(id,patch){if(!active()||busy||unlocked)return false;const d=draft(id);if(!d||!C.validTrace(patch.points)||!patch.points.every(p=>I.withinGeo(p,geo))){status('Keep the reviewed road inside the four selected corners.');return false;}if(!patch.name||patch.name.length>80||!Object.hasOwn(C.CATEGORIES,patch.category)||!C.COLORS.includes(patch.color)||!['both','forward'].includes(patch.direction)||!Number.isFinite(patch.width)||patch.width<0||patch.width>100)return false;Object.assign(d,{name:patch.name,category:patch.category,color:patch.color,direction:patch.direction,width:patch.width,points:patch.points.map(p=>p.slice()),circles:patch.circles??null,ready:true});populate();status('Draft saved locally. Review the remaining roads, then save the area.');return true;}
function addDraft(stroke){if(!active()||busy||unlocked||stroke.length<2||!stroke.every(p=>I.withinGeo(p,geo)))return null;const pts=I.transform(stroke,p=>p,C,true);if(!pts)return null;const d=makeDraft(pts,{circles:[]});candidates.push(d);selected=candidates.length-1;populate();status('New pencil draft added. Review its actual road access before publishing.');return d;}
function eraseDraft(id,parts){if(!active()||busy||unlocked)return false;const i=candidates.findIndex(d=>d.id===id);if(i<0)return false;const d=candidates[i];const remaining=parts.filter(p=>p.length>=2&&C.length(p)>=.8).map(p=>makeDraft(p,{...d,circles:d.circles?.filter(q=>C.nearestAlong(p,q)?.d<=.5)??null}));history.push({index:i,removed:d,created:remaining.map(r=>r.id)});if(history.length>20)history.shift();candidates.splice(i,1,...remaining);selected=Math.min(i,Math.max(0,candidates.length-1));populate();status('Selected road erased locally. Other roads are unchanged.');return true;}
function closeDraftEditor(){return !PujaRoadMapper.hasDraftEdit?.()||PujaRoadMapper.closeAdmin();}
function discardAreaChanges(){if(candidates.length&&!confirm('Clear your unsaved road drafts and alignment?'))return false;return closeDraftEditor();}
function clearHandles(){for(const h of handles)h.remove();handles=[];}
function lockPoints(){unlocked=false;clearHandles();if(panel()){if(raster&&geo.length===4)buildOverlay();controls();render();}}
// Keep the exact image pixel below the pointer stable, even when scrollbars appear.
function zoomImage(delta,anchor){
 if(!admin()||!raster||!Number.isFinite(delta))return;
 const box=$('map-import-image-scroll'),cv=$('map-import-canvas'),old=cv.getBoundingClientRect(),view=box.getBoundingClientRect();
 const x=anchor?.clientX??view.left+box.clientWidth/2,y=anchor?.clientY??view.top+box.clientHeight/2;
 const fx=old.width?Math.max(0,Math.min(1,(x-old.left)/old.width)):.5,fy=old.height?Math.max(0,Math.min(1,(y-old.top)/old.height)):.5;
 imageZoom=delta===0?1:Math.max(1,Math.min(6,imageZoom+delta));cv.style.width=imageZoom*100+'%';$('map-import-zoom-level').textContent=Math.round(imageZoom*100)+'%';
 if(delta===0){box.scrollLeft=0;box.scrollTop=0;}
 else{const now=cv.getBoundingClientRect();box.scrollLeft+=now.left+fx*now.width-x;box.scrollTop+=now.top+fy*now.height-y;}
 draw();
}
function wheelImage(e){
 if(!admin()||!raster||panel().hidden)return;
 e.preventDefault();e.stopPropagation?.();const raw=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?250:1);if(!Number.isFinite(raw)||raw===0)return;
 const factor=Math.exp(Math.max(-200,Math.min(200,raw))*.003);
 zoomImage(imageZoom*(factor-1),e);
}
function toggleImage(){if(!admin()||!raster)return;showImage=!showImage;controls();draw();}
function moveImagePoint(i,position){if(!admin()||!unlocked||busy||!raster||!Number.isInteger(i)||i<0||i>3)return false;
 try{const pixel=I.unprojectImage(points,geo)(position);if(!pixel.every(Number.isFinite)||pixel[0]<0||pixel[1]<0||pixel[0]>=raster.width||pixel[1]>=raster.height)throw Error('Keep the landmark on the uploaded image.');
 if(Math.hypot(pixel[0]-points[i][0],pixel[1]-points[i][1])<.05)return true;const next=points.map(q=>q.slice());next[i]=pixel;I.calibrate(next,geo);
 if(candidates.length&&!confirm('Changing an image landmark requires fresh detection. Clear the unsaved road drafts?'))return false;
 points=next;candidates=[];imagePaths=[];history=[];selected=0;buildOverlay();populate();status('Image landmark '+(i+1)+' corrected. Its live-map reference stays fixed. Lock points when aligned.');return true;
 }catch(e){status(e.message);return false;}}
function setAdjustSide(side){if(!admin()||!unlocked||!['image','map'].includes(side))return;adjustSide=side;installHandles();controls();render();status(side==='image'?'Drag blue points onto the correct features in the shadow image. Gold circles mark the fixed live-map locations.':'Drag gold points to the correct live-map locations.');}
function installHandles(){clearHandles();if(typeof mapboxgl==='undefined'||!mapboxgl.Marker)return;
 geo.forEach((p,i)=>{const element=document.createElement('div');element.className='map-import-anchor-handle'+(adjustSide==='image'?' image-side':'');element.textContent=String(i+1);element.title='Drag '+(adjustSide==='image'?'shadow image':'live map')+' landmark '+(i+1);const h=new mapboxgl.Marker({element,draggable:true,anchor:'center'}).setLngLat([p[1],p[0]]).addTo(map);h.on('dragend',()=>{const q=h.getLngLat();if(adjustSide==='image'){moveImagePoint(i,[q.lat,q.lng]);h.setLngLat([geo[i][1],geo[i][0]]);}else if(!movePoint(i,[q.lat,q.lng]))h.setLngLat([geo[i][1],geo[i][0]]);});handles.push(h);});}
function unlockPoints(){if(!active()||busy||!closeDraftEditor())return;unlocked=true;adjustSide='image';buildOverlay();setAdjustSide('image');}
function movePoint(i,p){if(!admin()||!unlocked||busy||!Number.isInteger(i)||i<0||i>3)return false;
 const next=geo.map(q=>q.slice());next[i]=p;
 try{I.calibrate(points,next);const convert=I.realign(geo,next);const shifted=candidates.map(d=>{const pts=I.transform(d.points,convert,C,true);if(!pts||!pts.every(q=>I.withinGeo(q,next)))throw Error('Move would place a draft outside the area.');return {...d,points:pts,circles:d.circles?.map(convert)??null,ready:false};});
 geo=next;candidates=shifted;history=[];buildOverlay();populate();status('Alignment adjusted. Review moved roads again; previous erase undo history was cleared.');return true;
 }catch(e){status(e.message);return false;}}
function togglePoints(){if(!active()||busy)return;if(unlocked){lockPoints();status('Alignment locked. Select Detect road previews when ready.');return;}unlockPoints();}
function controls(){const n=geo.length;panel().dataset.area=String(n===4);$('map-import-progress').textContent=n+' / 4 pairs matched';$('map-import-lock').disabled=busy||n!==4;$('map-import-lock').textContent=unlocked?'Lock points':'Unlock points';panel().dataset.unlocked=String(unlocked);$('map-import-adjust-tools').hidden=!unlocked;$('map-import-side-image').setAttribute?.('aria-pressed',String(adjustSide==='image'));$('map-import-side-map').setAttribute?.('aria-pressed',String(adjustSide==='map'));$('map-import-image-view').hidden=!raster||(n===4&&!showImage);$('map-import-show-image').hidden=n!==4;$('map-import-show-image').textContent=showImage?'Hide uploaded image':'Show uploaded image';publishAvailability();$('map-import-detect').disabled=busy||unlocked||!raster||n!==4||waiting>=0;$('map-import-undo').disabled=busy||unlocked||(!n&&waiting<0);$('map-import-reset').disabled=busy||unlocked||!raster;$('map-import-canvas').style.cursor=n===4?'default':'crosshair';$('map-import-overlay-controls').hidden=n!==4;}
function invalidate(){candidates=[];imagePaths=[];selected=0;history=[];overlay=null;$('map-import-results').hidden=true;controls();render();draw();}
function instruction(){const n=geo.length;status(n===4?'Four pairs matched. Adjust the shadow image, then lock before detecting roads.':'Click landmark '+(n+1)+' on the uploaded image. Use outer corners in order around the area.');}
async function load(file){if(!admin()||busy||unlocked)return;const f=file||$('map-import-file').files[0];if(!f)return;
 if(!$('map-import-rights').checked){status('Confirm digitization rights before opening an image.');$('map-import-file').value='';return;}
 if(f.size>20*1024*1024||!['image/png','image/jpeg','image/webp'].includes(f.type)){status('Choose PNG, JPG or WebP up to 20 MB.');return;}
 if(!discardAreaChanges())return;$('map-import-filename').textContent=f.name||'Map image';const v=++loadVersion,url=URL.createObjectURL(f);raster=null;points=[];geo=[];waiting=-1;showImage=false;imageZoom=1;$('map-import-canvas').style.width='100%';$('map-import-zoom-level').textContent='100%';setPicking(false);$('map-import-canvas').hidden=true;invalidate();status('Opening image...');
 try{const img=new Image();img.src=url;await img.decode();if(v!==loadVersion||!admin()||panel().hidden)return;const canvas=$('map-import-canvas'),s=Math.min(1,2400/Math.max(img.width,img.height));canvas.width=Math.max(1,Math.round(img.width*s));canvas.height=Math.max(1,Math.round(img.height*s));const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,0,0,canvas.width,canvas.height);raster=ctx.getImageData(0,0,canvas.width,canvas.height);$('map-import-image-scroll').style.aspectRatio=canvas.width+' / '+canvas.height;canvas.hidden=false;invalidate();instruction();}catch(e){if(v===loadVersion)status('Could not open the image.');}finally{URL.revokeObjectURL(url);}}
function drop(e){e.preventDefault();$('map-import-drop').classList.remove('is-dragover');if(e.dataTransfer?.files[0])load(e.dataTransfer.files[0]);}
function draw(){if(!raster)return;const cv=$('map-import-canvas'),ctx=cv.getContext('2d'),scale=Math.max(.35,Math.min(10,cv.width/(cv.getBoundingClientRect().width||420)));ctx.putImageData(raster,0,0);
 function line(p,color,width,closed=false){if(p.length<2)return;ctx.beginPath();ctx.moveTo(...p[0]);for(const q of p.slice(1))ctx.lineTo(...q);if(closed)ctx.closePath();ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();}
 line(points,'#e0a400',2*scale,points.length===4);
 for(const p of imagePaths)line(p,'#ffc400',2.5*scale);
 for(const [i,p] of points.entries()){ctx.fillStyle='#efb52a';ctx.beginPath();ctx.arc(p[0],p[1],6*scale,0,Math.PI*2);ctx.fill();ctx.fillStyle='#111';ctx.font='bold '+(13*scale)+'px sans-serif';ctx.fillText(String(i+1),p[0]+8*scale,p[1]-5*scale);}
}
function clickImage(e){if(!admin()||!raster||busy||waiting>=0||geo.length===4)return;const cv=$('map-import-canvas'),b=cv.getBoundingClientRect();if(!b.width||!b.height)return;const p=[Math.max(0,Math.min(cv.width-1,(e.clientX-b.left)*cv.width/b.width)),Math.max(0,Math.min(cv.height-1,(e.clientY-b.top)*cv.height/b.height))];
 if(points.some(q=>Math.hypot(q[0]-p[0],q[1]-p[1])<12)){status('Choose a different landmark, farther from existing points.');return;}
 if(points.length===3){try{I.quad([...points,p]);}catch(e){status(e.message);return;}}
 waiting=geo.length;points[waiting]=p;invalidate();setPicking(true);status('Now click the same landmark '+(waiting+1)+' on the live map.');}
function handleMapClick(e){if(!admin()||panel().hidden)return false;if(unlocked)return true;if(waiting<0){
 if(!active()||busy||!candidates.length||PujaRoadMapper.canPickDraft?.()===false||!map?.getLayer('puja-map-import')||!map.queryRenderedFeatures||!e.point)return false;
 const q=e.point,hit=map.queryRenderedFeatures([[q.x-6,q.y-6],[q.x+6,q.y+6]],{layers:['puja-map-import']}).find(f=>f.properties?.kind==='road');
 if(!hit)return false;const i=candidates.findIndex(d=>d.id===hit.properties.id);if(i>=0){const old=selected;selected=i;if(editSelected()===false)selected=old;populate();return true;}return false;
 }const p=[e.lngLat.lat,e.lngLat.lng];if(geo.some(q=>C.distance(q,p)<2)){status('Choose a different matching point on the live map.');return true;}
 if(waiting===3){try{I.calibrate(points,[...geo,p]);}catch(e){status(e.message+' Try another map point, or cancel and undo.');return true;}}
 geo.push(p);waiting=-1;setPicking(false);controls();render();draw();instruction();if(geo.length===4)unlockPoints();return true;}
function cancelPick(){if(waiting>=0)points=points.slice(0,geo.length);waiting=-1;setPicking(false);invalidate();instruction();}
function undo(){if(busy||unlocked||!discardAreaChanges())return;if(waiting>=0){cancelPick();return;}if(geo.length){geo.pop();points.pop();}invalidate();instruction();}
function reset(){if(busy||unlocked||!discardAreaChanges())return;waiting=-1;points=[];geo=[];setPicking(false);invalidate();instruction();}
async function detect(){if(!admin()||busy)return;if(unlocked){status('Lock the adjusted landmarks before detecting roads.');return;}if(!raster||geo.length!==4||!$('map-import-rights').checked){status('Upload a permitted image and match all four landmarks first.');return;}
 if(candidates.length&&!confirm('Replace the current draft roads with a fresh detection?'))return;if(!closeDraftEditor())return;const v=loadVersion;busy=true;controls();status('Detecting roads inside the four corners...');await new Promise(r=>setTimeout(r,35));
 try{if(v!==loadVersion||!admin()||panel().hidden)return;const convert=I.calibrate(points,geo),paths=I.detectFull(raster.data,raster.width,raster.height,points,true);candidates=[];imagePaths=[];history=[];for(const p of paths){const line=I.transform(p,convert,C,true);if(line){candidates.push(makeDraft(line));imagePaths.push(p);}}selected=0;populate();status(candidates.length?candidates.length+' road sections detected in yellow. Select any road to review, or remove unwanted sections.':'No usable paths found in this area. Try a sharper flat map, a larger area or more widely spaced landmarks.');}catch(e){invalidate();status(e.message||'Road detection failed.');}finally{busy=false;controls();publishAvailability();}}
function publishAvailability(){const ready=candidates.filter(d=>d.ready).length;$('map-import-save').disabled=busy||unlocked||!candidates.length||candidates.length>240||ready!==candidates.length;$('map-import-save-one').disabled=busy||unlocked||!currentDraft()?.ready;$('map-import-candidate').disabled=busy||unlocked;$('map-import-edit').disabled=busy||unlocked;$('map-import-remove').disabled=busy||unlocked;$('map-import-ready').textContent=ready+' / '+candidates.length+' roads reviewed';$('map-import-area-undo').disabled=busy||unlocked||!history.length;}
function populate(){const sel=$('map-import-candidate');sel.replaceChildren();for(const [i,d] of candidates.entries())sel.add(new Option(d.name+' · '+Math.round(C.length(d.points))+' m'+(d.ready?' ✓':''),i));sel.value=String(selected);$('map-import-results').hidden=!candidates.length;publishAvailability();render();draw();}
function select(){const old=selected;selected=Number($('map-import-candidate').value);if(editSelected()===false)selected=old;populate();}
function render(){if(typeof map==='undefined'||!map)return;const id='puja-map-import';if(!map.isStyleLoaded()&&!map.getSource(id)){if(!renderPending&&typeof map.once==='function'){renderPending=true;map.once('idle',()=>{renderPending=false;render();});}return;}
 const features=[],visible=admin()&&panel()&&!panel().hidden,coords=geo.map(q=>[q[1],q[0]]);
 if(visible){for(const [i,d] of candidates.entries())if(PujaRoadMapper.activeDraftId?.()!==d.id)features.push({type:'Feature',geometry:{type:'LineString',coordinates:d.points.map(q=>[q[1],q[0]])},properties:{kind:'road',id:d.id,selected:i===selected,ready:d.ready}});
 if(coords.length>1)features.push({type:'Feature',geometry:{type:'LineString',coordinates:coords.length===4?[...coords,coords[0]]:coords},properties:{kind:'boundary'}});
 if(!unlocked||adjustSide==='image')coords.forEach((p,i)=>features.push({type:'Feature',geometry:{type:'Point',coordinates:p},properties:{kind:'anchor',number:String(i+1)}}));}
 const data={type:'FeatureCollection',features};try{
 renderOverlay(visible);
 if(map.getSource(id))map.getSource(id).setData(data);else map.addSource(id,{type:'geojson',data});
 if(!map.getLayer(id+'-outline'))map.addLayer({id:id+'-outline',type:'line',source:id,filter:['==',['get','kind'],'road'],layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#725416','line-width':['case',['get','selected'],8,6],'line-opacity':.8}});
 if(!map.getLayer(id))map.addLayer({id,type:'line',source:id,filter:['==',['get','kind'],'road'],layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':['case',['get','selected'],'#ffdd35','#ffc400'],'line-width':['case',['get','selected'],6,4],'line-opacity':.95}});
 if(!map.getLayer(id+'-boundary'))map.addLayer({id:id+'-boundary',type:'line',source:id,filter:['==',['get','kind'],'boundary'],paint:{'line-color':'#d69a19','line-width':2,'line-dasharray':[2,2]}});
 if(!map.getLayer(id+'-anchors'))map.addLayer({id:id+'-anchors',type:'circle',source:id,filter:['==',['get','kind'],'anchor'],paint:{'circle-radius':9,'circle-color':'#f3ac07','circle-stroke-color':'#fff','circle-stroke-width':2}});
 if(!map.getLayer(id+'-labels'))map.addLayer({id:id+'-labels',type:'symbol',source:id,filter:['==',['get','kind'],'anchor'],layout:{'text-field':['get','number'],'text-size':12,'text-allow-overlap':true,'text-ignore-placement':true},paint:{'text-color':'#171717'}});
 }catch(e){console.warn('Image road preview:',e);if(!renderPending&&typeof map.once==='function'){renderPending=true;map.once('idle',()=>{renderPending=false;render();});}}}
function buildOverlay(){if(!raster||geo.length!==4)return;try{const r=I.rectify(raster.data,raster.width,raster.height,points,geo,unlocked),cv=document.createElement('canvas');cv.width=r.width;cv.height=r.height;const ctx=cv.getContext('2d'),im=ctx.createImageData(r.width,r.height);im.data.set(r.data);ctx.putImageData(im,0,0);overlay={url:cv.toDataURL('image/png'),coordinates:r.coordinates};}catch(e){console.warn('Overlay creation failed:',e);status('Could not create overlay: '+e.message);}}
function renderOverlay(visible){if(!map?.getSource)return;const id='puja-map-image-overlay',source=map.getSource(id);if(!visible||!overlay){if(map.getLayer(id))map.removeLayer?.(id);if(source)map.removeSource?.(id);return;}
 if(source){if(overlaySource!==source||renderedOverlay!==overlay){source.updateImage?.(overlay);overlaySource=source;renderedOverlay=overlay;}}else{map.addSource(id,{type:'image',url:overlay.url,coordinates:overlay.coordinates});overlaySource=map.getSource(id);renderedOverlay=overlay;}
 if(!map.getLayer(id))map.addLayer({id,type:'raster',source:id,paint:{'raster-opacity':Number($('map-import-opacity').value||40)/100,'raster-fade-duration':0}},map.getLayer('puja-road-edit-casing')?'puja-road-edit-casing':map.getLayer('puja-map-import-outline')?'puja-map-import-outline':undefined);
 else map.setPaintProperty?.(id,'raster-opacity',Number($('map-import-opacity').value||40)/100);
}
function discard(){if(busy||unlocked||!currentDraft()||!closeDraftEditor())return;eraseDraft(currentDraft().id,[]);}
async function save(e,one=false){e?.preventDefault();if(!active()||busy||unlocked||!requirePujaAdmin()||!$('map-import-rights').checked)return;if(PujaRoadMapper.hasDraftEdit?.())return status('Save or close the selected road editor first.');
 const chosen=one?[currentDraft()].filter(Boolean):candidates.slice();const source=$('map-import-source').value.trim();if(chosen.length>240)return status('Save smaller areas: at most 240 sections at a time.');if(!source||source.length>240||!chosen.length||chosen.some(d=>!d.ready||!C.validTrace(d.points)||!Object.hasOwn(C.CATEGORIES,d.category)||!C.COLORS.includes(d.color)))return status('Review the road(s) to publish and enter the actual map source/license before saving.');
 if(!confirm('Publish '+chosen.length+' reviewed road sections? Existing roads are unchanged; new roads remain unverified until separately checked.'))return;
 busy=true;controls();publishAvailability();try{const f=backend.f,rows=chosen.map(d=>({d,id:d.publicationId||(d.publicationId=crypto.randomUUID())}));for(const r of rows)r.ref=f.doc(backend.pandal,'community_roads',r.id);
 await f.runTransaction(backend.pandal,async tx=>{const snapshots=await Promise.all(rows.map(r=>tx.get(r.ref)));if(!admin())throw Error('Administrator access ended.');if(snapshots.some(s=>s.exists()))throw Error('Please retry.');for(const {d,id,ref} of rows){const data={name:d.name,category:d.category,color:d.color,direction:d.direction,width:d.width,geometry:C.encode(d.points),startCell:C.cellId(d.points[0]),endCell:C.cellId(d.points.at(-1)),recordingId:id,verified:false,createdAt:f.serverTimestamp(),joinNearby:false,importSource:source};if(d.circles!==null)data.turnMarkers=C.encode(d.circles);tx.set(ref,data);}});
 if(admin()&&!panel().hidden){const ids=new Set(chosen.map(d=>d.id));candidates=candidates.filter(d=>!ids.has(d.id));imagePaths=[];history=[];selected=Math.min(selected,Math.max(0,candidates.length-1));if(!candidates.length){overlay=null;geo=[];points=[];}populate();controls();status(rows.length+' road(s) published for all users. '+candidates.length+' drafts remain. Verify actual access before routing.');}}
 catch(e){status('Area not published: '+(typeof readablePujaError==='function'?readablePujaError(e):e.message));}finally{busy=false;controls();publishAvailability();}}
window.PujaMapImport={open,close,syncAuth,load,clickImage,handleMapClick,cancelPick,undo,reset,detect,select,discard,render,save,active,editSelected,stageDraft,eraseDraft,draftLines,undoArea,currentDraft,addDraft,togglePoints,movePoint,moveImagePoint,setAdjustSide,zoomImage,wheelImage,toggleImage,drop,saveOne:()=>save(null,true)};
$('map-import-image-scroll')?.addEventListener?.('wheel',wheelImage,{passive:false});
syncAuth();
})();
