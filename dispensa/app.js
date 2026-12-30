{
const A=window.__FBMOCK||window.FBD;
let U=null,H=null,D=null,FR=[],I=[],FA=[],FIN=[],tab="",undo=null,cur=null,tm,off=null,meta={},seen=false;
const $=i=>document.getElementById(i),esc=s=>String(s??"").replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";");
const ls=(k,v)=>{try{if(v===undefined)return localStorage.getItem(k);localStorage.setItem(k,v)}catch(e){}return null};
const norm=s=>String(s).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
const cap=s=>s.charAt(0).toUpperCase()+s.slice(1),num=q=>String(q).replace(".",","),r2=x=>Math.round(x*100)/100;
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
// dove sta un alimento: sportello (d) ed eventuale sottosezione (s). Nei menu a tendina: "idsportello/idsottosezione"
const subs=f=>Object.entries(f&&f.s||{}).map(([id,s])=>({id,...s})).filter(s=>s.n).sort((a,b)=>(a.o||0)-(b.o||0));
const loc=(d,s)=>s?d+"/"+s:d,at=v=>{const[d,s=""]=v.split("/");return{d,s}};
const places=()=>FR.flatMap(f=>[{v:f.id,n:f.n},...subs(f).map(s=>({v:loc(f.id,s.id),n:f.n+" › "+s.n}))]);
const wh=v=>(places().find(p=>p.v===v)||{n:"?"}).n;
const fn=d=>(FR.find(f=>f.id===d)||{n:"?"}).n;
const START="Sportello microonde\nSportello alto centrale\nSportello alto sinistro\nSportello alto destro\nSportello basso spezie e condimenti";
const why=e=>/permission/i.test(e&&e.code||"")?"questo account non fa parte della famiglia":/unavailable|offline|network/i.test((e&&(e.code||e.message))||"")?"manca la connessione":(e&&(e.message||e.code))||"errore";
const NQ="(?:[1-9]\\d*(?:[.,]\\d+)?|0[.,]\\d+)"; // "farina 00", "farina 0" e "farina tipo 2" sono nomi, non quantità
function parse(s){s=s.trim().replace(/\s+/g," ");let m=s.match(new RegExp("^("+NQ+")\\s+(.+)$"));if(m)return{q:+m[1].replace(",","."),n:m[2]};m=s.match(new RegExp("^(.+?)\\s+x?("+NQ+")$","i"));if(m&&!/\btipo$/i.test(m[1]))return{q:+m[2].replace(",","."),n:m[1]};return{q:null,n:s}}
const clean=i=>({d:i.d,s:i.s||"",n:i.n,q:i.q??null});

// ---- schermate prima dell'inventario
function screen(h){$("scr").hidden=!h;$("scr").innerHTML=h||"";$("list").hidden=$("find").hidden=$("dock").hidden=!!h;$("set").hidden=!!h||!D;if(h)$("sum").textContent=""}
const wait=t=>screen("<p style='margin:0'>"+t+"</p>");
function retry(t,e){screen("<h2>"+t+"</h2><p>"+esc(cap(why(e)))+'.</p><button class="go" id="rt">Riprova</button>');$("rt").onclick=()=>location.reload()}
function login(err){screen('<h2>Entra con Google</h2><p>Usa lo stesso account di Menu di casa: ritrovi la tua famiglia e vedete tutti lo stesso inventario.</p><button class="go" id="in">Entra con Google</button>'+(err?'<p class="err" style="margin-top:14px">Non riesco a entrare: '+esc(err)+"</p>":""));
 $("in").onclick=async()=>{try{await A.login()}catch(e){if(!/closed-by-user|cancelled/i.test(e.code||""))login(why(e))}}}
function family(err){screen("<h2>Entra nella tua famiglia</h2><p>L’account "+esc(U.email)+' non è ancora in una famiglia. Scrivi il codice invito che trovi in Menu di casa, nelle Impostazioni.</p><form id="fj"><label>Codice invito<input class="f" id="jc" autocapitalize="characters" autocomplete="off"></label><button class="go">Entra</button></form>'+(err?'<p class="err" style="margin-top:14px">'+esc(err)+"</p>":"")+'<hr><p>Non hai ancora una famiglia? <a href="../">Creala in Menu di casa</a>, poi torna qui.</p><button class="pl" id="so">Usa un altro account</button>');
 $("so").onclick=()=>A.logout();
 $("fj").onsubmit=async e=>{e.preventDefault();const c=$("jc").value.trim().toUpperCase();if(!c)return;try{start(await A.join(U,c))}catch(x){family("Non riesco a entrare: "+why(x))}}}
function first(){screen('<h2>Prepara la dispensa</h2><p>Basta farlo una volta: poi la vede tutta la famiglia. Ci sono già i tuoi sportelli, uno per riga: puoi cambiarli anche dopo.</p><form id="f1"><label>Sportelli<textarea class="f" id="l1" rows="7">'+START+'</textarea></label><p>Se vuoi, scrivi subito anche cosa c’è dentro, dopo i due punti: <b>Sportello microonde: pasta 3, riso</b></p><p class="err" id="e1" hidden></p><button class="go">Crea la dispensa</button></form>');
 $("f1").onsubmit=e=>{e.preventDefault();if(!imports($("l1").value,1)){$("e1").hidden=false;$("e1").textContent="Scrivi almeno uno sportello."}}}

// ---- database
function save(p){A.save(H,p).catch(e=>toast("Non salvato: "+why(e)))}
// m: {id: voce intera, oppure null per toglierla}. Ricorda com'era prima, per "Annulla".
// f: lo stesso per i Finiti. Attenzione: una mappa vuota in save() azzererebbe tutto il campo, quindi si salva solo se c'è qualcosa.
const some=o=>o&&Object.keys(o).length,upd=(m,f)=>{const g=o=>Object.fromEntries(Object.entries(o).map(([k,v])=>[k,v||A.del()])),p={};if(some(m))p.items=g(m);if(some(f))p.fin=g(f);return p};
function put(m,msg,add,f={},more){const was=(o,L,c)=>Object.fromEntries(Object.keys(o).map(k=>{const x=L.find(i=>i.id===k);return[k,x?c(x):null]}));
 const p=upd(m,f);if(add)p.names=A.add(...add);if(!some(p))return;Object.assign(p,more);undo=[was(m,I,clean),was(f,FA,cfin)];save(p);toast(msg,1)}
// ---- finiti: FA tutti, FIN quelli da mostrare (non quelli che ci sono ancora da un'altra parte)
const cfin=x=>({d:x.d,s:x.s||"",n:x.n,c:!!x.c,t:x.t||0}),same=(L,n)=>L.filter(i=>norm(i.n)===norm(n)),nofin=n=>Object.fromEntries(same(FA,n).map(x=>[x.id,null]));
function finish(x,n=x.n){const y=same(I,n).find(i=>i.id!==x.id);
 if(y)put({[x.id]:null},cap(n)+": qui è finito, ma c’è ancora in "+wh(loc(y.d,y.s)));
 else put({[x.id]:null},cap(n)+": finito, lo trovi in Finiti",null,{...nofin(n),[x.id]:{d:x.d,s:x.s||"",n,c:x.q!=null,t:Date.now()}})}
const home=x=>{const f=FR.find(f=>f.id===x.d)||FR[0];return{d:f.id,s:f.id===x.d&&subs(f).some(s=>s.id===x.s)?x.s:""}};
const frow1=x=>{const h=home(x),e=esc(x.n),k=esc(x.id),g=x.t?new Date(x.t).toLocaleDateString("it-IT",{day:"numeric",month:"long"}):"";
 return `<div class="it"><div class="nm fi">${esc(cap(x.n))}<small>${g?"finito il "+g+" · ":""}${esc(wh(loc(h.d,h.s)))}</small></div><button class="ok" data-a="back" data-i="${k}" aria-label="Ricomprato: ${e}">Ricomprato</button><button class="mb" data-a="drop" data-i="${k}" aria-label="Togli dai Finiti: ${e}" title="Non serve più"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>`};
function start(h){H=h;ls("dispensa.hid."+U.uid,h);if(off)off();seen=false;wait("Leggo l’inventario…");
 off=A.listen(h,(d,m)=>{meta=m;
  if(!d&&m.cache){if(!seen)wait(navigator.onLine===false?"Manca la connessione. La prima volta serve per scaricare l’inventario.":"Leggo l’inventario…");return}
  D=d;if(!d||!d.fr||!Object.keys(d.fr).length){seen=false;D=null;if(!$("f1"))first();return}
  FR=Object.entries(d.fr).map(([id,f])=>({id,...f})).filter(f=>f.n).sort((a,b)=>(a.o||0)-(b.o||0));
  I=Object.entries(d.items||{}).map(([id,i])=>({id,...i,s:subs(FR.find(f=>f.id===i.d)).some(s=>s.id===i.s)?i.s:""})).filter(i=>i.n&&i.d).sort((a,b)=>a.n.localeCompare(b.n,"it")||(a.id<b.id?-1:1));
  FA=Object.entries(d.fin||{}).map(([id,x])=>({id,...x})).filter(x=>x.n);FIN=FA.filter(x=>!same(I,x.n).length).sort((a,b)=>(b.t||0)-(a.t||0));
  const okt=t=>t==="fin"||FR.some(f=>f.id===t);if(!okt(tab)){const l=ls("dispensa.tab");tab=okt(l)?l:FR[0].id}
  opts();if(!seen){seen=true;screen("");prev();menuNames();draw();show()}else draw()},
 e=>{D=null;ls("dispensa.hid."+U.uid,"");retry("Non riesco ad aprire l’inventario",e)})}
async function user(u){U=u;if(off){off();off=null}H=D=null;mean=null;for(const g of ["cfg","dlg","mv","sub","scan"])if($(g).open)$(g).close();if(!u)return login();
 const k=ls("dispensa.hid."+u.uid);if(k)start(k);else wait("Cerco la tua famiglia…");
 try{const p=await A.get("users/"+u.uid);if(U!==u)return;if(p&&p.hid){if(p.hid!==H)start(p.hid)}else if(!k)family()}
 catch(e){if(!k&&U===u)retry("Non trovo la tua famiglia",e)}}

// ---- elenco
function opts(){const h=places().map(p=>`<option value="${esc(p.v)}">${esc(p.n)}</option>`).join("");if(h===opts.h)return;const one=!opts.h;opts.h=h;
 for(const s of [$("d"),$("ed"),$("pd")]){const v=s.value;s.innerHTML=h;if(v)s.value=v;if(!s.value)s.selectedIndex=0}
 if(one&&tab!=="fin")$("d").value=tab}
// Suggerisce anche i nomi degli ingredienti di Menu di casa: con gli stessi nomi la Spesa riconosce cosa c'è già. Solo lettura.
let MN=[];
async function menuNames(){const h=H,out=new Set();try{for(let i=0;i<20;i++){const x=await A.get("households/"+h+"/tabs/app~Ingredienti~"+i);if(!x)break;for(const r of JSON.parse(x.rows||"[]"))if(r[1]&&r[1]!=="Ingrediente"&&!/^(Frutta e verdura|Carne|Surgelati)/.test(r[4]||""))out.add(String(r[1]).trim())}}catch(e){}if(H===h){MN=[...out];names()}}
function names(){if(!D)return;const m=new Map();for(const n of [...I.map(i=>i.n),...(D.names||[]),...MN])if(!m.has(norm(n)))m.set(norm(n),n);$("names").innerHTML=[...m.values()].map(n=>`<option value="${esc(n)}">`).join("")}
function row(i,w){const e=esc(i.n),k=esc(i.id);
 return `<div class="it"><button class="nm" data-a="edit" data-i="${k}">${esc(cap(i.n))}${w?`<small>${esc(wh(loc(i.d,i.s)))}</small>`:""}</button><button class="mb" data-a="move" data-i="${k}" aria-label="Sposta: ${e}" title="Sposta"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4"/></svg></button><div class="st"><button data-a="dec" data-i="${k}" aria-label="Togli: ${e}">−</button><b>${i.q==null?"c’è":esc(num(i.q))}</b><button data-a="inc" data-i="${k}" aria-label="Aggiungi uno: ${e}">+</button></div></div>`}
function draw(){if(!seen)return;
 const q=norm($("q").value),F=document.activeElement,fk=F&&F.dataset&&(F.dataset.i||F.dataset.d)?[F.dataset.a,F.dataset.i||F.dataset.d]:null;
 const net=navigator.onLine===false?"Senza rete: le modifiche partono appena torna":meta.pending?"Salvo…":"";
 $("sum").textContent=net||I.length+(I.length===1?" alimento":" alimenti")+(FIN.length?" · "+FIN.length+(FIN.length===1?" finito":" finiti"):", condivisi con la famiglia");
 $("tabs").innerHTML=`<button data-t="fin" aria-pressed="${!q&&tab==="fin"}">Finiti${FIN.length?` <b class="nb">${FIN.length}</b>`:""}</button>`+FR.map(f=>`<button data-t="${esc(f.id)}" aria-pressed="${!q&&tab===f.id}">${esc(short(f.n))}</button>`).join("");
 let h;
 if(q){const L=I.filter(i=>q.split(/\s+/).every(w=>norm(i.n).includes(w)));h=`<section class="dr">${(L.map(i=>row(i,1)).join("")+FIN.filter(i=>q.split(/\s+/).every(w=>norm(i.n).includes(w))).map(frow1).join(""))||'<p class="no">In dispensa non c’è.</p>'}</section>`}
 else if(tab==="fin")h=`<section class="dr"><h2><span>Finiti${FIN.length?"":" <em>niente da ricomprare</em>"}</span></h2>${FIN.map(frow1).join("")||'<p class="no">Quando un alimento arriva a zero lo trovi qui.</p>'}</section>`;
 else{const f=FR.find(f=>f.id===tab),card=(s,t)=>{const L=I.filter(i=>i.d===tab&&i.s===s),e=esc(t),em=L.length?"":" <em>vuoto</em>",k=esc(loc(tab,s));
  return `<section class="dr"><h2>${s?`<button class="sb" data-a="sub" data-d="${k}" aria-label="Modifica la sottosezione ${e}">${e}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4"/></svg>${em}</button>`:`<span>${e}${em}</span>`}<button data-a="here" data-d="${k}" aria-label="Aggiungi in ${e}">Aggiungi qui</button></h2>${L.map(i=>row(i)).join("")}</section>`};
  h=card("",f.n)+subs(f).map(s=>card(s.id,s.n)).join("")+'<button class="ns" data-a="newsub">Nuova sottosezione</button>'}
 $("list").innerHTML=h;names();
 if(fk){const b=[...document.querySelectorAll("#list [data-a]")].find(e=>e.dataset.a===fk[0]&&(e.dataset.i||e.dataset.d)===fk[1]);if(b)b.focus({preventScroll:true})}}
// nelle linguette in alto "Sportello" è sottinteso
const short=n=>cap(n.replace(/^sportello\s+(?=\S)/i,""));
const go=t=>{tab=t;ls("dispensa.tab",t);$("q").value=""};
const show=()=>{const b=$("tabs").querySelector("[aria-pressed=true]");if(b)$("tabs").scrollLeft=b.offsetLeft-$("tabs").offsetLeft-16};
$("tabs").onclick=e=>{const b=e.target.closest("button");if(!b)return;go(b.dataset.t);if(tab!=="fin")$("d").value=tab;draw();show()};
function toast(t,u){$("tt").textContent=t;$("undo").hidden=!u;$("toast").hidden=false;clearTimeout(tm);tm=setTimeout(()=>$("toast").hidden=true,7000)}
function prev(){const p=parse($("n").value);$("prev").textContent=p.n?(p.q==null?"Senza quantità: ":num(p.q)+" × ")+p.n:"Scrivi nome e quantità, poi scegli lo sportello"}
$("q").oninput=draw;$("n").oninput=prev;
// aggiunge un alimento, sommando se in quel posto c'è già
function insert(n,q,d,s,more){const x=I.find(i=>i.d===d&&i.s===s&&norm(i.n)===norm(n));go(d);
 put(x?{[x.id]:{...clean(x),q:q==null?x.q??null:r2((x.q||0)+q)}}:{[uid()]:{d,s,n,q}},cap(n)+": "+wh(loc(d,s)),[n],nofin(n),more)}
$("fadd").onsubmit=e=>{e.preventDefault();const p=parse($("n").value),{d,s}=at($("d").value);if(!p.n){$("n").focus();return}
 insert(p.n,p.q,d,s);
 $("n").value="";prev();draw();show();$("n").focus()};
$("list").onclick=e=>{const b=e.target.closest("button");if(!b)return;const a=b.dataset.a;
 if(a==="newsub"||a==="sub"){openSub(b.dataset.d);return}
 if(a==="here"){$("d").value=b.dataset.d;$("n").focus();return}
 if(a==="back"||a==="drop"){const x=FA.find(i=>i.id===b.dataset.i);if(!x)return;const h=home(x);
  if(a==="drop")put({},cap(x.n)+": tolto dai Finiti",null,{[x.id]:null});else put({[uid()]:{...h,n:x.n,q:x.c?1:null}},cap(x.n)+": di nuovo in "+wh(loc(h.d,h.s)),null,nofin(x.n));return}
 const x=I.find(i=>i.id===b.dataset.i);if(!x)return;
 if(a==="inc"){$("toast").hidden=true;save({items:{[x.id]:{q:x.q==null?1:A.inc(1)}}})}
 if(a==="dec"){if(x.q==null||x.q<=1)finish(x);else{$("toast").hidden=true;save({items:{[x.id]:{q:A.inc(-1)}}})}}
 if(a==="move"){cur=x.id;$("mh").textContent="Sposta "+x.n;$("mql").hidden=!(x.q>1);$("mq").value=x.q>1?num(x.q):"";$("me").hidden=true;
  $("ml").innerHTML='<div class="mg">'+places().map(p=>{const q=p.v===loc(x.d,x.s);return `<button type="button" data-d="${esc(p.v)}"${q?" disabled":""}>${esc(p.n)}${q?" (è qui)":""}</button>`}).join("")+"</div>";$("mv").showModal();$("mv").scrollTop=0}
 if(a==="edit"){cur=x.id;$("en").value=x.n;$("eq").value=x.q==null?"":num(x.q);$("ed").value=loc(x.d,x.s);$("dlg").showModal()}};
$("fed").onsubmit=e=>{e.preventDefault();const n=$("en").value.trim(),r=$("eq").value.trim().replace(",","."),q=r===""?null:+r;if(!n)return;if(q!==null&&!(q>=0)){$("eq").focus();return}
 $("dlg").close();if(!I.some(i=>i.id===cur)){toast("Questa voce è stata appena tolta da un altro dispositivo");return}
 if(q===0)finish(I.find(i=>i.id===cur),n);else{const o=I.find(i=>i.id===cur).n,c=o!==n&&same(I,o).length<2?Object.keys(D.codes||{}).filter(k=>norm(D.codes[k].n)===norm(o)):[];
  put({[cur]:{n,q,...at($("ed").value)}},"Salvato",[n],{},c.length?{codes:Object.fromEntries(c.map(k=>[k,{n}]))}:null)}};
// Sposta tutta la voce o solo una parte; se nello sportello di arrivo c'è già lo stesso alimento, somma le quantità.
$("ml").onclick=e=>{const b=e.target.closest("button");if(!b)return;const{d,s}=at(b.dataset.d),x=I.find(i=>i.id===cur);
 if(!x){$("mv").close();toast("Questa voce è stata appena tolta da un altro dispositivo");return}
 let q=x.q;if(x.q>1){q=+$("mq").value.trim().replace(",",".");if(!(q>0&&q<=x.q)){$("me").hidden=false;$("me").textContent="Scrivi un numero da 1 a "+num(x.q)+".";$("mv").scrollTop=0;return}}
 const y=I.find(i=>i.d===d&&i.s===s&&i.id!==x.id&&norm(i.n)===norm(x.n)),part=x.q>1&&q<x.q,m={};
 if(y){m[y.id]={...clean(y),q:y.q==null&&q==null?null:r2((y.q||0)+(q||0))};m[x.id]=part?{...clean(x),q:r2(x.q-q)}:null}
 else if(part){m[x.id]={...clean(x),q:r2(x.q-q)};m[uid()]={...clean(x),d,s,q}}
 else m[x.id]={...clean(x),d,s};
 $("mv").close();put(m,(q>1||part?num(q)+" × ":"")+cap(x.n)+": "+wh(loc(d,s)))};
$("mx").onclick=()=>$("mv").close();
$("no").onclick=()=>$("dlg").close();
$("del").onclick=()=>{$("dlg").close();if(I.some(i=>i.id===cur))put({[cur]:null},"Eliminato")};
$("undo").onclick=()=>{if(!undo)return;const o=undo;undo=null;$("toast").hidden=true;save(upd(...o))};

// ---- codici a barre
// EAN-13, EAN-8 e UPC-A (12 cifre, diventa EAN-13) con cifra di controllo giusta; altrimenti ""
const gtin=c=>{c=String(c||"").replace(/\D/g,"");if(c.length===12)c="0"+c;if(c.length!==8&&c.length!==13)return"";return[...c].reverse().reduce((t,x,i)=>t+x*(i%2?3:1),0)%10?"":c};
const interno=c=>c.length===13&&/^0?2/.test(c); // etichette stampate dal negozio (peso o prezzo dentro il codice)
let run=0,cam=null,rd=null,code="",mean=null;
const msg=t=>{$("sm").textContent=t};
// lettore del telefono se c'è (Android), altrimenti il nostro (iPhone)
function reader(){return rd=rd||(async()=>{try{if("BarcodeDetector"in window&&(await BarcodeDetector.getSupportedFormats()).includes("ean_13")){const b=new BarcodeDetector({formats:["ean_13","ean_8","upc_a"]});return async v=>{const r=await b.detect(v);return r[0]&&r[0].rawValue}}}catch(e){}
  if(!window.CODICI)await new Promise((ok,no)=>{const s=document.createElement("script");s.src="codici.js?v=5";s.onload=ok;s.onerror=()=>{s.remove();no({code:"network"})};document.head.append(s)});
  const c=document.createElement("canvas"),g=c.getContext("2d",{willReadFrequently:true});
  return async v=>{const w=v.videoWidth||v.width,h=v.videoHeight||v.height;if(!w)return null;const k=Math.min(1,1600/Math.max(w,h));c.width=w*k;c.height=h*k;g.drawImage(v,0,0,c.width,c.height);return window.CODICI.read(g.getImageData(0,0,c.width,c.height))}})().catch(e=>{rd=null;throw e})}
function camOff(){run++;if(cam)cam.getTracks().forEach(t=>t.stop());cam=null;$("vid").srcObject=null;$("vb").hidden=true}
async function camOn(t){camOff();const me=run;$("sv").hidden=false;$("sp").hidden=true;$("ph").hidden=true;$("sc").value="";$("sh2").textContent="Scansiona il codice a barre";msg(t||"Apro la fotocamera…");
 try{if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia)throw{name:"NotFoundError"};
  const s=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:"environment"},width:{ideal:1280},height:{ideal:720}}});if(me!==run){s.getTracks().forEach(t=>t.stop());return}
  cam=s;$("vid").srcObject=s;$("vb").hidden=false;$("vid").play().catch(()=>{});
  const tr=s.getVideoTracks()[0],cp=tr.getCapabilities?tr.getCapabilities():{};$("tl").hidden=!cp.torch;$("tl").setAttribute("aria-pressed","false");
  const read=await reader(),t0=Date.now();if(me!==run)return;msg((t?t+" ":"")+"Inquadra il codice da circa 15 cm.");let last="";
  while(me===run){let c="";try{c=gtin(await read($("vid")))}catch(e){}if(me!==run)return;if(t&&c===code&&Date.now()-t0<3000)c="";/* il prodotto appena aggiunto è ancora davanti */if(c&&c===last){found(c);return}if(c)last=c;await new Promise(r=>setTimeout(r,c?30:120))}}
 catch(e){if(me!==run)return;camOff();$("ph").hidden=false;msg((t?t+" ":"")+(e&&e.name==="NotAllowedError"?"La fotocamera è bloccata per questo sito: consentila nelle impostazioni del browser, oppure scatta una foto o scrivi le cifre.":e&&e.code==="network"?"Manca la connessione per caricare il lettore: scrivi le cifre.":"Non riesco ad aprire la fotocamera: scatta una foto o scrivi le cifre."))}}
$("tl").onclick=async()=>{const on=$("tl").getAttribute("aria-pressed")!=="true";try{await cam.getVideoTracks()[0].applyConstraints({advanced:[{torch:on}]});$("tl").setAttribute("aria-pressed",on)}catch(e){}};
$("pf").onchange=async e=>{const f=e.target.files[0];e.target.value="";if(!f)return;msg("Leggo la foto…");let c="";try{c=gtin(await(await reader())(await createImageBitmap(f)))}catch(x){}if(!$("scan").open)return;c?found(c):msg("Non leggo il codice in questa foto: riprova più da vicino e con più luce, oppure scrivi le cifre.")};
$("fc").onsubmit=e=>{e.preventDefault();const c=gtin($("sc").value);c?found(c):msg("Controlla le cifre: sono 13, oppure 8, sotto le barre.")};
// codici già salvati con gli alimenti di Menu di casa (solo lettura)
function menuCodes(){const h=H;return mean=mean||(async()=>{const o={};for(let i=0;i<20;i++){const x=await A.get("households/"+h+"/tabs/app~Alimenti~"+i);if(!x)break;for(const r of JSON.parse(x.rows||"[]")){const c=gtin(r[21]);if(c&&r[0])o[c]=String(r[0]).trim()}}return o})().catch(()=>{mean=null;return{}})}
async function off1(c){const ac=new AbortController(),t=setTimeout(()=>ac.abort(),12000);
 try{const r=await fetch("https://world.openfoodfacts.org/api/v2/product/"+c+".json?fields=product_name,product_name_it,generic_name_it,brands,quantity",{signal:ac.signal});if(r.status===404)return null;if(!r.ok)throw 0;const p=(await r.json()).product;if(!p)return null;
  let n=String(p.product_name_it||p.product_name||p.generic_name_it||"").replace(/\s+/g," ").trim();if(n&&n===n.toUpperCase())n=cap(n.toLowerCase());return{n,b:String(p.brands||"").split(",")[0].trim(),q:String(p.quantity||"").trim()}}finally{clearTimeout(t)}}
let typed=false;
function place(n){const x=same(I,n)[0],f=same(FA,n)[0];if(x)$("pd").value=loc(x.d,x.s);else if(f){const h=home(f);$("pd").value=loc(h.d,h.s)}}
function have(){const L=same(I,$("pn").value.trim());$("ph2").textContent=L.length?"Ne hai già: "+L.map(i=>(i.q==null?"":num(i.q)+" in ")+wh(loc(i.d,i.s))).join(", "):""}
function fill(n,info){if(n&&!typed){$("pn").value=n;place(n)}$("pi").textContent=info;have()}
async function found(c){camOff();const me=run;code=c;typed=false;try{navigator.vibrate&&navigator.vibrate(60)}catch(e){}
 $("sv").hidden=true;$("sp").hidden=false;$("sh2").textContent="Aggiungi alla dispensa";msg("Codice "+c);$("pn").value="";$("pq").value="1";$("pd").value=$("d").value;$("ph2").textContent="";
 const k=(D&&D.codes||{})[c];if(k&&k.n)return fill(k.n,"");
 if(interno(c)){fill("","È un’etichetta stampata dal negozio: scrivi tu il nome.");$("pn").focus();return}
 $("pi").textContent="Cerco il prodotto…";
 const m=(await menuCodes())[c];if(me!==run)return;if(m)return fill(m,"Trovato tra gli alimenti di Menu di casa.");
 let p=null,bad=false;try{p=await off1(c)}catch(e){bad=true}if(me!==run)return;
 if(p&&(p.n||p.b))fill(p.n,"Sull’etichetta: "+[p.n,p.b,p.q].filter(Boolean).join(", ")+". Puoi accorciare il nome: la prossima volta uso il tuo.");
 else{fill("",(bad?"Non riesco a cercare il prodotto adesso.":"Prodotto non trovato.")+" Scrivi il nome: la prossima volta lo riconosco.");if(!typed)$("pn").focus()}}
$("pn").oninput=()=>{typed=true;have()};
$("fp").onsubmit=e=>{e.preventDefault();const n=$("pn").value.trim(),r=$("pq").value.trim().replace(",","."),q=r===""?null:+r;if(!n)return;if(q!==null&&!(q>0)){$("pq").focus();return}
 const{d,s}=at($("pd").value);if(!FR.some(f=>f.id===d))return;const more=e.submitter&&e.submitter.id==="pa";
 insert(n,q,d,s,interno(code)?null:{codes:{[code]:{n}}});$("d").value=loc(d,s);draw();show();
 if(more)camOn("Aggiunto: "+(q==null?"":num(q)+" × ")+n+".");else $("scan").close()};
$("sb").onclick=()=>{$("scan").showModal();camOn();menuCodes()};
$("pr").onclick=()=>camOn();$("sx2").onclick=()=>$("scan").close();$("scan").addEventListener("close",camOff);
document.addEventListener("visibilitychange",()=>{if(!$("scan").open||$("sv").hidden)return;if(document.hidden)camOff();else if(!cam&&$("ph").hidden)camOn()});

// ---- sottosezioni
let cs=null;
function openSub(v){const f=FR.find(f=>f.id===(v?at(v).d:tab)),s=v&&subs(f).find(s=>s.id===at(v).s);if(!f||(v&&!s))return;cs={f:f.id,s:s?s.id:""};
 $("sh").textContent=s?"Modifica sottosezione":"Nuova sottosezione";$("sw").textContent="In "+f.n;$("sn").value=s?s.n:"";$("se").hidden=true;$("sd").hidden=$("si").hidden=!s;$("sub").showModal();$("sn").focus()}
$("fs").onsubmit=e=>{e.preventDefault();const n=$("sn").value.trim(),f=FR.find(f=>f.id===cs.f);if(!n)return;if(!f){$("sub").close();return}
 const L=subs(f);if(L.some(s=>s.id!==cs.s&&norm(s.n)===norm(n))){$("se").hidden=false;$("se").textContent="In questo sportello c’è già una sottosezione con questo nome.";return}
 const id=cs.s||uid(),o=cs.s?(L.find(s=>s.id===cs.s)||{o:0}).o||0:Math.max(-1,...L.map(s=>s.o||0))+1;$("sub").close();save({fr:{[f.id]:{s:{[id]:{n,o}}}}});
 if(!cs.s)$("d").value=loc(f.id,id);toast(cs.s?"Salvato":n+": sottosezione creata")};
$("sx").onclick=()=>$("sub").close();
$("sd").onclick=()=>{const L=I.filter(i=>i.d===cs.f&&i.s===cs.s),p={fr:{[cs.f]:{s:{[cs.s]:A.del()}}}};if(L.length)p.items=Object.fromEntries(L.map(i=>[i.id,{s:""}]));$("sub").close();save(p);toast("Sottosezione tolta")};

// ---- elenco in testo: copia di sicurezza e importazione
const text=()=>places().map(p=>p.n.replace(" › "," > ")+": "+(I.filter(i=>loc(i.d,i.s)===p.v).map(i=>i.n.replace(/, /g," ")+(i.q==null?"":" "+num(i.q))).join(", ")||"vuoto")).join("\n");
// una riga per sportello: "Nome: pasta 3, riso", oppure "Nome > Sottosezione: pasta 1". nuovi=1: anche le righe senza due punti creano uno sportello
function imports(s,nuovi){const fr={},items={},nn=[],t0=Date.now().toString(36),all=FR.map(x=>({...x,s:{...x.s}}));let k=0,ok=0;
 for(const l of s.split(/\r?\n/)){const c=l.indexOf(":"),[n,...r]=(c<0?l:l.slice(0,c)).split(/\s+[>›]\s+/).map(x=>x.trim()),sn=r.join(" ");if(!n||(c<0&&!nuovi))continue;ok=1;
  let f=all.find(x=>norm(x.n)===norm(n));if(!f){f={id:uid(),n,o:all.length,s:{}};all.push(f);fr[f.id]={n,o:f.o}}
  let g="";if(sn){const y=subs(f).find(x=>norm(x.n)===norm(sn));if(y)g=y.id;else{g=uid();f.s[g]={n:sn,o:subs(f).length};fr[f.id]={...fr[f.id],s:{...(fr[f.id]||{}).s,[g]:f.s[g]}}}}
  for(let v of c<0?[]:l.slice(c+1).split(/,\s+/)){const p=parse(v);if(!p.n||norm(p.n)==="vuoto")continue;const has=i=>i.d===f.id&&i.s===g&&norm(i.n)===norm(p.n);if(I.some(has)||Object.values(items).some(has))continue;
   items[t0+String(k++).padStart(3,"0")+Math.random().toString(36).slice(2,5)]={d:f.id,s:g,n:p.n,q:p.q};nn.push(p.n)}}
 if(!ok)return null;const p={};if(Object.keys(fr).length)p.fr=fr;if(k){p.items=items;p.names=A.add(...nn)}if(p.fr||k)save(p);return{n:k}}
$("copy").onclick=async()=>{try{await navigator.clipboard.writeText(text());$("im").textContent="Elenco copiato"}catch(e){$("imp").value=text();$("im").textContent="Copia il testo dal riquadro qui sopra"}};
$("ib").onclick=()=>{const r=imports($("imp").value);$("im").textContent=!r?"Non trovo sportelli in questo testo. Scrivi per esempio: Sportello microonde: pasta 3, riso":r.n?r.n+(r.n===1?" voce aggiunta":" voci aggiunte"):"Le voci ci sono già tutte";if(r)$("imp").value=""};

// ---- impostazioni
const frow=f=>`<div class="fr" data-f="${esc(f.id)}"><input class="f" value="${esc(f.n)}" aria-label="Nome dello sportello" placeholder="Nome" required>${I.some(i=>i.d===f.id)?"":'<button type="button">Togli questo sportello</button>'}</div>`;
$("set").onclick=async()=>{$("frs").innerHTML=FR.map(frow).join("");$("fe").hidden=true;$("im").textContent="";$("who").textContent="Sei entrato con "+U.email;$("fam").innerHTML="<p>Leggo…</p>";$("cfg").showModal();
 try{const[h,m]=await Promise.all([A.get("households/"+H),A.members(H)]);$("fam").innerHTML="<p>"+esc(h&&h.nome||"")+": "+esc(m.map(x=>x.nome||x.email).join(", "))+"</p>"+(h&&h.code?'<p>Codice per far entrare un’altra persona:<br><span id="code">'+esc(h.code)+"</span></p>":"")}catch(e){$("fam").innerHTML="<p>Non riesco a leggere la famiglia: "+esc(why(e))+"</p>"}};
$("cx").onclick=()=>$("cfg").close();$("out").onclick=()=>A.logout();
$("nf").onclick=()=>{$("frs").insertAdjacentHTML("beforeend",frow({id:uid(),n:""}));$("frs").lastElementChild.querySelector("input").focus()};
$("frs").onclick=e=>{const b=e.target.closest("button");if(b)b.parentNode.remove()};
$("ffr").onsubmit=e=>{e.preventDefault();const p={},bad=t=>{$("fe").hidden=false;$("fe").textContent=t},R=[...$("frs").children];if(!R.length)return bad("Serve almeno uno sportello.");
 for(const[o,r]of R.entries()){const n=r.querySelector("input").value.trim();if(!n)return bad("Manca il nome di uno sportello.");p[r.dataset.f]={n,o}}
 FR.forEach(f=>{if(!p[f.id]&&!I.some(i=>i.d===f.id))p[f.id]=A.del()});save({fr:p});$("cfg").close();toast("Salvato")};
addEventListener("online",draw);addEventListener("offline",draw);
wait("Apro…");
if(A)A.onUser(user);else screen("<h2>L’app non si è caricata</h2><p>Controlla la connessione e riapri.</p>");
if("serviceWorker"in navigator&&location.protocol==="https:")navigator.serviceWorker.register("sw.js").catch(()=>{});
}
