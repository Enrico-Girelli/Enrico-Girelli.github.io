{
const A=window.__FBMOCK||window.FBF;
let U=null,H=null,D=null,FR=[],I=[],tab="",undo=null,cur=null,tm,off=null,meta={},seen=false;
const $=i=>document.getElementById(i),esc=s=>String(s??"").replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";");
const ls=(k,v)=>{try{if(v===undefined)return localStorage.getItem(k);localStorage.setItem(k,v)}catch(e){}return null};
const norm=s=>String(s).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
const cap=s=>s.charAt(0).toUpperCase()+s.slice(1),num=q=>String(q).replace(".",","),r2=x=>Math.round(x*100)/100;
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const fid=d=>d.slice(0,d.lastIndexOf("-")),nd=d=>+d.slice(d.lastIndexOf("-")+1),dn=d=>"Cassetto "+nd(d),fn=d=>(FR.find(f=>f.id===fid(d))||{n:"?"}).n;
const drawers=f=>Array.from({length:f.c},(_,i)=>f.id+"-"+(i+1));
const today=()=>{const a=new Date();return a.getFullYear()+"-"+String(a.getMonth()+1).padStart(2,"0")+"-"+String(a.getDate()).padStart(2,"0")};
const day=t=>t.split("-").reverse().join("/");
const why=e=>/permission/i.test(e&&e.code||"")?"questo account non fa parte della famiglia":/unavailable|offline|network/i.test((e&&(e.code||e.message))||"")?"manca la connessione":(e&&(e.message||e.code))||"errore";
function parse(s){s=s.trim().replace(/\s+/g," ");let m=s.match(/^(\d+(?:[.,]\d+)?)\s+(.+)$/);if(m)return{q:+m[1].replace(",","."),n:m[2]};m=s.match(/^(.+?)\s+x?(\d+(?:[.,]\d+)?)$/i);if(m)return{q:+m[2].replace(",","."),n:m[1]};return{q:null,n:s}}
const clean=i=>({d:i.d,n:i.n,q:i.q??null,t:i.t||""});

// ---- schermate prima dell'inventario
function screen(h){$("scr").hidden=!h;$("scr").innerHTML=h||"";$("list").hidden=$("find").hidden=$("dock").hidden=!!h;$("set").hidden=!!h||!D;if(h)$("sum").textContent=""}
const wait=t=>screen("<p style='margin:0'>"+t+"</p>");
function retry(t,e){screen("<h2>"+t+"</h2><p>"+esc(cap(why(e)))+'.</p><button class="go" id="rt">Riprova</button>');$("rt").onclick=()=>location.reload()}
function login(err){screen('<h2>Entra con Google</h2><p>Usa lo stesso account di Menu di casa: ritrovi la tua famiglia e vedete tutti lo stesso inventario.</p><button class="go" id="in">Entra con Google</button>'+(err?'<p class="err" style="margin-top:14px">Non riesco a entrare: '+esc(err)+"</p>":""));
 $("in").onclick=async()=>{try{await A.login()}catch(e){if(!/closed-by-user|cancelled/i.test(e.code||""))login(why(e))}}}
function family(err){screen("<h2>Entra nella tua famiglia</h2><p>L’account "+esc(U.email)+' non è ancora in una famiglia. Scrivi il codice invito che trovi in Menu di casa, nelle Impostazioni.</p><form id="fj"><label>Codice invito<input class="f" id="jc" autocapitalize="characters" autocomplete="off"></label><button class="go">Entra</button></form>'+(err?'<p class="err" style="margin-top:14px">'+esc(err)+"</p>":"")+'<hr><p>Non hai ancora una famiglia? <a href="../">Creala in Menu di casa</a>, poi torna qui.</p><button class="pl" id="so">Usa un altro account</button>');
 $("so").onclick=()=>A.logout();
 $("fj").onsubmit=async e=>{e.preventDefault();const c=$("jc").value.trim().toUpperCase();if(!c)return;try{start(await A.join(U,c))}catch(x){family("Non riesco a entrare: "+why(x))}}}
function first(){screen('<h2>Prepara l’inventario</h2><p>Basta farlo una volta: poi lo vede tutta la famiglia.</p><form id="f1"><label>Incolla un elenco già pronto<textarea class="f" id="l1" placeholder="Frigo cucina&#10;Cassetto 1: pane 4, spinaci&#10;Cassetto 2: vuoto"></textarea></label><p class="err" id="e1" hidden></p><button class="go">Crea da questo elenco</button></form><hr><form id="f2" autocomplete="off"><label>Oppure parti da un freezer vuoto<input class="f" id="n2" placeholder="Nome, per esempio Frigo cucina" required></label><label>Numero di cassetti<input class="f" id="c2" type="number" min="1" max="30" value="3" required></label><button class="go">Crea il freezer</button></form>');
 $("f1").onsubmit=e=>{e.preventDefault();if(!imports($("l1").value)){$("e1").hidden=false;$("e1").textContent="Non trovo freezer e cassetti in questo testo. Segui l’esempio nel riquadro."}};
 $("f2").onsubmit=e=>{e.preventDefault();const c=Math.floor(+$("c2").value),n=$("n2").value.trim();if(n&&c>=1&&c<=30)save({fr:{[uid()]:{n,c,o:0}}})}}

// ---- database
function save(p){A.save(H,p).catch(e=>toast("Non salvato: "+why(e)))}
// m: {id: voce intera, oppure null per toglierla}; z: lo stesso per i finiti. Ricorda com'era prima, per "Annulla".
const orDel=o=>Object.fromEntries(Object.entries(o).map(([k,v])=>[k,v||A.del()])),some=o=>o&&Object.keys(o).length;
const patch=(m,z)=>({...(some(m)?{items:orDel(m)}:{}),...(some(z)?{done:orDel(z)}:{})}); // mai mappe vuote: cancellerebbero tutto
function put(m,msg,add,z,cod){const old={},oz={},had=D&&D.done||{};z=Object.fromEntries(Object.entries(z||{}).filter(([k,v])=>v||had[k]));
 Object.keys(m).forEach(k=>{const x=I.find(i=>i.id===k);old[k]=x?clean(x):null});Object.keys(z).forEach(k=>{oz[k]=had[k]||null});
 const p=patch(m,z);if(add)p.names=A.add(...add);if(some(cod))p.codes=cod;undo=[old,oz];save(p);toast(msg,1)}
// Finiti: una voce per nome, solo se quell'alimento non c'è in nessun altro cassetto
const zk=n=>"k "+norm(n);
function finish(x){const y=I.find(i=>i.id!==x.id&&norm(i.n)===norm(x.n));
 put({[x.id]:null},cap(x.n)+(y?": finito qui, ce n’è ancora in "+fn(y.d)+", "+dn(y.d).toLowerCase():": finito, è nella lista Finiti"),null,y?{}:{[zk(x.n)]:{n:x.n,d:x.d,t:today()}})}
const fins=()=>Object.entries(D&&D.done||{}).map(([k,z])=>({k,...z})).filter(z=>z.n&&!I.some(i=>norm(i.n)===norm(z.n))).sort((a,b)=>(b.t||"").localeCompare(a.t||"")||a.n.localeCompare(b.n,"it"));
function zrow(z){const f=z.d&&FR.some(f=>f.id===fid(z.d)),e=esc(z.n),k=esc(z.k);
 return `<div class="it"><div class="nm">${esc(cap(z.n))}<small>${z.t?"finito il "+esc(day(z.t)):"finito"}${f?" · era in "+esc(fn(z.d))+", "+dn(z.d).toLowerCase():""}</small></div><button class="rb" data-a="back" data-k="${k}" aria-label="Ricomprato: ${e}">Ricomprato</button><button class="mb" data-a="forget" data-k="${k}" aria-label="Togli dai finiti: ${e}" title="Non mi serve"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>`}
function start(h){H=h;ls("freezer.hid."+U.uid,h);if(off)off();seen=false;wait("Leggo l’inventario…");
 off=A.listen(h,(d,m)=>{meta=m;
  if(!d&&m.cache){if(!seen)wait(navigator.onLine===false?"Manca la connessione. La prima volta serve per scaricare l’inventario.":"Leggo l’inventario…");return}
  D=d;if(!d||!d.fr||!Object.keys(d.fr).length){seen=false;D=null;if(!$("f1"))first();return}
  FR=Object.entries(d.fr).map(([id,f])=>({id,...f})).filter(f=>f.n&&f.c>0).sort((a,b)=>(a.o||0)-(b.o||0));
  I=Object.entries(d.items||{}).map(([id,i])=>({id,...i})).filter(i=>i.n&&i.d).sort((a,b)=>a.id<b.id?-1:1);
  if(tab!=="old"&&tab!=="fin"&&!FR.some(f=>f.id===tab)){const l=ls("freezer.tab");tab=FR.some(f=>f.id===l)?l:FR[0].id}
  opts();if(!seen){seen=true;screen("");prev()}draw()},
 e=>{D=null;ls("freezer.hid."+U.uid,"");retry("Non riesco ad aprire l’inventario",e)})}
async function user(u){U=u;if(off){off();off=null}H=D=null;for(const g of ["cfg","dlg","mv","bc"])if($(g).open)$(g).close();if(!u)return login();
 const k=ls("freezer.hid."+u.uid);if(k)start(k);else wait("Cerco la tua famiglia…");
 try{const p=await A.get("users/"+u.uid);if(U!==u)return;if(p&&p.hid){if(p.hid!==H)start(p.hid)}else if(!k)family()}
 catch(e){if(!k&&U===u)retry("Non trovo la tua famiglia",e)}}

// ---- elenco
function opts(){const h=FR.map(f=>`<optgroup label="${esc(f.n)}">${drawers(f).map(d=>`<option value="${esc(d)}">${esc(f.n)}, ${dn(d).toLowerCase()}</option>`).join("")}</optgroup>`).join("");
 if(h===opts.h)return;const one=!opts.h;opts.h=h;for(const s of [$("d"),$("ed"),$("sd")]){const v=s.value;s.innerHTML=h;if(v)s.value=v;if(!s.value)s.selectedIndex=0}
 if(one&&FR.some(f=>f.id===tab))$("d").value=tab+"-1"}
function row(i,w){const sub=[w?fn(i.d)+", "+dn(i.d).toLowerCase():"",i.t?"congelato il "+day(i.t):w&&tab==="old"&&!$("q").value.trim()?"data non segnata":""].filter(Boolean).join(" · "),e=esc(i.n),k=esc(i.id);
 return `<div class="it"><button class="nm" data-a="edit" data-i="${k}">${esc(cap(i.n))}${sub?`<small>${esc(sub)}</small>`:""}</button><button class="mb" data-a="move" data-i="${k}" aria-label="Sposta: ${e}" title="Sposta"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4"/></svg></button><div class="st"><button data-a="dec" data-i="${k}" aria-label="Togli: ${e}">−</button><b>${i.q==null?"c’è":esc(num(i.q))}</b><button data-a="inc" data-i="${k}" aria-label="Aggiungi uno: ${e}">+</button></div></div>`}
function draw(){if(!seen)return;
 const q=norm($("q").value),F=document.activeElement,fk=F&&F.dataset&&F.dataset.i?[F.dataset.a,F.dataset.i]:null,none=t=>`<p class="no">${t}</p>`;
 const net=navigator.onLine===false?"Senza rete: le modifiche partono appena torna":meta.pending?"Salvo…":"";
 $("sum").textContent=net||I.length+(I.length===1?" alimento, condiviso":" alimenti, condivisi")+" con la famiglia";
 const Z=fins();$("tabs").innerHTML=[["fin","Finiti"+(Z.length?" ("+Z.length+")":"")],...FR.map(f=>[f.id,f.n]),["old","Da consumare prima"]].map(f=>`<button data-t="${esc(f[0])}" aria-pressed="${!q&&tab===f[0]}">${esc(f[1])}</button>`).join("");
 let h;
 if(q){const L=I.filter(i=>q.split(/\s+/).every(w=>norm(i.n).includes(w)));const W=Z.filter(z=>q.split(/\s+/).every(w=>norm(z.n).includes(w)));h=`<section class="dr">${L.map(i=>row(i,1)).join("")||none("In freezer non c’è.")}${W.map(zrow).join("")}</section>`}
 else if(tab==="fin")h=`<section class="dr">${Z.map(zrow).join("")||none("Non è finito niente. Quando un alimento arriva a zero, lo trovi qui.")}</section>`;
 else if(tab==="old"){const k=i=>i.t||"9";h=`<section class="dr">${[...I].sort((a,b)=>k(a)<k(b)?-1:k(a)>k(b)?1:0).map(i=>row(i,1)).join("")||none("I freezer sono vuoti.")}</section>`}
 else h=drawers(FR.find(f=>f.id===tab)).map(d=>{const L=I.filter(i=>i.d===d);return `<section class="dr"><h2><span>${dn(d)} ${L.length?"":"<em>vuoto</em>"}</span><button data-a="here" data-d="${esc(d)}" aria-label="Aggiungi in ${dn(d).toLowerCase()}">Aggiungi qui</button></h2>${L.map(i=>row(i)).join("")}</section>`}).join("");
 $("list").innerHTML=h;
 $("names").innerHTML=[...new Set([...(D.names||[]),...I.map(i=>i.n)])].map(n=>`<option value="${esc(n)}">`).join("");
 if(fk){const b=[...document.querySelectorAll("[data-i]")].find(e=>e.dataset.a===fk[0]&&e.dataset.i===fk[1]);if(b)b.focus({preventScroll:true})}}
function toast(t,u){$("tt").textContent=t;$("undo").hidden=!u;$("toast").hidden=false;clearTimeout(tm);tm=setTimeout(()=>$("toast").hidden=true,7000)}
function prev(){const p=parse($("n").value);$("prev").textContent=p.n?(p.q==null?"Senza quantità: ":num(p.q)+" × ")+p.n:"Scrivi nome e quantità, poi scegli il cassetto"}
const go=t=>{tab=t;ls("freezer.tab",t);$("q").value=""};
$("tabs").onclick=e=>{const b=e.target.closest("button");if(!b)return;go(b.dataset.t);if(FR.some(f=>f.id===tab)&&fid($("d").value)!==tab)$("d").value=tab+"-1";draw()};
$("q").oninput=draw;$("n").oninput=prev;
function addItem(p,d,cod){const x=I.find(i=>i.d===d&&norm(i.n)===norm(p.n));if(tab==="fin")$("q").value="";else go(fid(d));
 put(x?{[x.id]:{...clean(x),q:p.q==null?x.q??null:r2((x.q||0)+p.q)}}:{[uid()]:{d,n:p.n,q:p.q,t:today()}},cap(p.n)+" in "+fn(d)+", "+dn(d).toLowerCase(),[p.n],{[zk(p.n)]:null},cod);draw()}
$("fadd").onsubmit=e=>{e.preventDefault();const p=parse($("n").value),d=$("d").value;if(!p.n){$("n").focus();return}if(p.q===0){toast("Con quantità zero non c’è niente da aggiungere");return}
 addItem(p,d);$("n").value="";prev();$("n").focus()};
$("list").onclick=e=>{const b=e.target.closest("button");if(!b)return;const a=b.dataset.a;
 if(a==="here"){$("d").value=b.dataset.d;$("n").focus();return}
 if(a==="back"||a==="forget"){const z=fins().find(z=>z.k===b.dataset.k);if(!z)return;
  if(a==="forget")return put({},cap(z.n)+": tolto dai finiti",null,{[z.k]:null});
  $("n").value=z.n+" ";if(z.d&&FR.some(f=>drawers(f).includes(z.d)))$("d").value=z.d;prev();$("n").focus();return}
 const x=I.find(i=>i.id===b.dataset.i);if(!x)return;
 if(a==="inc"){$("toast").hidden=true;save({items:{[x.id]:{q:x.q==null?1:A.inc(1)}}})}
 if(a==="dec"){if(x.q==null||x.q<=1)finish(x);else{$("toast").hidden=true;save({items:{[x.id]:{q:A.inc(-1)}}})}}
 if(a==="move"){cur=x.id;$("mh").textContent="Sposta "+x.n;$("mql").hidden=!(x.q>1);$("mq").value=x.q>1?num(x.q):"";$("me").hidden=true;
  $("ml").innerHTML=FR.map(f=>`<h3>${esc(f.n)}</h3><div class="mg">${drawers(f).map(d=>`<button type="button" data-d="${esc(d)}"${d===x.d?" disabled":""} aria-label="${esc(f.n)}, ${dn(d).toLowerCase()}">${d===x.d?"È qui":dn(d)}</button>`).join("")}</div>`).join("");$("mv").showModal();$("mv").scrollTop=0}
 if(a==="edit"){cur=x.id;$("en").value=x.n;$("eq").value=x.q==null?"":num(x.q);$("ed").value=x.d;$("et").value=x.t||"";$("dlg").showModal()}};
$("fed").onsubmit=e=>{e.preventDefault();const n=$("en").value.trim(),r=$("eq").value.trim().replace(",","."),q=r===""?null:+r;if(!n)return;if(q!==null&&!(q>=0)){$("eq").focus();return}
 $("dlg").close();if(!I.some(i=>i.id===cur)){toast("Questa voce è stata appena tolta da un altro dispositivo");return}
 if(q===0)return finish(I.find(i=>i.id===cur));
 const o=I.find(i=>i.id===cur).n,cod={};if(n!==o)for(const[k,v]of Object.entries(D.codes||{}))if(norm(v)===norm(o))cod[k]=n; // il codice a barre segue il nome nuovo
 put({[cur]:{n,q,d:$("ed").value,t:$("et").value}},"Salvato",[n],null,cod)};
// Sposta tutta la voce o solo una parte; se nel cassetto di arrivo c'è già lo stesso alimento, somma le quantità.
$("ml").onclick=e=>{const b=e.target.closest("button");if(!b)return;const d=b.dataset.d,x=I.find(i=>i.id===cur);
 if(!x){$("mv").close();toast("Questa voce è stata appena tolta da un altro dispositivo");return}
 let q=x.q;if(x.q>1){q=+$("mq").value.trim().replace(",",".");if(!(q>0&&q<=x.q)){$("me").hidden=false;$("me").textContent="Scrivi un numero da 1 a "+num(x.q)+".";$("mv").scrollTop=0;return}}
 const y=I.find(i=>i.d===d&&i.id!==x.id&&norm(i.n)===norm(x.n)),part=x.q>1&&q<x.q,m={};
 if(y){m[y.id]={...clean(y),q:y.q==null&&q==null?null:r2((y.q||0)+(q||0)),t:[x.t,y.t].filter(Boolean).sort()[0]||""};m[x.id]=part?{...clean(x),q:r2(x.q-q)}:null}
 else if(part){m[x.id]={...clean(x),q:r2(x.q-q)};m[uid()]={...clean(x),d,q}}
 else m[x.id]={...clean(x),d};
 $("mv").close();put(m,(q>1||part?num(q)+" × ":"")+cap(x.n)+" in "+fn(d)+", "+dn(d).toLowerCase())};
$("mx").onclick=()=>$("mv").close();
$("no").onclick=()=>$("dlg").close();
$("del").onclick=()=>{$("dlg").close();if(I.some(i=>i.id===cur))put({[cur]:null},"Eliminato")};
$("undo").onclick=()=>{if(!undo)return;const o=undo;undo=null;$("toast").hidden=true;save(patch(...o))};

// ---- codice a barre
let code="",look=0,MA=null;
// I codici stampati dal negozio (iniziano per 2) contengono peso o prezzo: conta solo la parte del prodotto
const ck=c=>/^2\d{12}$/.test(c)?c.slice(0,7)+"x":c;
// Alimenti di Menu di casa con il loro codice: solo lettura
async function menuCodes(){if(MA&&MA.h===H)return MA.m;const h=H,m={};
 for(let i=0;i<40;i++){const x=await A.get("households/"+h+"/tabs/app~Alimenti~"+i);if(!x)break;for(const r of JSON.parse(x.rows||"[]")){const c=SCAN.good(r[21]);if(c&&r[0])m[c]=String(r[0]).trim()}}
 MA={h,m};return m}
async function offName(c){const t=new AbortController(),w=setTimeout(()=>t.abort(),8000);
 try{const r=await fetch("https://world.openfoodfacts.org/api/v2/product/"+c+".json?fields=product_name,product_name_it,brands",{signal:t.signal});if(r.status===404)return"";if(!r.ok)throw 0;
  const p=(await r.json()).product||{},n=String(p.product_name_it||p.product_name||"").replace(/\s+/g," ").trim(),b=String(Array.isArray(p.brands)?p.brands[0]||"":p.brands||"").split(",")[0].trim();
  return n&&b&&!norm(n).includes(norm(b))?n+" "+b:n}finally{clearTimeout(w)}}
const bmsg=t=>{$("bm").textContent=t};
async function scan(t){$("b2").hidden=true;$("b1").hidden=false;$("bl").hidden=true;$("vid").hidden=false;$("bn").value="";bmsg(t||"Inquadra il codice a barre");if(!$("bc").open)$("bc").showModal();$("bc").scrollTop=0;
 try{const r=await SCAN.start($("vid"),found,e=>bmsg(cap(e.message||"lettura non riuscita")+". Scrivi le cifre qui sotto."));if(r&&r.light){$("bl").hidden=false;$("bl").setAttribute("aria-pressed","false")}}
 catch(e){$("vid").hidden=true;bmsg(/NotAllowed|Permission/i.test(e.name||"")?"La fotocamera è bloccata: consentila nelle impostazioni del browser per questo sito, oppure usa una foto o scrivi le cifre.":"Non riesco ad aprire la fotocamera: usa una foto o scrivi le cifre.")}}
async function found(c){SCAN.stop();code=ck(c);const me=++look;$("b1").hidden=true;$("b2").hidden=false;$("sn").value="";$("sq").value="1";$("sw").textContent="";bmsg("Cerco il prodotto…");
 let n=(D.codes||{})[code]||"",net=true;
 if(!n)try{n=(await menuCodes())[c]||""}catch(e){}
 if(!n&&!code.endsWith("x")&&me===look)try{n=await offName(c)}catch(e){net=false}
 if(me!==look||!$("bc").open||$("b2").hidden)return;
 if(n&&!$("sn").value)$("sn").value=n;
 bmsg($("sn").value?"Controlla nome, quantità e cassetto":(net?"Prodotto non trovato":"Non riesco a cercarlo adesso")+": scrivi il nome, la prossima volta lo riconosco dal codice.");
 $("sd").value=$("d").value;where(1);if(!$("sn").value)$("sn").focus()}
// Dice se c'è già e propone lo stesso cassetto (o l'ultimo, se era finito)
function where(set){const n=norm($("sn").value),L=n?I.filter(i=>norm(i.n)===n):[],z=n&&!L.length&&fins().find(z=>norm(z.n)===n),d=L.length?L[0].d:z&&z.d;
 $("sw").textContent=L.length?"Ce l’hai già: "+L.map(i=>(i.q==null?"":num(i.q)+" in ")+fn(i.d)+", "+dn(i.d).toLowerCase()).join("; "):z?"Era finito":"";
 if(set&&d&&FR.some(f=>drawers(f).includes(d)))$("sd").value=d}
$("cam").onclick=()=>scan();$("bx").onclick=()=>$("bc").close();
$("bc").addEventListener("close",()=>{look++;SCAN.stop()});
document.addEventListener("visibilitychange",()=>{if(!$("bc").open||$("b1").hidden)return;if(document.hidden)SCAN.stop();else scan()});
$("bl").onclick=async()=>{const on=$("bl").getAttribute("aria-pressed")!=="true";try{await SCAN.light(on);$("bl").setAttribute("aria-pressed",on)}catch(e){}};
$("bf").onchange=async e=>{const f=e.target.files[0];e.target.value="";if(!f)return;SCAN.stop();bmsg("Leggo la foto…");let c=null;try{c=await SCAN.photo(f)}catch(x){}if(!$("bc").open)return;if(c)found(c);else scan("Nella foto non leggo il codice: riprova da vicino, dritto e con più luce.")};
$("bd").onsubmit=e=>{e.preventDefault();const c=SCAN.good($("bn").value);if(c)found(c);else bmsg("Il numero non è giusto: ricontrolla le cifre sotto le barre, sono 8, 12 o 13.")};
$("sn").oninput=()=>where(0);
const step=k=>{const q=+$("sq").value.replace(",",".")||0;$("sq").value=num(Math.max(1,r2(q+k)))};$("sm").onclick=()=>step(-1);$("sp").onclick=()=>step(1);
$("b2").onsubmit=e=>{e.preventDefault();const n=$("sn").value.trim().replace(/\s+/g," "),r=$("sq").value.trim().replace(",","."),q=r===""?null:+r;if(!n){$("sn").focus();return}if(q!==null&&!(q>0)){$("sq").focus();return}
 const d=$("sd").value,again=e.submitter&&e.submitter.id==="sa";$("d").value=d;addItem({n,q},d,{[code]:n});if(again)scan((q==null?"":num(q)+" × ")+cap(n)+" aggiunto. Inquadra il prossimo.");else $("bc").close()};

// ---- elenco in testo: copia di sicurezza e importazione
const text=()=>FR.map(f=>f.n+"\n"+drawers(f).map(d=>"  "+dn(d)+": "+(I.filter(i=>i.d===d).map(i=>i.n.replace(/, /g," ")+(i.q==null?"":" "+num(i.q))+(i.t?" ["+day(i.t)+"]":"")).join(", ")||"vuoto")).join("\n")).join("\n\n");
function imports(s){const fr={},items={},names=[],t0=Date.now().toString(36),all=FR.map(x=>({...x}));let f=null,k=0;
 for(const l of s.split(/\r?\n/)){const m=l.match(/^\s*cassetto\s+(\d+)\s*:\s*(.*)$/i);
  if(!m){const n=l.trim();if(n){f=all.find(x=>norm(x.n)===norm(n));if(!f){f={id:uid(),n,c:0,o:all.length};all.push(f)}}continue}
  if(!f||+m[1]<1||+m[1]>30)continue;if(+m[1]>f.c){f.c=+m[1];fr[f.id]={n:f.n,c:f.c,o:f.o||0}}
  const d=f.id+"-"+ +m[1];if(norm(m[2])==="vuoto")continue;
  for(let v of m[2].split(/,\s+/)){v=v.trim();if(!v)continue;let t="";const g=v.match(/\s*\[(\d\d)\/(\d\d)\/(\d{4})\]$/);if(g){t=g[3]+"-"+g[2]+"-"+g[1];v=v.slice(0,g.index)}
   const p=parse(v);if(!p.n||p.q===0||I.some(i=>i.d===d&&norm(i.n)===norm(p.n)))continue;items[t0+String(k++).padStart(3,"0")+Math.random().toString(36).slice(2,5)]={d,n:p.n,q:p.q,t};names.push(p.n)}}
 if(!Object.keys(fr).length&&!k)return f&&f.c?{n:0}:null;
 const p={};if(Object.keys(fr).length)p.fr=fr;if(k){p.items=items;p.names=A.add(...names)}save(p);return{n:k}}
$("copy").onclick=async()=>{try{await navigator.clipboard.writeText(text());$("im").textContent="Elenco copiato"}catch(e){$("imp").value=text();$("im").textContent="Copia il testo dal riquadro qui sopra"}};
$("ib").onclick=()=>{const r=imports($("imp").value);$("im").textContent=!r?"Non trovo freezer e cassetti in questo testo":r.n?r.n+(r.n===1?" voce aggiunta":" voci aggiunte"):"Le voci ci sono già tutte";if(r)$("imp").value=""};

// ---- impostazioni
const frow=f=>`<div class="fr" data-f="${esc(f.id)}"><input class="f" value="${esc(f.n)}" aria-label="Nome del freezer" placeholder="Nome" required><input class="f" type="number" min="1" max="30" value="${esc(f.c)}" aria-label="Numero di cassetti" required>${I.some(i=>fid(i.d)===f.id)?"":'<button type="button">Togli questo freezer</button>'}</div>`;
$("set").onclick=async()=>{$("frs").innerHTML=FR.map(frow).join("");$("fe").hidden=true;$("im").textContent="";$("who").textContent="Sei entrato con "+U.email;$("fam").innerHTML="<p>Leggo…</p>";$("cfg").showModal();
 try{const[h,m]=await Promise.all([A.get("households/"+H),A.members(H)]);$("fam").innerHTML="<p>"+esc(h&&h.nome||"")+": "+esc(m.map(x=>x.nome||x.email).join(", "))+"</p>"+(h&&h.code?'<p>Codice per far entrare un’altra persona:<br><span id="code">'+esc(h.code)+"</span></p>":"")}catch(e){$("fam").innerHTML="<p>Non riesco a leggere la famiglia: "+esc(why(e))+"</p>"}};
$("cx").onclick=()=>$("cfg").close();$("out").onclick=()=>A.logout();
$("nf").onclick=()=>{$("frs").insertAdjacentHTML("beforeend",frow({id:uid(),n:"",c:1}));$("frs").lastElementChild.querySelector("input").focus()};
$("frs").onclick=e=>{const b=e.target.closest("button");if(b)b.parentNode.remove()};
$("ffr").onsubmit=e=>{e.preventDefault();const p={},bad=t=>{$("fe").hidden=false;$("fe").textContent=t},R=[...$("frs").children];if(!R.length)return bad("Serve almeno un freezer.");
 for(const[o,r]of R.entries()){const[a,b]=r.querySelectorAll("input"),n=a.value.trim(),c=Math.floor(+b.value),mx=Math.max(0,...I.filter(i=>fid(i.d)===r.dataset.f).map(i=>nd(i.d)));if(!n)return bad("Manca il nome di un freezer.");if(c<mx)return bad(n+": il cassetto "+mx+" non è vuoto, svuotalo prima.");p[r.dataset.f]={n,c,o}}
 FR.forEach(f=>{if(!p[f.id]&&!I.some(i=>fid(i.d)===f.id))p[f.id]=A.del()});save({fr:p});$("cfg").close();toast("Salvato")};
addEventListener("online",draw);addEventListener("offline",draw);
wait("Apro…");
if(A)A.onUser(user);else screen("<h2>L’app non si è caricata</h2><p>Controlla la connessione e riapri.</p>");
if("serviceWorker"in navigator&&location.protocol==="https:")navigator.serviceWorker.register("sw.js").catch(()=>{});
}
