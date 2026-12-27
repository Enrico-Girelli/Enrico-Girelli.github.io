"""Aggiunge alla Spesa di Menu di casa l'avviso «In dispensa», accanto a quello del freezer.
Uso, dalla chat dove stanno i sorgenti: python3 avviso-spesa.py <index.html sorgente> <src/boot.js>
Controlla prima tutti i punti da cambiare: se uno non torna si ferma senza scrivere niente. Rilanciarlo non fa danni."""
import sys
IDX,BOOT=sys.argv[1:3]
i=open(IDX,encoding='utf8').read();b=open(BOOT,encoding='utf8').read()
if 'FB.dispensa' in i and 'dispensa: () => DP' in b: sys.exit('Già applicato.')
def rep(s,a,n):
    assert s.count(a)==1,'Punto non trovato (o doppio): '+a[:80]
    return s.replace(a,n)
# lettura (sola lettura) del documento della Dispensa
b=rep(b,'FZ = null;','FZ = null, DP = null;')
b=rep(b,'freezer: () => FZ,','freezer: () => FZ, dispensa: () => DP,')
b=rep(b,'FZ = fz ? fz.data : null;','FZ = fz ? fz.data : null; const dp = docs.find(d => d.data && d.data.file === "dispensa"); DP = dp ? dp.data : null;')
# ricerca: stesso criterio del freezer, più i nomi standard della Spesa («polpa di pomodoro» = «Polpa di pomodoro Pomì»)
i=rep(i,'function fzHtml(i){','''// dispensa (dall'app Dispensa, solo lettura)
function dpFind(voce){const F=window.FB&&window.FB.dispensa&&window.FB.dispensa();if(!F||!F.items)return[];const k=fzKey(voce);if(k.length<3)return[];
 const fr=F.fr||{};return Object.values(F.items).filter(it=>it&&it.n&&[it.n,canon(it.n).n].some(x=>{const n=fzKey(x);return n===k||n.startsWith(k+" ")})).map(it=>{const f=fr[it.d]||{},s=(f.s||{})[it.s];return{n:it.n,q:it.q,where:(f.n||"Dispensa")+(s&&s.n?", "+s.n:"")}})}
function fzHtml(i){''')
i=rep(i,'const L=fzFind(i.voce);if(!L.length)return"";','const T=[["❄ In freezer: ",fzFind(i.voce)],["🫙 In dispensa: ",dpFind(i.voce)]].filter(x=>x[1].length);if(!T.length)return"";')
i=rep(i,' const txt=L.slice(0,3)',' const txt=L=>L.slice(0,3)')
i=rep(i,'''<span class="fzw"><small class="fz">❄ In freezer: '+esc(txt)+'</small>''','''<span class="fzw"><small class="fz">'+T.map(([t,L])=>t+esc(txt(L))).join("<br>")+'</small>''')
open(IDX,'w',encoding='utf8').write(i);open(BOOT,'w',encoding='utf8').write(b);print('Fatto.')
