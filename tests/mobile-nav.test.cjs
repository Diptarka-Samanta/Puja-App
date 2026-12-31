const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const html=read('index.html'),css=read('ui-polish.css'),js=read('app.js');
test('old plus icon restored with location label and colorful navigation',()=>{
 assert.match(html,/<circle cx="12" cy="12" r="9" stroke="#ffffff"/);
 assert.match(html,/class="fab-label">Pin the Location/);
 const nav=html.slice(html.indexOf('<nav id="bottom-navigation">'),html.indexOf('</nav>',html.indexOf('<nav id="bottom-navigation">')));
 assert.equal((nav.match(/nav-icon-illustrated/g)||[]).length,2);
 assert.match(nav,/fill="#e9ad3e"/);
 assert.doesNotMatch(nav,/📅/);
});
test('pin instruction exists once and no duplicate toast is triggered',()=>{
 const banner=html.slice(html.indexOf('id="pinning-active-banner"'),html.indexOf('<!-- Active Road Navigation Route Banner'));
 assert.equal((banner.match(/Drop Pin on Map/g)||[]).length,1);
 assert.match(banner,/onclick="cancelPinningMode\(\)"/);
 assert.doesNotMatch(banner,/pinning-subtitle/);
 const start=js.slice(js.indexOf('function startPinningMode'),js.indexOf('function setManualPin'));
 assert.doesNotMatch(start,/showToast\(/);
});
test('mobile art covers viewport; responsive copy independent of crop; hidden landing preserved',()=>{
 assert.match(css,/landing-mobile-immersive\.webp[^}]*cover/);
 assert.doesNotMatch(css,/landing-mobile\.webp[^}]*contain/);
 assert.match(html,/class="puja-mobile-hero-copy"/);
 assert.match(html,/id="puja-screen-visibility"/);
 assert.match(css,/orientation:portrait/);
 const bytes=fs.readFileSync(path.join(__dirname,'../assets/landing-mobile-immersive.webp'));
 assert.equal(bytes.subarray(8,12).toString(),'WEBP');
});
