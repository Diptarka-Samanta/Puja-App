(function(){
'use strict';
const $=id=>document.getElementById(id),C=PujaRoadCore,I=PujaRoadImageCore;
let raster=null,points=[],geo=[],waiting=-1,candidates=[],imagePaths=[],selected=0,busy=false,loadVersion=0,renderPending=false;
const admin=()=>typeof currentAuth!=='undefined'&&currentAuth.role==='admin'&&backend?.auth.currentUser?.emailVerified&&(typeof isPujaAdminEmail!=='function'||isPujaAdminEmail(backend.auth.currentUser));
const panel=()=>$('map-import-panel'),status=s=>$('map-import-status').textContent=s;
function setPicking(value){panel().dataset.picking=String(value);document.body.classList.toggle('map-import-picking',value);}
function syncAuth(){const tile=$('btn-map-import');if(tile)tile.hidden=!admin();if(!admin()&&panel()&&!panel().hidden)close(true);}
function close(force=false){if(busy&&!force)return false;if(!panel())return true;loadVersion++;panel().hidden=true;setPicking(false);waiting=-1;raster=null;points=[];geo=[];candidates=[];imagePaths=[];selected=0;$('map-import-file').value='';$('map-import-rights').checked=false;$('map-import-source').value='';$('map-import-results').hidden=true;$('map-import-canvas').hidden=true;controls();render();return true;}
function open(){if(!admin()||!requirePujaAdmin()||busy)return;if(!PujaRoadMapper.closeAdmin())return;PujaRoadMapper.close();if(!$('road-mapper-panel').hidden)return;PujaRoadMapper.closeReport();closeToolboxWindow();switchTab('map');panel().hidden=false;
 const cat=$('map-import-category'),col=$('map-import-color');if(!cat.options.length){cat.add(new Option('Choose actual road access',''));for(const [k,v] of Object.entries(C.CATEGORIES))cat.add(new Option(v.label,k));for(const [i,v] of C.COLORS.entries())col.add(new Option(C.COLOR_NAMES[i],v));}
 controls();status(raster?'Continue matching your landmarks.':'Upload a map you have permission to digitize.');}
function controls(){const n=geo.length;$('map-import-progress').textContent=n+' / 4 pairs matched';$('map-import-detect').disabled=busy||!raster||n!==4||waiting>=0;$('map-import-undo').disabled=busy||(!n&&waiting<0);$('map-import-reset').disabled=busy||!raster;$('map-import-canvas').style.cursor=n===4?'default':'crosshair';}
function invalidate(){candidates=[];imagePaths=[];selected=0;$('map-import-results').hidden=true;controls();render();draw();}
function instruction(){const n=geo.length;status(n===4?'Four pairs matched. Select Detect road previews.':'Click landmark '+(n+1)+' on the uploaded image. Use outer corners in order around the area.');}
async function load(){if(!admin()||busy)return;const f=$('map-import-file').files[0];if(!f)return;
 if(!$('map-import-rights').checked){status('Confirm digitization rights before opening an image.');$('map-import-file').value='';return;}
 if(f.size>20*1024*1024||!['image/png','image/jpeg','image/webp'].includes(f.type)){status('Choose PNG, JPG or WebP up to 20 MB.');return;}
 const v=++loadVersion,url=URL.createObjectURL(f);raster=null;points=[];geo=[];waiting=-1;setPicking(false);$('map-import-canvas').hidden=true;invalidate();status('Opening image...');
 try{const img=new Image();img.src=url;await img.decode();if(v!==loadVersion||!admin()||panel().hidden)return;const canvas=$('map-import-canvas'),s=Math.min(1,1100/Math.max(img.width,img.height));canvas.width=Math.max(1,Math.round(img.width*s));canvas.height=Math.max(1,Math.round(img.height*s));const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,0,0,canvas.width,canvas.height);raster=ctx.getImageData(0,0,canvas.width,canvas.height);canvas.hidden=false;invalidate();instruction();}catch(e){if(v===loadVersion)status('Could not open the image.');}finally{URL.revokeObjectURL(url);}}
function draw(){if(!raster)return;const ctx=$('map-import-canvas').getContext('2d');ctx.putImageData(raster,0,0);
 function line(p,color,width,closed=false){if(p.length<2)return;ctx.beginPath();ctx.moveTo(...p[0]);for(const q of p.slice(1))ctx.lineTo(...q);if(closed)ctx.closePath();ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();}
 line(points,'#e0a400',2,points.length===4);
 for(const [i,p] of imagePaths.entries())line(p,i===selected?'#f3ac07':'#009b94',i===selected?4:2.5);
 for(const [i,p] of points.entries()){ctx.fillStyle='#efb52a';ctx.beginPath();ctx.arc(p[0],p[1],7,0,Math.PI*2);ctx.fill();ctx.fillStyle='#111';ctx.font='bold 13px sans-serif';ctx.fillText(String(i+1),p[0]+9,p[1]-6);}
}
function clickImage(e){if(!admin()||!raster||busy||waiting>=0||geo.length===4)return;const cv=$('map-import-canvas'),b=cv.getBoundingClientRect();if(!b.width||!b.height)return;const p=[Math.max(0,Math.min(cv.width-1,(e.clientX-b.left)*cv.width/b.width)),Math.max(0,Math.min(cv.height-1,(e.clientY-b.top)*cv.height/b.height))];
 if(points.some(q=>Math.hypot(q[0]-p[0],q[1]-p[1])<12)){status('Choose a different landmark, farther from existing points.');return;}
 if(points.length===3){try{I.quad([...points,p]);}catch(e){status(e.message);return;}}
 waiting=geo.length;points[waiting]=p;invalidate();setPicking(true);status('Now click the same landmark '+(waiting+1)+' on the live map.');}
function handleMapClick(e){if(!admin()||panel().hidden||waiting<0)return false;const p=[e.lngLat.lat,e.lngLat.lng];if(geo.some(q=>C.distance(q,p)<2)){status('Choose a different matching point on the live map.');return true;}
 if(waiting===3){try{I.calibrate(points,[...geo,p]);}catch(e){status(e.message+' Try another map point, or cancel and undo.');return true;}}
 geo.push(p);waiting=-1;setPicking(false);controls();render();draw();instruction();return true;}
function cancelPick(){if(waiting>=0)points=points.slice(0,geo.length);waiting=-1;setPicking(false);invalidate();instruction();}
function undo(){if(busy)return;if(waiting>=0){cancelPick();return;}if(geo.length){geo.pop();points.pop();}invalidate();instruction();}
function reset(){if(busy)return;waiting=-1;points=[];geo=[];setPicking(false);invalidate();instruction();}
async function detect(){if(!admin()||busy||!raster||geo.length!==4||!$('map-import-rights').checked){status('Upload a permitted image and match all four landmarks first.');return;}
 const v=loadVersion;busy=true;controls();status('Detecting roads inside the four corners...');await new Promise(r=>setTimeout(r,35));
 try{if(v!==loadVersion||!admin()||panel().hidden)return;const convert=I.calibrate(points,geo),paths=I.detect(raster.data,raster.width,raster.height,points);candidates=[];imagePaths=[];for(const p of paths){const line=I.transform(p,convert,C,true);if(line){candidates.push(line);imagePaths.push(p);}}selected=0;populate();status(candidates.length?candidates.length+' road sections previewed. Compare the lines on both maps before publishing.':'No usable paths found in this area. Try a sharper flat map, a larger area or more widely spaced landmarks.');}catch(e){invalidate();status(e.message||'Road detection failed.');}finally{busy=false;controls();publishAvailability();}}
function publishAvailability(){const p=candidates[selected];$('map-import-save').disabled=busy||!p||!C.validTrace(p);$('map-import-save').title=p&&!C.validTrace(p)?'This section is preview only because it is shorter than 15 m or outside road storage limits.':'';}
function populate(){const sel=$('map-import-candidate');sel.replaceChildren();for(const [i,p] of candidates.entries())sel.add(new Option('Section '+(i+1)+' · '+Math.round(C.length(p))+' m',i));sel.value=String(selected);$('map-import-results').hidden=!candidates.length;publishAvailability();render();draw();}
function select(){selected=Number($('map-import-candidate').value);publishAvailability();render();draw();}
function render(){if(typeof map==='undefined'||!map)return;const id='puja-map-import';if(!map.isStyleLoaded()&&!map.getSource(id)){if(!renderPending&&typeof map.once==='function'){renderPending=true;map.once('idle',()=>{renderPending=false;render();});}return;}
 const features=[],visible=admin()&&panel()&&!panel().hidden,coords=geo.map(q=>[q[1],q[0]]);
 if(visible){for(const [i,p] of candidates.entries())features.push({type:'Feature',geometry:{type:'LineString',coordinates:p.map(q=>[q[1],q[0]])},properties:{kind:'road',selected:i===selected}});
 if(coords.length>1)features.push({type:'Feature',geometry:{type:'LineString',coordinates:coords.length===4?[...coords,coords[0]]:coords},properties:{kind:'boundary'}});
 coords.forEach((p,i)=>features.push({type:'Feature',geometry:{type:'Point',coordinates:p},properties:{kind:'anchor',number:String(i+1)}}));}
 const data={type:'FeatureCollection',features};try{
 if(map.getSource(id))map.getSource(id).setData(data);else map.addSource(id,{type:'geojson',data});
 if(!map.getLayer(id))map.addLayer({id,type:'line',source:id,filter:['==',['get','kind'],'road'],layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':['case',['get','selected'],'#f3ac07','#009b94'],'line-width':['case',['get','selected'],6,4],'line-opacity':.95}});
 if(!map.getLayer(id+'-boundary'))map.addLayer({id:id+'-boundary',type:'line',source:id,filter:['==',['get','kind'],'boundary'],paint:{'line-color':'#d69a19','line-width':2,'line-dasharray':[2,2]}});
 if(!map.getLayer(id+'-anchors'))map.addLayer({id:id+'-anchors',type:'circle',source:id,filter:['==',['get','kind'],'anchor'],paint:{'circle-radius':9,'circle-color':'#f3ac07','circle-stroke-color':'#fff','circle-stroke-width':2}});
 if(!map.getLayer(id+'-labels'))map.addLayer({id:id+'-labels',type:'symbol',source:id,filter:['==',['get','kind'],'anchor'],layout:{'text-field':['get','number'],'text-size':12,'text-allow-overlap':true,'text-ignore-placement':true},paint:{'text-color':'#171717'}});
 }catch(e){console.warn('Image road preview:',e);if(!renderPending&&typeof map.once==='function'){renderPending=true;map.once('idle',()=>{renderPending=false;render();});}}}
function discard(){if(busy||!candidates.length)return;candidates.splice(selected,1);imagePaths.splice(selected,1);selected=Math.min(selected,Math.max(0,candidates.length-1));populate();status(candidates.length+' road previews remaining. Nothing removed from the database.');}
async function save(e){e.preventDefault();if(!admin()||busy||!requirePujaAdmin()||!$('map-import-rights').checked)return;const p=candidates[selected],source=$('map-import-source').value.trim(),name=$('map-import-name').value.trim(),category=$('map-import-category').value,color=$('map-import-color').value;if(!p||!C.validTrace(p)||!source||source.length>240||!name||name.length>80||!Object.hasOwn(C.CATEGORIES,category)||!C.COLORS.includes(color))return status('Check the road details and source/license.');if(!confirm('Publish only this selected road as unverified? Existing roads will not change.'))return;
 busy=true;controls();$('map-import-save').disabled=true;try{const f=backend.f,id=crypto.randomUUID(),ref=f.doc(backend.pandal,'community_roads',id),direction=$('map-import-direction').value;await f.runTransaction(backend.pandal,async tx=>{const old=await tx.get(ref);if(!admin())throw Error('Administrator access ended.');if(old.exists())throw Error('Please retry.');tx.set(ref,{name,category,color,direction,width:0,geometry:C.encode(p),startCell:C.cellId(p[0]),endCell:C.cellId(p.at(-1)),recordingId:id,verified:false,createdAt:f.serverTimestamp(),joinNearby:false,importSource:source});});if(admin()&&!panel().hidden){candidates.splice(selected,1);imagePaths.splice(selected,1);selected=0;populate();status('Road published unverified. Use Road Editor to review and verify it.');}}catch(e){status('Could not publish: '+(typeof readablePujaError==='function'?readablePujaError(e):e.message));}finally{busy=false;controls();publishAvailability();}}
window.PujaMapImport={open,close,syncAuth,load,clickImage,handleMapClick,cancelPick,undo,reset,detect,select,discard,render,save};
syncAuth();
})();
