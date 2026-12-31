// Local map utilities: no coordinates or measurements are sent to storage.
(function(root){
'use strict';
const C=root.PujaRoadCore,$=id=>document.getElementById(id);
let map=null,anchor=null,path=[],mode='idle';
const normalize=p=>[p.lat,((p.lng+180)%360+360)%360-180];
const format=p=>p.map(n=>n.toFixed(7)).join(', ');
const distanceText=n=>n>=1000?(n/1000).toFixed(3)+' km':n.toFixed(n<10?2:1)+' m';
function render(){
 if(!map||!map.isStyleLoaded())return;
 const id='puja-map-measure',features=path.map((p,i)=>({type:'Feature',geometry:{type:'Point',coordinates:[p[1],p[0]]},properties:{kind:'point',number:String(i+1)}}));
 if(path.length>1)features.push({type:'Feature',geometry:{type:'LineString',coordinates:path.map(p=>[p[1],p[0]])},properties:{kind:'line'}});
 const data={type:'FeatureCollection',features};
 if(map.getSource(id))map.getSource(id).setData(data);else map.addSource(id,{type:'geojson',data});
 if(!map.getLayer(id+'-line'))map.addLayer({id:id+'-line',type:'line',source:id,filter:['==',['get','kind'],'line'],layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#713bb7','line-width':4,'line-dasharray':[2,1]}});
 if(!map.getLayer(id+'-point'))map.addLayer({id:id+'-point',type:'circle',source:id,filter:['==',['get','kind'],'point'],paint:{'circle-color':'#713bb7','circle-radius':6,'circle-stroke-color':'#fff','circle-stroke-width':2}});
}
function update(){const panel=$('map-measure-panel');panel.hidden=mode==='idle';$('map-measure-total').textContent=distanceText(C.length(path));$('map-measure-count').textContent=mode==='locate'?'Tap the map to inspect coordinates.':'Tap another point to extend the measured line. '+path.length+' point(s).';$('map-measure-undo').disabled=!path.length;render();}
function closeMenu(){$('map-context-menu').hidden=true;}
function showMenu(p,clientX,clientY,screenPoint){
 if(!C.valid(p))return;anchor=p;
 $('map-context-coords').value=format(p);$('map-context-feedback').textContent='';
 let scale='';if(screenPoint&&map?.unproject){const q=normalize(map.unproject([screenPoint.x+50,screenPoint.y]));if(C.valid(q))scale='Approx. '+(C.distance(p,q)/50).toFixed(3)+' m / screen pixel';}
 $('map-context-scale').textContent=scale;
 const menu=$('map-context-menu');menu.hidden=false;menu.style.left=Math.max(8,Math.min(clientX,(root.innerWidth||800)-menu.offsetWidth-8))+'px';menu.style.top=Math.max(8,Math.min(clientY,(root.innerHeight||600)-menu.offsetHeight-8))+'px';
}
function context(e){e.preventDefault?.();e.originalEvent?.preventDefault?.();const b=map.getContainer().getBoundingClientRect();showMenu(normalize(e.lngLat),e.originalEvent?.clientX??b.left+e.point.x,e.originalEvent?.clientY??b.top+e.point.y,e.point);}
function suspendEdit(){root.PujaRoadMapper?.stopAreaMode?.();root.PujaRoadMapper?.setEditMode?.('pan');}
function start(){if(!anchor||!map)return;suspendEdit();path=[anchor.slice()];mode='measure';closeMenu();update();}
function locate(){if(!map)return;suspendEdit();closeMenu();path=[];mode='locate';update();}
function handleMapClick(e){if(!map)return false;if(mode==='locate'){mode='idle';update();context(e);return true;}if(mode==='measure'){closeMenu();const p=normalize(e.lngLat);if(C.valid(p)&&(!path.length||C.distance(p,path.at(-1))>.001))path.push(p);update();return true;}if(!$('map-context-menu').hidden){closeMenu();return true;}return false;}
function undo(){if(mode==='measure'){path.pop();update();}}
function clear(){path=[];mode='idle';closeMenu();update();}
async function copy(){if(!anchor)return;const value=format(anchor);try{if(!navigator.clipboard?.writeText)throw Error();await navigator.clipboard.writeText(value);$('map-context-feedback').textContent='Coordinates copied.';}catch{const input=$('map-context-coords');input.focus();input.select();$('map-context-feedback').textContent='Press Ctrl+C or use Copy on your device.';}}
function attach(instance){if(map===instance)return;map=instance;map.on('contextmenu',context);map.on('style.load',render);map.on('move',closeMenu);document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(!$('map-context-menu').hidden)closeMenu();else if(mode!=='idle')clear();}});}
root.PujaMapMeasure={attach,handleMapClick,context,start,locate,undo,clear,copy,closeMenu,format,distanceText};
})(globalThis);
