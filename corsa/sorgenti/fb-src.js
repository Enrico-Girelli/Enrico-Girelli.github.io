// Firebase per l'app Corsa: stesso progetto e stesso account dell'app Menu di casa.
import { initializeApp } from "firebase/app";
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut, sendPasswordResetEmail, GoogleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult } from "firebase/auth";
import { initializeFirestore, doc, getDoc, setDoc } from "firebase/firestore";

const cfg = {apiKey:"AIzaSyDKuCqpNO3IgFtjlY5wv1hBsAIpPqX0GI0",authDomain:"gestione-alimentare.firebaseapp.com",projectId:"gestione-alimentare",storageBucket:"gestione-alimentare.firebasestorage.app",messagingSenderId:"953950220638",appId:"1:953950220638:web:9f0c3bdbcb4059c673dfcf"};
const app = initializeApp(cfg);
const auth = getAuth(app);
const db = initializeFirestore(app, { experimentalAutoDetectLongPolling: true });
let user = null, mode = null; // mode: "sub" (users/{uid}/corsa/stato), "field" (campo corsa in users/{uid}), "local"
const denied = e => /permission|insufficient/i.test((e && (e.code || e.message)) || "");
const withTimeout = (p, ms) => Promise.race([p, new Promise((_, r) => setTimeout(() => r(new Error("nessuna risposta dal cloud")), ms))]);

getRedirectResult(auth).catch(() => {});
window.FBC = {
  onUser(cb) { onAuthStateChanged(auth, u => { user = u; mode = null; cb(u ? { uid: u.uid, email: u.email } : null); }); },
  login: (e, p) => signInWithEmailAndPassword(auth, e, p),
  // stesso accesso Google dell'app Menu: finestra, e se il browser la blocca si passa per la pagina di Google
  async google() {
    const pr = new GoogleAuthProvider(); pr.setCustomParameters({ prompt: "select_account" });
    try { return await signInWithPopup(auth, pr); }
    catch (e) { if (/popup-blocked|operation-not-supported|web-storage/i.test(e.code || "")) return signInWithRedirect(auth, pr); throw e; }
  },
  logout: () => signOut(auth),
  reset: e => sendPasswordResetEmail(auth, e),
  mode: () => mode,
  async load() {
    if (!user) throw new Error("non connesso");
    const uid = user.uid;
    try {
      const s = await withTimeout(getDoc(doc(db, "users", uid, "corsa", "stato")), 20000);
      mode = "sub";
      return s.exists() ? JSON.parse(s.data().json || "null") : null;
    } catch (e) { if (!denied(e)) throw e; }
    try {
      const s = await withTimeout(getDoc(doc(db, "users", uid)), 20000);
      mode = "field";
      const j = s.exists() && s.data().corsa;
      return j ? JSON.parse(j) : null;
    } catch (e) { if (!denied(e)) throw e; }
    mode = "local";
    return null;
  },
  async save(obj) {
    if (!user || mode === "local" || !mode) return mode || "local";
    const json = JSON.stringify(obj), at = Date.now();
    if (mode === "sub") await withTimeout(setDoc(doc(db, "users", user.uid, "corsa", "stato"), { json, at }), 25000);
    else await withTimeout(setDoc(doc(db, "users", user.uid), { corsa: json, corsaAt: at }, { merge: true }), 25000);
    return mode;
  },
  async key() {
    if (!user) return null;
    try { const s = await withTimeout(getDoc(doc(db, "users", user.uid)), 20000); return (s.exists() && s.data().gkey) || null; } catch (e) { return null; }
  },
  async saveKey(k) { if (user) await withTimeout(setDoc(doc(db, "users", user.uid), { gkey: k }, { merge: true }), 25000); }
};
window.dispatchEvent(new Event("fbc-ready"));
