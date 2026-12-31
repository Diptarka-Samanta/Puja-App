const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const css=fs.readFileSync(path.join(__dirname,'../accounts.css'),'utf8'),html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
function checkScreenRules(source){
 const selectors=['#puja-landing[hidden]','#puja-front-auth[hidden]','#app-container[hidden]','body:not(.puja-front-visible) #puja-landing','body.puja-front-visible #app-container'];
 // An ID selector has strictly greater specificity than a single class selector.
 const rules=[...source.matchAll(/([^{}]+)\{([^{}]*)\}/g)];
 for(const selector of selectors)assert.ok(rules.some(([,sel,body])=>sel.includes(selector)&&/display\s*:\s*none\s*!important/.test(body)),selector+' needs an explicit important hidden rule');
}
test('screen visibility overrides the decorative landing CSS, including cached CSS',()=>{
 assert.match(css,/\.puja-landing-bloom\s*\{[^}]*display:\s*block\s*!important/);
 checkScreenRules(css);
 const critical=html.match(/<style id="puja-screen-visibility">([\s\S]*?)<\/style>/);
 assert.ok(critical);checkScreenRules(critical[1]);assert.match(html,/accounts\.css\?v=27/);
});
