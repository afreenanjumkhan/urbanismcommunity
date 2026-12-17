import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const root=new URL('../../',import.meta.url);
const read=p=>readFileSync(new URL(p,root),'utf8');
const write=(p,s)=>writeFileSync(new URL(p,root),s);
let html=read('prototype/session-workspace.html');
// Offline sessions use documented committee events and empty resident threads.
const recordSeed=JSON.stringify(JSON.parse(read('prototype/preview-records.json')));
html=html.replace(/function uJ\(\)\{(?:\/\* PREVIEW RECORDS \*\/[\s\S]*?\/\* END PREVIEW RECORDS \*\/)?try\{/,
  ()=>'function uJ(){/* PREVIEW RECORDS */const iJ='+recordSeed+';/* END PREVIEW RECORDS */try{');
// Embed the vector mark so the canonical prototype stays self-contained.
const logo=read('frontend/public/media/brand/aia-brooklyn.svg');
const logoURI='data:image/svg+xml;base64,'+Buffer.from(logo).toString('base64');
const iconData=readFileSync(new URL('frontend/public/media/midwood/borough.svg',root)).toString('base64');
const workspaceIcon='<link rel="icon" type="image/svg+xml" href="data:image/svg+xml;base64,'+iconData+'">';
const syncIcon=source=>source.replace(/<link rel="icon"[^>]*>/,workspaceIcon);
html=syncIcon(html);
const oldLockup='(0,b.jsxs)("span",{className:"chapter-lockup",children:[(0,b.jsx)("span",{className:"chapter-monogram","aria-hidden":"true",children:"BK"}),(0,b.jsx)("span",{className:"chapter-seal",children:"AIA"}),(0,b.jsx)("span",{className:"chapter-name",children:"Brooklyn"})]})';
const newLockup=`(0,b.jsx)("img",{className:"chapter-vector-logo",src:${JSON.stringify(logoURI)},alt:"AIA Brooklyn",width:1305,height:256})`;
if(html.includes(oldLockup))html=html.replace(oldLockup,newLockup);
else if(html.includes('className:"chapter-vector-logo"'))html=html.replace(/\(0,b\.jsx\)\("img",\{className:"chapter-vector-logo",src:"[^"]+",alt:"AIA Brooklyn",width:1305,height:256\}\)/,newLockup);
else throw new Error('Cannot find canonical header logo; review prototype integration.');
// Spec 003: home route and series navigation. Each swap is idempotent and fails loudly
// if a new prototype export no longer contains its anchor.
const swap=(from,to,all=false)=>{if(html.includes(to))return;if(!html.includes(from))throw new Error('Spec 003 anchor missing: '+from.slice(0,80));html=all?html.replaceAll(from,to):html.replace(from,to)};
// Spec 006: take out any earlier room poll first so the swaps below see the original sidebar
// and every revision of the poll is applied on each sync.
html=html.replace(/\/\*ROOM POLL\*\/[\s\S]*?\/\*END ROOM POLL\*\//,'').replace(/midwood\?\(\(\)=>\{const G=window\.fnLikeBase[\s\S]*?\}\)\(\):(?=A\.poll&&A\.options)/,'');
swap('className:"session-sidebar",children:[(0,b.jsxs)("div",{className:"sidebar-prompt"',
  'className:"session-sidebar",children:[A.poll&&A.options.length>0&&(0,b.jsxs)("div",{className:"sidebar-prompt"');
// Spec 006: on Midwood the session poll is the room poll shown on the Live board. Every voice is a
// choice; backing a voice is the existing Appreciate (likes), counted by the server.
const roomPoll=String.raw`/*ROOM POLL*/midwood?(()=>{const G=window.fnLikeBase||(window.fnLikeBase={}),C={"Access":"#04676a","Walking & transit":"#864017","Gathering":"#744789","Care & upkeep":"#315e99"},L=z.filter(k=>String(k.text||"").trim()).map(k=>{const on=t.liked.includes(k.id),n=k.likes||0;if(!G[k.id]||G[k.id].n!==n)G[k.id]={n,on};return{k,on,n:Math.max(0,n-(G[k.id].on?1:0)+(on?1:0)),topic:(k.tags||[]).find(g=>C[g])||""}}),ids=L.map(x=>x.k.id).sort().join();if(!window.fnPollOrder||window.fnPollOrder.ids!==ids)window.fnPollOrder={ids,rank:[...L].sort((x,y)=>y.n-x.n||String(y.k.created).localeCompare(String(x.k.created))).map(x=>x.k.id)};L.sort((x,y)=>window.fnPollOrder.rank.indexOf(x.k.id)-window.fnPollOrder.rank.indexOf(y.k.id));const T=L.reduce((s,x)=>s+x.n,0),M=Math.max(1,...L.map(x=>x.n)),lead=L.reduce((a,x)=>x.n>(a?.n||0)?x:a,null),mine=L.filter(x=>x.on).length,R=x=>(0,b.jsx)("li",{children:(0,b.jsxs)("button",{type:"button","aria-pressed":x.on,className:x.on?"room-ballot backed":"room-ballot",style:{"--topic":C[x.topic]||"var(--red)"},onClick:()=>{e(a=>({...a,liked:a.liked.includes(x.k.id)?a.liked.filter(v=>v!==x.k.id):[...a.liked,x.k.id]}))&&!x.on&&f("Backed. It counts on the room screen.")},children:[(0,b.jsx)("span",{className:"room-rank","aria-hidden":"true",children:String(L.indexOf(x)+1).padStart(2,"0")}),(0,b.jsxs)("span",{className:"room-ballot-body",children:[(0,b.jsxs)("span",{className:"room-quote",children:["\u201c",x.k.text,"\u201d"]}),(0,b.jsxs)("span",{className:"room-meta",children:[x.k.name,x.topic&&(0,b.jsx)("span",{className:"room-topic",children:x.topic}),lead===x&&(0,b.jsx)("span",{className:"room-lead",children:"Leading"})]})]}),(0,b.jsxs)("span",{className:"room-back",children:[(0,b.jsx)(F7,{size:18,fill:x.on?"currentColor":"none","aria-hidden":"true"}),(0,b.jsx)("b",{children:x.n},x.n),(0,b.jsx)("span",{className:"room-back-label",children:x.on?"Backed":"Back"})]}),(0,b.jsx)("span",{className:"room-meter","aria-hidden":"true",children:(0,b.jsx)("i",{style:{width:x.n/M*100+"%"}})})]})},x.k.id);return(0,b.jsxs)("div",{className:"sidebar-prompt room-poll",children:[(0,b.jsxs)("div",{className:"room-poll-top",children:[(0,b.jsx)(ie,{children:"Room poll"}),(0,b.jsx)("span",{className:"room-live",children:"Live on the room screen"})]}),(0,b.jsx)("h3",{children:"Which voices does the room back?"}),(0,b.jsx)("p",{children:"Every voice added to this assembly is a choice. Tap the ones you agree with and watch them move on the screen."}),L.length?(0,b.jsxs)(b.Fragment,{children:[(0,b.jsx)("ol",{className:"room-poll-list",children:L.slice(0,5).map(R)}),L.length>5&&(0,b.jsxs)("details",{className:"room-more",children:[(0,b.jsxs)("summary",{children:["Show all ",L.length," voices"]}),(0,b.jsx)("ol",{className:"room-poll-list",start:6,children:L.slice(5).map(R)})]})]}):(0,b.jsxs)("div",{className:"room-poll-empty",children:[(0,b.jsx)("p",{children:"No voices yet. Add yours and it becomes the first choice."}),(0,b.jsx)("button",{type:"button",className:"text-link",onClick:i,children:"Add your voice"})]}),(0,b.jsx)("small",{children:(mine?"You backed "+mine+" \u00b7 ":"")+T+(T===1?" backing":" backings")+" from "+L.length+(L.length===1?" voice":" voices")})]})})():/*END ROOM POLL*/`;
swap('children:[A.poll&&A.options.length>0&&(0,b.jsxs)("div",{className:"sidebar-prompt"','children:['+roomPoll+'A.poll&&A.options.length>0&&(0,b.jsxs)("div",{className:"sidebar-prompt"');
swap('(t.materials||[]).filter(u=>u.sessionId===A.id).length," ","materials"',
  '(t.materials||[]).filter(u=>u.sessionId===A.id).length+(A.code==="FN4A2F37D"?3:0)," ","materials"');
swap('new Blob([f,u],{type:"text/markdown;charset=utf-8"})','new Blob([f,u,window.fnRecordSources(A.code)],{type:"text/markdown;charset=utf-8"})');
// Spec 009: uploads happen on the session's Records page, and files come from the server.
swap('onUpload:()=>s(!0)','onUpload:()=>window.fnOpenRecords(z.code)');
swap('className:"button red",onClick:()=>s(!0),children:[(0,M.jsx)(Bt,{size:17}),"Upload materials"]','className:"button red",onClick:()=>window.fnOpenRecords(""),children:[(0,M.jsx)(Bt,{size:17}),"Upload materials"]');
swap('async function js(A){let t=await Fu(A.mediaId);','async function js(A){let t=await window.fnMaterialFile(A)||await Fu(A.mediaId);');
swap('Uploaded materials are saved in this browser in this prototype.','Files are kept with the session record.');
swap('Prototype uploads are saved in this browser.','Committee members upload from the Records page of each session.');
swap('kJ,{sessions:A.sessions,sessionId:z?.id','kJ,{sessions:z?[z]:A.sessions,sessionId:z?.id');
html=html.replace('document.referrer.split("#")[0]+"#/sessions/FN4A2F37D/assembly"', 'document.referrer.split("#")[0]+"#/sessions/"+encodeURIComponent(location.hash.split("/")[2])+"/assembly"');
swap('navigator.clipboard.writeText(location.href)','navigator.clipboard.writeText(document.documentElement.classList.contains("record-frame")?document.referrer.split("#")[0]+"#/sessions/"+encodeURIComponent(location.hash.split("/")[2])+"/assembly":location.href)');
swap('src:Yf(A.art),alt:"Illustrated neighborhood field drawing"',
  'src:A.code==="FN4A2F37D"?(location.protocol==="file:"?"../frontend/public/media/midwood/hero.webp":"/media/midwood/hero.webp"):Yf(A.art),alt:A.code==="FN4A2F37D"?"Midwood assembly poster illustration":"Illustrated neighborhood field drawing"');
swap('[["/journal","Journal"],["/sessions","Sessions"],["/archives","Archives"],["/about","About"],["/records","Records"],["/contact","Contact"]]','[["/home","Home"],["/about","About"],["/journal","Journal"],["/sessions","Sessions"],["/archives","Archives"],["/records","Records"],["/contact","Contact"]]');
swap('r==="/archives"&&(0,b.jsx)("sup",{children:v.length.toString().padStart(2,"0")})','(0,b.jsx)("sup",{className:"folder-number","aria-hidden":"true",children:String(cA+1).padStart(2,"0")})');
swap('location.hash.slice(1)||"/journal"','location.hash.slice(1)||"/home"',true);
html=html.replace('f==="/home"&&(0,b.jsx)("div",{id:"fn-home",className:"container home-page"}),',''); // drop the first draft of the mount
// The ref hands the live app state (A) to the enhancement layer; React renders no children here.
swap('f==="/about"&&(0,b.jsx)(tv,{})','f==="/home"&&(0,b.jsx)("div",{id:"fn-home",className:"container home-page",ref:n=>{if(n)n.fnState=A}}),f==="/about"&&(0,b.jsx)(tv,{})');
swap('!["/journal","/sessions","/archives","/about","/contact","/records"].includes(f)','!["/home","/journal","/sessions","/archives","/about","/contact","/records"].includes(f)');
swap('{"/sessions":"Sessions",','{"/home":"Home","/sessions":"Sessions",');
swap('className:"brand chapter-brand",href:"#/journal"','className:"brand chapter-brand",href:"#/home"');
// Embed open-license web fonts from prototype/fonts/ so the prototype stays self-contained.
const fontURI=f=>'data:font/woff2;base64,'+readFileSync(new URL('prototype/fonts/'+f,root)).toString('base64');
const css=read('prototype/enhancements.css').replace(/url\("fonts\/([a-z0-9-]+\.woff2)"\)/g,(m,f)=>`url("${fontURI(f)}")`),js=read('prototype/enhancements.js');
html=html.replace(/\/\* BEGIN ACCESSIBLE REVISION \*\/[\s\S]*?\/\* END ACCESSIBLE REVISION \*\//g,'');
html=html.replace('</style>',`/* BEGIN ACCESSIBLE REVISION */\n${css}\n/* END ACCESSIBLE REVISION */</style>`);
html=html.replace('</script>',`/* BEGIN ACCESSIBLE REVISION */\n${js}\n/* END ACCESSIBLE REVISION */</script>`);
html=html.replace('onNew:()=>s(!0)','onNew:()=>window.fnRequireBoard(()=>s(!0))');
html=html.replace('function Uu(){return new Promise(', 'function Uu(){if(window.fieldNotes&&!window.fieldNotes.privacy.allowed())return Promise.reject(new Error("Allow local storage in Storage preferences before saving media."));return new Promise(');
html=html.replace('onSave:r=>{k(R=>({...R,sessions:[...R.sessions,r]}))&&(s(!1),nJ(`/session/${r.code}`),E(`Session created. Your code is ${r.code}.`))}', 'onSave:r=>{window.fnCreateSession(r,()=>{k(R=>({...R,sessions:[...R.sessions,r]}))&&(s(!1),nJ(`/session/${r.code}`),E(`Session created. Your code is ${r.code}.`))})}');
html=html.replace('Created sessions are saved in this browser.','Session creation requires board access and a successful server response.');
html=html.replaceAll('Your activity is saved in this browser.','Optional storage remembers activity on this device.');
html=html.replaceAll('Saved in this browser, kept in your notebook.','Kept for this visit; allow storage to remember it.');
html=html.replace('Links will appear here once the committee\'s contact details are confirmed.','Contact the committee using the channels above.');
html=html.replace('Links will appear here once the committee\\u2019s contact details are confirmed.','Contact the committee using the channels above.');
write('prototype/session-workspace.html',html);
for(const [tag,file]of [['style','app.css'],['script','app.js']])write('frontend/public/legacy/'+file,html.match(new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)</${tag}>`))[1]);
const version=createHash('sha256').update(html).digest('hex').slice(0,16);
write('frontend/src/ui-version.ts',`// Generated from the canonical prototype.\nexport const UI_VERSION = '${version}';\n`);
write('frontend/session-workspace.html',syncIcon(read('frontend/session-workspace.html')).replace(/href="\/legacy\/app\.css(?:\?v=[a-z0-9]+)?"/,`href="/legacy/app.css?v=${version}"`));
write('frontend/index.html',read('prototype/index.html')
  .replaceAll('../frontend/public/', '/')
  .replace('<script defer src="storage-preferences.js"></script>','')
  .replace('<link rel="stylesheet" href="midwood.css">','')
  .replace('<script defer src="midwood.js"></script>', '<script type="module" src="/src/main.ts"></script>'));
console.log('Revised prototype and regenerated legacy assets.');
