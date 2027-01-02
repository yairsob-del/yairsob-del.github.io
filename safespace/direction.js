'use strict';
/* EXPERIMENTAL. Counts what straight lines toward an assumed source direction meet inside the room.
   It knows nothing about blast, fragments, penetration or strength, and the official engine never reads it. */
const Direction=(()=>{
const G=typeof module==='object'?require('./geo.js'):Geo;
/* City centres, used only to show how wide the direction to Iran is. */
const IRAN={tehran:[35.69,51.39],tabriz:[38.08,46.29],kermanshah:[34.31,47.07],shiraz:[29.59,52.58]};
const HOMES={jerusalem:[31.78,35.22],telaviv:[32.08,34.78],haifa:[32.79,34.99],beersheva:[31.25,34.79],tiberias:[32.79,35.53],eilat:[29.56,34.95]};
const FIXED={north:0,east:90,south:180,west:270};
/* The only place where the two directions are made. from: where it comes from. to: where it is heading. */
const threat=from=>Object.freeze({from:G.norm(from),to:G.norm(from+180)});
/* s: {kind, ref, deg, fix, unc}. Null when the direction needs a home location and there is none. */
function resolve(s,home){
 if(s.fix!=null)return threat(s.fix);
 if(s.kind==='custom')return threat(s.deg);
 if(s.kind==='iran')return home?threat(G.bearingTo(home,IRAN[s.ref])):null;
 return s.kind in FIXED?threat(FIXED[s.kind]):null;
}
/* The descent angle is unknown, so lines cover this whole range. It is a sampling range, not a forecast. */
const ELEVATIONS=[0,15,30,45,60,75],HEIGHT=.8; /* about head height when sitting on the floor */
function rays(from,half,axis){
 const k=Math.max(2,Math.ceil(half/7.5)),a=[];
 for(let i=-k;i<=k;i++){const d=G.toFloor(axis,from+half*i/k);for(const e of ELEVATIONS){const c=Math.cos(e*G.RAD);a.push({x:d.x*c,y:Math.sin(e*G.RAD),z:d.z*c})}}
 return a;
}
function hitsBox(o,p,d,limit){
 const q=G.local(o,p),v=G.rotate({x:d.x,z:d.z},-o.rot);let near=0,far=limit;
 for(const[s,t,lo,hi]of[[q.x,v.x,-o.w/2,o.w/2],[q.z,v.z,-o.d/2,o.d/2],[HEIGHT,d.y,o.base,o.base+o.h]]){
  if(Math.abs(t)<1e-9){if(s<lo||s>hi)return false}
  else{const a=(lo-s)/t,b=(hi-s)/t;near=Math.max(near,Math.min(a,b));far=Math.min(far,Math.max(a,b))}
 }
 return near<far;
}
/* open: a line reaches an outside opening. object: openings only behind an object. wall: walls or ceiling first. unknown: unscanned side. */
function probe(r,list,p){
 const f={p,lines:list.length,open:0,object:0,indoor:0,wall:0,ceiling:0,unknown:0,opens:new Set,objs:new Set};
 for(const d of list){
  let t=d.y>1e-9?(r.h-HEIGHT)/d.y:Infinity,w=-1,at=0;
  r.walls.forEach((_,i)=>{
   const[a,b]=G.ends(r,i),l=G.dist(a,b),ux=(b.x-a.x)/l,uz=(b.z-a.z)/l,det=ux*d.z-uz*d.x;if(Math.abs(det)<1e-9)return;
   const qx=a.x-p.x,qz=a.z-p.z,s=(ux*qz-uz*qx)/det,g=(d.x*qz-d.z*qx)/det;
   if(s>1e-9&&s<t&&g>=-.02&&g<=l+.02){t=s;w=i;at=g}
  });
  if(w<0){t===Infinity?f.unknown++:f.ceiling++;continue}
  if(r.walls[w].miss){f.unknown++;continue}
  const y=HEIGHT+t*d.y,o=r.opens.find(o=>o.wall===w&&Math.abs(at-o.c)<=o.w/2&&y>=o.sill&&y<=o.sill+o.h);
  if(!o){f.wall++;continue}
  f.opens.add(o.id);
  if(r.walls[w].side==='in'){f.indoor++;continue}
  const block=r.objs.filter(o=>hitsBox(o,p,d,t));for(const b of block)f.objs.add(b.id);
  block.length?f.object++:f.open++;
 }
 f.cat=f.open?'open':f.unknown>=f.lines*.1?'unknown':f.object?'object':'wall';
 return f;
}
/* returns {error} or the full map */
function analyse(r,s,home,size=.25){
 if(!r.north)return{error:'north'};if(!G.simple(r.pts))return{error:'shape'};
 const dir=resolve(s,home);if(!dir)return{error:'home'};
 const acc=G.known(r.north.acc)?r.north.acc:45,half=Math.min(90,s.unc+acc),list=rays(dir.from,half,r.north.axis),warn=[];
 if(G.quality(r.north)==='poor')warn.push('poor');if(r.walls.some(w=>w.miss))warn.push('miss');if(r.walls.some(w=>!w.side))warn.push('sides');
 return{dir,half,size,warn,at:p=>probe(r,list,p),cells:G.cells(r,size).map(p=>probe(r,list,p)),
  roles:r.walls.map((_,i)=>{const t=Math.abs(G.turn(G.wallBearing(r,i),dir.from));return t<=60?'facing':t>=120?'far':'side'})};
}
/* how many floor cells change group between two scenarios of the same room */
const changed=(a,b)=>a.cells.filter((c,i)=>c.cat!==b.cells[i]?.cat).length;
return{IRAN,HOMES,FIXED,threat,resolve,analyse,changed,ELEVATIONS,HEIGHT};
})();
if(typeof module==='object')module.exports=Direction;
