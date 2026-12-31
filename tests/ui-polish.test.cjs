const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const html=read('index.html'),js=read('app.js'),css=read('ui-polish.css');
test('toolbar has independent native buttons, one event handler each, and no duplicate JS binding',()=>{
 for(const id of ['capsule-audio-btn','capsule-arrow-btn']) assert.match(html,new RegExp('<button[^>]*id="'+id+'"[^>]*onclick='));
 assert.doesNotMatch(js,/capsuleEl\.addEventListener|arrowBtn\.addEventListener/);
 assert.match(js,/arrow\.setAttribute\('aria-expanded','true'\)/);
 assert.match(js,/arrow\.setAttribute\('aria-expanded','false'\)/);
 assert.doesNotMatch(js,/soundIcon\.textContent/);
});
test('location button and date-independent itinerary icon are present',()=>{
 assert.match(html,/title="Pin the Location"/);
 assert.match(html,/data-tab="itinerary"[^>]*>\s*<span class="nav-icon nav-icon-illustrated"><svg/);
 assert.match(html,/class="pin-form-actions"/);
 assert.match(html,/type="submit" id="btn-save-pin-spot"/);
 assert.match(css,/\.btn-festive\s*\{[^}]*background:/);
 assert.match(css,/\.btn-secondary\s*\{[^}]*background:/);
});
test('portrait artwork exists and hidden screens remain unaffected',()=>{
 assert.match(css,/orientation:portrait/);
 assert.match(css,/landing-mobile-immersive\.webp[^}]*cover/);
 const img=fs.readFileSync(path.join(__dirname,'../assets/landing-mobile-immersive.webp'));
 assert.equal(img.subarray(0,4).toString(),'RIFF');assert.equal(img.subarray(8,12).toString(),'WEBP');
 assert.doesNotMatch(css,/#puja-landing\.puja-landing-bloom\s*\{[^}]*display:/);
});
test('mobile frames use a responsive grid and nested portrait sizes',()=>{
 assert.match(css,/#profile-frame-options,#profile-avatar-options\s*\{[^}]*repeat\(3,minmax\(0,1fr\)\)/);
 assert.match(css,/\.puja-avatar-ring \.puja-frame-image\s*\{[^}]*width:100%!important/);
});
test('pin cancellation is blocked during a save and clears the temporary pin afterwards',()=>{
 const source=js.slice(js.indexOf('function closeAddModal('),js.indexOf('async function submitNewPandal('));
 let removed=0,closed=0;const save={disabled:true},modal={classList:{remove(){closed++}}};
 const context=vm.createContext({document:{getElementById:id=>id==='btn-save-pin-spot'?save:modal},tempPinMarker:{remove(){removed++}},manualPinLocation:{lat:1,lng:2}});
 vm.runInContext(source+'\ncloseAddModal()',context);assert.equal(removed,0);assert.equal(closed,0);
 vm.runInContext('closeAddModal(true)',context);assert.equal(removed,1);assert.equal(closed,1);assert.equal(context.manualPinLocation,null);
});
test('volume slider supports zero',()=>{
 const source=js.slice(js.indexOf('function setDhakVolume('),js.indexOf('function updateDhakUI('));
 const audio={volume:1};const ctx=vm.createContext({getDhakAudio:()=>audio});
 vm.runInContext(source+'\nsetDhakVolume("0")',ctx);assert.equal(audio.volume,0);
});


test('toolbox uses a flowing row-major layout with road mapper and editor side by side',()=>{
 const grid=html.slice(html.indexOf('<div class="toolbox-grid">'),html.indexOf('<!-- Credits Section -->'));
 assert.doesNotMatch(grid,/class="toolbox-col"/);const tiles=[...grid.matchAll(/<button\b[\s\S]*?<\/button>/g)].map(x=>x[0]);
 assert.equal(tiles.length,18);assert.match(tiles[0],/PujaRoadMapper.open\(\)/);assert.match(tiles[1],/id="btn-admin-roads" hidden/);
 assert.match(css,/#toolbox-window \.toolbox-grid \{grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
});
