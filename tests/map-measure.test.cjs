const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
require('../road-core.js');
test('right click coordinates, copy, measure multiple points, undo and clear locally',async()=>{
 const els=new Map(),events=new Map(),sources=new Map(),layers=new Map();let copied='',prevented=0;
 const el=id=>{if(!els.has(id))els.set(id,{hidden:true,style:{},offsetWidth:220,offsetHeight:140,focus(){},select(){}});return els.get(id);};
 const map={on:(e,cb)=>events.set(e,cb),isStyleLoaded:()=>true,getContainer:()=>({getBoundingClientRect:()=>({left:0,top:0})}),unproject:([x,y])=>({lat:23.18+y/1e6,lng:88.56+x/1e6}),getSource:id=>sources.get(id),addSource:(id,s)=>sources.set(id,{data:s.data,setData(v){this.data=v}}),getLayer:id=>layers.get(id),addLayer:l=>layers.set(l.id,l)};
 const env={PujaRoadCore:global.PujaRoadCore,document:{getElementById:el,addEventListener(){}},navigator:{clipboard:{writeText:async s=>{copied=s}}},innerWidth:500,innerHeight:400};vm.runInNewContext(fs.readFileSync('map-measure.js','utf8'),env);
 const M=env.PujaMapMeasure;M.attach(map);const event=(lat,lng)=>({lngLat:{lat,lng},point:{x:20,y:40},originalEvent:{clientX:20,clientY:40,preventDefault(){prevented++}}});
 events.get('contextmenu')(event(23.18,88.56));assert.equal(prevented,1);assert.equal(el('map-context-coords').value,'23.1800000, 88.5600000');assert.equal(el('map-context-menu').hidden,false);
 await M.copy();assert.equal(copied,'23.1800000, 88.5600000');M.start();assert.equal(M.handleMapClick(event(23.181,88.56)),true);assert.equal(el('map-measure-total').textContent,'111.2 m');
 assert.equal(M.handleMapClick(event(23.181,88.561)),true);assert.ok(parseFloat(el('map-measure-total').textContent)>200);assert.equal(sources.get('puja-map-measure').data.features.length,4);
 M.undo();assert.equal(el('map-measure-total').textContent,'111.2 m');M.clear();assert.equal(el('map-measure-panel').hidden,true);assert.equal(sources.get('puja-map-measure').data.features.length,0);assert.equal(M.handleMapClick(event(23.18,88.56)),false);
 M.locate();assert.equal(M.handleMapClick(event(23.18,88.56)),true);assert.equal(el('map-context-menu').hidden,false);
});
