const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const html=fs.readFileSync('download/index.html','utf8');
const js=fs.readFileSync('download/download.js','utf8');
const url='https://diptarka-samanta.github.io/Puja-App/download/';
const apk='https://github.com/Diptarka-Samanta/Puja-App/releases/download/v1.0.0-demo/Pandal-Hopper-v1.0.0-demo.apk';
assert(html.includes('href="'+apk+'"'));
assert(html.includes('rel="canonical" href="'+url+'"'));
assert(html.includes('property="og:url" content="'+url+'"'));
assert(html.includes('href="download.css"'));
assert(html.includes('src="download.js"'));
assert(html.includes('src="../assets/landing-mobile-immersive.webp"'));
const ids = ['apk-download','download-label','download-notice','share-status','manual-copy','share-url','copy-link','share-app'];
for (const id of ids) assert.equal((html.match(new RegExp('id="'+id+'"','g'))||[]).length,1);
function setup(navigator){
  const elements=Object.fromEntries(ids.map(id=>[id,{hidden:true,focus(){this.focused=true},select(){this.selected=true},addEventListener(_,fn){this.click=fn}}]));
  vm.runInNewContext(js,{document:{getElementById:id=>elements[id]},navigator});
  return elements;
}
(async()=>{
 let copied;const e=setup({clipboard:{writeText:async v=>{copied=v}}});
 e['apk-download'].click();assert.equal(e['download-notice'].hidden,false);assert.equal(e['download-label'].textContent,'Download again');
 await e['copy-link'].click();assert.equal(copied,url);assert.equal(e['manual-copy'].hidden,true);
 let shared;const s=setup({share:async v=>{shared=v}});await s['share-app'].click();assert.equal(shared.url,url);
 const fallback=setup({});await fallback['share-app'].click();assert.equal(fallback['manual-copy'].hidden,false);assert.equal(fallback['share-url'].selected,true);
 const denied=setup({share:async()=>{throw new Error('denied')},clipboard:{writeText:async()=>{throw new Error('denied')}}});
 await denied['share-app'].click();assert.equal(denied['manual-copy'].hidden,false);
 const cancelled=setup({share:async()=>{throw {name:'AbortError'}}});await cancelled['share-app'].click();assert.equal(cancelled['manual-copy'].hidden,true);
 console.log('PASS: release link, canonical metadata, required selectors, download interaction, native sharing, clipboard, manual-copy and permission fallbacks.');
})().catch(e=>{console.error(e);process.exitCode=1});
