'use strict';
/* LiDAR-style scan without LiDAR. What is stored is real: which directions the camera has faced from one standing point.
   Where each ray lands is worked out from the marked walls and objects, so the points are an estimate, and an unmarked object never shows. */
const Scan=(()=>{
const G=typeof Geo==='undefined'?require('./geo.js'):Geo;
const STEP=1.875,NY=192,NP=80,BYTES=NY*NP/8;
/* rows near the floor and ceiling use fewer rays, so the spacing stays even */
const CELLS=[];
for(let p=0;p<NP;p++){const pitch=(p+.5)*STEP-75,skip=Math.max(1,Math.round(1/Math.cos(pitch*G.RAD)));
 for(let y=0;y<NY;y+=skip){
  const k=p*NY+y,s=Math.sin(k*12.9898)*43758.5453,t=Math.sin(k*78.233)*12345.678,a=(y+.5+(s-Math.floor(s)-.5)*.8)*STEP*G.RAD,b=(pitch+(t-Math.floor(t)-.5)*STEP*.8)*G.RAD;
  const zone=Math.abs(pitch)<60?Math.floor(y/16)+12*Math.floor((pitch+60)/40):-1;
  CELLS.push({k,zone,x:Math.sin(a)*Math.cos(b),y:Math.sin(b),z:-Math.cos(a)*Math.cos(b)});
 }}
const ZONES=36,SIZE=Array(ZONES).fill(0);for(const c of CELLS)if(c.zone>=0)SIZE[c.zone]++;
const blank=()=>new Uint8Array(BYTES),has=(b,k)=>b[k>>3]>>(k&7)&1,set=(b,k)=>{b[k>>3]|=1<<(k&7)};
const pack=b=>btoa(String.fromCharCode(...b)),unpack=s=>/^[A-Za-z0-9+/]{2560}$/.test(s)?Uint8Array.from(atob(s),c=>c.charCodeAt(0)):null;
/* First thing a ray meets. on: floor, ceiling, wall, object, or gap for glass, an open passage and a side that was not seen. */
function cast(r,at,eye,d){
 let t=d.y<0?-eye/d.y:d.y>0?(r.h-eye)/d.y:Infinity,on=d.y<0?'floor':'ceiling',wall=-1;
 r.walls.forEach((_,i)=>{const[a,b]=G.ends(r,i),l=G.dist(a,b),ux=(b.x-a.x)/l,uz=(b.z-a.z)/l,det=ux*d.z-uz*d.x;if(Math.abs(det)<1e-9)return;const px=a.x-at.x,pz=a.z-at.z,s=(ux*pz-uz*px)/det,g=(d.x*pz-d.z*px)/det;
  if(s>1e-6&&s<t&&g>=0&&g<=l){t=s;wall=i;const y=eye+s*d.y,o=r.opens.find(o=>o.wall===i&&Math.abs(g-o.c)<=o.w/2&&y>=o.sill&&y<=o.sill+o.h);on=r.walls[i].miss||o&&o.kind!=='door'?'gap':'wall'}});
 for(const o of r.objs){
  const q=G.local(o,at),v=G.rotate({x:d.x,z:d.z},-o.rot);let near=0,far=t;
  for(const[p,u,lo,hi]of[[q.x,v.x,-o.w/2,o.w/2],[q.z,v.z,-o.d/2,o.d/2],[eye,d.y,o.base,o.base+o.h]]){if(Math.abs(u)<1e-9){if(p<lo||p>hi)far=-1}else{const a=(lo-p)/u,b=(hi-p)/u;near=Math.max(near,Math.min(a,b));far=Math.min(far,Math.max(a,b))}}
  if(near>0&&near<far){t=near;on='object';wall=-1}
 }
 return Number.isFinite(t)?{x:at.x+d.x*t,y:eye+d.y*t,z:at.z+d.z*t,t,on,wall}:null;
}
/* the last cloud is kept, so turning the 3D model stays smooth */
let memo={};
function cloud(r){const key=JSON.stringify([r.scan,r.pts,r.h,r.walls,r.opens,r.objs]);return memo.key===key?memo.list:(memo={key,list:points(r,r.scan)}).list}
const points=(r,s)=>{const b=s&&G.inside(r.pts,s.at)&&unpack(s.bits);return b?CELLS.filter(c=>has(b,c.k)).map(c=>cast(r,s.at,s.eye,c)).filter(p=>p&&p.on!=='gap'):[]};
/* share of the room's 36 directions that are well covered, and the nearest one that is not */
function progress(b,yaw=0,pitch=0){
 const n=Array(ZONES).fill(0);for(const c of CELLS)if(c.zone>=0&&has(b,c.k))n[c.zone]++;
 const left=n.map((v,i)=>({i,ok:v>=SIZE[i]*.55,turn:G.turn((i%12)*30+15,yaw),tilt:Math.floor(i/12)*40-40-pitch})).filter(z=>!z.ok);
 return{share:1-left.length/ZONES,next:left.sort((a,b)=>Math.hypot(a.turn,a.tilt)-Math.hypot(b.turn,b.tilt))[0]||null};
}
/* near to far, turquoise to violet: never the official green or the experimental amber */
const color=(t,max,light)=>`hsl(${Math.round(182+106*Math.min(1,Math.max(0,(t-1.2)/Math.max(1,max-1.2))))} 85% ${light}%)`;
return{CELLS,blank,has,set,pack,unpack,cast,cloud,progress,color};
})();
if(typeof module==='object')module.exports=Scan;
