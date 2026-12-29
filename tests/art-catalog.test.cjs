const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {stripTypeScriptTypes}=require('node:module');
require('../puja-art.js');
const {PujaArt}=globalThis;
const edge=fs.readFileSync('supabase/functions/puja-accounts/index.ts','utf8');
const policy=stripTypeScriptTypes(edge.slice(edge.indexOf('const LEGACY_AVATARS'),edge.indexOf('const REWARDS')));
const backend=vm.runInNewContext(policy+'\n({avatarRequiredXP, googlePhoto, privateJpeg, publicAvatar})',{URL,atob});
test('144 unique emblems, exact client/server unlock requirements',()=>{
  assert.equal(PujaArt.avatars.length,144);
  assert.equal(new Set(PujaArt.avatars.map(a=>a.id)).size,144);
  for(const a of PujaArt.avatars){assert.equal(backend.avatarRequiredXP(a.id),a.xp);assert.ok(PujaArt.keys.includes(a.motif));assert.match(PujaArt.emblem(a.id),/<svg/);}
  assert.equal(backend.avatarRequiredXP('em:r:invalid'),null);
  assert.equal(backend.avatarRequiredXP('em:z:diya'),null);
});
test('107 concrete place categories with valid artwork',()=>{
  const ids=[...Object.keys(PujaArt.existing).filter(id=>id!=='pandal'),...PujaArt.extras.map(x=>x[0])];
  assert.equal(ids.length,107);assert.equal(new Set(ids).size,ids.length);
  for(const id of ids){assert.ok(PujaArt.keys.includes(PujaArt.markerValue(id).slice(4)));assert.match(PujaArt.marker(id),/<svg/);}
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
