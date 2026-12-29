// App Corsa: pagine, salvataggio e IA. I calcoli sono in calc.js (CALC).
(function () {
"use strict";
const C = window.CALC;
const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c]));
const oggi = () => C.iso(new Date());
const uid = () => Math.random().toString(36).slice(2, 10);
const LS = "corsa-stato", LSK = "corsa-gkey", LSH = "corsa-storia", LSM = "corsa-modo";

// ---------------- stato ----------------
const DEF = () => ({
  v: 1, at: 0,
  atleta: { nome: "", nascita: "", sesso: "M", peso: "", altezza: "", fcMax: "", fcRiposo: "", lthr: "", fcManuali: "", fcFonte: "",
    rifKm: "10", rifTempo: "", rifData: "", rifGara: "", rif2Km: "", rif2Tempo: "", rif2Gara: "", rif2Data: "", obMaratona: "", riegel: "1,06",
    pb5: "", pb10: "", pbHM: "", pbM: "", kmMin: "63", kmMax: "70", kmPicco: "90", note: "" },
  piani: [],
  garmin: { key: "", ponte: "", zone: null, zoneAgg: 0, att: {}, sync: 0, autoZone: true },
  blocchi: { righe: [] },
  regole: { corsa: [false, true, true, true, true, true, false], nQualita: 2, giornoQ1: 1, giornoQ2: 3, giornoQ3: 4, giornoLungo: 5, domenicaLibera: true, maxFeriale: "15", lungoMax: "21", lungoExtra: "24", defMax: "2", allunghi: "5",
    forzaA: "Forza A: Forza Strutturale (Gambe e Parte Alta)", giornoA: 0,
    forzaB: "Forza B: Power Core & Glutei", giornoB: "mercoledì o giovedì",
    forzaC: "Forza C: core, parte alta e mobilità", giornoC: 4,
    tapisMax: "16", trotto: "10,5", pendenza: "1", primoKm: "10,5",
    noteIA: "Qualità: alterna ripetute e tempo run o ripetute lunghe. Niente ripetute in salita salvo stretta necessità. Mai km lenti di riempimento dopo le ripetute: se serve volume aggiungi ripetute. Lunghi variati (progressivi o con blocchi a soglia/ritmo mezza) alternati a lunghi facili. Ogni 4a settimana di scarico. In settimana le uscite lente stanno fra 8 e 12 km; 13-15 km solo quando servono per le qualità." },
  obiettivo: { tipo: "gara", nome: "", data: "", km: "21.0975", tempo: "", inizio: "", note: "", settimane: "12", m5: false, m10: true, mHM: true, mM: false, t5: "", t10: "", tHM: "", tM: "" },
  gare: [],
  piano: null
});
let S = DEF(), user = null, modo = "local", saveT = null, cloudOk = null;
const merge = (a, b) => { for (const k in b) { if (b[k] && typeof b[k] === "object" && !Array.isArray(b[k]) && a[k] && typeof a[k] === "object") merge(a[k], b[k]); else a[k] = b[k]; } return a; };

function loadLocal() { try { const j = JSON.parse(localStorage.getItem(LS) || "null"); if (j) S = merge(DEF(), j); } catch (e) {} }
function save(now) {
  S.at = Date.now();
  try { localStorage.setItem(LS, JSON.stringify(S)); } catch (e) {}
  clearTimeout(saveT);
  saveT = setTimeout(cloudSave, now ? 0 : 1500);
}
async function cloudSave() {
  if (!user || !window.FBC) return;
  try { modo = await window.FBC.save(S); cloudOk = true; } catch (e) { cloudOk = false; toast("Non riesco a salvare sul cloud: riprovo alla prossima modifica"); }
  statoCloud();
}
function statoCloud() {
  const t = !user ? "Solo su questo telefono" : modo === "local" ? "Solo su questo telefono" : cloudOk === false ? "Cloud non raggiungibile" : "Salvato";
  const sy = $("#sync"); if (sy) { sy.className = "sync " + (user && modo !== "local" && cloudOk !== false ? "ok" : cloudOk === false ? "err" : ""); sy.querySelector("span").textContent = t; }
  const el = $("#cloud"); if (!el) return;
  el.textContent = !user ? "Solo su questo dispositivo" : modo === "local" ? "Account senza spazio cloud per Corsa: dati solo su questo dispositivo" : cloudOk === false ? "Cloud non raggiungibile" : "Salvato nel cloud";
}

// storia per annullare (solo su questo dispositivo)
function snapshot(motivo) {
  let h = []; try { h = JSON.parse(localStorage.getItem(LSH) || "[]"); } catch (e) {}
  h.unshift({ at: Date.now(), motivo, piano: S.piano, gare: S.gare });
  h = h.slice(0, 8);
  try { localStorage.setItem(LSH, JSON.stringify(h)); } catch (e) { try { localStorage.setItem(LSH, JSON.stringify(h.slice(0, 3))); } catch (e2) {} }
}
const storia = () => { try { return JSON.parse(localStorage.getItem(LSH) || "[]"); } catch (e) { return []; } };

// ---------------- utilità UI ----------------
function toast(t, ms = 3500) { const el = $("#toast"); el.textContent = t; el.hidden = false; clearTimeout(el._t); el._t = setTimeout(() => el.hidden = true, ms); }
function modal(html, onopen) {
  const ov = $("#ov"); $("#sheet").innerHTML = html; ov.hidden = false;
  const close = () => { ov.hidden = true; $("#sheet").innerHTML = ""; };
  ov.onclick = e => { if (e.target === ov) close(); };
  $$("[data-close]", ov).forEach(b => b.onclick = close);
  if (onopen) onopen(close);
  return close;
}
const ctx = () => ({ reg: S.regole, ritmi: C.ritmi(S.atleta, S.regole, S.obiettivo), fc: zoneFC(), prog: progPiano() });
const progPiano = () => S.piano ? C.progressione(S.atleta, S.regole, S.obiettivo, S.piano.inizio > C.monday(oggi()) ? S.piano.inizio : C.monday(oggi()), fineObiettivo(S.obiettivo) || S.piano.fine) : null;
// zone FC: 4 fonti (a mano, Garmin corsa, Garmin generali, calcolate dall'app); fcFonte sceglie quale usa il piano
const ZK = ["z1", "z2", "z3", "z4", "z5"];
const FONTI_FC = [["garminCorsa", "Garmin corsa"], ["garminGen", "Garmin generali"], ["app", "Calcolate dall'app"], ["manuali", "A mano"]];
function zoneManuali() {
  const m = String(S.atleta.fcManuali || "").trim(); if (!m) return null;
  const p = m.split(/[;,\n]+/).map(x => x.trim()).filter(Boolean); if (p.length < 5) return null;
  const z = {}; ZK.forEach((k, i) => { const [a, b] = p[i].split("-").map(n => parseInt(n, 10)); z[k] = [a, isNaN(b) ? null : b]; });
  return isNaN(z.z1[0]) ? null : z;
}
function zoneGarmin(sp) {
  const g = S.garmin && S.garmin.zone && S.garmin.zone[sp]; if (!g) return null;
  const z = {}; ZK.forEach((k, i) => { z[k] = [g.f[i], i < 4 ? g.f[i + 1] - 1 : g.max || null]; }); return z;
}
// Karvonen (riserva cardiaca) con limiti pensati per la corsa: la Z4 contiene la soglia, la Z5 è sopra soglia
const PERC_APP = [0.50, 0.65, 0.77, 0.85, 0.94];
function zoneApp() {
  const mx = C.parseNum(S.atleta.fcMax), rp = C.parseNum(S.atleta.fcRiposo); if (!mx || !rp || mx <= rp) return null;
  const f = PERC_APP.map(x => Math.round(rp + (mx - rp) * x));
  const z = {}; ZK.forEach((k, i) => { z[k] = [f[i], i < 4 ? f[i + 1] - 1 : mx]; }); return z;
}
function zoneDi(k) { return k === "manuali" ? zoneManuali() : k === "garminCorsa" ? zoneGarmin("RUNNING") : k === "garminGen" ? zoneGarmin("DEFAULT") : k === "app" ? zoneApp() : null; }
function fonteFC() { return S.atleta.fcFonte || (zoneGarmin("RUNNING") ? "garminCorsa" : zoneManuali() ? "manuali" : "app"); }
function zoneFC() {
  const k = fonteFC();
  return zoneDi(k) || zoneManuali() || zoneGarmin("RUNNING") || zoneGarmin("DEFAULT") || zoneApp() || C.zoneFC(S.atleta.lthr);
}
const zoneStr = z => z ? ZK.map(k => k.toUpperCase() + " " + z[k][0] + (z[k][1] ? "-" + z[k][1] : "+")).join(" · ") : "";

// ---------------- navigazione ----------------
const PAGES = [["piano", "Piano"], ["garmin", "Garmin"], ["ia", "IA"], ["blocchi", "Blocchi"], ["ritmi", "Ritmi"], ["dati", "Dati"]];
let page = localStorage.getItem("corsa-pagina") || "piano";
function nav(p) { page = p; localStorage.setItem("corsa-pagina", p); render(); window.scrollTo(0, 0); }
const temaAtt = () => { try { const t = localStorage.getItem("tema"); return t === "light" || t === "dark" ? t : "auto"; } catch (e) { return "auto"; } };
function setTema(t) {
  try { if (t === "auto") localStorage.removeItem("tema"); else localStorage.setItem("tema", t); } catch (e) {}
  if (t === "auto") document.documentElement.removeAttribute("data-theme"); else document.documentElement.setAttribute("data-theme", t);
}
document.addEventListener("click", e => { const b = e.target.closest && e.target.closest("[data-tema]"); if (!b) return; setTema(b.dataset.tema); document.querySelectorAll("[data-tema]").forEach(x => x.classList.toggle("on", x === b)); });
function render() {
  $("#tabs").innerHTML = PAGES.map(([k, n]) => `<button role="tab" data-p="${k}" aria-selected="${k === page}">${n}</button>`).join("");
  $$("#tabs button").forEach(b => b.onclick = () => nav(b.dataset.p));
  const m = $("#main");
  (({ dati: pDati, ritmi: pRitmi, piano: pPiano, ia: pIA, confronto: pConfronto, blocchi: pBlocchi, garmin: pGarmin })[page] || pPiano)(m);
  statoCloud();
}

// ---------------- campi form ----------------
function field(obj, key, label, opt = {}) {
  const v = obj[key] == null ? "" : obj[key];
  const id = "f_" + key + "_" + uid();
  let inp;
  if (opt.select) inp = `<select id="${id}">${opt.select.map(([a, b]) => `<option value="${esc(a)}" ${String(a) === String(v) ? "selected" : ""}>${esc(b)}</option>`).join("")}</select>`;
  else if (opt.area) inp = `<textarea id="${id}" rows="${opt.rows || 3}" placeholder="${esc(opt.ph || "")}">${esc(v)}</textarea>`;
  else if (opt.check) inp = `<input id="${id}" type="checkbox" ${v ? "checked" : ""}>`;
  else inp = `<input id="${id}" type="${opt.type || "text"}" inputmode="${opt.im || "text"}" value="${esc(v)}" placeholder="${esc(opt.ph || "")}">`;
  setTimeout(() => {
    const el = document.getElementById(id); if (!el) return;
    const leggi = () => { obj[key] = opt.check ? el.checked : opt.select && opt.num ? Number(el.value) : el.value; };
    if (opt.check || opt.select) el.addEventListener("change", () => { leggi(); save(); if (opt.onchange) opt.onchange(); });
    else {
      // a ogni tasto salva soltanto: ridisegnare la pagina chiuderebbe la tastiera
      el.addEventListener("input", () => { leggi(); save(); });
      if (opt.onchange) el.addEventListener("change", () => { leggi(); opt.onchange(); });
    }
  });
  return `<label class="${opt.check ? "chk" : "fl"}${opt.wide ? " wide" : ""}"><span>${label}</span>${inp}${opt.hint ? `<small>${opt.hint}</small>` : ""}</label>`;
}
const nQ = () => Math.min(3, Math.max(1, Number(S.regole.nQualita) || 2));
const GSEL = C.GIORNI.map((g, i) => [i, g]);
const giorniCorsa = () => { const a = Array.isArray(S.regole.corsa) && S.regole.corsa.length === 7 ? S.regole.corsa : [false, true, true, true, true, true, false]; return [0, 1, 2, 3, 4, 5, 6].filter(i => a[i]); };

// ---------------- pagina Dati ----------------
function regoleHtml(r, titolo, nota) {
  return `  <section class="card"><h2>${titolo || "Settimana tipo e regole"}</h2>${nota ? `<p class="hint">${nota}</p>` : ""}
    <div class="fl wide"><span>Giorni di corsa (<b id="ncorsa">${giorniCorsa().length}</b> a settimana)</span>
      <div class="dsel">${C.GG.map((g, i) => `<label><input type="checkbox" data-gc="${i}" ${giorniCorsa().includes(i) ? "checked" : ""}><span>${g}</span></label>`).join("")}</div>
      <small>Negli altri giorni niente corsa: solo forza o riposo. Le gare in calendario valgono sempre.</small></div>
    <div class="grid">
    ${field(r, "nQualita", "Sedute di qualità a settimana (oltre al lungo)", { select: [[1, "1"], [2, "2"], [3, "3"]], num: 1, onchange: () => render() })}<div></div>
    ${field(r, "giornoQ1", "Qualità 1 (ripetute)", { select: GSEL.slice(0, 6), num: 1 })}${nQ() >= 2 ? field(r, "giornoQ2", "Qualità 2 (tempo / ripetute lunghe)", { select: GSEL.slice(0, 6), num: 1 }) : ""}${nQ() >= 3 ? field(r, "giornoQ3", "Qualità 3", { select: GSEL.slice(0, 6), num: 1 }) : ""}
    ${field(r, "giornoLungo", "Giorno del lungo", { select: GSEL, num: 1 })}
    ${field(r, "domenicaLibera", "Domenica libera per le gare (jolly)", { check: 1 })}
    ${field(r, "maxFeriale", "Massimo km in settimana", { im: "decimal" })}${field(r, "lungoMax", "Lungo normale fino a (km)", { im: "decimal" })}
    ${field(r, "lungoExtra", "Lungo massimo, poche volte (km)", { im: "decimal" })}${field(r, "defMax", "Defaticamento massimo (km)", { im: "decimal" })}
    ${field(r, "noteIA", "Altre regole per l'IA", { area: true, rows: 5, wide: true })}
  </div></section>`;
}
function bindGC() {
  $$("[data-gc]").forEach(el => el.onchange = () => { const a = [0, 1, 2, 3, 4, 5, 6].map(i => !!(document.querySelector('[data-gc="' + i + '"]') || {}).checked); if (!a.some(Boolean)) { el.checked = true; return toast("Serve almeno un giorno di corsa"); } S.regole.corsa = a; save(); $("#ncorsa").textContent = giorniCorsa().length; });
}
function pDati(m) {
  const a = S.atleta, r = S.regole;
  m.innerHTML = `
  <section class="card"><h2>Atleta</h2><div class="grid">
    ${field(a, "nome", "Nome")}${field(a, "nascita", "Anno di nascita", { im: "numeric" })}
    ${field(a, "sesso", "Sesso", { select: [["M", "Uomo"], ["F", "Donna"]] })}
    ${field(a, "peso", "Peso (kg)", { im: "decimal" })}${field(a, "altezza", "Altezza (cm)", { im: "numeric" })}
  </div></section>
  <section class="card"><h2>Tempo di riferimento</h2>
    <p class="sub">La gara o il test a tutta più recente e affidabile: da qui si calcolano tutti i ritmi. Se una gara è andata male per caldo, vento o percorso duro, tieni il risultato precedente.</p>
    <div class="grid">
    ${field(a, "rifKm", "Distanza (km)", { select: [["5", "5 km"], ["10", "10 km"], ["15", "15 km"], ["21.0975", "Mezza maratona"], ["42.195", "Maratona"]], onchange: rifInfo })}
    ${field(a, "rifTempo", "Tempo (h:mm:ss o mm:ss)", { ph: "41:50", onchange: rifInfo })}
    ${field(a, "rifGara", "Gara", { ph: "Es. 10 di Malo" })}${field(a, "rifData", "Data", { type: "date" })}
    </div><h3>Secondo tempo recente (facoltativo)</h3>
    <p class="sub">Un altro risultato recente su una distanza diversa, per esempio un 10 km se il riferimento è una mezza. Ogni ritmo si calcola dal risultato con la distanza più vicina: il ritmo 10 km e le ripetute dal 10 km, il ritmo mezza, il medio e i lenti dalla mezza, la soglia da una media dei due.</p><div class="grid">
    ${field(a, "rif2Km", "Distanza", { select: [["", "nessuno"], ["5", "5 km"], ["10", "10 km"], ["15", "15 km"], ["21.0975", "Mezza maratona"], ["42.195", "Maratona"]], onchange: rifInfo })}
    ${field(a, "rif2Tempo", "Tempo", { ph: "41:50", onchange: rifInfo })}
    ${field(a, "rif2Gara", "Gara", { ph: "Es. 10 di Malo" })}${field(a, "rif2Data", "Data", { type: "date" })}
    ${field(a, "obMaratona", "Obiettivo maratona (facoltativo)", { ph: "3:25:00", hint: "Serve solo per il ritmo medio dei lunghi progressivi" })}
    ${field(a, "riegel", "Esponente di Riegel", { im: "decimal", hint: "1,06 standard; più alto = previsioni più prudenti", onchange: rifInfo })}
    </div><p id="rifinfo" class="ok"></p></section>
  <section class="card"><h2>Record personali</h2><div class="grid">
    ${field(a, "pb5", "5 km")}${field(a, "pb10", "10 km")}${field(a, "pbHM", "Mezza")}${field(a, "pbM", "Maratona")}
  </div></section>
  <section class="card"><h2>Cuore</h2><div class="grid">
    ${field(a, "fcMax", "FC massima", { im: "numeric" })}${field(a, "fcRiposo", "FC a riposo", { im: "numeric" })}
    ${field(a, "lthr", "FC di soglia (LTHR)", { im: "numeric", onchange: fcInfo })}
    ${field(a, "fcManuali", "Zone frequenza cardiaca a mano (facoltativo)", { ph: "120-137, 138-155, 156-171, 172-180, 181-191", onchange: fcInfo, wide: true })}
  </div><div id="fcinfo"></div>
  <div class="grid">${field(a, "fcFonte", "Zone da usare nella tabella degli allenamenti", { select: FONTI_FC, onchange: fcInfo, wide: true })}</div>
  <p class="sub">Le zone dell'app usano FC massima e a riposo (da Garmin) con la riserva cardiaca: Z1 50-65%, Z2 65-77%, Z3 77-85%, Z4 85-94% (comprende la soglia), Z5 oltre il 94%.</p></section>
  <section class="card"><h2>Volume</h2><div class="grid">
    ${field(a, "kmMin", "Km settimanali da", { im: "decimal" })}${field(a, "kmMax", "Km settimanali a", { im: "decimal" })}
    ${field(a, "kmPicco", "Picco occasionale (km)", { im: "decimal" })}
    ${field(a, "note", "Note sull'atleta per l'IA", { area: true, wide: true, ph: "Infortuni passati, sensazioni, impegni fissi..." })}
  </div></section>
  ${regoleHtml(r)}
  <section class="card"><h2>Forza</h2><div class="grid">
    ${field(r, "forzaA", "Forza A", { wide: true })}${field(r, "giornoA", "Giorno Forza A", { select: GSEL, num: 1 })}
    ${field(r, "forzaB", "Forza B", { wide: true })}${field(r, "giornoB", "Giorno Forza B", { ph: "mercoledì o giovedì" })}
    ${field(r, "forzaC", "Forza C", { wide: true })}${field(r, "giornoC", "Giorno Forza C", { select: GSEL, num: 1 })}
  </div><p class="sub">Forza C è facoltativa e salta nelle settimane di gara; niente gambe pesanti il giorno prima del lungo.</p></section>
  <section class="card"><h2>Tapis roulant</h2><div class="grid">
    ${field(r, "tapisMax", "Velocità massima (km/h)", { im: "decimal" })}${field(r, "trotto", "Trotto nei recuperi (km/h)", { im: "decimal" })}
    ${field(r, "pendenza", "Pendenza (%)", { im: "decimal" })}${field(r, "primoKm", "Primo km dei lenti a (km/h)", { im: "decimal", hint: "Vuoto per non usarlo" })}
  </div></section>
  <section class="card"><h2>Aspetto</h2>
    <div class="tsel">${[["auto", "Automatico"], ["light", "Chiaro"], ["dark", "Scuro"]].map(([k, l]) => `<button class="btn${temaAtt() === k ? " on" : ""}" data-tema="${k}">${l}</button>`).join("")}</div>
    <p class="sub">Automatico segue il tema del telefono. La scelta vale anche per l'app Menu su questo telefono.</p></section>
  <section class="card"><h2>Account e IA</h2>
    <p id="cloud" class="sub"></p>
    <div class="row">${user ? `<span class="sub">Connesso come ${esc(user.email)}</span><button class="btn" id="logout">Esci</button>` : `<button class="btn" id="login">Accedi (stesso account del Menu)</button>`}</div>
    <p class="sub">Chiave Gemini: ${gkey ? "presente" : "mancante"}. È la stessa dell'app Menu; se manca la puoi creare gratis su <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">Google AI Studio</a>.</p>
    <div class="row"><button class="btn" id="setkey">${gkey ? "Cambia chiave" : "Inserisci chiave"}</button></div>
  </section>`;
  rifInfo(); fcInfo();
  bindGC();
  if ($("#logout")) $("#logout").onclick = async () => { await window.FBC.logout(); localStorage.removeItem(LSM); location.reload(); };
  if ($("#login")) $("#login").onclick = () => loginScreen(true);
  $("#setkey").onclick = askKey;
}
function rifInfo() {
  const el = $("#rifinfo"); if (!el) return;
  const rt = C.ritmi(S.atleta, S.regole, S.obiettivo);
  el.textContent = rt ? "Ritmi aggiornati: soglia " + rt.zone.soglia.txt + ", ritmo mezza " + rt.zone.mezza.txt + ", lento " + rt.zone.z2.txt + "." : "Inserisci distanza e tempo per calcolare i ritmi.";
}
function fcInfo() {
  const el = $("#fcinfo"); if (!el) return; const usa = fonteFC();
  const righe = [["manuali", "A mano", "non inserite"], ["garminCorsa", "Corsa Garmin", "collega Garmin nella scheda Garmin"], ["garminGen", "Generali Garmin", "collega Garmin nella scheda Garmin"], ["app", "APP", "servono FC massima e a riposo"]];
  el.innerHTML = `<div class="tw"><table class="t"><thead><tr><th>Zone FC</th><th>Z1</th><th>Z2</th><th>Z3</th><th>Z4</th><th>Z5</th></tr></thead><tbody>${righe.map(([k, t, vuoto]) => { const z = zoneDi(k); return `<tr${k === usa ? ' style="font-weight:700"' : ""}><td>${esc(t)}${k === usa ? " ✓" : ""}</td>${z ? ZK.map(q => `<td>${z[q][0]}${z[q][1] ? "-" + z[q][1] : "+"}</td>`).join("") : `<td colspan="5" class="mut">${esc(vuoto)}</td>`}</tr>`; }).join("")}</tbody></table></div>
  ${zoneDi(usa) ? "" : `<p class="sub">Le zone scelte non sono disponibili: il piano usa ${esc(zoneStr(zoneFC()) || "nessuna zona")}.</p>`}`;
}

// ---------------- pagina Ritmi ----------------
function progHtml() {
  const pr = progPiano(), D = C.parseNum(S.atleta.rifKm);
  const gara = [...S.gare].filter(g => g.data >= oggi()).sort((a, b) => a.data < b.data ? -1 : 1)[0];
  const agg = `<p class="sub">Dopo ogni gara o test${gara ? " (la prossima: " + esc(gara.nome) + " del " + C.dm(gara.data) + ")" : ""} metti il nuovo tempo in Dati se è migliore: i ritmi di oggi ripartono da lì e la progressione si ricalcola da sola.</p>`;
  if (!pr) { const og = C.obiettiviGara(S.obiettivo), nOg = Object.keys(og).length;
    const perche = !S.piano ? "Serve un piano." : !C.parseTime(S.atleta.rifTempo) || !C.parseNum(S.atleta.rifKm) ? "Manca il tempo di riferimento in Dati." : !nOg ? "Non c'è nessun tempo obiettivo: in Piano → Obiettivo e gare spunta 10 km e/o mezza e scrivi il tempo che vuoi fare (es. 40:00, 1:30:00)." : "I tuoi tempi obiettivo non sono più veloci del livello di oggi (" + C.km(D) + " km in " + C.dur(C.parseTime(S.atleta.rifTempo)) + "): non c'è niente da migliorare. Metti obiettivi più ambiziosi in Piano → Obiettivo e gare.";
    return `<section class="card"><h2>Progressione prevista</h2><p class="sub">Qui e in ogni seduta del piano (riga "A questo punto del piano") vedi dove dovresti essere con il passo lungo la preparazione. ${perche}</p>${agg}</section>`; }
  const righe = [], oggiL = C.monday(oggi());
  for (let l = C.monday(pr.inizio); l <= pr.fine; l = C.add(l, 28)) righe.push(l);
  if (righe[righe.length - 1] < C.monday(pr.arrivo)) righe.push(C.monday(pr.arrivo));
  const cols = [["r10k", "Ritmo 10 km"], ["mezza", "Ritmo mezza"], ["soglia", "Soglia 3+ km"], ["r1000", "1000 m"], ["r400", "400 m"]];
  const attuale = righe.filter(l => l <= oggiL).pop();
  return `<section class="card"><h2>Progressione prevista</h2>
    <p class="sub">I ritmi delle sedute restano quelli di oggi (dal tuo tempo di riferimento). Questa tabella mostra dove dovresti arrivare se migliori come da obiettivo, distanza per distanza (il ritmo 10 km va verso l'obiettivo dei 10 km, quello della mezza verso l'obiettivo della mezza): da ${C.km(D)} km in ${C.dur(pr.T0)} oggi a ${C.dur(pr.T1)}, in modo graduale fino a due settimane prima della fine del piano. In ogni seduta trovi "Ritmo obiettivo" (quello finale, già dalla prima settimana) e "A questo punto del piano" (il passo intermedio della settimana).</p>
    <div class="tw"><table class="t"><thead><tr><th>Dal</th><th>${C.km(D)} km</th>${cols.map(c => `<th>${c[1]}</th>`).join("")}</tr></thead><tbody>
    ${righe.map(l => { const r = pr.al(l); return `<tr${l === attuale ? ' class="ora"' : ""}><td>${C.dm(l)}</td><td>${C.dur(pr.tempoAl(l))}</td>${cols.map(c => `<td>${r.zone[c[0]].txt}</td>`).join("")}</tr>`; }).join("")}
    </tbody></table></div>
    <p class="sub">La colonna ${C.km(D)} km è il tuo livello equivalente sulla distanza di riferimento; ogni ritmo va verso l'obiettivo della distanza più vicina.</p>${agg}</section>`;
}
function pRitmi(m) {
  const rt = C.ritmi(S.atleta, S.regole, S.obiettivo), z = zoneFC();
  m.innerHTML = `
  <section class="card"><h2>Ritmi di riferimento</h2>
  ${rt ? `<p class="sub">Da ${esc(S.atleta.rifGara || "gara di riferimento")}: ${C.km(C.parseNum(S.atleta.rifKm))} km in ${C.durH(C.parseTime(S.atleta.rifTempo))}${C.parseNum(S.atleta.rif2Km) && C.parseTime(S.atleta.rif2Tempo) ? ", e da " + esc(S.atleta.rif2Gara || "un altro tempo recente") + ": " + C.km(C.parseNum(S.atleta.rif2Km)) + " km in " + C.durH(C.parseTime(S.atleta.rif2Tempo)) + " (ogni ritmo dal risultato con la distanza più vicina)" : ""}. Cambia il tempo nella pagina Dati e tutto si ricalcola, piano compreso.</p>
  <div class="tw"><table class="t"><thead><tr><th>Zona</th><th>Da</th><th>A</th><th>Tapis</th><th>Come è calcolata</th></tr></thead><tbody>
  ${C.ZONE.map(([k, n, how]) => `<tr><td>${esc(n)}</td><td>${C.pace(rt.zone[k].lo)}</td><td>${C.pace(rt.zone[k].hi)}</td><td>${C.num1(rt.zone[k].kmh)}${rt.zone[k].cap ? "*" : ""}</td><td class="sub">${esc(how)}</td></tr>`).join("")}
  <tr><td>Trotto nei recuperi</td><td></td><td></td><td>${C.num1(C.parseNum(S.regole.trotto) || 10.5)}</td><td class="sub">Velocità fissa dei recuperi sul tapis</td></tr>
  </tbody></table></div>
  ${rt.og && (rt.og.hm || rt.og.k10 || rt.og.m) ? (() => { const ol = [rt.og.k10 ? "10 km " + C.durH(rt.og.k10) : "", rt.og.hm ? "mezza " + C.durH(rt.og.hm) : "", rt.og.m ? "maratona " + C.durH(rt.og.m) : ""].filter(Boolean).join(", ");
    return rt.recente ? `<p class="sub">Il tuo tempo di riferimento è recente (ultimi ${C.GIORNI_RECENTE} giorni): tutti i ritmi, anche quelli gara, vengono dal tuo livello di oggi. I tuoi obiettivi (${ol}) servono per la progressione: in ogni seduta vedi "A questo punto del piano".</p>`
      : `<p class="sub">Il tuo tempo di riferimento ha più di ${C.GIORNI_RECENTE} giorni: i ritmi gara vengono dal tuo obiettivo (${ol}), gli altri dal tempo di riferimento. Metti in Dati una gara o un test recente per allenarti sui ritmi reali.</p>`; })() : ""}
  <p class="sub">* limitata alla velocità massima del tapis (${C.num1(rt.tmax)} km/h): all'aperto un po' più veloce. Più lunga la ripetuta, più lento il ritmo; le sedute a ritmo gara (10 km, mezza) restano al ritmo della gara qualunque sia la lunghezza.</p>
  <h3>Tempi equivalenti</h3>
  <div class="tw"><table class="t"><thead><tr><th>Distanza</th><th>Tempo previsto</th><th>Passo</th></tr></thead><tbody>
  ${rt.equiv.map(([n, d, t]) => `<tr><td>${n}</td><td>${C.durH(t)}</td><td>${C.pace(t / d)}</td></tr>`).join("")}
  </tbody></table></div>` : `<p>Inserisci il tempo di riferimento nella pagina <a href="#" id="godati">Dati</a>.</p>`}
  </section>
  ${rt && S.piano ? progHtml() : ""}
  ${z ? `<section class="card"><h2>Zone di frequenza cardiaca</h2><div class="tw"><table class="t"><tbody>
    ${[["z1", "Z1 rigenerante"], ["z2", "Z2 lento e lunghi facili"], ["z3", "Z3 ritmo maratona"], ["z4", "Z4 ritmo mezza / soglia"], ["z5", "Z5 sopra soglia"]].map(([k, n]) => `<tr><td>${n}</td><td>${z[k][0]}${z[k][1] ? "-" + z[k][1] : "+"}</td></tr>`).join("")}
  </tbody></table></div></section>` : ""}
  <section class="card"><h2>Calcolatore</h2>
    <div class="grid">
      <label class="fl"><span>Distanza (km)</span><input id="cd" inputmode="decimal" placeholder="21,0975"></label>
      <label class="fl"><span>Tempo</span><input id="ct" placeholder="1:30:00"></label>
      <label class="fl"><span>Passo (min/km)</span><input id="cp" placeholder="4:16"></label>
      <label class="fl"><span>Velocità (km/h)</span><input id="cv" inputmode="decimal" placeholder="14,1"></label>
    </div>
    <p class="sub">Scrivi due valori fra distanza, tempo e passo; oppure solo passo o velocità per convertirli.</p>
    <div id="cres" class="res"></div>
  </section>`;
  if ($("#godati")) $("#godati").onclick = e => { e.preventDefault(); nav("dati"); };
  const calc = (src) => {
    const d = C.parseNum($("#cd").value), t = C.parseTime($("#ct").value);
    let p = C.parseTime($("#cp").value), v = C.parseNum($("#cv").value); const out = [];
    if (src === "cv" && v) { p = 3600 / v; $("#cp").value = C.pace(p); }
    else if (src === "cp" && p) { v = 3600 / p; $("#cv").value = C.num1(v); }
    if (d && t && src !== "cp" && src !== "cv") { p = t / d; $("#cp").value = C.pace(p); $("#cv").value = C.num1(3600 / p); }
    else if (d && p && !t) out.push("Tempo: " + C.durH(d * p));
    else if (d && p && (src === "cp" || src === "cv")) { $("#ct").value = C.durH(d * p); }
    if (d && (t || p)) {
      const T = t || d * p, ex = C.parseNum(S.atleta.riegel) || 1.06;
      out.push("Equivalenze (Riegel " + C.num(ex, 2) + "): " + [[5, "5 km"], [10, "10 km"], [21.0975, "mezza"], [42.195, "maratona"]].map(([k, n]) => n + " " + C.durH(C.equiv(d, T, k, k > 30 ? ex + 0.02 : ex))).join(" · "));
      out.push('<button class="btn sm" id="usarif">Usa come tempo di riferimento</button>');
    }
    $("#cres").innerHTML = out.join("<br>");
    if ($("#usarif")) $("#usarif").onclick = () => {
      const T = t || d * p; const ok = [5, 10, 15, 21.0975, 42.195].find(x => Math.abs(x - d) < 0.05);
      if (!ok) return toast("Come riferimento usa 5, 10, 15 km, mezza o maratona");
      S.atleta.rifKm = String(ok); S.atleta.rifTempo = C.durH(T); save(); toast("Tempo di riferimento aggiornato"); render();
    };
  };
  ["cd", "ct", "cp", "cv"].forEach(k => $("#" + k).addEventListener("input", () => calc(k)));
}

// ---------------- pagina Allenamenti ----------------
let busy = null;
function settimane() { // lunedì di ogni settimana del piano
  const P = S.piano; if (!P) return [];
  const out = []; for (let d = C.monday(P.inizio); d <= P.fine; d = C.add(d, 7)) out.push(d); return out;
}
const sed = d => { const s = S.piano && S.piano.giorni[d]; return s ? Object.assign({ data: d }, s) : { data: d, parti: [] }; };
const DIST = [["m5", "t5", "5 km", 5], ["m10", "t10", "10 km", 10], ["mHM", "tHM", "mezza maratona", 21.0975], ["mM", "tM", "maratona", 42.195]];
const inizioDefault = () => C.monday(C.add(oggi(), 7 - (C.dow(oggi()) === 0 ? 7 : 0)));
function fineObiettivo(o) { // ultimo giorno del piano
  if (o.tipo === "migliora") { const n = Math.round(C.parseNum(o.settimane) || 0); return n > 0 ? C.add(C.monday(o.inizio || inizioDefault()), n * 7 - 1) : ""; }
  return o.data || "";
}
const distScelte = o => DIST.filter(([k]) => o[k]);
const titoloOb = o => o.tipo === "migliora" ? "Migliorare " + (distScelte(o).map(x => x[2]).join(", ") || "?") + (C.parseNum(o.settimane) ? " in " + C.parseNum(o.settimane) + " settimane" : "") : (o.nome || "") + (o.data ? " · " + C.dmy(o.data) : "");
const macroDi = lun => S.piano && (S.piano.macro || []).find(w => w.inizio === lun);
const firmaPiano = () => JSON.stringify({ o: Object.assign({}, S.obiettivo, { note: "" }), r: S.regole, v: [S.atleta.kmMin, S.atleta.kmMax, S.atleta.kmPicco, S.atleta.note] });
const kmExtra = s => (s.extra || []).reduce((t, x) => t + (Number(x.km) || 0), 0);
// km fatti: quelli di Garmin quando ci sono, altrimenti quelli in programma dei giorni segnati come fatti
const kmFatti = lun => { let t = 0; for (let i = 0; i < 7; i++) { const d = C.add(lun, i); if (d > oggi()) break; const s = sed(d), g = ((S.garmin && S.garmin.att && S.garmin.att[d]) || []).filter(a => isCorsaG(a.tipo)); if (g.length) t += g.reduce((x, a) => x + (a.km || 0), 0); else { if (s.fatto) t += C.kmSeduta(s); t += (s.extra || []).filter(x => x.fatto).reduce((x, e) => x + (Number(e.km) || 0), 0); } } return C.rhu(t, 1); };
const kmSett = lun => { let t = 0; for (let i = 0; i < 7; i++) { const s = sed(C.add(lun, i)); t += C.kmSeduta(s) + kmExtra(s); } return C.rhu(t, 1); };
const extraTxt = x => [x.quando, x.tipo, x.km ? C.km(Number(x.km)) + " km" : "", x.durata, x.note].filter(Boolean).join(" · ");

let obAperto = null, wkSel = null;
const MESI = ["gen", "feb", "mar", "apr", "mag", "giu", "lug", "ago", "set", "ott", "nov", "dic"];
const COL = ["#F4CCCC", "#FFFF00", "#FF9900", "#3D85C6", "#6AA84F", "#FF00FF", "#FF0000"];
const COLTXT = ["#111", "#111", "#111", "#fff", "#fff", "#111", "#fff"];
const dLung = d => { const x = C.date(d); return x.getDate() + " " + MESI[x.getMonth()]; };
function pPiano(m) {
  const o = S.obiettivo, P = S.piano;
  const inizioDef = inizioDefault(), fineOb = fineObiettivo(o), mig = o.tipo === "migliora";
  const nSett = fineOb ? Math.ceil((C.days(C.monday(o.inizio || inizioDef), fineOb) + 1) / 7) : null;
  const aperto = obAperto === null ? !P : obAperto;
  const gare = [...S.gare].filter(g => !P || (g.data >= P.inizio && g.data <= P.fine)).length;
  m.innerHTML = `
  <div class="obsum">
    <div><span class="lab">Obiettivo</span><b>${esc(titoloOb(o).trim() || "da impostare")}</b>
      <small>${o.tipo !== "migliora" && o.tempo ? "Tempo obiettivo " + esc(o.tempo) + " · " : ""}${S.gare.length} ${S.gare.length === 1 ? "gara" : "gare"} in programma${P ? " · piano dal " + dLung(P.inizio) + " al " + dLung(P.fine) : ""}</small></div>
    <button class="btn" id="obtog">${aperto ? "Chiudi" : "Obiettivo e gare"}</button>
  </div>
  <div id="obbox" ${aperto ? "" : "hidden"}>
  <section class="card"><h2>Obiettivo</h2><div class="grid">
    ${field(o, "tipo", "Tipo di obiettivo", { select: [["gara", "Una gara precisa"], ["migliora", "Migliorare su una o più distanze"]], onchange: () => pPiano(m), wide: true })}
    ${mig ? `
    ${field(o, "settimane", "Numero di settimane", { im: "numeric", onchange: () => pPiano(m) })}
    <div class="fl wide"><span>Distanze da migliorare (tempo obiettivo facoltativo)</span><div class="grid">
      ${DIST.map(([k, t, n]) => field(o, k, n, { check: 1, onchange: () => pPiano(m) }) + (o[k] ? field(o, t, "Obiettivo " + n, { ph: k === "m5" ? "19:30" : k === "m10" ? "40:30" : k === "mHM" ? "1:30:00" : "3:15:00" }) : "")).join("")}
    </div></div>` : `
    ${field(o, "nome", "Gara obiettivo", { ph: "Es. Mezza di Verona" })}
    ${field(o, "km", "Distanza", { select: [["5", "5 km"], ["10", "10 km"], ["21.0975", "Mezza maratona"], ["42.195", "Maratona"], ["altro", "Altro (scrivi nelle note)"]] })}
    ${field(o, "data", "Data della gara", { type: "date", onchange: () => pPiano(m) })}
    ${field(o, "tempo", "Tempo obiettivo", { ph: "1:30:00" })}`}
    ${field(o, "inizio", "Inizio preparazione", { type: "date", hint: "Vuoto = lunedì prossimo (" + C.dmy(inizioDef) + ")", onchange: () => pPiano(m) })}
    ${field(o, "note", "Note per l'IA", { area: true, wide: true, ph: "Es. punto a correre la seconda metà più forte; settimana del 10/1 sono in viaggio..." })}
  </div>${nSett ? `<p class="hint">${nSett} settimane di preparazione${mig ? ", fino a domenica " + C.dmy(fineOb) + ". L'ultima domenica è pensata per un test a tutta (o una gara, se la aggiungi)" : ""}.</p>` : ""}</section>
  ${regoleHtml(S.regole, "Settimana tipo di questo piano", "Giorni di corsa, qualità e lungo valgono per il piano che segui (sono anche in Dati). Ogni piano salvato tiene i suoi.")}
  <section class="card"><h2>Gare in programma</h2>
    <p class="hint">Importanza A = gara importante (scarico prima), B = allenante ma da correre bene, C = solo allenamento. "Ricalcola" rifà solo le settimane vicine alla gara.</p>
    <div id="gare">${garaLista()}</div>
    <div class="bar"><button class="btn" id="addg">+ Aggiungi gara</button></div>
  </section>
  </div>
  ${P || S.piani.length ? `<div class="pianobar"><div><span class="lab">Piano che segui</span><b>${esc(nomePiano(P))}</b>${S.piani.length ? `<small>${S.piani.length} ${S.piani.length === 1 ? "altro piano salvato" : "altri piani salvati"}</small>` : ""}</div>
    <div class="row"><button class="btn" id="piani">Piani</button>${S.piani.length && P ? `<button class="btn" id="conf">Confronto</button>` : ""}</div></div>` : ""}
  <div class="bar tbar">
    ${P && P.incompleto ? `<button class="btn pri" id="gcont" ${busy ? "disabled" : ""}>Completa il piano</button>` : ""}
    <button class="btn ${P && P.incompleto ? "" : "pri"}" id="gen" ${busy ? "disabled" : ""}>${P ? "Rigenera con l'IA" : "Crea il piano con l'IA"}</button>
    <button class="btn" id="impx">Importa dal foglio</button>
    ${P ? `<button class="btn" id="csv">Esporta CSV</button><button class="btn" id="prnt">Stampa</button>` : ""}
  </div>
  <div id="prog" class="prog" ${busy ? "" : "hidden"}></div>
  ${P && !P.incompleto && !busy && P.firma && P.firma !== firmaPiano() ? `<div class="banner">Hai cambiato obiettivo, regole o volume dopo aver creato il piano. I ritmi sono già aggiornati; per adattare anche le sedute aggiorna le prossime settimane.<div class="row"><button class="btn pri" id="agg">Aggiorna dalle prossime settimane</button><button class="btn" id="aggno">Lascia così</button></div></div>` : ""}
  ${P && P.incompleto && !busy ? `<p class="hint">Piano incompleto. ${progMsg()}.</p>` : ""}
  ${P ? `<div id="weeks"></div>` : S.piani.length ? `<p class="hint">Nuovo piano: imposta qui sopra obiettivo, data di inizio e settimana tipo (giorni di corsa, qualità, lungo), poi tocca "Crea il piano con l'IA". Il piano di prima è salvato in Piani.</p>` : `<p class="hint">Nessun piano ancora: imposta obiettivo e gare, poi lascia che l'IA prepari le tabelle.</p>`}`;
  $("#obtog").onclick = () => { obAperto = !aperto; pPiano(m); };
  $("#addg").onclick = () => garaForm(); bindGC();
  bindGare();
  $("#gen").onclick = () => genera();
  if ($("#gcont")) $("#gcont").onclick = () => genera(true);
  if (busy) progress(busy);
  if ($("#csv")) $("#csv").onclick = csv;
  if ($("#prnt")) $("#prnt").onclick = stampaForm;
  $("#impx").onclick = importaForm;
  if ($("#piani")) $("#piani").onclick = pianiForm;
  if ($("#conf")) $("#conf").onclick = () => nav("confronto");
  if ($("#agg")) $("#agg").onclick = () => genera(false, C.monday(C.add(oggi(), 7)));
  if ($("#aggno")) $("#aggno").onclick = () => { S.piano.firma = firmaPiano(); save(); pPiano(m); };
  if (P) renderWeeks();
}

// ---------------- più piani e confronto ----------------
const clona = x => JSON.parse(JSON.stringify(x));
const KREG = ["corsa", "nQualita", "giornoQ1", "giornoQ2", "giornoQ3", "giornoLungo", "domenicaLibera", "maxFeriale", "lungoMax", "lungoExtra", "defMax", "noteIA"];
const regDi = () => { const o = {}; KREG.forEach(k => { if (S.regole[k] !== undefined) o[k] = clona(S.regole[k]); }); return o; };
function mettiDaParte() { if (!S.piano) return; S.piani.push(Object.assign({}, S.piano, { nome: nomePiano(S.piano), obiettivo: clona(S.obiettivo), regole: regDi() })); S.piano = null; }
const obDi = P => P === S.piano ? S.obiettivo : P && P.obiettivo;
const obTxt = P => { const o = obDi(P); if (!o) return "obiettivo non salvato"; return (titoloOb(o).trim() || "obiettivo da impostare") + (o.tipo !== "migliora" && o.tempo ? " in " + o.tempo : ""); };
function nomePiano(P) { if (!P) return "nessuno"; return P.nome || (P.importato ? "Piano importato dal foglio" : "Piano dell'IA del " + C.dmy(new Date(P.creato || Date.now()).toISOString().slice(0, 10))); }
function pianiForm() {
  const P = S.piano;
  modal(`<h2>I tuoi piani</h2>
    <p class="sub">Segui un piano alla volta: è quello che vedi in Allenamenti e che l'IA modifica. Gli altri restano salvati come sono, con le loro spunte.</p>
    <div class="glist">
      ${P ? `<div class="grow"><div><b>${esc(nomePiano(P))}</b><small>quello che segui · ${dLung(P.inizio)} – ${dLung(P.fine)}${P.incompleto ? " · incompleto" : ""}<br>Obiettivo: ${esc(obTxt(P))}</small></div>
        <div class="gact"><button class="lnk" data-ren="-1">rinomina</button></div></div>` : ""}
      ${S.piani.map((x, i) => `<div class="grow"><div><b>${esc(nomePiano(x))}</b><small>${dLung(x.inizio)} – ${dLung(x.fine)}${x.incompleto ? " · incompleto" : ""}<br>Obiettivo: ${esc(obTxt(x))}</small></div>
        <div class="gact"><button class="lnk" data-usa="${i}">segui questo</button><button class="lnk" data-ren="${i}">rinomina</button><button class="lnk warn" data-delp="${i}">elimina</button></div></div>`).join("")}
    </div>
    <div class="row wrap" style="margin-top:12px">${P ? `<button class="btn pri" id="nuovo">Nuovo piano, stesso obiettivo</button><button class="btn" id="nuovo2">Nuovo piano con un altro obiettivo</button>` : ""}${P && S.piani.length ? `<button class="btn" id="vaiconf">Confronta</button>` : ""}<button class="btn" data-close>Chiudi</button></div>
    ${P ? `<p class="sub">Il piano che segui resta salvato com'è, con il suo obiettivo. Ogni piano ha il suo obiettivo e la sua settimana tipo (giorni di corsa, qualità, lungo); gare in programma, dati, forza e tapis valgono per tutti. Il nuovo piano diventa quello che vedi: per tornare al tuo tocca Piani → "segui questo".</p>` : ""}`, close => {
    $$("[data-usa]").forEach(b => b.onclick = () => {
      if (busy) return toast("Aspetta che finisca la generazione");
      const i = Number(b.dataset.usa), x = S.piani[i];
      S.piani.splice(i, 1); if (S.piano) S.piani.splice(i, 0, Object.assign({}, S.piano, { nome: nomePiano(S.piano), obiettivo: clona(S.obiettivo), regole: regDi() }));
      if (x.obiettivo) S.obiettivo = merge(DEF().obiettivo, x.obiettivo); delete x.obiettivo;
      if (x.regole) Object.assign(S.regole, x.regole); delete x.regole;
      S.piano = x; obAperto = null; save(true); close(); toast("Ora segui: " + nomePiano(x)); render();
    });
    $$("[data-ren]").forEach(b => b.onclick = () => {
      const i = Number(b.dataset.ren), x = i < 0 ? S.piano : S.piani[i];
      const n = prompt("Nome del piano", nomePiano(x)); if (n == null || !n.trim()) return;
      x.nome = n.trim(); save(true); close(); pianiForm(); if (page === "piano" || page === "confronto") render();
    });
    $$("[data-delp]").forEach(b => b.onclick = () => {
      const i = Number(b.dataset.delp), x = S.piani[i];
      if (!confirm("Eliminare \"" + nomePiano(x) + "\"? Non si può annullare.")) return;
      S.piani.splice(i, 1); save(true); close(); pianiForm(); render();
    });
    if ($("#nuovo")) $("#nuovo").onclick = () => { close(); genera(false, null, true); };
    if ($("#nuovo2")) $("#nuovo2").onclick = () => {
      if (busy) return toast("Aspetta che finisca la generazione");
      close(); mettiDaParte(); S.obiettivo.note = ""; obAperto = true; save(true); nav("piano");
      toast("Imposta obiettivo e settimana tipo, poi tocca \"Crea il piano con l'IA\"");
    };
    if ($("#vaiconf")) $("#vaiconf").onclick = () => { close(); nav("confronto"); };
  });
}
let confSel = null;
function statSett(P, lun) {
  const r = { km: 0, q: 0, lungo: 0, gare: [], giorni: [] };
  if (!P || !P.giorni) return r;
  for (let i = 0; i < 7; i++) {
    const d = C.add(lun, i), g = P.giorni[d], s = g ? Object.assign({ data: d }, g) : { data: d, parti: [] };
    const km = C.kmSeduta(s) + kmExtra(s); r.km += km;
    const tipo = C.tipo(s, S.regole), lungo = /lungo/i.test(s.tipo || "") || (i === 5 && km >= 15);
    if (C.isGara(s)) r.gare.push(s.tipo || "gara"); else if (lungo) r.lungo = Math.max(r.lungo, km); else if (C.isQualita(s)) r.q++;
    const cat = C.isGara(s) ? "gara" : lungo ? "lungo" : C.isQualita(s) ? "q" : km > 0 ? "corsa" : "no";
    r.giorni.push({ d, tipo, km, cat });
  }
  r.km = C.rhu(r.km, 1);
  return r;
}
function pConfronto(m) {
  const tutti = [S.piano, ...S.piani].filter(Boolean);
  if (tutti.length < 2) { m.innerHTML = `<section class="card"><h2>Confronto</h2><p class="hint">Serve almeno un altro piano salvato. Vai in Allenamenti → Piani → "Nuovo piano con l'IA".</p><button class="btn" id="back">Torna agli allenamenti</button></section>`; $("#back").onclick = () => nav("piano"); return; }
  if (!confSel || confSel[0] >= tutti.length || confSel[1] >= tutti.length || confSel[0] === confSel[1]) confSel = [0, 1];
  const [A, B] = [tutti[confSel[0]], tutti[confSel[1]]];
  const opt = sel => tutti.map((x, i) => `<option value="${i}" ${i === sel ? "selected" : ""}>${esc(nomePiano(x))}${x === S.piano ? " (segui)" : ""}</option>`).join("");
  let da = C.monday(A.inizio > B.inizio ? A.inizio : B.inizio), a = A.fine < B.fine ? A.fine : B.fine;
  const comune = da <= a; if (!comune) { da = C.monday(A.inizio < B.inizio ? A.inizio : B.inizio); a = A.fine > B.fine ? A.fine : B.fine; }
  const oggiL = C.monday(oggi()), sett = [];
  for (let l = da; l <= a; l = C.add(l, 7)) sett.push(l);
  let totA = 0, totB = 0, qA = 0, qB = 0, nA = 0, nB = 0;
  const righe = sett.map(l => {
    const x = statSett(A, l), y = statSett(B, l);
    if (x.km) { totA += x.km; qA += x.q; nA++; } if (y.km) { totB += y.km; qB += y.q; nB++; }
    const dk = C.rhu(y.km - x.km, 1), diffKm = Math.abs(dk) >= 5, diffQ = x.q !== y.q, diffL = Math.abs(y.lungo - x.lungo) >= 3;
    const cella = (s, alt, w) => `<td class="${w ? "dif" : ""}">${s}</td>`;
    const gare = [...new Set(x.gare.concat(y.gare))];
    return `<tr class="${l === oggiL ? "ora" : ""}" data-w="${l}"><td><b>${C.dm(l)}</b>${gare.length ? `<br><small class="g">${esc(gare.join(", "))}</small>` : ""}</td>
      ${cella(x.km ? C.km(x.km) : "–")}${cella(y.km ? C.km(y.km) : "–", 0, diffKm)}
      ${cella(x.q)}${cella(y.q, 0, diffQ)}
      ${cella(x.lungo ? C.km(x.lungo) : "–")}${cella(y.lungo ? C.km(y.lungo) : "–", 0, diffL)}</tr>
      <tr class="det" data-dw="${l}" hidden><td colspan="7"><div class="cgr"><b></b><b>${esc(nomePiano(A))}</b><b>${esc(nomePiano(B))}</b>
      ${x.giorni.map((g, i) => { const h = y.giorni[i], dv = g.cat !== h.cat || Math.abs(g.km - h.km) >= 2; return `<span>${C.GG[i]} ${C.dm(g.d)}</span><span>${esc(g.tipo)}${g.km ? " · " + C.km(g.km) + " km" : ""}</span><span class="${dv ? "dif" : ""}">${esc(h.tipo)}${h.km ? " · " + C.km(h.km) + " km" : ""}</span>`; }).join("")}</div></td></tr>`;
  }).join("");
  const media = (t, n) => n ? C.km(C.rhu(t / n, 1)) : "–";
  m.innerHTML = `<section class="card"><h2>Confronto</h2>
    <div class="grid"><label class="fl"><span>Piano A</span><select id="ca">${opt(confSel[0])}</select></label><label class="fl"><span>Piano B</span><select id="cb">${opt(confSel[1])}</select></label></div>
    <div class="tiles"><div class="tile"><small>Obiettivo A</small><span>${esc(obTxt(A))}</span></div><div class="tile"><small>Obiettivo B</small><span>${esc(obTxt(B))}</span></div></div>
    <div class="tiles"><div class="tile"><small>Media km/settimana</small><b>${media(totA, nA)} / ${media(totB, nB)}</b><small>A / B</small></div>
    <div class="tile"><small>Sedute di qualità (oltre al lungo)</small><b>${qA} / ${qB}</b><small>A / B in tutto</small></div></div>
    <p class="hint">${comune ? "Settimane in comune ai due piani: dal " + dLung(da) + " al " + dLung(a) + "." : "I due piani non hanno settimane in comune: li vedi uno dopo l'altro."}</p>
    <p class="hint">In giallo le differenze di B rispetto ad A: almeno 5 km in settimana, un numero diverso di qualità o 3 km di lungo. Tocca una settimana per vedere i giorni affiancati: lì è in giallo il giorno con un tipo di seduta diverso (qualità, lungo, lenta, riposo) o almeno 2 km di differenza.</p>
    <div class="ctab"><table><thead><tr><th>Sett.</th><th>Km A</th><th>Km B</th><th>Q A</th><th>Q B</th><th>Lungo A</th><th>Lungo B</th></tr></thead><tbody>${righe}</tbody></table></div>
    <div class="bar"><button class="btn" id="back">Torna agli allenamenti</button><button class="btn" id="piani2">Piani</button></div></section>`;
  $("#ca").onchange = e => { confSel = [Number(e.target.value), confSel[1]]; if (confSel[0] === confSel[1]) confSel[1] = confSel[0] ? 0 : 1; pConfronto(m); };
  $("#cb").onchange = e => { confSel = [confSel[0], Number(e.target.value)]; if (confSel[0] === confSel[1]) confSel[0] = confSel[1] ? 0 : 1; pConfronto(m); };
  $$("tr[data-w]").forEach(r => r.onclick = () => { const t = $(`tr[data-dw="${r.dataset.w}"]`); t.hidden = !t.hidden; });
  $("#back").onclick = () => nav("piano"); $("#piani2").onclick = pianiForm;
  const o = $("tr.ora"); if (o) setTimeout(() => o.scrollIntoView({ block: "center" }), 50);
}

// ---------------- lettura dei grafici a barre velocità/tempo ----------------
// Legge un grafico a barre velocità/tempo (Kinomap e simili) dai pixel: barre colorate, righe della griglia e tacche dell'asse x.
// Regge screenshot ridimensionati e JPEG (bordi sfumati). La scala (valori delle etichette) la dà chi chiama.
function analizzaGrafico(img) {
  const { width: W, height: H, data: D } = img;
  const P = (x, y) => { const i = (y * W + x) * 4; return [D[i], D[i + 1], D[i + 2]]; };
  const satC = c => { const mx = Math.max(...c), mn = Math.min(...c); return mx > 110 && (mx - mn) / mx > 0.33; };
  const sat = (x, y) => satC(P(x, y));
  const grigio = (x, y) => { const c = P(x, y), mx = Math.max(...c), mn = Math.min(...c); return mx - mn < 30 && mx < 248 && mx > 100; };
  const dist = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);
  const gruppi = v => { const o = []; let g = []; v.forEach(x => { if (g.length && x - g[g.length - 1] > 2) { o.push(g); g = []; } g.push(x); }); if (g.length) o.push(g); return o.map(q => q.reduce((s, x) => s + x, 0) / q.length); };
  // base delle barre: la riga più in basso della prima corsa colorata dall'alto, la più comune tra le colonne
  const cnt = {};
  for (let x = 0; x < W; x++) { let y = 0; while (y < H && !sat(x, y)) y++; if (y >= H) continue; let n = 0; while (y < H && sat(x, y)) { y++; n++; } if (n >= 3) cnt[y - 1] = (cnt[y - 1] || 0) + 1; }
  const ks = Object.keys(cnt).map(Number); if (!ks.length) return null;
  const base = ks.sort((a, b) => cnt[b] - cnt[a])[0]; if (cnt[base] < 20) return null;
  // ogni colonna di barra: colore vicino alla base e cima dove il colore cambia
  const col = new Array(W).fill(null);
  for (let x = 0; x < W; x++) {
    if (!sat(x, base - 1) || !sat(x, base - 2)) continue;
    const c0 = P(x, base - 2); let y = base - 2; while (y > 0 && dist(P(x, y - 1), c0) < 70) y--;
    if (base - y < 3) continue; col[x] = { c: c0, top: y };
  }
  const seg = []; let cur = null;
  for (let x = 0; x < W; x++) {
    const k = col[x]; if (!k) { if (cur) { seg.push(cur); cur = null; } continue; }
    if (cur && dist(k.c, cur.c) < 110 && Math.abs(k.top - cur.tops[cur.tops.length - 1]) <= Math.max(3, 0.04 * (base - k.top))) { cur.x2 = x; cur.tops.push(k.top); cur.cs.push(k.c); if (cur.cs.length === 3) cur.c = k.c; continue; }
    if (cur) seg.push(cur); cur = { x1: x, x2: x, c: k.c, tops: [k.top], cs: [k.c] };
  }
  if (cur) seg.push(cur);
  // le colonne di passaggio (bordi sfumati) le riassorbo nei vicini
  let s2 = seg.filter(q => q.x2 - q.x1 >= 1);
  const larghezza = s2.length ? Math.max(...s2.map(q => q.x2)) - Math.min(...s2.map(q => q.x1)) : 0;
  s2 = s2.filter(q => q.x2 - q.x1 + 1 >= Math.max(3, larghezza / 500));
  const barre = [];
  s2.forEach(q => { const t = q.tops.slice().sort((a, b) => a - b), top = t[Math.floor(t.length / 2)]; q.c = q.cs[Math.floor(q.cs.length / 2)]; const p = barre[barre.length - 1];
    // stessa barra spezzata da un artefatto: la riunisco (un vero separatore bianco è più largo di un bordo sfumato)
    if (p && q.x1 - p.x2 <= 3 && dist(p.c, q.c) < 110 && Math.abs(p.top - top) <= Math.max(2, 0.03 * (base - top)) && !p.sep(q)) { p.x2 = q.x2; return; }
    barre.push({ x1: q.x1, x2: q.x2, top, c: q.c, sep: r => { for (let x = Math.round(barre[barre.length - 1].x2) + 1; x < r.x1; x++) if (!sat(x, base - 3)) return true; return false; } }); });
  for (let i = 1; i < barre.length; i++) { const g = barre[i].x1 - barre[i - 1].x2 - 1; if (g > 0 && g <= 5) { barre[i - 1].x2 += g / 2; barre[i].x1 -= g / 2; } }
  barre.forEach(b => delete b.sep);
  if (barre.length < 2) return null;
  const x0 = barre[0].x1, xN = barre[barre.length - 1].x2;
  // tacche dell'asse x: colonnine scure sotto la base, isolate
  const tac = [];
  for (let x = Math.max(2, Math.floor(x0) - 8); x < Math.min(W - 2, Math.ceil(xN) + 8); x++) {
    let n = 0, lato = 0;
    for (let y = base + 3; y < Math.min(H, base + 10); y++) { if (Math.max(...P(x, y)) < 238 && !sat(x, y)) n++; if (Math.max(...P(x - 3, y)) < 238 && Math.max(...P(x + 3, y)) < 238) lato++; }
    if (n >= 3 && lato < 2) tac.push(x);
  }
  // righe della griglia: grigie appena fuori dalle barre (a sinistra o a destra)
  const cand = [];
  for (let y = 0; y < base - 3; y++) { let n = 0, t = 0; for (const x of [x0 - 2, x0 - 3, x0 - 4, xN + 2, xN + 3, xN + 4]) { const xi = Math.round(x); if (xi >= 0 && xi < W) { t++; if (grigio(xi, y)) n++; } } if (t && n >= Math.max(2, t / 2)) cand.push(y); }
  let tacche = gruppi(tac);
  if (tacche.length >= 3) { const ds = tacche.slice(1).map((x, i) => x - tacche[i]).sort((p, q) => p - q), d = ds[Math.floor(ds.length / 2)]; const t0 = tacche.find(x => tacche.some(y => Math.abs(y - x - d) < 3)); tacche = tacche.filter(x => { const k = (x - t0) / d; return k > -0.1 && Math.abs(k - Math.round(k)) < 0.12; }); }
  let zero = base + 0.5; const xz = Math.round(x0) + 3; for (let y = base + 1; y <= base + 3 && y < H; y++) if (Math.max(...P(xz, y)) < 238 && !sat(xz, y)) { zero = y; break; }
  return { W, H, base, zero, barre, tacche, righe: gruppi(cand) };
}
// con i valori delle etichette: x (secondi tra due tacche) e y (km/h tra due righe della griglia)
function scalaGrafico(a, passoX, passoY, nY) {
  if (!a) return null;
  let sx = null, x0 = a.barre[0].x1;
  const t = a.tacche; if (t.length >= 3) { const d1 = t[1] - t[0], n = Math.round((t[t.length - 1] - t[0]) / (d1 || 1)), d = n ? (t[t.length - 1] - t[0]) / n : 0; if (d > 0) { sx = passoX / d; if (Math.abs(t[0] - x0) < d / 2) x0 = t[0]; } }
  // y: righe della griglia a passo regolare dallo zero; se ce n'è una sola utile, è quella dell'etichetta più alta subito sopra la barra più alta
  let sy = null, best = 0;
  const z = a.zero, alta = Math.min(...a.barre.map(q => q.top)), sopra = a.righe.filter(y => y < a.base - 3).sort((p, q) => q - p);
  for (const y1 of sopra) {
    const d = z - y1, ok = sopra.filter(y => { const k = (z - y) / d; return Math.round(k) >= 1 && (!nY || Math.round(k) <= nY) && Math.abs(k - Math.round(k)) * d < Math.max(3, d * 0.03); });
    if (ok.length >= 2 && ok.length > best) { best = ok.length; const kmax = Math.max(...ok.map(y => Math.round((z - y) / d))); const ytop = Math.min(...ok.filter(y => Math.round((z - y) / d) === kmax)); sy = passoY * kmax / (z - ytop); }
  }
  if (!sy && nY) { const y = sopra.filter(y => y < alta - 1).sort((p, q) => q - p)[0]; if (y != null) sy = passoY * nY / (z - y); }
  return { sx, sy, x0 };
}
// da pixel a segmenti (secondi, km/h) e raggruppo le ripetizioni consecutive
function segmentiGrafico(a, sc) {
  if (!a || !sc || !sc.sx || !sc.sy) return null;
  const s = a.barre.map(q => ({ sec: (q.x2 + 1 - q.x1) * sc.sx, v: (a.zero - q.top) * sc.sy }));
  const ug = (p, q) => Math.abs(p.v - q.v) <= Math.max(0.25, 1.5 * sc.sy) && Math.abs(p.sec - q.sec) <= Math.max(4, 1.6 * sc.sx, 0.1 * Math.max(p.sec, q.sec));
  const out = []; let i = 0;
  while (i < s.length) {
    let best = { p: 1, k: 1 };
    for (const p of [1, 2, 3]) { let k = 1; while (i + (k + 1) * p <= s.length && [...Array(p)].every((_, j) => ug(s[i + j], s[i + k * p + j]))) k++; if (k >= 2 && p * k > best.p * best.k) best = { p, k }; }
    for (let j = 0; j < best.p; j++) { const g = [...Array(best.k)].map((_, r) => s[i + r * best.p + j]); const sec = g.reduce((t, x) => t + x.sec, 0) / g.length, v = g.reduce((t, x) => t + x.v, 0) / g.length; out.push({ sec: Math.max(5, Math.round(sec / 5) * 5), v: Math.round(v * 10) / 10, rip: best.k }); }
    i += best.p * best.k;
  }
  return out;
}

// ---------------- calcolatore a blocchi (e Kinomap) ----------------
// "4:15" = ritmo al km; "14,1" = km/h. Durata "5", "5:00" o "1:05:00" (minuti se è un numero solo).
const durSec = t => { t = String(t || "").trim(); if (!t) return 0; if (/^\d+([.,]\d+)?$/.test(t)) return Math.round(C.parseNum(t) * 60); return C.parseTime(t) || 0; };
const velKmh = v => { v = String(v || "").trim().replace(/\s*(km\/h|\/km|min\/km)$/i, ""); if (!v) return 0; if (v.includes(":")) { const s = C.parseTime(v); return s ? 3600 / s : 0; } return C.parseNum(v) || 0; };
const BLK = () => ({ nome: "", dur: "", vel: "", rip: "1" });
function kmBlocco(b) { const s = durSec(b.dur), v = velKmh(b.vel), n = Math.max(1, Math.round(C.parseNum(b.rip) || 1)); return { s: s * n, km: s && v ? s / 3600 * v * n : 0, v, n }; }
function pBlocchi(m) {
  const B = S.blocchi; if (!Array.isArray(B.righe) || !B.righe.length) B.righe = [BLK()];
  const riga = (b, i) => { const r = kmBlocco(b); return `<div class="blk" data-i="${i}">
      <input class="bn" data-k="nome" placeholder="Blocco ${i + 1}" value="${esc(b.nome)}">
      <label><span>Durata</span><input data-k="dur" placeholder="5:00" value="${esc(b.dur)}"></label>
      <label><span>Ritmo o km/h</span><input data-k="vel" placeholder="4:15 o 14,1" value="${esc(b.vel)}"></label>
      <label><span>Volte</span><input data-k="rip" inputmode="numeric" value="${esc(b.rip)}"></label>
      <div class="bk"><b data-km="${i}">${r.km ? C.num(r.km, 2) + " km" : "–"}</b><small data-inf="${i}">${r.v ? C.pace(3600 / r.v) + "/km · " + C.num1(r.v) + " km/h" : ""}</small></div>
      <div class="ba"><button class="lnk" data-up="${i}" ${i ? "" : "disabled"}>su</button><button class="lnk" data-dup="${i}">duplica</button><button class="lnk warn" data-rm="${i}">togli</button></div></div>`; };
  m.innerHTML = `<section class="card"><div class="row" style="justify-content:space-between;align-items:center"><h2>Calcolatore a blocchi</h2><button class="btn" id="bnew">Nuovo allenamento</button></div>
    <p class="sub">Per ogni blocco scrivi la durata e il ritmo (4:15 = minuti al km) oppure la velocità (14,1 = km/h, come sul tapis). "Volte" ripete il blocco. Puoi aggiungerne quanti vuoi.</p>
    <div id="blks">${B.righe.map(riga).join("")}</div>
    <div class="bar"><button class="btn" id="badd">+ Aggiungi blocco</button><button class="btn" id="bclr">Nuovo allenamento</button></div>
    <label class="fl"><span>Durata totale dell'allenamento (facoltativa, per controllo)</span><input id="bdt" placeholder="es. 45:00" value="${esc(B.durTot || "")}"></label>
    <div id="bchk"></div>
    <div class="tiles"><div class="tile"><small>Totale</small><b id="btot">–</b><small id="btot2"></small></div><div class="tile"><small>Ritmo medio</small><b id="bmed">–</b><small id="bmed2"></small></div></div>
  </section>
  <section class="card"><h2>Tempo per una distanza</h2>
    <p class="sub">Scrivi i km e il passo, in minuti al km oppure in km/h: l'altro si aggiorna da solo.</p>
    <div class="grid">
      <label class="fl"><span>Km</span><input id="tkm" inputmode="decimal" placeholder="es. 10" value="${esc(B.tKm || "")}"></label><div></div>
      <label class="fl"><span>Passo (min/km)</span><input id="tpa" placeholder="es. 4:15" value="${esc(B.tPa || "")}"></label>
      <label class="fl"><span>Velocità (km/h)</span><input id="tkh" inputmode="decimal" placeholder="es. 14,1" value="${esc(B.tKh || "")}"></label>
    </div>
    <div class="tiles"><div class="tile"><small>Tempo</small><b id="tres">–</b><small id="tres2"></small></div></div>
  </section>
  <section class="card"><h2>Da Kinomap</h2>
    <p class="sub">Kinomap non permette ad altre app di leggere i tuoi allenamenti: non ha un collegamento pubblico. Puoi però caricare uno screenshot dell'allenamento: legge sia l'elenco dei segmenti sia il grafico a barre velocità/tempo (con gli assi numerati): le barre vengono misurate al pixel. Se nello screenshot c'è la durata totale, l'app controlla che la somma torni; se non c'è, scrivila tu nel campo \"Durata totale\" sopra.</p>
    <div class="bar"><button class="btn pri" id="kimg">Carica screenshot</button><input type="file" id="kfile" accept="image/*" hidden></div>
    <label class="chk"><input type="checkbox" id="kint" ${B.velInt === false ? "" : "checked"}> Nei grafici, velocità a km/h interi (il mio editor usa solo valori tondi)</label>
    <p class="sub">Oppure incolla i segmenti, uno per riga (es. "5:00 11,2" oppure "3x 3:00 15 km/h"):</p>
    <textarea id="ktxt" rows="4" placeholder="10:00 11,2&#10;5x 3:00 15,0&#10;5x 1:30 10,5&#10;10:00 11,2"></textarea>
    <div class="bar"><button class="btn" id="kpaste">Metti nei blocchi</button></div>
    <div id="kres" class="sub"></div>
  </section>`;
  const tot = () => {
    let s = 0, km = 0; B.righe.forEach((b, i) => { const r = kmBlocco(b); s += r.s; km += r.km; const e = $(`[data-km="${i}"]`); if (e) e.textContent = r.km ? C.num(r.km, 2) + " km" : "–"; const f = $(`[data-inf="${i}"]`); if (f) f.textContent = r.v ? C.pace(3600 / r.v) + "/km · " + C.num1(r.v) + " km/h" : ""; });
    $("#btot").textContent = km ? C.num(km, 2) + " km" : "–"; $("#btot2").textContent = s ? "in " + C.dur(s) : "";
    $("#bmed").textContent = km ? C.pace(s / km) + "/km" : "–"; $("#bmed2").textContent = km ? C.num1(km / s * 3600) + " km/h" : "";
    const dt = durSec(B.durTot), diff = s - dt;
    $("#bchk").innerHTML = dt && s && Math.abs(diff) > 5 ? `<div class="banner">La somma dei blocchi è ${C.dur(s)}, ma l'allenamento dura ${C.dur(dt)}: ${diff < 0 ? "mancano " + C.dur(-diff) : "ci sono " + C.dur(diff) + " in più"}. Controlla i blocchi (durate e "Volte"), soprattutto se vengono da uno screenshot.</div>`
      : dt && s ? `<p class="sub ok">La somma dei blocchi torna con la durata totale (${C.dur(dt)}).</p>` : "";
  };
  $("#bdt").addEventListener("input", e => { B.durTot = e.target.value; save(); tot(); });
  $$("#blks input").forEach(el => el.addEventListener("input", () => { const i = Number(el.closest(".blk").dataset.i); B.righe[i][el.dataset.k] = el.value; save(); tot(); }));
  $$("[data-rm]").forEach(b => b.onclick = () => { B.righe.splice(Number(b.dataset.rm), 1); save(); pBlocchi(m); });
  $$("[data-dup]").forEach(b => b.onclick = () => { const i = Number(b.dataset.dup); B.righe.splice(i + 1, 0, Object.assign({}, B.righe[i])); save(); pBlocchi(m); });
  $$("[data-up]").forEach(b => b.onclick = () => { const i = Number(b.dataset.up); if (!i) return; const x = B.righe[i]; B.righe[i] = B.righe[i - 1]; B.righe[i - 1] = x; save(); pBlocchi(m); });
  $("#badd").onclick = () => { B.righe.push(BLK()); save(); pBlocchi(m); const x = $$("#blks .blk").pop(); if (x) x.querySelector('[data-k="dur"]').focus(); };
  const nuovo = () => { if (B.righe.some(b => b.dur || b.vel || b.nome) && !confirm("Cancellare i blocchi e iniziare un nuovo allenamento?")) return; B.righe = [BLK()]; B.durTot = ""; save(); pBlocchi(m); toast("Pronto per un nuovo allenamento"); };
  $("#bclr").onclick = nuovo; $("#bnew").onclick = nuovo;
  const metti = (righe, fonte) => { const n = righe.filter(r => durSec(r.dur) && velKmh(r.vel)); if (!n.length) { $("#kres").textContent = "Non ho trovato segmenti con durata e velocità."; return; }
    B.righe = n.map(r => ({ nome: r.nome || "", dur: r.dur, vel: r.vel, rip: String(r.rip || 1) })); save(); pBlocchi(m); toast(n.length + " blocchi da " + fonte + ": controllali"); };
  $("#kpaste").onclick = () => {
    const righe = $("#ktxt").value.split(/\n+/).map(l => l.trim()).filter(Boolean).map(l => {
      const rip = (l.match(/(\d+)\s*[x×]/i) || [])[1] || "1"; const t = l.replace(/(\d+)\s*[x×]/i, " ");
      const tempi = t.match(/\d{1,2}:\d{2}(:\d{2})?/g) || [], kmh = t.match(/(\d{1,2}[.,]\d)\s*(km\/h)?|(\d{1,2})\s*km\/h/i);
      const dur = tempi[0] || ((t.match(/(\d+)\s*(min|')/i) || [])[1] || "");
      const vel = kmh ? (kmh[1] || kmh[3]) : tempi[1] || "";
      return { dur, vel, rip };
    });
    metti(righe, "testo");
  };
  $("#kimg").onclick = () => $("#kfile").click();
  $("#kint").onchange = e => { B.velInt = e.target.checked; save(); };
  $("#kfile").onchange = async e => {
    const f = e.target.files[0]; if (!f) return; if (!gkey) return askKey();
    $("#kres").textContent = "Leggo lo screenshot...";
    try {
      const data = await new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1]); r.onerror = ko; r.readAsDataURL(f); });
      // 1) i pixel: barre, griglia e tacche dell'asse del tempo
      let pix = null;
      try {
        const bm = await createImageBitmap(f), cv = document.createElement("canvas"); cv.width = bm.width; cv.height = bm.height;
        const cx = cv.getContext("2d", { willReadFrequently: true }); cx.drawImage(bm, 0, 0); pix = analizzaGrafico(cx.getImageData(0, 0, cv.width, cv.height));
        if (pix && (pix.barre.length < 3 || pix.barre[pix.barre.length - 1].x2 - pix.barre[0].x1 < pix.W * 0.3)) pix = null;
      } catch (x) { pix = null; }
      // 2) l'IA legge i numeri scritti: segmenti in chiaro e valori degli assi
      const o = await gemini(`Leggi questa immagine di un allenamento strutturato per tapis roulant (Kinomap o simile) e trascrivi i segmenti.
REGOLE:
- Usa SOLO numeri scritti nell'immagine (etichette, elenchi, tabelle, didascalie del grafico). Non stimare mai durate o velocità dall'altezza o dalla larghezza delle barre.
- Se un segmento nel grafico non ha i suoi numeri scritti, non inventarlo: segnalalo in "dubbi".
- Ordine: dall'inizio alla fine. Ogni segmento ripetuto va scritto una volta con "rip" uguale al numero di ripetizioni SOLO se l'immagine indica esplicitamente la ripetizione (es. "x5", "5 volte", "Ripeti 5"); se invece i segmenti sono tutti disegnati/elencati uno per uno, scrivili uno per uno con rip 1. Non contare due volte la stessa cosa.
- Una serie che alterna veloce e recupero (es. "5x [3:00 a 15 + 1:30 a 10,5]") scrivila come due segmenti consecutivi, entrambi con rip 5.
- "dur" nel formato m:ss o h:mm:ss. "vel" in km/h con la virgola (es. "14,5"); se è scritto un passo min/km, metti "m:ss". Ignora l'inclinazione.
- "totale": la durata totale dell'allenamento se è scritta nell'immagine (es. "45:00", "1h05"), altrimenti "".
- "assi": se c'è un grafico con assi numerati, i valori delle etichette. "x": l'elenco delle etichette dell'asse del tempo da sinistra (es. [0,250,500]) e "xUnita" ("s" secondi o "min" minuti); "y": l'elenco delle etichette dell'asse verticale dal basso (es. [0,10,20]) e "yUnita" ("kmh" velocità, "passo" min/km, "pendenza" o "altro"). Se non c'è un grafico, "assi": null.
Rispondi SOLO con JSON: {"totale":"m:ss o h:mm:ss o vuoto","segmenti":[{"nome":"breve","dur":"m:ss","vel":"14,5","rip":1}],"assi":{"x":[0,250],"xUnita":"s","y":[0,10,20],"yUnita":"kmh"},"dubbi":"cosa non si leggeva bene, o vuoto"}`, null, { mime: f.type || "image/jpeg", data });
      if (o.totale && durSec(o.totale)) B.durTot = String(o.totale);
      // 3) se c'è un grafico velocità/tempo leggibile, uso i pixel (precisi); altrimenti i numeri letti dall'IA
      const ax = o.assi || null, passo = v => Array.isArray(v) && v.length >= 2 ? Number(v[1]) - Number(v[0]) : null;
      let px = null;
      if (pix && ax && ax.yUnita === "kmh" && passo(ax.x) > 0 && passo(ax.y) > 0) {
        const sc = scalaGrafico(pix, passo(ax.x) * (ax.xUnita === "min" ? 60 : 1), passo(ax.y), ax.y.length - 1);
        px = segmentiGrafico(pix, sc);
      }
      const nSeg = (o.segmenti || []).filter(r => durSec(r.dur) && velKmh(r.vel)).length;
      if (px && px.length && nSeg < 2) {
        const vmax = Math.max(...px.map(x => x.v)), vmin = Math.min(...px.map(x => x.v));
        if (B.velInt !== false) px.forEach(x => { x.v = Math.round(x.v); });
        const nome = (x, i) => i === 0 && x.rip === 1 && x.sec >= 180 ? "Riscaldamento" : i === px.length - 1 && x.rip === 1 && x.sec >= 180 ? "Defaticamento" : x.v >= vmax - 0.3 && vmax - vmin > 2 ? (x.sec <= 30 ? "Allungo" : "Veloce") : "Recupero";
        const tot = px.reduce((s2, x) => s2 + x.sec * x.rip, 0);
        if (!o.totale) B.durTot = C.dur(tot);
        metti(px.map((x, i) => ({ nome: nome(x, i), dur: C.dur(x.sec), vel: C.num1(x.v), rip: x.rip })), "grafico");
        setTimeout(() => { const k = $("#kres"); if (k) k.textContent = "Letto dal grafico misurando le barre: durate arrotondate a 5 secondi, velocità " + (B.velInt !== false ? "a km/h interi" : "al decimo (precisione circa ±0,3 km/h)") + ". Totale " + C.dur(tot) + "."; }, 50);
      } else {
        metti(o.segmenti || [], "screenshot"); if (o.dubbi) setTimeout(() => { const k = $("#kres"); if (k) k.textContent = "Dubbi dell'IA: " + String(o.dubbi).slice(0, 300); }, 50);
      }
    } catch (err) { $("#kres").textContent = "Non sono riuscito a leggerlo: " + err.message; }
    e.target.value = "";
  };
  const tcalc = () => {
    const km = C.parseNum($("#tkm").value), v = velKmh($("#tkh").value);
    $("#tres").textContent = km && v ? C.durH(km / v * 3600) : "–";
    $("#tres2").textContent = km && v ? C.km(km) + " km a " + C.pace(3600 / v) + "/km (" + C.num1(v) + " km/h)" : "";
  };
  $("#tkm").addEventListener("input", e => { B.tKm = e.target.value; save(); tcalc(); });
  $("#tpa").addEventListener("input", e => { B.tPa = e.target.value; const s2 = C.parseTime(e.target.value); B.tKh = s2 && e.target.value.includes(":") ? C.num(3600 / s2, 2) : ""; $("#tkh").value = B.tKh; save(); tcalc(); });
  $("#tkh").addEventListener("input", e => { B.tKh = e.target.value; const v = C.parseNum(e.target.value); B.tPa = v ? C.pace(3600 / v) : ""; $("#tpa").value = B.tPa; save(); tcalc(); });
  tcalc(); tot();
}

// ---------------- Garmin (Personal API) ----------------
// Il browser di solito non può chiamare Garmin direttamente (CORS): si passa da un piccolo "ponte",
// uno script Google che l'atleta pubblica sul suo account. Lo script accetta solo indirizzi Garmin.
const GHOST = "https://personal.connectapi.garmin.com";
const PONTE_JS = `// Ponte Garmin per l'app Corsa: inoltra solo richieste a personal.connectapi.garmin.com
function doPost(e) {
  var r = JSON.parse(e.postData.contents);
  if (!/^https:\\/\\/personal\\.connectapi\\.garmin\\.com\\//.test(r.url)) return out({ status: 400, body: "solo Garmin" });
  var opt = { method: r.method || "get", headers: r.headers || {}, muteHttpExceptions: true };
  if (r.body) { opt.payload = r.body; opt.contentType = "application/json"; }
  var res = UrlFetchApp.fetch(r.url, opt);
  return out({ status: res.getResponseCode(), body: res.getContentText() });
}
function out(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }`;
let gTok = null, gBusy = false, gSett = null;
try { gTok = JSON.parse(localStorage.getItem("corsa-gtok") || "null"); } catch (e) {}
async function gHttp(url, opt) {
  const G = S.garmin;
  // 1) diretto; 2) ponte
  if (!G.ponte) {
    try { const r = await fetch(url, { method: opt.method || "GET", headers: opt.headers }); return { status: r.status, body: await r.text() }; }
    catch (e) { throw new Error("Il browser non può chiamare Garmin direttamente: serve il ponte (vedi sotto)"); }
  }
  if (/script\.google\.com\/home\/projects|\/edit\b/.test(G.ponte) || !/\/macros\/s\/[^/]+\/exec/.test(G.ponte)) throw new Error("L'indirizzo del ponte non è giusto: hai incollato l'indirizzo dell'editor dello script. Serve quello del deployment: nello script tocca Esegui il deployment → Nuovo deployment → App web, poi copia l'URL dell'app web, che inizia con https://script.google.com/macros/s/ e finisce con /exec");
  let r;
  try { r = await fetch(G.ponte, { method: "POST", body: JSON.stringify({ url, method: opt.method || "get", headers: opt.headers || {} }) }); }
  catch (e) { throw new Error("Non riesco a raggiungere il ponte. Controlla che nel deployment \"Chi può accedere\" sia \"Chiunque\" e di aver copiato l'URL dell'app web (…/exec)"); }
  if (!r.ok) throw new Error("Il ponte non risponde (" + r.status + "): controlla l'indirizzo e che sia pubblicato per 'Chiunque'");
  const t = await r.text(); try { return JSON.parse(t); } catch (e) { throw new Error("Risposta del ponte non valida: è pubblicato come app web?"); }
}
async function gToken() {
  if (gTok && gTok.exp > Date.now() + 60000) return gTok.t;
  const key = String(S.garmin.key || "").trim(); if (!key) throw new Error("Inserisci la chiave Personal API di Garmin");
  const r = await gHttp(GHOST + "/personalapitoken-service/personal-api/personal-api-key/token", { method: "post", headers: { Authorization: "ApiKey " + key, Accept: "*/*" } });
  if (r.status === 401 || r.status === 403) throw new Error("Garmin rifiuta la chiave: è scaduta o copiata male? Creane una nuova in Garmin Connect");
  if (r.status !== 200) throw new Error("Garmin risponde " + r.status + " alla richiesta del token");
  // Garmin risponde con il token "nudo" (a volte JSON con il token dentro)
  const raw = String(r.body || "").trim(); let t = "", j = null;
  try { j = JSON.parse(raw); } catch (e) {}
  t = typeof j === "string" ? j : j && typeof j === "object" ? (j.access_token || j.accessToken || j.token || "") : raw.replace(/^"|"$/g, "");
  if (!t) throw new Error("Garmin non ha dato il token");
  let exp = 0; try { exp = JSON.parse(atob(t.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).exp * 1000; } catch (e) {}
  gTok = { t, exp: exp || Date.now() + 3600e3 }; try { localStorage.setItem("corsa-gtok", JSON.stringify(gTok)); } catch (e) {}
  return t;
}
async function gGet(path) {
  const t = await gToken();
  let r = await gHttp(GHOST + path, { headers: { Authorization: "Bearer " + t, Accept: "application/json" } });
  if (r.status === 401) { gTok = null; localStorage.removeItem("corsa-gtok"); r = await gHttp(GHOST + path, { headers: { Authorization: "Bearer " + await gToken(), Accept: "application/json" } }); }
  if (r.status !== 200) throw new Error("Garmin risponde " + r.status + " (" + path.split("?")[0] + ")");
  try { return JSON.parse(r.body); } catch (e) { throw new Error("Risposta di Garmin non leggibile"); }
}
// zone FC per sport: accetta più forme di risposta
const SPORT_IT = { DEFAULT: "Generale", RUNNING: "Corsa", CYCLING: "Bici", SWIMMING: "Nuoto", LAP_SWIMMING: "Nuoto", OPEN_WATER_SWIMMING: "Nuoto in acque libere", STRENGTH_TRAINING: "Forza", WALKING: "Camminata", HIKING: "Escursione" };
function gZone(j) {
  const arr = Array.isArray(j) ? j : (j && (j.heartRateZones || j.zones || j.sportZones)) || [];
  const out = {};
  for (const z of arr) {
    const sp = String(z.sport || z.sportType || z.activityType || "DEFAULT").toUpperCase();
    let f = [z.zone1Floor, z.zone2Floor, z.zone3Floor, z.zone4Floor, z.zone5Floor].map(Number);
    if (f.some(x => !isFinite(x) || !x) && Array.isArray(z.zones)) f = z.zones.map(x => Number(x.floor != null ? x.floor : x.min != null ? x.min : x.low));
    if (f.length < 5 || f.some(x => !isFinite(x) || !x)) continue;
    const max = Number(z.maxHeartRateUsed || z.maxHeartRate || z.maxHr) || null;
    out[sp] = { f: f.slice(0, 5), max, riposo: Number(z.restingHeartRateUsed || z.restingHeartRate || z.restingHrUsed) || null, lthr: Number(z.lactateThresholdHeartRateUsed || z.lactateThresholdHeartRate) || null, metodo: z.trainingMethod || "" };
  }
  return out;
}
const zoneTxt = z => z.f.map((a, i) => i < 4 ? a + "-" + (z.f[i + 1] - 1) : a + (z.max ? "-" + z.max : "")).join(", ");
// attività: forme tipiche di Garmin Connect
function gAtt(a) {
  const st = String(a.startTimeLocal || a.startTimeGMT || a.beginTimestamp || "");
  const data = /^\d{4}-\d\d-\d\d/.test(st) ? st.slice(0, 10) : a.startTimeInSeconds ? C.iso(new Date(a.startTimeInSeconds * 1000)) : "";
  const tipo = String((a.activityType && (a.activityType.typeKey || a.activityType)) || a.activityTypeDTO && a.activityTypeDTO.typeKey || a.sportType || "").toLowerCase();
  const dist = Number(a.distance || a.distanceInMeters) || 0, dur = Number(a.duration || a.durationInSeconds || a.movingDuration) || 0;
  return { id: String(a.activityId || a.summaryId || a.id || data + st), data, ora: st.slice(11, 16), nome: a.activityName || "", tipo, km: C.rhu(dist / 1000, 2), sec: Math.round(dur), fc: Math.round(Number(a.averageHR || a.averageHeartRateInBeatsPerMinute) || 0) || null, fcMax: Math.round(Number(a.maxHR || a.maxHeartRateInBeatsPerMinute) || 0) || null };
}
const isCorsaG = t => /run|trail|treadmill|track/.test(t);
const isForzaG = t => /strength|hiit|yoga|pilates|fitness_equipment|indoor_cardio|cardio|crossfit|functional|bootcamp|boxing/.test(t);
const isCamminaG = t => /walk|hik/.test(t);
const SPORT_ATT = t => /yoga/.test(t) ? "Yoga" : /pilates/.test(t) ? "Pilates" : /hiit/.test(t) ? "HIIT" : isCorsaG(t) ? (/treadmill/.test(t) ? "Corsa (tapis)" : /trail/.test(t) ? "Trail" : "Corsa") : /cycl|bik|ride/.test(t) ? "Bici" : /swim/.test(t) ? "Nuoto" : /strength|fitness|hiit|training/.test(t) ? "Forza / palestra" : /walk/.test(t) ? "Camminata" : /hik/.test(t) ? "Escursione" : t || "Altro";
async function gSync(da, a, silenzioso) {
  if (gBusy) return; gBusy = true; const G = S.garmin;
  try {
    const z = gZone(await gGet("/biometric-service/heartRateZones/v2?generateDefaults=true"));
    if (Object.keys(z).length) {
      G.zone = z; G.zoneAgg = Date.now();
      const zr = z.RUNNING || z.DEFAULT;
      if (G.autoZone && zr) { if (zr.lthr) S.atleta.lthr = String(zr.lthr); if (zr.max) S.atleta.fcMax = String(zr.max); }
    }
    // FC a riposo: raccoglie tutti i valori che Garmin dà (oggi, media 7 giorni, zone) e usa quello scelto
    if (G.autoZone) {
      const ok = v => Number(v) > 25 && Number(v) < 120 ? Math.round(Number(v)) : null;
      const cerca = (o, re, prof = 0) => { if (!o || typeof o !== "object" || prof > 4) return null; for (const [k, v] of Object.entries(o)) { if (re.test(k) && ok(v)) return ok(v); if (v && typeof v === "object") { const x = cerca(v, re, prof + 1); if (x) return x; } } return null; };
      const cand = {}, diag = [];
      const prendi = (j, giorno) => {
        if (!j || typeof j !== "object") return;
        const o = ok(j.restingHeartRate) || ok(j.restingHeartRateValue) || (j.heartRate && ok(j.heartRate.restingValue));
        if (o && !cand[giorno]) cand[giorno] = o;
        const m = ok(j.lastSevenDaysAvgRestingHeartRate) || cerca(j, /(seven|7).*rest|rest.*(seven|7)/i);
        if (m && !cand["m7" + giorno]) cand["m7" + giorno] = m;
      };
      for (const [path, giorno, nome] of [["/wellness-service/wellness/dailyHeartRate?date=" + oggi(), "oggi", "dailyHeartRate"], ["/usersummary-service/usersummary/daily?calendarDate=" + oggi(), "oggi", "usersummary"], ["/wellness-service/wellness/dailyHeartRate?date=" + C.add(oggi(), -1), "ieri", "dailyHeartRate ieri"]]) {
        try { prendi(await gGet(path), giorno); } catch (e) { diag.push(nome + ": " + e.message); }
      }
      const rz = G.zone && ((G.zone.RUNNING && G.zone.RUNNING.riposo) || (G.zone.DEFAULT && G.zone.DEFAULT.riposo));
      const lista = [];
      if (cand.oggi) lista.push({ k: "oggi", v: cand.oggi, t: "di oggi" });
      if (cand.ieri) lista.push({ k: "ieri", v: cand.ieri, t: "di ieri" });
      const m7 = cand.m7oggi || cand.m7ieri; if (m7) lista.push({ k: "m7", v: m7, t: "media ultimi 7 giorni" });
      if (rz) lista.push({ k: "zone", v: Math.round(rz), t: "impostata nelle zone" });
      G.ripCand = lista; G.ripDiag = lista.length ? "" : diag.join("; ");
      applicaRip();
    }
    let tutte = [];
    for (let st = 0; st < 500; st += 100) {
      const lst = await gGet("/activitylist-service/activities/search/activities?startDate=" + da + "&endDate=" + a + "&start=" + st + "&limit=100");
      const pag = Array.isArray(lst) ? lst : (lst && (lst.activityList || lst.activities)) || [];
      tutte = tutte.concat(pag); if (pag.length < 100) break;
    }
    const arr = tutte.map(gAtt).filter(x => x.data && x.data >= da && x.data <= a);
    for (let x = da; x <= a; x = C.add(x, 1)) G.att[x] = arr.filter(y => y.data === x);
    G.sync = Date.now(); save(); if (!silenzioso) toast("Garmin aggiornato: " + arr.length + " attività");
    return arr.length;
  } finally { gBusy = false; }
}
function pGarmin(m) {
  const G = S.garmin, ok = !!G.key;
  if (!gSett) gSett = C.monday(oggi());
  m.innerHTML = `${ok ? `<div class="bar"><button class="btn pri" id="gsync">Aggiorna da Garmin</button><span class="sub" id="ginfo">${G.sync ? "Ultimo aggiornamento: " + new Date(G.sync).toLocaleString("it-IT", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "Mai aggiornato"}</span></div>` : ""}
  <div id="gerr"></div>
  ${ok ? `<div id="gweek"></div><div id="gzone"></div>` : ""}
  <section class="card"><details ${ok ? "" : "open"}><summary><h2 style="display:inline">Collegamento Garmin</h2></summary>
    <ol class="sub steps">
      <li>Su <b>Garmin Connect dal computer</b> (connect.garmin.com): Impostazioni account → <b>Personal API</b> → crea una chiave e copiala (Garmin la mostra una volta sola; dura fino a un anno).</li>
      <li>Incollala qui sotto. Resta salvata sul tuo account, solo per te.</li>
      <li>Il browser di solito non può chiamare Garmin direttamente: serve un <b>ponte</b>. Apri <a href="https://script.google.com/home/projects/create" target="_blank" rel="noopener">script.google.com</a> → nuovo progetto → cancella tutto e incolla il codice del ponte (pulsante qui sotto) → <b>Esegui il deployment → Nuovo deployment → App web</b>, "Esegui come: io", "Chi può accedere: chiunque" → autorizza → copia l'indirizzo che finisce con <b>/exec</b> e incollalo qui. Se per l'app Menu hai già fatto un ponte, devi farne uno nuovo: quello serve al Menu.</li>
      <li>Tocca "Prova il collegamento".</li>
    </ol>
    <div class="grid">
      <label class="fl wide"><span>Chiave Personal API</span><input id="gkey" type="password" autocomplete="off" value="${esc(G.key || "")}" placeholder="incolla la chiave"></label>
      <label class="fl wide"><span>Indirizzo dell'app web del ponte (https://script.google.com/macros/s/…/exec)</span><input id="gponte" value="${esc(G.ponte || "")}" placeholder="https://script.google.com/macros/s/…/exec"></label>
      <label class="fatto wide"><input type="checkbox" id="gauto" ${G.autoZone !== false ? "checked" : ""}> Usa i dati del cuore di Garmin per la corsa: zone, FC massima, di soglia e a riposo</label>
    </div>
    <div class="bar"><button class="btn pri" id="gprova">Prova il collegamento</button><button class="btn" id="gcopia">Copia il codice del ponte</button>${ok ? `<button class="btn warn" id="gstacca">Scollega</button>` : ""}</div>
  </details></section>`;
  const err = e => { $("#gerr").innerHTML = `<div class="banner">${esc(e.message || String(e))}</div>`; };
  $("#gkey").addEventListener("input", e => { G.key = e.target.value.trim(); gTok = null; localStorage.removeItem("corsa-gtok"); save(); });
  $("#gponte").addEventListener("input", e => { G.ponte = e.target.value.trim(); save(); });
  $("#gauto").onchange = e => { G.autoZone = e.target.checked; save(); };
  $("#gcopia").onclick = async () => { try { await navigator.clipboard.writeText(PONTE_JS); toast("Codice del ponte copiato"); } catch (e) { modal(`<h2>Codice del ponte</h2><textarea rows="14" style="width:100%">${esc(PONTE_JS)}</textarea><div class="row"><button class="btn" data-close>Chiudi</button></div>`); } };
  $("#gprova").onclick = async () => { $("#gerr").innerHTML = `<p class="sub">Provo…</p>`; try { const lun = C.monday(oggi()); const n = await gSync(C.add(lun, -7), C.add(lun, 6)); $("#gerr").innerHTML = `<p class="sub ok">Collegato: ${n} attività nelle ultime due settimane.</p>`; pGarmin(m); } catch (e) { err(e); } };
  if ($("#gstacca")) $("#gstacca").onclick = () => { if (!confirm("Scollegare Garmin? Le attività lette restano.")) return; G.key = ""; gTok = null; localStorage.removeItem("corsa-gtok"); save(); pGarmin(m); };
  if (!ok) return;
  $("#gsync").onclick = async () => { $("#gsync").disabled = true; try { if (gSett <= oggi()) await gSync(gSett, C.add(gSett, 6) < oggi() ? C.add(gSett, 6) : oggi()); pGarmin(m); } catch (e) { err(e); $("#gsync").disabled = false; } };
  renderGWeek(); renderGZone();
  const lun = gSett, fine = C.add(lun, 6);
  const manca = [...Array(7)].some((_, i) => { const x = C.add(lun, i); return x <= oggi() && !G.att[x]; });
  if ((manca || Date.now() - (G.sync || 0) > 3600e3) && lun <= oggi()) gSync(lun, fine < oggi() ? fine : oggi(), true).then(() => { if (page === "garmin") { renderGWeek(); renderGZone(); const i = $("#ginfo"); if (i) i.textContent = "Aggiornato ora"; } }).catch(e => err(e));
}
function applicaRip() {
  const G = S.garmin, l = G.ripCand || []; if (!l.length) return;
  const pref = "zone";
  const x = l.find(c => c.k === pref) || (pref === "oggi" && l.find(c => c.k === "ieri")) || l[0];
  S.atleta.fcRiposo = String(x.v); G.ripUsata = x.k;
}
function renderGZone() {
  const G = S.garmin, box = $("#gzone"); if (!box) return;
  if (!G.zone) { box.innerHTML = ""; return; }
  const ord = ["RUNNING", "DEFAULT", "CYCLING", "SWIMMING", "LAP_SWIMMING"].filter(k => G.zone[k]).concat(Object.keys(G.zone).filter(k => !["RUNNING", "DEFAULT", "CYCLING", "SWIMMING", "LAP_SWIMMING"].includes(k)));
  box.innerHTML = `<section class="card"><h2>Zone di frequenza da Garmin</h2>
    <div class="tw"><table class="t"><thead><tr><th>Sport</th><th>Z1</th><th>Z2</th><th>Z3</th><th>Z4</th><th>Z5</th></tr></thead><tbody>
    ${ord.map(k => { const z = G.zone[k]; return `<tr><td>${esc(SPORT_IT[k] || k)}${z.max ? `<br><small class="sub">max ${z.max}${z.lthr ? " · soglia " + z.lthr : ""}</small>` : ""}</td>${z.f.map((a, i) => `<td>${a}-${i < 4 ? z.f[i + 1] - 1 : z.max || ""}</td>`).join("")}</tr>`; }).join("")}
    </tbody></table></div>
    ${G.ripDiag ? `<p class="sub">FC a riposo non letta da Garmin (${esc(G.ripDiag)}).</p>` : ""}
    ${G.ripUsata === "zone" ? `<p class="sub">FC a riposo: <b>${esc(S.atleta.fcRiposo)}</b>, quella che Garmin calcola e usa nelle zone.</p>` : (G.ripCand || []).length ? `<p class="sub">FC a riposo: <b>${esc(S.atleta.fcRiposo)}</b> (Garmin non ha mandato quella delle zone).</p>` : ""}
    <p class="sub">${G.autoZone !== false && (G.zone.RUNNING || G.zone.DEFAULT) ? "Quali zone usare nella tabella lo scegli in Dati (ora: " + (FONTI_FC.find(x => x[0] === fonteFC()) || ["", ""])[1] + "). Se le cambi su Garmin, qui si aggiornano da sole." : "Le zone di Garmin non sono usate nell'app: attivalo in Collegamento Garmin."}</p></section>`;
}
function renderGWeek() {
  const G = S.garmin, box = $("#gweek"); if (!box) return;
  const lun = gSett, c = ctx(); let pk = 0, fk = 0, pn = 0, fn = 0, tC = 0, tF = 0, tA = 0;
  const righe = [...Array(7)].map((_, i) => {
    const d = C.add(lun, i), s = sed(d), att = G.att[d] || [], fut = d > oggi();
    const pianoKm = (S.piano ? C.kmSeduta(s) : 0) + kmExtra(s), corsa = att.filter(a => isCorsaG(a.tipo)), kmF = corsa.reduce((t, a) => t + a.km, 0);
    const tipo = S.piano ? C.tipoCorsa(s, S.regole) : "", fz = S.piano ? C.forzaDi(s) : "";
    if (pianoKm > 0) pn++; if (corsa.length) fn++; pk += pianoKm; fk += kmF;
    att.forEach(a => { if (isCorsaG(a.tipo)) tC += a.sec; else if (isForzaG(a.tipo)) tF += a.sec; else if (!isCamminaG(a.tipo)) tA += a.sec; });
    const diff = !fut && pianoKm > 0 ? kmF - pianoKm : null, cls = fut || (d === oggi() && !att.length) ? "" : pianoKm > 0 && !corsa.length ? "manca" : diff != null && Math.abs(diff) >= 2 ? "dif" : corsa.length ? "okk" : "";
    return `<div class="gday ${cls}"><div class="gd"><b>${C.GG[i]} ${C.dm(d)}</b></div>
      <div class="gp"><small>Programma</small>${tipo || fz ? [tipo ? esc(tipo) + (pianoKm ? " · " + C.km(pianoKm) + " km" : "") : "", fz ? `<span class="mut">Forza ${fz}</span>` : ""].filter(Boolean).join("<br>") : `<span class="mut">riposo</span>`}</div>
      <div class="gf"><small>Svolto</small>${att.length ? att.map(a => `<div>${esc(SPORT_ATT(a.tipo))}${a.km ? " · " + C.num(a.km, 2) + " km" : ""}${a.sec ? " · " + C.dur(a.sec) : ""}${isCorsaG(a.tipo) && a.km && a.sec ? " · " + C.pace(a.sec / a.km) + "/km" : ""}${a.fc ? " · FC " + a.fc : ""}</div>`).join("") : fut ? `<span class="mut">–</span>` : `<span class="mut">niente</span>`}
      ${diff != null && corsa.length && Math.abs(diff) >= 0.5 ? `<small class="${Math.abs(diff) >= 2 ? "warnt" : ""}">${diff > 0 ? "+" : ""}${C.km(diff)} km rispetto al programma</small>` : ""}</div></div>`;
  }).join("");
  box.innerHTML = `<section class="card"><div class="wk"><button id="gprev" aria-label="Settimana precedente">‹</button><b>Svolto e programma<small>${dLung(lun)} – ${dLung(C.add(lun, 6))}</small></b><button id="gnext" aria-label="Settimana successiva" ${S.piano && C.add(lun, 7) > S.piano.fine ? "disabled" : !S.piano && C.add(lun, 7) > oggi() ? "disabled" : ""}>›</button></div>
    <div class="tiles"><div class="tile"><small>Km di corsa</small><b>${C.km(fk)} / ${C.km(pk)}</b><small>svolti / in programma</small></div><div class="tile"><small>Uscite di corsa</small><b>${fn} / ${pn}</b><small>svolte / in programma</small></div></div>
    <div class="tiles"><div class="tile"><small>Ore di corsa</small><b>${tC ? C.dur(tC) : "0:00"}</b></div><div class="tile"><small>Ore di forza / HIIT / yoga</small><b>${tF ? C.dur(tF) : "0:00"}</b>${tA ? `<small>altri sport ${C.dur(tA)} (camminate escluse)</small>` : `<small>camminate escluse</small>`}</div></div>
    <div class="glist2">${righe}</div>
    <p class="sub">Verde: fatto. Giallo: almeno 2 km di differenza. Rosso: in programma ma non trovato su Garmin.</p>
    <div class="bar"><button class="btn" id="gspunta">Segna come fatti i giorni svolti</button></div></section>`;
  const vai = l => { gSett = l; renderGWeek(); const fine = C.add(l, 6); if ([...Array(7)].some((_, i) => { const x = C.add(l, i); return x <= oggi() && !S.garmin.att[x]; })) gSync(l, fine < oggi() ? fine : oggi(), true).then(() => { if (page === "garmin") renderGWeek(); }).catch(e => { const g = $("#gerr"); if (g) g.innerHTML = `<div class="banner">${esc(e.message)}</div>`; }); };
  $("#gprev").onclick = () => vai(C.add(lun, -7)); $("#gnext").onclick = () => vai(C.add(lun, 7));
  $("#gspunta").onclick = () => {
    if (!S.piano) return toast("Nessun piano");
    let n = 0; for (let i = 0; i < 7; i++) { const d = C.add(lun, i), att = (S.garmin.att[d] || []).filter(a => isCorsaG(a.tipo)), s = sed(d); if (att.length && hasRun(s) && !s.fatto) { s.fatto = true; setDay(d, s); n++; } }
    toast(n ? n + " giorni segnati come fatti" : "Niente da segnare"); renderGWeek();
  };
}
function garaLista() {
  const g = [...S.gare].sort((a, b) => a.data < b.data ? -1 : 1);
  if (!g.length) return `<p class="hint">Nessuna gara.</p>`;
  return `<div class="glist">${g.map(x => `<div class="grow"><div><b>${esc(x.nome)}</b><small>${C.GIORNI[C.dow(x.data)]} ${C.dmy(x.data)} · ${x.km == 21.0975 ? "mezza" : x.km == 42.195 ? "maratona" : C.km(Number(x.km)) + " km"} · importanza ${esc(x.imp)}${x.obiettivo ? " · obiettivo " + esc(x.obiettivo) : ""}</small></div>
    <div class="gact">${S.piano && x.data >= oggi() && x.data <= S.piano.fine ? `<button class="lnk" data-ric="${x.id}">ricalcola</button>` : ""}<button class="lnk" data-edit="${x.id}">modifica</button><button class="lnk warn" data-del="${x.id}">rimuovi</button></div></div>`).join("")}</div>`;
}
function bindGare() {
  $$("[data-ric]").forEach(b => b.onclick = () => { const g = S.gare.find(x => x.id === b.dataset.ric); if (g) ricalcolaGara(g); });
  $$("[data-edit]").forEach(b => b.onclick = () => { const g = S.gare.find(x => x.id === b.dataset.edit); if (g) garaForm(g); });
  $$("[data-del]").forEach(b => b.onclick = () => {
    const g = S.gare.find(x => x.id === b.dataset.del); if (!g) return;
    S.gare = S.gare.filter(x => x.id !== g.id); save();
    $("#gare").innerHTML = garaLista(); bindGare();
    if (S.piano && g.data >= oggi()) toast("Gara rimossa. Se vuoi adattare il piano usa Modifiche IA", 5000);
  });
}
const kmTxt = km => km == 21.0975 ? "mezza maratona" : km == 42.195 ? "maratona" : C.km(Number(km)) + " km";
const garaTxt = g => g.nome + " (" + kmTxt(g.km) + ", importanza " + g.imp + (g.obiettivo ? ", obiettivo " + g.obiettivo : "") + ") il " + C.dmy(g.data);
function ricalcolaGara(g, old) {
  const dal = old && old.data < g.data ? old.data : g.data, al = old && old.data > g.data ? old.data : g.data;
  iaPrefill = { tipo: "gara", dal, al, auto: true, prima: g.imp === "A" ? 2 : g.imp === "B" ? 1 : 0, testo: old ? "Ho modificato la gara " + garaTxt(old) + ": ora è " + garaTxt(g) + ". Adatta le settimane intorno." : "In calendario c'è la gara " + garaTxt(g) + ". Adatta solo le settimane intorno alla gara." };
  nav("ia");
}
function garaForm(old) {
  const g0 = old || { nome: "", data: "", km: 10, imp: "B", obiettivo: "" };
  const std = ["5", "10", "21.0975", "42.195"].includes(String(g0.km));
  const opt = (v, t, sel) => `<option value="${v}" ${sel ? "selected" : ""}>${t}</option>`;
  modal(`<h2>${old ? "Modifica gara" : "Nuova gara"}</h2><div class="grid">
    <label class="fl"><span>Nome</span><input id="gn" value="${esc(g0.nome)}"></label>
    <label class="fl"><span>Data</span><input id="gd" type="date" value="${esc(g0.data)}"></label>
    <label class="fl"><span>Distanza (km)</span><select id="gk">${[["5", "5 km"], ["10", "10 km"], ["21.0975", "Mezza maratona"], ["42.195", "Maratona"]].map(([v, t]) => opt(v, t, String(g0.km) === v)).join("")}${opt("altro", "Altra", !std)}</select></label>
    <label class="fl" id="gkxl" ${std ? "hidden" : ""}><span>Km</span><input id="gkx" inputmode="decimal" value="${std ? "" : esc(C.km(Number(g0.km)))}"></label>
    <label class="fl"><span>Importanza</span><select id="gi">${opt("A", "A: importante", g0.imp === "A")}${opt("B", "B: allenante, da correre bene", g0.imp === "B")}${opt("C", "C: solo allenamento", g0.imp === "C")}</select></label>
    <label class="fl"><span>Obiettivo (facoltativo)</span><input id="go" placeholder="41:00" value="${esc(g0.obiettivo || "")}"></label>
  </div><div class="row"><button class="btn pri" id="gok">${old ? "Salva" : "Aggiungi"}</button><button class="btn" data-close>Annulla</button></div>`, close => {
    $("#gk").onchange = () => $("#gkxl").hidden = $("#gk").value !== "altro";
    $("#gok").onclick = () => {
      const d = $("#gd").value, n = $("#gn").value.trim(); let km = $("#gk").value === "altro" ? C.parseNum($("#gkx").value) : Number($("#gk").value);
      if (!d || !n || !km) return toast("Servono nome, data e distanza");
      const g = { id: old ? old.id : uid(), nome: n, data: d, km, imp: $("#gi").value, obiettivo: $("#go").value.trim() };
      if (old) S.gare = S.gare.map(x => x.id === old.id ? g : x); else S.gare.push(g);
      save(); close();
      const inPiano = x => S.piano && x.data >= S.piano.inizio && x.data <= S.piano.fine && x.data >= oggi();
      const pesa = !old || old.data !== g.data || Number(old.km) !== Number(g.km) || old.imp !== g.imp;
      if (pesa && (inPiano(g) || (old && inPiano(old)))) {
        ricalcolaGara(g, old); toast("Ricalcolo solo le settimane vicine alla gara", 5000);
      } else { render(); toast(old ? "Gara modificata" : "Gara aggiunta"); }
    };
  });
}
function renderWeeks() {
  const box = $("#weeks"), c = ctx(), ws = settimane(); if (!box || !ws.length) return;
  if (!wkSel || !ws.includes(wkSel)) { const l = C.monday(oggi()); wkSel = ws.includes(l) ? l : l < ws[0] ? ws[0] : ws[ws.length - 1]; }
  const i = ws.indexOf(wkSel), lun = wkSel, mw = macroDi(lun), days = [...Array(7)].map((_, k) => sed(C.add(lun, k)));
  const km = kmSett(lun), av = C.controlla(days, S.regole, S.gare), inPrep = S.piano.daFare && S.piano.daFare.includes(lun);
  box.innerHTML = `
  <div class="wk"><button id="wprev" aria-label="Settimana precedente" ${i ? "" : "disabled"}>‹</button>
    <b>Settimana ${i + 1} di ${ws.length}<small>${dLung(lun)} – ${dLung(C.add(lun, 6))}</small></b>
    <button id="wnext" aria-label="Settimana successiva" ${i < ws.length - 1 ? "" : "disabled"}>›</button></div>
  <div class="wsum"><div class="tile"><small>Km previsti</small><b>${C.km(km)}</b></div>
    <div class="tile wide"><small>${mw ? esc(mw.fase || "") + (mw.scarico ? " · scarico" : "") : "Settimana"}</small><span>${mw && mw.tema ? esc(mw.tema) : ""}</span></div></div>
  ${inPrep ? `<div class="banner">L'IA sta ancora preparando questa settimana.</div>` : ""}
  ${av.length ? `<div class="banner">${av.map(x => esc(x)).join("<br>")}</div>` : ""}
  ${C.monday(oggi()) !== lun && ws.includes(C.monday(oggi())) ? `<div class="bar"><button class="lnk" id="woggi">Vai a questa settimana</button></div>` : ""}
  <div class="days">${days.map(s => dayHtml(s, c)).join("")}</div>`;
  const go = d => { wkSel = d; renderWeeks(); box.scrollIntoView({ block: "start", behavior: "smooth" }); };
  if ($("#wprev")) $("#wprev").onclick = () => go(ws[i - 1]);
  if ($("#wnext")) $("#wnext").onclick = () => go(ws[i + 1]);
  if ($("#woggi")) $("#woggi").onclick = () => go(C.monday(oggi()));
  bindDays(box);
}
// ---------------- stampa della settimana (come la stampa del menu) ----------------
function stampaForm() {
  const ws = settimane(); if (!ws.length) return;
  const lun = wkSel && ws.includes(wkSel) ? wkSel : (ws.includes(C.monday(oggi())) ? C.monday(oggi()) : ws[0]);
  modal(`<h2>Stampa il piano</h2>
    <p class="sub">Settimana ${ws.indexOf(lun) + 1} di ${ws.length}: ${dLung(lun)} – ${dLung(C.add(lun, 6))}. Togli la spunta ai giorni che non vuoi stampare.</p>
    <div class="dsel">${C.GG.map((g, i) => `<label><input type="checkbox" data-pg="${i}" checked><span>${g}</span></label>`).join("")}</div>
    <label class="pchk"><input type="checkbox" id="ptap" checked> Includi le impostazioni del tapis roulant</label>
    <div class="row"><button class="btn pri" id="pgo">Stampa (7 giorni)</button><button class="btn" data-close>Annulla</button></div>`, close => {
    const sel = () => $$("[data-pg]").filter(x => x.checked).map(x => Number(x.dataset.pg));
    const upd = () => { const n = sel().length; $("#pgo").disabled = !n; $("#pgo").textContent = `Stampa (${n} ${n === 1 ? "giorno" : "giorni"})`; };
    $$("[data-pg]").forEach(x => x.onchange = upd);
    $("#pgo").onclick = () => { const g = sel(), tap = $("#ptap").checked; close(); setTimeout(() => stampa(lun, g, tap), 80); };
  });
}
function stampaGiorno(s, c, tap) {
  const w = C.dow(s.data), km = C.kmSeduta(s), kx = kmExtra(s), run = hasRun(s), fz = C.forzaDi(s);
  const tipoC = C.tipoCorsa(s, S.regole), descrC = C.descrCorsa(s, c), haCorsa = run || (tipoC && !/^(riposo|jolly)\b/i.test(tipoC) && !fz) || C.isGara(s);
  const g = S.gare.find(x => x.data === s.data), row = (l, v, cl) => v ? `<div class="pslot${cl ? " " + cl : ""}"><b>${l}</b><span>${v}</span></div>` : "";
  let h = "";
  if (g) h += row("Gara", esc(g.nome) + (g.obiettivo ? " · obiettivo " + esc(g.obiettivo) : ""));
  if (haCorsa) {
    h += row(s.quando === "Pomeriggio" ? "Corsa (pomeriggio)" : "Corsa", `<strong>${esc(tipoC || C.tipo(s, S.regole))}</strong>${descrC ? "<br>" + esc(descrC) : ""}${s.facolt ? " <i>(facoltativa)</i>" : ""}`);
    if (run) { h += row("Ritmo", esc(C.target(s, c))); const pv = C.previsto(s, c), pf = C.previsto(s, c, true); if (pv) h += row("A questo punto del piano", esc(pv), "pm"); if (pf) h += row("Ritmo obiettivo", esc(pf), "pm"); }
    const ta = run ? C.tapis(s, c) : "-"; if (tap && ta && ta !== "-") h += row("Tapis roulant", esc(ta).replace(/\n/g, "<br>"), "pm");
    if (notaPulita(s.nota)) h += row("Nota", esc(notaPulita(s.nota)), "pm");
  } else if (!fz) h += row("Allenamento", esc(tipoC || C.tipo(s, S.regole) || "Riposo") + (s.nota ? `<br><i>${esc(s.nota)}</i>` : ""));
  if (fz) { const ft = C.forzaTxt(Object.assign({}, s, { forza: fz }), S.regole) || "Forza " + fz; h += row("Forza", esc(ft) + (s.forzaFacolt && !/facoltativ/i.test(ft) ? " <i>(facoltativa)</i>" : "")); }
  (s.extra || []).forEach(x => { h += row("In più", esc(x.tipo) + (x.km ? " · " + C.km(Number(x.km)) + " km" : "") + (x.durata ? " · " + esc(x.durata) : "") + (x.note ? "<br>" + esc(x.note) : "")); });
  if (s.mie) h += row("Le mie note", esc(s.mie), "pm");
  const nome = C.GIORNI[w][0].toUpperCase() + C.GIORNI[w].slice(1);
  return `<div class="pcard"><h3 style="background:${COL[w]};color:${COLTXT[w]}">${nome}<small style="color:${COLTXT[w]}">${dLung(s.data)}${run || kx ? " · " + C.km(km + kx) + " km" : ""}</small></h3>${h || row("&nbsp;", "Riposo")}</div>`;
}
function stampa(lun, giorni, tap) {
  const c = ctx(), ws = settimane(), mw = macroDi(lun), km = kmSett(lun);
  const carte = giorni.sort((a, b) => a - b).map(k => stampaGiorno(sed(C.add(lun, k)), c, tap));
  const html = `<div class="phd"><div><h1>Piano di corsa</h1><p>Settimana ${ws.indexOf(lun) + 1} di ${ws.length} · ${dLung(lun)} – ${dLung(C.add(lun, 6))} ${lun.slice(0, 4)}</p></div>
    <div class="pkm"><b>${C.km(km)} km</b><span>previsti</span></div></div>
    ${mw && (mw.fase || mw.tema) ? `<p class="ptema"><b>${esc(mw.fase || "")}${mw.scarico ? " · scarico" : ""}</b>${mw.tema ? " " + esc(mw.tema) : ""}</p>` : ""}
    <div class="pgrid${carte.length === 1 ? " one" : ""}">${carte.join("")}</div>`;
  let pv = $("#printv"); if (!pv) { pv = document.createElement("div"); pv.id = "printv"; document.body.appendChild(pv); }
  pv.innerHTML = html;
  let st = $("#printpage"); if (!st) { st = document.createElement("style"); st.id = "printpage"; document.head.appendChild(st); }
  st.textContent = "@page{size:A4 portrait;margin:8mm}";
  // tutta la settimana in una pagina: misuro l'altezza a larghezza A4 e rimpicciolisco se serve (281 mm utili)
  pv.style.zoom = ""; pv.classList.add("misura");
  const mm = 96 / 25.4, alt = pv.scrollHeight / mm; pv.classList.remove("misura");
  if (alt > 279) { const z = 279 / alt; pv.style.zoom = z; pv.style.width = (194 / z) + "mm"; } else pv.style.width = "";
  document.body.classList.add("printing");
  const end = () => { document.body.classList.remove("printing"); removeEventListener("afterprint", end); };
  addEventListener("afterprint", end);
  setTimeout(() => { window.print(); setTimeout(end, 1500); }, 100);
}
const QUANDO = ["Mattina", "Pomeriggio"];
const qExtra = x => x.quando === "Pomeriggio" || x.quando === "Sera" ? "Pomeriggio" : "Mattina";
// le note importate dal foglio contengono ritmi fissi (es. "(4:09-4:14)"): li tolgo, il ritmo aggiornato è nella riga Ritmo
const notaPulita = n => String(n || "").replace(/(?:\s+a)?\s*\(?(?:\b\d:[0-5]\d\s*[-–]\s*\d:[0-5]\d(?:\s*\/\s*km)?|\b\d:[0-5]\d\s*\/\s*km)\)?/g, "").replace(/\s+([.,;:])/g, "$1").replace(/\(\s*\)/g, "").trim();
function dayHtml(s, c) {
  const km = C.kmSeduta(s), tipo = C.tipo(s, S.regole), g = S.gare.find(x => x.data === s.data), w = C.dow(s.data);
  const ta = C.tapis(s, c), tg = C.target(s, c), pv = C.previsto(s, c), pf = C.previsto(s, c, true), run = hasRun(s), kx = kmExtra(s), qPiano = s.quando === "Pomeriggio" ? "Pomeriggio" : "Mattina";
  const fz = C.forzaDi(s), tipoC = C.tipoCorsa(s, S.regole), descrC = C.descrCorsa(s, c), haCorsa = run || (tipoC && !/^(riposo|jolly)\b/i.test(tipoC) && !fz) || C.isGara(s);
  const fFatto = s.forzaFatto != null ? s.forzaFatto : (!run && !!s.fatto), qForza = s.forzaQuando || (run ? qPiano : "Mattina");
  const forzaSlot = fz ? `<div class="slot fz"><span class="lab">Forza</span><span class="dish">${esc(C.forzaTxt(Object.assign({}, s, { forza: fz }), S.regole) || "Forza " + fz)}${s.forzaFacolt ? ` <span class="tag">facoltativa</span>` : ""}
      <span class="frow"><label class="fatto"><input type="checkbox" data-ffatto ${fFatto ? "checked" : ""}> Fatto</label><button class="lnk" data-fmove>sposta</button><button class="lnk warn" data-fdel>elimina</button></span></span></div>` : "";
  const piano = !haCorsa ? (fz ? "" : `<div class="slot"><span class="lab">Allenamento</span><span class="dish">${esc(tipoC || tipo || "Riposo")}${s.nota ? `<em>${esc(s.nota)}</em>` : ""}</span></div>`) : `<div class="slot"><span class="lab">Corsa</span><span class="dish">${esc(tipoC || tipo)}${C.isQualita(s) ? ` <span class="tag q">qualità</span>` : ""}${C.isGara(s) ? ` <span class="tag g">gara</span>` : ""}${s.facolt ? ` <span class="tag">facoltativa</span>` : ""}${g && !C.isGara(s) ? ` <span class="tag g">${esc(g.nome)}</span>` : ""}<em>${esc(descrC || C.descr(s, c))}</em></span></div>
    ${run ? `<div class="slot"><span class="lab">Ritmo</span><span>${esc(tg)}</span></div>` : ""}${run && pv ? `<div class="slot prev"><span class="lab">A questo punto del piano</span><span>${esc(pv)}<small>Il passo intermedio verso l'obiettivo per questa settimana: usalo solo se ti senti bene, se no resta sul ritmo sopra (nei lenti conta la FC).</small></span></div>` : ""}${run && pf ? `<div class="slot prev"><span class="lab">Ritmo obiettivo</span><span>${esc(pf)}<small>Il ritmo che serve per il tuo obiettivo a fine piano.</small></span></div>` : ""}
    ${run && ta !== "-" ? `<details class="slot tap"><summary><span class="lab">Tapis roulant</span><span class="lnk">mostra</span></summary><pre>${esc(ta)}</pre></details>` : ""}
    ${notaPulita(s.nota) ? `<div class="slot"><span class="lab">Nota</span><span class="mut">${esc(notaPulita(s.nota))}</span></div>` : ""}
    <div class="slot"><span class="lab"></span><span class="frow"><label class="fatto"><input type="checkbox" data-fatto ${s.fatto ? "checked" : ""}> Fatto</label><button class="lnk" data-cmod>modifica</button><button class="lnk warn" data-cdel>elimina</button></span></div>`;
  const extra = q => (s.extra || []).map((x, k) => qExtra(x) !== q ? "" : `<div class="slot"><span class="lab">In più</span><span><b>${esc(x.tipo)}</b>${x.km ? " · " + C.km(Number(x.km)) + " km" : ""}${x.durata ? " · " + esc(x.durata) : ""}${x.note ? `<br><span class="mut">${esc(x.note)}</span>` : ""}<span class="frow"><label class="fatto"><input type="checkbox" data-xfatto="${k}" ${x.fatto ? "checked" : ""}> Fatto</label><button class="lnk" data-xmod="${k}">modifica o sposta</button><button class="lnk warn" data-xdel="${k}">elimina</button></span></span></div>`).join("");
  const parte = q => { const dentro = (qPiano === q ? piano : "") + (qForza === q ? forzaSlot : "") + extra(q);
    return `<div class="ph"><span>${q}</span><button class="lnk" data-xadd="${q}">+ aggiungi</button></div>${dentro || `<div class="slot vuoto"><span class="lab"></span><span class="mut">Niente</span></div>`}`; };
  return `<article class="day${s.data === oggi() ? " today" : ""}${(haCorsa ? s.fatto : fz ? fFatto : false) && (!fz || fFatto) && (!haCorsa || s.fatto) ? " done" : ""}" data-d="${s.data}">
    <h3 style="background:${COL[w]};color:${COLTXT[w]}">${C.GIORNI[w][0].toUpperCase() + C.GIORNI[w].slice(1)}<small>${dLung(s.data)}${run || kx ? " · " + C.km(km + kx) + " km" : ""}</small></h3>
    ${QUANDO.map(parte).join("")}
    ${s.mie ? `<div class="slot"><span class="lab">Le mie note</span><span>${esc(s.mie)}</span></div>` : ""}
    <div class="slot foot"><span></span><button class="lnk" data-menu>Note e modifiche</button></div>
  </article>`;
}
function extraForm(d, quando, k) {
  const ed = k != null ? (sed(d).extra || [])[k] : null, TIPI = ["Corsa lenta", "Corsa", "Ripetute", "Gara", "Forza", "Bici", "Nuoto", "Camminata", "Altro"];
  if (ed && !TIPI.includes(ed.tipo)) TIPI.push(ed.tipo);
  modal(`<h2>${C.GIORNI[C.dow(d)][0].toUpperCase() + C.GIORNI[C.dow(d)].slice(1)} ${C.dmy(d)}: ${ed ? "modifica" : "aggiungi"}</h2>
    <p class="sub">Un allenamento in più: un doppio o una corsa in un giorno libero. I km si sommano alla settimana.</p>
    <div class="grid">
      <label class="fl"><span>Quando</span><select id="xq">${QUANDO.map(q => `<option ${q === quando ? "selected" : ""}>${q}</option>`).join("")}</select></label>
      <label class="fl"><span>Tipo</span><select id="xt">${TIPI.map(t => `<option ${ed && ed.tipo === t ? "selected" : ""}>${esc(t)}</option>`).join("")}</select></label>
      <label class="fl"><span>Km</span><input id="xk" inputmode="decimal" placeholder="es. 6" value="${ed && ed.km ? C.km(Number(ed.km)) : ""}"></label>
      <label class="fl"><span>Durata</span><input id="xd" placeholder="es. 35'" value="${esc(ed ? ed.durata || "" : "")}"></label>
      <label class="fl wide"><span>Note</span><input id="xn" placeholder="es. corsetta facile con amici" value="${esc(ed ? ed.note || "" : "")}"></label>
      ${ed ? `<label class="fl"><span>Giorno (per spostarla)</span><input type="date" id="xg" value="${d}"></label>` : ""}
    </div>
    <div class="row"><button class="btn pri" id="xadd">${ed ? "Salva" : "Aggiungi"}</button>${ed ? `<button class="btn warn" id="xrm">Elimina</button>` : ""}<button class="btn" data-close>Annulla</button></div>`, close => {
    $("#xadd").onclick = () => {
      const km = C.parseNum($("#xk").value), x = { quando: $("#xq").value, tipo: $("#xt").value, km: km || 0, durata: $("#xd").value.trim(), note: $("#xn").value.trim() };
      if (!x.km && !x.durata && !x.note) return toast("Scrivi almeno km, durata o una nota");
      if (ed) {
        if (ed.fatto) x.fatto = true;
        const d2 = ($("#xg") && $("#xg").value) || d, s1 = sed(d); s1.extra = (s1.extra || []).filter((_, i) => i !== k); setDay(d, s1);
        const s2 = sed(d2); s2.extra = (s2.extra || []).concat([x]); setDay(d2, s2); close(); renderWeeks();
        return toast(d2 === d ? "Allenamento modificato" : "Allenamento spostato a " + C.GIORNI[C.dow(d2)] + " " + C.dm(d2));
      }
      const s2 = sed(d); s2.extra = (s2.extra || []).concat([x]); setDay(d, s2); close(); renderWeeks(); toast("Allenamento aggiunto");
    };
    if ($("#xrm")) $("#xrm").onclick = () => { const s1 = sed(d); s1.extra = (s1.extra || []).filter((_, i) => i !== k); setDay(d, s1); close(); renderWeeks(); toast("Allenamento eliminato"); };
  });
}
function setDay(d, s) { const x = Object.assign({}, s); delete x.data; S.piano.giorni[d] = x; save(); }
function bindDays(box) {
  $$(".day", box).forEach(el => {
    const d = el.dataset.d;
    $$("[data-xadd]", el).forEach(b => b.onclick = () => extraForm(d, b.dataset.xadd));
    if ($("[data-fatto]", el)) $("[data-fatto]", el).onchange = e => { const s = sed(d); s.fatto = e.target.checked; setDay(d, s); el.classList.toggle("done", s.fatto); };
    $("[data-menu]", el).onclick = () => dayMenu(d);
    if ($("[data-ffatto]", el)) $("[data-ffatto]", el).onchange = e => { const s = sed(d); s.forzaFatto = e.target.checked; setDay(d, s); renderWeeks(); };
    if ($("[data-fmove]", el)) $("[data-fmove]", el).onclick = () => spostaForza(d);
    if ($("[data-fdel]", el)) $("[data-fdel]", el).onclick = () => { if (!confirm("Eliminare la forza di questo giorno?")) return; snapshot("Tolta forza " + C.dm(d)); const x = sed(d); togliForza(x); setDay(d, x); renderWeeks(); toast("Forza eliminata (puoi ripristinarla da IA → Ultime modifiche)"); };
    if ($("[data-cdel]", el)) $("[data-cdel]", el).onclick = () => { if (!confirm("Eliminare la corsa di questo giorno? La forza, se c'è, resta.")) return; snapshot("Tolta corsa " + C.dm(d)); const x = sed(d); setDay(d, conCorsa(x, null)); renderWeeks(); toast("Corsa eliminata (puoi ripristinarla da IA → Ultime modifiche)"); };
    if ($("[data-cmod]", el)) $("[data-cmod]", el).onclick = () => corsaMenu(d);
    $$("[data-xfatto]", el).forEach(b => b.onchange = () => { const s = sed(d), k = Number(b.dataset.xfatto); if (s.extra && s.extra[k]) { s.extra[k] = Object.assign({}, s.extra[k], { fatto: b.checked }); setDay(d, s); } });
    $$("[data-xmod]", el).forEach(b => b.onclick = () => { const k = Number(b.dataset.xmod), x = (sed(d).extra || [])[k]; extraForm(d, qExtra(x), k); });
    $$("[data-xdel]", el).forEach(b => b.onclick = () => { if (!confirm("Eliminare questo allenamento?")) return; const s = sed(d); s.extra = (s.extra || []).filter((_, k) => k !== Number(b.dataset.xdel)); setDay(d, s); renderWeeks(); });
  });
}

// sposta la forza in un altro giorno (o mattina/pomeriggio), senza toccare la corsa
function togliForza(x) {
  const f = C.forzaDi(x), o = { forza: f, forzaFacolt: !!x.forzaFacolt, forzaLeggera: !!x.forzaLeggera, forzaFatto: x.forzaFatto, forzaQuando: x.forzaQuando };
  delete x.forza; delete x.forzaFacolt; delete x.forzaLeggera; delete x.forzaFatto; delete x.forzaQuando;
  if (x.tipo) x.tipo = C.senzaForza(x.tipo.replace(/\s*\(facoltativa\)\s*$/i, ""));
  if (x.imp) { x.imp = Object.assign({}, x.imp, { dett: C.senzaForza(x.imp.dett) }); if (!(Number(x.imp.km) > 0)) { x.imp.target = "-"; x.imp.tapis = "-"; } }
  if (!hasRun(x) && !x.tipo) x.tipo = C.dow(x.data || "2026-01-01") === 6 ? "Jolly" : "Riposo";
  return o;
}

// corsa di un giorno senza la forza, e giorno ricomposto con un'altra corsa
const RUNK = ["tipo", "parti", "imp", "nota", "quando", "fatto", "facolt"];
function corsaDi(x) {
  const o = {}; RUNK.forEach(k => { if (x[k] !== undefined) o[k] = clona(x[k]); });
  if (o.tipo) o.tipo = C.senzaForza(o.tipo.replace(/\s*\(facoltativa\)\s*$/i, "")) || undefined;
  if (o.imp) o.imp.dett = C.senzaForza(o.imp.dett);
  if (!(o.parti && o.parti.length) && !(o.imp && Number(o.imp.km) > 0) && !C.isGara(Object.assign({ data: x.data }, o))) return null;
  return o;
}
function conCorsa(x, corsa) {
  const n = {}; Object.keys(x).forEach(k => { if (!RUNK.includes(k) && k !== "data") n[k] = x[k]; });
  if (!n.forza && C.forzaDi(x)) n.forza = C.forzaDi(x);
  if (corsa) Object.assign(n, clona(corsa)); else { n.parti = []; if (!n.forza) n.tipo = C.dow(x.data) === 6 ? "Jolly" : "Riposo"; }
  if (!n.tipo) delete n.tipo;
  return n;
}
function corsaMenu(d) {
  const s = sed(d), lun = C.monday(d), giorni = [...Array(7)].map((_, k) => C.add(lun, k)).filter(g => g !== d), c = ctx();
  const q = s.quando === "Pomeriggio" ? "Pomeriggio" : "Mattina";
  const nome = g => { const x = sed(g), r = corsaDi(Object.assign({ data: g }, x)); return r ? C.tipoCorsa(Object.assign({ data: g }, r), S.regole) || "Corsa" : "nessuna corsa"; };
  modal(`<h2>Corsa di ${C.GIORNI[C.dow(d)]} ${C.dm(d)}</h2>
    <p class="sub">${esc(C.tipoCorsa(s, S.regole))}: ${esc(C.descrCorsa(s, c))}</p>
    <h3>Scambia con un altro giorno</h3>
    <p class="sub">Si scambia solo la corsa: la forza resta nel suo giorno.</p>
    <label class="fl"><span>Nel nuovo giorno</span><select id="cqn"><option${q === "Mattina" ? " selected" : ""}>Mattina</option><option${q === "Pomeriggio" ? " selected" : ""}>Pomeriggio</option></select></label>
    <div class="glist">${giorni.map(g => `<button class="btn sw" data-cs="${g}"><b>${C.GG[C.dow(g)]} ${C.dm(g)}</b> <span>${esc(nome(g))}</span></button>`).join("")}</div>
    <h3>Altro</h3>
    <div class="row wrap"><button class="btn" id="cq">Sposta ${q === "Pomeriggio" ? "alla mattina" : "al pomeriggio"}</button><button class="btn" id="cman">Scrivila tu</button><button class="btn" id="cia">Chiedi all'IA</button><button class="btn" data-close>Chiudi</button></div>`, close => {
    $$("[data-cs]").forEach(b => b.onclick = () => {
      const d2 = b.dataset.cs; snapshot("Scambio corsa " + C.dm(d) + " ↔ " + C.dm(d2));
      const a = Object.assign({ data: d }, sed(d)), z = Object.assign({ data: d2 }, sed(d2)), ca = corsaDi(a), cz = corsaDi(z);
      if (ca) { ca.fatto = false; ca.quando = $("#cqn").value; } if (cz) { cz.fatto = false; }
      setDay(d, conCorsa(a, cz)); setDay(d2, conCorsa(z, ca)); close(); renderWeeks(); toast("Corse scambiate: " + C.dm(d) + " ↔ " + C.dm(d2));
    });
    $("#cq").onclick = () => { const x = sed(d); x.quando = q === "Pomeriggio" ? "Mattina" : "Pomeriggio"; setDay(d, x); close(); renderWeeks(); };
    $("#cia").onclick = () => { close(); iaPrefill = { tipo: "altro", dal: d, al: d, testo: "Corsa del " + C.dmy(d) + " (" + C.descrCorsa(sed(d), ctx()) + "): " }; nav("ia"); };
    $("#cman").onclick = () => { close(); corsaManuale(d); };
  });
}
function corsaManuale(d) {
  const s = sed(d), c = ctx();
  modal(`<h2>Scrivi la corsa di ${C.GIORNI[C.dow(d)]} ${C.dm(d)}</h2>
    <p class="sub">Una seduta scritta a mano resta com'è: non segue i ritmi calcolati dall'app. Per una seduta che li segue usa "Chiedi all'IA".</p>
    <div class="grid">
      <label class="fl wide"><span>Tipo</span><input id="mt" value="${esc(C.tipoCorsa(s, S.regole))}" placeholder="es. Corsa Lenta, Qualità: Ripetute 1000"></label>
      <label class="fl wide"><span>Dettaglio</span><textarea id="md" rows="3">${esc(C.descrCorsa(s, c))}</textarea></label>
      <label class="fl"><span>Km</span><input id="mk" inputmode="decimal" value="${hasRun(s) ? C.km(C.kmSeduta(s)) : ""}"></label>
      <label class="fl"><span>Ritmo / FC</span><input id="mr" value="${esc(hasRun(s) ? C.target(s, c) : "")}"></label>
    </div>
    <div class="row"><button class="btn pri" id="ms">Salva</button><button class="btn" data-close>Annulla</button></div>`, close => {
    $("#ms").onclick = () => {
      const km = C.parseNum($("#mk").value) || 0, t = $("#mt").value.trim(); if (!t) return toast("Scrivi il tipo");
      snapshot("Corsa a mano " + C.dm(d)); const x = Object.assign({ data: d }, sed(d));
      setDay(d, conCorsa(x, { tipo: t, imp: { dett: $("#md").value.trim(), km, target: $("#mr").value.trim() || "-", tapis: "-" }, quando: x.quando, nota: x.nota }));
      close(); renderWeeks(); toast("Seduta salvata");
    };
  });
}
function spostaForza(d) {
  const s = sed(d), f = C.forzaDi(s); if (!f) return;
  const lun = C.monday(d), giorni = [...Array(7)].map((_, k) => C.add(lun, k));
  const qF = s.forzaQuando || (hasRun(s) ? (s.quando === "Pomeriggio" ? "Pomeriggio" : "Mattina") : "Mattina");
  modal(`<h2>Sposta ${esc(C.forzaTxt(Object.assign({}, s, { forza: f }), S.regole) || "Forza " + f)}</h2>
    <p class="sub">Si sposta solo la forza: la corsa resta dov'è. Scegli prima se la vuoi fare la mattina o il pomeriggio, poi il giorno.</p>
    <label class="fl"><span>Nel nuovo giorno</span><select id="fqn"><option${qF === "Mattina" ? " selected" : ""}>Mattina</option><option${qF === "Pomeriggio" ? " selected" : ""}>Pomeriggio</option></select></label>
    <div class="row wrap">${giorni.filter(g => g !== d).map(g => { const x = sed(g), occ = C.forzaDi(x); return `<button class="btn" data-fd="${g}" ${occ ? "disabled" : ""}>${C.GG[C.dow(g)]} ${C.dm(g)}${occ ? " (c'è già Forza " + occ + ")" : ""}</button>`; }).join("")}</div>
    <div class="row wrap"><label class="fl"><span>Oppure un'altra data</span><input type="date" id="fdx"></label><button class="btn" id="fdxb">Sposta</button></div>
    <div class="row wrap"><button class="btn" id="fq">Stesso giorno, ${qF === "Pomeriggio" ? "alla mattina" : "al pomeriggio"}</button><button class="btn" data-close>Annulla</button></div>`, close => {
    const vai = d2 => {
      if (!d2 || d2 === d) return toast("Scegli un altro giorno");
      const b = sed(d2); if (C.forzaDi(b)) return toast("Quel giorno c'è già la forza");
      snapshot("Forza " + f + " " + C.dm(d) + " → " + C.dm(d2));
      const a = sed(d), o = togliForza(a);
      b.forza = o.forza; b.forzaQuando = $("#fqn").value; if (o.forzaFacolt) b.forzaFacolt = true; if (o.forzaLeggera) b.forzaLeggera = true; if (o.forzaFatto) b.forzaFatto = true;
      if (!hasRun(b) && /^(riposo|jolly)\b/i.test(b.tipo || "")) delete b.tipo;
      if (b.imp && !hasRun(b)) { delete b.tipo; }
      setDay(d, a); setDay(d2, b); close(); renderWeeks(); toast("Forza " + f + " spostata a " + C.GIORNI[C.dow(d2)] + " " + C.dm(d2) + ", " + b.forzaQuando.toLowerCase());
    };
    $$("[data-fd]").forEach(b => b.onclick = () => vai(b.dataset.fd));
    $("#fdxb").onclick = () => vai($("#fdx").value);
    $("#fq").onclick = () => { const x = sed(d); x.forzaQuando = qF === "Pomeriggio" ? "Mattina" : "Pomeriggio"; setDay(d, x); close(); renderWeeks(); };
  });
}
function dayMenu(d) {
  const s = sed(d);
  modal(`<h2>${C.GIORNI[C.dow(d)]} ${C.dmy(d)}</h2>
    <label class="fl wide"><span>Le mie note (sensazioni, tempi, FC media...)</span><textarea id="mn" rows="3">${esc(s.mie || "")}</textarea></label>
    <div class="row"><button class="btn pri" id="mns">Salva nota</button></div>
    <h3>Cambia</h3>
    <div class="row wrap">
      <label class="fl"><span>Scambia con il giorno</span><input type="date" id="sw" value=""></label>
      <button class="btn" id="swb">Scambia</button>
    </div>
    <div class="row wrap"><button class="btn" id="fac">${s.facolt ? "Togli facoltativa" : "Segna la seduta come facoltativa"}</button>${s.forza || /forza/i.test(s.tipo || "") ? `<button class="btn" id="facf">${s.forzaFacolt ? "Forza obbligatoria" : "Forza facoltativa"}</button>` : ""}</div>
    <div class="row wrap"><button class="btn" id="mvq">Sposta l'allenamento ${s.quando === "Pomeriggio" ? "alla mattina" : "al pomeriggio"}</button><button class="btn" id="rip">Metti riposo</button><button class="btn" id="aia">Chiedi una modifica all'IA</button><button class="btn" data-close>Chiudi</button></div>`, close => {
    $("#fac").onclick = () => { const x = sed(d); x.facolt = !x.facolt; setDay(d, x); close(); renderWeeks(); };
    if ($("#facf")) $("#facf").onclick = () => { const x = sed(d); if (!x.forza) { const m2 = String(x.tipo || "").match(/forza ([ABC])/i); x.forza = m2 ? m2[1].toUpperCase() : "A"; } x.forzaFacolt = !x.forzaFacolt; if (x.tipo) x.tipo = x.tipo.replace(/\s*\(facoltativa\)/gi, "") + (x.forzaFacolt && /forza/i.test(x.tipo) ? " (facoltativa)" : ""); setDay(d, x); close(); renderWeeks(); };
    $("#mvq").onclick = () => { const x = sed(d); x.quando = x.quando === "Pomeriggio" ? "Mattina" : "Pomeriggio"; setDay(d, x); close(); renderWeeks(); };
    $("#mns").onclick = () => { const x = sed(d); x.mie = $("#mn").value.trim(); setDay(d, x); close(); renderWeeks(); };
    $("#swb").onclick = () => {
      const d2 = $("#sw").value; if (!d2 || d2 === d) return toast("Scegli un altro giorno");
      snapshot("Scambio " + C.dm(d) + " ↔ " + C.dm(d2));
      const a = sed(d), b = sed(d2); setDay(d, Object.assign(b, { fatto: false, mie: a.mie, extra: a.extra })); setDay(d2, Object.assign(a, { fatto: false, mie: b.mie, extra: b.extra }));
      close(); renderWeeks(); toast("Sedute scambiate");
    };
    $("#rip").onclick = () => { snapshot("Riposo " + C.dm(d)); const x = sed(d); setDay(d, { parti: [], tipo: "Riposo", mie: x.mie, extra: x.extra, nota: "Riposo (modifica manuale)" }); close(); renderWeeks(); };
    $("#aia").onclick = () => { close(); iaPrefill = { tipo: "altro", dal: d, al: d, testo: "Seduta del " + C.dmy(d) + " (" + C.descr(sed(d), ctx()) + "): " }; nav("ia"); };
  });
}
function csv() {
  const c = ctx(), rows = [["Data", "Giorno", "Tipo Allenamento", "Dettaglio e Struttura", "Target Guidato", "Tapis roulant", "Km", "Check", "Note", "Km Sett."]];
  for (const w of settimane()) for (let i = 0; i < 7; i++) {
    const d = C.add(w, i), s = sed(d);
    rows.push([C.dm(d), C.GG[i], C.tipo(s, S.regole), C.descr(s, c), C.target(s, c), C.tapis(s, c), hasRun(s) ? C.km(C.kmSeduta(s)) : "0", s.fatto ? "TRUE" : "FALSE", [s.nota, s.mie].filter(Boolean).join(" · "), i === 6 ? C.km(kmSett(w)) + " km" : ""]);
  }
  const txt = "﻿" + rows.map(r => r.map(x => "\"" + String(x).replace(/"/g, "\"\"") + "\"").join(";")).join("\r\n");
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([txt], { type: "text/csv" })); a.download = "piano-corsa.csv"; a.click();
}

// ---------------- importazione dal foglio Google (file Excel) ----------------
const SHEET_XLSX = "https://docs.google.com/spreadsheets/d/1EFLoL1vPnirwlkkWV0gI59Ujxi1kY4Mc6do2yAkJLAE/export?format=xlsx";
const hasRun = s => !!((s.parti && s.parti.length) || (s.imp && (Number(s.imp.km) > 0 || (s.imp.target && s.imp.target !== "-"))));
// Sedute importate: se il testo segue lo schema solito diventano sedute "vive",
// così seguono ritmi, tapis e impostazioni (es. primo km dei lenti). Solo se i km tornano uguali al foglio.
function vivifica(x, d) {
  if (!x || !x.imp) return x;
  const r = C.leggiDescr(x.imp.dett); if (!r) return x;
  const n = { tipo: x.tipo, parti: r.parti };
  if (r.forza) { n.forza = r.forza; if (r.forzaLeggera) n.forzaLeggera = true; if (r.forza === "C") n.forzaFacolt = true; }
  if (Math.abs(C.kmSeduta(Object.assign({ data: d }, n)) - (Number(x.imp.km) || 0)) > 0.05) return x;
  if (!n.parti.length && !n.forza) return x;
  ["nota", "fatto", "mie", "extra", "quando"].forEach(k => { if (x[k] != null && x[k] !== "") n[k] = x[k]; });
  return n;
}
function ripDaZone() {
  const G = S.garmin; if (!G || G.autoZone === false || !G.zone) return false;
  const rz = (G.zone.RUNNING && G.zone.RUNNING.riposo) || (G.zone.DEFAULT && G.zone.DEFAULT.riposo);
  if (!rz || String(Math.round(rz)) === String(S.atleta.fcRiposo)) return false;
  S.atleta.fcRiposo = String(Math.round(rz)); G.ripUsata = "zone"; return true;
}
function migraZone() {
  const a = S.atleta, z = S.garmin && S.garmin.zone; if (a.fcFonte || !z) return false;
  const m = String(a.fcManuali || "").replace(/\s/g, "");
  if (m && ["RUNNING", "DEFAULT"].some(k => z[k] && zoneTxt(z[k]).replace(/\s/g, "") === m)) a.fcManuali = "";
  a.fcFonte = z.RUNNING ? "garminCorsa" : a.fcManuali ? "manuali" : "garminGen"; return true;
}
function migraImportate() {
  if (S.regole && typeof S.regole.noteIA === "string" && S.regole.noteIA.indexOf("Due qualità a settimana: una di ripetute e una di tempo run o ripetute lunghe.") === 0) { S.regole.noteIA = S.regole.noteIA.replace("Due qualità a settimana: una di ripetute e una di tempo run o ripetute lunghe.", "Qualità: alterna ripetute e tempo run o ripetute lunghe."); setTimeout(save); }
  if (!S.piano || !S.piano.giorni) return false;
  let c = false; if (!S.piano.firma && !S.piano.incompleto) { S.piano.firma = firmaPiano(); c = true; }
  for (const d in S.piano.giorni) { const x = S.piano.giorni[d]; if (x && x.imp) { const n = vivifica(x, d); if (n !== x) { S.piano.giorni[d] = n; c = true; } } }
  return c;
}
function caricaXLSX() {
  if (window.XLSX) return Promise.resolve(window.XLSX);
  return new Promise((ok, ko) => { const sc = document.createElement("script"); sc.src = "xlsx.min.js?v=1"; sc.onload = () => ok(window.XLSX); sc.onerror = () => ko(new Error("Non riesco a caricare il lettore Excel")); document.head.appendChild(sc); });
}
function leggiPiano(wb, X) {
  const blocchi = wb.SheetNames.filter(n => /^blocco/i.test(n));
  if (!blocchi.length) throw new Error("Nel file non trovo i fogli \"Blocco\"");
  const giorni = {}, macro = {}, gare = [];
  let anno = null, mesePrec = null;
  for (const n of blocchi) {
    const rows = X.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: false, defval: "" });
    const titolo = String((rows[0] || [])[0] || "");
    const fase = (titolo.split("\n")[0].replace(/^blocco\s*\d+\s*:\s*/i, "").replace(/\s*\(.*$/, "").trim()) || n;
    if (anno == null) { const y = titolo.match(/\b(20\d\d)\b/); anno = y ? Number(y[1]) : new Date().getFullYear(); }
    for (const r of rows) {
      const m = String(r[0] || "").trim().match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?$/);
      if (!m) continue;
      const dd = Number(m[1]), mm = Number(m[2]);
      if (m[3]) anno = Number(m[3].length === 2 ? "20" + m[3] : m[3]);
      else if (mesePrec != null && mm < mesePrec - 6) anno++;
      mesePrec = mm;
      const d = anno + "-" + String(mm).padStart(2, "0") + "-" + String(dd).padStart(2, "0");
      const tipo = String(r[2] || "").trim(), km = C.parseNum(r[6]) || 0;
      giorni[d] = { tipo, parti: [], imp: { dett: String(r[3] || "").trim(), target: String(r[4] || "").trim() || "-", tapis: String(r[5] || "").trim() || "-", km }, nota: String(r[8] || "").trim(), fatto: /^(true|vero|1|x|si|sì)$/i.test(String(r[7] || "").trim()) };
      const lun = C.monday(d), w = macro[lun] || (macro[lun] = { inizio: lun, fase, km: "", scarico: false, tema: "" });
      const j = String(r[9] || "");
      if (/scarico/i.test(j)) w.scarico = true;
      const kj = j.match(/(\d+(?:[.,]\d+)?)\s*km/); if (kj) w.km = C.parseNum(kj[1]);
      const g = tipo.match(/^gara\s*:?\s*(.*)$/i);
      if (g) { const k = giorni[d].imp.dett.match(/(\d+(?:,\d+)?)\s*km gara/i); gare.push({ id: uid(), nome: g[1] || "Gara", data: d, km: k ? C.parseNum(k[1]) : 10, imp: "B", obiettivo: "" }); }
    }
  }
  const date = Object.keys(giorni).sort();
  if (!date.length) throw new Error("Nel file non trovo righe con una data");
  for (const d of date) giorni[d] = vivifica(giorni[d], d);
  return { giorni, macro: Object.values(macro).sort((a, b) => a.inizio < b.inizio ? -1 : 1), gare, inizio: date[0], fine: date[date.length - 1] };
}
function importaForm() {
  modal(`<h2>Importa il piano dal foglio</h2>
    <p class="sub">Porta nell'app il piano del tuo Google Sheet così com'è: sedute, ritmi, tapis roulant, km, check e note.</p>
    <p><b>1.</b> <a href="${SHEET_XLSX}" target="_blank" rel="noopener">Scarica il foglio in formato Excel</a> (si apre Google e scarica il file).</p>
    <p><b>2.</b> Scegli il file scaricato:</p>
    <label class="fl wide"><input type="file" id="fx" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"></label>
    <div id="fxres" class="res"></div>
    <div class="row"><button class="btn" data-close>Chiudi</button></div>`, close => {
    $("#fx").onchange = async e => {
      const f = e.target.files[0]; if (!f) return;
      const out = $("#fxres"); out.textContent = "Leggo il file...";
      try {
        const X = await caricaXLSX(), wb = X.read(await f.arrayBuffer(), { type: "array" }), r = leggiPiano(wb, X);
        const n = Object.keys(r.giorni).length, fatti = Object.values(r.giorni).filter(x => x.fatto).length, nuoveGare = r.gare.filter(g => g.data >= oggi() && !S.gare.some(x => x.data === g.data));
        out.innerHTML = `Trovati ${n} giorni in ${r.macro.length} settimane, dal ${C.dmy(r.inizio)} al ${C.dmy(r.fine)} (${fatti} già spuntati).${nuoveGare.length ? " Gare nuove: " + nuoveGare.map(g => esc(g.nome) + " " + C.dm(g.data)).join(", ") + "." : ""}<br>${S.piano ? "Il piano attuale verrà sostituito (puoi ripristinarlo da Modifiche IA)." : ""}<div class="row"><button class="btn pri" id="fxok">Importa</button></div>`;
        $("#fxok").onclick = () => {
          if (S.piano) snapshot("Importazione dal foglio");
          S.piano = { inizio: r.inizio, fine: r.fine, creato: Date.now(), strategia: "Importato dal foglio Google il " + C.dmy(oggi()) + ".", macro: r.macro, giorni: r.giorni, importato: true, firma: firmaPiano() };
          S.gare = S.gare.concat(nuoveGare);
          save(true); close(); obAperto = false; wkSel = null; render(); toast("Piano importato", 4000);
        };
      } catch (x) { out.innerHTML = `<span class="err">${esc(x.message || x)}</span>`; }
    };
  });
}

// ---------------- IA (Gemini, come nell'app Menu) ----------------
let gkey = null, gStop = null;
const GMODELS = ["gemini-flash-latest", "gemini-3.7-flash", "gemini-3-flash-preview", "gemini-2.5-flash", "gemini-flash-lite-latest", "gemini-2.5-flash-lite", "gemini-2.0-flash"];
// Ragionamento breve: le risposte arrivano in decine di secondi invece che in minuti.
const thinkCfg = m => /gemini-3|latest/.test(m) ? { thinkingLevel: "low" } : /2\.5-flash-lite/.test(m) ? { thinkingBudget: 0 } : /2\.5/.test(m) ? { thinkingBudget: 512 } : null;
async function gemini(prompt, onModel, img) {
  if (!gkey) { askKey(); throw new Error("Serve la chiave Gemini"); }
  let last = "", quota = false;
  const buono = localStorage.getItem("corsa-gmod");
  const lista = buono && GMODELS.includes(buono) ? [buono].concat(GMODELS.filter(x => x !== buono)) : GMODELS;
  for (const m of lista) {
    let tc = thinkCfg(m);
    for (let tent = 0; tent < 2; tent++) {
      if (gStop && gStop.signal.aborted) throw new Error("Interrotto");
      const ac = new AbortController(), to = setTimeout(() => ac.abort(), 100000);
      const stop = () => ac.abort(); if (gStop) gStop.signal.addEventListener("abort", stop);
      if (onModel) onModel(m);
      try {
        const gc = { responseMimeType: "application/json", temperature: 0.4, maxOutputTokens: 16384 }; if (tc) gc.thinkingConfig = tc;
        const r = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + m + ":generateContent", { method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": gkey }, signal: ac.signal,
          body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: prompt }].concat(img ? [{ inline_data: { mime_type: img.mime, data: img.data } }] : []) }], generationConfig: gc }) });
        const t = await r.text();
        if (r.status === 400 && /API key/i.test(t)) throw new Error("La chiave Gemini non è valida");
        if (r.status === 400 && tc) { tc = null; continue; } // il modello non accetta le impostazioni di ragionamento: riprovo senza
        if (r.status === 429) { quota = true; break; }
        if (r.status !== 200) { last = "Gemini " + r.status; break; }
        const j = JSON.parse(t), txt = (((j.candidates || [])[0] || {}).content || { parts: [] }).parts.map(p => p.text || "").join("");
        const a = txt.indexOf("{"), b = txt.lastIndexOf("}");
        try { const o = JSON.parse(txt.slice(a, b + 1)); localStorage.setItem("corsa-gmod", m); return o; }
        catch (e) { last = "risposta non leggibile (" + (j.candidates && j.candidates[0] && j.candidates[0].finishReason || "?") + ")"; break; }
      } catch (e) {
        if (/chiave/i.test(e.message)) throw e;
        if (gStop && gStop.signal.aborted) throw new Error("Interrotto");
        last = e.name === "AbortError" ? "Gemini ci ha messo troppo" : (e.message || "errore"); break;
      } finally { clearTimeout(to); if (gStop) gStop.signal.removeEventListener("abort", stop); }
    }
  }
  throw new Error(quota ? "Quota Gemini esaurita per ora: riprova fra qualche minuto" : "L'IA non ha risposto (" + last + ")");
}
function askKey() {
  modal(`<h2>Chiave Gemini</h2><p class="sub">La trovi o la crei su <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">Google AI Studio</a>. ${user ? "Viene salvata nel tuo account, come per l'app Menu." : "Resta su questo dispositivo."}</p>
    <label class="fl wide"><span>Chiave</span><input id="kk" type="password" autocomplete="off" placeholder="AIza..."></label>
    <div class="row"><button class="btn pri" id="kok">Salva</button><button class="btn" data-close>Annulla</button></div>`, close => {
    $("#kok").onclick = async () => {
      const k = $("#kk").value.trim(); if (!/^AIza[\w-]{20,}$/.test(k)) return toast("La chiave inizia con AIza");
      gkey = k; localStorage.setItem(LSK, k);
      if (user) try { await window.FBC.saveKey(k); } catch (e) {}
      close(); toast("Chiave salvata"); render();
    };
  });
}

const SCHEMA = `FORMATO DI OGNI GIORNO (JSON):
{"data":"AAAA-MM-GG","tipo":"etichetta breve, es. 'Qualità: Ripetute Brevi', 'Qualità: Tempo Run', 'Corsa Lenta', 'Corsa Lenta + Allunghi', 'Lungo Facile', 'Lungo Progressivo', 'Lungo con Blocchi', 'Rigenerante', 'Riposo', 'Jolly', 'GARA: nome'","forza":null oppure "A","B","C","forzaFacolt":false,"forzaLeggera":false,"parti":[...],"nota":"breve motivazione o consiglio, facoltativa"}
PARTI, in ordine di esecuzione:
- {"t":"risc"} = 2 km di riscaldamento (1 km lento + 5 allunghi). Sempre all'inizio di ogni seduta di qualità e di ogni gara.
- {"t":"lento","km":10,"zona":"z2"} corsa lenta ("z1" per il rigenerante). Km interi o mezzi.
- {"t":"allunghi","n":6} allunghi da 20" (ognuno vale 0,2 km).
- {"t":"rip","n":10,"m":400,"ritmo":"veloce","rec":{"m":200}} ripetute. rec: metri di trotto {"m":200} oppure secondi {"sec":90}.
  ritmo: "veloce" = VO2max (l'app sceglie il ritmo dalla lunghezza: 400 < 600-800 < 1000-1200 < 1600), "soglia" (sotto 3000 m soglia corta, da 3000 m in su soglia), "10k", "mezza", "maratona" (ritmo gara: resta quello qualunque sia la lunghezza).
  ripetute miste: {"t":"rip","n":3,"fasi":[{"m":2000,"ritmo":"mezza"},{"m":1000,"ritmo":"10k"}],"rec":{"sec":120}}
- {"t":"blocco","km":6,"ritmo":"soglia"} tratto continuo: tempo run o blocchi nel lungo. ritmo: "soglia","mezza","maratona","10k".
- {"t":"def","km":2} defaticamento lento.
- {"t":"gara","km":21.0975,"obiettivo":"1:30:00"} solo nel giorno di una gara in calendario.
Giorno di riposo o di sola forza: "parti":[].
NON scrivere km totali, ritmi, tempi o descrizioni: l'app li calcola dalle parti. I km di una seduta sono: ripetute + recuperi (n-1) + riscaldamento + defaticamento; ogni allungo 0,2 km.`;

function regoleTxt() {
  const r = S.regole, a = S.atleta, G = C.GIORNI;
  return `REGOLE DEL COACH (da rispettare sempre):
- Settimana tipo: ${G[r.giornoA]} ${r.forzaA} (niente corsa, oppure al massimo una corsa facile nelle settimane di picco); ${G[r.giornoQ1]} qualità 1 (ripetute)${nQ() >= 2 ? `; ${G[r.giornoQ2]} qualità 2 (tempo run, ripetute lunghe a soglia, ripetute miste, ritmo gara)` : ""}${nQ() >= 3 ? `; ${G[r.giornoQ3]} qualità 3 (a scelta fra ripetute, soglia o ritmo gara, alternando gli stimoli)` : ""}; ${r.forzaB} il ${r.giornoB}; ${r.forzaC} il ${G[r.giornoC]}, facoltativa ("forzaFacolt":true), saltata nelle settimane di gara e senza gambe pesanti prima del lungo; lungo il ${G[r.giornoLungo]}${r.domenicaLibera ? "; la domenica è sempre libera (jolly per le gare): nessun allenamento, solo le gare in calendario" : ""}. 
- GIORNI DI CORSA: si corre SOLO ${giorniCorsa().length} giorni a settimana, cioè ${giorniCorsa().map(i => G[i]).join(", ")}. Negli altri giorni nessuna corsa ("parti":[]): solo forza o riposo (le gare in calendario valgono comunque). Se un giorno previsto per qualità o lungo non è fra quelli di corsa, sposta la seduta su un giorno di corsa vicino; con pochi giorni di corsa tieni comunque le 2 qualità e il lungo e distribuisci il volume settimanale su quei giorni.
- Nei giorni di corsa che non sono qualità né lungo: corsa lenta in Z2.
- Esattamente ${nQ()} sedut${nQ() === 1 ? "a" : "e"} di qualità a settimana oltre al lungo${nQ() > 1 ? " (1 nelle settimane di scarico o di gara)" : ""}. Questo numero vale più di qualsiasi altra indicazione nelle note.
- Qualità = {"t":"risc"} + blocco di lavoro + defaticamento massimo ${r.defMax} km. MAI km lenti di riempimento dopo le ripetute: se serve volume aggiungi ripetute.
- In settimana (lun-ven) nessuna seduta oltre ${r.maxFeriale} km, e oltre 12 km solo quando servono per le qualità.
- Lungo fra 16 e ${r.lungoMax} km; fino a ${r.lungoExtra} km solo poche volte in tutta la preparazione. Alterna lunghi di qualità (progressivi, con blocchi a soglia o a ritmo gara) a lunghi facili.
- Volume settimanale indicativo ${a.kmMin}-${a.kmMax} km (si può stare sotto), picchi occasionali fino a ${a.kmPicco} km, non spesso. Ogni 4a settimana circa di scarico.
- Gare: importanza A = settimana prima alleggerita (scarico, una sola qualità breve a ritmo gara a metà settimana, giorno prima riposo o 5-6 km con allunghi), settimana dopo una mezza o maratona con solo corsa facile i primi 3-4 giorni e niente Forza A il lunedì dopo; importanza B = solo i 2 giorni prima più leggeri; importanza C = come un allenamento, al posto della qualità o del lungo.
- Il ritmo delle ripetute cresce al diminuire della lunghezza (400 più veloci ... soglia da 3 km più lenta); le sedute a ritmo gara restano a ritmo gara.
${r.noteIA ? "- " + r.noteIA.replace(/\n+/g, "\n- ") : ""}`;
}
function atletaTxt() {
  const a = S.atleta, rt = C.ritmi(a, S.regole, S.obiettivo), z = zoneFC();
  const eta = a.nascita ? (new Date().getFullYear() - Number(a.nascita)) + " anni" : "";
  return `ATLETA: ${[a.nome, eta, a.sesso === "F" ? "donna" : "uomo", a.peso && a.peso + " kg"].filter(Boolean).join(", ")}.
Record: 5 km ${a.pb5 || "-"}, 10 km ${a.pb10 || "-"}, mezza ${a.pbHM || "-"}, maratona ${a.pbM || "-"}.
Riferimento attuale: ${a.rifGara || "gara"} ${C.km(C.parseNum(a.rifKm))} km in ${a.rifTempo || "?"}${a.rifData ? " (" + C.dmy(a.rifData) + ")" : ""}.${C.parseNum(a.rif2Km) && a.rif2Tempo ? " Altro tempo recente: " + (a.rif2Gara || "gara") + " " + C.km(C.parseNum(a.rif2Km)) + " km in " + a.rif2Tempo + (a.rif2Data ? " (" + C.dmy(a.rif2Data) + ")" : "") + "." : ""}
${rt ? "Ritmi (min/km): " + C.ZONE.map(([k]) => C.BREVI[k] + " " + rt.zone[k].txt).join(", ") + ". Previsioni: " + rt.equiv.map(([n, , t]) => n + " " + C.durH(t)).join(", ") + "." : ""}
${z ? "Zone FC: " + ["z1", "z2", "z3", "z4", "z5"].map(k => k.toUpperCase() + " " + z[k][0] + (z[k][1] ? "-" + z[k][1] : "+")).join(", ") + "." : ""}
${a.note ? "Note: " + a.note : ""}`;
}
function obiettivoTxt() {
  const o = S.obiettivo;
  const gare = [...S.gare].sort((a, b) => a.data < b.data ? -1 : 1).map(g => `- ${C.dmy(g.data)} (${C.GIORNI[C.dow(g.data)]}): ${g.nome}, ${g.km == 21.0975 ? "mezza maratona" : g.km == 42.195 ? "maratona" : C.km(Number(g.km)) + " km"}, importanza ${g.imp}${g.obiettivo ? ", obiettivo " + g.obiettivo : ""}`).join("\n");
  if (o.tipo === "migliora") {
    const ds = distScelte(o), fine = fineObiettivo(o);
    return `OBIETTIVO: nessuna gara precisa. Migliorare i tempi su ${ds.map(([k, t, n]) => n + (o[t] ? " (obiettivo " + o[t] + ")" : "")).join(", ") || "10 km e mezza maratona"} in ${C.parseNum(o.settimane)} settimane, entro domenica ${fine ? C.dmy(fine) : "?"}. Costruisci il piano per sviluppare insieme le capacità che servono a tutte queste distanze, con il focus che si sposta verso la distanza principale (la prima della lista se non indicato nelle note) nelle ultime settimane. Se nell'ultima domenica non c'è una gara, prevedi un test a tutta sulla distanza principale ({"t":"risc"}, {"t":"gara","km":...}, {"t":"def","km":2}) con la settimana prima alleggerita.${o.note ? "\nNote: " + o.note : ""}
GARE IN CALENDARIO:\n${gare || "- nessuna"}`;
  }
  return `OBIETTIVO: ${o.nome || "gara obiettivo"} il ${o.data ? C.dmy(o.data) + " (" + C.GIORNI[C.dow(o.data)] + ")" : "?"}, ${o.km == 21.0975 ? "mezza maratona" : o.km == 42.195 ? "maratona" : o.km === "altro" ? "distanza nelle note" : o.km + " km"}${o.tempo ? ", tempo obiettivo " + o.tempo : ""}.${o.note ? "\nNote: " + o.note : ""}
GARE IN CALENDARIO:\n${gare || "- nessuna"}`;
}
const sedTxt = d => { const s = sed(d), c = ctx(); return `${d} ${C.GG[C.dow(d)]}: ${C.tipo(s, S.regole)} | ${C.descr(s, c)}${hasRun(s) ? " | " + C.km(C.kmSeduta(s)) + " km" : ""}${s.extra && s.extra.length ? " | in più: " + s.extra.map(extraTxt).join("; ") : ""}${s.mie ? " | note atleta: " + s.mie : ""}${s.facolt ? " | facoltativa" : ""}${s.fatto ? " | fatto" : ""}`; };
const sedJson = d => { const s = sed(d); return JSON.stringify({ data: d, tipo: s.tipo || C.tipo(s, S.regole), forza: s.forza || null, forzaFacolt: !!s.forzaFacolt, forzaLeggera: !!s.forzaLeggera, parti: s.parti || [], ...(s.imp ? { descrizione_attuale: C.descr(s, ctx()) + " (" + C.km(C.kmSeduta(s)) + " km)" } : {}), nota: s.nota || "" }); };

// pulisce e rende coerente una seduta proposta dall'IA
function pulisci(x, d) {
  const r = S.regole, out = { tipo: String(x.tipo || "").slice(0, 80), parti: [], nota: String(x.nota || "").slice(0, 300) };
  if (["A", "B", "C"].includes(x.forza)) { out.forza = x.forza; if (x.forzaFacolt || x.forza === "C") out.forzaFacolt = true; if (x.forzaLeggera) out.forzaLeggera = true; }
  const n = v => { const k = Number(v); return isFinite(k) && k > 0 ? k : 0; };
  for (const p of Array.isArray(x.parti) ? x.parti : []) {
    if (!p || !p.t) continue;
    if (p.t === "risc") out.parti.push({ t: "risc", allunghi: C.parseNum(r.allunghi) != null ? C.parseNum(r.allunghi) : 5 });
    else if (p.t === "lento" && n(p.km)) out.parti.push({ t: "lento", km: C.rhu(n(p.km), 1), zona: p.zona === "z1" ? "z1" : "z2" });
    else if (p.t === "allunghi" && n(p.n)) out.parti.push({ t: "allunghi", n: Math.min(10, Math.round(n(p.n))) });
    else if (p.t === "rip" && n(p.n)) {
      const q = { t: "rip", n: Math.round(n(p.n)) };
      if (Array.isArray(p.fasi) && p.fasi.length) q.fasi = p.fasi.filter(f => n(f.m)).map(f => ({ m: Math.round(n(f.m)), ritmo: String(f.ritmo || "soglia") }));
      else if (n(p.m)) { q.m = Math.round(n(p.m)); q.ritmo = String(p.ritmo || "veloce"); } else continue;
      if (p.rec && n(p.rec.m)) q.rec = { m: Math.round(n(p.rec.m)) }; else if (p.rec && n(p.rec.sec)) q.rec = { sec: Math.round(n(p.rec.sec)) };
      out.parti.push(q);
    }
    else if (p.t === "blocco" && n(p.km)) out.parti.push({ t: "blocco", km: C.rhu(n(p.km), 1), ritmo: String(p.ritmo || "soglia") });
    else if (p.t === "def" && n(p.km)) out.parti.push({ t: "def", km: Math.min(C.rhu(n(p.km), 1), C.parseNum(r.defMax) || 2) });
    else if (p.t === "gara" && n(p.km)) out.parti.push({ t: "gara", km: n(p.km), obiettivo: p.obiettivo ? String(p.obiettivo) : "" });
  }
  const P = out.parti, dow = C.dow(d), g = S.gare.find(z => z.data === d);
  // gara in calendario: deve esserci
  if (g && !P.some(p => p.t === "gara")) { out.parti = [{ t: "risc", allunghi: 5 }, { t: "gara", km: Number(g.km), obiettivo: g.obiettivo || "" }, { t: "def", km: 2 }]; out.tipo = "GARA: " + g.nome; }
  else if (!g && P.some(p => p.t === "gara") && !(S.obiettivo.tipo === "migliora" && d === fineObiettivo(S.obiettivo))) out.parti = P.filter(p => p.t !== "gara");
  // giorni senza corsa
  if (!g && !giorniCorsa().includes(dow) && out.parti.length) { out.parti = []; if (!out.forza) out.tipo = "Riposo"; else out.tipo = ""; }
  // domenica libera
  const test = S.obiettivo.tipo === "migliora" && d === fineObiettivo(S.obiettivo) && out.parti.some(p => p.t === "gara");
  if (test) { out.tipo = "TEST a tutta"; out.parti.forEach(p => { if (p.t === "gara") p.test = true; }); }
  if (r.domenicaLibera && dow === 6 && !g && !test) { out.parti = []; out.forza = undefined; out.tipo = "Jolly"; }
  // qualità: riscaldamento all'inizio e defaticamento alla fine, niente lento dopo le ripetute
  const Q = out.parti;
  const lavoro = Q.some(p => p.t === "rip") || (Q.some(p => p.t === "blocco") && !Q.some(p => p.t === "lento"));
  if (lavoro) {
    if (Q[0].t !== "risc") { const i = Q.findIndex(p => p.t === "risc"); if (i > 0) Q.splice(i, 1); Q.unshift({ t: "risc", allunghi: 5 }); }
    let k = Q.length - 1; while (k > 0 && (Q[k].t === "lento" || Q[k].t === "allunghi")) { Q.splice(k, 1); k--; }
    if (Q[Q.length - 1].t !== "def") Q.push({ t: "def", km: C.parseNum(r.defMax) || 2 });
  }
  if (out.forza === undefined) delete out.forza;
  return out;
}

// Generazione: prima la struttura, poi le settimane a blocchi di 2, tre richieste alla volta.
// Ogni blocco pronto viene salvato subito: se l'app si chiude, "Completa il piano" riparte da lì.
let wakeLock = null;
async function tieniAcceso(on) {
  try { if (on && "wakeLock" in navigator && !wakeLock) wakeLock = await navigator.wakeLock.request("screen"); else if (!on && wakeLock) { await wakeLock.release(); wakeLock = null; } } catch (e) {}
}
function progress(t, err) {
  busy = err ? null : t;
  const p = $("#prog");
  if (p) { p.hidden = !t; p.classList.toggle("errbox", !!err); p.innerHTML = esc(t || "") + (err ? "" : ` <button class="lnk" id="gstop">Interrompi</button>`); const s = $("#gstop"); if (s) s.onclick = () => gStop && gStop.abort(); }
  const b = $("#gen"); if (b) b.disabled = !!busy;
}
const progMsg = () => { const P = S.piano; if (!P || !P.daFare) return ""; const tot = P.totSett || 0; return "Settimane pronte: " + (tot - P.daFare.length) + " di " + tot; };

async function genera(continua, daLunedi, nuovo) {
  const o = S.obiettivo;
  if (busy) return;
  if (!continua) {
    if (o.tipo === "migliora" && !distScelte(o).length) return toast("Scegli almeno una distanza da migliorare");
    if (!fineObiettivo(o)) return toast(o.tipo === "migliora" ? "Inserisci il numero di settimane" : "Inserisci la data della gara obiettivo");
  }
  if (!C.ritmi(S.atleta, S.regole, S.obiettivo)) { toast("Prima inserisci il tempo di riferimento"); return nav("dati"); }
  if (!gkey) return askKey();
  if (nuovo && S.piano) { mettiDaParte(); save(true); }
  gStop = new AbortController(); tieniAcceso(true);
  const t0 = Date.now(), tick = setInterval(() => { if (busy) progress(busy.replace(/ \(\d+ s\)$/, "") + " (" + Math.round((Date.now() - t0) / 1000) + " s)"); }, 1000);
  try {
    if (!continua) {
      let inizio = C.monday(o.inizio || inizioDefault()), keepUntil = null;
      if (S.piano && !S.piano.incompleto && daLunedi) { keepUntil = C.add(daLunedi, -1); inizio = daLunedi; }
      else if (S.piano && !S.piano.incompleto) {
        const scelta = await new Promise(res => modal(`<h2>Rigenerare il piano?</h2><p>Le settimane già passate restano come sono. Da quando vuoi rifare le tabelle?</p>
          <p class="sub">Per una gara aggiunta non serve: usa "ricalcola" accanto alla gara, che rifà solo le settimane vicine.</p>
          <div class="row wrap"><button class="btn pri" id="r1">Da lunedì prossimo (${C.dm(C.monday(C.add(oggi(), 7)))})</button><button class="btn" id="r2">Da questa settimana</button><button class="btn" id="r3">Tutto dall'inizio</button><button class="btn" data-close id="r0">Annulla</button></div>`, close => {
          $("#r1").onclick = () => { close(); res(C.monday(C.add(oggi(), 7))); }; $("#r2").onclick = () => { close(); res(C.monday(oggi())); };
          $("#r3").onclick = () => { close(); res("tutto"); }; $("#r0").onclick = () => { close(); res(null); };
        }));
        if (!scelta) return;
        if (scelta !== "tutto") { keepUntil = C.add(scelta, -1); inizio = scelta; }
      }
      const fine = fineObiettivo(o);
      if (fine < inizio) return toast("La gara obiettivo è prima dell'inizio");
      const lunedi = []; for (let d = inizio; d <= fine; d = C.add(d, 7)) lunedi.push(d);
      progress("L'IA sta impostando la struttura delle " + lunedi.length + " settimane...");
      const prec = keepUntil ? [...Array(14)].map((_, i) => C.add(keepUntil, i - 13)).filter(d => S.piano.giorni[d]).map(sedTxt).join("\n") : "";
      const macro = await gemini(`Sei un allenatore di corsa esperto e preciso. Prepara la struttura di un piano di allenamento in italiano.
${atletaTxt()}
${obiettivoTxt()}
${regoleTxt()}
Oggi è ${C.dmy(oggi())}. Il piano va dal ${C.dmy(inizio)} (lunedì) ${o.tipo === "migliora" ? "a domenica" : "al giorno della gara obiettivo"} ${C.dmy(fine)}: ${lunedi.length} settimane, che iniziano nei lunedì ${lunedi.join(", ")}.
${prec ? "ULTIME DUE SETTIMANE GIÀ FATTE/IN CORSO:\n" + prec : ""}
Valuta se l'obiettivo (o i tempi obiettivo) è realistico rispetto al riferimento attuale e imposta la progressione (base, sviluppo, specifico, scarico, rifinitura) tenendo conto delle gare in calendario.
Rispondi SOLO con JSON: {"strategia":"2-3 frasi su strategia e realismo dell'obiettivo","settimane":[{"inizio":"AAAA-MM-GG (il lunedì)","fase":"nome breve della fase","km":numero km previsti,"scarico":true/false,"tema":"qualità 1, qualità 2 e lungo previsti, in una frase"}]} con una voce per ognuno dei ${lunedi.length} lunedì.`);
      const M = (macro.settimane || []).filter(w => lunedi.includes(w.inizio));
      if (S.piano) snapshot("Piano rigenerato");
      const vecchio = S.piano;
      const tenuti = keepUntil && vecchio ? Object.fromEntries(Object.entries(vecchio.giorni).filter(([d]) => d <= keepUntil)) : {};
      const macroVecchia = keepUntil && vecchio ? (vecchio.macro || []).filter(w => w.inizio <= keepUntil) : [];
      S.piano = { inizio: keepUntil && vecchio ? vecchio.inizio : inizio, fine, creato: Date.now(), strategia: macro.strategia || "", macro: macroVecchia.concat(M), giorni: tenuti, incompleto: true, daFare: lunedi.slice(), totSett: lunedi.length };
      if (!S.obiettivo.inizio) S.obiettivo.inizio = S.piano.inizio;
      save(true); render();
    }
    await scriviSettimane();
    delete S.piano.incompleto; delete S.piano.daFare; delete S.piano.totSett; S.piano.firma = firmaPiano();
    save(true); progress(null); render(); toast("Piano pronto: controlla gli avvisi delle settimane", 5000);
  } catch (e) {
    busy = null; render();
    progress((e.message === "Interrotto" ? "Interrotto." : "Errore: " + (e.message || e) + ".") + (S.piano && S.piano.incompleto ? " " + progMsg() + ": premi Completa il piano per continuare." : ""), true);
  } finally { clearInterval(tick); gStop = null; tieniAcceso(false); }
}
async function scriviSettimane() {
  const P = S.piano, fine = P.fine, M = P.macro || [];
  const blocchi = []; const da = P.daFare.slice().sort();
  for (let i = 0; i < da.length; i += 2) blocchi.push(da.slice(i, i + 2));
  progress("L'IA sta scrivendo le settimane... " + progMsg());
  let errore = null, idx = 0;
  const lavora = async () => {
    while (idx < blocchi.length && !errore) {
      const blocco = blocchi[idx++], inizio = blocco[0], ult = C.add(blocco[blocco.length - 1], 6), a = ult > fine ? fine : ult;
      const date = []; for (let d = inizio; d <= a; d = C.add(d, 1)) date.push(d);
      const prima = [...Array(7)].map((_, k) => C.add(inizio, k - 7)).filter(d => P.giorni[d]).map(sedTxt).join("\n");
      try {
        const res = await gemini(`Sei un allenatore di corsa esperto e preciso. Scrivi nel dettaglio le sedute di alcune settimane di un piano.
${atletaTxt()}
${obiettivoTxt()}
${regoleTxt()}
STRATEGIA: ${P.strategia || ""}
STRUTTURA DEL PIANO (tutte le settimane):
${M.map(w => `- ${w.inizio}: ${w.fase}${w.scarico ? " (scarico)" : ""}, ~${w.km} km. ${w.tema}`).join("\n")}
${prima ? "SETTIMANA PRECEDENTE:\n" + prima : ""}
ADESSO scrivi TUTTI i giorni dal ${C.dmy(inizio)} al ${C.dmy(a)} (${date.length} giorni: ${date.join(", ")}), rispettando i km previsti per ogni settimana (somma dei km delle sedute), il tema di ogni settimana e variando gli allenamenti rispetto alle settimane vicine.
${SCHEMA}
Rispondi SOLO con JSON: {"giorni":[...un oggetto per ognuna delle ${date.length} date, in ordine...]}`);
        const arr = Array.isArray(res.giorni) ? res.giorni : [];
        for (const d of date) { const x = arr.find(z => z && z.data === d); P.giorni[d] = pulisci(x || { tipo: "", parti: [] }, d); }
        P.daFare = P.daFare.filter(w => !blocco.includes(w));
        save(); progress("L'IA sta scrivendo le settimane... " + progMsg());
        if (page === "piano" && $("#weeks")) renderWeeks();
      } catch (e) { errore = e; }
    }
  };
  await Promise.all([lavora(), lavora(), lavora()]);
  if (errore) throw errore;
}
function sedTxtFrom(d, x) { const s = Object.assign({ data: d }, x), c = ctx(); return `${d} ${C.GG[C.dow(d)]}: ${C.tipo(s, S.regole)} | ${C.descr(s, c)} | ${C.km(C.kmSeduta(s))} km`; }

// ---------------- pagina Modifiche IA ----------------
let iaPrefill = null, proposta = null;
function pIA(m) {
  if (!S.piano) { m.innerHTML = `<section class="card"><h2>Modifiche con l'IA</h2><p>Prima crea il piano nella pagina <a href="#" id="gop">Allenamenti</a>.</p></section>`; $("#gop").onclick = e => { e.preventDefault(); nav("piano"); }; return; }
  const f = iaPrefill || { tipo: "gara", dal: oggi(), al: oggi(), testo: "" }; iaPrefill = null;
  if (f.auto) setTimeout(proponi, 0);
  const h = storia();
  m.innerHTML = `
  <section class="card"><h2>Cosa è successo?</h2>
    <p class="sub">Gara non prevista, malattia, dolore, viaggio, stanchezza... L'IA propone come cambiare le settimane coinvolte; tu vedi le differenze e decidi se applicarle.</p>
    <div class="grid">
      <label class="fl"><span>Tipo</span><select id="it">${[["gara", "Gara non prevista"], ["malattia", "Malattia o infortunio"], ["impegno", "Impegno, viaggio, poco tempo"], ["stanchezza", "Stanchezza, seduta saltata o andata male"], ["altro", "Altro"]].map(([k, n]) => `<option value="${k}" ${f.tipo === k ? "selected" : ""}>${n}</option>`).join("")}</select></label>
      <label class="fl"><span>Dal</span><input id="idal" type="date" value="${f.dal}"></label>
      <label class="fl"><span>Al</span><input id="ial" type="date" value="${f.al}"></label>
      <label class="fl"><span>Settimane da ricalcolare prima</span><select id="iprima">${[0, 1, 2, 3].map(k => `<option value="${k}" ${k === (f.prima != null ? f.prima : (f.tipo === "gara" ? 1 : 0)) ? "selected" : ""}>${k === 0 ? "nessuna" : k}</option>`).join("")}</select><small>Per le gare: 1 settimana (importanza B), 2 (importanza A) per lo scarico</small></label>
      <label class="fl"><span>Settimane da ricalcolare dopo</span><select id="idopo">${[1, 2, 3, 4].map(k => `<option ${k === 2 ? "selected" : ""}>${k}</option>`).join("")}</select></label>
      <label class="fl wide"><span>Descrivi</span><textarea id="itx" rows="4" placeholder="Es. ho la febbre da ieri, penso di stare fermo 3 giorni">${esc(f.testo)}</textarea></label>
    </div>
    <div class="row"><button class="btn pri" id="ipr" ${busy ? "disabled" : ""}>Proponi modifiche</button></div>
    <div id="iprog" class="prog" ${busy ? "" : "hidden"}>${esc(busy || "")}</div>
  </section>
  <div id="iprop"></div>
  <section class="card"><h2>Ultime modifiche</h2>
    ${h.length ? `<ul class="gl">${h.map((x, i) => `<li>${new Date(x.at).toLocaleString("it-IT", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })} · ${esc(x.motivo)} <button class="lnk" data-undo="${i}">ripristina com'era prima</button></li>`).join("")}</ul>` : `<p class="sub">Nessuna.</p>`}
  </section>`;
  $("#ipr").onclick = proponi;
  $("#it").onchange = () => { $("#iprima").value = $("#it").value === "gara" ? "1" : "0"; };
  $$("[data-undo]").forEach(b => b.onclick = () => {
    const x = storia()[Number(b.dataset.undo)]; if (!x) return;
    snapshot("Ripristino"); S.piano = x.piano; S.gare = x.gare || S.gare; save(true); toast("Piano ripristinato"); render();
  });
  if (proposta) showProposta();
}
async function proponi() {
  const tipo = $("#it").value, dal = $("#idal").value, al = $("#ial").value || dal, testo = $("#itx").value.trim(), dopo = Number($("#idopo").value);
  if (!dal || !testo) return toast("Scrivi le date e cosa è successo");
  if (!gkey) return askKey();
  const P = S.piano, imp = (S.gare.find(g => g.data >= dal && g.data <= al) || {}).imp;
  const prima = 7 * Number($("#iprima").value);
  let da = C.monday(C.add(dal, -prima)); if (da < C.monday(oggi())) da = C.monday(oggi());
  if (da < oggi()) da = oggi(); // i giorni passati non si toccano
  let a = C.add(C.monday(al), 6 + 7 * dopo); if (a > P.fine) a = P.fine;
  if (a < da) return toast("Le date sono fuori dal piano");
  const date = []; for (let d = da; d <= a; d = C.add(d, 1)) date.push(d);
  const lunPrima = [...Array(7)].map((_, k) => C.add(da, k - 7));
  const step = t => { busy = t; const p = $("#iprog"); if (p) { p.hidden = !t; p.textContent = t || ""; } const b = $("#ipr"); if (b) b.disabled = !!t; };
  step("L'IA sta valutando le modifiche dal " + C.dm(da) + " al " + C.dm(a) + "...");
  try {
    const res = await gemini(`Sei un allenatore di corsa esperto e preciso. Il piano dell'atleta va adattato a un imprevisto.
${atletaTxt()}
${obiettivoTxt()}
${regoleTxt()}
STRATEGIA DEL PIANO: ${P.strategia || ""}
STRUTTURA: ${(P.macro || []).filter(w => w.inizio >= C.add(da, -7) && w.inizio <= a).map(w => `${w.inizio}: ${w.fase}${w.scarico ? " (scarico)" : ""}, ~${w.km} km. ${w.tema}`).join(" | ")}
GIORNI PRECEDENTI (non modificabili):
${lunPrima.filter(d => d >= P.inizio).map(sedTxt).join("\n")}
IMPREVISTO (${tipo}) dal ${C.dmy(dal)} al ${C.dmy(al)}: ${testo}
PIANO ATTUALE DEI GIORNI DA RIVEDERE (JSON):
${date.map(sedJson).join("\n")}
Riscrivi TUTTI i giorni dal ${C.dmy(da)} al ${C.dmy(a)} (${date.length} giorni) adattandoli all'imprevisto: cambia solo quello che serve. Per un giorno che resta com'è scrivi solo {"data":"AAAA-MM-GG","uguale":true}; per i giorni che cambi scrivi la seduta completa con le parti. Alla fine dell'intervallo ricollegati al piano che segue. Dopo malattia o infortunio riprendi in modo graduale; non recuperare le sedute perse.
${SCHEMA}
Rispondi SOLO con JSON: {"spiegazione":"2-4 frasi su cosa cambi e perché","giorni":[...un oggetto per ognuna delle ${date.length} date...]}`);
    const arr = Array.isArray(res.giorni) ? res.giorni : [];
    const nuovi = {};
    for (const d of date) { const x = arr.find(z => z && z.data === d); if (x && !x.uguale) nuovi[d] = pulisci(x, d); }
    proposta = { spiegazione: res.spiegazione || "", nuovi, motivo: ({ gara: "Gara", malattia: "Malattia/infortunio", impegno: "Impegno", stanchezza: "Stanchezza", altro: "Modifica" })[tipo] + " " + C.dm(dal) + ": " + testo.slice(0, 60) };
    step(null); showProposta();
  } catch (e) { step(null); toast(e.message || String(e), 7000); }
}
const firma = s => JSON.stringify({ t: s.tipo || "", f: s.forza || null, p: s.parti || [], i: s.imp || null });
function showProposta() {
  const box = $("#iprop"); if (!box || !proposta) return;
  const c = ctx(), date = Object.keys(proposta.nuovi).sort();
  const cambi = date.filter(d => firma(sed(d)) !== firma(proposta.nuovi[d]));
  const sett = [...new Set(date.map(C.monday))];
  const kmNuovo = lun => { let t = 0; for (let i = 0; i < 7; i++) { const d = C.add(lun, i); t += C.kmSeduta(proposta.nuovi[d] ? Object.assign({ data: d }, proposta.nuovi[d]) : sed(d)); } return C.rhu(t, 1); };
  box.innerHTML = `<section class="card prop"><h2>Proposta dell'IA</h2><p>${esc(proposta.spiegazione)}</p>
    <p class="sub">${cambi.length} giorni cambiati. Km settimanali: ${sett.map(w => C.dm(w) + " " + C.km(kmSett(w)) + " → " + C.km(kmNuovo(w))).join(" · ")}</p>
    ${cambi.map(d => { const o = sed(d), n = Object.assign({ data: d }, proposta.nuovi[d]); return `<div class="diff"><b>${C.GG[C.dow(d)]} ${C.dm(d)}</b>
      <div class="old">Prima: ${esc(C.tipo(o, S.regole))} · ${esc(C.descr(o, c))}${o.parti && o.parti.length ? " · " + C.km(C.kmSeduta(o)) + " km" : ""}</div>
      <div class="new">Dopo: ${esc(C.tipo(n, S.regole))} · ${esc(C.descr(n, c))}${n.parti && n.parti.length ? " · " + C.km(C.kmSeduta(n)) + " km" : ""}${n.nota ? `<br><i>${esc(n.nota)}</i>` : ""}</div></div>`; }).join("") || "<p>Nessun cambiamento.</p>"}
    <div class="row"><button class="btn pri" id="pok">Applica</button><button class="btn" id="pno">Scarta</button></div></section>`;
  $("#pok").onclick = () => {
    snapshot(proposta.motivo);
    for (const d of cambi) { const old = sed(d); S.piano.giorni[d] = Object.assign({}, proposta.nuovi[d], old.mie ? { mie: old.mie } : {}, old.extra ? { extra: old.extra } : {}, old.quando ? { quando: old.quando } : {}, old.facolt ? { facolt: true } : {}); }
    proposta = null; save(true); toast("Modifiche applicate"); nav("piano");
  };
  $("#pno").onclick = () => { proposta = null; box.innerHTML = ""; };
}

// ---------------- accesso ----------------
function loginScreen(force) {
  $("#main").innerHTML = `<section class="card login"><h2>Accedi</h2>
    <p class="sub">Entra con lo stesso account Google dell'app Menu di casa: piano e dati restano salvati e la chiave Gemini è già pronta.</p>
    <button class="btn pri gbtn" id="lgoo"><svg viewBox="0 0 48 48" width="22" height="22" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>Accedi con Google</button>
    <p id="lerr" class="err"></p>
    <details class="altro"><summary>Accedi con email e password</summary>
    <label class="fl wide"><span>Email</span><input id="le" type="email" autocomplete="username"></label>
    <label class="fl wide"><span>Password</span><input id="lp" type="password" autocomplete="current-password"></label>
    <div class="row wrap"><button class="btn" id="lok">Entra</button><button class="lnk" id="lres">Password dimenticata</button></div></details>
    <hr><button class="btn" id="lloc">Usa senza account (solo su questo dispositivo)</button></section>`;
  $("#tabs").innerHTML = "";
  $("#lgoo").onclick = async () => {
    $("#lerr").textContent = "";
    try { await window.FBC.google(); }
    catch (e) { const c = e.code || e.message || ""; if (/popup-closed|cancelled-popup/i.test(c)) return; $("#lerr").textContent = /unauthorized-domain/i.test(c) ? "Questo indirizzo non è autorizzato per l'accesso Google (" + c + ")" : "Accesso con Google non riuscito (" + c + ")"; }
  };
  $("#lok").onclick = async () => {
    $("#lerr").textContent = "";
    try { await window.FBC.login($("#le").value.trim(), $("#lp").value); }
    catch (e) { $("#lerr").textContent = /invalid|wrong|not-found|credential/i.test(e.code || "") ? "Email o password sbagliate" : "Accesso non riuscito (" + (e.code || e.message) + ")"; }
  };
  $("#lres").onclick = async () => { const e = $("#le").value.trim(); if (!e) return toast("Scrivi prima l'email"); try { await window.FBC.reset(e); toast("Ti ho mandato l'email per cambiare password"); } catch (x) { toast("Non riesco: " + (x.code || x.message)); } };
  $("#lloc").onclick = () => { localStorage.setItem(LSM, "locale"); render(); };
}

async function onUser(u) {
  user = u;
  if (!u) { if (localStorage.getItem(LSM) === "locale") render(); else loginScreen(); return; }
  localStorage.removeItem(LSM);
  $("#main").innerHTML = `<p class="sub center">Carico i tuoi dati...</p>`;
  try {
    const cloud = await window.FBC.load(); modo = window.FBC.mode();
    if (cloud && (!S.at || cloud.at >= S.at)) { S = merge(DEF(), cloud); try { localStorage.setItem(LS, JSON.stringify(S)); } catch (e) {} if (migraImportate() | ripDaZone() | migraZone()) save(); }
    else if (S.at && modo !== "local") cloudSave();
    cloudOk = true;
  } catch (e) { cloudOk = false; toast("Cloud non raggiungibile: uso i dati di questo dispositivo"); }
  const k = await window.FBC.key(); if (k) { gkey = k; localStorage.setItem(LSK, k); }
  render();
}


// ---------------- aggiornamento dell'APK (solo dentro l'app Android) ----------------
// L'APK apre /corsa/?apk=N (N = versionCode): la ricordo; i vecchi APK senza N si riconoscono dal referrer.
function checkApk() {
  let v = null;
  try {
    const q = new URLSearchParams(location.search);
    if (q.get("apk")) { v = q.get("apk"); localStorage.setItem("corsa-apk", v); q.delete("apk"); history.replaceState(null, "", location.pathname + (q.toString() ? "?" + q : "") + location.hash); }
    else if (/^android-app:\/\/io\.github\.enricogirelli\.corsa/.test(document.referrer) && !localStorage.getItem("corsa-apk")) localStorage.setItem("corsa-apk", "2");
    v = Number(localStorage.getItem("corsa-apk")) || 0;
  } catch (e) { return; }
  if (!v) return;
  fetch("apk.json?t=" + Date.now(), { cache: "no-store" }).then(r => r.ok ? r.json() : null).then(j => {
    if (!j || !(Number(j.versionCode) > v) || localStorage.getItem("corsa-apk-salta") === String(j.versionCode)) return;
    const d = document.createElement("div"); d.className = "apkup";
    d.innerHTML = `<div><b>Aggiornamento disponibile</b><small>Corsa ${esc(j.versionName || "")}${j.note ? " · " + esc(j.note) : ""}</small></div><a class="btn pri" href="${esc(j.url)}" download>Scarica</a><button class="lnk" aria-label="Più tardi">Più tardi</button>`;
    d.querySelector("button").onclick = () => { localStorage.setItem("corsa-apk-salta", String(j.versionCode)); d.remove(); };
    d.querySelector("a").onclick = () => setTimeout(() => toast("Apri il file scaricato e conferma \"Aggiorna\""), 800);
    document.body.appendChild(d);
  }).catch(() => {});
}

function start() {
  checkApk();
  loadLocal();
  if (migraImportate() | ripDaZone() | migraZone()) save();
  gkey = localStorage.getItem(LSK) || null;
  if (localStorage.getItem(LSM) === "locale") render(); else $("#main").innerHTML = `<p class="sub center">Apro l'app...</p>`;
  const go = () => window.FBC.onUser(onUser);
  if (window.FBC) go(); else window.addEventListener("fbc-ready", go, { once: true });
  setTimeout(() => { if (!window.FBC && !localStorage.getItem(LSM)) toast("Non riesco a caricare l'accesso: controlla la connessione"); }, 15000);
}
window.addEventListener("error", e => toast("Errore: " + (e.message || e)));
start();
})();
