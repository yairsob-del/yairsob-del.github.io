'use strict';
/* Phone sensors and the camera. Nothing is recorded: the picture goes to the screen and stops when the screen closes. */
const Sense={
 att:null,aligner:null,heading:null,acc:null,seen:0,on:false,
 handler(e){
  if(![e.alpha,e.beta,e.gamma].every(Number.isFinite))return;
  Sense.att=Geo.attitude(e.alpha,e.beta,e.gamma);Sense.seen=Date.now();
  /* The compass is trusted only when the phone lies flat, screen up. A missing compass reports accuracy -1. */
  const flat=Sense.att.back[2]<-.85,h=e.webkitCompassHeading,a=e.webkitCompassAccuracy;
  Sense.flat=flat;Sense.acc=a;Sense.heading=flat&&Geo.known(a)&&Number.isFinite(h)?Geo.norm(h+Geo.DECL):null;
  if(flat&&Sense.aligner)Sense.aligner.add(Geo.yawOf(Sense.att.top),Sense.heading??NaN,a);
 },
 /* Must be called from a tap. Returns false when this phone or browser gives no motion data. */
 async start(){
  Sense.aligner=new Geo.Aligner;
  if(typeof DeviceOrientationEvent==='undefined')return false;
  if(DeviceOrientationEvent.requestPermission)try{if(await DeviceOrientationEvent.requestPermission()==='denied')return false}catch{return false}
  if(!Sense.on){addEventListener('deviceorientation',Sense.handler);Sense.on=true}
  Sense.seen=0;
  for(let i=0;i<15&&!Sense.seen;i++)await new Promise(r=>setTimeout(r,100));
  if(!Sense.seen)Sense.stop();return!!Sense.seen;
 },
 stop(){removeEventListener('deviceorientation',Sense.handler);Sense.on=false;Sense.att=null}
};
const Cam={
 stream:null,lost(){}, /* lost: another app took the camera */
 async start(v){
  try{const s=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});
   if(!v.isConnected){s.getTracks().forEach(t=>t.stop());return false}
   Cam.stop();Cam.stream=s;s.getTracks().forEach(t=>t.addEventListener('ended',()=>{if(Cam.stream===s)Cam.lost()}));v.srcObject=s;await v.play();return true}catch{return false}
 },
 stop(){Cam.stream?.getTracks().forEach(t=>t.stop());Cam.stream=null}
};
/* From standing point 0,0 inside the outline: where the centre of the view meets a wall, and how high. */
function wallHit(r,back,eye){
 const y=Geo.yawOf(back),d=Geo.toFloor(0,y);let best=null;
 r.pts.forEach((a,i)=>{const b=r.pts[(i+1)%r.pts.length],l=Geo.dist(a,b),ux=(b.x-a.x)/l,uz=(b.z-a.z)/l,det=ux*d.z-uz*d.x;if(Math.abs(det)<1e-9)return;const t=(ux*a.z-uz*a.x)/det,g=(d.x*a.z-d.z*a.x)/det;if(t>.05&&g>=0&&g<=l&&(!best||t<best.t))best={t,wall:i,at:g}});
 return best&&{...best,y:eye+best.t*Math.tan(Geo.pitchOf(back)*Geo.RAD)};
}
if(typeof module==='object')module.exports={wallHit};
