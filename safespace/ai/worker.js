'use strict';
/* Names what is in a camera picture, on the phone itself. In: {id,w,h,buf} RGBA. Out: {id,map} with one ADE20K class per cell of a 129 x 129 grid.
   Model: DeepLab v3 MobileNetV2, ADE20K, by Google (Apache 2.0). Nothing here talks to a server other than the app's own files. */
importScripts('tf-core.min.js','tf-converter.min.js','tf-backend-webgl.min.js','tf-backend-wasm.min.js');
const SIZE=513;let net;
async function run(pix,w,h){
 const out=tf.tidy(()=>{const im=tf.slice(tf.cast(tf.browser.fromPixels(new ImageData(pix,w,h)),'float32'),[0,0,0],[h,w,3]);
  return tf.argMax(net.execute(tf.pad(im,[[0,SIZE-h],[0,SIZE-w],[0,0]],127.5)),-1)});
 const d=await out.data();out.dispose();return Uint8Array.from(d);
}
/* A phone's graphics chip can give wrong numbers without any error. A drawn test picture with a known answer catches that. */
const WANT={1:11680,3:4281};
function sample(){const p=new Uint8ClampedArray(SIZE*385*4);for(let y=0;y<SIZE;y++)for(let x=0;x<385;x++){const i=(y*385+x)*4,c=y<130?[235,235,232]:x>230&&x<320&&y<400?[96,62,38]:y<380?[205,196,178]:(x>>5)+(y>>5)&1?[120,84,56]:[104,72,46];p[i]=c[0]-y/20;p[i+1]=c[1]-y/20;p[i+2]=c[2]-y/20;p[i+3]=255}return p}
async function tally(){const m=await run(sample(),385,SIZE),n={};for(const c of m)n[c]=(n[c]||0)+1;return n}
async function start(){
 tf.wasm.setWasmPaths('');
 for(const b of['webgl','wasm'])try{
  if(!await tf.setBackend(b))continue;await tf.ready();net=await tf.loadGraphModel('./model.json');
  const n=await tally();let same=0;for(const c in WANT)same+=Math.min(WANT[c],n[c]||0);if(same<129*129*.85)throw new Error('wrong numbers');
  return postMessage({ready:b});
 }catch(e){net?.dispose();net=null}
 postMessage({failed:true});
}
const up=start();
onmessage=async e=>{await up;if(!net)return;const{id,w,h,buf}=e.data;try{const map=await run(new Uint8ClampedArray(buf),w,h);postMessage({id,map},[map.buffer])}catch{postMessage({failed:true})}};
