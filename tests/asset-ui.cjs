// DOM interaction smoke test; no authentication, network, or browser dependency.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const root=path.join(__dirname,'..');
class Element{
 constructor(tag='div'){this.tagName=tag;this.children=[];this.dataset={};this.attributes={};this.value='';this.innerHTML='';this.textContent='';this.hidden=false;this.disabled=false;this.classes=new Set();this.classList={add:(...a)=>a.forEach(x=>this.classes.add(x)),toggle:(x,on)=>on?this.classes.add(x):this.classes.delete(x)};}
 append(...items){this.children.push(...items);}
 appendChild(item){this.append(item);return item;}
 replaceChildren(...items){this.children=[...items];}
 setAttribute(name,value){this.attributes[name]=value;}
 before(item){this.beforeElement=item;}
 querySelector(){return new Element();}
}
const nodes=new Map([
 'profile-avatar-options','profile-avatar-tier','profile-avatar-count','profile-avatar-preview','profile-avatar-selection','profile-frame-options','profile-frame-count','avatar-google','quick-emoji-bar','edit-quick-emoji-bar','edit-marker-emoji','edit-marker-emoji-preview','edit-category','add-marker-emoji','add-marker-emoji-preview','add-category','expanded-marker-filters'
].map(id=>[id,new Element()]));
nodes.get('profile-avatar-tier').value='all';nodes.get('edit-category').value='temple_durga';nodes.get('add-category').value='medical';
const browser={addEventListener(){},getElementById:id=>nodes.get(id)||null,querySelectorAll:()=>[],createElement:tag=>new Element(tag)};
const store=new Map();const ctx=vm.createContext({console,window:browser,document:browser,localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},URL,TextEncoder,crypto:require('node:crypto').webcrypto,setTimeout,clearTimeout,atob,confirm:()=>true});
for(const script of ['puja-art.js','app.js','accounts.js']){
 vm.runInContext(fs.readFileSync(path.join(root,script),'utf8'),ctx);
 if(script==='puja-art.js')ctx.PujaArt=browser.PujaArt;
}
const run=s=>vm.runInContext(s,ctx);
run("profile={avatar:'png:a:cat',avatarFrame:'',displayName:'Test'};stats={xp:0};selectedAvatar=profile.avatar;selectedFrame='';renderAvatarOptions();renderQuickEmojiBars();renderExpandedMarkerFilters();");
const opts=nodes.get('profile-avatar-options'),frames=nodes.get('profile-frame-options'),pins=nodes.get('edit-quick-emoji-bar');
assert.equal(opts.children.length,73);assert.equal(opts.children.filter(b=>b.disabled).length,58);assert.equal(frames.children.length,7);
assert.equal(frames.children.filter(b=>b.disabled).length,5);
frames.children.find(b=>b.title.startsWith('Bronze')).onclick();
assert.equal(run('selectedFrame'),'bronze');
nodes.get('profile-avatar-tier').value='png-r';run('renderAvatarOptions()');
assert.equal(opts.children.filter(b=>b.disabled).length,15);
run('stats={xp:5000};renderAvatarOptions()');
assert.equal(opts.children.filter(b=>b.disabled).length,0);
assert.equal(frames.children.filter(b=>b.disabled).length,0);
opts.children.find(b=>b.title.startsWith('Maa Durga')).onclick();
assert.equal(run('selectedAvatar'),'png:r:durga');
frames.children.find(b=>b.title.startsWith('Diamond')).onclick();
assert.equal(run('selectedFrame'),'diamond');
assert.equal(pins.children.length,150);assert.ok(pins.children.every(b=>b.innerHTML.includes('<img')));
pins.children.find(b=>b.title==='Durga Temple · Alternate artwork').onclick();
assert.equal(nodes.get('edit-marker-emoji').value,'art:png_durga_temple_alt');
assert.ok(nodes.get('edit-marker-emoji-preview').innerHTML.includes('designer_13_r1_c5.png'));
const controls=pins.beforeElement;const [search,group]=controls.children;
group.value='health';search.value='pharmacy';search.oninput();
assert.equal(pins.children.filter(b=>!b.hidden).length,1);
assert.ok(nodes.get('expanded-marker-filters').children.some(b=>b.dataset.cat==='kids_zone'));
assert.ok(run("categoryMatches({category:'temple_durga'},'temple')"));
assert.ok(run("categoryMatches({category:'medical'},'medical')"));
console.log('PASS: avatar selection, XP locks, frame selection, admin PNG variants, picker search and map category filters (mock DOM).');
