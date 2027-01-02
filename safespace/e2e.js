// node e2e.js [shots-folder] : drives the real pages in Chromium with simulated phone sensors. Needs Playwright and a server on :8123.
'use strict';
const{chromium}=require('playwright'),A=require('assert'),G=require('./geo.js'),shots=process.argv[2],URL_='http://localhost:8123/';
(async()=>{
 const b=await chromium.launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});let total=0;
 /* four independent parts, each with its own phone, run side by side */
 const part=async which=>{let n=0,errors=[];
 const fresh=async(o={})=>{const c=await b.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,locale:'he-IL',permissions:['camera','accelerometer','gyroscope'],...o}),p=await c.newPage();p.setDefaultTimeout(6000);p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});await p.goto(URL_);return p};
 const t=async(name,f)=>{try{await f();A.deepEqual(errors,[]);n++;console.log('ok  '+name)}catch(e){console.log('FAIL '+name+'\n     '+String(e.message).split('\n').slice(0,6).join('\n     '));process.exitCode=1;errors=[];await p.evaluate(()=>{clearInterval(window.__s);document.querySelector('#sheet')?.close()}).catch(()=>{})}};
 const shot=(p,f,full=true)=>shots?p.screenshot({path:`${shots}/${f}.png`,fullPage:full}):0;
 const data=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('safespace-v1')));
 const act=(p,a,x='')=>p.locator(`[data-a="${a}"]${x}`).first().click();
 const tap=async(p,x,y)=>{const s=await p.locator('#tap').boundingBox();await p.locator('#tap').click({position:{x:s.width*x,y:s.height*y}})};
 const shut=p=>p.locator('#sheet [data-a="close"]').first().click();
 /* phone attitude with the top edge or camera at a true bearing; the alpha origin is turned by 77 degrees as on a real iPhone */
 const SPIN=77,turn=(p,bearing,pitch,acc=8)=>p.evaluate(([bearing,pitch,acc,SPIN])=>{const flat=pitch===null,e=new Event('deviceorientation');Object.assign(e,{alpha:((-(bearing+SPIN))%360+360)%360,beta:flat?0:90+pitch,gamma:0,webkitCompassHeading:((bearing-5)%360+360)%360,webkitCompassAccuracy:acc});dispatchEvent(e)},[bearing,pitch,acc,SPIN]);
 const sensors=async p=>p.evaluate(()=>{window.__s=setInterval(()=>{const e=new Event('deviceorientation');Object.assign(e,{alpha:0,beta:0,gamma:0,webkitCompassHeading:-1,webkitCompassAccuracy:-1});dispatchEvent(e)},40)});
 const quiet=p=>p.evaluate(()=>clearInterval(window.__s));

 const p=await fresh();
 if(which==='a'){
 await t('first start: example home, no data written',async()=>{await p.waitForSelector('.hero');await shot(p,'01-home');A.equal(await p.evaluate(()=>localStorage.length),0)});
 await t('emergency with nothing saved shows general official steps',async()=>{await act(p,'em');A(await p.locator('ol li').count()>=2);await shot(p,'02-em-empty');await act(p,'home')});
 await t('create a room by size and fill in its facts',async()=>{
  await act(p,'go','[data-to="new"]');await shot(p,'03-new');await p.fill('#f-new-w','4');await p.fill('#f-new-d','3');await act(p,'make');
  await p.fill('#f-room-name','החדר של <b>נועה</b>');await p.selectOption('#s-room-facts-kind','inner');await p.fill('#f-room-facts-floor','2');await p.fill('#f-room-facts-floors','6');
  for(const k of['shatter','wet','light'])await p.locator(`#sheet [data-p="facts.${k}"][data-v="false"]`).click();await shot(p,'04-facts',false);await shut(p);
  const d=await data(p),r=d.rooms[0];A.equal(r.name,'החדר של <b>נועה</b>');A.equal(r.facts.kind,'inner');A.equal(r.facts.floor,2);A.equal(r.facts.shatter,false);A.equal(d.main,r.id);A.equal(await p.locator('h1 b').count(),0,'a name must stay text')});
 await t('walls, a door and a window',async()=>{
  await act(p,'edit');await act(p,'wall','[data-i="0"]');await p.locator('#sheet [data-p="side"][data-v=\'"out"\']').click();await p.locator('#sheet [data-a="addopen"][data-v="window"]').click();await shot(p,'05-opening',false);await shut(p);
  await act(p,'wall','[data-i="2"]');await p.locator('#sheet [data-p="side"][data-v=\'"in"\']').click();await p.locator('#sheet [data-a="addopen"][data-v="door"]').click();await shut(p);
  await act(p,'wall','[data-i="3"]');await p.locator('#sheet [data-p="side"][data-v=\'"in"\']').click();await shut(p);await act(p,'wall','[data-i="1"]');await p.locator('#sheet [data-p="side"][data-v=\'"in"\']').click();await shut(p);
  const r=(await data(p)).rooms[0];A.deepEqual(r.walls.map(w=>w.side),['out','in','in','in']);A.deepEqual(r.opens.map(o=>o.kind),['window','door'])});
 await t('wall length keeps the rectangle; a bad value is refused; undo works',async()=>{
  await act(p,'wall','[data-i="0"]');await p.fill('#f-wall-0-len','5');await p.keyboard.press('Tab');let r=(await data(p)).rooms[0];A.equal(Math.round(G.area(r)*100)/100,15);await p.fill('#f-wall-0-len','999');await p.keyboard.press('Tab');A.equal(G.wallLen((await data(p)).rooms[0],0).toFixed(1),'5.0');await shut(p);
  await act(p,'undo');A.equal(G.area((await data(p)).rooms[0]),12)});
 await t('dragging a corner moves it, and the plan stays usable',async()=>{
  const c=await p.locator('[data-corner="2"]').boundingBox();await p.mouse.move(c.x+c.width/2,c.y+c.height/2);await p.mouse.down();await p.mouse.move(c.x+c.width/2-20,c.y+c.height/2-15,{steps:4});await p.mouse.up();A(G.area((await data(p)).rooms[0])<12);await act(p,'undo');A.equal(G.area((await data(p)).rooms[0]),12)});
 await t('add an object and mark it',async()=>{await act(p,'addobj');await p.locator('#sheet [data-p="fall"][data-v="true"]').click();await shut(p);A.equal((await data(p)).rooms[0].objs[0].fall,true);await shot(p,'06-edit')});
 await t('QA 7: no north means a reason and no map',async()=>{await act(p,'back');await p.waitForSelector('.chips');await act(p,'layer','[data-v="map"]');A(await p.locator('.exper').first().innerText().then(x=>x.includes('צפון')))});
 await t('north from a flat phone, magnetic corrected to true',async()=>{
  await p.evaluate(()=>{window.__s=setInterval(()=>{const e=new Event('deviceorientation');Object.assign(e,{alpha:283,beta:0,gamma:0,webkitCompassHeading:355,webkitCompassAccuracy:9});dispatchEvent(e)},15)});
  await act(p,'north');await act(p,'nstart');await p.waitForSelector('#nsave:not([disabled])');await shot(p,'07-north',false);await act(p,'nsave');await quiet(p);const k=(await data(p)).rooms[0].north;A(Math.abs(G.turn(k.axis,0))<.01,'axis '+k.axis);A.equal(k.how,'compass');A.equal(Math.round(k.acc),9)});
 await t('QA 6: a phone without a compass cannot save a direction',async()=>{await sensors(p);await act(p,'north');await act(p,'nstart');await p.waitForTimeout(1500);A(await p.locator('#nsave').isDisabled());A((await p.locator('#comp').innerText()).includes('אין נתוני מצפן'));await shut(p);await quiet(p)});
 await t('point check shows official and experimental apart, with unknowns',async()=>{await tap(p,.42,.55);await p.waitForSelector('#point .off');A.equal(await p.locator('#point .exper').count(),1);const x=await p.locator('#point').innerText();A(x.includes('לא ניתן לאמת'));A(x.includes('לא ראיה לבטיחות'));await shot(p,'08-room')});
 await t('suggested staying point is saved',async()=>{await act(p,'suggest');await act(p,'stay');A((await data(p)).rooms[0].stay)});
 await t('QA 4: 3D model turns and keeps its north',async()=>{await act(p,'tab','[data-v="3d"]');await shot(p,'09-3d');const c=await p.locator('#v3').boundingBox(),h=()=>p.evaluate(()=>document.querySelector('#v3').toDataURL().length+document.querySelector('#v3').toDataURL().slice(5000,9000)),a=await h();await p.mouse.move(c.x+200,c.y+150);await p.mouse.down();await p.mouse.move(c.x+60,c.y+120,{steps:5});await p.mouse.up();await p.waitForTimeout(100);A.notEqual(await h(),a);await shot(p,'10-3d-turned');const k=(await data(p)).rooms[0].north;A(Math.abs(G.turn(k.axis,0))<.01)});
 await t('QA 1, 2, 3, 9: scenarios show source and travel, and the map changes',async()=>{
  await p.evaluate(()=>history.back());await p.waitForTimeout(200);if(!await p.locator('.hero').count()){await p.goto(URL_)}await act(p,'go','[data-to="lab"]');const maps=new Set;
  for(const[k,f,to]of[['east','90°','270°'],['west','270°','90°'],['north','0°','180°'],['south','180°','0°']]){await act(p,'scen',`[data-v="${k}"]`);A((await p.locator('#dfrom').innerText()).startsWith(f),k);A((await p.locator('#dto').innerText()).startsWith(to),k);maps.add(await p.locator('#tap').innerHTML())}A.equal(maps.size,4);await act(p,'scen','[data-v="north"]');await shot(p,'11-lab')});
 await t('Iran asks for a city, then gives a wide-sector direction; correction works',async()=>{await act(p,'scen','[data-v="iran"]');A.equal(await p.locator('#dfrom').count(),0);await p.selectOption('#s-home-city','telaviv');A((await p.locator('#dfrom').innerText()).startsWith('71°'));await p.locator('#bear').fill('100');A((await p.locator('#dfrom').innerText()).startsWith('100°'));A((await p.locator('#dto').innerText()).startsWith('280°'));await act(p,'unfix');A((await p.locator('#dfrom').innerText()).startsWith('71°'))});
 await t('compare two scenarios and three points',async()=>{for(const[x,y]of[[.4,.45],[.6,.55]])await tap(p,x,y);A.equal(await p.locator('table tr').count(),3);await shot(p,'12-points');await act(p,'pair');A.equal(await p.locator('.pair svg').count(),2);await act(p,'which','[data-v="b"]');await p.locator('#bear').fill('0');await shot(p,'13-pair')});
 await t('QA 10: every direction screen says experimental and no score is shown',async()=>{const x=await p.locator('#app').innerText();A(x.includes('ניסיוני'));A(!/ציון בטיחות[^.]*\d/.test(x))});

 }if(which==='b'){
 await t('measure a room with the camera, including a window',async()=>{
  await p.goto(URL_);await act(p,'go','[data-to="new"]');await act(p,'cam');await sensors(p);await act(p,'camgo');await p.waitForSelector('#next');await quiet(p);
  for(let i=0;i<30;i++)await turn(p,i*12,null);await p.waitForSelector('#next:not([disabled])');await shot(p,'14-flat',false);await act(p,'camnext');
  /* 4 x 3 room, standing at 1.5,1.2, room axis at 30 degrees true */
  const eye=1.4,at={x:1.5,z:1.2},aim=async(x,z,y=0)=>{const dx=x-at.x,dz=z-at.z;await turn(p,G.norm(G.angle(dx,dz)+30),Math.atan2(y-eye,Math.hypot(dx,dz))/G.RAD);await p.waitForSelector('#mark:not([disabled])');await p.waitForTimeout(60)};
  for(const[x,z]of[[0,0],[4,0],[4,3],[0,3]]){await aim(x,z);await p.click('#mark')}await shot(p,'15-corners',false);await act(p,'camclose');
  await p.locator('[data-a="okind"][data-v="window"]').click();await aim(1,0,1);await p.click('#mark');await aim(2.2,0,2);await p.click('#mark');await shot(p,'16-openings',false);await act(p,'camsave');await shut(p);
  const r=(await data(p)).rooms.at(-1);A(Math.abs(G.area(r)-12)<.01,'area '+G.area(r));const o=r.opens[0];for(const[v,w]of[[o.w,1.2],[o.sill,1],[o.h,1],[o.c,1.6]])A(Math.abs(v-w)<.02,v+' '+w);A(Math.abs(G.turn(G.wallBearing(r,0),30))<.1,'wall 1 faces '+G.wallBearing(r,0));A.equal(r.how,'camera');A.equal(r.sized,false);A.equal(r.walls[0].side,null);
  A.equal(await p.evaluate(()=>document.querySelectorAll('video').length),0)});
 await t('live camera view draws the plan at the right bearing',async()=>{
  await act(p,'tab','[data-v="live"]');await sensors(p);await act(p,'camgo');await p.waitForSelector('#next');await quiet(p);for(let i=0;i<30;i++)await turn(p,i*12,null);await p.waitForSelector('#next:not([disabled])');await act(p,'camnext');await turn(p,71,-5);await p.waitForTimeout(300);A((await p.locator('#read').innerText()).startsWith('71°'));await shot(p,'17-live',false);await p.locator('.cam [data-a="back"]').click();await p.waitForSelector('#tap,#v3')});

 }if(which==='c'){
 await p.evaluate(x=>localStorage.setItem('safespace-v1',x),JSON.stringify(two()));await p.reload();
 await t('plan screen: several rooms, order, main, sources',async()=>{
  await p.goto(URL_);await act(p,'go','[data-to="rooms"]');await shot(p,'19-rooms');await p.locator('[data-to="room"]').nth(1).click();await act(p,'facts');await p.fill('#f-room-name','ממ״ד הורים');await p.selectOption('#s-room-facts-kind','mamad');await shut(p);await act(p,'route');await p.fill('#f-room-route-sec','25');await p.fill('#rt','מהסלון ימינה, דלת אחרונה במסדרון');await p.keyboard.press('Tab');await shot(p,'20-route',false);await shut(p);
  await p.goto(URL_);await act(p,'go','[data-to="plan"]');await p.waitForSelector('section h2');const h=await p.locator('section h2').allInnerTexts();A(h[0].includes('ממ״ד הורים'),h[0]);await p.fill('#f-plan-alert','90');await p.keyboard.press('Tab');await act(p,'main');await shot(p,'21-plan');const d=await data(p);A.equal(d.main,d.rooms[1].id);A.equal(d.alert,90)});
 await t('emergency card is made',async()=>{await act(p,'card');await p.waitForSelector('#cardbox img');if(shots)require('fs').writeFileSync(shots+'/22-card.png',Buffer.from(await p.evaluate(()=>{const i=document.querySelector('#cardbox img'),c=document.createElement('canvas');c.width=i.naturalWidth;c.height=i.naturalHeight;c.getContext('2d').drawImage(i,0,0);return c.toDataURL().split(',')[1]}),'base64'));await shot(p,'23-card',false);await shut(p)});
 await t('emergency: saved space, short steps, not at home',async()=>{await p.goto(URL_);const s=Date.now();await act(p,'em');await p.waitForSelector('.to');A(Date.now()-s<1000);const x=await p.locator('#app').innerText();A(x.includes('ממ״ד הורים')&&x.includes('90 מעלות')&&x.includes('דלת אחרונה'));A(!await p.locator('.em .exper').isVisible(),'the experimental layer starts closed');await shot(p,'24-em');for(const k of['building','out','car']){await act(p,'emw',`[data-v="${k}"]`);A(await p.locator('ol li').count())}await shot(p,'25-em-car')});
 await t('offline: the app and the saved plan open with no network',async()=>{await p.evaluate(()=>navigator.serviceWorker.ready);await p.waitForFunction(async()=>(await(await caches.open((await caches.keys())[0])).keys()).length>=16);await p.context().setOffline(true);await p.goto(URL_+'?em');await p.waitForSelector('.to');A((await p.locator('.to').innerText()).includes('ממ״ד'));A((await p.locator('ol').innerText()).includes('90'));A(await p.evaluate(()=>document.fonts.load('600 16px Noto','א').then(f=>f.length>0)));await p.context().setOffline(false);errors=[]});
 await t('backup, delete all, restore',async()=>{await p.goto(URL_);await act(p,'go','[data-to="set"]');await shot(p,'26-settings');const before=await data(p);await act(p,'wipe');await act(p,'yes');A.equal(await p.evaluate(()=>localStorage.getItem('safespace-v1')),null);await act(p,'go','[data-to="set"]');await p.setInputFiles('#imp',{name:'b.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(before))});await act(p,'yes');const after=await data(p);A.deepEqual(after.rooms,before.rooms);A.equal(after.main,before.main)});
 await t('a hostile or damaged file changes nothing or is cleaned',async()=>{await p.goto(URL_);await act(p,'go','[data-to="set"]');await p.setInputFiles('#imp',{name:'b.json',mimeType:'application/json',buffer:Buffer.from('{"v":9}')});A.equal(await p.locator('#sheet[open]').count(),0);
  const bad={v:1,lang:'he',main:'x"><img src=x onerror=alert(1)>',rooms:[{id:'"><img src=x>',name:'<img src=x onerror=alert(1)>',pts:[{x:0,z:0},{x:3,z:0},{x:3,z:3},{x:0,z:3}],h:'<b>',walls:[{side:'<i>'}],opens:[{id:'a b"',wall:0,kind:'zz',c:'x'}],facts:{kind:'<img>',floor:'<img>'}},{pts:[{x:0,z:0}]}]};
  await p.setInputFiles('#imp',{name:'b.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(bad))});await act(p,'yes');const d=await data(p);A.equal(d.rooms.length,1);A.equal(d.rooms[0].h,2.6);A.equal(d.main,null);A.equal(await p.locator('#app img').count(),0)});
 }if(which==='d'){
 await t('declined sensors lead to manual entry',async()=>{const q=await fresh();await q.evaluate(()=>{DeviceOrientationEvent.requestPermission=async()=>'denied'});await act(q,'go','[data-to="new"]');await act(q,'cam');await act(q,'camgo');await q.waitForSelector('[data-a="go"][data-to="new"]');await shot(q,'18-nosensor');await q.context().close()});
 await t('damaged saved data is set aside, and the app still opens',async()=>{const q=await fresh();await q.evaluate(()=>localStorage.setItem('safespace-v1','{oops'));await q.reload();await q.waitForSelector('.hero');A.equal(await q.evaluate(()=>localStorage.getItem('safespace-v1-damaged')),'{oops');await q.context().close()});
 await t('English, left to right, dark, small phone: no sideways scroll on any screen',async()=>{const q=await fresh({viewport:{width:320,height:640},colorScheme:'dark'});await q.evaluate(x=>localStorage.setItem('safespace-v1',x),JSON.stringify(sample()));await q.reload();
  const wide=()=>q.evaluate(()=>document.documentElement.scrollWidth-innerWidth);A(await wide()<=0,'home');await shot(q,'30-en-home');for(const s of['new','rooms','plan','lab','set']){await act(q,'go',`[data-to="${s}"]`);A(await wide()<=0,s);await shot(q,'31-en-'+s);await q.goto(URL_)}await act(q,'em');A(await wide()<=0,'em');await shot(q,'32-en-em');A.equal(await q.evaluate(()=>document.documentElement.dir),'ltr');A(!/[א-ת]/.test(await q.locator('#app').innerText()),'Hebrew left in English');await q.context().close()});
 }total+=n;await p.context().close()};
 await Promise.all([...'abcd'].map(part));
 await b.close();console.log(total+' browser checks passed');
})();
function sample(){const r=G.room([{x:0,z:0},{x:4,z:0},{x:4,z:2},{x:2.4,z:2},{x:2.4,z:3.6},{x:0,z:3.6}],{id:'r1',name:'Parents room',north:{axis:25,acc:8,how:'compass'},stay:{x:.5,z:3},sized:true});r.facts={kind:'mamad',floor:2,floors:6,shatter:false,wet:false,light:false};r.walls.forEach((w,i)=>w.side=i<2?'out':'in');r.opens=[{id:'w1',wall:0,kind:'window',c:2,w:1.1,sill:1,h:1},{id:'d1',wall:4,kind:'door',c:1.8,w:.8,sill:0,h:2}];r.objs=[{id:'o1',kind:'shelf',x:3.6,z:1.5,w:.6,d:.4,h:1.9,base:0,rot:0,fall:true,glass:null}];r.route={sec:25,text:'Turn right from the living room'};return{v:1,lang:'en',home:[32.08,34.78],rooms:[r],main:'r1',backup:null,alert:90}}

function two(){const s=sample(),q=structuredClone(s.rooms[0]);Object.assign(q,{id:'r0',name:'מסדרון'});q.facts.kind='inner';s.rooms.unshift(q);s.main='r0';s.lang='he';return s}
