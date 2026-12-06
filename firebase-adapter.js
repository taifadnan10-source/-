// Firebase adapter. Gives the app the same small data API it used on Claude
// (doc/collection/where/orderBy/limit/onSnapshot/set/update/delete) on top of Firestore,
// plus a thin Authentication wrapper. Loaded as an ES module; no build step.
import { initializeApp, getApps } from 'https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js';
import {
  getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut, updatePassword,
  reauthenticateWithCredential, EmailAuthProvider, createUserWithEmailAndPassword, sendPasswordResetEmail
} from 'https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js';
import {
  getFirestore, doc as fsDoc, collection as fsCollection, query as fsQuery, where as fsWhere,
  orderBy as fsOrderBy, limit as fsLimit, onSnapshot as fsOnSnapshot, setDoc, updateDoc, deleteDoc
} from 'https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js';
import { firebaseConfig } from './firebase-config.js';

try {
  const app = initializeApp(firebaseConfig);
  const fs = getFirestore(app);
  const au = getAuth(app);

  const db = {
    doc(path) {
      const ref = fsDoc(fs, ...path.split('/'));
      return {
        set: (data) => setDoc(ref, data),
        update: (data) => updateDoc(ref, data),
        delete: () => deleteDoc(ref),
        onSnapshot: (next, err) =>
          fsOnSnapshot(ref, (s) => next({ id: s.id, exists: s.exists(), data: () => s.data() }), err)
      };
    },
    collection(name) {
      const make = (cons) => ({
        where: (f, op, v) => make([...cons, fsWhere(f, op, v)]),
        orderBy: (f, dir) => make([...cons, fsOrderBy(f, dir)]),
        limit: (n) => make([...cons, fsLimit(n)]),
        onSnapshot: (next, err) =>
          fsOnSnapshot(
            fsQuery(fsCollection(fs, name), ...cons),
            (s) => next({
              size: s.size,
              docs: s.docs.map((d) => ({ id: d.id, data: () => ({ id: d.id, ...d.data() }) }))
            }),
            err
          )
      });
      return make([]);
    }
  };

  const auth = {
    onChange: (cb) => onAuthStateChanged(au, (u) => cb(u ? { uid: u.uid, email: u.email } : null)),
    signIn: (email, password) => signInWithEmailAndPassword(au, email, password),
    signOut: () => signOut(au),
    async changePassword(current, next) {
      const u = au.currentUser;
      if (current) await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email, current));
      await updatePassword(u, next);
    },
    // Creates an account for another person without signing the supervisor out,
    // by using a second, separate Firebase app instance.
    async createUser(email, password) {
      const sec = getApps().find((a) => a.name === 'secondary') || initializeApp(firebaseConfig, 'secondary');
      const sa = getAuth(sec);
      try {
        const cred = await createUserWithEmailAndPassword(sa, email, password);
        return cred.user.uid;
      } finally {
        try { await signOut(sa); } catch (_) { /* ignore */ }
      }
    },
    sendReset: (email) => sendPasswordResetEmail(au, email)
  };

  window.jkResolve({ db, auth });
} catch (e) {
  console.error(e);
  window.jkReject(e);
}
