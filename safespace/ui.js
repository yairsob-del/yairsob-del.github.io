'use strict';
/* Words, icons and drawings. */
let LANG='he';
const L=(he,en)=>LANG==='he'?he:en;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const m1=n=>n.toFixed(1),deg=n=>Math.round(G0(n))+'°',G0=Geo.norm;
const ICON={
 back:'<path d="M9 5l7 7-7 7"/>',go:'<path d="M15 5l-7 7 7 7"/>',scan:'<path d="M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M8 12h8M12 8v8"/>',rooms:'<path d="M4 4h16v16H4zM4 13h7M11 4v5M11 13v7M15 13h5"/>',plan:'<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
 dir:'<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',set:'<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',em:'<path d="M12 4l9 16H3zM12 10v4M12 17v.01"/>',
 ok:'<path d="M5 12l5 5 9-10"/>',no:'<path d="M6 6l12 12M18 6L6 18"/>',ask:'<path d="M9 9a3 3 0 1 1 4.5 2.600c-1 .6-1.5 1.200-1.5 2.400M12 18v.01"/>',x:'<path d="M6 6l12 12M18 6L6 18"/>',undo:'<path d="M9 7L4 12l5 5M4 12h11a5 5 0 0 1 0 10"/>',pen:'<path d="M4 20l1-4L16 5l3 3L8 19z"/>'};
const icon=(n,c='')=>`<svg class="i ${c}" viewBox="0 0 24 24" aria-hidden="true">${ICON[n]}</svg>`;
const POINTS=()=>[[0,L('צפון','N')],[90,L('מזרח','E')],[180,L('דרום','S')],[270,L('מערב','W')]];
const compassWord=b=>[L('צפון','north'),L('צפון מזרח','north-east'),L('מזרח','east'),L('דרום מזרח','south-east'),L('דרום','south'),L('דרום מערב','south-west'),L('מערב','west'),L('צפון מערב','north-west')][Math.round(G0(b)/45)%8];
const CATS=()=>({open:L('קו ישיר לפתח','Direct line to an opening'),object:L('פתח מאחורי חפץ','Opening behind an object'),wall:L('קיר או תקרה קודם','Wall or ceiling first'),unknown:L('לא ידוע','Not known')});
const KINDS=()=>({mamad:L('ממ״ד','Mamad (safe room)'),mamak:L('ממ״ק','Mamak (floor safe room)'),shared:L('מקלט בבניין','Building shelter'),public:L('מקלט או מרחב ציבורי','Public shelter'),stairs:L('חדר מדרגות','Stairwell'),inner:L('חדר או חלל פנימי','Inner room'),plain:L('חדר רגיל','Ordinary room')});
const OBJ=()=>({shelf:L('ארון או מדף','Cabinet or shelf'),bed:L('מיטה','Bed'),sofa:L('ספה','Sofa'),table:L('שולחן','Table'),tv:L('טלוויזיה','Television'),fridge:L('מקרר','Refrigerator'),mirror:L('מראה','Mirror'),other:L('אחר','Other')});
/* names for what the picture model found; numbers are its class numbers, grouped as in see.js */
const THING=()=>({8:L('מיטה','Bed'),9:L('חלון או וילון','Window or curtain'),11:L('ארון','Cabinet'),15:L('דלת','Door'),16:L('שולחן','Table'),18:L('עציץ','Plant'),20:L('כיסא','Chair'),24:L('ספה','Sofa'),25:L('מדף','Shelf'),28:L('מראה','Mirror'),38:L('אמבטיה','Bathtub'),39:L('מעקה','Railing'),48:L('כיור','Sink'),51:L('מקרר','Refrigerator'),54:L('מדרגות','Stairs'),63:L('ספרייה','Bookcase'),66:L('אסלה','Toilet'),72:L('כיריים','Stove'),90:L('מסך','Screen')});
const OPEN=()=>({door:L('דלת','Door'),window:L('חלון','Window'),passage:L('מעבר פתוח','Open passage')});

const PATTERNS=s=>`<defs>
<pattern id="h-open" width="${s*.16}" height="${s*.16}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="100%" height="100%" fill="var(--amber)" opacity=".28"/><rect width="${s*.07}" height="100%" fill="var(--amber)"/></pattern>
<pattern id="h-object" width="${s*.18}" height="${s*.18}" patternUnits="userSpaceOnUse"><rect width="100%" height="100%" fill="var(--amber)" opacity=".14"/><circle cx="${s*.09}" cy="${s*.09}" r="${s*.035}" fill="var(--amber)"/></pattern>
<pattern id="h-wall" width="1" height="1" patternUnits="userSpaceOnUse"><rect width="1" height="1" fill="var(--amber)" opacity=".05"/></pattern>
<pattern id="h-unknown" width="${s*.2}" height="${s*.2}" patternUnits="userSpaceOnUse"><path d="M0 0L${s*.2} ${s*.2}M${s*.2} 0L0 ${s*.2}" stroke="var(--dim)" stroke-width="${s*.02}"/></pattern></defs>`;
const legend=()=>`<div class="legend">${Object.entries(CATS()).map(([k,t])=>`<span><svg viewBox="0 0 1 1">${PATTERNS(1.6)}<rect width="1" height="1" fill="url(#h-${k})"/></svg>${t}</span>`).join('')}</div>`;

/* The plan inside its compass ring. o: {map, layers, pt, pts, sel, edit, frame, label} */
function plan(r,o={}){
 const b=o.frame||Geo.bounds(r.pts),cx=(b.x0+b.x1)/2,cz=(b.z0+b.z1)/2,half=Math.hypot(b.x1-b.x0,b.z1-b.z0)/2,k=half/2.6,R=half+.32*k,lay=o.layers||{walls:1,opens:1,objs:1,stay:1};
 const V=R+.62*k,at=(a,d)=>({x:cx+Math.sin(a*Geo.RAD)*d,y:cz-Math.cos(a*Geo.RAD)*d}),f=n=>n.toFixed(3),s=[];
 const line=(p,q,w,c='currentColor',x='')=>`<line x1="${f(p.x)}" y1="${f(p.z??p.y)}" x2="${f(q.x)}" y2="${f(q.z??q.y)}" stroke="${c}" stroke-width="${f(w*k)}" ${x}/>`;
 s.push(PATTERNS(k));
 if(r.north){
  const ax=r.north.axis;
  s.push(`<circle cx="${f(cx)}" cy="${f(cz)}" r="${f(R)}" fill="none" stroke="currentColor" stroke-width="${f(.02*k)}" opacity=".45"/>`);
  for(let a=0;a<360;a+=15)if(a%90)s.push(line(at(a-ax,R),at(a-ax,R+(a%45?.06:.12)*k),.02,'currentColor','opacity=".6"'));
  for(const[a,t]of POINTS()){const p=at(a-ax,R+.3*k);s.push(`<text x="${f(p.x)}" y="${f(p.y)}" font-size="${f((a?.25:.3)*k)}">${t}</text>`);if(!a){const q=at(-ax,R),l=at(-ax-4,R-.18*k),m=at(-ax+4,R-.18*k);s.push(`<path d="M${f(q.x)} ${f(q.y)}L${f(l.x)} ${f(l.y)}L${f(m.x)} ${f(m.y)}z" fill="currentColor"/>`)}}
 }
 const poly=r.pts.map(p=>f(p.x)+','+f(p.z)).join(' ');
 s.push(`<polygon points="${poly}" fill="currentColor" fill-opacity=".06" data-floor/>`);
 if(o.map&&!o.map.error&&lay.map!==0){const z=o.map.size,g={};for(const c of o.map.cells)(g[c.cat]??=[]).push(`M${f(c.p.x-z/2)} ${f(c.p.z-z/2)}h${z}v${z}h-${z}z`);s.push(`<clipPath id="c-${r.id}"><polygon points="${poly}"/></clipPath><g clip-path="url(#c-${r.id})" pointer-events="none">${Object.entries(g).map(([c,d])=>`<path d="${d.join('')}" fill="url(#h-${c})"/>`).join('')}</g>`)}
 if(lay.objs!==0)for(const q of r.objs)s.push(`<g data-obj="${esc(q.id)}"><polygon points="${Geo.corners(q).map(p=>f(p.x)+','+f(p.z)).join(' ')}" fill="var(--soft)" fill-opacity="${o.field?.15:.9}" stroke="currentColor" stroke-width="${f(.025*k)}"/>${q.fall||q.glass?`<text x="${f(q.x)}" y="${f(q.z)}" font-size="${f(.3*k)}">!</text>`:''}</g>`);
 r.walls.forEach((w,i)=>{
  const[a,c]=Geo.ends(r,i);
  if(lay.walls!==0)s.push(line(a,c,w.side==='out'?.13:.07,o.sel===i?'var(--green)':'currentColor',`stroke-linecap="round" ${w.miss?`stroke-dasharray="${f(.05*k)} ${f(.16*k)}"`:w.side?'':`stroke-dasharray="${f(.24*k)} ${f(.12*k)}"`}`));
  if(o.map?.roles&&lay.roles&&o.map.roles[i]==='facing'){const n=Geo.out(r,i),d=.13*k;s.push(line({x:a.x+n.x*d,z:a.z+n.z*d},{x:c.x+n.x*d,z:c.z+n.z*d},.05,'var(--amber)'))}
  if(o.edit)s.push(line(a,c,.42,'transparent',`data-wall="${i}"`));
 });
 if(lay.opens!==0)for(const q of r.opens){const a=Geo.along(r,q.wall,q.c-q.w/2),c=Geo.along(r,q.wall,q.c+q.w/2);s.push(line(a,c,.17,o.field?'var(--field)':'var(--page)','pointer-events="none"'));
  if(q.kind==='window')s.push(line(a,c,.1,'currentColor','pointer-events="none"'),line(a,c,.05,o.field?'var(--field)':'var(--page)','pointer-events="none"'));
  else if(q.kind==='door'){const n=Geo.out(r,q.wall),e={x:a.x-n.x*q.w*.9,z:a.z-n.z*q.w*.9};s.push(`<path d="M${f(a.x)} ${f(a.z)}L${f(e.x)} ${f(e.z)}A${f(q.w)} ${f(q.w)} 0 0 ${Geo.area2(r.pts)>0?0:1} ${f(c.x)} ${f(c.z)}" fill="none" stroke="currentColor" stroke-width="${f(.025*k)}" pointer-events="none"/>`)}}
 if(o.map&&!o.map.error){
  const a=o.map.dir.from-r.north.axis;
  if(lay.from!==0){const t=at(a,R-.24*k),l=at(a-5,R+.1*k),n=at(a+5,R+.1*k),w=Math.min(89,o.map.half),p=at(a-w,R),q=at(a+w,R);s.push(`<path d="M${f(p.x)} ${f(p.y)}A${f(R)} ${f(R)} 0 0 1 ${f(q.x)} ${f(q.y)}" fill="none" stroke="var(--amber)" stroke-width="${f(.09*k)}"/><path d="M${f(t.x)} ${f(t.y)}L${f(l.x)} ${f(l.y)}L${f(n.x)} ${f(n.y)}z" fill="var(--amber)"/>`)}
  if(lay.to!==0){const p=at(a,R*.55),q=at(a+180,R*.72),l=at(a+180-9,R*.6),n=at(a+180+9,R*.6);s.push(line(p,q,.05,'var(--amber)',`stroke-dasharray="${f(.14*k)} ${f(.08*k)}" pointer-events="none"`),`<path d="M${f(l.x)} ${f(l.y)}L${f(q.x)} ${f(q.y)}L${f(n.x)} ${f(n.y)}" fill="none" stroke="var(--amber)" stroke-width="${f(.05*k)}" pointer-events="none"/>`)}
 }
 if(r.stay&&lay.stay!==0)s.push(`<g pointer-events="none"><circle cx="${f(r.stay.x)}" cy="${f(r.stay.z)}" r="${f(.24*k)}" fill="${o.field?'#fff':'var(--green)'}"/><circle cx="${f(r.stay.x)}" cy="${f(r.stay.z)}" r="${f(.1*k)}" fill="${o.field?'var(--field)':'var(--page)'}"/></g>`);
 (o.pts||[]).forEach((p,i)=>s.push(`<g pointer-events="none"><circle cx="${f(p.x)}" cy="${f(p.z)}" r="${f(.2*k)}" fill="var(--page)" stroke="var(--ink)" stroke-width="${f(.05*k)}"/><text x="${f(p.x)}" y="${f(p.z)}" font-size="${f(.24*k)}">${i+1}</text></g>`));
 if(o.edit)r.pts.forEach((p,i)=>s.push(`<g data-corner="${i}"><circle cx="${f(p.x)}" cy="${f(p.z)}" r="${f(.36*k)}" fill="transparent"/><circle cx="${f(p.x)}" cy="${f(p.z)}" r="${f(.14*k)}" fill="var(--page)" stroke="var(--green)" stroke-width="${f(.06*k)}"/></g>`));
 return`<svg class="plan${o.edit?' edit':''}" id="${o.id||''}" viewBox="${f(cx-V)} ${f(cz-V)} ${f(2*V)} ${f(2*V)}" role="img" aria-label="${esc(o.label||L('תוכנית החדר','Room plan'))}" direction="${LANG==='he'?'rtl':'ltr'}">${s.join('')}</svg>`;
}

/* Turnable 3D model on a canvas. Walls between the viewer and the room are drawn as outlines. */
function view3d(cv,r,o){
 const c=cv.getContext("2d"),b=Geo.bounds(r.pts),cx=(b.x0+b.x1)/2,cz=(b.z0+b.z1)/2,R=Math.hypot(b.x1-b.x0,b.z1-b.z0)/2+.4,cam=o.cam;
 const probe=document.createElement('i');cv.append(probe);const col=n=>{probe.style.color=`var(${n})`;return getComputedStyle(probe).color};
 const ink=col('--ink'),page=col('--page'),amber=col('--amber'),green=col('--green'),dim=col('--dim'),soft=col('--line');probe.remove();
 const dpr=Math.min(3,devicePixelRatio||1),W=cv.clientWidth,H=cv.clientHeight;cv.width=W*dpr;cv.height=H*dpr;c.scale(dpr,dpr);
 const sy=Math.sin(cam.yaw),cy=Math.cos(cam.yaw),sp=Math.sin(cam.pitch),cp=Math.cos(cam.pitch),D=R*4.2,F=Math.min(W,H)*1.72*cam.zoom;
 const to=(x,y,z)=>{const X=x-cx,Y=y-r.h*.35,Z=z-cz,a=X*cy-Z*sy,q=X*sy+Z*cy,d=D-(q*cp+Y*sp);return{x:W/2+a*F/d,y:H/2-(Y*cp-q*sp)*F/d,d}};
 const path=ps=>{c.beginPath();ps.forEach((p,i)=>i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y));c.closePath()};
 const face=(ps,fill,stroke,al=1,w=1)=>{path(ps);if(fill){c.globalAlpha=al;c.fillStyle=fill;c.fill()}c.globalAlpha=1;if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke()}};
 const text=(t,p,color,size=14)=>{c.font=`600 ${size}px Noto,system-ui,sans-serif`;c.textAlign='center';c.textBaseline='middle';c.fillStyle=color;c.fillText(t,p.x,p.y)};
 const lay=o.layers,map=o.map&&!o.map.error?o.map:null,ring=(a,d,y=0)=>to(cx+Math.sin(a*Geo.RAD)*d,y,cz-Math.cos(a*Geo.RAD)*d);
 c.clearRect(0,0,W,H);c.lineJoin='round';
 if(r.north){const ax=r.north.axis;path(Array.from({length:72},(_,i)=>ring(i*5,R)));c.strokeStyle=dim;c.lineWidth=1;c.stroke();for(const[a,t]of POINTS())text(t,ring(a-ax,R*1.16),a?dim:ink,a?13:15)}
 face(r.pts.map(p=>to(p.x,0,p.z)),page,dim);
 if(map&&lay.map)for(const q of map.cells){const z=map.size/2,ps=[[-z,-z],[z,-z],[z,z],[-z,z]].map(([x,y])=>to(q.p.x+x,.005,q.p.z+y));
  if(q.cat==='open'){face(ps,amber,null,.55);c.strokeStyle=amber;c.lineWidth=1;c.beginPath();c.moveTo(ps[3].x,ps[3].y);c.lineTo(ps[1].x,ps[1].y);c.stroke()}else if(q.cat==='object')face(ps,amber,null,.26);else if(q.cat==='unknown')face(ps,dim,null,.35)}
 const eye={x:cx+Math.sin(cam.yaw)*cp*D,z:cz+Math.cos(cam.yaw)*cp*D},items=[],front=[];
 r.walls.forEach((w,i)=>{
  const[a,e]=Geo.ends(r,i),n=Geo.out(r,i),m=Geo.along(r,i,Geo.wallLen(r,i)/2),toward=(eye.x-m.x)*n.x+(eye.z-m.z)*n.z>0,q=(t,y)=>{const p=Geo.along(r,i,t);return to(p.x,y,p.z)},l=Geo.wallLen(r,i),role=map?.roles[i];
  const draw=()=>{
   if(lay.walls){const quad=[q(0,0),q(l,0),q(l,r.h),q(0,r.h)];c.setLineDash(w.miss?[2,6]:w.side?[]:[8,5]);
    if(toward)face(quad,null,role==='facing'&&lay.from?amber:dim,1,1);else face(quad,w.miss?null:soft,role==='facing'&&lay.from?amber:ink,.92,w.side==='out'?2.5:1.25);c.setLineDash([])}
   if(lay.opens)for(const s of r.opens.filter(s=>s.wall===i)){const ps=[[s.c-s.w/2,s.sill],[s.c+s.w/2,s.sill],[s.c+s.w/2,s.sill+s.h],[s.c-s.w/2,s.sill+s.h]].map(([t,y])=>q(t,Math.min(y,r.h)));face(ps,toward?null:page,ink,1,toward?1:1.5);if(s.kind==='window'){c.beginPath();const u=(g,h)=>({x:(ps[g].x+ps[h].x)/2,y:(ps[g].y+ps[h].y)/2}),v1=u(0,1),v2=u(2,3),v3=u(1,2),v4=u(3,0);c.moveTo(v1.x,v1.y);c.lineTo(v2.x,v2.y);c.moveTo(v3.x,v3.y);c.lineTo(v4.x,v4.y);c.stroke()}}
  };(toward?front:items).push({d:toward?0:1e6,draw});
 });
 if(lay.objs)for(const s of r.objs){const ks=Geo.corners(s),y0=s.base,y1=s.base+s.h,mid=to(s.x,(y0+y1)/2,s.z);items.push({d:mid.d,draw:()=>{
  const fs=ks.map((k,i)=>{const n=ks[(i+1)%4];return{z:to((k.x+n.x)/2,(y0+y1)/2,(k.z+n.z)/2).d,p:[to(k.x,y0,k.z),to(n.x,y0,n.z),to(n.x,y1,n.z),to(k.x,y1,k.z)]}});fs.push({z:to(s.x,y1,s.z).d-.01,p:ks.map(k=>to(k.x,y1,k.z))});
  for(const g of fs.sort((a,b)=>b.z-a.z))face(g.p,soft,ink,1,1);if(o.names&&s.cls)text(THING()[s.cls],to(s.x,y1+.12,s.z),ink,12)}})}
 const stay=r.stay&&lay.stay?r.stay:null;if(stay)items.push({d:to(stay.x,.4,stay.z).d,draw:()=>{const p=to(stay.x,0,stay.z),q=to(stay.x,.9,stay.z);c.strokeStyle=green;c.lineWidth=3;c.beginPath();c.moveTo(p.x,p.y);c.lineTo(q.x,q.y);c.stroke();c.fillStyle=green;c.beginPath();c.arc(q.x,q.y,9,0,7);c.fill();c.fillStyle=page;c.beginPath();c.arc(q.x,q.y,3.5,0,7);c.fill()}});
 (o.pts||[]).forEach((p,i)=>items.push({d:to(p.x,.8,p.z).d,draw:()=>{const q=to(p.x,0,p.z),t=to(p.x,.8,p.z);c.strokeStyle=ink;c.lineWidth=1.5;c.beginPath();c.moveTo(q.x,q.y);c.lineTo(t.x,t.y);c.stroke();c.fillStyle=page;c.beginPath();c.arc(t.x,t.y,10,0,7);c.fill();c.stroke();text(i+1,t,ink,13)}}));
 const dots=r.scan&&lay.scan?Scan.cloud(r):[];
 if(dots.length){const max=Math.max(...dots.map(p=>p.t)),l=o.dark||matchMedia('(prefers-color-scheme:dark)').matches?66:42,s=Math.max(1.6,W/230*Math.sqrt(cam.zoom));
  /* the ceiling and the walls nearest the viewer stay clear or faint, or they would hide the room */
  const draw=p=>{const q=to(p.x,p.y,p.z);c.fillStyle=Scan.color(p.t,max,l);c.fillRect(q.x-s/2,q.y-s/2,s,s)},far=p=>{if(p.wall<0)return p.on==='floor';const n=Geo.out(r,p.wall),[a]=Geo.ends(r,p.wall);return(eye.x-a.x)*n.x+(eye.z-a.z)*n.z<=0},wall=p=>p.on==='wall'&&!far(p);
  items.push({d:1e5,draw:()=>dots.filter(far).forEach(draw)});front.unshift({d:0,draw:()=>{dots.filter(p=>p.on==='object').forEach(draw);c.globalAlpha=.2;dots.filter(wall).forEach(draw);c.globalAlpha=1}})}
 items.sort((a,b)=>b.d-a.d).concat(front).forEach(i=>i.draw());
 if(map){const a=map.dir.from-r.north.axis,arrow=(p,q,dash)=>{const t=Math.atan2(q.y-p.y,q.x-p.x);c.strokeStyle=c.fillStyle=amber;c.lineWidth=3;c.setLineDash(dash?[8,6]:[]);c.beginPath();c.moveTo(p.x,p.y);c.lineTo(q.x,q.y);c.stroke();c.setLineDash([]);c.beginPath();c.moveTo(q.x+Math.cos(t)*6,q.y+Math.sin(t)*6);for(const s of[2.5,-2.5])c.lineTo(q.x+Math.cos(t+s)*11,q.y+Math.sin(t+s)*11);c.fill()};
  if(lay.from){arrow(ring(a,R*1.3),ring(a,R*.98));text(L('מקור','From'),ring(a,R*1.42),amber,13)}
  if(lay.to)arrow(ring(a,R*.55),ring(a+180,R*.8),true)}
 return{to,hit:(px,py)=>{/* floor point under the finger */let best=null,d=1e9;for(const p of Geo.cells(r,.2)){const q=to(p.x,0,p.z),e=Math.hypot(q.x-px,q.y-py);if(e<d){d=e;best=p}}return d<24?best:null}};
}
function orbit(cv,cam,draw,tap){
 const on=new Map;let moved=0,pinch=0;
 cv.addEventListener('pointerdown',e=>{cv.setPointerCapture(e.pointerId);on.set(e.pointerId,e);moved=0;pinch=0});
 cv.addEventListener('pointermove',e=>{const p=on.get(e.pointerId);if(!p)return;const dx=e.clientX-p.clientX,dy=e.clientY-p.clientY;on.set(e.pointerId,e);moved+=Math.abs(dx)+Math.abs(dy);
  if(on.size===1){cam.yaw-=dx*.01;cam.pitch=Math.max(.15,Math.min(1.5,cam.pitch+dy*.008))}
  else{const[a,b]=[...on.values()],d=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);if(pinch)cam.zoom=Math.max(.5,Math.min(3,cam.zoom*d/pinch));pinch=d}
  draw()});
 const up=e=>{if(on.delete(e.pointerId)&&e.type==='pointerup'&&moved<8&&!on.size){const b=cv.getBoundingClientRect();tap(e.clientX-b.left,e.clientY-b.top)}pinch=0};
 cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
 cv.addEventListener('wheel',e=>{e.preventDefault();cam.zoom=Math.max(.5,Math.min(3,cam.zoom*Math.exp(-e.deltaY*.001)));draw()},{passive:false});
 cv.addEventListener('keydown',e=>{const k={ArrowLeft:['yaw',-.15],ArrowRight:['yaw',.15],ArrowUp:['pitch',.1],ArrowDown:['pitch',-.1],'+':['zoom',.1],'-':['zoom',-.1]}[e.key];if(!k)return;e.preventDefault();cam[k[0]]+=k[1];cam.pitch=Math.max(.15,Math.min(1.5,cam.pitch));cam.zoom=Math.max(.5,Math.min(3,cam.zoom));draw()});
}
