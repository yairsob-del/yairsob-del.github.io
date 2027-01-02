'use strict';
/* OFFICIAL. Checks a space against guidelines.json. All rules, wording and sources live in that file.
   This engine does not know that a direction layer exists. There is no score: only an order and findings. */
const Safety=(()=>{
const G=typeof module==='object'?require('./geo.js'):Geo;
const OPS={is:(a,b)=>a===b,min:(a,b)=>a>=b,max:(a,b)=>a<=b,above:(a,b)=>a>b,below:(a,b)=>a<b};
/* Refuses a broken rules file instead of giving half an answer. */
function check(g){
 const bad=m=>{throw new Error('guidelines: '+m)},kinds=new Set(g.order.flatMap(o=>o.kinds)),both=(t,w)=>t&&t.he&&t.en||bad(w+' text');
 if(g.schema!==1)bad('schema');
 for(const[id,s]of Object.entries(g.sources)){if(!/^https:\/\//.test(s.url)||!s.checked||!s.date)bad('source '+id);both(s.name,id)}
 for(const r of g.rules){
  if(!g.sources[r.source])bad(r.id+' source');both(r.text,r.id);if(!['must','prefer'].includes(r.level))bad(r.id+' level');
  for(const k of r.kinds)if(!kinds.has(k))bad(r.id+' kind '+k);
  for(const c of[...(r.if||[]),r.need])if(!OPS[c.op]||!FACTS.includes(c.fact)||c.value===undefined)bad(r.id+' condition');
 }
 for(const a of[...g.actions,...g.away,...g.position]){if(!g.sources[a.source])bad(a.id+' source');both(a.text,a.id)}
 return g;
}
const FACTS=['floor','floors','above','middle','entrance','windows','outer','shatter','wet','light','objects'];
/* null means not known. It is never read as "fine". */
function facts(r){
 const a=r.facts,f=a.floor!=null&&a.floors!=null&&a.floor>=a.floors?{...a,floor:null,floors:null}:a,o=r.walls.filter(w=>w.side==='out').length,known=r.walls.every(w=>w.side&&!w.miss);
 return{floor:f.floor,floors:f.floors,above:f.floor==null||f.floors==null?null:f.floors-1-f.floor,
  middle:f.floor==null||f.floors==null||f.floors%2===0?null:f.floor===(f.floors-1)/2,
  entrance:f.floor==null?null:f.floor===0,
  windows:r.walls.some(w=>w.miss)?null:r.opens.filter(o=>o.kind==='window').length,
  outer:known?o:null,shatter:f.shatter,wet:f.wet,light:f.light,objects:r.objs.filter(o=>o.fall===true).length};
}
const test=(c,f)=>f[c.fact]==null?null:OPS[c.op](f[c.fact],c.value);
/* findings: ok | no | ask (a fact is missing) */
function assess(g,r,alertSec){
 const kind=r.facts.kind,f=facts(r),order=g.order.findIndex(o=>o.kinds.includes(kind)),list=[];
 for(const rule of g.rules){
  if(!rule.kinds.includes(kind))continue;
  const pre=(rule.if||[]).map(c=>test(c,f));if(pre.includes(false))continue;
  const t=pre.includes(null)?null:test(rule.need,f);
  list.push({rule,state:t==null?'ask':t?'ok':'no'});
 }
 const must=s=>list.some(x=>x.state===s&&x.rule.level==='must'),late=alertSec!=null&&r.route.sec!=null?r.route.sec>alertSec:null;
 return{room:r,kind,order:order<0?99:order,list,late,
  state:!kind?'unset':must('no')?'conflict':list.some(x=>x.state==='ask')?'ask':'fits'};
}
/* The official order decides. A space that breaks a rule or cannot be reached in time goes below those that do not. */
function rank(g,rooms,alertSec){
 const low=a=>a.kind==null?3:a.state==='conflict'?2:a.late===true?1:0;
 return rooms.map(r=>assess(g,r,alertSec)).sort((a,b)=>low(a)-low(b)||a.order-b.order||(a.room.route.sec??1e9)-(b.room.route.sec??1e9));
}
const SIT=.9; /* seated head height assumed by the app */
/* the strip of floor straight in front of an opening */
function inFront(r,o,p){
 const a=G.along(r,o.wall,o.c),[s,e]=G.ends(r,o.wall),l=G.dist(s,e)||1,n=G.out(r,o.wall),v={x:p.x-a.x,z:p.z-a.z};
 return Math.abs((v.x*(e.x-s.x)+v.z*(e.z-s.z))/l)<=o.w/2+.3&&-(v.x*n.x+v.z*n.z)>0;
}
/* official sitting rules for one point */
function position(g,r,p){
 const near=r.walls.map((w,i)=>({w,i,d:G.toWall(r,i,p).d})).filter(x=>x.d<=.6);
 const win=r.opens.filter(o=>o.kind==='window'),doors=r.opens.filter(o=>o.kind!=='window'),miss=r.walls.some(w=>w.miss);
 const yes={
  inner:near.some(x=>x.w.side==='in')?true:near.some(x=>!x.w.side||x.w.miss)?null:false,
  below:miss?null:win.every(o=>o.sill>=SIT),
  door:miss||!doors.length?null:!doors.some(o=>inFront(r,o,p)),
  window:miss?null:!win.some(o=>inFront(r,o,p))
 };
 return g.position.filter(x=>x.kinds.includes(r.facts.kind)).map(rule=>({rule,state:yes[rule.test]==null?'ask':yes[rule.test]?'ok':'no'}));
}
/* Among points that meet every sitting rule, the one farthest from openings and from objects marked as able to fall.
   That tie-break is this app's own choice and the screen says so. */
function suggest(g,r){
 if(!r.facts.kind||!g.position.some(x=>x.kinds.includes(r.facts.kind)))return null;
 let best=null,top=-1;
 for(const p of G.cells(r,.25)){
  if(position(g,r,p).some(x=>x.state!=='ok'&&x.rule.test!=='below'))continue;
  const d=Math.min(9,...r.opens.map(o=>G.dist(p,G.along(r,o.wall,o.c))),...r.objs.filter(o=>o.fall||o.glass).map(o=>G.dist(p,o)));
  if(d>top){top=d;best=p}
 }
 return best;
}
const actions=(g,kind)=>g.actions.filter(a=>a.kinds.includes(kind));
return{check,facts,assess,rank,position,inFront,suggest,actions,FACTS};
})();
if(typeof module==='object')module.exports=Safety;
