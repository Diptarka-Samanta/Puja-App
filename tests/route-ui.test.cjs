const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const html=read('index.html'),css=read('ui-polish.css'),js=read('app.js');
test('route buttons, styling, cache versions and responsive grid are present',()=>{
 for(const id of ['loc-a-display','loc-b-display','matrix-loc-a-display'])assert.match(html,new RegExp('<button[^>]*id="'+id+'"[^>]*onclick='));
 assert.match(html,/id="route-find-label">Find Low-Traffic Routes &amp; Stops/);
 assert.match(html,/ui-polish\.css\?v=\d+/);
 assert.match(html,/app\.js\?v=\d+(?:\.\d+)?/);
 assert.match(css,/#view-finder \.btn-find-routes\s*\{width:100%/);
 assert.match(css,/#view-finder \.route-mode-chips\s*\{grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
 assert.match(js,/inputEl\.min = '0\.05';\s*inputEl\.max = '50';/);
});
function setup(fetch) {
 const button={disabled:false,attrs:{},setAttribute(k,v){this.attrs[k]=v}},label={textContent:''},toasts=[],routes=[];
 const ctx=vm.createContext({document:{querySelector:()=>button,getElementById:id=>id==='route-find-label'?label:null},getLocationFromState:which=>which==='A'?{lat:22,lng:88,name:'A'}:{lat:23,lng:89,name:'B'},currentFinderMode:'car',fetchMultiCorridorRoutes:fetch,routeLocations:{B:{id:'b'}},activeMultiRoutes:[],selectedRouteIndex:0,currentRouteNavDest:null,renderRouteStopages:()=>{},drawAllRoutesOnMap:r=>routes.push(r),showToast:s=>toasts.push(s),console:{warn(){}}});
 vm.runInContext(js.slice(js.indexOf('let finderRouteRequest ='),js.indexOf('function selectAlternativeRoute')),ctx);
 return {button,label,toasts,routes,run:()=>vm.runInContext('calculateAndDisplayMultiRoutes()',ctx)};
}
test('route request failure recovers enabled button and label',async()=>{
 const x=setup(async()=>{throw Error('offline')});await x.run();
 assert.equal(x.button.disabled,false);assert.equal(x.button.attrs['aria-busy'],'false');
 assert.match(x.label.textContent,/Find Low-Traffic/);assert.match(x.toasts.at(-1),/try again/);
});
test('empty route result also recovers button',async()=>{
 const x=setup(async()=>[]);await x.run();assert.equal(x.button.disabled,false);assert.equal(x.routes.length,0);
});
test('newest route search wins even if older response arrives late',async()=>{
 let responses=[];const x=setup(()=>new Promise(resolve=>responses.push(resolve)));
 const a=x.run(),b=x.run();assert.equal(x.button.disabled,true);
 responses[1]([{id:'new'}]);await b;responses[0]([{id:'old'}]);await a;
 assert.equal(x.routes.length,1);assert.equal(x.routes[0][0].id,'new');assert.equal(x.button.disabled,false);
});

