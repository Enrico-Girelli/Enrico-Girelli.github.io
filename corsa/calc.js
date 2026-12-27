// Calcoli dell'app Corsa: ritmi, km, descrizioni, tapis roulant, controlli.
// Nessuna dipendenza: usato dalla pagina e dai test (node).
(function (root) {
"use strict";
const R = {};

// ---------- formati ----------
const rhu = (x, d = 0) => { const f = Math.pow(10, d); return Math.floor(x * f + 0.5 + 1e-9) / f; }; // arrotonda per eccesso dal mezzo
R.rhu = rhu;
R.num = (x, d = 1) => { if (x == null || isNaN(x)) return ""; const v = rhu(x, d); return (Number.isInteger(v) ? String(v) : v.toFixed(d)).replace(".", ","); };
R.num1 = x => rhu(x, 1).toFixed(1).replace(".", ",");
R.km = x => R.num(x, 1);
R.pace = s => { if (s == null || !isFinite(s)) return "-"; s = Math.round(s); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };
R.dur = s => { s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return h ? h + ":" + String(m).padStart(2, "0") + ":" + String(x).padStart(2, "0") : m + ":" + String(x).padStart(2, "0"); };
R.durH = s => { s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return h + ":" + String(m).padStart(2, "0") + ":" + String(x).padStart(2, "0"); };
R.parseTime = t => { // "41:50", "1:36:00", "0:41:56", "4:11" -> secondi
  if (t == null) return null; t = String(t).trim().replace(/[.,]/g, ":"); if (!t) return null;
  const p = t.split(":").map(Number); if (p.some(isNaN)) return null;
  if (p.length === 3) return p[0] * 3600 + p[1] * 60 + p[2];
  if (p.length === 2) return p[0] * 60 + p[1];
  if (p.length === 1) return p[0] * 60;
  return null;
};
R.parseNum = v => { if (v == null || v === "") return null; const n = Number(String(v).replace(",", ".")); return isNaN(n) ? null : n; };
R.recTxt = s => s % 60 === 0 ? (s / 60) + "'" : s < 120 ? s + "\"" : Math.floor(s / 60) + "'" + String(s % 60).padStart(2, "0") + "\"";

// ---------- date ----------
R.iso = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
R.date = s => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d, 12); };
R.add = (s, n) => { const d = R.date(s); d.setDate(d.getDate() + n); return R.iso(d); };
R.monday = s => { const d = R.date(s); const w = (d.getDay() + 6) % 7; d.setDate(d.getDate() - w); return R.iso(d); };
R.dow = s => (R.date(s).getDay() + 6) % 7; // 0 = lunedì
R.GG = ["Lun", "Mar", "Mer", "Gio", "Ven", "Sab", "Dom"];
R.GIORNI = ["lunedì", "martedì", "mercoledì", "giovedì", "venerdì", "sabato", "domenica"];
R.dm = s => s.slice(8, 10) + "/" + s.slice(5, 7);
R.dmy = s => s.slice(8, 10) + "/" + s.slice(5, 7) + "/" + s.slice(0, 4);
R.days = (a, b) => Math.round((R.date(b) - R.date(a)) / 864e5);

// ---------- ritmi (stessa logica del foglio Ritmi) ----------
R.ZONE = [
  ["z1", "Rigenerante (Z1)", "Maratona prevista + 45-75\""],
  ["z2", "Lento / Fondo (Z2)", "Maratona prevista + 25-55\""],
  ["maratona", "Ritmo Medio (maratona)", "Obiettivo maratona, o previsione se vuoto (-3\" / +2\")"],
  ["mezza", "Ritmo Mezza", "Obiettivo mezza, o mezza equivalente (± 2\")"],
  ["soglia", "Soglia (ripetute da 3 km in su, blocchi, tempo run)", "Equivalente sui 15 km + 1-5\""],
  ["sogliaCorta", "Soglia corta (ripetute 1000-2000 m, chiusure da 1 km)", "Equivalente sui 15 km - 3\" / + 1\""],
  ["r10k", "Ritmo 10 km", "Obiettivo 10 km, o 10 km equivalente (± 2,5\")"],
  ["r1600", "Ripetute 1600 m (VO2max, piramide)", "5 km equivalente + 0-4\""],
  ["r1000", "Ripetute 1000-1200 m (VO2max)", "5 km equivalente - 0-5\""],
  ["r800", "Ripetute 600-800 m (VO2max)", "5 km equivalente - 5-10\""],
  ["r400", "200-400 m", "5 km equivalente - 15-20\""]
];
R.lun = m => m >= 2000 && m % 1000 === 0 ? (m / 1000) + " km" : m >= 1000 && m % 1000 !== 0 && m > 2000 ? R.km(m / 1000) + " km" : m + " m";
R.nomeR = (q, k) => q.nome || R.NOMI[k];
R.NOMI = { z1: "Z1", z2: "Z2", maratona: "ritmo medio", mezza: "ritmo mezza", soglia: "soglia", sogliaCorta: "soglia corta", r10k: "ritmo 10 km", r1600: "VO2max", r1000: "VO2max", r800: "VO2max", r400: "veloci" };
R.BREVI = { z1: "Z1", z2: "Lento", maratona: "Medio", mezza: "Mezza", soglia: "Soglia 3+ km", sogliaCorta: "Soglia corta", r10k: "10 km", r1600: "1600 m", r1000: "1000 m", r800: "600-800 m", r400: "400 m" };

R.equiv = (refKm, refSec, km, ex) => refSec * Math.pow(km / refKm, ex);
// tempi obiettivo per distanza (gara obiettivo o "migliorare su più distanze")
R.obiettiviGara = ob => {
  const o = {}; if (!ob) return o;
  if (ob.tipo === "migliora") { if (ob.m10 && R.parseTime(ob.t10)) o.k10 = R.parseTime(ob.t10); if (ob.mHM && R.parseTime(ob.tHM)) o.hm = R.parseTime(ob.tHM); if (ob.mM && R.parseTime(ob.tM)) o.m = R.parseTime(ob.tM); }
  else { const t = R.parseTime(ob.tempo), k = Number(ob.km); if (t) { if (k === 10) o.k10 = t; if (k === 21.0975) o.hm = t; if (k === 42.195) o.m = t; } }
  return o;
};

R.GIORNI_RECENTE = 90;
R.rifRecente = a => {
  const oggi = new Date(), o = oggi.getFullYear() + "-" + String(oggi.getMonth() + 1).padStart(2, "0") + "-" + String(oggi.getDate()).padStart(2, "0");
  const ok = d => !d || R.days(d, o) <= R.GIORNI_RECENTE;
  return !!(ok(a.rifData) || (R.parseNum(a.rif2Km) && R.parseTime(a.rif2Tempo) && a.rif2Data && ok(a.rif2Data)));
};
R.ritmi = function (a, reg, ob) {
  const D = R.parseNum(a.rifKm), T = R.parseTime(a.rifTempo);
  if (!D || !T) return null;
  const ex = R.parseNum(a.riegel) || 1.06, tmax = R.parseNum(reg && reg.tapisMax) || 16, trotto = R.parseNum(reg && reg.trotto) || 10.5;
  // più tempi recenti: ogni distanza si prevede dal risultato più vicino (in scala logaritmica), fondendo i due più vicini
  const refs = a._refs ? a._refs.slice() : [[D, T]], D2 = R.parseNum(a.rif2Km), T2 = R.parseTime(a.rif2Tempo);
  if (!a._refs && D2 && T2 && Math.abs(D2 - D) > 0.5) refs.push([D2, T2 * (a._scala || 1)]);
  const eq = (km, e = ex) => {
    const c = refs.map(([d, t]) => [Math.abs(Math.log(km / d)), R.equiv(d, t, km, e)]).sort((x, y) => x[0] - y[0]);
    if (c.length < 2 || c[0][0] < 1e-6) return c[0][1];
    const w0 = 1 / c[0][0], w1 = 1 / c[1][0]; return (c[0][1] * w0 + c[1][1] * w1) / (w0 + w1);
  };
  const p5 = eq(5) / 5, p10 = eq(10) / 10, p15 = eq(15) / 15, pHM = eq(21.0975) / 21.0975, pMpred = eq(42.195, ex + 0.02) / 42.195;
  const og = R.obiettiviGara(ob);
  const goal = og.m || R.parseTime(a.obMaratona);
  // 27/12 (sua regola): con un tempo di riferimento recente (ultimi 90 giorni, o senza data) anche i ritmi gara delle sedute
  // vengono dal livello di oggi e gli obiettivi guidano solo la progressione; se il riferimento è vecchio, i ritmi gara vengono dall'obiettivo
  const recente = R.rifRecente(a), daOb = !recente;
  const pMP = daOb && goal ? goal / 42.195 : pMpred, pHMr = daOb && og.hm ? og.hm / 21.0975 : pHM, p10r = daOb && og.k10 ? og.k10 / 10 : p10;
  const rng = { z1: [pMpred + 45, pMpred + 75], z2: [pMpred + 25, pMpred + 55], maratona: [pMP - 3, pMP + 2], mezza: [pHMr - 2, pHMr + 2], soglia: [p15 + 1, p15 + 5], sogliaCorta: [p15 - 3, p15 + 1], r10k: [p10r - 2.5, p10r + 2.5], r1600: [p5, p5 + 4], r1000: [p5 - 5, p5], r800: [p5 - 10, p5 - 5], r400: [p5 - 20, p5 - 15] };
  const z = {};
  for (const [k] of R.ZONE) {
    const [lo, hi] = rng[k], mid = (lo + hi) / 2, kmh = rhu(Math.min(3600 / mid, tmax), 1);
    z[k] = { lo: rhu(lo), hi: rhu(hi), mid, kmh, cap: 3600 / mid > tmax + 0.05, txt: R.pace(rhu(lo)) + "-" + R.pace(rhu(hi)) };
  }
  return {
    zone: z, trotto, tmax,
    equiv: [["5 km", 5, eq(5)], ["10 km", 10, eq(10)], ["15 km", 15, eq(15)], ["Mezza maratona", 21.0975, eq(21.0975)], ["Maratona (previsione)", 42.195, eq(42.195, ex + 0.02)]],
    pMP, goal, og, recente, pred: eq
  };
};

// Progressione: dal livello di oggi al livello degli obiettivi, distanza per distanza.
// Il livello obiettivo usa i tempi obiettivo come riferimenti (10 km, mezza, maratona): ogni ritmo viene dall'obiettivo
// di distanza più vicina, così il ritmo 10 km arriva a quello del suo obiettivo e il ritmo mezza a quello della mezza.
// Si migliora in modo lineare dall'inizio del piano fino a 2 settimane prima della fine (scarico), poi si resta lì.
R.progressione = function (a, reg, ob, inizio, fine) {
  const D = R.parseNum(a.rifKm), T0 = R.parseTime(a.rifTempo);
  if (!D || !T0 || !inizio || !fine) return null;
  const og = R.obiettiviGara(ob), refs = [];
  if (og.k10) refs.push([10, og.k10]);
  if (og.hm) refs.push([21.0975, og.hm]);
  if (og.m) refs.push([42.195, og.m]);
  if (!refs.length) return null;
  const r0 = R.ritmi(a, reg, ob), r1 = R.ritmi(Object.assign({}, a, { rifKm: String(refs[0][0]), rifTempo: R.dur(refs[0][1]), rifData: "", _refs: refs }), reg, ob);
  if (!r0 || !r1) return null;
  const T0d = r0.pred(D), T1 = r1.pred(D);
  // niente progressione se nessun ritmo migliora davvero
  if (!Object.keys(r1.zone).some(k => r0.zone[k] && r1.zone[k].mid < r0.zone[k].mid - 1)) return null;
  const arrivo = R.add(fine, -14), tot = Math.max(7, R.days(inizio, arrivo));
  const fr = data => Math.min(1, Math.max(0, R.days(inizio, data) / tot));
  const tempoAl = data => T0d + (T1 - T0d) * fr(data);
  const mix = f => { const zone = {};
    for (const k of Object.keys(r0.zone)) { const z0 = r0.zone[k], z1 = r1.zone[k];
      const lo = rhu(z0.lo + (z1.lo - z0.lo) * f), hi = rhu(z0.hi + (z1.hi - z0.hi) * f), mid = (lo + hi) / 2;
      zone[k] = { lo, hi, mid, kmh: rhu(Math.min(3600 / mid, r0.tmax), 1), cap: 3600 / mid > r0.tmax + 0.05, txt: R.pace(lo) + "-" + R.pace(hi) }; }
    return { zone, tmax: r0.tmax, trotto: r0.trotto }; };
  const cache = {};
  const al = data => { const k = R.monday(data); if (!cache[k]) cache[k] = mix(fr(k)); return cache[k]; };
  return { D, T0: T0d, T1, inizio, arrivo, fine, tempoAl, al, obiettivo: mix(1) };
};
// zone di qualità di una seduta (ripetute e blocchi non lenti)
R.zoneQualita = s => {
  if (!s || s.imp || !s.parti) return [];
  const k = [];
  for (const p of s.parti) {
    if (p.t === "rip") { if (p.fasi && p.fasi.length) p.fasi.forEach(f => k.push(R.ritmoRip(f.ritmo, f.m))); else k.push(R.ritmoRip(p.ritmo, p.m)); }
    else if (p.t === "blocco") k.push(R.ritmoBlocco(p.ritmo));
  }
  return [...new Set(k)].filter(x => x !== "z1" && x !== "z2");
};
// "a questo punto del piano": ritmo previsto per le zone della seduta, solo dove è più veloce di oggi
R.previsto = function (s, ctx, finale) {
  const pr = ctx.prog, rt = ctx.ritmi; if (!pr || !rt || !s || !s.data || R.isGara(s)) return "";
  const rp = finale ? pr.obiettivo : pr.al(s.data); if (!rp) return "";
  let keys = R.zoneQualita(s);
  if (!keys.length && s.parti && s.parti.some(p => p.t === "lento")) keys = s.parti.some(p => p.t === "lento" && zonaLento(p) === "z2") ? ["z2"] : ["z1"];
  return keys.filter(k => rp.zone[k] && rt.zone[k] && rp.zone[k].txt !== rt.zone[k].txt && rp.zone[k].mid < rt.zone[k].mid)
    .map(k => R.BREVI[k] + " " + rp.zone[k].txt + " (" + R.num1(rp.zone[k].kmh) + " km/h)").join(" | ");
};

// Frequenza cardiaca: zone dalla FC di soglia (stesse proporzioni delle zone Garmin concordate)
R.zoneFC = lthr => { lthr = R.parseNum(lthr); if (!lthr) return null; const f = x => Math.round(lthr * x); return { z1: [f(0.663), f(0.757)], z2: [f(0.757) + 1, f(0.856)], z3: [f(0.856) + 1, f(0.945)], z4: [f(0.945) + 1, f(0.995)], z5: [f(0.995) + 1, null] }; };
R.FC_PER = { z1: "z1", z2: "z2", maratona: "z3", mezza: "z4", soglia: "z4", sogliaCorta: "z4" };

// ---------- sedute ----------
// Ritmo di una ripetuta: "veloce" sceglie in base alla lunghezza, "soglia" fra soglia corta e soglia.
R.ritmoRip = (ritmo, m) => {
  const r = String(ritmo || "veloce");
  if (r === "veloce" || r === "vo2" || r === "auto") return m <= 500 ? "r400" : m <= 900 ? "r800" : m <= 1300 ? "r1000" : "r1600";
  if (r === "soglia") return m < 3000 ? "sogliaCorta" : "soglia";
  const map = { "10k": "r10k", r10k: "r10k", mezza: "mezza", maratona: "maratona", medio: "maratona", sogliaCorta: "sogliaCorta", soglia_corta: "sogliaCorta", sogliaLunga: "soglia", z1: "z1", z2: "z2", lento: "z2", r400: "r400", r800: "r800", r1000: "r1000", r1600: "r1600" };
  return map[r] || "r1000";
};
R.ritmoBlocco = ritmo => { const r = String(ritmo || "soglia"); if (r === "soglia") return "soglia"; return R.ritmoRip(r, 5000); };
R.recM = rec => { // metri di un recupero
  if (!rec) return 0;
  if (rec.m != null) return Number(rec.m) || 0;
  if (rec.sec != null) return rhu((Number(rec.sec) || 0) * 10.5 / 3.6 / 10) * 10; // trotto a 10,5 km/h, ai 10 m: 1' = 180 m, 90" = 260 m, 2' = 350 m
  return 0;
};
R.repM = p => p.fasi && p.fasi.length ? p.fasi.reduce((s, f) => s + (Number(f.m) || 0), 0) : (Number(p.m) || 0);
R.partKm = p => {
  switch (p.t) {
    case "risc": return 1 + 0.2 * (p.allunghi != null ? p.allunghi : 5);
    case "lento": case "blocco": case "def": case "gara": return Number(p.km) || 0;
    case "allunghi": return 0.2 * (Number(p.n) || 0);
    case "rip": { const n = Number(p.n) || 0; return (n * R.repM(p) + Math.max(0, n - 1) * R.recM(p.rec)) / 1000; }
    default: return 0;
  }
};
R.kmSeduta = s => { if (s && s.imp) return R.rhu(Number(s.imp.km) || 0, 1); if (!s || !s.parti || !s.parti.length) return 0; return rhu(s.parti.reduce((x, p) => x + R.partKm(p), 0), 1); };
R.isQualita = s => s && s.imp ? /qualit/i.test(s.tipo || "") : !!(s && s.parti && s.parti.some(p => p.t === "rip" || p.t === "blocco" && R.ritmoBlocco(p.ritmo) !== "z2" && R.ritmoBlocco(p.ritmo) !== "z1"));
R.isGara = s => s && s.imp ? /^gara|^test/i.test(s.tipo || "") : !!(s && s.parti && s.parti.some(p => p.t === "gara"));

const zonaLento = p => (p.zona === "z1" || p.zona === "Z1") ? "z1" : "z2";

R.descr = function (s, ctx) {
  if (s.imp) return s.imp.dett || s.tipo || "";
  const reg = ctx.reg, P = s.parti || [], out = [], primo = R.parseNum(reg.primoKm);
  let primoUsato = false;
  for (const p of P) {
    if (p.t === "risc") out.push(R.km(R.partKm(p)) + " km risc. (1 km lento + " + (p.allunghi != null ? p.allunghi : 5) + " allunghi)");
    else if (p.t === "lento") {
      let t = R.km(p.km) + " km " + zonaLento(p).toUpperCase();
      if (primo && p.primo !== false && !primoUsato && !P.some(q => q.t === "risc") && p.km >= 2) { t += " (primo km a " + R.num(primo, 1) + " km/h)"; primoUsato = true; }
      out.push(t);
    }
    else if (p.t === "allunghi") out.push(p.n + " allunghi (20\" veloci + 40\" lenti ≈ " + R.km(0.2 * p.n) + " km)");
    else if (p.t === "rip") {
      const rec = p.rec ? (p.rec.m != null ? "rec. " + p.rec.m + " m trotto" : "rec. " + R.recTxt(p.rec.sec) + " trotto ≈ " + R.recM(p.rec) + " m") : "";
      let corpo;
      if (p.fasi && p.fasi.length) corpo = p.n + "x (" + p.fasi.map(f => (f.m >= 1000 ? R.km(f.m / 1000) + " km" : f.m + " m") + " " + R.nomeR(f, R.ritmoRip(f.ritmo, f.m))).join(" + ") + (p.senzaPausa ? " senza pausa" : "") + ")";
      else { const z = R.ritmoRip(p.ritmo, p.m); corpo = p.n + "x " + R.lun(p.m) + " " + R.nomeR(p, z); }
      out.push(corpo + (rec ? " (" + rec + ")" : ""));
    }
    else if (p.t === "blocco") out.push(R.km(p.km) + " km " + R.nomeR(p, R.ritmoBlocco(p.ritmo)));
    else if (p.t === "def") out.push(R.km(p.km) + " km def.");
    else if (p.t === "gara") out.push(R.km(p.km) + (p.test ? " km test a tutta" : " km gara"));
  }
  let txt = out.join(" + ");
  const km = R.kmSeduta(s);
  if (P.length > 1 && (P.some(p => p.t !== "lento") )) txt = R.km(km) + " km: " + txt;
  const forza = R.forzaTxt(s, reg);
  if (forza) txt = txt ? txt + " + " + forza : forza + ", niente corsa";
  if (!txt) txt = R.dow(s.data) === 6 && reg.domenicaLibera !== false ? "Domenica libera: gara se ne inserisci una, altrimenti come preferisci" : "Riposo";
  return txt;
};
R.forzaTxt = (s, reg) => {
  if (!s.forza) return "";
  const nome = { A: reg.forzaA, B: reg.forzaB, C: reg.forzaC }[s.forza] || ("Forza " + s.forza);
  return nome + (s.forzaLeggera ? " (versione leggera)" : "") + (s.forzaFacolt ? " (facoltativa)" : "");
};
R.tipo = (s, reg) => {
  if (s.imp) return s.tipo || "";
  let t = s.tipo || (R.isGara(s) ? "Gara" : R.isQualita(s) ? "Qualità" : s.parti && s.parti.length ? (R.dow(s.data) === 5 && R.kmSeduta(s) >= 15 ? "Lungo" : "Corsa Lenta") : s.forza ? "" : (R.dow(s.data) === 6 ? "Jolly" : "Riposo"));
  if (s.forza && !/forza/i.test(t)) { const f = "Forza " + s.forza + (s.forzaFacolt ? " (facoltativa)" : ""); t = t ? t + " + " + f : (s.forza === "A" ? reg.forzaA || f : f); }
  return t;
};

// Forza separata dalla corsa: lettera, testo della corsa senza la forza
R.forzaDi = s => { if (!s) return ""; if (s.forza) return s.forza; const m = String(s.tipo || "").match(/forza\s*([ABC])\b/i) || String(s.imp && s.imp.dett || "").match(/forza\s*([ABC])\b/i); return m ? m[1].toUpperCase() : ""; };
R.senzaForza = t => { t = String(t || ""); const x = t.replace(/\s*\+\s*forza\s*[ABC]\b.*$/i, "").trim(); return /^forza\s*[ABC]\b/i.test(x) ? "" : x; };
R.tipoCorsa = (s, reg) => R.senzaForza(R.tipo(Object.assign({}, s, { forza: null }), reg));
R.descrCorsa = (s, ctx) => { if (s.imp) return R.senzaForza(s.imp.dett || ""); if (!s.parti || !s.parti.length) return ""; return R.descr(Object.assign({}, s, { forza: null }), ctx); };

R.target = function (s, ctx) {
  if (s.imp) return s.imp.target || "-";
  const rt = ctx.ritmi; if (!rt || !s.parti || !s.parti.length) return "-";
  const fc = ctx.fc, keys = [];
  for (const p of s.parti) {
    if (p.t === "rip") { if (p.fasi && p.fasi.length) p.fasi.forEach(f => keys.push(R.ritmoRip(f.ritmo, f.m))); else keys.push(R.ritmoRip(p.ritmo, p.m)); }
    else if (p.t === "blocco") keys.push(R.ritmoBlocco(p.ritmo));
  }
  if (R.isGara(s)) { const g = s.parti.find(p => p.t === "gara"); return (g.test ? "Test a tutta " : "Gara ") + R.km(g.km) + " km" + (g.obiettivo ? ": obiettivo " + g.obiettivo : ""); }
  const fcTxt = k => { const z = fc && R.FC_PER[k] && fc[R.FC_PER[k]]; return z ? " / FC " + z[0] + "-" + (z[1] || "") : ""; };
  if (!keys.length) { const k = s.parti.some(p => p.t === "lento" && zonaLento(p) === "z1") && !s.parti.some(p => p.t === "lento" && zonaLento(p) === "z2") ? "z1" : "z2"; return rt.zone[k].txt + " / FC " + k.toUpperCase() + (fc ? " (" + fc[k][0] + "-" + fc[k][1] + ")" : ""); }
  const uniq = [...new Set(keys)];
  return uniq.map(k => R.BREVI[k] + " " + rt.zone[k].txt + fcTxt(k)).join(" | ");
};

R.tapis = function (s, ctx) {
  if (s.imp) return s.imp.tapis || "-";
  const rt = ctx.ritmi, reg = ctx.reg;
  if (!s.parti || !s.parti.length) return "-";
  if (R.isGara(s)) return "Gara su strada: niente tapis roulant";
  if (!rt) return "Inserisci il tempo di riferimento nella pagina Dati";
  const z2 = rt.zone.z2.kmh, tro = R.parseNum(reg.trotto) || 10.5, tmax = rt.tmax, pend = R.parseNum(reg.pendenza);
  const kmh = v => R.num1(v) + " km/h" + (v >= tmax - 0.001 ? " (max del tapis: all'aperto un po' più veloce)" : "");
  const t = (m, v) => m / 1000 / v * 3600;
  const righe = []; let tot = 0; let primoUsato = false; const primo = R.parseNum(reg.primoKm);
  for (const p of s.parti) {
    if (p.t === "risc") {
      const a = p.allunghi != null ? p.allunghi : 5, x = t(1000, z2); tot += x + a * 60;
      righe.push("Risc. 1 km lento: " + R.dur(x) + " a " + kmh(z2));
      if (a) righe.push(a + "x allunghi: 0:20 a " + kmh(tmax) + " + 0:40 a " + kmh(z2));
    } else if (p.t === "lento") {
      const z = rt.zone[zonaLento(p)].kmh, nome = zonaLento(p).toUpperCase();
      if (primo && p.primo !== false && !primoUsato && !s.parti.some(q => q.t === "risc") && p.km >= 2) {
        primoUsato = true; const a = t(1000, primo), b = t((p.km - 1) * 1000, z); tot += a + b;
        righe.push("1 km a " + R.num1(primo) + " km/h (" + R.dur(a) + "), poi " + R.km(p.km - 1) + " km " + nome + ": " + R.dur(b) + " a " + kmh(z));
      } else { const b = t(p.km * 1000, z); tot += b; righe.push(R.km(p.km) + " km " + nome + ": " + R.dur(b) + " a " + kmh(z)); }
    } else if (p.t === "allunghi") { tot += p.n * 60; righe.push(p.n + "x allunghi: 0:20 a " + kmh(tmax) + " + 0:40 a " + kmh(z2)); }
    else if (p.t === "rip") {
      const n = Number(p.n) || 0, recS = p.rec ? (p.rec.sec != null ? Number(p.rec.sec) : t(Number(p.rec.m) || 0, tro)) : 0;
      let corpo, durRep = 0;
      if (p.fasi && p.fasi.length) {
        corpo = p.fasi.map(f => { const z = rt.zone[R.ritmoRip(f.ritmo, f.m)]; const d = t(f.m, z.kmh); durRep += d; return (f.m >= 1000 ? R.km(f.m / 1000) + " km" : f.m + " m") + " " + R.nomeR(f, R.ritmoRip(f.ritmo, f.m)) + ": " + R.dur(d) + " a " + kmh(z.kmh); }).join(", poi ");
        corpo = n + "x [" + corpo + "]";
      } else {
        const k = R.ritmoRip(p.ritmo, p.m), z = rt.zone[k]; durRep = t(p.m, z.kmh);
        corpo = n + "x " + R.lun(p.m) + " " + R.nomeR(p, k) + ": " + R.dur(durRep) + " a " + kmh(z.kmh);
      }
      tot += n * durRep + Math.max(0, n - 1) * recS;
      righe.push(corpo + (p.rec ? " + rec. " + R.dur(recS) + " a " + R.num1(tro) + " km/h" : ""));
    } else if (p.t === "blocco") { const k = R.ritmoBlocco(p.ritmo), z = rt.zone[k], d = t(p.km * 1000, z.kmh); tot += d; righe.push(R.km(p.km) + " km " + R.nomeR(p, k) + ": " + R.dur(d) + " a " + kmh(z.kmh)); }
    else if (p.t === "def") { const d = t(p.km * 1000, z2); tot += d; righe.push("Def. " + R.km(p.km) + " km: " + R.dur(d) + " a " + kmh(z2)); }
  }
  return (pend != null ? "Pendenza " + R.num(pend, 1) + "% · " : "") + "Totale " + R.durH(tot) + "\n" + righe.map((r, i) => (i + 1) + ") " + r).join("\n");
};

// ---------- controlli sulle regole ----------
R.controlla = function (giorni, reg, gare) {
  // giorni: array di sedute (con .data) di una settimana. Restituisce avvisi.
  const av = [];
  const maxF = R.parseNum(reg.maxFeriale) || 15, maxL = R.parseNum(reg.lungoMax) || 21, maxDef = R.parseNum(reg.defMax) || 2;
  const gareDate = new Set((gare || []).map(g => g.data));
  let q = 0;
  for (const s of giorni) {
    const d = R.dow(s.data), km = R.kmSeduta(s);
    if (d <= 4 && km > maxF + 0.05 && !R.isGara(s)) av.push(R.GG[d] + " " + R.dm(s.data) + ": " + R.km(km) + " km, oltre il massimo feriale di " + R.km(maxF));
    if (d === 5 && km > maxL + 0.05) av.push("Lungo di " + R.km(km) + " km (oltre " + R.km(maxL) + "): va bene solo poche volte");
    if (d === 6 && reg.domenicaLibera !== false && km > 0 && !R.isGara(s) && !gareDate.has(s.data)) av.push("Domenica " + R.dm(s.data) + " non è libera");
    // il lungo del sabato (anche con blocchi o progressivo) non conta: le sedute di qualità sono quelle infrasettimanali
    if (R.isQualita(s) && !R.isGara(s) && !/lungo/i.test(s.tipo || "") && !(d === 5 && km >= 15)) q++;
    (s.parti || []).forEach(p => { if (p.t === "def" && p.km > maxDef) av.push(R.dm(s.data) + ": defaticamento di " + R.km(p.km) + " km (max " + R.km(maxDef) + ")"); });
    const P = s.parti || [], iRip = P.map(p => p.t).lastIndexOf("rip");
    if (iRip >= 0 && P.slice(iRip + 1).some(p => p.t === "lento")) av.push(R.dm(s.data) + ": km lenti aggiunti dopo le ripetute");
  }
  const nq = Number(reg.nQualita) || 2; if (q > nq) av.push(q + " sedute di qualità in settimana, oltre al lungo (nelle regole ne hai messe " + nq + ")");
  return av;
};


// ---------- lettura dei testi del foglio (per rendere "vive" le sedute importate) ----------
// Restituisce { parti, forza, forzaLeggera } oppure null se il testo non segue lo schema solito.
R.leggiDescr = function (txt) {
  let t = String(txt || "").trim(); if (!t) return null;
  t = t.replace(/^\d+(?:,\d+)?\s*km:\s*/, "");
  const pezzi = []; let lv = 0, cur = "";
  for (let i = 0; i < t.length; i++) { const ch = t[i]; if (ch === "(") lv++; if (ch === ")") lv--; if (lv === 0 && t.slice(i, i + 3) === " + ") { pezzi.push(cur); cur = ""; i += 2; continue; } cur += ch; }
  pezzi.push(cur);
  const num = x => Number(String(x).replace(",", "."));
  const ritmo = w => { w = w.trim().toLowerCase();
    if (/^veloci|^vo2/.test(w)) return "veloce"; if (/^soglia corta/.test(w)) return "sogliaCorta"; if (/^soglia/.test(w)) return "sogliaLunga";
    if (/ritmo mezza/.test(w)) return "mezza"; if (/ritmo 10 km|ritmo 10k/.test(w)) return "10k"; if (/ritmo medio|ritmo maratona/.test(w)) return "maratona";
    const m = w.match(/ritmo (\d{3,4})\b/); if (m) { const k = Number(m[1]); return k <= 400 ? "r400" : k <= 800 ? "r800" : k <= 1200 ? "r1000" : "r1600"; }
    return null; };
  const rec = w => { if (!w) return null; let m;
    if ((m = w.match(/rec\.\s*(\d+)\s*m\b/))) return { m: Number(m[1]) };
    if ((m = w.match(/rec\.\s*(\d+)'(\d+)/))) return { sec: Number(m[1]) * 60 + Number(m[2]) };
    if ((m = w.match(/rec\.\s*(\d+)\s*(''|")/))) return { sec: Number(m[1]) };
    if ((m = w.match(/rec\.\s*(\d+)'/))) return { sec: Number(m[1]) * 60 };
    return null; };
  const len = (n, u) => u === "km" ? Math.round(num(n) * 1000) : Math.round(num(n));
  const out = { parti: [], forza: null, forzaLeggera: false };
  for (let p of pezzi) {
    p = p.trim(); let m;
    if ((m = p.match(/^Forza ([ABC])\b(.*)$/i))) { out.forza = m[1].toUpperCase(); if (/leggera/i.test(m[2])) out.forzaLeggera = true; continue; }
    if ((m = p.match(/^(\d+(?:,\d+)?) km risc\. \(1 km lento \+ (\d+) allunghi\)$/))) { out.parti.push({ t: "risc", allunghi: Number(m[2]) }); continue; }
    if ((m = p.match(/^(\d+(?:,\d+)?) km (Z[12])(?: \(primo km a [\d,]+ km\/h\))?$/))) { const o = { t: "lento", km: num(m[1]), zona: m[2].toLowerCase() }; if (!/primo km/.test(p)) o.primo = false; out.parti.push(o); continue; }
    if ((m = p.match(/^(\d+) allunghi(?: \(.*\))?$/))) { out.parti.push({ t: "allunghi", n: Number(m[1]) }); continue; }
    if ((m = p.match(/^(\d+(?:,\d+)?) km def\.$/))) { out.parti.push({ t: "def", km: num(m[1]) }); continue; }
    if ((m = p.match(/^(\d+(?:,\d+)?) km gara$/))) { out.parti.push({ t: "gara", km: num(m[1]) }); continue; }
    if ((m = p.match(/^(\d+)x \((.+?)( senza pausa)?\)(?: \((rec\..*)\))?$/))) {
      const fasi = m[2].split(" + ").map(f => { const q = f.trim().match(/^(\d+(?:,\d+)?) (m|km) (.+)$/); return q && ritmo(q[3]) ? { m: len(q[1], q[2]), ritmo: ritmo(q[3]), nome: q[3].trim() } : null; });
      if (fasi.some(f => !f)) return null;
      const o = { t: "rip", n: Number(m[1]), fasi }; if (m[3]) o.senzaPausa = true; const r = rec(m[4]); if (r) o.rec = r; else if (m[4]) return null; out.parti.push(o); continue; }
    if ((m = p.match(/^(\d+)x (\d+(?:,\d+)?) (m|km) (.+?)(?: \((rec\..*)\))?$/))) {
      const rt = ritmo(m[4]); if (!rt) return null;
      const o = { t: "rip", n: Number(m[1]), m: len(m[2], m[3]), ritmo: rt, nome: m[4].trim() }; const r = rec(m[5]); if (r) o.rec = r; else if (m[5]) return null; out.parti.push(o); continue; }
    if ((m = p.match(/^(\d+(?:,\d+)?) km (soglia corta|soglia|ritmo mezza|ritmo 10 km|ritmo medio|ritmo maratona)$/))) { out.parti.push({ t: "blocco", km: num(m[1]), ritmo: ritmo(m[2]) === "sogliaLunga" ? "soglia" : ritmo(m[2]), nome: m[2] }); continue; }
    return null;
  }
  return out;
};

if (typeof module !== "undefined") module.exports = R; else root.CALC = R;
})(this);
