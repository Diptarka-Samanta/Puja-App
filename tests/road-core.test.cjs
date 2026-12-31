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
 assert.match(rules,/match \/community_roads\/\{id\} \{[\s\S]*?allow update: if admin\(\)[\s\S]*?allow delete: if false/);
 assert.match(rules,/d\.verified == false/);assert.match(rules,/roadLeaseOwned\(d\.startCell, id\) && roadLeaseOwned\(d\.endCell, id\)/);
});


test('endpoint joining is bounded to 12 metres, does not mutate targets or raw trace, and joins a segment interior',()=>{
 const trace=[p(24,88),p(24,88.00015)];
 const target={id:'nearby',name:'Main Road',points:[p(24.00006,87.9999),p(24.00006,88.001)]};
 const raw=JSON.stringify(trace),original=JSON.stringify(target);
 const joined=R.joinEndpoints(trace,[target]);
 assert.equal(joined.joins.length,2);assert.ok(joined.joins.every(x=>x.meters<12));
 assert.equal(joined.points.length,4);assert.ok(Math.abs(joined.points[0][0]-24.00006)<1e-8);
 assert.equal(JSON.stringify(trace),raw);assert.equal(JSON.stringify(target),original);
 assert.equal(R.joinEndpoints(trace,[target],'nearby').joins.length,0);
 assert.equal(R.joinEndpoints(trace,[{points:[p(24.001,88),p(24.001,88.001)]}]).joins.length,0);
 assert.equal(R.joinEndpoints(trace,[{name:'Base street',points:target.points}]).joins.length,2);
});
test('local smoothing removes minor zigzags but preserves endpoints, protected junctions and big turns',()=>{
 const trace=[p(24,88),p(24.000025,88.00008),p(24,88.00016),p(24,88.00024),p(24.0002,88.00024),p(24.0004,88.00024)];
 const smoothed=R.smooth(trace,4);
 assert.ok(smoothed.length<trace.length);
 assert.deepEqual(smoothed[0],trace[0]);assert.deepEqual(smoothed.at(-1),trace.at(-1));
 assert.ok(smoothed.some(p=>p[0]===trace[3][0]&&p[1]===trace[3][1]));
 assert.ok(R.smooth(trace,4,[1]).some(p=>p[0]===trace[1][0]&&p[1]===trace[1][1]));
 assert.ok(R.validTrace(smoothed));
});
test('new unjoined roads do not route across a nearby gap; explicitly snapped endpoint joins community interior',()=>{
 const a=p(24,88),b=p(24,88.001),c=p(24.001,88.0005),gap=p(24.00007,88.0005),junction=p(24,88.0005);
 const main={id:'main',points:[a,p(24,88.00025),p(24,88.00075),b],verified:true,category:'car',direction:'both',joinNearby:false};
 const spur={id:'spur',points:[gap,p(24.00035,88.0005),p(24.00065,88.0005),c],verified:true,category:'car',direction:'both',joinNearby:false};
 assert.equal(R.shortest(a,c,[],[main,spur],'car'),null);
 const joined=R.joinEndpoints(spur.points,[main],spur.id);
 assert.equal(joined.joins.length,1);
 assert.ok(R.shortest(a,c,[],[main,{...spur,points:joined.points,joinNearby:true}],'car'));
 assert.equal(R.shortest(c,a,[],[main,{...spur,points:[junction,p(24.00035,88.0005),p(24.00065,88.0005),c],direction:'forward',joinNearby:true}],'car'),null);
});

test('drag produces a local gentle curve, preserves endpoints, and allows an endpoint move',()=>{
 const pts=Array.from({length:11},(_,i)=>[24,88+i*0.00005]);
 const anchor=R.length(pts)/2,drag=[24.00007,88.00025];
 const curved=R.reshape(pts,anchor,drag,'bend');
 assert.ok(curved.length>pts.length);
 assert.deepEqual(curved[0],pts[0]);assert.deepEqual(curved.at(-1),pts.at(-1));
 assert.ok(curved.some(p=>p[0]>24.00004));assert.ok(R.validTrace(curved));
 assert.deepEqual(R.reshape(pts,anchor,drag,'bend',[anchor]),pts);
 const end=R.reshape(curved,0,[24.00003,88.00055],'end');
 assert.deepEqual(end[0],pts[0]);assert.ok(R.distance(end.at(-1),[24.00003,88.00055])<0.12);
 assert.ok(R.validTrace(end));assert.equal(pts.length,11);
});
test('manual turn circles are cosmetic, editable and survive encoding',()=>{
 const points=[[24,88],[24,88.0002],[24,88.0004]];
 const add=R.toggleCircle(points,null,[24.00001,88.0002]);
 assert.ok(add.changed&&add.added);assert.equal(add.circles.length,1);
 assert.deepEqual(R.decodeCircles(R.encode(add.circles)),add.circles);
 const remove=R.toggleCircle(points,add.circles,[24,88.0002]);assert.ok(remove.changed&&!remove.added);assert.deepEqual(remove.circles,[]);
 assert.equal(R.toggleCircle(points,[],points[0]).changed,false);
 assert.deepEqual(R.decodeCircles(''),[]);assert.equal(R.decodeCircles('bad'),null);
});
