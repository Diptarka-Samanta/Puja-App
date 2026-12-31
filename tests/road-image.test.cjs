const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
require('../road-core.js');require('../road-image-core.js');
const C=global.PujaRoadCore,I=global.PujaRoadImageCore;
test('detects centerlines from a synthetic permitted raster and aligns by two landmarks',()=>{
 const w=100,h=100,d=new Uint8ClampedArray(w*h*4);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4,v=(x>=46&&x<=54&&y>=8&&y<=90)||(y>=45&&y<=53&&x>=8&&x<=90)?120:240;d.set([v,v,v,255],i);}
 const paths=I.detect(d,w,h,[120,120,120],15);assert.ok(paths.length>=3);
 const project=I.calibrate([[10,10],[90,10]],[[23.18,88.56],[23.18,88.561]]);
 assert.ok(C.distance(project([10,10]),[23.18,88.56])<.01);
 assert.ok(C.distance(project([90,10]),[23.18,88.561])<.01);
 assert.ok(paths.map(p=>I.transform(p,project,C)).some(Boolean));
 assert.throws(()=>I.calibrate([[10,10],[12,12]],[[23.18,88.56],[23.18,88.561]]));
 assert.throws(()=>I.detect(d,w,h,[240,240,240],15));
});
test('pencil preserves outside span and refuses to overwrite a protected junction',()=>{
 const p=[[23.18,88.56],[23.18,88.5602],[23.18,88.5604],[23.18,88.5606]],a=C.distance(p[0],p[1]),b=a+C.distance(p[1],p[2]);
 const q=C.replaceSection(p,a,b,[[23.180045,88.5603]],[]);
 assert.notDeepEqual(q,p);assert.deepEqual(q[0],p[0]);assert.deepEqual(q.at(-1),p.at(-1));assert.ok(q.some(x=>C.distance(x,p[1])<.01));assert.ok(q.some(x=>C.distance(x,p[2])<.01));
 assert.equal(C.replaceSection(p,a,b,[[23.180045,88.5603]],[a+(b-a)/2]),p);
});
test('image importer is explicit and admin-only, and new roads require review',()=>{
 const rules=fs.readFileSync('firestore.pandals.rules','utf8'),html=fs.readFileSync('index.html','utf8');
 assert.match(rules,/function validAdminImportedRoad\(id\)[\s\S]*?return admin\(\)/);
 assert.match(rules,/allow create: if validNewRoad\(id\) \|\| validAdminImportedRoad\(id\)/);
 assert.match(html,/id="btn-map-import" hidden/);assert.match(html,/id="map-import-rights" type="checkbox"/);
});
