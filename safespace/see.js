'use strict';
/* Turns what the picture model saw into a rough room. The model only names things (wall, floor, stairs, window);
   every distance here is worked out from the phone's tilt and the line where the floor ends. No DOM, so node can test it. */
const See=(()=>{
const N=typeof module==='object',G=N?require('./geo.js'):Geo,C=N?require('./scan.js'):Scan,Sf=N?require('./safety.js'):Safety,D=N?require('./direction.js'):Direction;
const MAP=129,BINS=72,STEP=360/BINS; /* the model's answer is MAP x MAP; the room outline uses 5 degree slices */
/* ADE20K class numbers */
const SET={floor:[4,7,12,14,29,53],wall:[1,2,23,43,101,135,145],ceiling:[6,83,86],window:[9,19,64],door:[15,59],stairs:[54,60,122],hazard:[25,28,63,148],
 out:[2,3,5,7,10,12,14,17,21],wet:[38,66,146],kitchen:[51,72,74,119,130,134]};
const GROUP=new Array(152).fill('object');for(const g of['floor','wall','ceiling','window','door','stairs','hazard'])for(const c of SET[g])GROUP[c]=g;GROUP[0]=null;
/* one majority vote per direction, so a single bad frame cannot rename a wall */
const blank=()=>({cls:new Uint8Array(192*80),n:new Uint8Array(192*80),frames:0});
/* pose: {right,top,back} of the picture, w,h: picture size given to the model, f: its focal length in the same pixels. Returns the newly seen cells. */
function add(s,map,pose,w,h,f){
 const fresh=[],dot=(v,k)=>v[0]*k[0]+v[1]*k[1]+v[2]*k[2];
 for(const d of C.CELLS){
  const v=[d.x,-d.z,d.y],z=dot(v,pose.back);if(z<.2)continue;
  const x=w/2+dot(v,pose.right)*f/z,y=h/2-dot(v,pose.top)*f/z;if(x<6||y<6||x>w-6||y>h-6)continue;
  const c=map[Math.round(y/4)*MAP+Math.round(x/4)];if(!c)continue;
  if(!s.n[d.k])fresh.push(d.k);
  if(s.cls[d.k]===c)s.n[d.k]=Math.min(6,s.n[d.k]+1);else if(s.n[d.k]>1)s.n[d.k]--;else{s.cls[d.k]=c;s.n[d.k]=1}
 }
 s.frames++;return fresh;
}
const CELL=C.CELLS.map(d=>({k:d.k,x:d.x,y:d.y,z:d.z,pitch:Math.asin(d.y)/G.RAD,bin:Math.floor(G.angle(d.x,d.z)/STEP)%BINS}));
/* neighbouring directions, to draw a net over what was seen */
const LINKS=(()=>{const at=new Map(CELL.map((c,i)=>[c.k,i])),l=[];for(const[k,i]of at){const row=k-k%192;for(let n=1;n<8;n++){const j=at.get(row+(k%192+n)%192);if(j!==undefined){l.push(i,j);break}}for(const n of[0,1,-1,2,-2,3]){const j=at.get(row+192+(k%192+n+192)%192);if(j!==undefined){l.push(i,j);break}}}return l})();
const COL=Array.from({length:BINS},(_,b)=>CELL.filter(c=>c.bin===b).sort((a,b)=>a.pitch-b.pitch));
const dirOf=b=>{const a=(b+.5)*STEP*G.RAD;return{x:Math.sin(a),z:-Math.cos(a)}};
/* per slice: where the floor ends and what stands there */
function slices(s,eye){
 return COL.map((col,b)=>{
  const seen=col.filter(c=>s.n[c.k]),low=seen.filter(c=>c.pitch<-4),q={b,seen:seen.length,d:null,on:null};
  const fl=low.map(c=>GROUP[s.cls[c.k]]==='floor'),total=fl.filter(Boolean).length;
  if(total>=3&&total<low.length){
   /* the split that best keeps floor below and everything else above */
   let best=-1,at=0,below=0;const other=low.length-total;let o=0;
   for(let i=0;i<=low.length;i++){const score=below+other-o;if(score>best){best=score;at=i}if(i<low.length)fl[i]?below++:o++}
   if(at>0&&at<low.length){
    const p=(low[at-1].pitch+low[at].pitch)/2,n={};for(const c of seen.filter(c=>c.pitch>p).slice(0,5)){const g=GROUP[s.cls[c.k]];n[g]=(n[g]||0)+1}
    q.d=Math.min(9,eye/Math.tan(-p*G.RAD));q.on=Object.keys(n).sort((a,b)=>n[b]-n[a])[0];
   }
  }
  return q;
 });
}
const shareOf=(s,list)=>{const on=new Set(list);let a=0,t=0;for(const c of CELL)if(s.n[c.k]){t++;if(on.has(s.cls[c.k]))a++}return t?a/t:0};
/* What kind of place is it. sure:false means the person is asked instead of guessed for. */
function kind(s){
 const q=Object.fromEntries(['out','stairs','wet','window','ceiling'].map(k=>[k,shareOf(s,SET[k])])),rail=shareOf(s,[39,96]);
 if(q.out>.35&&q.ceiling<.05)return{kind:'out',sure:q.out>.5,q};
 const st=q.stairs+Math.min(rail,q.stairs);
 if(st>=.03)return{kind:'stairs',sure:st>=.05,q};
 if(q.wet>=.02||shareOf(s,[...SET.wet,48])>=.02&&shareOf(s,SET.kitchen)<.02)return{kind:'wet',sure:true,q};
 return{kind:q.window>=.01?'plain':'inner',sure:st<.012,q};
}
/* the same for an open line */
function slim(p,eps){if(p.length<3)return p;let w=0,k=0;const u=p[0],v=p.at(-1),l=G.dist(u,v)||1;p.forEach((q,i)=>{const d=Math.abs((v.x-u.x)*(q.z-u.z)-(v.z-u.z)*(q.x-u.x))/l;if(d>w){w=d;k=i}});return w>eps?[...slim(p.slice(0,k+1),eps).slice(0,-1),...slim(p.slice(k),eps)]:[u,v]}
/* drop points that lie almost on the line between their neighbours */
function thin(p,eps){
 const go=(a,b)=>{let w=0,k=-1;for(let i=a+1;i<b;i++){const u=p[a],v=p[b],l=G.dist(u,v)||1,d=Math.abs((v.x-u.x)*(p[i].z-u.z)-(v.z-u.z)*(p[i].x-u.x))/l;if(d>w){w=d;k=i}}return w>eps?[...go(a,k),...go(k,b)]:[a]};
 let far=0;p.forEach((q,i)=>{if(G.dist(q,p[0])>G.dist(p[far],p[0]))far=i});p=[...p,p[0]];return[...go(0,far),...go(far,p.length-1)].map(i=>p[i]);
}
const middle=l=>{const a=[...l].sort((x,y)=>x-y);return a[a.length>>1]};
/* pitch where the ceiling starts in a slice, or null. The first steady run counts: a plain ceiling overhead often looks like wall to the model. */
function brow(s,b){const up=COL[b].filter(c=>s.n[c.k]&&c.pitch>5&&c.pitch<60),is=up.map(c=>GROUP[s.cls[c.k]]==='ceiling'),i=is.findIndex((v,i)=>v&&is.slice(i,i+4).filter(Boolean).length>=3);
 return i>0?(up[i-1].pitch+up[i].pitch)/2:null}
/* distance to the wall in every slice. Furniture hides the floor line but seldom the ceiling line, so the ceiling height found at
   clear walls gives the distance behind furniture. */
function walls(s,eye,sl){
 const top=sl.map(q=>brow(s,q.b)),clear=q=>q.d&&['wall','door'].includes(q.on),rise=sl.map((q,i)=>clear(q)&&top[i]!=null?q.d*Math.tan(top[i]*G.RAD):null).filter(v=>v>.4&&v<2.6);
 const up=rise.length>5?[...rise].sort((a,b)=>a-b)[Math.floor(rise.length*.6)]:null;
 return{h:up?eye+up:null,d:sl.map((q,i)=>{const c=up&&top[i]!=null?up/Math.tan(top[i]*G.RAD):null;if(c&&c<6&&(!q.d||q.d<c*.72||!clear(q)&&q.on!=='window'))return c;return clear(q)||q.on==='window'?q.d:null})};
}
/* five degree slices cut corners off. A short edge between two longer walls that meet at about a right angle is such a cut. */
function sharp(p){
 for(let i=0;i<p.length&&p.length>4;i++){const n=p.length,o=p[(i+n-1)%n],a=p[i],b=p[(i+1)%n],e=p[(i+2)%n],ab=G.dist(a,b);if(ab>.9||G.dist(o,a)<.8||G.dist(b,e)<.8)continue;
  const ux=a.x-o.x,uz=a.z-o.z,vx=e.x-b.x,vz=e.z-b.z,det=ux*vz-uz*vx,bendBy=Math.abs(G.turn(G.angle(ux,uz),G.angle(vx,vz)));if(bendBy<60||bendBy>120)continue;
  const k=((b.x-a.x)*vz-(b.z-a.z)*vx)/det,x={x:a.x+k*ux,z:a.z+k*uz};if(G.dist(x,a)>.8||G.dist(x,b)>.8)continue;
  const q=p.filter((_,j)=>j!==(i+1)%n).map(c=>c===a?x:c);if(G.simple(q)&&G.inside(q,{x:0,z:0})){p=q;i=-1}}
 return p;
}
/* null when too little of the surroundings was seen to close an outline */
function room(s,eye,north){
 const sl=slices(s,eye),W=walls(s,eye,sl),edge=sl.filter(q=>W.d[q.b]);if(edge.length<8)return null;
 for(let i=0;i<edge.length;i++){const a=edge[i].b,b=edge[(i+1)%edge.length].b;if(((b-a+BINS)%BINS||BINS)*STEP>140)return null}
 /* a slice that disagrees with its neighbours is a misread */
 const d=edge.map((q,i)=>middle([-2,-1,0,1,2].map(k=>W.d[edge.at((i+k)%edge.length).b])));
 const pts=sharp(thin(edge.map((q,i)=>{const v=dirOf(q.b);return{x:v.x*d[i],z:v.z*d[i]}}),.3).filter((p,i,a)=>!i||G.dist(p,a[i-1])>.15));
 if(!G.simple(pts)||!G.inside(pts,{x:0,z:0}))return null;
 const reach=b=>{const v=dirOf(b);let t=Infinity,w=-1,at=0;pts.forEach((a,i)=>{const e=pts[(i+1)%pts.length],l=G.dist(a,e),ux=(e.x-a.x)/l,uz=(e.z-a.z)/l,det=ux*v.z-uz*v.x;if(Math.abs(det)<1e-9)return;const k=(ux*a.z-uz*a.x)/det,g=(v.x*a.z-v.z*a.x)/det;if(k>.05&&k<t&&g>=-.02&&g<=l+.02){t=k;w=i;at=g}});return{t,w,at}};
 const hit=sl.map(q=>reach(q.b)),r=G.room(pts,{how:'camera',north,h:W.h?Math.max(2.1,Math.min(4,W.h)):2.5});
 r.walls.forEach((w,i)=>{const own=sl.filter(q=>hit[q.b].w===i);w.miss=own.length>1&&own.filter(q=>!q.seen).length>own.length/2});
 for(const type of['window','door'])for(let i=0;i<r.walls.length;i++){
  let run=null;const end=()=>{if(run&&run.s>1&&run.n>=(type==='window'?8:14)){const a=Math.max(0,run.a-.1),b=Math.min(G.wallLen(r,i),run.b+.1),low=type==='door'?0:Math.max(0,run.lo);if(b-a>=.3)r.opens.push({id:type[0]+r.opens.length,wall:i,kind:type,c:(a+b)/2,w:b-a,sill:low,h:Math.max(.3,run.hi-low),by:'ai'})}run=null};
  const own=sl.filter(q=>hit[q.b].w===i).sort((a,b)=>hit[a.b].at-hit[b.b].at);
  for(const q of own){const c=COL[q.b].filter(c=>s.n[c.k]&&Math.abs(c.pitch)<60&&GROUP[s.cls[c.k]]===type);if(c.length<(type==='window'?3:5)){end();continue}
   const t=hit[q.b].t,y=c.map(c=>eye+t*Math.tan(c.pitch*G.RAD));run??={s:0,n:0,a:hit[q.b].at,b:0,lo:9,hi:0};run.s++;run.n+=c.length;run.b=hit[q.b].at;run.lo=Math.min(run.lo,...y);run.hi=Math.max(run.hi,...y)}
  end();
 }
 for(const o of r.opens)if(o.kind==='window')r.walls[o.wall].side='out';
 G.fit(r);return r;
}
/* slices where the floor stops early hide what is behind them, and nobody can sit there */
const free=(sl,p)=>{const q=sl[Math.floor(G.angle(p.x,p.z)/STEP)%BINS];return q.d!=null&&G.len(p)<=q.d+.05};
const ORDER={wall:0,unknown:1,object:2,open:3};
/* Official rules decide which spots are allowed. The direction only orders allowed spots. */
function seat(g,s,r,eye,threat){
 if(!r)return null;
 const sl=slices(s,eye),bad=sl.filter(q=>q.d&&q.on==='hazard').map(q=>{const v=dirOf(q.b);return{x:v.x*q.d,z:v.z*q.d}}),map=threat&&r.north?D.analyse(r,threat.s,threat.home,1):null,ok=map&&!map.error;
 const list=[];
 for(const p of G.cells(r,.25)){
  const w=G.nearestWall(r,p);if(w.d>.6||r.walls[w.i].side==='out'||r.walls[w.i].miss||!free(sl,p)||bad.some(b=>G.dist(b,p)<.8))continue;
  if(Sf.position(g,r,p).some(x=>x.state==='no'&&x.rule.test!=='below'))continue;
  if(r.opens.some(o=>Sf.inFront(r,o,p)))continue;
  const q=ok?map.at(p):null;
  list.push({x:p.x,z:p.z,cat:q?q.cat:null,bad:q?ORDER[q.cat]:0,line:q?q.open/q.lines:0,far:Math.min(2.5,...r.opens.map(o=>G.dist(p,G.along(r,o.wall,o.c))))});
 }
 list.sort((a,b)=>a.bad-b.bad||a.line-b.line||b.far-a.far||G.len(a)-G.len(b));
 return list[0]?{...list[0],y:0,of:list.length,dir:ok?map.dir:null}:null;
}
/* On stairs the place is the flight itself: the clearest run of steps, away from any window. */
function steps(s,eye){
 const sl=slices(s,eye),win=COL.map((c,b)=>c.some(c=>s.n[c.k]&&GROUP[s.cls[c.k]]==='window')?b:-1).filter(b=>b>=0);
 const list=COL.map((col,b)=>({b,c:col.filter(c=>s.n[c.k]&&GROUP[s.cls[c.k]]==='stairs')})).filter(q=>q.c.length>=2).map(q=>({...q,gap:Math.min(36,...win.map(w=>Math.min((w-q.b+BINS)%BINS,(q.b-w+BINS)%BINS))),n:q.c.length}));
 if(!list.length)return null;
 list.sort((a,b)=>(b.gap>=6)-(a.gap>=6)||b.n-a.n);const t=list[0],pitch=middle(t.c.map(c=>c.pitch)),v=dirOf(t.b),d=Math.min(4,sl[t.b].d??(pitch<-8?eye/Math.tan(-pitch*G.RAD):2));
 return{x:v.x*d,z:v.z*d,y:Math.max(0,eye+d*Math.tan(pitch*G.RAD)),window:win.length>0};
}
/* distance of every seen direction, for the picture */
function depth(s,eye,sl,W){
 const fill=d=>{const k=d.map((v,b)=>({v,b})).filter(q=>q.v);return d.map((v,b)=>v??k.map(q=>[Math.min((q.b-b+BINS)%BINS,(b-q.b+BINS)%BINS),q.v]).sort((a,b)=>a[0]-b[0])[0]?.[1]??null)};
 const near=fill(sl.map(q=>q.d)),far=fill(W.d),h=W.h||2.5;
 return c=>{const g=GROUP[s.cls[c.k]],flat=Math.max(.05,Math.hypot(c.x,c.z)),d=(['object','hazard','stairs'].includes(g)?near:far)[c.bin]??near[c.bin];let t=d==null?null:d/flat;
  if(c.y<-.05)t=Math.min(t??1e9,eye/-c.y);if(c.y>.05)t=Math.min(t??1e9,(h-eye)/c.y);return t};
}
/* how much of one turn (floor to just above eye level) was seen, and which way to turn for the rest */
const BAND=COL.map(c=>c.filter(c=>c.pitch>-45&&c.pitch<12));
function cover(s,yaw){
 const f=BAND.map(c=>c.filter(c=>s.n[c.k]).length/c.length),left=f.map((v,b)=>v<.6?G.turn((b+.5)*STEP,yaw):null).filter(v=>v!=null).map(G.norm).sort((a,b)=>a-b).map(a=>a>200?a-360:a);
 return{share:f.reduce((a,v)=>a+Math.min(1,v/.6),0)/BINS,turn:left[0]??null};
}
/* things worth a label: one patch of directions with the same name. Several class numbers that mean the same share a name. */
const SAME={34:16,65:16,36:11,45:11,96:39,60:54,122:54,59:15,64:9,19:9,31:20,32:20,76:20,71:47};
const NAMED=[8,11,15,16,18,20,24,25,28,38,39,48,51,54,63,66,72,9,90];
const GA=96,GP=40;
function things(s,eye,sl){
 const g=new Uint8Array(GA*GP),list=[];for(const c of CELL){const n=s.n[c.k]>1||s.frames<4?s.cls[c.k]:0,v=SAME[n]||n;if(s.n[c.k]&&NAMED.includes(v))g[Math.min(GP-1,Math.floor((c.pitch+75)/150*GP))*GA+Math.floor(G.angle(c.x,c.z)/360*GA)%GA]=v}
 for(let i=0;i<g.length;i++){const v=g[i];if(!v)continue;const q=[[i%GA,i/GA|0]];g[i]=0;let a0=i%GA,a1=a0,p0=99,p1=0,n=0;
  while(q.length){const[a,p]=q.pop();n++;a0=Math.min(a0,a);a1=Math.max(a1,a);p0=Math.min(p0,p);p1=Math.max(p1,p);for(const[x,y]of[[1,0],[-1,0],[0,1],[0,-1]]){const u=a+x,w=p+y,k=w*GA+((u%GA)+GA)%GA;if(w>=0&&w<GP&&g[k]===v){g[k]=0;q.push([u,w])}}}
  if(n<(v===54?20:9)||a1-a0>GA*.45)continue;
  const A=360/GA,P=150/GP,z={cls:v,n,a:[a0*A,(a1+1)*A],p:[p0*P-75,(p1+1)*P-75]};
  const d=sl.filter(q=>{const t=G.norm((q.b+.5)*STEP-z.a[0]);return q.d&&t<z.a[1]-z.a[0]}).map(q=>q.d);z.d=d.length?middle(d):null;list.push(z);
 }
 return list.sort((a,b)=>b.n-a.n).slice(0,14);
}
/* furniture as boxes for the 3D model; the depth of each box is a usual size, because one spot cannot see the back */
const BOX={8:['bed',1.6],11:['shelf',.5],16:['table',.7],20:['other',.5],24:['sofa',.8],25:['shelf',.35],28:['mirror',.1],51:['fridge',.65],63:['shelf',.35],90:['tv',.3],66:['other',.6],72:['other',.6]};
function boxes(r,list,eye){
 for(const t of list){const b=BOX[t.cls];if(!b||!t.d||t.d>7||r.objs.length>11)continue;
  const mid=(t.a[0]+t.a[1])/2,v={x:Math.sin(mid*G.RAD),z:-Math.cos(mid*G.RAD)},w=Math.max(.25,Math.min(3,2*t.d*Math.tan(Math.min(60,(t.a[1]-t.a[0])/2)*G.RAD))),low=eye+t.d*Math.tan(t.p[0]*G.RAD),top=eye+t.d*Math.tan(Math.min(70,t.p[1])*G.RAD),base=low<.45?0:Math.min(low,r.h-.3),at=t.d+b[1]/2,p={x:v.x*at,z:v.z*at};
  if(!G.inside(r.pts,p)||G.dist(p,{x:0,z:0})<b[1]/2)continue;
  r.objs.push({id:'t'+r.objs.length,kind:b[0],cls:t.cls,...p,w,d:b[1],h:Math.max(.2,Math.min(r.h-base,top-base)),base,rot:mid,fall:['shelf','tv','mirror','fridge'].includes(b[0])||null,glass:b[0]==='mirror'||null});
 }
 return r;
}
/* the pieces of wall known so far, before the outline can be closed */
function partial(W){
 const run=[];let now=null;for(let i=0;i<BINS;i++){const d=W.d[i],last=now?.at(-1);if(d&&(!last||Math.abs(last.d-d)<.7)){const v=dirOf(i);(now??=(run.push([]),run.at(-1))).push({x:v.x*d,z:v.z*d,d})}else now=null}
 return run.filter(p=>p.length>2).map(p=>slim(p,.2));
}
const bend=(a,p,b)=>G.dist(a,p)>.8&&G.dist(p,b)>.8&&Math.abs(G.turn(G.angle(p.x-a.x,p.z-a.z),G.angle(b.x-p.x,b.z-p.z)))>35;
/* outline points where two walls really turn */
const turns=r=>r.pts.filter((p,i)=>bend(r.pts.at(i-1),p,r.pts[(i+1)%r.pts.length]));
return{LINKS,MAP,SET,walls,cover,things,boxes,partial,bend,turns,GROUP,CELL,blank,add,slices,kind,room,seat,steps,depth,shareOf};
})();
if(typeof module==='object')module.exports=See;
