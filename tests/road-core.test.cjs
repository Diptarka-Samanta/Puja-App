const test=require('node:test'),assert=require('node:assert/strict');
require('../road-core.js');
const R=globalThis.PujaRoadCore;
const p=(lat,lng)=>[lat,lng];
test('road encoding, GPS filtering, corners, and area neighbor keys',()=>{
 const points=[p(24,88),p(24,88.0001),p(24.0001,88.0001)];
 assert.deepEqual(R.decode(R.encode(points)),points);
 assert.equal(R.decode('999,88;24,88'),null);
 assert.equal(R.decode('24,88;'),null);
 assert.deepEqual(R.turns(points),[0,1,2]);
 assert.equal(R.GPSDecision(points[0],points[1],6,10),'accept');
 assert.equal(R.GPSDecision(points[0],points[0],5,1),'stationary');
 assert.equal(R.GPSDecision(points[0],points[1],50,10),'poor');
 assert.equal(R.GPSDecision(points[0],p(25,89),4,1),'gap');
 assert.equal(new Set(R.neighborhood(points[0])).size,9);
 assert.ok(R.neighborhood(points[0]).includes(R.cellId(points[0])));
 assert.ok(R.neighborhood(p(24.0008,88)).some(c=>R.neighborhood(points[0]).includes(c)));
});
const A=p(24,88),B=p(24,88.002),detour=[A,p(24.002,88),p(24.002,88.002),B],shortcut=[A,p(24,88.001),B];
test('verified shortcut is shorter and excluded from incompatible vehicle modes',()=>{
 const road={points:shortcut,category:'cycle',direction:'both',verified:true};
 for(const mode of ['walk','cycle']){
  const r=R.shortest(A,B,[detour],[road],mode);
  assert.ok(r);assert.ok(r.distanceMeters<R.length(detour));assert.deepEqual(r.coordinates,shortcut);
 }
 for(const mode of ['bike','auto','car','bus'])assert.equal(R.shortest(A,B,[detour],[road],mode),null);
 assert.equal(R.shortest(A,B,[detour],[{...road,verified:false}],'walk'),null);
});
test('one-way and disconnected roads are not used in the wrong direction',()=>{
 const road={points:shortcut,category:'auto',direction:'forward',verified:true};
 assert.ok(R.shortest(A,B,[],[road],'auto'));
 assert.equal(R.shortest(B,A,[],[road],'auto'),null);
 assert.equal(R.shortest(A,B,[],[{...road,points:[p(25,89),p(25,89.002)]}],'auto'),null);
});
test('connects endpoints to projected base segments, not arbitrary distant gaps',()=>{
 const road={points:[p(24.001,88),p(24.001,88.002)],category:'car',direction:'both',verified:true};
 const result=R.shortest(A,B,[detour],[road],'car');
 assert.ok(result);assert.ok(result.distanceMeters<R.length(detour));
 assert.ok(result.coordinates.some(x=>Math.abs(x[0]-24.001)<1e-6&&Math.abs(x[1]-88)<1e-6));
 const far={...road,points:[p(24.001,88.0006),p(24.001,88.0014)]};
 assert.equal(R.shortest(A,B,[detour],[far],'car'),null);
});
test('multiple connected recorded roads compose a route',()=>{
 const middle=p(24,88.001);
 const roads=[{points:[A,middle],category:'heavy',direction:'both',verified:true},{points:[middle,B],category:'heavy',direction:'both',verified:true}];
 assert.ok(R.shortest(A,B,[],roads,'bus'));
});
test('road security rules explicitly forbid normal-user edits and deletion',()=>{
 const rules=require('fs').readFileSync(require('path').join(__dirname,'../firestore.pandals.rules'),'utf8');
 assert.match(rules,/match \/community_roads\/\{id\} \{[\s\S]*?allow update: if admin\(\)[\s\S]*?allow delete: if admin\(\)/);
 assert.match(rules,/d\.verified == false/);assert.match(rules,/roadLeaseOwned\(d\.startCell, id\) && roadLeaseOwned\(d\.endCell, id\)/);
});
