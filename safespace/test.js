// node test.js : geometry, compass, the directional layer and the official engine
'use strict';
const A=require('assert'),fs=require('fs'),G=require('./geo.js'),D=require('./direction.js'),S=require('./safety.js'),g=S.check(JSON.parse(fs.readFileSync(__dirname+'/guidelines.json')));
let n=0;const t=(name,f)=>{f();n++;console.log('ok  '+name)},near=(a,b,e=1e-6,m)=>A(Math.abs(a-b)<=e,`${m||''} ${a} is not ${b}`);
/* 4 x 3 m. Wall 0 faces up the plan, 1 right, 2 down, 3 left. */
const box=(side,axis=0,acc=0)=>{const r=G.room([{x:0,z:0},{x:4,z:0},{x:4,z:3},{x:0,z:3}],{north:{axis,acc,how:'manual'}});if(side!=null)r.opens=[{id:'w',wall:side,kind:'window',c:G.wallLen(r,side)/2,w:1.2,sill:.5,h:1.6}];return r};
const from=(deg,unc=0)=>({kind:'custom',deg,unc}),cat=(r,deg,p={x:2,z:1.5})=>D.analyse(r,from(deg),null).at(p).cat;
const L=[[0,0],[4,0],[4,2],[2,2],[2,4],[0,4]].map(([x,z])=>({x,z}));

t('QA 1-3: source and travel are opposite for E, W, N, S',()=>{for(const[k,a,b]of[['east',90,270],['west',270,90],['north',0,180],['south',180,0]]){const d=D.resolve({kind:k,unc:0});A.equal(d.from,a);A.equal(d.to,b)}});
t('QA 5: source and travel cannot be overwritten or meet',()=>{const d=D.threat(90);A.throws(()=>{d.from=270});for(let a=0;a<360;a+=7)near(Math.abs(G.turn(D.threat(a).to,D.threat(a).from)),180)});
t('angles wrap at north',()=>{A.equal(G.norm(-90),270);A.equal(G.norm(720),0);A.equal(G.turn(10,350),20);A.equal(G.turn(350,10),-20)});
t('room axes match the compass',()=>{const e=G.toFloor(0,90);near(e.x,1);near(e.z,0);for(let x=0;x<360;x+=37)for(let b=0;b<360;b+=45){const d=G.toFloor(x,b);near(G.turn(G.toBearing(x,d.x,d.z),b),0)}});
t('Iran needs a home, spreads wide, and can be corrected',()=>{
 A.equal(D.resolve({kind:'iran',ref:'tehran'},null),null);near(D.resolve({kind:'iran',ref:'tehran'},D.HOMES.telaviv).from,71,1);
 const all=Object.keys(D.IRAN).map(ref=>D.resolve({kind:'iran',ref},D.HOMES.telaviv).from);A(Math.max(...all)-Math.min(...all)>20);
 A.equal(D.resolve({kind:'iran',ref:'tehran',fix:95},null).from,95)});
t('compass averaging works across north with noise',()=>{const a=new G.Aligner;for(let i=0;i<60;i++)a.add(i*6,i*6+350+(i%2?15:-15),10);A.equal(a.state,'ready');near(G.turn(a.result.offset,350),0,.5);A(a.result.acc>=10)});
t('QA 6: invalid compass gives no direction, magnetic noise is flagged',()=>{const a=new G.Aligner;for(let i=0;i<70;i++)a.add(0,0,-1);A.equal(a.result,null);A.equal(a.state,'noisy');
 const b=new G.Aligner;for(let i=0;i<40;i++)b.add(0,i*9,10);A.equal(b.state,'noisy');A.equal(G.quality({acc:b.result.acc}),'poor');const c=new G.Aligner;c.add(NaN,0,5);c.add(0,0,null);c.add(0,0,undefined);A.equal(c.n,0,'no accuracy means no compass')});
t('phone attitude: flat, upright and turned',()=>{
 near(G.yawOf(G.attitude(0,0,0).top),0);near(G.yawOf(G.attitude(270,0,0).top),90);/* alpha grows anticlockwise */
 const up=G.attitude(270,90,0).back;near(G.yawOf(up),90);near(G.pitchOf(up),0);
 near(G.pitchOf(G.attitude(0,45,0).back),-45);for(const[a,b,c]of[[10,50,20],[200,80,-15]]){const v=G.attitude(a,b,c);near(Math.hypot(...v.back),1);near(v.back.reduce((s,x,i)=>s+x*v.top[i],0),0)}});
t('camera marks: 45 degrees down at 1.5 m is 1.5 m away, near-horizontal is refused',()=>{const p=G.floorHit(G.attitude(0,45,0).back,1.5);near(p.x,0);near(p.z,-1.5);A.equal(G.floorHit(G.attitude(0,85,0).back,1.5),null);A(G.floorError({x:0,z:-4},1.5)>G.floorError({x:0,z:-2},1.5))});
t('a whole room measured through the camera comes back right, for any phone yaw',()=>{
 const h=1.5,at={x:1.7,z:1.2};
 for(const spin of[0,77,211]){
  const pts=box().pts.map(c=>{const x=c.x-at.x,z=c.z-at.z,r=Math.hypot(x,z),yaw=G.angle(x,z)+spin,pitch=Math.atan2(h,r)/G.RAD;return G.floorHit(G.attitude(-yaw,90-pitch,0).back,h)});
  near(G.area({pts}),12,.001);const r=G.room(pts,{north:{axis:0,acc:0}});near(G.turn(G.wallBearing(r,1),90+spin),0,.01)}});
t('L-shaped room: area, outward sides, floor cells, either winding',()=>{for(const pts of[L,[...L].reverse()]){const r=G.room(pts,{north:{axis:0,acc:0}});near(G.area(r),12);r.walls.forEach((_,i)=>{const o=G.out(r,i),m=G.along(r,i,G.wallLen(r,i)/2);A(!G.inside(pts,{x:m.x+o.x*.1,z:m.z+o.z*.1}));A(G.inside(pts,{x:m.x-o.x*.1,z:m.z-o.z*.1}))});A(!G.cells(r).some(p=>p.x>2&&p.z>2))}});
t('crossed or tiny outlines are refused',()=>{A(G.simple(L));A(!G.simple([{x:0,z:0},{x:4,z:3},{x:4,z:0},{x:0,z:3}]));A(!G.simple([{x:0,z:0},{x:1,z:0}]));A(!G.simple([{x:0,z:0},{x:.1,z:0},{x:0,z:.1}]))});
t('splitting a wall and dropping the corner keeps openings in place',()=>{const r=box(1);r.opens[0].c=2.3;const p=G.along(r,1,2.3);G.splitWall(r,1);A.equal(r.opens[0].wall,2);let q=G.along(r,2,r.opens[0].c);near(q.z,p.z);A(G.dropCorner(r,2));A.equal(r.opens[0].wall,1);q=G.along(r,1,r.opens[0].c);near(q.z,p.z);A.equal(r.walls.length,r.pts.length);G.dropCorner(r,0);A.equal(r.pts.length,3);A.equal(G.dropCorner(r,0),false)});
t('straighten squares a noisy room and leaves other shapes alone',()=>{const k=[.1,-.08,.06,-.1,.09,-.05],p=G.straighten(L.map((c,i)=>G.rotate({x:c.x+k[i],z:c.z-k[i]},25)));A(p);for(let i=0;i<6;i++){const a=p[i],b=p[(i+1)%6],c=p[(i+2)%6];near((b.x-a.x)*(c.x-b.x)+(b.z-a.z)*(c.z-b.z),0)}near(Math.abs(G.area2(p)),12,.8);A.equal(G.straighten([{x:0,z:0},{x:4,z:0},{x:6,z:3},{x:0,z:3}]),null)});
t('QA 8: each wall gets the right side for the source',()=>{A.deepEqual(D.analyse(box(),from(90),null).roles,['side','facing','side','far']);A.deepEqual(D.analyse(box(),from(270),null).roles,['side','far','side','facing'])});
t('QA 9: a window matters only on the source side',()=>{A.equal(cat(box(1),90),'open');for(const d of[0,180,270])A.equal(cat(box(1),d),'wall')});
t('QA 4: turning room and source together changes nothing, turning one does',()=>{const a=D.analyse(box(1),from(90,20),null);for(const k of[33,120,275])A.equal(D.changed(a,D.analyse(box(1,k),from(90+k,20),null)),0);A(D.changed(a,D.analyse(box(1,90),from(90,20),null))>0)});
t('an object shadows a window only if it is tall enough and in the way',()=>{const r=box(1),p={x:1,z:1.5};r.objs=[{id:'o',x:3,z:1.5,w:.4,d:2.6,h:2.5,base:0,rot:0}];A.equal(cat(r,90,p),'object');r.objs[0].rot=90;r.objs[0].w=2.6;r.objs[0].d=.4;A.equal(cat(r,90,p),'object');r.objs[0].h=.4;A.equal(cat(r,90,p),'open');r.objs[0].h=2.5;r.objs[0].x=.4;A.equal(cat(r,90,{x:2,z:1.5}),'open')});
t('a high window is met only by raised lines',()=>{const r=box(1);Object.assign(r.opens[0],{sill:1.9,h:.5});const f=D.analyse(r,from(90),null).at({x:2,z:1.5});A(f.open>0&&f.wall>0);near(f.open+f.object+f.indoor+f.wall+f.ceiling+f.unknown,f.lines)});
t('an unscanned side is unknown, never covered',()=>{const r=box();r.walls[1].miss=true;A.equal(cat(r,90),'unknown');A(D.analyse(r,from(90),null).warn.includes('miss'));A.equal(S.facts(r).windows,null);A.equal(S.facts(r).outer,null)});
t('a door into the building is not an outside line',()=>{const r=box(1);r.walls[1].side='in';A.equal(cat(r,90),'wall')});
t('QA 7: no north, no shape or no home gives a reason and no map',()=>{const r=box();A.equal(D.analyse(r,{kind:'iran',ref:'tehran',unc:0},null).error,'home');r.north=null;A.equal(D.analyse(r,from(90),null).error,'north');const q=box();q.pts=q.pts.slice(0,2);A.equal(D.analyse(q,from(90),null).error,'shape')});
t('a poor compass widens the fan and warns',()=>{const a=D.analyse(box(1,0,5),from(90,15),null),b=D.analyse(box(1,0,60),from(90,15),null),c=D.analyse(box(1,0,null),from(90,15),null);A(!a.warn.includes('poor'));A(b.warn.includes('poor')&&c.warn.includes('poor')&&b.half>a.half);const k=x=>x.cells.filter(q=>q.cat==='open').length;A(k(b)>=k(a))});
t('a large room is fast enough to drag',()=>{const r=G.room([{x:0,z:0},{x:10,z:0},{x:10,z:8},{x:0,z:8}],{north:{axis:0,acc:20}});r.opens=[0,1,2,3].map(i=>({id:'o'+i,wall:i,kind:'window',c:2,w:1.5,sill:1,h:1.2}));r.objs=Array.from({length:15},(_,i)=>({id:'b'+i,x:i%5*2+.5,z:(i/5|0)*2+1,w:.8,d:.8,h:1,base:0,rot:0}));const s=performance.now();A(D.analyse(r,from(45,30),null).cells.length>800);const ms=performance.now()-s;console.log('    '+ms.toFixed(0)+' ms');A(ms<400)});

const space=(kind,f={},o={})=>{const r=box();r.facts={kind,floor:3,floors:8,shatter:false,wet:false,light:false,...f};r.walls.forEach(w=>w.side='in');Object.assign(r,o);return r};
const state=(r,id)=>S.assess(g,r).list.find(x=>x.rule.id===id)?.state;
t('official order: mamad, public, stairs, inner room, ordinary room',()=>{const a=['plain','inner','stairs','public','mamad'].map(k=>space(k));A.deepEqual(S.rank(g,a).map(x=>x.kind),['mamad','public','stairs','inner','plain'])});
t('a space that breaks a rule, or is too far, drops below',()=>{const far=space('mamad');far.route.sec=120;const near1=space('stairs');near1.route.sec=20;A.deepEqual(S.rank(g,[far,near1],90).map(x=>x.kind),['stairs','mamad']);A.deepEqual(S.rank(g,[far,near1],null).map(x=>x.kind),['mamad','stairs']);A.deepEqual(S.rank(g,[space('stairs',{floor:7}),space('inner')]).map(x=>x.kind),['inner','stairs']);A.equal(S.rank(g,[space(null),space('plain')])[1].state,'unset')});
t('stairwell floors',()=>{for(const[floor,floors,id,want]of[[5,8,'stairs-high','ok'],[6,8,'stairs-high','no'],[1,3,'stairs-three','ok'],[2,3,'stairs-three','no'],[1,2,'stairs-low','ask'],[0,8,'stairs-entrance','no'],[null,8,'stairs-high','ask'],[3,null,'stairs-high','ask']])A.equal(state(space('stairs',{floor,floors}),id),want,`${floor}/${floors}`);A.equal(state(space('stairs',{floors:8}),'stairs-low'),undefined)});
t('a missing fact is asked for, never passed',()=>{A.equal(state(space('inner',{shatter:null}),'inner-shatter'),'ask');A.equal(S.assess(g,space('inner',{shatter:null})).state,'ask');A.equal(S.assess(g,space('inner')).state,'fits');A.equal(S.assess(g,space('inner',{wet:true})).state,'conflict')});
t('sitting place: inner wall, away from the door, none without a marked inner wall',()=>{const r=space('inner');r.walls[1].side='out';r.opens=[{id:'d',wall:0,kind:'door',c:2,w:.9,sill:0,h:2}];const p=S.suggest(g,r);A(p);for(const x of S.position(g,r,p))A.equal(x.state,'ok',x.rule.id);A(S.position(g,r,{x:2,z:2.8}).some(x=>x.rule.test==='door'&&x.state==='no'));r.walls.forEach(w=>w.side=null);A.equal(S.suggest(g,r),null)});
t('rules can change in the data file alone, and a broken file is refused',()=>{const c=JSON.parse(JSON.stringify(g));c.rules.push({...c.rules[0],id:'new',if:[],need:{fact:'floor',op:'max',value:1}});S.check(c);A.equal(S.assess(c,space('stairs')).list.find(x=>x.rule.id==='new').state,'no');for(const f of[x=>x.schema=2,x=>x.rules[0].source='zz',x=>x.rules[0].need.op='zz',x=>x.rules[0].text.he=''  ,x=>x.sources.g26.checked='']){const b=JSON.parse(JSON.stringify(g));f(b);A.throws(()=>S.check(b),/guidelines/)}});
t('QA 10: the official engine never touches the directional layer, and no score exists',()=>{const s=fs.readFileSync(__dirname+'/safety.js','utf8').replace(/\/\*[\s\S]*?\*\//g,''),d=fs.readFileSync(__dirname+'/direction.js','utf8').replace(/\/\*[\s\S]*?\*\//g,'');A(!/direction|threat|Direction/i.test(s));A(!/Safety|guidelines/.test(d));A(!/score/i.test(s+d))});
t('a phone turned sideways keeps up as up',()=>{const a=G.attitude(0,0,-90),b=G.attitude(0,90,0);/* left edge down, then upright */for(const[v,g]of[[G.upright(a,90),1],[G.upright(G.attitude(0,0,90),270),1],[G.upright(b,0),1]])near(v.top[2],g)});
t('a floor above the top floor counts as not known',()=>{const r=space('stairs');r.facts.floor=7;r.facts.floors=3;A.equal(S.facts(r).above,null);A.equal(S.facts(r).floor,null);A.equal(S.assess(g,r).state,'ask')});
t('random rooms: no bad numbers, openings stay on walls, rays stay in the room',()=>{let s=7;const R=(a=1,b=0)=>b+(a-b)*((s=s*48271%2147483647)/2147483647);
 for(let k=0;k<250;k++){const m=3+Math.floor(R(7)),p=Array.from({length:m},(_,i)=>{const a=(i+R(.7))*2*Math.PI/m,l=R(5,1);return{x:Math.cos(a)*l,z:Math.sin(a)*l}});if(!G.simple(p))continue;const r=G.room(p,{h:R(4,1.5),north:{axis:R(360),acc:R(40)}});
  for(let i=0;i<3;i++)r.opens.push({id:'o'+i,wall:Math.floor(R(m)),kind:['door','window','passage'][i],c:R(6),w:R(3,.2),sill:R(5),h:R(6,.2)});r.objs=[{id:'q',x:R(2),z:R(2),w:R(2,.1),d:R(2,.1),h:R(3,.1),base:0,rot:R(360),fall:null,glass:null}];G.fit(r);
  for(let i=0;i<4;i++){if(R()<.5)G.splitWall(r,Math.floor(R(r.pts.length)));else G.dropCorner(r,Math.floor(R(r.pts.length)))}G.fit(r);A.equal(r.walls.length,r.pts.length);for(const o of r.opens){A(o.wall>=0&&o.wall<r.pts.length);A(o.w>0&&o.h>0&&o.c-o.w/2>-1e-6&&o.c+o.w/2<G.wallLen(r,o.wall)+1e-6&&o.sill+o.h<=r.h+1e-9,JSON.stringify(o))}
  const at=G.cells(r)[0];if(!at)continue;const X=require('./scan.js'),bb=G.bounds(r.pts);for(let i=0;i<X.CELLS.length;i+=97){const h=X.cast(r,at,1.4,X.CELLS[i]);A(h&&[h.x,h.y,h.z,h.t].every(Number.isFinite)&&h.x>bb.x0-1e-6&&h.x<bb.x1+1e-6&&h.z>bb.z0-1e-6&&h.z<bb.z1+1e-6,JSON.stringify(h))}
  A(!/null|NaN/.test(JSON.stringify(D.analyse(r,{kind:'custom',deg:R(360),unc:10},null).cells?.slice(0,40).map(c=>[c.p,c.cat]))))}});
const C=require('./scan.js');
t('scan rays land on the marked walls, floor and objects, and pass through glass',()=>{
 const r=G.room([{x:0,z:0},{x:4,z:0},{x:4,z:3},{x:0,z:3}]),at={x:1,z:1.5};
 const e=C.cast(r,at,1.4,{x:1,y:0,z:0});near(e.x,4);near(e.t,3);A.equal(e.on,'wall');A.equal(C.cast(r,at,1.4,{x:0,y:-1,z:0}).on,'floor');A.equal(C.cast(r,at,1.4,{x:0,y:1,z:0}).on,'ceiling');
 r.opens=[{wall:1,kind:'window',c:1.5,w:1,sill:1,h:1}];A.equal(C.cast(r,at,1.4,{x:1,y:0,z:0}).on,'gap');r.opens[0].kind='door';A.equal(C.cast(r,at,1.4,{x:1,y:0,z:0}).on,'wall');
 r.objs=[{x:3,z:1.5,w:1,d:1,h:2,base:0,rot:90}];const o=C.cast(r,at,1.4,{x:1,y:0,z:0});A.equal(o.on,'object');near(o.t,1.5)});
t('scan saves, reloads, reports what is missing, and refuses damaged data',()=>{
 const b=C.blank();A.equal(C.progress(b).share,0);for(const c of C.CELLS)if(c.x>0)C.set(b,c.k);const g=C.progress(b,90,0);A(g.share>.4&&g.share<.6,g.share);A(Math.abs(g.next.turn)>80);
 A.deepEqual(C.unpack(C.pack(b)),b);A.equal(C.unpack('AAA'),null);A.equal(C.unpack('<'.repeat(2560)),null);
 const r=G.room([{x:0,z:0},{x:4,z:0},{x:4,z:3},{x:0,z:3}]);r.scan={at:{x:2,z:1.5},eye:1.4,bits:C.pack(b)};const p=C.cloud(r);A(p.length>3000);A(p.every(q=>q.x>=2-1e-6&&q.x<=4+1e-6&&q.y>=-1e-6&&q.y<=2.6+1e-6));r.scan.at={x:9,z:9};A.equal(C.cloud(r).length,0);
 for(const c of C.CELLS)C.set(b,c.k);A.equal(C.progress(b).share,1);A.equal(C.progress(b).next,null)});
console.log(n+' checks passed');
