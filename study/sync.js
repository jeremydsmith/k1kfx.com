/* Technician Cup — cloud sync (Firebase Auth + Firestore).
   Kids sign in with a first name + 4-digit PIN. Under the hood that is a Firebase
   email/password account: email = <name>@players.k1kfx-study (never shown, never mailed),
   password = the PIN wrapped to meet Firebase's 6-character minimum.
   If firebase-config.js is not filled in, Cloud.enabled is false and the app stays local-only. */
'use strict';
(function () {
  const cfg = window.FIREBASE_CONFIG || {};
  const enabled = !!cfg.apiKey && cfg.apiKey !== 'PASTE_ME';
  const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
  let fb = null, auth = null, db = null, user = null;
  let pushTimer = null, pending = null, status = 'saved';
  const setStatus = s => { status = s; dispatchEvent(new CustomEvent('cloudstatus', { detail: s })); };

  const slug = name => name.trim().toLowerCase().normalize('NFKD').replace(/[^a-z0-9]/g, '');
  const email = name => slug(name) + '@players.k1kfx-study';
  const pass = pin => 'tc-' + pin + '-k1kfx';

  async function init() {
    if (!enabled) return null;
    const [app, a, f] = await Promise.all([
      import(SDK + 'firebase-app.js'), import(SDK + 'firebase-auth.js'), import(SDK + 'firebase-firestore.js')]);
    fb = { ...a, ...f };
    const fapp = app.initializeApp(cfg);
    auth = a.getAuth(fapp); db = f.getFirestore(fapp);
    user = await new Promise(res => { const off = a.onAuthStateChanged(auth, u => { off(); res(u); }); });
    a.onAuthStateChanged(auth, u => { user = u; });
    return user;
  }
  function friendly(e) {
    const c = (e && e.code) || '';
    if (c.includes('email-already-in-use')) return 'That name is already taken. Add a last initial (e.g. "Sam B").';
    if (c.includes('invalid-credential') || c.includes('wrong-password') || c.includes('user-not-found')) return 'Name or PIN is wrong.';
    if (c.includes('too-many-requests')) return 'Too many tries. Wait a few minutes.';
    if (c.includes('network')) return 'No internet connection.';
    return 'Something went wrong (' + (c || e.message) + ').';
  }
  async function signIn(name, pin) {
    try { user = (await fb.signInWithEmailAndPassword(auth, email(name), pass(pin))).user; return { ok: true }; }
    catch (e) { return { ok: false, msg: friendly(e) }; }
  }
  async function signUp(name, pin) {
    try {
      user = (await fb.createUserWithEmailAndPassword(auth, email(name), pass(pin))).user;
      await fb.updateProfile(user, { displayName: name.trim() });
      return { ok: true };
    } catch (e) { return { ok: false, msg: friendly(e) }; }
  }
  async function signOut() { await flush(); if (auth) await fb.signOut(auth); user = null; }
  async function pull() {
    if (!user) return null;
    const s = await fb.getDoc(fb.doc(db, 'players', user.uid));
    return s.exists() ? JSON.parse(s.data().json) : null;
  }
  // progress is stored as a JSON string so its shape can change without schema work
  async function write(full, summary) {
    if (!user) return;
    const uid = user.uid;
    await Promise.all([
      fb.setDoc(fb.doc(db, 'players', uid), { json: JSON.stringify(full), updated: Date.now() }),
      fb.setDoc(fb.doc(db, 'board', uid), { ...summary, updated: Date.now() }),
    ]);
  }
  function push(full, summary) { // debounced: at most one write every 3 s
    if (!user) return;
    pending = [full, summary]; setStatus('pending');
    clearTimeout(pushTimer);
    pushTimer = setTimeout(flush, 3000);
  }
  async function flush() {
    clearTimeout(pushTimer);
    if (!pending) return;
    const p = pending; pending = null;
    try { await write(...p); if (!pending) setStatus('saved'); } catch (e) { setStatus('error'); pending = pending || p; console.warn('sync failed, will retry', e); pushTimer = setTimeout(flush, 15000); }
  }
  async function board() {
    const s = await fb.getDocs(fb.collection(db, 'board'));
    return s.docs.map(d => ({ uid: d.id, ...d.data() }));
  }
  addEventListener('pagehide', () => { flush(); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });

  window.Cloud = {
    enabled, init, signIn, signUp, signOut, pull, push, flush, board, slug,
    get user() { return user; },
    get status() { return status; },
  };
})();
