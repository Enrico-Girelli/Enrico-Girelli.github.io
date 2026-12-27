// Firebase per l'app Dispensa: stesso progetto, stesso accesso e stessa famiglia dell'app Menu di casa.
import { initializeApp } from "firebase/app";
import { getAuth, onAuthStateChanged, signOut, GoogleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult } from "firebase/auth";
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, doc, getDoc, getDocs, setDoc, collection, onSnapshot, deleteField, increment, arrayUnion } from "firebase/firestore";

const cfg = {apiKey:"AIzaSyDKuCqpNO3IgFtjlY5wv1hBsAIpPqX0GI0",authDomain:"gestione-alimentare.firebaseapp.com",projectId:"gestione-alimentare",storageBucket:"gestione-alimentare.firebasestorage.app",messagingSenderId:"953950220638",appId:"1:953950220638:web:9f0c3bdbcb4059c673dfcf"};
const app = initializeApp(cfg);
const auth = getAuth(app);
let db;
try { db = initializeFirestore(app, { experimentalAutoDetectLongPolling: true, localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) }); }
catch (e) { db = initializeFirestore(app, { experimentalAutoDetectLongPolling: true }); }
const ref = p => doc(db, ...p.split("/"));
const inv = hid => "households/" + hid + "/tabs/dispensa"; // il campo file:"dispensa" fa sì che Menu di casa lo ignori

getRedirectResult(auth).catch(() => {});
window.FBD = {
  del: deleteField, inc: increment, add: (...n) => arrayUnion(...n),
  onUser: cb => onAuthStateChanged(auth, u => cb(u ? { uid: u.uid, email: u.email || "", name: u.displayName || "" } : null)),
  async login() {
    const pr = new GoogleAuthProvider(); pr.setCustomParameters({ prompt: "select_account" });
    try { await signInWithPopup(auth, pr); }
    catch (e) { if (/popup-blocked|operation-not-supported|web-storage/i.test(e.code || "")) await signInWithRedirect(auth, pr); else throw e; }
  },
  logout: () => signOut(auth),
  async get(p) { const s = await getDoc(ref(p)); return s.exists() ? s.data() : null; },
  async members(hid) { const s = await getDocs(collection(db, "households", hid, "members")); return s.docs.map(d => d.data()); },
  // stessi passaggi dell'app Menu di casa
  async join(u, code) {
    const i = await this.get("invites/" + code);
    if (!i || !i.hid) throw { message: "codice non valido" };
    await setDoc(ref("households/" + i.hid + "/members/" + u.uid), { email: u.email, nome: u.name, ruolo: "membro", code });
    await setDoc(ref("users/" + u.uid), { hid: i.hid }, { merge: true });
    return i.hid;
  },
  listen: (hid, cb, err) => onSnapshot(ref(inv(hid)), { includeMetadataChanges: true }, s => cb(s.exists() ? s.data() : null, { cache: s.metadata.fromCache, pending: s.metadata.hasPendingWrites }), err),
  save: (hid, patch) => setDoc(ref(inv(hid)), { file: "dispensa", v: 1, ...patch }, { merge: true })
};
