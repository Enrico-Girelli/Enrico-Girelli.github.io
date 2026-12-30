// Lettore di codici a barre: usa quello del telefono se c'è (Android), altrimenti zxing.js, scaricato solo quando serve.
window.SCAN=(()=>{
let stream=null,run=0,lib=null,det;
const F=["ean_13","ean_8","upc_a","upc_e"];
// solo codici con la cifra di controllo giusta: evita le letture sbagliate
function good(c){c=String(c||"").replace(/\D/g,"");if(![8,12,13].includes(c.length))return null;
 const s=[...c].reverse().reduce((a,x,i)=>a+x*(i%2?3:1),0);if(s%10)return null;return c.length===12?"0"+c:c}
async function native(){if(det!==undefined)return det;det=null;try{if("BarcodeDetector"in window){const f=await BarcodeDetector.getSupportedFormats();if(f.includes("ean_13"))det=new BarcodeDetector({formats:F.filter(x=>f.includes(x))})}}catch(e){}return det}
function zx(){if(!lib)lib=new Promise((ok,no)=>{const s=document.createElement("script");s.src="zxing.js?v=1";s.onload=()=>{const Z=window.ZXing,r=new Z.MultiFormatReader(),B=Z.BarcodeFormat;
  r.setHints(new Map([[Z.DecodeHintType.POSSIBLE_FORMATS,[B.EAN_13,B.EAN_8,B.UPC_A,B.UPC_E]],[Z.DecodeHintType.TRY_HARDER,true]]));
  ok(c=>{try{return r.decodeWithState(new Z.BinaryBitmap(new Z.HybridBinarizer(new Z.HTMLCanvasElementLuminanceSource(c)))).getText()}catch(e){return null}finally{r.reset()}})};
  s.onerror=()=>{lib=null;no(new Error("lettore non caricato: manca la connessione"))};document.head.appendChild(s)});return lib}
async function read(c){const d=await native();if(d){try{for(const r of await d.detect(c)){const g=good(r.rawValue);if(g)return g}}catch(e){}return null}return good((await zx())(c))}
function shot(src,w,h,sx,sy,sw,sh,rot){const c=document.createElement("canvas");c.width=rot?h:w;c.height=rot?w:h;const x=c.getContext("2d",{willReadFrequently:true});if(rot){x.translate(h,0);x.rotate(Math.PI/2)}x.drawImage(src,sx,sy,sw,sh,0,0,w,h);return c}
function stop(){run++;if(stream)stream.getTracks().forEach(t=>t.stop());stream=null}
return{good,stop,
 // accende la fotocamera e chiama found(codice) una volta sola
 async start(video,found,fail){stop();const me=run;
  if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia)throw new Error("questo browser non apre la fotocamera");
  const s=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:"environment",width:{ideal:1280},height:{ideal:720}}});
  if(me!==run){s.getTracks().forEach(t=>t.stop());return false}
  stream=s;video.srcObject=s;await video.play().catch(()=>{});
  (async()=>{while(me===run){if(video.videoWidth){const W=video.videoWidth,H=video.videoHeight,w=Math.min(W,1000),k=w/W;let c=null;
    try{c=await read(shot(video,w,Math.round(H*.6*k),0,H*.2,W,H*.6))}catch(e){if(me===run)fail(e);return}
    if(me!==run)return;if(c){stop();try{navigator.vibrate&&navigator.vibrate(60)}catch(e){}return found(c)}}
   await new Promise(r=>setTimeout(r,120))}})();
  const t=s.getVideoTracks()[0];return{light:!!(t.getCapabilities&&t.getCapabilities().torch)}},
 async light(on){const t=stream&&stream.getVideoTracks()[0];if(t)await t.applyConstraints({advanced:[{torch:on}]})},
 async photo(file){const u=URL.createObjectURL(file);try{const i=new Image();i.src=u;await i.decode();
   for(const m of[1600,900])for(const rot of[0,1]){const k=Math.min(1,m/Math.max(i.naturalWidth,i.naturalHeight)),w=Math.round(i.naturalWidth*k),h=Math.round(i.naturalHeight*k);const c=await read(shot(i,w,h,0,0,i.naturalWidth,i.naturalHeight,rot));if(c)return c}
   return null}finally{URL.revokeObjectURL(u)}}};
})();
