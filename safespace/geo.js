'use strict';
/* Room geometry and compass maths. Metres; x right, z down on the plan, y up. The room axis is "up" on the plan (-z).
   Bearings are degrees clockwise from true north. No DOM here, so node can test it. */
const Geo=(()=>{
const RAD=Math.PI/180;
const norm=d=>{const r=((d%360)+360)%360;return r===360?0:r};
/* shortest signed turn from b to a, -180..180 */
const turn=(a,b)=>{const d=norm(a-b);return d>180?d-360:d};
const sub=(a,b)=>({x:a.x-b.x,z:a.z-b.z}),len=p=>Math.hypot(p.x,p.z),dist=(a,b)=>len(sub(a,b));
/* clockwise angle from the room axis */
const angle=(x,z)=>norm(Math.atan2(x,-z)/RAD);
const toFloor=(axis,bearing)=>{const a=(bearing-axis)*RAD;return{x:Math.sin(a),z:-Math.cos(a)}};
const toBearing=(axis,x,z)=>norm(angle(x,z)+axis);
/* initial great-circle bearing between [lat,lon] pairs */
function bearingTo(a,b){
 const p=a[0]*RAD,q=b[0]*RAD,d=(b[1]-a[1])*RAD;
 return norm(Math.atan2(Math.sin(d)*Math.cos(q),Math.cos(p)*Math.sin(q)-Math.sin(p)*Math.cos(q)*Math.cos(d))/RAD);
}

/* Pairs the phone's own turning angle with compass readings and averages the offset on a circle. */
class Aligner{
 constructor(){this.n=0;this.bad=0;this.s=0;this.c=0;this.w=0;this.a=0}
 add(yaw,heading,accuracy){
  if(!Number.isFinite(yaw)||!Number.isFinite(heading)||!known(accuracy)||accuracy>45){this.bad++;return}
  const o=(heading-yaw)*RAD,w=1/Math.max(accuracy,1);
  this.s+=Math.sin(o)*w;this.c+=Math.cos(o)*w;this.w+=w;this.a+=accuracy;this.n++;
 }
 get spread(){if(!this.w)return null;const r=Math.min(1,Math.hypot(this.s,this.c)/this.w);return r<1e-6?180:Math.min(180,Math.sqrt(-2*Math.log(r))/RAD)}
 /* collecting | noisy | ready. Noisy: readings disagree, usually metal nearby. */
 get state(){return this.n<20?(this.bad>=60?'noisy':'collecting'):this.spread>20?'noisy':'ready'}
 /* Averaging cannot remove a steady magnetic pull, so the error never drops below what the phone reports. */
 get result(){return this.n<20?null:{offset:norm(Math.atan2(this.s,this.c)/RAD),acc:Math.max(this.spread,this.a/this.n)}}
}
/* null >= 0 is true in JavaScript, so an unknown error must be tested for explicitly */
const known=a=>Number.isFinite(a)&&a>=0;
const quality=n=>!n||!known(n.acc)?'poor':n.acc<=15?'good':n.acc<=30?'fair':'poor';

/* Phone attitude (W3C deviceorientation) to vectors: x east-ish, y north-ish, z up, in the phone's own yaw frame. */
function attitude(alpha,beta,gamma){
 const a=alpha*RAD,b=beta*RAD,g=gamma*RAD,cA=Math.cos(a),sA=Math.sin(a),cB=Math.cos(b),sB=Math.sin(b),cG=Math.cos(g),sG=Math.sin(g);
 return{
  right:[cA*cG-sA*sB*sG,sA*cG+cA*sB*sG,-cB*sG],
  top:[-sA*cB,cA*cB,sB],
  back:[-(cA*sG+sA*sB*cG),-(sA*sG-cA*sB*cG),-cB*cG] /* where the rear camera looks */
 };
}
/* The sensor describes the phone, the picture turns with the screen. angle is screen.orientation.angle. */
const upright=(a,angle)=>{const c=Math.cos(angle*RAD),s=Math.sin(angle*RAD),mix=(p,q,m,n)=>p.map((v,i)=>v*m+q[i]*n);return{right:mix(a.right,a.top,c,-s),top:mix(a.top,a.right,c,s),back:a.back}};
const yawOf=v=>norm(Math.atan2(v[0],v[1])/RAD),pitchOf=v=>Math.asin(Math.max(-1,Math.min(1,v[2])))/RAD;
/* A floor point seen from eye height h. Null above 8 degrees below the horizon, where a small tilt is metres of error. */
function floorHit(v,h){
 const p=-pitchOf(v);if(p<8)return null;
 const r=h/Math.tan(p*RAD),y=yawOf(v)*RAD;return{x:r*Math.sin(y),z:-r*Math.cos(y)};
}
/* How far a floor mark moves if the tilt is off by one degree. */
const floorError=(p,h)=>{const r=len(p);return(r*r+h*h)/h*RAD};

/* walls are the sides of the outline: wall i joins pts[i] to pts[i+1] */
const ends=(r,i)=>[r.pts[i],r.pts[(i+1)%r.pts.length]];
const wallLen=(r,i)=>dist(...ends(r,i));
const along=(r,i,d)=>{const[a,b]=ends(r,i),l=dist(a,b)||1;return{x:a.x+(b.x-a.x)*d/l,z:a.z+(b.z-a.z)*d/l}};
const area2=p=>p.reduce((s,a,i)=>{const b=p[(i+1)%p.length];return s+a.x*b.z-b.x*a.z},0)/2;
const area=r=>Math.abs(area2(r.pts));
/* unit vector out of the room */
function out(r,i){const[a,b]=ends(r,i),l=dist(a,b)||1,s=area2(r.pts)>0?1:-1;return{x:s*(b.z-a.z)/l,z:-s*(b.x-a.x)/l}}
const wallBearing=(r,i)=>{const n=out(r,i);return toBearing(r.north.axis,n.x,n.z)};
function inside(pts,p){
 let c=false;
 for(let i=0,j=pts.length-1;i<pts.length;j=i++){const a=pts[i],b=pts[j];if((a.z>p.z)!==(b.z>p.z)&&p.x<(b.x-a.x)*(p.z-a.z)/(b.z-a.z)+a.x)c=!c}
 return c;
}
function toWall(r,i,p){
 const[a,b]=ends(r,i),l=dist(a,b)||1,t=Math.max(0,Math.min(l,((p.x-a.x)*(b.x-a.x)+(p.z-a.z)*(b.z-a.z))/l));
 return{d:dist(p,along(r,i,t)),t};
}
const nearestWall=(r,p)=>r.walls.map((_,i)=>({i,...toWall(r,i,p)})).sort((a,b)=>a.d-b.d)[0];
const bounds=pts=>({x0:Math.min(...pts.map(p=>p.x)),x1:Math.max(...pts.map(p=>p.x)),z0:Math.min(...pts.map(p=>p.z)),z1:Math.max(...pts.map(p=>p.z))});
/* an object's own axes; rot is clockwise on the plan */
const rotate=(p,deg)=>{const a=deg*RAD;return{x:p.x*Math.cos(a)-p.z*Math.sin(a),z:p.x*Math.sin(a)+p.z*Math.cos(a)}};
const local=(o,p)=>rotate(sub(p,o),-o.rot);
const corners=o=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,z])=>{const q=rotate({x:x*o.w/2,z:z*o.d/2},o.rot);return{x:q.x+o.x,z:q.z+o.z}});
const covers=(o,p)=>{const q=local(o,p);return Math.abs(q.x)<=o.w/2&&Math.abs(q.z)<=o.d/2};
function cells(r,size=.25){
 const b=bounds(r.pts),list=[];
 /* shortcut: at most 200 cells a side, far beyond a home; use a coarser grid if halls are ever needed */
 const nx=Math.min(200,Math.ceil((b.x1-b.x0)/size)),nz=Math.min(200,Math.ceil((b.z1-b.z0)/size));
 for(let k=0;k<nz;k++)for(let i=0;i<nx;i++){
  const p={x:b.x0+(i+.5)*size,z:b.z0+(k+.5)*size};
  if(inside(r.pts,p)&&!r.objs.some(o=>o.base<1&&covers(o,p)))list.push(p);
 }
 return list;
}
const cross=(a,b,c)=>(b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x);
/* true when the outline is a shape a room can have */
function simple(pts){
 const n=pts.length;if(n<3||Math.abs(area2(pts))<.5)return false;
 for(let i=0;i<n;i++){
  const a=pts[i],b=pts[(i+1)%n];if(dist(a,b)<.1)return false;
  for(let j=i+2;j<n;j++){
   if(i===0&&j===n-1)continue;
   const c=pts[j],d=pts[(j+1)%n];
   if(cross(a,b,c)*cross(a,b,d)<0&&cross(c,d,a)*cross(c,d,b)<0)return false;
  }
 }
 return true;
}
/* Squares up a measured room whose corners are all nearly right angles. Null when it is not such a room. */
function straighten(pts){
 const n=pts.length;if(n<4||n%2)return null;
 let long=0;pts.forEach((p,i)=>{if(dist(p,pts[(i+1)%n])>dist(pts[long],pts[(long+1)%n]))long=i});
 const a=pts[long],b=pts[(long+1)%n],tilt=Math.atan2(b.z-a.z,b.x-a.x)/RAD,q=pts.map(p=>rotate(p,-tilt)),flat=[];
 for(let i=0;i<n;i++){
  const p=q[i],r=q[(i+1)%n],t=Math.abs(Math.atan2(r.z-p.z,r.x-p.x)/RAD)%180,h=t<=20||t>=160,v=t>=70&&t<=110;
  if(!h&&!v||i&&flat[i-1].h===h)return null;flat.push({h,at:h?(p.z+r.z)/2:(p.x+r.x)/2});
 }
 const res=q.map((_,i)=>{const s=flat[i],o=flat[(i+n-1)%n];return rotate({x:s.h?o.at:s.at,z:s.h?s.at:o.at},tilt)});
 return simple(res)?res:null;
}
/* DECL: magnetic to true north in Israel, WMM2025 for 2027, 4.7 to 5.1 east across the country */
const DECL=5;
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
/* side: in | out | null (not known). miss: this side was not scanned. Nothing here is guessed for the user. */
const wall=()=>({side:null,mat:null,miss:false});
function room(pts,o={}){
 return{id:uid(),name:'',how:'manual',pts,h:2.6,walls:pts.map(wall),opens:[],objs:[],north:null,sized:false,stay:null,route:{sec:null,text:''},at:Date.now(),
  facts:{kind:null,floor:null,floors:null,shatter:null,wet:null,light:null},...o};
}
/* drop a corner or split a side, keeping doors and windows on their walls */
function splitWall(r,i){
 const m=wallLen(r,i)/2,p=along(r,i,m);r.pts.splice(i+1,0,p);r.walls.splice(i+1,0,{...r.walls[i]});
 for(const o of r.opens)if(o.wall>i)o.wall++;else if(o.wall===i&&o.c>m){o.wall++;o.c-=m}
}
function dropCorner(r,i){
 const n=r.pts.length;if(n<4)return false;
 const prev=(i+n-1)%n,before=wallLen(r,prev),pts=r.pts.filter((_,k)=>k!==i);if(!simple(pts))return false;
 r.opens=r.opens.map(o=>o.wall===i?{...o,wall:prev,c:o.c+before}:o);
 r.pts=pts;r.walls.splice(i,1);
 for(const o of r.opens)if(o.wall>i)o.wall--;
 fit(r);return true;
}
/* keep every opening inside its wall after a change of size */
function fit(r){for(const o of r.opens){o.sill=Math.min(o.sill,r.h-.2);o.h=Math.min(o.h,r.h-o.sill);const l=wallLen(r,o.wall);o.w=Math.min(o.w,l);o.c=Math.max(o.w/2,Math.min(l-o.w/2,o.c))}}
function issues(r){
 const a=[];
 if(!r.sized)a.push('sized');if(!r.opens.some(o=>o.kind!=='window'))a.push('door');
 if(!r.north)a.push('north');else if(quality(r.north)==='poor')a.push('northPoor');
 if(r.walls.some(w=>w.miss))a.push('miss');if(r.walls.some(w=>!w.side))a.push('sides');if(!r.facts.kind)a.push('kind');
 return a;
}
return{RAD,norm,turn,dist,len,angle,toFloor,toBearing,bearingTo,Aligner,quality,attitude,upright,yawOf,pitchOf,floorHit,floorError,ends,wallLen,along,area,area2,out,wallBearing,inside,toWall,nearestWall,bounds,local,corners,covers,cells,simple,room,splitWall,dropCorner,fit,issues,straighten,known,DECL,uid,rotate};
})();
if(typeof module==='object')module.exports=Geo;
