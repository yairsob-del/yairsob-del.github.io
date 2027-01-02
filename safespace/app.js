'use strict';
{
const $=(s,e=document)=>e.querySelector(s),app=$('#app'),sheet=$('#sheet');
/* ---------- saved data: this phone only ---------- */
const KEY='safespace-v1';
const SCEN=()=>({kind:'iran',ref:'tehran',deg:90,fix:null,unc:15});
const blank=()=>({v:1,lang:'he',home:null,rooms:[],main:null,backup:null,alert:null,a:SCEN(),b:{...SCEN(),kind:'west'}});
const num=(v,lo,hi,d=null)=>typeof v==='number'&&Number.isFinite(v)?Math.min(hi,Math.max(lo,v)):d;
const pick=(v,list,d=null)=>list.includes(v)?v:d,tri=v=>v===true||v===false?v:null,str=(v,n)=>typeof v==='string'?v.slice(0,n):'';
const ident=v=>/^[a-z0-9]{1,24}$/i.test(v)?v:Geo.uid();
/* Every loaded or imported room is rebuilt from known fields, so a damaged or hostile file cannot break the screens. */
function cleanRoom(r){
 const pts=(Array.isArray(r?.pts)?r.pts:[]).slice(0,40).map(p=>({x:num(p?.x,-200,200),z:num(p?.z,-200,200)}));
 if(pts.some(p=>p.x==null||p.z==null)||!Geo.simple(pts))return null;
 const f=r.facts||{},q=Geo.room(pts,{id:ident(r.id),name:str(r.name,60),how:pick(r.how,['manual','camera'],'manual'),h:num(r.h,1.5,10,2.6),sized:r.sized===true,at:num(r.at,0,1e14,Date.now())});
 q.walls=pts.map((_,i)=>{const w=r.walls?.[i]||{};return{side:pick(w.side,['in','out']),mat:pick(w.mat,['concrete','block','drywall','wood','glass','other']),miss:w.miss===true}});
 q.opens=(Array.isArray(r.opens)?r.opens:[]).slice(0,40).filter(o=>Number.isInteger(o?.wall)&&o.wall>=0&&o.wall<pts.length).map(o=>({id:ident(o.id),wall:o.wall,kind:pick(o.kind,['door','window','passage'],'door'),c:num(o.c,0,200,1),w:num(o.w,.2,20,.9),sill:num(o.sill,0,5,0),h:num(o.h,.2,6,2),by:pick(o.by,['user','camera'],'user')}));
 q.objs=(Array.isArray(r.objs)?r.objs:[]).slice(0,60).map(o=>({id:ident(o?.id),kind:pick(o?.kind,Object.keys(OBJ()),'other'),x:num(o?.x,-200,200,0),z:num(o?.z,-200,200,0),w:num(o?.w,.1,10,1),d:num(o?.d,.05,10,.5),h:num(o?.h,.05,6,1),base:num(o?.base,0,5,0),rot:num(o?.rot,-360,360,0),fall:tri(o?.fall),glass:tri(o?.glass)}));
 if(r.north&&Number.isFinite(r.north.axis))q.north={axis:Geo.norm(r.north.axis),acc:num(r.north.acc,0,180),how:pick(r.north.how,['compass','manual'],'manual')};
 q.facts={kind:pick(f.kind,Object.keys(KINDS())),floor:num(f.floor,-5,120),floors:num(f.floors,1,120),shatter:tri(f.shatter),wet:tri(f.wet),light:tri(f.light)};
 q.route={sec:num(r.route?.sec,0,3600),text:str(r.route?.text,400)};
 if(r.stay){const p={x:num(r.stay.x,-200,200),z:num(r.stay.z,-200,200)};if(p.x!=null&&p.z!=null&&Geo.inside(pts,p))q.stay=p}
 if(r.scan){const p={x:num(r.scan.at?.x,-200,200),z:num(r.scan.at?.z,-200,200)},bits=str(r.scan.bits,2560);if(p.x!=null&&p.z!=null&&Geo.inside(pts,p)&&Scan.unpack(bits))q.scan={at:p,eye:num(r.scan.eye,.5,2.2,1.4),bits}}
 Geo.fit(q);return q;
}
const cleanScen=(s,d)=>({kind:pick(s?.kind,['iran','custom',...Object.keys(Direction.FIXED)],d.kind),ref:pick(s?.ref,Object.keys(Direction.IRAN),'tehran'),deg:Geo.norm(num(s?.deg,-720,720,90)),fix:num(s?.fix,0,360),unc:num(s?.unc,0,60,15)});
function clean(d){
 if(!d||d.v!==1||!Array.isArray(d.rooms))throw new Error('format');
 const s=blank(),all=d.rooms.slice(0,60).map(cleanRoom);s.rooms=all.filter(Boolean);s.lost=all.length-s.rooms.length;
 const has=id=>s.rooms.some(r=>r.id===id)?id:null;
 s.lang=pick(d.lang,['he','en'],'he');s.main=has(d.main);s.backup=has(d.backup);s.alert=num(d.alert,0,1200);
 if(Array.isArray(d.home)&&num(d.home[0],-90,90)!=null&&num(d.home[1],-180,180)!=null)s.home=[d.home[0],d.home[1]];
 s.a=cleanScen(d.a,s.a);s.b=cleanScen(d.b,s.b);return s;
}
let S=blank(),broken=false,stored=null;
try{stored=localStorage.getItem(KEY)}catch{}
if(stored)try{S=clean(JSON.parse(stored))}catch{broken=true;try{localStorage.setItem(KEY+'-damaged',stored)}catch{}}
LANG=S.lang;
let failed=false;
function save(){
 try{localStorage.setItem(KEY,JSON.stringify(S));failed=false}
 catch{failed=true;toast()}
 return!failed;
}
/* Another open copy of the app saved: take its data, so the two never overwrite each other. */
addEventListener('storage',e=>{
 if(e.key!==KEY&&e.key!==null)return;
 try{S=e.newValue?clean(JSON.parse(e.newValue)):blank()}catch{return}
 LANG=S.lang;U.undo=[];U.drag=null;if(U.at==='cam')return;sheet.close();if(['room','edit'].includes(U.at)&&!room())U.at='rooms';draw();
});
let guide=null;const ready=fetch('guidelines.json').then(r=>{if(!r.ok)throw 0;return r.json()}).then(g=>{guide=Safety.check(g)}).catch(()=>{});

/* ---------- screen state ---------- */
const U={at:'look',l:null,id:null,tab:'plan',lay:{walls:1,opens:1,objs:1,map:0,from:0,to:0,roles:0,stay:1,scan:1},cam:{yaw:.6,pitch:.75,zoom:1},pt:null,pts:[],undo:[],which:'a',pair:false,em:'home',drag:null,c:null};
const room=(id=U.id)=>S.rooms.find(r=>r.id===id),name=r=>r.name||KINDS()[r.facts.kind]||L('חדר ללא שם','Unnamed room');
let hush;function toast(t,ms=2600){if(failed){t=L('השמירה בטלפון נכשלה. כדאי לייצא גיבוי במסך ההגדרות','Saving on this phone failed. Export a backup in Settings');ms=6000}$('#toast').textContent=t;clearTimeout(hush);hush=setTimeout(()=>$('#toast').textContent='',ms)}
function go(at,id,replace){if(id!==undefined){if(id!==U.id)U.undo=[];U.id=id}U.at=at;U.pt=null;U.pts=[];U.pair=false;if(!replace)history.pushState({at,id:U.id},'');draw();scrollTo(0,0)}
let leaving=0;const ROOT=new URLSearchParams(location.search).has('tools')?'home':'look'; /* ?tools opens the plans and manual tools first */
addEventListener('popstate',e=>{
 leaving=0;if(sheet.open)sheet.close();if(rescue())return toast(L('החדר נשמר','Room saved'));
 leaveCam();U.at=e.state?.at||ROOT;const id=e.state?.id??null;if(id!==U.id)U.undo=[];U.id=id;if(U.at==='cam')U.at=U.id?'room':'home';if(['room','edit'].includes(U.at)&&!room())U.at='rooms';U.pt=null;U.pts=[];draw()});
const head=(t,x='')=>`<header><button class="ic" data-a="back" aria-label="${L('חזרה','Back')}">${icon('back','flipx')}</button><h1>${esc(t)}</h1>${x}</header>`;
const btn=(a,t,c='',d='')=>`<button class="b ${c}" data-a="${a}" ${d}>${t}</button>`;
const seg=(o,path,val,opts,c='')=>`<div class="seg ${c}" role="group">${opts.map(([v,t])=>`<button type="button" data-a="seg" data-o="${o}" data-p="${path}" data-v='${JSON.stringify(v)}' aria-pressed="${v===val}">${t}</button>`).join('')}</div>`;
const YN=()=>[[true,L('כן','Yes')],[false,L('לא','No')],[null,L('לא ידוע','Not known')]];
const field=(t,o,p,v,x='',hint='')=>`<label class="f">${t}${hint?`<small>${hint}</small>`:''}<input id="f-${o.replace(/\W/g,'-')}-${p.replace(/\W/g,'-')}" data-o="${o}" data-p="${p}" value="${v==null?'':esc(v)}" ${x}></label>`;
const numeric=(lo,hi,step=.01)=>`type="number" inputmode="decimal" min="${lo}" max="${hi}" step="${step}"`;
const choose=(t,o,p,v,opts)=>`<label class="f">${t}<select id="s-${o.replace(/\W/g,'-')}-${p.replace(/\W/g,'-')}" data-o="${o}" data-p="${p}">${opts.map(([k,n])=>`<option value="${k??''}" ${k===v?'selected':''}>${n}</option>`).join('')}</select></label>`;
const ring=s=>({home:S.home,s});
const mapOf=(r,s)=>Direction.analyse(r,s,S.home);
const WHY=()=>({north:L('כדי לחשב כיוון צריך לקבוע איפה הצפון בחדר','Set north in this room before a direction can be worked out'),shape:L('קירות החדר מצטלבים. צריך לתקן את הצורה','The walls cross each other. Fix the shape first'),home:L('כדי לחשב את הכיוון לאיראן צריך לבחור עיר או מיקום','Choose a city or location to work out the direction to Iran')});
const WARN=()=>({poor:L('הכיוון בחדר לא מדויק, ולכן נבדקה מניפה רחבה','North is uncertain in this room, so a wide fan was checked'),miss:L('יש צד שלא נמדד. מה שעובר בו מסומן כלא ידוע','One side was not measured. Anything through it is marked as not known'),sides:L('לא כל הקירות סומנו כפנימיים או חיצוניים. פתח בקיר לא מסומן נחשב כפתח החוצה','Some walls are not marked inner or outer. An opening in an unmarked wall counts as facing outside')});
const EXP=()=>L('מודל גאומטרי ניסיוני. הוא לא מוכיח שמקום אחד בטוח יותר, ולא מחליף את ההנחיות. המקורות הרשמיים שבדקנו לא מדרגים חדרים לפי כיוון.','Experimental geometry. It does not prove that one place is safer and does not replace official guidance. The official sources we read do not rank rooms by direction.');
const STATE=()=>({fits:[L('עומד בתנאים שנבדקו','Meets the checked conditions'),'ok'],ask:[L('חסרים פרטים','Details missing'),''],conflict:[L('לא עומד בתנאי','Breaks a condition'),'no'],unset:[L('לא נקבע סוג','Type not set'),'']});
const src=x=>{const s=guide.sources[x.source];return`<small>${esc(s.name[LANG])}, <bdi>${esc(s.date==='undated'?L('ללא תאריך','undated'):s.date)}</bdi></small>`};
const findings=(list,own)=>`<ul class="find">${list.map(x=>`<li class="${x.state==='no'&&x.rule.level==='prefer'?'ask':x.state}">${icon(x.state)}<span>${esc(x.rule.text[LANG])}${x.state==='ask'?` <b>${L('(לא ידוע)','(not known)')}</b>`:x.state==='no'?` <b>${x.rule.level==='prefer'?L('(לא לגמרי)','(not fully)'):L('(לא מתקיים)','(not met)')}</b>`:''}${src(x.rule)}</span></li>`).join('')}</ul>`;

/* ---------- screens ---------- */
const V={
home(){
 const r=room(S.main),inst=!matchMedia('(display-mode:standalone)').matches&&!navigator.standalone;
 const demo=Geo.room([{x:0,z:0},{x:3.6,z:0},{x:3.6,z:3},{x:0,z:3}],{north:{axis:20,acc:5},stay:{x:.6,z:2.3}});demo.walls.forEach((w,i)=>w.side=i<2?'out':'in');demo.opens=[{id:'a',wall:0,kind:'window',c:1.8,w:1,sill:1,h:1},{id:'b',wall:2,kind:'door',c:.9,w:.8,sill:0,h:2}];
 return`<div class="hero"><div class="top"><h1><bdi>SafeSpace</bdi></h1><button class="ic" data-a="go" data-to="set" aria-label="${L('הגדרות','Settings')}">${icon('set')}</button></div>
 ${plan(r||demo,{field:1,label:r?L('המרחב שנבחר','The chosen space'):L('דוגמה לתוכנית חדר','Example room plan')})}
 <p>${r?L('בהתרעה נכנסים אל','On an alert, go to'):L('דוגמה. עוד לא נבחר מרחב בבית','Example. No space chosen yet')}</p><p class="to">${r?esc(name(r)):L('לאן נכנסים בהתרעה?','Where do you go on an alert?')}</p>${r?.route.sec!=null?`<p class="num">${L(`${r.route.sec} שניות במסלול שמדדת`,`${r.route.sec} seconds on the route you timed`)}</p>`:''}
 <button class="b wide" data-a="em">${icon('em')}${L('מצב חירום','Emergency mode')}</button></div>
 <ul class="nav">${[['look','scan',L('סריקה במצלמה','Camera scan'),L('זיהוי המקום ואיפה לשבת','Recognises the place and where to sit')],['new','pen',L('מדידה ידנית','Measure by hand'),L('סימון פינות או הזנת מידות','Mark corners or enter sizes')],['rooms','rooms',L('המרחבים שלי','My safe spaces'),S.rooms.length?L(`${S.rooms.length} נשמרו בטלפון`,`${S.rooms.length} saved on this phone`):L('עוד אין חדרים','No rooms yet')],['plan','plan',L('תוכנית המיגון','My protection plan'),L('סדר העדיפות לפי ההנחיות','Order of spaces by official guidance')],['lab','dir',L('ניתוח כיווני','Directional analysis'),L('ניסיוני: איך כיוון האיום משנה את המפה','Experimental: how threat direction changes the map')],['set','set',L('הגדרות','Settings'),L('שפה, גיבוי ומחיקה','Language, backup and deletion')]].map(([to,i,t,d])=>`<li class="${to==='lab'?'exp':''}"><button data-a="go" data-to="${to}">${icon(i)}<span><b>${t}</b><small>${d}</small></span>${icon('go','flipx')}</button></li>`).join('')}</ul>
 ${inst?`<section><h2>${L('להוסיף למסך הבית','Add to the Home Screen')}</h2><p>${L('ב-Safari: כפתור השיתוף ואז "הוספה למסך הבית". כך האפליקציה נפתחת גם בלי אינטרנט והחדרים נשמרים לאורך זמן. כדאי להוסיף לפני שמזינים חדרים: מה שהוזן ב-Safari עובר רק דרך גיבוי בהגדרות.','In Safari: the Share button, then "Add to Home Screen". The app then opens offline and keeps your rooms. Do it before entering rooms: what you entered in Safari moves only through a backup in Settings.')}</p></section>`:''}
 <p class="dim">${L('כלי אישי להכנה. לא אפליקציה של פיקוד העורף, לא נבדק על ידו ולא שולח התרעות.','A personal preparation tool. Not a Home Front Command app, not reviewed by it, and it sends no alerts.')}</p>`;
},
rooms(){
 return head(L('המרחבים שלי','My safe spaces'))+(S.rooms.length?`<ul class="nav">${S.rooms.map(r=>{const t=Geo.issues(r).length;return`<li><button data-a="go" data-to="room" data-id="${r.id}"><span class="mini">${plan(r,{layers:{walls:1,opens:1,objs:0,stay:1}})}</span><span><b>${esc(name(r))}</b><small>${[KINDS()[r.facts.kind],r.facts.floor!=null?L('קומה ','Floor ')+r.facts.floor:'',t?L(`${t} פרטים חסרים`,`${t} details missing`):L('כל הפרטים מולאו','all details filled in')].filter(Boolean).join(', ')}</small></span>${icon('go','flipx')}</button></li>`}).join('')}</ul>`:`<section><h2>${L('עוד אין חדרים','No rooms yet')}</h2><p>${L('מומלץ להתחיל מהמרחב שאליו נכנסים היום בהתרעה, ואז להוסיף חלופה אחת.','Start with the space you use today, then add one alternative.')}</p></section>`)+btn('go',L('הוספת חדר','Add a room'),'go wide','data-to="new"');
},
new(){
 const n=U.n??={shape:'box',w:3.5,d:3,h:2.6};
 return head(L('חדר חדש','New room'))+`<section><h2>${L('לפי מידות','By size')}</h2><p class="dim">${L('הדרך המדויקת ביותר. מודדים במטר או בסרט מדידה.','The most accurate way. Use a tape measure.')}</p>
 <div class="seg" role="group">${[['box',L('מלבן','Rectangle')],['ell',L('צורת ר','L shape')]].map(([k,t])=>`<button data-a="shape" data-v="${k}" aria-pressed="${n.shape===k}">${t}</button>`).join('')}</div>
 <div class="two">${field(L('רוחב במטרים','Width in metres'),'new','w',n.w,numeric(.8,30))}${field(L('אורך במטרים','Length in metres'),'new','d',n.d,numeric(.8,30))}</div>${field(L('גובה התקרה במטרים','Ceiling height in metres'),'new','h',n.h,numeric(1.5,10))}${btn('make',L('יצירת החדר','Create the room'),'go wide')}</section>
 <section><h2>${L('מדידה במצלמה','Measure with the camera')}</h2><p>${L('עומדים במקום אחד באמצע החדר ומכוונים אל כל פינה על הרצפה. הטלפון מחשב מרחק לפי זווית ההטיה, והמצפן קובע את הצפון.','Stand in one spot and aim at each floor corner. The phone works out distance from its tilt, and the compass sets north.')}</p><p class="dim">${L('זו מדידה משוערת: הטיה של מעלה אחת היא כ-14 ס״מ במרחק 3 מטרים. אחרי סימון הפינות סורקים את החדר, ונקודות ממלאות אותו כמו בסריקת LiDAR. זו הדמיה, בלי זיהוי אוטומטי של רהיטים. דלתות, חלונות וחפצים מסמנים ביד.','This is an estimate: one degree of tilt is about 14 cm at 3 metres. After the corners you scan the room, and points fill it like a LiDAR scan. It is a simulation, with no automatic furniture detection. You mark doors, windows and objects yourself.')}</p>${btn('cam',L('התחלת מדידה','Start measuring'),'wide','data-m="measure"')}</section>`;
},
room(){
 const r=room(),exp=U.lay.map||U.lay.from||U.lay.to,map=exp?mapOf(r,S.a):null,is=Geo.issues(r);
 const todo={sized:[L('לאשר שהמידות נכונות','Confirm the measurements'),'sizedok'],door:[L('לסמן את הדלת','Mark the door'),'edit'],north:[L('לקבוע איפה הצפון','Set north'),'north'],northPoor:[L('הצפון לא מדויק. כדאי למדוד שוב','North is uncertain. Measure it again'),'north'],miss:[L('צד אחד לא נמדד','One side was not measured'),'edit'],sides:[L('לסמן קירות פנימיים וחיצוניים','Mark inner and outer walls'),'edit'],kind:[L('לבחור סוג מרחב','Choose the type of space'),'facts']};
 const chips=[...(r.scan&&U.tab==='3d'?[['scan',L('נקודות סריקה','Scan points')]]:[]),['walls',L('קירות','Walls')],['opens',L('חלונות ודלתות','Windows and doors')],['objs',L('חפצים','Objects')],['stay',L('נקודת שהייה','Staying point')],['map',L('מפה כיוונית','Direction map')],['from',L('כיוון המקור','Source')],['to',L('כיוון התנועה','Travel')]];
 return head(name(r),`<button class="ic" data-a="edit" aria-label="${L('עריכת התוכנית','Edit the plan')}">${icon('pen')}</button>`)+
 `<div class="seg" role="group">${[['plan',L('תוכנית','Floor plan')],['3d',L('תלת-ממד','3D')],['live',L('מצלמה','Camera')]].map(([k,t])=>`<button data-a="tab" data-v="${k}" aria-pressed="${U.tab===k}">${t}</button>`).join('')}</div>
 <div style="margin-top:12px">${U.tab==='3d'?`<canvas class="v3" id="v3" tabindex="0" role="img" aria-label="${L('מודל תלת-ממדי. אפשר לסובב עם החצים','3D model. Turn it with the arrow keys')}"></canvas>`:plan(r,{id:'tap',map,layers:{...U.lay,roles:U.lay.from},pts:U.pt?[U.pt]:[]})}</div>
 <div class="chips" style="margin-top:8px">${chips.map(([k,t])=>`<button data-a="layer" data-v="${k}" aria-pressed="${!!U.lay[k]}">${t}</button>`).join('')}</div>
 ${exp?map.error?`<p class="exper" style="margin-top:12px">${WHY()[map.error]}</p>`:`<div class="exper" style="margin-top:12px"><h3>${L('שכבה ניסיונית','Experimental layer')}</h3>${dirs(map)}${legend()}</div>`:''}
 ${U.tab==='3d'?`<section>${r.scan?`<h2>${L('סריקה','Scan')}</h2><div class="ramp"><span>${L('קרוב','Near')}</span><i></i><span>${L('רחוק','Far')}</span></div><p class="dim">${L('כל נקודה היא כיוון שהמצלמה ראתה. המרחק מחושב מהקירות והחפצים שסימנת, ולכן זו הדמיה ולא מדידת LiDAR. חפץ שלא סומן לא יופיע.','Each point is a direction the camera faced. Its distance is worked out from the walls and objects you marked, so this is a simulation, not a LiDAR measurement. An object you did not mark will not show.')}</p>`:''}${btn('tab',r.scan?L('סריקה מחדש','Scan again'):L('סריקת החדר','Scan the room'),r.scan?'wide':'go wide','data-v="scan"')}</section>`:''}
 <section id="point">${U.pt?pointCard(r,U.pt):`<p class="dim">${L('נגיעה ברצפה בודקת נקודה בחדר.','Tap the floor to check a point.')}</p>`}</section>
 ${is.length?`<section><h2>${L('מה עוד חסר','Still missing')}</h2><ul class="nav">${is.map(k=>`<li><button data-a="${todo[k][1]}">${icon('ask')}<span><b>${todo[k][0]}</b></span>${icon('go','flipx')}</button></li>`).join('')}</ul></section>`:''}
 <section><h2>${L('פרטי המרחב','About this space')}</h2><dl>${[[L('סוג','Type'),KINDS()[r.facts.kind]],[L('קומה','Floor'),r.facts.floor==null?null:`${r.facts.floor}${r.facts.floors?L(` מתוך ${r.facts.floors}`,` of ${r.facts.floors}`):''}`],[L('שטח','Area'),`${m1(Geo.area(r))} ${L('מ״ר','m²')}`],[L('מידות','Measurements'),r.sized?L('אושרו','confirmed'):r.how==='camera'?L('נמדדו במצלמה, טרם אושרו','measured by camera, not confirmed'):L('הוזנו, טרם אושרו','entered, not confirmed')],[L('צפון','North'),r.north?{good:L('נקבע','set'),fair:L('נקבע בקירוב','set roughly'),poor:L('לא מדויק','uncertain')}[Geo.quality(r.north)]+(Geo.known(r.north.acc)?` (±${Math.round(r.north.acc)}°)`:''):null],[L('מסלול','Route'),r.route.sec==null?null:L(`${r.route.sec} שניות`,`${r.route.sec} seconds`)]].map(([a,b])=>`<dt>${a}</dt><dd class="num">${esc(b??L('לא ידוע','not known'))}</dd>`).join('')}</dl>
 <div class="row">${btn('facts',L('עדכון פרטים','Update details'))}${btn('edit',L('עריכת התוכנית','Edit the plan'))}${btn('north',L('קביעת צפון','Set north'))}${btn('route',L('מסלול הגעה','Route'))}</div></section>
 <section>${btn('del',L('מחיקת החדר','Delete this room'),'wide warn')}</section>`;
},
edit(){
 const r=room();
 return head(L('עריכת התוכנית','Edit the plan'),`<button class="ic" data-a="undo" ${U.undo.length?'':'disabled style="opacity:.3"'} aria-label="${L('ביטול הפעולה האחרונה','Undo')}">${icon('undo')}</button>`)+
 `<p class="dim">${L('נגיעה בקיר פותחת אותו. גוררים פינות וחפצים.','Tap a wall to open it. Drag corners and objects.')}</p>${plan(r,{id:'ed',edit:1,frame:U.drag?.frame,sel:U.sel})}
 <p class="dim num" id="dims">${r.walls.map((_,i)=>m1(Geo.wallLen(r,i))).join(' × ')} ${L('מ׳','m')}</p>
 <p class="dim">${L('קו דק: קיר פנימי. קו עבה: קיר חיצוני. קו מקוטע: לא ידוע. נקודות: צד שלא נמדד.','Thin line: inner wall. Thick: outer wall. Dashed: not known. Dotted: side not measured.')}</p>
 <div class="chips">${r.walls.map((w,i)=>`<button data-a="wall" data-i="${i}">${L('קיר','Wall')} ${i+1}</button>`).join('')}</div>
 <div class="row">${btn('addobj',L('הוספת חפץ','Add an object'))}${btn('straight',L('יישור זוויות','Square the corners'))}</div>
 ${r.objs.length?`<div class="chips">${r.objs.map(o=>`<button data-a="obj" data-id="${o.id}">${OBJ()[o.kind]}</button>`).join('')}</div>`:''}
 <section>${field(L('גובה התקרה במטרים','Ceiling height in metres'),'room','h',r.h,numeric(1.5,10))}<label class="chk"><input type="checkbox" data-o="room" data-p="sized" ${r.sized?'checked':''}>${L('בדקתי שהמידות נכונות','I checked that the measurements are right')}</label>${btn('back',L('סיום','Done'),'go wide')}</section>`;
},
lab(){
 const r=room()||S.rooms[0];
 if(!r)return head(L('ניתוח כיווני','Directional analysis'))+`<section><div class="exper"><h3>${L('ניסיוני','Experimental')}</h3><p>${EXP()}</p></div><p>${L('כדי לראות מפה צריך חדר אחד לפחות.','You need at least one room to see a map.')}</p>${btn('go',L('הוספת חדר','Add a room'),'go wide','data-to="new"')}</section>`;
 if(U.id!==r.id)U.undo=[];U.id=r.id;if(!U.pair)U.which='a';const A=mapOf(r,S.a),B=U.pair?mapOf(r,S.b):null,s=S[U.which],M=U.which==='a'?A:B,lay={walls:1,opens:1,objs:1,map:1,from:1,to:1,roles:1,stay:0};
 return head(L('ניתוח כיווני','Directional analysis'))+`<div class="exper"><p>${EXP()}</p></div>
 ${S.rooms.length>1?`<div class="chips" style="margin-top:12px">${S.rooms.map(q=>`<button data-a="labroom" data-id="${q.id}" aria-pressed="${q.id===r.id}">${esc(name(q))}</button>`).join('')}</div>`:''}
 <div style="margin-top:12px">${U.pair?`<div class="pair">${[['a',A,L('תרחיש א','Scenario A')],['b',B,L('תרחיש ב','Scenario B')]].map(([k,m,t])=>`<div><h3>${t}</h3>${plan(r,{map:m,layers:lay})}<p class="dim num" style="text-align:center">${m.error?'':L(`ממקור ${deg(m.dir.from)}`,`from ${deg(m.dir.from)}`)}</p></div>`).join('')}</div>${!A.error&&!B.error?`<p class="num">${L(`${Math.round(100*Direction.changed(A,B)/Math.max(1,A.cells.length))}% משטח הרצפה עוברים לקבוצה אחרת בין שני התרחישים.`,`${Math.round(100*Direction.changed(A,B)/Math.max(1,A.cells.length))}% of the floor changes group between the two scenarios.`)}</p>`:''}`:plan(r,{id:'tap',map:A,layers:lay,pts:U.pts})}</div>
 ${M.error?`<div class="exper" style="margin-top:12px"><p>${WHY()[M.error]}</p>${M.error==='north'?btn('north',L('קביעת צפון','Set north')):''}</div>`:`${dirs(M)}${legend()}${M.warn.map(w=>`<p class="dim">${WARN()[w]}</p>`).join('')}`}
 <section><h2>${L('מאיפה מגיע האיום','Where the threat comes from')}</h2>${U.pair?`<div class="seg exp" role="group">${[['a',L('תרחיש א','Scenario A')],['b',L('תרחיש ב','Scenario B')]].map(([k,t])=>`<button data-a="which" data-v="${k}" aria-pressed="${U.which===k}">${t}</button>`).join('')}</div>`:''}
 <div class="chips">${[['iran',L('איראן','Iran')],['east',L('מזרח','East')],['west',L('מערב','West')],['north',L('צפון','North')],['south',L('דרום','South')],['custom',L('כיוון אחר','Other')]].map(([k,t])=>`<button data-a="scen" data-v="${k}" aria-pressed="${s.kind===k}">${t}</button>`).join('')}</div>
 ${s.kind==='iran'?`<p class="dim">${L('איראן היא גזרה רחבה, לא נקודה. מישראל היא נפרשת על עשרות מעלות. בוחרים עיר כנקודת ייחוס גאוגרפית בלבד, לא כאתר שיגור.','Iran is a wide sector, not a point. Seen from Israel it spans tens of degrees. The city is only a geographic reference, not a launch site.')}</p><div class="two">${choose(L('נקודת ייחוס','Reference point'),'sc','ref',s.ref,[['tehran',L('טהרן','Tehran')],['tabriz',L('תבריז','Tabriz')],['kermanshah',L('כרמאנשאה','Kermanshah')],['shiraz',L('שיראז','Shiraz')]])}${choose(L('המיקום שלך','Your location'),'home','city',homeCity(),[[null,S.home&&!homeCity()?L('המיקום שנמדד','Measured location'):L('לא נבחר','Not chosen')],['jerusalem',L('ירושלים','Jerusalem')],['telaviv',L('תל אביב','Tel Aviv')],['haifa',L('חיפה','Haifa')],['beersheva',L('באר שבע','Beersheba')],['tiberias',L('טבריה','Tiberias')],['eilat',L('אילת','Eilat')]])}</div>${btn('locate',L('לפי המיקום של הטלפון','Use this phone’s location'))}`:''}
 <label class="f">${L('כיוון המקור במעלות','Source direction in degrees')}<small>${s.fix!=null&&s.kind!=='custom'?L('תוקן ידנית','corrected by hand'):L('0 צפון, 90 מזרח, 180 דרום, 270 מערב','0 north, 90 east, 180 south, 270 west')}</small><input type="range" id="bear" min="0" max="359" step="1" value="${Math.round(Direction.resolve(s,S.home)?.from??s.deg)}"></label>${s.fix!=null&&s.kind!=='custom'?btn('unfix',L('ביטול התיקון','Remove the correction')):''}
 <label class="f">${L('כמה הכיוון עשוי לסטות לכל צד','How far the direction may vary to each side')}<small class="num" id="uncv">±${s.unc}°</small><input type="range" id="unc" min="0" max="60" step="5" value="${s.unc}"></label></section>
 <section><div class="row">${btn('pair',U.pair?L('חזרה למפה אחת','Back to one map'):L('השוואת שני תרחישים','Compare two scenarios'))}</div>${U.pair?'':`<h2>${L('השוואת נקודות','Compare points')}</h2><p class="dim">${L('נוגעים בעד שלוש נקודות על המפה.','Tap up to three points on the map.')}</p>${U.pts.length&&!A.error?`<div style="overflow-x:auto"><table><tr><th></th>${Object.values(CATS()).map(t=>`<th>${t}</th>`).join('')}</tr>${U.pts.map((p,i)=>{const f=A.at(p),q=n=>Math.round(100*n/f.lines)+'%';return`<tr class="num"><th>${i+1}</th><td>${q(f.open)}</td><td>${q(f.object)}</td><td>${q(f.wall+f.ceiling+f.indoor)}</td><td>${q(f.unknown)}</td></tr>`}).join('')}</table></div><p class="dim">${L('האחוזים הם חלק מהקווים שנבדקו, לא סיכוי לפגיעה ולא ציון בטיחות.','Percentages are shares of the lines checked, not a chance of harm and not a safety score.')}</p>${btn('clearpts',L('ניקוי הנקודות','Clear points'))}`:''}`}</section>
 <section><details><summary>${L('איך זה מחושב ומה זה לא יודע','How it works and what it cannot know')}</summary><p>${L('מכל נקודה בגובה 80 ס״מ נשלחים קווים ישרים לעבר המקור. הם מכסים את הסטייה שבחרת ועוד אי הדיוק של המצפן, ובגובה הם מכסים טווח קבוע של 0 עד 75 מעלות, כי זווית הירידה לא ידועה. זה טווח בדיקה, לא תחזית.','From each point, 80 cm above the floor, straight lines go toward the source. They cover the variation you chose plus the compass error, and a fixed range of 0 to 75 degrees upward, because the descent angle is not known. It is a range to check, not a forecast.')}</p><p style="margin-top:8px">${L('המודל לא יודע דבר על הדף, רסיסים, חדירה, חוזק קירות או נקודת הפגיעה. פיצוץ יכול לקרות בכל צד של הבית, ורסיסי יירוט נופלים בפיזור אקראי. חפץ גדול שמסתיר קו הוא מכשול גאומטרי, לא מחסה.','The model knows nothing about blast, fragments, penetration, wall strength or the point of impact. An explosion can happen on any side of the home, and interception debris falls at random. A large object that blocks a line is a geometric obstacle, not a shelter.')}</p></details></section>`;
},
plan(){
 if(!guide)return head(L('תוכנית המיגון','My protection plan'))+`<section><p>${L('מאגר ההנחיות לא נטען. כדאי לסגור ולפתוח את האפליקציה.','The guidance file did not load. Close and reopen the app.')}</p></section>`;
 const a=Safety.rank(guide,S.rooms,S.alert);
 return head(L('תוכנית המיגון','My protection plan'))+`<section><p>${L('הסדר נקבע לפי סדר העדיפות בהנחיות, הזמן שיש לך והתנאים של כל מרחב. זה לא ציון בטיחות, והכיוון לא משפיע עליו.','The order follows official priority, the time you have, and each space’s conditions. It is not a safety score, and direction does not affect it.')}</p>${field(L('כמה זמן יש אצלכם מההתרעה, בשניות','Time you have after an alert, in seconds'),'plan','alert',S.alert,numeric(0,1200,1),L('לפי אזור המגורים, באתר או באפליקציה של פיקוד העורף','By area, on the Home Front Command site or app'))}</section>
 ${a.map((x,i)=>{const r=x.room,[t,c]=STATE()[x.state];return`<section><h2>${i+1}. ${esc(name(r))}</h2><p><span class="tag ${c}">${t}</span>${x.late?` <span class="tag no">${L('רחוק מהזמן שיש','Farther than the time you have')}</span>`:x.late==null&&x.kind?` <span class="tag">${L('זמן ההגעה לא ידוע','Travel time not known')}</span>`:''}</p>${x.kind?`<p>${esc(guide.order[x.order].text[LANG])}</p>`:''}${x.list.length?`<details ${i?'':'open'}><summary>${L('מה נבדק','What was checked')}</summary>${findings(x.list)}</details>`:''}<div class="row">${S.main===r.id?btn('',L('המרחב הראשי','Main space'),'go','disabled'):btn('main',L('לבחור כראשי','Make it the main space'),'',`data-id="${r.id}"`)}${S.backup===r.id?btn('',L('החלופה','The backup'),'go','disabled'):btn('backup',L('לבחור כחלופה','Make it the backup'),'',`data-id="${r.id}"`)}${btn('go',L('פתיחה','Open'),'',`data-to="room" data-id="${r.id}"`)}</div></section>`}).join('')||`<section><p>${L('מוסיפים חדר, וההשוואה תופיע כאן.','Add a room and the comparison appears here.')}</p>${btn('go',L('הוספת חדר','Add a room'),'go wide','data-to="new"')}</section>`}
 ${room(S.main)?`<section><h2>${L('להכין מראש','Prepare in advance')}</h2><ul class="find">${guide.prepare.filter(p=>p.kinds.includes(room(S.main).facts.kind||'plain')).map(p=>`<li class="ok">${icon('ok')}<span>${esc(p.text[LANG])}${src(p)}</span></li>`).join('')}</ul></section><section><h2>${L('כרטיס חירום כתמונה','Emergency card as a picture')}</h2><p>${L('שומרים בתמונות או מדפיסים ותולים ליד הדלת. הוא זמין גם אם האפליקציה לא נפתחת.','Save it to Photos or print it and hang it by the door. It works even if the app does not open.')}</p>${btn('card',L('הכנת הכרטיס','Make the card'),'wide')}</section>`:''}
 <section><details><summary>${L('המקורות','Sources')}</summary>${Object.values(guide.sources).map(s=>`<p style="margin-bottom:12px"><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.name[LANG])}</a><br><small class="dim">${L('פורסם','Published')}: <bdi>${s.date==='undated'?L('ללא תאריך','undated'):esc(s.date)}</bdi>. ${L('נבדק','Checked')}: <bdi>${esc(s.checked)}</bdi>. ${esc(s.note[LANG])}</small></p>`).join('')}<p class="dim">${L('ההנחיות משתנות. הגרסה הקובעת היא זו שמפרסם פיקוד העורף.','Guidance changes. The version that counts is the one the Home Front Command publishes.')} <a href="https://www.oref.org.il/" target="_blank" rel="noopener">oref.org.il</a></p></details></section>`;
},
em(){
 const r=room(S.main),b=room(S.backup),kind=r?.facts.kind||'plain',acts=guide?(U.em==='home'?(r?Safety.actions(guide,kind):guide.away.filter(a=>a.where==='building').concat(guide.actions.filter(a=>a.id==='a-stay'))):guide.away.filter(a=>a.where===U.em)):[];
 const offline=[{text:{he:'להיכנס למרחב המוגן הטוב ביותר שאפשר להגיע אליו בזמן',en:'Enter the best protected space you can reach in time'}},{text:{he:'להישאר עד הנחיה מפורשת של פיקוד העורף',en:'Stay until the Home Front Command says you may leave'}}];
 return`<header><h1>${L('מצב חירום','Emergency mode')}</h1><button class="ic" data-a="home" aria-label="${L('יציאה ממצב חירום','Leave emergency mode')}">${icon('x')}</button></header>
 <div class="seg" role="group">${[['home',L('בבית','Home')],['building',L('בבניין אחר','Other building')],['out',L('בחוץ','Outside')],['car',L('ברכב','In a car')]].map(([k,t])=>`<button data-a="emw" data-v="${k}" aria-pressed="${U.em===k}">${t}</button>`).join('')}</div>
 ${U.em==='home'&&r?`<div><p class="to">${esc(name(r))}</p>${r.route.text?`<p class="route">${esc(r.route.text)}</p>`:''}</div>`:''}
 <ol>${(acts.length?acts:offline).map(a=>`<li>${esc(a.text[LANG])}</li>`).join('')}</ol>
 ${U.em==='home'&&r?`<div>${plan(r,{field:1,layers:{walls:1,opens:1,objs:1,stay:1}})}<p class="dim" style="text-align:center">${r.stay?L('העיגול הלבן הוא נקודת השהייה שבחרתם','The white circle is the staying point you chose'):L('לא נבחרה נקודת שהייה','No staying point chosen')}</p></div>${b?btn('swap',L(`החלופה: ${esc(name(b))}`,`Backup: ${esc(name(b))}`),'wide'):''}
 <details><summary>${L('שכבה ניסיונית, לא חלק מההנחיות','Experimental layer, not part of the guidance')}</summary><div class="exper"><p>${EXP()}</p><div id="emx">${btn('emx',L('הצגה','Show'))}</div></div></details>`:U.em==='home'?`<p>${L('עוד לא נבחר מרחב ראשי. אלה ההנחיות הכלליות.','No main space has been chosen. This is the general guidance.')}</p>`:''}
 <p class="dim">${L('ההתרעות וההנחיות הקובעות הן של פיקוד העורף. מוקד','Alerts and binding instructions come from the Home Front Command. Hotline')} <a href="tel:104">104</a></p>`;
},
set(){
 return head(L('הגדרות','Settings'))+`<section><h2>${L('שפה','Language')}</h2><div class="seg" role="group"><button data-a="lang" data-v="he" aria-pressed="${LANG==='he'}">עברית</button><button data-a="lang" data-v="en" aria-pressed="${LANG==='en'}">English</button></div></section>
 <section><h2>${L('הנתונים שלך','Your data')}</h2><p>${L('החדרים, התוכנית והמיקום נשמרים רק בטלפון הזה. שום דבר לא נשלח לשרת. תמונות מהמצלמה נבדקות בטלפון ונמחקות מיד.','Rooms, plan and location stay on this phone only. Nothing is sent to a server. Camera pictures are checked on the phone and dropped at once.')}</p><p class="dim">${L('ההגנה על הנתונים היא הנעילה של הטלפון. מחיקת האפליקציה ממסך הבית או ניקוי נתוני Safari מוחקים גם אותם, ולכן כדאי לשמור גיבוי. קובץ הגיבוי אינו מוצפן.','Your phone lock protects the data. Removing the app or clearing Safari data deletes it, so keep a backup. The backup file is not encrypted.')}</p>
 <div class="row">${btn('export',L('ייצוא גיבוי','Export a backup'))}<label class="b">${L('טעינת גיבוי','Load a backup')}<input type="file" id="imp" accept=".json,application/json" style="position:absolute;opacity:0;width:1px;height:1px"></label></div><div id="out"></div></section>
 <section>${btn('wipe',L('מחיקת כל הנתונים','Delete all data'),'wide warn')}</section>
 <section><h2>${L('מה האפליקציה לא עושה','What this app does not do')}</h2><p>${L('היא לא שולחת התרעות, לא בודקת חוזק של קירות ולא קובעת שמקום בטוח. היא לא אושרה על ידי פיקוד העורף, ומומחה מיגון עוד לא בדק אותה.','It sends no alerts, does not test wall strength and does not certify any place as safe. It is not approved by the Home Front Command, and no protection expert has reviewed it yet.')}</p>${guide?`<p class="dim">${L('מאגר הנחיות','Guidance file')}: <bdi>${esc(guide.version)}</bdi></p>`:''}</section>`;
},
cam(){return camView()},look(){return lookView()}
};
const homeCity=()=>S.home&&Object.keys(Direction.HOMES).find(k=>Direction.HOMES[k][0]===S.home[0]&&Direction.HOMES[k][1]===S.home[1])||null;
const dirs=m=>`<dl class="num" style="margin-block:12px"><dt>${L('מגיע מ','Comes from')}</dt><dd><span id="dfrom">${deg(m.dir.from)}, ${compassWord(m.dir.from)}</span></dd><dt>${L('נע אל','Travels toward')}</dt><dd><span id="dto">${deg(m.dir.to)}, ${compassWord(m.dir.to)}</span></dd><dt>${L('מניפה שנבדקה','Fan checked')}</dt><dd>±${Math.round(m.half)}°</dd></dl>`;
function pointCard(r,p){
 const near=r.walls.map((w,i)=>({w,i,d:Geo.toWall(r,i,p).d})).sort((a,b)=>a.d-b.d).slice(0,2),map=mapOf(r,S.a),pos=guide?Safety.position(guide,r,p):[],cat=map.error?null:map.at(p),side=w=>w.miss?L('לא נמדד','not measured'):w.side==='in'?L('פנימי','inner'):w.side==='out'?L('חיצוני','outer'):L('לא ידוע אם פנימי או חיצוני','not known if inner or outer');
 const op=r.opens.map(o=>({o,d:Geo.dist(p,Geo.along(r,o.wall,o.c))})).sort((a,b)=>a.d-b.d)[0],unk=[r.walls.some(w=>!w.mat)&&L('חומר הקירות','wall material'),r.walls.some(w=>!w.side)&&L('אילו קירות חיצוניים','which walls are outer'),r.facts.shatter==null&&L('זכוכית או קרמיקה בחדר','glass or ceramics in the room'),r.objs.some(o=>o.fall==null)&&L('אילו חפצים עלולים ליפול','which objects may fall')].filter(Boolean);
 return`<h2>${L('הנקודה שנבחרה','The chosen point')}</h2><p>${near.map(n=>L(`${m1(n.d)} מ׳ מקיר ${n.i+1} (${side(n.w)})`,`${m1(n.d)} m from wall ${n.i+1} (${side(n.w)})`)).join(', ')}${op?`. ${L(`${m1(op.d)} מ׳ מהפתח הקרוב: ${OPEN()[op.o.kind]}`,`${m1(op.d)} m from the nearest opening: ${OPEN()[op.o.kind].toLowerCase()}`)}`:''}.</p>
 <div class="off"><h3>${L('לפי ההנחיות הרשמיות','By official guidance')}</h3>${!r.facts.kind?`<p>${L('בוחרים סוג מרחב כדי לבדוק את הנקודה.','Choose the type of space to check this point.')}</p>`:pos.length?findings(pos.map(x=>({...x,rule:{...x.rule,level:'must'}}))):`<p>${L('בחדר מדרגות ההנחיה היא לשהות על המדרגות עצמן, ולא בחלל הקומה.','In a stairwell the guidance is to stay on the stairs themselves, not in the lobby.')}</p>`}</div>
 <div class="exper"><h3>${L('ניסיוני: כיוון האיום','Experimental: threat direction')}</h3>${cat?`<p><b>${CATS()[cat.cat]}</b>. ${L(`מתוך ${cat.lines} קווים לעבר ${deg(map.dir.from)}: ${cat.open} הגיעו ישר לפתח, ${cat.object} לפתח שמאחורי חפץ, ${cat.wall+cat.ceiling+cat.indoor} פגשו קיר, תקרה או פתח פנימי, ו-${cat.unknown} יצאו דרך צד שלא נמדד.`,`Of ${cat.lines} lines toward ${deg(map.dir.from)}: ${cat.open} reached an opening directly, ${cat.object} an opening behind an object, ${cat.wall+cat.ceiling+cat.indoor} met a wall, ceiling or inner opening, and ${cat.unknown} left through an unmeasured side.`)}</p>${cat.objs.size?`<p>${L('חפץ שמסתיר קו הוא לא מחסה. הוא עלול ליפול או להתנפץ.','An object that blocks a line is not a shelter. It may fall or shatter.')}</p>`:''}`:`<p>${WHY()[map.error]}</p>`}<p class="dim">${L('גאומטריה בלבד. לא ראיה לבטיחות.','Geometry only. Not evidence of safety.')}</p></div>
 ${unk.length?`<p><b>${L('לא ניתן לאמת','Cannot be verified')}:</b> ${unk.join(', ')}.</p>`:''}
 <div class="row">${btn('stay',L('לקבוע כנקודת שהייה','Use as the staying point'),'go')}${btn('suggest',L('הצעה לפי ההנחיות','Suggest by guidance'))}</div>`;
}

/* ---------- camera: measuring and live view ---------- */
function camView(){
 const c=U.c;
 if(c.step==='start')return head(c.m==='scan'?L('סריקת החדר','Scan the room'):c.m==='live'?L('מבט במצלמה','Camera view'):L('מדידה במצלמה','Measure with the camera'))+`<section><p>${c.m==='scan'?L('עומדים באמצע החדר, או בנקודה שסימנת בתוכנית, ומסובבים את הטלפון לאט לכל הכיוונים. הנקודות מראות מה כבר נסרק, והצבע מראה מה קרוב ומה רחוק.','Stand in the middle of the room, or at the point you tapped on the plan, and turn the phone slowly in every direction. Points show what has been scanned, and their colour shows near and far.'):c.m==='live'?L('התוכנית תוצג על תמונת המצלמה, לפי המצפן. עומדים בערך במרכז החדר או בנקודה שנבחרה. הטלפון יודע לאן הוא פונה, אבל לא עוקב אחרי צעדים, ולכן צריך להישאר במקום.','The plan is drawn over the camera picture using the compass. Stand about the middle of the room or at the chosen point. The phone knows where it faces but does not track steps, so stay in place.'):L('בוחרים מקום שממנו רואים את כל הפינות, ונשארים בו עד הסוף.','Choose a spot that sees every corner, and stay there to the end.')}</p>${c.m==='live'?'':field(L('גובה המצלמה מהרצפה, במטרים','Camera height above the floor, in metres'),'cam','eye',c.eye,numeric(.5,2.2),L('מודדים פעם אחת בסרט מדידה. בדרך כלל סביב 1.4','Measure once with a tape. Usually about 1.4'))}<p class="dim">${L('האייפון יבקש גישה לתנועה ולמצלמה. התמונה נשארת על המסך בלבד ולא נשמרת.','The iPhone asks for motion and camera access. The picture stays on screen and is not saved.')}</p>${btn('camgo',L('המשך','Continue'),'go wide')}</section>`;
 if(c.step==='none')return head(L('אין גישה לחיישנים','No sensor access'))+`<section><p>${L('הדפדפן לא נתן נתוני תנועה או תמונה. זה קורה אם ההרשאה נדחתה, או אם האפליקציה נפתחה בתוך אפליקציה אחרת. כדאי לפתוח אותה מ-Safari או ממסך הבית ולנסות שוב.','The browser gave no motion data or picture. This happens if access was declined or the app was opened inside another app. Open it from Safari or the Home Screen and try again.')}</p>${btn('camgo',L('ניסיון נוסף','Try again'),'wide')}${c.m==='live'?'':btn('go',L('הזנת מידות במקום','Enter sizes instead'),'go wide','data-to="new"')}</section>`;
 const text={flat:L('מחזיקים את הטלפון שטוח, מסך כלפי מעלה, ומסתובבים לאט','Hold the phone flat, screen up, and turn slowly'),corners:L('מכוונים אל פינה על הרצפה ומסמנים. ממשיכים לפי הסדר סביב החדר','Aim at a floor corner and mark it. Go around the room in order'),opens:c.p1?L('עכשיו אל הפינה הנגדית למעלה','Now the opposite upper corner'):L('מכוונים אל הפינה התחתונה של דלת או חלון','Aim at a lower corner of a door or window'),scan:L('מסובבים את הטלפון לאט. גם לרצפה, גם לתקרה','Turn the phone slowly. Cover the floor and ceiling too'),live:L('מזיזים את הטלפון לאט. הקווים הם התוכנית שלך','Move the phone slowly. The lines are your plan')}[c.step];
 return`<div class="cam"><video playsinline muted autoplay></video>${['live','scan'].includes(c.step)?'<canvas id="ov"></canvas>':''}${c.step==='scan'?'<canvas class="mini map" id="mini3"></canvas>':''}<div class="bar"><p>${text}</p><button class="ic" data-a="back" aria-label="${L('סגירה','Close')}">${icon('x')}</button></div>
 ${['corners','opens'].includes(c.step)?`<svg class="aim" viewBox="0 0 64 64" aria-hidden="true"><path d="M32 4v20M32 40v20M4 32h20M40 32h20"/><circle cx="32" cy="32" r="2" fill="#fff"/></svg><div class="mini" id="mini"></div>`:''}
 <div class="panel"><p class="read num" id="read">&nbsp;</p>${{flat:`<div class="row">${btn('camnext',L('המשך','Continue'),'go','id="next" disabled')}${btn('camskip',L('בלי מצפן','Skip the compass'))}</div>`,
 corners:`<div class="row">${btn('mark',L('סימון פינה','Mark corner'),'go','id="mark"')}${btn('unmark',L('ביטול','Undo'),'',c.pts.length?'':'disabled')}</div><label class="chk"><input type="checkbox" id="missing" ${c.missNext?'checked':''}>${L('הצד עד הפינה הבאה לא נראה מכאן','The side to the next corner is not visible from here')}</label>${btn('camclose',L(`סגירת החדר (${c.pts.length} פינות)`,`Close the room (${c.pts.length} corners)`),'',Geo.simple(c.pts)?'':'disabled')}`,
 opens:`<div class="seg" role="group">${Object.entries(OPEN()).map(([k,t])=>`<button data-a="okind" data-v="${k}" aria-pressed="${c.kind===k}">${t}</button>`).join('')}</div><div class="row">${btn('omark',c.p1?L('סימון פינה עליונה','Mark upper corner'):L('סימון פינה תחתונה','Mark lower corner'),'go','id="mark"')}${btn('camscan',L(`המשך לסריקה (${c.room?.opens.length||0} פתחים)`,`Go on to scan (${c.room?.opens.length||0} openings)`))}</div>`,
 scan:`<progress id="done" max="1" value="0" aria-label="${L('כמה נסרק','Scanned so far')}"></progress><p class="dim">${L('הדמיה לפי זווית הטלפון והקירות שסימנת. התמונה לא נשמרת.','A simulation from the phone angle and the walls you marked. The picture is not saved.')}</p>${btn('camsave',L('סיום ושמירה','Finish and save'),'wide','id="fin"')}`,
 live:`<label class="f">${L('התאמת גודל התמונה','Match the picture size')}<input type="range" id="fov" min="50" max="85" value="${c.fov}"></label><p class="dim">${L('הצגה משוערת. המקור מוצג על קו האופק כי זווית הירידה לא ידועה.','Approximate view. The source sits on the horizon because the descent angle is not known.')}</p>`}[c.step]}</div></div>`;
}
/* A room whose corners were all marked is kept when the camera closes for any reason. */
function rescue(){
 const c=U.c,r=U.at==='cam'&&c.m==='measure'&&c.room;if(!r)return false;
 leaveCam();if(c.bits?.some(Boolean))r.scan={at:c.at,eye:c.eye,bits:Scan.pack(c.bits)};
 put(r);if(!S.main){S.main=r.id;save()}U.at='room';U.id=r.id;U.undo=[];U.pt=null;U.tab='3d';history.replaceState({at:'room',id:r.id},'');draw();return true;
}
/* A call, a locked screen or another app. The phone may start a new yaw frame afterwards, so corners from before are dropped. */
function cut(){
 if(U.at==='look')return lookCut();if(U.at!=='cam')return;if(rescue())return toast(L('המדידה נקטעה. החדר נשמר','The measurement was interrupted. The room was saved'),5000);
 const c=U.c,had=c.pts.length;leaveCam();Object.assign(c,{step:'start',pts:[],miss:[],p1:null,now:null});draw();if(had)toast(L('המדידה נקטעה. מסמנים את הפינות מההתחלה','The measurement was interrupted. Mark the corners again'),5000);
}
Cam.lost=cut;
function leaveCam(){Cam.stop();Sense.stop();cancelAnimationFrame(U.raf);U.raf=0}
async function camGo(){
 const c=U.c,ok=await Sense.start();if(U.at!=='cam')return leaveCam();
 if(!ok){c.step='none';return draw()}
 c.step='flat';draw();const v=await Cam.start($('.cam video'));
 if(U.at!=='cam')return leaveCam();
 if(!v){leaveCam();c.step='none';return draw()}
 cancelAnimationFrame(U.raf);tick();
}
function camStep(step){U.c.step=step;draw()}
function tick(){
 if(U.at!=='cam')return;U.raf=requestAnimationFrame(tick);
 const c=U.c,a=Sense.att,t=$('#read');if(!a||!t)return;
 if(Date.now()-Sense.seen>1500){c.now=null;if($('#mark'))$('#mark').disabled=true;t.textContent=L('החיישן הפסיק להגיב. להזיז מעט את הטלפון','The motion sensor stopped. Move the phone a little');return}
 if(c.step==='flat'){
  const g=Sense.aligner,q=g.result;t.textContent=!Sense.flat?L('להשכיב את הטלפון','Lay the phone flat'):g.state==='ready'?L(`צפון נמצא, ±${Math.round(q.acc)}°`,`North found, ±${Math.round(q.acc)}°`):g.state==='noisy'?L('המצפן לא יציב. להתרחק ממתכת','The compass is unsteady. Move away from metal'):Geo.known(Sense.acc)?L('קורא מצפן...','Reading the compass...'):L('אין נתוני מצפן','No compass data');
  $('#next').disabled=!q;
 }else if(c.step==='corners'){
  const p=Geo.floorHit(a.back,c.eye);c.now=p;t.textContent=p?`${m1(Geo.len(p))} ${L('מ׳','m')} (±${Math.round(100*Geo.floorError(p,c.eye))} ${L('ס״מ','cm')})`:L('לכוון נמוך יותר, אל הרצפה','Aim lower, at the floor');$('#mark').disabled=!p;mini([...c.pts,...(p?[p]:[])]);
 }else if(c.step==='opens'){
  const h=wallHit(c.room,a.back,c.eye);c.now=h;t.textContent=h?L(`קיר ${h.wall+1}, גובה ${m1(Math.max(0,h.y))} מ׳`,`Wall ${h.wall+1}, height ${m1(Math.max(0,h.y))} m`):L('לכוון אל קיר','Aim at a wall');$('#mark').disabled=!h;mini(c.room.pts,h);
 }else if(c.step==='scan'||c.step==='live')overlay(a,t);
}
function mini(pts,hit){
 const m=$('#mini');if(!m)return;const all=[...pts,{x:0,z:0}],b=Geo.bounds(all),k=Math.max(b.x1-b.x0,b.z1-b.z0,1)*.62,x=(b.x0+b.x1)/2,z=(b.z0+b.z1)/2,w=k*.03;
 m.innerHTML=`<svg viewBox="${x-k} ${z-k} ${2*k} ${2*k}" width="128" height="128"><path d="${pts.map((p,i)=>(i?'L':'M')+p.x+' '+p.z).join('')}${hit?'z':''}" fill="none" stroke="#fff" stroke-width="${w}"/><circle r="${w*2}" fill="#fff"/>${pts.map(p=>`<circle cx="${p.x}" cy="${p.z}" r="${w*1.6}" fill="#fff"/>`).join('')}</svg>`;
}
function overlay(a,t){
 const cv=$('#ov'),v=$('.cam video'),c=U.c,r=c.room||room(),scan=c.step==='scan';if(!cv||!r||!v.videoWidth)return;
 const W=cv.clientWidth,H=cv.clientHeight,d=Math.min(2,devicePixelRatio||1);if(cv.width!==Math.round(W*d)){cv.width=Math.round(W*d);cv.height=Math.round(H*d)}
 const x=cv.getContext('2d');x.setTransform(d,0,0,d,0,0);x.clearRect(0,0,W,H);
 const f=Math.max(v.videoWidth,v.videoHeight)/2/Math.tan(c.fov/2*Geo.RAD)*Math.max(W/v.videoWidth,H/v.videoHeight),off=Sense.aligner.result?.offset;
 if(off==null&&!c.room)return;
 const sh=c.room?0:r.north.axis-off; /* a room just measured still uses the phone's own yaw */
 const scrn=Geo.upright(a,screen.orientation?.angle??window.orientation??0),eye=c.at,view=(px,y,pz)=>{const q={x:px-eye.x,z:pz-eye.z},l=Geo.len(q),yaw=(Geo.angle(q.x,q.z)+sh)*Geo.RAD,w=[Math.sin(yaw)*l,Math.cos(yaw)*l,y-c.eye],m=k=>w[0]*k[0]+w[1]*k[1]+w[2]*k[2];return[m(scrn.right),m(scrn.top),m(scrn.back)]};
 const scr=p=>[W/2+p[0]*f/p[2],H/2-p[1]*f/p[2]],seg3=(p,q,col,w)=>{const N=.05;if(p[2]<N&&q[2]<N)return;const cut=(i,o)=>{const s=(N-i[2])/(o[2]-i[2]);return i.map((n,k)=>n+(o[k]-n)*s)};if(p[2]<N)p=cut(p,q);if(q[2]<N)q=cut(q,p);const A=scr(p),B=scr(q);x.strokeStyle=col;x.lineWidth=w;x.beginPath();x.moveTo(...A);x.lineTo(...B);x.stroke()};
 r.walls.forEach((_,i)=>{const[p,q]=Geo.ends(r,i);seg3(view(p.x,0,p.z),view(q.x,0,q.z),'#fff',3);seg3(view(p.x,r.h,p.z),view(q.x,r.h,q.z),'#ffffffa0',2);seg3(view(p.x,0,p.z),view(p.x,r.h,p.z),'#ffffffa0',2)});
 for(const o of r.opens){const p=Geo.along(r,o.wall,o.c-o.w/2),q=Geo.along(r,o.wall,o.c+o.w/2),k=[view(p.x,o.sill,p.z),view(q.x,o.sill,q.z),view(q.x,o.sill+o.h,q.z),view(p.x,o.sill+o.h,p.z)];k.forEach((s,i)=>seg3(s,k[(i+1)%4],'#8fe3bb',3))}
 if(scan)return sweep(x,W,H,view,scr,Geo.norm(Geo.yawOf(a.back)-sh),Geo.pitchOf(a.back),t,r);
 const mark=(b,txt,col)=>{const w=Geo.toFloor(r.north.axis,b),p=view(eye.x+w.x*50,1.4,eye.z+w.z*50);if(p[2]<1)return;const s=scr(p);x.font='600 16px Noto,sans-serif';x.textAlign='center';x.fillStyle='#000a';const g=x.measureText(txt).width;x.fillRect(s[0]-g/2-8,s[1]-16,g+16,30);x.fillStyle=col;x.fillText(txt,s[0],s[1]+5)};
 for(const[b,w]of POINTS())mark(b,w,'#fff');const s=Direction.resolve(S.a,S.home);if(s){mark(s.from,L('מקור משוער','Assumed source'),'#ffca7a');mark(s.to,L('כיוון התנועה','Travel direction'),'#ffca7a')}
 if(r.stay){const p=view(r.stay.x,0,r.stay.z),q=view(r.stay.x,1,r.stay.z);seg3(p,q,'#8fe3bb',6)}
 t.textContent=`${deg(Geo.yawOf(a.back)+off)} ${compassWord(Geo.yawOf(a.back)+off)}`;
}

/* Rays inside the picture light up a few at a time, so a slow turn fills the room and a fast one leaves gaps. */
function sweep(x,W,H,view,scr,yaw,pitch,t,r){
 const c=U.c,now=performance.now(),e=c.at,chance=1-Math.exp(-Math.min(200,now-c.last)/220);c.last=now;
 for(const d of Scan.CELLS){
  const p=view(e.x+d.x,c.eye+d.y,e.z+d.z);if(p[2]<.1)continue;const[a,b]=scr(p);if(a<0||a>W||b<0||b>H)continue;
  if(!Scan.has(c.bits,d.k)){if(Math.random()>chance)continue;Scan.set(c.bits,d.k);c.born[d.k]=now}
  const h=c.hits[d.k]??=Scan.cast(r,e,c.eye,d);if(!h||h.on==='gap')continue;
  const young=now-c.born[d.k]<250,s=young?5:3.5;x.fillStyle=young?'#fff':Scan.color(h.t,c.max,62);x.fillRect(a-s/2,b-s/2,s,s);
 }
 if(now-c.told<160)return;c.told=now;
 const g=Scan.progress(c.bits,yaw,pitch),n=g.next,way=!n?L('כל הכיוונים נסרקו','Every direction is scanned'):Math.abs(n.turn)>=Math.abs(n.tilt)?n.turn>0?L('לפנות ימינה','Turn right'):L('לפנות שמאלה','Turn left'):n.tilt>0?L('להרים את הטלפון','Tilt up'):L('להוריד את הטלפון','Tilt down');
 $('#done').value=g.share;t.textContent=`${Math.round(g.share*100)}%. ${way}`;$('#fin').classList.toggle('go',g.share>=.8);
 view3d($('#mini3'),{...r,north:null,stay:null,scan:{at:e,eye:c.eye,bits:Scan.pack(c.bits)}},{cam:{yaw:-yaw*Geo.RAD,pitch:.8,zoom:1},layers:{walls:1,opens:1,objs:1,scan:1}});
}
function scanStart(){const c=U.c,r=c.room||room();c.bits=Scan.blank();c.born=[];c.hits=[];c.told=0;c.last=performance.now();c.max=Math.max(2,...r.pts.map(p=>Geo.dist(p,c.at)));camStep('scan')}

/* ---------- the main screen: open the camera, turn around, get one place to sit ---------- */
const looking=()=>({step:'start',eye:1.4,seen:See.blank(),bits:Scan.blank(),born:[],far:[],names:[],sl:[],kind:null,pick:null,room:null,things:[],corners:[],part:[],h:2.5,seat:null,poses:{},sent:0,wait:false,t0:0,frames:0,dark:0,why:null,model:false,hud:0});
let brain=null,brainState='load';
function mind(){
 if(brain)return;brainState='load';
 try{brain=new Worker('ai/worker.js')}catch{brainState='failed';return}
 const lost=()=>{brainState='failed';brain?.terminate();brain=null;if(U.at==='look'&&U.l.step==='scan'){leaveCam();U.l.step='none';U.l.why='ai';draw()}};
 brain.onerror=lost;
 brain.onmessage=({data:d})=>{if(d.failed)return lost();if(d.ready){brainState='ready';return}
  const l=U.l,p=l?.poses[d.id];if(!p)return;delete l.poses[d.id];l.wait=false;if(l.step!=='scan')return;
  const now=performance.now();for(const k of See.add(l.seen,d.map,p,p.w,p.h,p.f)){Scan.set(l.bits,k);l.born[k]=now+Math.random()*450}l.frames++;learnt(l)};
}
/* Everything the scan shows is worked out again from all pictures so far. */
function learnt(l){
 const g=Sense.aligner?.result,sl=See.slices(l.seen,l.eye),W=See.walls(l.seen,l.eye,sl),t=See.depth(l.seen,l.eye,sl,W);l.sl=sl;
 for(const c of See.CELL)l.far[c.k]=l.seen.n[c.k]?t(c):null;
 l.kind=See.kind(l.seen);l.things=See.things(l.seen,l.eye,sl);l.room=See.room(l.seen,l.eye,g?{axis:g.offset,acc:g.acc,how:'compass'}:null);
 if(l.room)See.boxes(l.room,l.things,l.eye);l.part=l.room?[]:See.partial(W);l.h=W.h||2.5;l.corners=l.room?See.turns(l.room):l.part.flatMap(p=>p.filter((q,i)=>i&&i<p.length-1&&See.bend(p[i-1],q,p[i+1])));
}
async function lookGo(tap){
 const l=U.l;l.tried=true;const v=$('.cam video');if(U.at!=='look'||!v||l.step==='scan')return;
 mind();const go=l.go=(l.go||0)+1,motion=Sense.start();
 l.pic??=Cam.start(v).then(ok=>{if(!ok)l.pic=null;return ok});const[m,c]=await Promise.all([motion,l.pic]);
 if(l.go!==go)return;if(U.at!=='look'||U.l!==l)return;
 if(m&&c&&brainState==='failed'){leaveCam();l.pic=null;l.step='none';l.why='ai';return draw()}
 if(m&&c){Object.assign(l,{step:'scan',t0:Date.now(),wait:false,poses:{}});draw();cancelAnimationFrame(U.raf);return lookTick()}
 if(!tap)return; /* iPhone gives motion only after a tap, so the start button stays */
 leaveCam();l.pic=null;l.step='none';l.why=c?'motion':'camera';draw();
}
function lookCut(){
 const l=U.l;if(!l||['start','none'].includes(l.step))return leaveCam(),l&&(l.pic=null);
 leaveCam();if(l.step==='done'){l.live=false;l.model=true}else{U.l=looking();toast(L('הסריקה נקטעה. מתחילים מחדש','The scan was interrupted. Starting again'),4000)}draw();
}
const THREAT=()=>({s:{...(S.a.kind==='iran'?S.a:SCEN),unc:Math.min(60,S.a.unc+(S.home?0:10))},home:S.home||Direction.HOMES.telaviv});
const lookKind=l=>l.pick||(l.kind.sure?l.kind.kind:null);
function lookSeat(l){
 const k=lookKind(l);l.seat=null;if(l.room)l.room.facts.kind=['out','wet'].includes(k)?null:k;
 if(k==='stairs')l.seat=See.steps(l.seen,l.eye);else if(k&&!['out','wet'].includes(k)&&guide)l.seat=See.seat(guide,l.seen,l.room,l.eye,THREAT());
 if(l.room)l.room.scan={at:{x:0,z:0},eye:l.eye,bits:Scan.pack(l.bits)};
 if(l.room)l.room.stay=l.seat&&Geo.inside(l.room.pts,l.seat)?{x:l.seat.x,z:l.seat.z}:null;
}
function lookEnd(){const l=U.l;if(!l.frames)return;learnt(l);l.step='done';l.live=true;l.model=false;lookSeat(l);draw();navigator.vibrate?.(60)}
function lookView(){
 const l=U.l,bar=(t,x='')=>`<div class="bar"><button class="ic" data-a="go" data-to="home" aria-label="${L('תפריט','Menu')}">${icon('rooms')}</button><p>${t}</p>${x}<button class="b sos" data-a="em">${icon('em')}${L('חירום','Emergency')}</button></div>`,shell=(b,mid,p,c='')=>`<div class="cam look ${c}"><video playsinline muted autoplay></video>${mid}${b}<div class="panel">${p}</div></div>`;
 if(l.step==='start')return shell(bar('<b><bdi>SafeSpace</bdi></b>'),'',`<h1>${L('סורקים את המקום','Scan this place')}</h1><p>${L('עומדים במקום ומסתובבים לאט. בסוף מופיע איפה לשבת.','Stand still and turn slowly. At the end you see where to sit.')}</p>${btn('lookgo',L('התחלה','Start'),'go wide')}<p class="dim">${L('הזיהוי רץ על הטלפון. התמונות לא נשמרות ולא נשלחות. בזמן התרעה לא סורקים, נכנסים למרחב מוגן.','Recognition runs on the phone. Pictures are not saved or sent. Do not scan during an alert: go to a protected space.')}</p>`);
 if(l.step==='none')return shell(bar(''),'',`<h1>${l.why==='ai'?L('הזיהוי לא נטען','Recognition did not load'):l.why==='camera'?L('אין גישה למצלמה','No camera access'):L('אין גישה לחיישן התנועה','No motion access')}</h1><p>${l.why==='ai'?L('בפעם הראשונה צריך אינטרנט כדי להוריד את הזיהוי, כ-7 מגה. אחר כך הוא עובד גם בלי רשת.','The first time needs internet to download recognition, about 7 MB. After that it works offline.'):L('כדי לסרוק צריך לאשר גישה. אם האישור נדחה, סוגרים את האפליקציה, פותחים שוב ומאשרים.','Scanning needs access. If it was declined, close the app, open it again and allow it.')}</p>${btn('lookgo',L('ניסיון נוסף','Try again'),'go wide')}`);
 if(l.step==='scan')return shell(bar('<span id="kind"></span>'),'<canvas id="ov" aria-hidden="true"></canvas><canvas class="mini map" id="mini3" aria-hidden="true"></canvas>',`<p class="read" id="read">&nbsp;</p><progress id="done" max="1" value="0" aria-label="${L('כמה נסרק','Scanned so far')}"></progress><p class="dim num" id="count">&nbsp;</p>${btn('lookend',L('מספיק, איפה לשבת?','Enough, where do I sit?'),'wide','id="fin" disabled')}`);
 return shell(bar('<span id="kind"></span>'),l.model?`<canvas id="model" tabindex="0" role="img" aria-label="${L('מודל תלת-ממדי של המקום','3D model of the place')}"></canvas>`:'<canvas id="ov" aria-hidden="true"></canvas>',lookCard(l),l.model?'ans deep':'ans');
}
/* One answer. Official lines first in green; what the direction changed is separate and marked as experimental. */
function lookCard(l){
 const k=lookKind(l),KN={...KINDS(),wet:L('חדר רחצה','Bathroom'),out:L('מחוץ לבית','Outdoors')},rule=id=>guide?.rules.find(r=>r.id===id),line=(s,x,more='')=>`<li class="${s}">${icon(s)}<span>${esc(x.text[LANG])}${more}${x.source?src(x):''}</span></li>`;
 const kinds=`<div class="chips">${['stairs','mamad','shared','inner','plain','wet'].map(q=>`<button data-a="lookkind" data-v="${q}" aria-pressed="${k===q}">${KN[q]}</button>`).join('')}</div>`;
 const foot=`<div class="row">${l.live?btn('lookmodel',l.model?L('חזרה למצלמה','Back to the camera'):L('מודל תלת-ממדי','3D model')):''}${btn('lookagain',L('סריקה חדשה','New scan'))}</div>${l.room&&k&&!['out','wet'].includes(k)?btn('looksave',L('שמירה למצב חירום','Save for Emergency mode'),'wide'):''}`;
 if(!k)return`<h1>${L('מה המקום הזה?','What is this place?')}</h1><p>${L('הזיהוי לא בטוח. נגיעה אחת ונמשיך.','Recognition is not sure. One tap and we go on.')}</p>${kinds}${foot}`;
 if(!guide)return`<h1>${L('ההנחיות לא נטענו','The guidance did not load')}</h1><p>${L('בלי ההנחיות הרשמיות לא מוצגת המלצה.','No suggestion is shown without the official guidance.')}</p>${foot}`;
 const seat=l.seat,win=See.shareOf(l.seen,See.SET.window)>=.01,off=[],act=guide.actions.filter(a=>a.kinds.includes(k));let t,sub='';
 if(k==='out'){t=L('לא כאן. להיכנס לבניין','Not here. Go inside');off.push(line('ok',guide.away.find(a=>a.where==='out')))}
 else if(k==='wet'){t=L('לא כאן','Not here');off.push(line('no',rule('inner-wet')));sub=L('עדיף ממ״ד, מקלט, חדר מדרגות פנימי או חדר פנימי אחר.','A mamad, a shelter, an inner stairwell or another inner room is better.')}
 else{
  t=!seat?L('לא נמצאה כאן נקודה מתאימה','No suitable spot was found here'):k==='stairs'?L('לשבת על המדרגות, בנקודה המסומנת','Sit on the stairs, at the marked spot'):L('לשבת על הרצפה, בנקודה המסומנת','Sit on the floor, at the marked spot');
  if(k==='stairs'){off.push(line('ok',act.find(a=>a.id==='a-stairs')));if(win)off.push(line('no',rule('stairs-windows'),` <b>${L('(נראה חלון. עדיף מקום אחר אם יש קרוב)','(a window was seen. Another place nearby is better)')}</b>`));for(const id of['stairs-entrance','stairs-high','stairs-low'])off.push(line('ask',rule(id)))}
  else{if(k==='plain')off.push(line('ask',guide.order.find(o=>o.kinds.includes('plain')),`. <b>${L('ממ״ד, מקלט או חדר מדרגות פנימי עדיפים.','A mamad, shelter or inner stairwell is better.')}</b>`));
   for(const a of act.filter(a=>a.id!=='a-stay'))off.push(line('ok',a));if(['inner','plain'].includes(k)){off.push(line('ask',rule('inner-shatter')));off.push(line('ask',rule('light')))}}
 }
 const d=seat?.dir,north=l.room?.north,from=Direction.resolve(THREAT().s,THREAT().home).from;
 const exp=!seat?'':`<div class="exper"><h2>${L('כיוון מאיראן, ניסיוני','Direction from Iran, experimental')}</h2><p>${k==='stairs'?L(`הכיוון המשוער הוא ${deg(from)}, ${compassWord(from)}. בחדר מדרגות הבחירה היא לפי ההנחיות והמרחק מחלונות בלבד.`,`The assumed direction is ${deg(from)}, ${compassWord(from)}. In a stairwell the choice uses only the guidance and the distance from windows.`):!north||!d?L('המצפן לא נקלט, ולכן הכיוון לא השפיע על הבחירה.','There was no compass reading, so the direction did not affect the choice.'):`${L(`הכיוון המשוער הוא ${deg(d.from)}, ${compassWord(d.from)}.`,`The assumed direction is ${deg(d.from)}, ${compassWord(d.from)}.`)} ${seat.cat==='wall'?L('בנקודה הזאת קווים ישרים מהכיוון הזה פוגשים קיר או תקרה, ולא חלון שזוהה.','At this spot straight lines from that direction meet a wall or ceiling, not a window that was found.'):seat.cat==='open'?L('גם בנקודה הזאת קו ישר מהכיוון הזה עובר דרך חלון שזוהה. לא נמצאה כאן טובה ממנה.','Even at this spot a straight line from that direction passes a window that was found. None better was found here.'):L('חלק מהכיוון לא נסרק, ולכן התשובה חלקית.','Part of that direction was not scanned, so the answer is partial.')}`}</p><p>${L('חישוב קווים בלבד. הוא לא מוכיח שהמקום בטוח.','Straight lines only. It does not prove that the place is safe.')}</p></div>`;
 return`<h1>${t}</h1><p class="read" id="read"></p>${sub?`<p>${sub}</p>`:''}<details><summary>${l.pick?L('סומן','Marked'):L('זוהה','Recognised')}: ${esc(KN[k])}. ${L('זה ממ״ד או מקום אחר?','Is it a mamad or another place?')}</summary><p class="dim">${L('ממ״ד או מקלט אי אפשר לזהות מתמונה. אם זה ממ״ד, לסמן כאן.','A mamad or shelter cannot be recognised from a picture. If this is one, mark it here.')}</p>${kinds}</details>
 <ul class="find">${off.join('')}</ul>${exp}<p class="dim">${L('המידות משוערות מהמצלמה. כלי אישי להכנה, לא אפליקציה של פיקוד העורף.','Sizes are estimated from the camera. A personal preparation tool, not a Home Front Command app.')}</p>${foot}`;
}
/* take one picture for recognition, with the phone's position at that moment */
const shot=document.createElement('canvas'),shotX=shot.getContext('2d',{willReadFrequently:true});
function glimpse(l,v,a){
 const k=513/Math.max(v.videoWidth,v.videoHeight),w=Math.round(v.videoWidth*k),h=Math.round(v.videoHeight*k);if(shot.width!==w||shot.height!==h){shot.width=w;shot.height=h}
 shotX.drawImage(v,0,0,w,h);const d=shotX.getImageData(0,0,w,h).data;let sum=0,n=0;for(let i=1;i<d.length;i+=4004){sum+=d[i];n++}l.dark=sum/n<22?l.dark+1:0;
 const id=++l.sent;l.poses[id]={...Geo.upright(a,screen.orientation?.angle??window.orientation??0),w,h,f:513/2/Math.tan(66/2*Geo.RAD)};l.wait=true;brain.postMessage({id,w,h,buf:d.buffer},[d.buffer]);
}
function lookTick(){
 if(U.at!=='look')return;const l=U.l;if(!['scan','done'].includes(l.step)||l.step==='done'&&!l.live)return;U.raf=requestAnimationFrame(lookTick);
 const v=$('.cam video'),a=Sense.att,t=$('#read'),now=performance.now();if(!a||!v)return;
 const old=Date.now()-Sense.seen>1500;
 if(l.step==='scan'&&!old&&brainState==='ready'&&!l.wait&&v.videoWidth&&brain)glimpse(l,v,a);
 if(!l.model)lookDraw(l,v,a,now);
 if(now-l.hud<160)return;l.hud=now;const yaw=Geo.yawOf(a.back),K=$('#kind'),k=l.step==='done'?lookKind(l):l.kind?.kind;if(K)K.textContent=k?`${L('מזהה','Seeing')}: ${({...KINDS(),wet:L('חדר רחצה','Bathroom'),out:L('חוץ','Outdoors')})[k]}`:'';
 if(l.step==='done'){if(t&&l.seat&&!l.model){const q=Geo.turn(Geo.angle(l.seat.x,l.seat.z),yaw);t.textContent=Math.abs(q)<14?L(`הנקודה לפניך, בערך ${m1(Geo.len(l.seat))} מ׳`,`The spot is ahead, about ${m1(Geo.len(l.seat))} m`):q>0?L(`לפנות ימינה ${Math.round(q)}°`,`Turn right ${Math.round(q)}°`):L(`לפנות שמאלה ${Math.round(-q)}°`,`Turn left ${Math.round(-q)}°`)}return}
 const c=See.cover(l.seen,yaw),north=Sense.aligner?.result,sec=(Date.now()-l.t0)/1000,n=l.born.reduce(s=>s+1,0);
 $('#done').value=c.share;$('#fin').disabled=c.share<.2;
 t.textContent=old?L('החיישן הפסיק להגיב. להזיז מעט את הטלפון','The motion sensor stopped. Move the phone a little'):brainState!=='ready'?L('טוען זיהוי...','Loading recognition...'):l.dark>4?L('חשוך מדי. להדליק אור','Too dark. Turn on a light'):!north&&sec<12?L('לכוון את המצלמה לרצפה ולהסתובב לאט','Point the camera at the floor and turn slowly'):Geo.pitchOf(a.back)<-50?L('להרים את הטלפון אל הקירות','Raise the phone to the walls'):c.turn==null?L('מסיים...','Finishing...'):c.turn>0?L('להסתובב לאט ימינה','Turn slowly to the right'):L('להסתובב לאט שמאלה','Turn slowly to the left');
 $('#count').textContent=L(`${n.toLocaleString('en')} נקודות, ${l.things.length} גופים, ${l.corners.length} פינות${l.room?`, כ-${Math.round(Geo.area(l.room))} מ״ר`:''}`,`${n.toLocaleString('en')} points, ${l.things.length} objects, ${l.corners.length} corners${l.room?`, about ${Math.round(Geo.area(l.room))} m²`:''}`);
 cloud($('#mini3'),l,yaw);if(c.share>=.97&&(l.frames>=12))lookEnd();
}
/* The picture over the camera. Dots, lines and labels all come from recognised things; only the light effects are decoration. */
function lookDraw(l,v,a,now){
 const cv=$('#ov');if(!cv||!v.videoWidth)return;const W=cv.clientWidth,H=cv.clientHeight,d=Math.min(2,devicePixelRatio||1);if(cv.width!==Math.round(W*d)||cv.height!==Math.round(H*d)){cv.width=Math.round(W*d);cv.height=Math.round(H*d)}
 const x=cv.getContext('2d');x.setTransform(d,0,0,d,0,0);x.clearRect(0,0,W,H);
 const f=Math.max(v.videoWidth,v.videoHeight)/2/Math.tan(66/2*Geo.RAD)*Math.max(W/v.videoWidth,H/v.videoHeight),s=Geo.upright(a,screen.orientation?.angle??window.orientation??0),m=(p,k)=>p[0]*k[0]+p[1]*k[1]+p[2]*k[2];
 const view=(X,Y,Z)=>{const p=[X,-Z,Y-l.eye];return[m(p,s.right),m(p,s.top),m(p,s.back)]},scr=p=>[W/2+p[0]*f/p[2],H/2-p[1]*f/p[2]];
 const seg=(p,q,col,w)=>{const N=.05;if(p[2]<N&&q[2]<N)return;const cut=(i,o)=>{const k=(N-i[2])/(o[2]-i[2]);return i.map((n,j)=>n+(o[j]-n)*k)};if(p[2]<N)p=cut(p,q);if(q[2]<N)q=cut(q,p);const A=scr(p),B=scr(q);x.strokeStyle=col;x.lineWidth=w;x.beginPath();x.moveTo(...A);x.lineTo(...B);x.stroke()};
 const calm=matchMedia('(prefers-reduced-motion:reduce)').matches,wave=calm?99:now/2400%1*7,done=l.step==='done',r=l.room;
 /* floor grid, half a metre apart, only where floor was recognised */
 const open=(X,Z)=>{const q=l.sl[Math.floor(Geo.angle(X,Z)/5)%72],e=Math.hypot(X,Z);return e>.4&&q?.d&&e<q.d};
 for(let i=-10;i<=10;i++)for(let j=-10;j<10;j++){const p=i/2,q=j/2;if(open(p,q)&&open(p,q+.5))seg(view(p,0,q),view(p,0,q+.5),'#5fe6f05c',1);if(open(q,p)&&open(q+.5,p))seg(view(q,0,p),view(q+.5,0,p),'#5fe6f05c',1)}
 const walls=r?r.walls.flatMap((w,i)=>w.miss?[]:[Geo.ends(r,i)]):l.part.flatMap(p=>p.slice(1).map((q,i)=>[p[i],q])),h=r?r.h:l.h;
 {walls.forEach(([p,q])=>{const len=Geo.dist(p,q);
   for(let t=.5;t<len;t+=.5){const X=p.x+(q.x-p.x)*t/len,Z=p.z+(q.z-p.z)*t/len;seg(view(X,0,Z),view(X,h,Z),'#a9a6ff66',1)}for(let y=.5;y<h;y+=.5)seg(view(p.x,y,p.z),view(q.x,y,q.z),'#a9a6ff66',1);
   seg(view(p.x,0,p.z),view(q.x,0,q.z),'#fff',3);seg(view(p.x,h,p.z),view(q.x,h,q.z),'#ffffffb0',2)});
  if(r)for(const o of r.opens){const k=[[-1,0],[1,0],[1,1],[-1,1]].map(([e,y])=>{const p=Geo.along(r,o.wall,o.c+e*o.w/2);return view(p.x,o.sill+y*o.h,p.z)});k.forEach((p,i)=>seg(p,k[(i+1)%4],'#8fe3bb',2.5))}}
 if(!done){
  /* net and dots: one colour family per kind of surface. Distance sets the dot colour. */
  const at=new Float32Array(See.CELL.length*2).fill(NaN);See.CELL.forEach((c,i)=>{const b=l.born[c.k];if(b===undefined||now<b)return;const e=[c.x,-c.z,c.y],z=m(e,s.back);if(z<.2)return;const u=W/2+m(e,s.right)*f/z,w=H/2-m(e,s.top)*f/z;if(u<-30||w<-30||u>W+30||w>H+30)return;at[i*2]=u;at[i*2+1]=w});
  const net={floor:['#4fe3f0',.34],wall:['#a9a6ff',.34],ceiling:['#6fb1ff',.22],door:['#8fe3bb',.6],window:['#8fe3bb',.6],object:['#ff9df0',.6],hazard:['#ff9df0',.75],stairs:['#fff',.7]},path={};
  for(let i=0;i<See.LINKS.length;i+=2){const p=See.LINKS[i]*2,q=See.LINKS[i+1]*2;if(!(at[p]===at[p]&&at[q]===at[q]))continue;const g=See.GROUP[l.seen.cls[See.CELL[p/2].k]];if(!net[g]||g!==See.GROUP[l.seen.cls[See.CELL[q/2].k]])continue;const o=path[g]??=new Path2D;o.moveTo(at[p],at[p+1]);o.lineTo(at[q],at[q+1])}
  x.lineWidth=1;for(const g in path){x.strokeStyle=net[g][0];x.globalAlpha=net[g][1];x.stroke(path[g])}x.globalAlpha=1;
  const beam=calm?-99:(.5-.5*Math.cos(now/1500))*H;
  See.CELL.forEach((c,i)=>{const u=at[i*2],w=at[i*2+1];if(u!==u)return;const t=l.far[c.k]||3,young=now-l.born[c.k]<280,lit=Math.abs(t-wave)<.22||Math.abs(w-beam)<7,z=young?6:lit?5:Math.max(2.4,4.8-t*.45);x.fillStyle=young||lit?'#fff':Scan.color(t,5,66);x.fillRect(u-z/2,w-z/2,z,z)});
  if(!calm){const g=x.createLinearGradient(0,beam-50,0,beam);g.addColorStop(0,'#4fe3f000');g.addColorStop(1,'#4fe3f04d');x.fillStyle=g;x.fillRect(0,beam-50,W,50);x.fillStyle='#d8fbff';x.fillRect(0,beam-1,W,2)}
 }
 const mini=$('#mini3'),used=mini?[[mini.offsetLeft,mini.offsetTop,mini.offsetLeft+mini.offsetWidth,mini.offsetTop+mini.offsetHeight]]:[],low=$('.look .panel').offsetTop,tag=(txt,u,w,col)=>{x.font='600 13px Noto,sans-serif';x.textAlign='center';const g=x.measureText(txt).width/2+7,b=[u-g,w-12,u+g,w+12];if(b[0]<2||b[2]>W-2||b[3]>low||b[1]<112||used.some(o=>b[0]<o[2]&&b[2]>o[0]&&b[1]<o[3]&&b[3]>o[1]))return;used.push(b);x.fillStyle='#06100ecc';x.fillRect(b[0],b[1],2*g,24);x.fillStyle=col;x.fillRect(b[0],b[1],3,24);x.fillText(txt,u,w+5)};
 {const h=r?r.h:l.h;for(const p of l.corners){seg(view(p.x,0,p.z),view(p.x,h,p.z),'#fff',2);for(const y of[0,h]){const q=view(p.x,y,p.z);if(q[2]<.1)continue;const[u,w]=scr(q);x.strokeStyle='#5fe6f0';x.lineWidth=2;x.strokeRect(u-6,w-6,12,12)}const q=view(p.x,.25,p.z);if(!done&&q[2]>.1)tag(L('פינה','Corner'),...scr(q),'#5fe6f0')}
  if(!done)walls.forEach(([e,g])=>{const len=Geo.dist(e,g);if(len<1.2)return;const p={x:(e.x+g.x)/2,z:(e.z+g.z)/2},q=view(p.x,1.9,p.z);if(q[2]>.3)tag(L(`קיר ${m1(len)} מ׳`,`Wall ${m1(len)} m`),...scr(q),'#a9a6ff')})}
 /* brackets around recognised things */
 if(!done)for(const t of l.things){const k=[];for(const A of t.a)for(const P of t.p){const e=A*Geo.RAD,g=P*Geo.RAD,p=view(Math.sin(e)*Math.cos(g),l.eye+Math.sin(g),-Math.cos(e)*Math.cos(g));if(p[2]<.25){k.length=0;break}k.push(scr(p))}if(k.length<4)continue;
  const X0=Math.max(4,Math.min(...k.map(p=>p[0]))),X1=Math.min(W-4,Math.max(...k.map(p=>p[0]))),Y0=Math.max(4,Math.min(...k.map(p=>p[1]))),Y1=Math.min(H-4,Math.max(...k.map(p=>p[1])));if(X1-X0<24||Y1-Y0<24)continue;const e=Math.min(22,(X1-X0)/3,(Y1-Y0)/3);
  x.strokeStyle='#ffb8f4';x.lineWidth=2.5;x.beginPath();for(const[X,Y,i,j]of[[X0,Y0,1,1],[X1,Y0,-1,1],[X1,Y1,-1,-1],[X0,Y1,1,-1]]){x.moveTo(X+i*e,Y);x.lineTo(X,Y);x.lineTo(X,Y+j*e)}x.stroke();tag(`${THING()[t.cls]}${t.d?` ${m1(t.d)} ${L('מ׳','m')}`:''}`,(X0+X1)/2,Math.min(Math.max(130,Y0+16),Y1),'#ffb8f4')}
 const off=Sense.aligner?.result?.offset??r?.north?.axis;
 if(off!=null){const from=Direction.resolve(THREAT().s,THREAT().home).from,y=92,yaw=Geo.yawOf(s.back)+off,px=b=>W/2+Geo.turn(b,yaw)*W/90;x.fillStyle='#06100e99';x.fillRect(0,y-18,W,36);x.textAlign='center';x.font='600 13px Noto,sans-serif';
  for(let b=0;b<360;b+=15){const u=px(b);if(u<8||u>W-8)continue;const n=POINTS().find(p=>p[0]===b);x.fillStyle='#fff';if(n)x.fillText(n[1],u,y+5);else x.fillRect(u-.75,y-5,1.5,10)}
  const u=px(from);if(u>28&&u<W-28){x.fillStyle='#ffca7a';x.fillRect(u-28,y-14,56,28);x.fillStyle='#2c1a00';x.fillText(L('איראן','Iran'),u,y+5)}}
 if(done&&l.seat){const p=l.seat,q=view(p.x,p.y,p.z),top=view(p.x,p.y+1.1,p.z),grow=calm?0:now/1400%1;
  for(const[R,al]of[[.35,1],[.35+grow*.5,1-grow]]){let last=null;for(let i=0;i<=28;i++){const e=i/28*2*Math.PI,n=view(p.x+Math.cos(e)*R,p.y,p.z+Math.sin(e)*R);if(last)seg(last,n,`rgba(110,240,175,${al})`,4);last=n}}
  seg(q,top,'#6ef0af',5);if(top[2]>.1){const[u,w]=scr(top);x.font='700 17px Noto,sans-serif';x.textAlign='center';const txt=L('לשבת כאן','Sit here'),g=x.measureText(txt).width/2+12;x.fillStyle='#6ef0af';x.fillRect(u-g,w-34,2*g,34);x.fillStyle='#04231a';x.fillText(txt,u,w-11)}}
}
/* the small turning 3D picture */
function cloud(cv,l,yaw){
 if(!cv)return;const W=cv.clientWidth,H=cv.clientHeight,d=Math.min(2,devicePixelRatio||1);if(cv.width!==W*d||cv.height!==H*d){cv.width=W*d;cv.height=H*d}const x=cv.getContext('2d');x.setTransform(d,0,0,d,0,0);x.clearRect(0,0,W,H);
 const a=yaw*Geo.RAD,ca=Math.cos(a),sa=Math.sin(a),sp=Math.sin(.75),cp=Math.cos(.75),R=l.room?Math.max(2,...l.room.pts.map(Geo.len)):3.5,D=R*3.6,F=Math.min(W,H)*1.5,to=(X,Y,Z)=>{const u=X*ca+Z*sa,v=-X*sa+Z*ca,q=D-(v*cp+Y*sp);return[W/2+u*F/q,H/2-((Y-1)*cp-v*sp)*F/q]};
 let i=0;for(const c of See.CELL){const t=l.far[c.k];if(!t||l.born[c.k]===undefined||i++%3||c.y>.3||t>7)continue;const[u,v]=to(c.x*t,l.eye+c.y*t,c.z*t);x.fillStyle=Scan.color(t,5,62);x.fillRect(u-.8,v-.8,1.6,1.6)}
 const line=(p,q)=>{x.beginPath();x.moveTo(...p);x.lineTo(...q);x.stroke()};x.strokeStyle='#fff';x.lineWidth=1.5;const r=l.room;
 if(r){r.walls.forEach((_,i)=>{const[p,q]=Geo.ends(r,i);line(to(p.x,0,p.z),to(q.x,0,q.z))});for(const p of l.corners)line(to(p.x,0,p.z),to(p.x,r.h,p.z));x.lineWidth=1;for(const o of r.objs){const k=Geo.corners(o);for(const y of[o.base,o.base+o.h])k.forEach((p,i)=>{const q=k[(i+1)%4];line(to(p.x,y,p.z),to(q.x,y,q.z))})}}
 const me=to(0,l.eye,0);x.fillStyle='#fff';x.beginPath();x.arc(...me,3,0,7);x.fill();
}

/* ---------- drawing ---------- */
/* Redrawing replaces the focused control. This finds the same one again, so a screen reader or a keyboard keeps its place. */
let drawn='';
function refocus(root){
 const f=document.activeElement,own=f!==root&&root.contains(f),q=!own?'':f.id?'#'+CSS.escape(f.id):f.dataset.a?Object.entries(f.dataset).map(([k,v])=>`[data-${k}="${CSS.escape(v)}"]`).join(''):'',at=U.at+U.id;
 return()=>{const e=q&&at===drawn&&root.querySelector(q)||q&&root===sheet&&root.querySelector(q);if(!e)return false;e.focus({preventScroll:true});return true};
}
/* Leaving a field redraws the screen while the finger may already be on a button. The redraw waits for that tap to finish. */
let held=false,lazy=false,due=false;
const flush=()=>setTimeout(()=>{if(due&&!held){due=false;draw()}});
addEventListener('pointerdown',()=>{held=true},true);for(const k of['pointerup','pointercancel'])addEventListener(k,()=>{held=false;flush()},true);
function draw(){
 if(lazy){due=true;return flush()}due=false;
 document.documentElement.lang=LANG;document.documentElement.dir=LANG==='he'?'rtl':'ltr';document.body.classList.toggle('em',U.at==='em');
 if(['room','edit'].includes(U.at)&&!room())U.at='rooms';
 if(!['cam','look'].includes(U.at))leaveCam();if(U.at!=='look'&&U.l){if(U.l.step==='done'){U.l.live=false;U.l.model=true}else U.l=null}if(U.at==='look')U.l??=looking();
 const back=refocus(app),run=$('.cam video');app.innerHTML=V[U.at]();
 const pic=$('.cam video');if(run?.srcObject&&pic){pic.replaceWith(run);run.play?.().catch(()=>{})} /* a redraw keeps the running picture */const at=U.at+U.id;if(!back()&&drawn&&drawn!==at&&!sheet.open){const h=app.querySelector('h1');if(h){h.tabIndex=-1;h.focus({preventScroll:true})}}drawn=at;
 $('meta[name=theme-color]').content=U.at==='em'||U.at==='home'?'#00643c':matchMedia('(prefers-color-scheme:dark)').matches?'#0f1412':'#ffffff';
 if(U.at==='look'){const l=U.l,cv=$('#model');if(l.step==='start'&&!l.tried&&!document.hidden){l.tried=true;setTimeout(()=>U.at==='look'&&U.l===l&&lookGo(false))}
  if(cv){let q=0;const paint=()=>{if(l.room)view3d(cv,l.room,{cam:U.cam,layers:{walls:1,opens:1,objs:1,stay:1,scan:1,from:l.room.north?1:0},map:l.room.north?{...Direction.analyse(l.room,THREAT().s,THREAT().home,1)}:null,names:1,dark:1});else cloud(cv,l,U.cam.yaw/Geo.RAD)};paint();orbit(cv,U.cam,()=>{if(!q)q=requestAnimationFrame(()=>{q=0;if(cv.isConnected)paint()})},()=>{})}}
 if(U.at==='room'&&U.tab==='3d'){
  const r=room(),map=U.lay.map||U.lay.from||U.lay.to?mapOf(r,S.a):null;let v,q=0;const cv=$('#v3'),paint=()=>{v=view3d(cv,r,{cam:U.cam,layers:U.lay,map,pts:U.pt?[U.pt]:[]})};paint();
  orbit(cv,U.cam,()=>{if(!q)q=requestAnimationFrame(()=>{q=0;if(cv.isConnected)paint()})},(x,y)=>{const p=v.hit(x,y);if(p){U.pt=p;paint();$('#point').innerHTML=pointCard(r,p)}});
 }
}
addEventListener('resize',()=>{if(U.at==='room'&&U.tab==='3d')draw()});
const svgPoint=(svg,e)=>{const m=svg.getScreenCTM().inverse(),p=new DOMPoint(e.clientX,e.clientY).matrixTransform(m);return{x:p.x,z:p.y}};
function keep(r){U.undo.push(JSON.stringify(r));if(U.undo.length>40)U.undo.shift()}
function put(r){r.at=Date.now();const i=S.rooms.findIndex(q=>q.id===r.id);i<0?S.rooms.push(r):S.rooms[i]=r;save()}
/* Changes a copy, checks it, and only then replaces the saved room. */
function change(f,quiet){
 const r=room(),q=structuredClone(r);if(f(q)===false)return false;
 if(!Geo.simple(q.pts)){toast(L('כך הקירות מצטלבים','That would make the walls cross'));return false}
 if(q.scan&&!Geo.inside(q.pts,q.scan.at))delete q.scan;
 Geo.fit(q);if(q.stay&&!Geo.inside(q.pts,q.stay)){q.stay=null;toast(L('נקודת השהייה יצאה מהחדר ונמחקה','The staying point fell outside the room and was removed'))}
 keep(r);put(q);if(!quiet)draw();return true;
}
function setLen(r,i,l){const[a,b]=Geo.ends(r,i),o=Geo.dist(a,b),n=r.pts.length,dx=(b.x-a.x)/o*(l-o),dz=(b.z-a.z)/o*(l-o);for(const k of n>3?[1,2]:[1]){const p=r.pts[(i+k)%n];p.x+=dx;p.z+=dz}r.sized=false}

/* ---------- sheets ---------- */
let build=null;
function open(title,body){build=()=>`<div class="head"><h2>${title}</h2><button class="ic" data-a="close" aria-label="${L('סגירה','Close')}">${icon('x')}</button></div><div class="body">${body()}</div>`;sheet.innerHTML=build();sheet.setAttribute('aria-label',title);if(!sheet.open)sheet.showModal()}
const again=()=>{if(sheet.open&&build){const back=refocus(sheet),y=sheet.scrollTop;sheet.innerHTML=build();sheet.scrollTop=y;back()}};
sheet.addEventListener('close',()=>{build=null;if(U.sensing){Sense.stop();clearInterval(U.sensing);U.sensing=0}if(U.watch){clearInterval(U.watch);U.watch=0}U.sel=null;draw()});
sheet.addEventListener('click',e=>{if(e.target===sheet)sheet.close()});
const wallSheet=i=>{U.sel=i;draw();open(`${L('קיר','Wall')} ${i+1}`,()=>{const r=room(),w=r.walls[i];if(!w)return'';return field(L('אורך במטרים','Length in metres'),`wall:${i}`,'len',Geo.wallLen(r,i).toFixed(2),numeric(.3,60))+`<fieldset><legend>${L('מה יש בצד השני','What is on the other side')}</legend>${seg(`wall:${i}`,'side',w.side,[['in',L('פנים הבניין','Inside the building')],['out',L('חוץ','Outside')],[null,L('לא ידוע','Not known')]])}</fieldset>`+choose(L('ממה הקיר עשוי','What the wall is made of'),`wall:${i}`,'mat',w.mat,[[null,L('לא ידוע','Not known')],['concrete',L('בטון','Concrete')],['block',L('בלוקים','Blocks')],['drywall',L('גבס','Drywall')],['wood',L('עץ','Wood')],['glass',L('זכוכית','Glass')],['other',L('אחר','Other')]])+`<label class="chk"><input type="checkbox" data-o="wall:${i}" data-p="miss" ${w.miss?'checked':''}>${L('הצד הזה לא נמדד','This side was not measured')}</label><h3>${L('דלתות וחלונות','Doors and windows')}</h3>${r.opens.filter(o=>o.wall===i).map(o=>btn('open',`${OPEN()[o.kind]}, ${m1(o.w)} ${L('מ׳','m')}`,'wide',`data-id="${o.id}"`)).join('')}<div class="row">${btn('addopen',L('הוספת דלת','Add a door'),'',`data-i="${i}" data-v="door"`)}${btn('addopen',L('הוספת חלון','Add a window'),'',`data-i="${i}" data-v="window"`)}</div><div class="row">${btn('split',L('הוספת פינה באמצע','Add a corner here'),'',`data-i="${i}"`)}${r.pts.length>3?btn('drop',L('הסרת הפינה שבתחילתו','Remove its first corner'),'',`data-i="${i}"`):''}</div>`})};
const openSheet=id=>open(L('פתח בקיר','Opening'),()=>{const r=room(),o=r.opens.find(o=>o.id===id);if(!o)return'';const k=`open:${id}`;return`${seg(k,'kind',o.kind,Object.entries(OPEN()))}<div class="two">${field(L('רוחב','Width'),k,'w',o.w.toFixed(2),numeric(.2,20))}${field(L('גובה','Height'),k,'h',o.h.toFixed(2),numeric(.2,6))}${field(L('מרחק מתחילת הקיר','Distance from wall start'),k,'from',(o.c-o.w/2).toFixed(2),numeric(0,60))}${field(L('גובה הסף מהרצפה','Sill above floor'),k,'sill',o.sill.toFixed(2),numeric(0,5))}</div><p class="dim">${L('כל המידות במטרים.','All sizes are in metres.')} ${o.by==='camera'?L('נמדד במצלמה.','Measured by camera.'):''}</p>${btn('delopen',L('מחיקה','Delete'),'wide warn',`data-id="${id}"`)}`});
const objSheet=id=>open(L('חפץ בחדר','Object in the room'),()=>{const o=room().objs.find(o=>o.id===id);if(!o)return'';const k=`obj:${id}`;return choose(L('סוג','Type'),k,'kind',o.kind,Object.entries(OBJ()))+`<div class="two">${field(L('רוחב','Width'),k,'w',o.w,numeric(.1,10))}${field(L('עומק','Depth'),k,'d',o.d,numeric(.05,10))}${field(L('גובה','Height'),k,'h',o.h,numeric(.05,6))}${field(L('גובה מהרצפה','Height above floor'),k,'base',o.base,numeric(0,5))}</div>${field(L('סיבוב במעלות','Turn in degrees'),k,'rot',o.rot,numeric(-360,360,1))}<fieldset><legend>${L('כבד ועלול ליפול','Heavy and may fall')}</legend>${seg(k,'fall',o.fall,YN())}</fieldset><fieldset><legend>${L('זכוכית או קרמיקה','Glass or ceramic')}</legend>${seg(k,'glass',o.glass,YN())}</fieldset>${btn('delobj',L('מחיקה','Delete'),'wide warn',`data-id="${id}"`)}`});
const factsSheet=()=>open(L('פרטי המרחב','About this space'),()=>{const r=room(),f=r.facts;return field(L('שם','Name'),'room','name',r.name,'type="text" maxlength="60" autocomplete="off"')+choose(L('סוג המרחב','Type of space'),'room','facts.kind',f.kind,[[null,L('לא ידוע','Not known')],...Object.entries(KINDS())])+`<div class="two">${field(L('קומה','Floor'),'room','facts.floor',f.floor,numeric(-5,120,1),L('0 היא קומת הכניסה','0 is the entrance floor'))}${field(L('קומות בבניין','Floors in building'),'room','facts.floors',f.floors,numeric(1,120,1),L('כולל קומת הכניסה','Including the entrance'))}</div>${[['shatter',L('זכוכית, קרמיקה או חרסינה בחדר','Glass, ceramic or porcelain in the room')],['wet',L('חדר רחצה או שירותים','Bathroom or toilet')],['light',L('מבנה קל: גבס, עץ, קרוואן או יביל','Light structure: drywall, wood, caravan')]].map(([k,t])=>`<fieldset><legend>${t}</legend>${seg('room','facts.'+k,f[k],YN())}</fieldset>`).join('')}<p class="dim">${L('האפליקציה לא יכולה לדעת לבד ממה עשוי קיר או אם החדר תקני. מה שלא בטוחים בו עדיף להשאיר כלא ידוע.','The app cannot tell what a wall is made of or whether a room meets a standard. Leave anything you are unsure of as not known.')}</p>${btn('close',L('סיום','Done'),'go wide')}`});
const routeSheet=()=>open(L('מסלול הגעה','Route'),()=>{const r=room();return`<p>${L('מתחילים מהמקום שבו נמצאים בדרך כלל, לוחצים התחלה והולכים למרחב.','Begin where you usually are, press start and walk to the space.')}</p><p class="num" id="clock" style="font-size:40px;font-weight:600;text-align:center">${r.route.sec??0}</p>${btn('clock',U.watch?L('הגעתי','I arrived'):L('התחלת מדידה','Start timing'),'go wide')}${field(L('שניות','Seconds'),'room','route.sec',r.route.sec,numeric(0,3600,1))}<label class="f">${L('הוראות קצרות למסלול','Short directions')}<small>${L('יופיעו במצב חירום','Shown in emergency mode')}</small><textarea id="rt" data-o="room" data-p="route.text" maxlength="400">${esc(r.route.text)}</textarea></label>`});
const northSheet=()=>{const r=room();U.nw??=0;if(U.nw>=r.walls.length)U.nw=0;open(L('קביעת צפון','Set north'),()=>{const q=room();return`${plan(q,{sel:U.nw,layers:{walls:1,opens:1,objs:0,stay:0}})}<p>${L(`מחזיקים את הטלפון שטוח, והקצה העליון שלו פונה אל קיר ${U.nw+1}, המסומן בירוק.`,`Hold the phone flat with its top edge pointing at wall ${U.nw+1}, marked in green.`)}</p><div class="chips">${q.walls.map((_,i)=>`<button data-a="nwall" data-i="${i}" aria-pressed="${i===U.nw}">${L('קיר','Wall')} ${i+1}</button>`).join('')}</div><p class="num" id="comp" role="status" style="font-size:20px;font-weight:600">${U.sensing?'':L('המצפן כבוי','Compass off')}</p>${U.sensing?btn('nsave',L('שמירת הכיוון','Save this direction'),'go wide','id="nsave" disabled'):btn('nstart',L('הפעלת המצפן','Turn on the compass'),'go wide')}<details><summary>${L('הזנה ידנית','Enter by hand')}</summary>${field(L(`לאיזה כיוון פונה קיר ${U.nw+1}, במעלות`,`Direction wall ${U.nw+1} faces, in degrees`),'north','deg',q.north?Math.round(Geo.wallBearing(q,U.nw)):'',numeric(0,360,1),L('0 צפון, 90 מזרח, 180 דרום, 270 מערב. אפשר לבדוק במפה','0 north, 90 east, 180 south, 270 west. You can check on a map'))}</details>`})};
const setNorth=(b,acc,how)=>change(r=>{const n=Geo.out(r,U.nw);r.north={axis:Geo.norm(b-Geo.angle(n.x,n.z)),acc,how}});
function ask(t,d,yes,f){open(t,()=>`<p>${d}</p><div class="row">${btn('yes',yes,'warn')}${btn('close',L('ביטול','Cancel'))}</div>`);U.yes=f}

/* ---------- input ---------- */
const target=(r,o)=>{const[k,id]=o.split(':');return k==='wall'?r.walls[+id]:k==='open'?r.opens.find(x=>x.id===id):k==='obj'?r.objs.find(x=>x.id===id):r};
const assign=(t,p,v)=>{const a=p.split('.'),l=a.pop();for(const k of a)t=t[k];t[l]=v};
function write(o,p,v){
 if(o==='new'){U.n[p]=v;return}
 if(o==='cam'){U.c[p]=v;return}
 if(o==='plan'){S.alert=v;save();return draw()}
 if(o==='sc'){S[U.which][p]=v;S[U.which].fix=null;save();return draw()}
 if(o==='home'){S.home=v?Direction.HOMES[v]:null;save();return draw()}
 if(o==='north'){if(v!=null)setNorth(v,10,'manual');return}
 const fl=p==='facts.floor'||p==='facts.floors'?{...room().facts,[p.slice(6)]:v}:null;
 if(fl&&fl.floor!=null&&fl.floors!=null&&fl.floor>=fl.floors){toast(L('הקומה גבוהה ממספר הקומות בבניין','The floor is above the number of floors in the building'),5000);return again()}
 change(r=>{
  if(p==='len')return setLen(r,+o.split(':')[1],v);
  const t=target(r,o);if(!t)return false;
  if(p==='from'){t.c=v+t.w/2;return}
  if(p==='w'&&o.startsWith('open')){const s=t.c-t.w/2;t.w=v;t.c=s+v/2;return}
  assign(t,p,v);if(p==='kind'&&v==='window'&&t.sill===0){t.sill=1;t.h=Math.min(t.h,1)}
 });
}
document.addEventListener('change',e=>{lazy=true;try{changed(e)}finally{lazy=false}});
function changed(e){
 const t=e.target;if(t.id==='imp')return load(t.files[0]);if(t.id==='missing'){U.c.missNext=t.checked;return}
 const{o,p}=t.dataset;if(!o)return;
 if(t.type==='checkbox')return write(o,p,t.checked);
 if(t.type==='number'){
  const v=t.value===''?null:+t.value,optional=/floor|sec|alert|deg/.test(p);
  if(t.validity.badInput||v==null&&!optional||v!=null&&(!Number.isFinite(v)||v<+t.min||v>+t.max)){toast(L(`מספר בין ${t.min} ל-${t.max}`,`A number from ${t.min} to ${t.max}`));t.value=t.defaultValue;return}
  const n=v!=null&&+t.step===1?Math.round(v):v;return write(o,p,n);
 }
 write(o,p,t.tagName==='SELECT'?t.value||null:t.value.trim());
}
let slide=0;document.addEventListener('input',e=>{
 const t=e.target;if(t.id==='fov'){U.c.fov=+t.value;return}
 if(t.id!=='bear'&&t.id!=='unc')return;const s=S[U.which];
 if(t.id==='unc')s.unc=+t.value;else if(s.kind==='custom')s.deg=+t.value;else s.fix=+t.value;
 /* The slider element must survive a drag, so only the drawing and the numbers are replaced while it moves. */
 if(!slide)slide=requestAnimationFrame(()=>{slide=0;if(U.at!=='lab'||!room())return;const r=room(),m=mapOf(r,S.a),lay={walls:1,opens:1,objs:1,map:1,from:1,to:1,roles:1};if(U.pair){const g=app.querySelectorAll('.pair svg');[S.a,S.b].forEach((q,i)=>g[i].outerHTML=plan(r,{map:mapOf(r,q),layers:lay}))}else $('#tap').outerHTML=plan(r,{id:'tap',map:m,layers:lay,pts:U.pts});const d=Direction.resolve(s,S.home);if(d&&$('#dfrom')){$('#dfrom').textContent=`${deg(d.from)}, ${compassWord(d.from)}`;$('#dto').textContent=`${deg(d.to)}, ${compassWord(d.to)}`}$('#uncv').textContent=`±${s.unc}°`});
});
document.addEventListener('change',e=>{if(e.target.id==='bear'||e.target.id==='unc'){save();draw()}});

const ACT={
 back(){if(leaving)return;if(!history.state?.at)return go(ROOT,undefined,true);leaving=setTimeout(()=>leaving=0,600);history.back()},home(){U.em='home';go(ROOT)},em(){U.em='home';go('em')},go(d){go(d.to,d.id)},close(){sheet.close()},
 tab(d){if(d.v==='live'||d.v==='scan'){const r=room();if(!r.north)return toast(L('קודם קובעים צפון','Set north first'));return ACT.cam({m:d.v})}U.tab=d.v;draw()},
 layer(d){U.lay[d.v]=U.lay[d.v]?0:1;draw()},shape(d){U.n.shape=d.v;draw()},
 make(){const{w,d,h,shape}=U.n,p=shape==='box'?[[0,0],[w,0],[w,d],[0,d]]:[[0,0],[w,0],[w,d/2],[w/2,d/2],[w/2,d],[0,d]],r=Geo.room(p.map(([x,z])=>({x,z})),{h});put(r);if(!S.main)S.main=r.id,save();U.n=null;go('room',r.id,true);history.replaceState({at:'room',id:r.id},'');factsSheet()},
 edit(){go('edit')},facts:factsSheet,north:northSheet,route:routeSheet,
 sizedok(){ask(L('המידות נכונות?','Are the measurements right?'),room().walls.map((_,i)=>`${L('קיר','Wall')} ${i+1}: ${Geo.wallLen(room(),i).toFixed(2)} ${L('מ׳','m')}`).join('<br>'),L('כן, בדקתי','Yes, I checked'),()=>change(r=>{r.sized=true}))},
 undo(){const t=U.undo.pop();if(t){put(JSON.parse(t));draw()}},
 wall(d){wallSheet(+d.i)},open(d){openSheet(d.id)},obj(d){objSheet(d.id)},
 addopen(d){const i=+d.i,id=Geo.uid(),win=d.v==='window';if(change(r=>{const l=Geo.wallLen(r,i);r.opens.push({id,wall:i,kind:d.v,c:l/2,w:Math.min(l,win?1.2:.85),sill:win?1:0,h:win?1:2.05,by:'user'})}))openSheet(id)},
 delopen(d){change(r=>{r.opens=r.opens.filter(o=>o.id!==d.id)});sheet.close()},
 addobj(){const id=Geo.uid();if(change(r=>{const c=Geo.cells(r,.25),b=Geo.bounds(r.pts),m={x:(b.x0+b.x1)/2,z:(b.z0+b.z1)/2},p=c.sort((a,b)=>Geo.dist(a,m)-Geo.dist(b,m))[0]||m;r.objs.push({id,kind:'shelf',x:p.x,z:p.z,w:1,d:.5,h:1.8,base:0,rot:0,fall:null,glass:null})}))objSheet(id)},
 delobj(d){change(r=>{r.objs=r.objs.filter(o=>o.id!==d.id)});sheet.close()},
 split(d){sheet.close();change(r=>Geo.splitWall(r,+d.i))},drop(d){sheet.close();if(change(r=>Geo.dropCorner(r,+d.i))===false)toast(L('אי אפשר להסיר את הפינה הזאת','This corner cannot be removed'))},
 straight(){if(change(r=>{const p=Geo.straighten(r.pts);if(!p)return false;r.pts=p;r.sized=false})===false)toast(L('אפשר ליישר רק חדר שכל פינותיו קרובות ל-90 מעלות','Only a room whose corners are all close to 90 degrees can be squared'),4000)},
 seg(d){write(d.o,d.p,JSON.parse(d.v));again()},
 del(){const r=room();ask(L('למחוק את החדר?','Delete this room?'),L(`"${esc(name(r))}" יימחק מהטלפון. אי אפשר לשחזר.`,`"${esc(name(r))}" will be removed from this phone. This cannot be undone.`),L('מחיקה','Delete'),()=>{S.rooms=S.rooms.filter(q=>q.id!==r.id);if(S.main===r.id)S.main=null;if(S.backup===r.id)S.backup=null;save();U.id=null;U.undo=[];go('rooms',null,true)})},
 yes(){const f=U.yes;U.yes=null;sheet.close();f?.()},
 stay(){const p=U.pt;if(change(r=>{r.stay=p}))toast(L('נקודת השהייה נשמרה','Staying point saved'))},
 suggest(){const r=room(),p=guide&&Safety.suggest(guide,r);if(!p)return toast(L('אין עדיין מספיק מידע. צריך סוג מרחב, דלת מסומנת וקיר פנימי מסומן','Not enough information yet. Set the type, a door and an inner wall'),5000);U.pt=p;draw();toast(L('נקודה שעומדת בכללי הישיבה, הרחוקה ביותר מפתחים. הבחירה ביניהן היא של האפליקציה','A point that meets the sitting rules, farthest from openings. Choosing among such points is the app’s own step'),6000)},
 labroom(d){U.id=d.id;U.undo=[];U.pts=[];draw()},which(d){U.which=d.v;draw()},scen(d){Object.assign(S[U.which],{kind:d.v,fix:null});save();draw()},unfix(){S[U.which].fix=null;save();draw()},
 pair(){U.pair=!U.pair;U.which='a';draw()},clearpts(){U.pts=[];draw()},
 locate(){if(!navigator.geolocation)return toast(L('אין גישה למיקום','Location is not available'));navigator.geolocation.getCurrentPosition(p=>{S.home=[+p.coords.latitude.toFixed(2),+p.coords.longitude.toFixed(2)];save();draw()},()=>toast(L('המיקום לא התקבל. אפשר לבחור עיר','No location. You can choose a city')),{timeout:15000,maximumAge:6e5})},
 main(d){S.main=d.id;if(S.backup===d.id)S.backup=null;save();draw()},backup(d){S.backup=d.id;if(S.main===d.id)S.main=null;save();draw()},swap(){[S.main,S.backup]=[S.backup,S.main];save();draw()},
 emw(d){U.em=d.v;draw()},emx(){const r=room(S.main),m=mapOf(r,S.a);$('#emx').innerHTML=m.error?`<p>${WHY()[m.error]}</p>`:plan(r,{map:m})+legend()},
 lang(d){LANG=S.lang=d.v;save();draw()},card,export:backup,
 wipe(){ask(L('למחוק הכול?','Delete everything?'),L('כל החדרים, התוכנית והמיקום יימחקו מהטלפון. אי אפשר לשחזר בלי קובץ גיבוי.','All rooms, the plan and the location will be removed from this phone. Without a backup file this cannot be undone.'),L('מחיקת הכול','Delete all'),()=>{try{localStorage.removeItem(KEY);localStorage.removeItem(KEY+'-damaged')}catch{}S=blank();S.lang=LANG;U.id=null;U.undo=[];go('home',null,true)})},
 clock(){if(U.watch){clearInterval(U.watch);U.watch=0;const s=Math.min(3600,Math.max(0,Math.ceil((Date.now()-U.t0)/1000)));write('room','route.sec',s)}else{U.t0=Date.now();U.watch=setInterval(()=>{const c=$('#clock');if(c)c.textContent=Math.floor((Date.now()-U.t0)/1000)},250)}again()},
 nwall(d){U.nw=+d.i;again()},
 async nstart(){if(U.starting||U.sensing)return;U.starting=true;const on=await Sense.start();U.starting=false;if(!on)return toast(L('אין גישה למצפן. אפשר להזין ידנית','No compass access. You can enter it by hand'),4000);if(!sheet.open)return Sense.stop();
  U.sensing=setInterval(()=>{const c=$('#comp'),g=Sense.aligner,q=g.result,a=Sense.att;if(!c||!a)return;const b=q&&Geo.norm(Geo.yawOf(a.top)+q.offset);c.textContent=!Sense.flat?L('להשכיב את הטלפון','Lay the phone flat'):!q?Geo.known(Sense.acc)?L('קורא מצפן...','Reading the compass...'):L('אין נתוני מצפן בטלפון הזה','No compass data on this phone'):`${deg(b)} ${compassWord(b)}, ±${Math.round(q.acc)}°${g.state==='noisy'?L('. לא יציב, להתרחק ממתכת','. Unsteady, move away from metal'):''}`;const s=$('#nsave');if(s)s.disabled=!q||!Sense.flat;U.nb=b;U.na=q?.acc},120);again()},
 nsave(){if(setNorth(U.nb,U.na,'compass'))sheet.close()},
 cam(d){const r=d.m==='measure'?null:room(),b=r&&Geo.bounds(r.pts),mid=r&&{x:(b.x0+b.x1)/2,z:(b.z0+b.z1)/2},in_=p=>Geo.inside(r.pts,p)?p:Geo.cells(r).sort((p,q)=>Geo.dist(p,mid)-Geo.dist(q,mid))[0]||r.pts[0];U.c={m:d.m,step:'start',eye:1.4,pts:[],miss:[],missNext:false,kind:'door',fov:66,at:r&&(U.pt||d.m==='live'&&r.stay||in_(mid))};U.at='cam';history.pushState({at:'cam',id:U.id},'');draw();scrollTo(0,0)},
 lookgo(){U.l.step==='none'&&(U.l=looking());draw();lookGo(true)},lookend:lookEnd,lookkind(d){U.l.pick=d.v;lookSeat(U.l);draw()},lookagain(){U.l=looking();draw();lookGo(true)},
 lookmodel(){const l=U.l,n=l.room?.north;l.model=!l.model;/* start with the threat direction at the far side */const from=n&&Direction.resolve(THREAT().s,THREAT().home).from;if(l.model)U.cam={yaw:Number.isFinite(from)?.35-(from-n.axis)*Geo.RAD:.6,pitch:.75,zoom:1};draw()},
 looksave(){const r=U.l.room;if(!S.rooms.some(q=>q.id===r.id))put(r);S.main=r.id;if(save())toast(L('נשמר. יופיע במצב חירום','Saved. It will show in Emergency mode'))},
 camgo:camGo,camnext(){U.c.m==='scan'?scanStart():camStep(U.c.m==='live'?'live':'corners')},camscan(){U.c.at={x:0,z:0};if(!Geo.inside(U.c.room.pts,U.c.at)){toast(L('הסימון לא מקיף את המקום שלך, ולכן החדר נשמר בלי סריקה','The corners do not surround you, so the room was saved without a scan'),5000);return ACT.camsave()}scanStart()},camskip(){if(U.c.m!=='measure')return toast(L('בלי מצפן אי אפשר להצמיד את התוכנית לתמונה','Without the compass the plan cannot be lined up'));U.c.skip=true;camStep('corners')},
 mark(){const c=U.c;if(!c.now)return;if(c.pts.length&&Geo.dist(c.pts.at(-1),c.now)<.15)return toast(L('הפינה הזאת כבר סומנה','This corner is already marked'));c.pts.push(c.now);c.miss.push(c.missNext);c.missNext=false;camStep('corners')},
 unmark(){U.c.pts.pop();U.c.miss.pop();camStep('corners')},
 camclose(){const c=U.c,g=Sense.aligner.result;c.room=Geo.room(c.pts.map(p=>({...p})),{how:'camera',north:g&&!c.skip?{axis:g.offset,acc:g.acc,how:'compass'}:null});c.room.walls.forEach((w,i)=>w.miss=!!c.miss[i]);if(c.missNext)c.room.walls.at(-1).miss=true;camStep('opens')},
 okind(d){U.c.kind=d.v;camStep('opens')},
 omark(){const c=U.c,h=c.now;if(!h)return;if(!c.p1){c.p1=h;return camStep('opens')}const p=c.p1;c.p1=null;if(p.wall!==h.wall||Math.abs(p.at-h.at)<.2||h.y-p.y<.2)toast(L('שתי הפינות צריכות להיות על אותו קיר, אחת למטה ואחת למעלה. מסמנים שוב','Both corners must be on the same wall, one low and one high. Mark again'),5000);else{const low=c.kind==='window'?Math.max(0,p.y):0;c.room.opens.push({id:Geo.uid(),wall:p.wall,kind:c.kind,c:(p.at+h.at)/2,w:Math.abs(p.at-h.at),sill:low,h:Math.min(6,h.y-low),by:'camera'})}camStep('opens')},
 camsave(){const c=U.c,s=c.bits?.some(Boolean);if(leaving)return;U.tab='3d';U.lay.scan=1;if(!c.room){if(s)change(q=>{q.scan={at:c.at,eye:c.eye,bits:Scan.pack(c.bits)}},true);return ACT.back()}rescue();toast(s?L('החדר נשמר. אפשר לסובב אותו באצבע','Room saved. Turn it with a finger'):L('החדר נשמר','Room saved'))}
};
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(b&&!b.disabled&&ACT[b.dataset.a])ACT[b.dataset.a](b.dataset)});
app.addEventListener('click',e=>{const s=e.target.closest('svg#tap');if(!s)return;const r=room(),p=svgPoint(s,e);if(!Geo.inside(r.pts,p))return;if(U.at==='lab'){U.pts=[...U.pts.slice(-2),p]}else U.pt=p;draw();if(U.at==='room')$('#point').scrollIntoView({block:'nearest',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'})});
/* dragging corners and objects on the plan */
app.addEventListener('pointerdown',e=>{
 const s=e.target.closest('svg#ed');if(!s||U.drag)return;const c=e.target.closest('[data-corner]'),o=e.target.closest('[data-obj]'),w=e.target.closest('[data-wall]'),r=room();
 U.drag={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false,c:c&&+c.dataset.corner,o:o?.dataset.obj,w:w&&+w.dataset.wall,was:structuredClone(r),now:structuredClone(r),p0:svgPoint(s,e),frame:Geo.bounds(r.pts)};app.setPointerCapture(e.pointerId);
});
app.addEventListener('pointermove',e=>{
 const d=U.drag;if(!d||e.pointerId!==d.id)return;if(!d.moved&&Math.hypot(e.clientX-d.x,e.clientY-d.y)<6)return;d.moved=true;const s=$('#ed'),p=svgPoint(s,e),q=structuredClone(d.was),r5=n=>Math.round(n*20)/20;
 if(d.c!=null){q.pts[d.c]={x:r5(p.x),z:r5(p.z)};if(!Geo.simple(q.pts))return;q.sized=false;Geo.fit(q)}
 else if(d.o){const o=q.objs.find(o=>o.id===d.o),x=o.x+p.x-d.p0.x,z=o.z+p.z-d.p0.z;if(!Geo.inside(q.pts,{x,z}))return;o.x=r5(x);o.z=r5(z)}else return;
 d.now=q;s.outerHTML=plan(q,{id:'ed',edit:1,frame:d.frame});$('#dims').textContent=q.walls.map((_,i)=>m1(Geo.wallLen(q,i))).join(' × ')+' '+L('מ׳','m');
});
const drop=e=>{const d=U.drag;if(!d||e.pointerId!==d.id)return;U.drag=null;if(d.moved&&e.type==='pointerup'&&(d.c!=null||d.o))return change(r=>Object.assign(r,d.now));draw();if(e.type!=='pointerup'||d.moved)return;if(d.o)objSheet(d.o);else if(d.w!=null)wallSheet(d.w)};
app.addEventListener('pointerup',drop);app.addEventListener('pointercancel',drop);

/* ---------- files ---------- */
async function give(blob,file,box){
 const f=new File([blob],file,{type:blob.type});
 if(navigator.canShare?.({files:[f]}))try{return await navigator.share({files:[f]})}catch(e){if(e.name==='AbortError')return}
 const u=URL.createObjectURL(blob);box.innerHTML=`${blob.type==='image/png'?`<img src="${u}" alt="${L('כרטיס חירום','Emergency card')}" style="width:100%;border-radius:16px">`:''}<a class="b wide" href="${u}" download="${file}">${L('שמירת הקובץ','Save the file')}</a>`;
}
function backup(){const d=new Date,p=n=>String(n).padStart(2,'0');give(new Blob([JSON.stringify(S)],{type:'application/json'}),`safespace-${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}.json`,$('#out'))}
async function load(f){
 if(!f)return;$('#imp').value='';let d;try{if(f.size>5e6)throw 0;d=clean(JSON.parse(await f.text()))}catch{return toast(L('זה לא קובץ גיבוי של SafeSpace','This is not a SafeSpace backup'),4000)}
 ask(L('לטעון את הגיבוי?','Load this backup?'),L(`הקובץ מכיל ${d.rooms.length} חדרים. הוא יחליף את ${S.rooms.length} החדרים שבטלפון.`,`The file has ${d.rooms.length} rooms. It will replace the ${S.rooms.length} rooms on this phone.`)+(d.lost?` ${L(`${d.lost} חדרים פגומים לא ייטענו.`,`${d.lost} damaged rooms will be left out.`)}`:''),L('טעינה','Load'),()=>{S=d;LANG=S.lang;U.id=null;U.undo=[];save();go('rooms',null,true)});
}
function card(){
 const r=room(S.main);if(!r||!guide)return;const c=document.createElement('canvas'),W=c.width=1080,H=c.height=1920,x=c.getContext('2d');x.fillStyle='#00643c';x.fillRect(0,0,W,H);x.fillStyle='#fff';x.direction=LANG==='he'?'rtl':'ltr';x.textAlign='start';
 const X=LANG==='he'?W-80:80;let y=130;const say=(t,s,w=600,gap=1.25)=>{x.font=`${w} ${s}px Noto,system-ui,sans-serif`;for(const para of String(t).split('\n')){let l='';for(const k of para.split(/\s+/)){if(l&&x.measureText(l+' '+k).width>W-160){x.fillText(l,X,y);y+=s*gap;l=k}else l=l?l+' '+k:k}x.fillText(l,X,y);y+=s*gap}};
 say(L('בהתרעה נכנסים אל','On an alert, go to'),44,400);y+=30;say(name(r),92,600,1.1);if(r.route.text)say(r.route.text.slice(0,160),44,400);y+=20;for(const a of Safety.actions(guide,r.facts.kind||'plain')){x.fillRect(80,y-50,W-160,2);y+=20;say(a.text[LANG],48);y+=14}
 const b=Geo.bounds(r.pts),top=y+10,room_=Math.min(H-top-150,560);if(room_>200){const k=Math.min((W-200)/(b.x1-b.x0),room_/(b.z1-b.z0)),q=p=>[W/2+(p.x-(b.x0+b.x1)/2)*k,top+room_/2+(p.z-(b.z0+b.z1)/2)*k];x.strokeStyle='#fff';x.lineWidth=10;x.beginPath();r.pts.forEach((p,i)=>x[i?'lineTo':'moveTo'](...q(p)));x.closePath();x.stroke();for(const o of r.opens){x.strokeStyle=o.kind==='window'?'#8fe3bb':'#00643c';x.lineWidth=14;x.beginPath();x.moveTo(...q(Geo.along(r,o.wall,o.c-o.w/2)));x.lineTo(...q(Geo.along(r,o.wall,o.c+o.w/2)));x.stroke()}if(r.stay){x.beginPath();x.arc(...q(r.stay),24,0,7);x.fill()}}
 y=H-90;say(L('ההתרעות וההנחיות הקובעות הן של פיקוד העורף. מוקד 104','Alerts and binding instructions come from the Home Front Command. Hotline 104'),34,400);
 c.toBlob(async b=>{if(!b)return toast(L('הכנת הכרטיס נכשלה','The card could not be made'));open(L('כרטיס חירום','Emergency card'),()=>'<div id="cardbox"></div>');const box=$('#cardbox');const u=URL.createObjectURL(b);box.innerHTML=`<img src="${u}" alt="${L('כרטיס חירום','Emergency card')}" style="width:100%;border-radius:16px"><p class="dim" style="margin-block:12px">${L('לחיצה ארוכה על התמונה שומרת אותה בתמונות.','Press and hold the picture to save it to Photos.')}</p>`;const s=document.createElement('button');s.className='b go wide';s.textContent=L('שיתוף או שמירה','Share or save');s.onclick=()=>give(b,'safespace.png',box);box.append(s)},'image/png');
}

/* ---------- start ---------- */
document.addEventListener('visibilitychange',()=>{if(document.hidden)cut();else if(U.at==='look'&&U.l.step==='start')lookGo(false)});
{const q=new URLSearchParams(location.search);if(q.has('em'))U.at='em';else if(q.has('tools'))U.at='home'}
history.replaceState({at:U.at==='em'?'look':U.at,id:null},'');
draw();ready.then(()=>{if(!sheet.open&&!['cam','look'].includes(U.at))draw()});
if(broken)toast(L('הנתונים השמורים היו פגומים. עותק שלהם נשמר בצד','Saved data was damaged. A copy was set aside'),6000);else if(S.lost)toast(L(`${S.lost} חדרים פגומים לא נטענו`,`${S.lost} damaged rooms were not loaded`),6000);
navigator.storage?.persist?.().catch(()=>{});
if('serviceWorker'in navigator&&(location.hostname.endsWith('.github.io')||location.hostname==='localhost')){
 /* a new version is used at once, but only from the quiet home screen, never during an emergency or an edit */
 const had=navigator.serviceWorker.controller;navigator.serviceWorker.addEventListener('controllerchange',()=>{if(had&&(U.at==='home'||U.at==='look'&&U.l.step==='start')&&!sheet.open)location.reload()});
 navigator.serviceWorker.register('sw.js').catch(()=>{});
}
}
