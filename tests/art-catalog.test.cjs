const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {stripTypeScriptTypes}=require('node:module');
require('../puja-art.js');
const {PujaArt}=globalThis;
const edge=fs.readFileSync('supabase/functions/puja-accounts/index.ts','utf8');
const policy=stripTypeScriptTypes(edge.slice(edge.indexOf('const LEGACY_AVATARS'),edge.indexOf('const REWARDS')));
const backend=vm.runInNewContext(policy+'\n({avatarRequiredXP, frameRequiredXP, publicFrame, googlePhoto, privateJpeg, publicAvatar})',{URL,atob});
test('194 unique avatars (50 PNG, 144 original), exact client/server unlock requirements',()=>{
  assert.equal(PujaArt.avatars.length,194);
  assert.equal(new Set(PujaArt.avatars.map(a=>a.id)).size,194);
  for(const a of PujaArt.avatars){assert.equal(backend.avatarRequiredXP(a.id),a.xp);if(a.src)assert.match(PujaArt.emblem(a.id),/<img/);else{assert.ok(PujaArt.keys.includes(a.motif));assert.match(PujaArt.emblem(a.id),/<svg/);}}
  assert.equal(backend.avatarRequiredXP('em:r:invalid'),null);
  assert.equal(backend.avatarRequiredXP('em:z:diya'),null);
});
test('all concrete place categories have valid artwork',()=>{
  const ids=[...Object.keys(PujaArt.existing).filter(id=>id!=='pandal'),...PujaArt.extras.map(x=>x[0])];
  assert.ok(ids.length>=107);assert.equal(new Set(ids).size,ids.length);
  for(const id of ids){assert.ok(PujaArt.keys.includes(PujaArt.markerValue(id).slice(4)));assert.match(PujaArt.marker(id),/<(?:svg|img)/);}
  assert.doesNotMatch(PujaArt.marker('other','<img src=x onerror=alert(1)>'),/onerror/);
  assert.equal(PujaArt.marker('food','🥟'),PujaArt.marker('food'));
  assert.notEqual(PujaArt.marker('food','art:leaf'),PujaArt.marker('food'));
});
test('photos are not exposed by leaderboard, spoofed Google host and image strings denied',()=>{
  const google='https://lh3.googleusercontent.com/a/example';
  assert.equal(backend.googlePhoto(google),google);
  assert.equal(backend.googlePhoto('https://lh3.googleusercontent.com.evil.test/a'),null);
  assert.equal(backend.googlePhoto('https://person@lh3.googleusercontent.com/a'),null);
  assert.equal(backend.publicAvatar(google),'em:a:diya');
  assert.equal(backend.publicAvatar('data:image/jpeg;base64,/9j/AAAA'),'em:a:diya');
  assert.equal(backend.privateJpeg('data:image/jpeg;base64,/9j/AAAA'),false);
  assert.equal(backend.publicAvatar('em:r:diya'),'em:r:diya');
  assert.equal(backend.privateJpeg('data:image/svg+xml;base64,PHN2Zz4='),false);
});
test('map filters distinguish shops, pandals and temple subcategories',()=>{
  const app=fs.readFileSync('app.js','utf8');
  const code=app.slice(app.indexOf('const MARKER_CATEGORY_CONFIG ='),app.indexOf('function getSpotCategoryFallbackImg'));
  const {categoryMatches}=vm.runInNewContext(code+'\n({categoryMatches})',{PujaArt});
  assert.equal(categoryMatches({category:'grocery',pujaType:'grocery'},'pandal'),false);
  assert.equal(categoryMatches({category:'streetfood',id:'pandal-custom-123'},'pandal_durga'),false);
  assert.equal(categoryMatches({category:'temple_shiva'},'temple'),true);
  assert.equal(categoryMatches({category:'pandal_mansa'},'pandal'),true);
  assert.equal(categoryMatches({category:'hospital'},'hospital'),true);
  assert.equal(categoryMatches({category:'grocery',customEmoji:'art:leaf'},'other'),false);
});

test('all 181 uploaded paths exist and are individually registered',()=>{
  const assets=[...PujaArt.pngAvatars,...PujaArt.frames,...PujaArt.pngMarkers];
  assert.equal(PujaArt.pngAvatars.length,50);assert.equal(PujaArt.frames.length,6);assert.equal(PujaArt.pngMarkers.length,125);
  assert.equal(new Set(assets.map(a=>a.src)).size,181);
  // CI checks actual files; the connector-only test environment can use the verified GitHub tree.
  const files=process.env.PUJA_ASSET_TREE?JSON.parse(fs.readFileSync(process.env.PUJA_ASSET_TREE,'utf8')):
    ['designer_8','designer_9_10','others'].flatMap(dir=>fs.readdirSync(dir).filter(p=>p.endsWith('.png')).map(p=>dir+'/'+p));
  assert.deepEqual(assets.map(a=>a.src).sort(),files.sort());
  for(const m of PujaArt.pngMarkers){
    assert.equal(PujaArt.markerById.get(m.id),m);
    assert.ok(PujaArt.keys.includes(m.id));assert.ok(PujaArt.marker(m.category,'art:'+m.id).includes(m.src));
    assert.ok(PujaArt.extras.some(a=>a[0]===m.category)||Object.hasOwn(PujaArt.existing,m.category));
    assert.ok(PujaArt.markerValue(m.category).startsWith('art:png_'));
  }
  assert.equal(PujaArt.markerDefaults.size,100);
  assert.notEqual(PujaArt.marker('temple_durga','art:png_durga_temple_alt'),PujaArt.marker('temple_durga'));
  assert.equal(PujaArt.marker('medical','art:pill'),PujaArt.marker('medical'));
  assert.match(PujaArt.marker('pandal_durga'),/<svg/);
});
test('six frames, validated exact server IDs, safe public output and XP thresholds',()=>{
  assert.equal(backend.frameRequiredXP(''),0);
  assert.equal(backend.frameRequiredXP('unknown'),null);
  assert.equal(backend.frameRequiredXP('constructor'),null);
  assert.deepEqual(PujaArt.frames.map(f=>f.xp),[0,250,500,1000,2500,5000]);
  for(const f of PujaArt.frames){assert.equal(backend.frameRequiredXP(f.id),f.xp);assert.equal(backend.publicFrame(f.id),f.id);assert.ok(PujaArt.frameImage(f.id).includes(f.src));}
  assert.equal(backend.publicFrame('<img>'),'');
  assert.equal(backend.avatarRequiredXP('png:a:durga'),null);
  assert.equal(backend.publicAvatar('png:r:durga'),'png:r:durga');
  assert.equal(backend.avatarRequiredXP('png:r:durga'),1000);
});
