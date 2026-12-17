/* Technician Cup + General Cup — cloud sync (Firebase Auth + Firestore).
   Kids sign in with a first name + 4-digit PIN. Under the hood that is a Firebase
   email/password account: email = <name>@players.k1kfx-study (never shown, never mailed),
   password = the PIN wrapped to meet Firebase's 6-character minimum.
   If firebase-config.js is not filled in, Cloud.enabled is false and the app stays local-only. */
'use strict';
(function () {
  const cfg = window.FIREBASE_CONFIG || {};
  // Each cup keeps its own progress + scoreboard; the name + PIN account is shared by both.
  const CUPS = { tech: ['players', 'board'], general: ['gplayers', 'gboard'] };
  const CUP_ID = (window.CUP_CONFIG || {}).id || 'tech';
  const [PLAYERS, BOARD] = CUPS[CUP_ID];
  const enabled = !!cfg.apiKey && cfg.apiKey !== 'PASTE_ME';
  const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
  let fb = null, auth = null, db = null, user = null, initP = null;
  let pushTimer = null, pending = null, status = 'saved';
  const setStatus = s => { status = s; dispatchEvent(new CustomEvent('cloudstatus', { detail: s })); };
  // give up waiting after ms (the work itself carries on in the background)
  const within = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);

  const slug = name => name.trim().toLowerCase().normalize('NFKD').replace(/[^a-z0-9]/g, '');
  const email = name => slug(name) + '@players.k1kfx-study';
  const pass = pin => 'tc-' + pin + '-k1kfx';

  function init() { // safe to call again after a failure (e.g. when the connection comes back)
    if (!enabled) return Promise.resolve(null);
    if (!initP) initP = (async () => {
      const [app, a, f] = await Promise.all([
        import(SDK + 'firebase-app.js'), import(SDK + 'firebase-auth.js'), import(SDK + 'firebase-firestore.js')]);
      fb = { ...a, ...f };
      const fapp = app.getApps().length ? app.getApp() : app.initializeApp(cfg);
      auth = a.getAuth(fapp); db = f.getFirestore(fapp);
      user = await new Promise(res => { const off = a.onAuthStateChanged(auth, u => { off(); res(u); }); });
      a.onAuthStateChanged(auth, u => { user = u; });
      return user;
    })().catch(e => { initP = null; throw e; });
    return initP;
  }
  function friendly(e) {
    const c = (e && e.code) || '';
    if (c.includes('email-already-in-use')) return 'That name is already taken. Add a last initial (e.g. "Sam B").';
    if (c.includes('invalid-credential') || c.includes('wrong-password') || c.includes('user-not-found')) return 'No player with that name and PIN. New here? Tap New player.';
    if (c.includes('too-many-requests')) return 'Too many tries. Wait a few minutes.';
    if (c.includes('network')) return 'No internet connection.';
    if (c.includes('requires-recent-login')) return 'For safety, sign out and back in, then try again.';
    if (c.includes('admin-restricted-operation') || c.includes('operation-not-allowed')) return 'New players are switched off right now. Ask Jeremy.';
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
  const pinErr = e => /invalid-credential|wrong-password/.test((e && e.code) || "") ? "That PIN is wrong." : friendly(e);
  const reauth = (name, pin) => fb.reauthenticateWithCredential(user, fb.EmailAuthProvider.credential(email(name), pass(pin)));
  async function changePin(name, oldPin, pin) {
    try { await reauth(name, oldPin); await fb.updatePassword(user, pass(pin)); return { ok: true }; }
    catch (e) { return { ok: false, msg: pinErr(e) }; }
  }
  async function signOut() {
    try { await within(flush(), 3000); } catch {} // offline: the local copy already has everything
    pending = null; clearTimeout(pushTimer);
    if (auth) await fb.signOut(auth);
    user = null; setStatus('saved');
  }
  async function pull(uid) {
    if (!user || user.uid !== uid) return null;
    const s = await fb.getDoc(fb.doc(db, PLAYERS, uid));
    if (!s.exists()) return null;
    try { return JSON.parse(s.data().json); } catch (e) { console.warn('cloud copy unreadable, keeping this device\'s', e); return null; }
  }
  // progress is stored as a JSON string so its shape can change without schema work
  async function write(uid, full, summary) {
    if (!user || user.uid !== uid) return; // signed out or someone else signed in: drop it (it is still on the device)
    const b = fb.writeBatch(db), now = Date.now();
    b.set(fb.doc(db, PLAYERS, uid), { json: JSON.stringify(full), updated: now }, { merge: true });
    b.set(fb.doc(db, BOARD, uid), { ...summary, updated: now });
    await b.commit();
  }
  function push(full, summary) { // debounced: at most one write every 3 s
    if (!user) return;
    pending = [user.uid, full, summary]; setStatus('pending');
    clearTimeout(pushTimer);
    pushTimer = setTimeout(flush, 3000);
  }
  async function flush() {
    clearTimeout(pushTimer);
    if (!pending) return;
    const p = pending; pending = null;
    const slow = setTimeout(() => setStatus('error'), 8000); // offline writes wait silently; say so
    try { await write(...p); clearTimeout(slow); if (!pending) setStatus('saved'); }
    catch (e) { clearTimeout(slow); setStatus('error'); pending = pending || p; console.warn('sync failed, will retry', e); pushTimer = setTimeout(flush, 15000); }
  }
  async function backup(uid, full) { // keep the pre-reset copy in the cloud too
    if (!user || user.uid !== uid) return;
    await fb.setDoc(fb.doc(db, PLAYERS, uid), { backup: JSON.stringify(full) }, { merge: true });
  }
  async function board() {
    const s = await fb.getDocs(fb.query(fb.collection(db, BOARD), fb.limit(100)));
    return s.docs.map(d => ({ uid: d.id, ...d.data() }));
  }
  // Technician Cup: remove the player everywhere (both cups' rows and progress, then the account).
  // General Cup: remove only the General progress and row; the shared account stays for the Technician Cup.
  async function deleteMe(name, pin) {
    const uid = user.uid;
    try {
      await reauth(name, pin); // proves the PIN, and Firebase wants a fresh sign-in before deleting
      pending = null; clearTimeout(pushTimer);
      await fb.deleteDoc(fb.doc(db, BOARD, uid));
      await fb.deleteDoc(fb.doc(db, PLAYERS, uid));
      if (CUP_ID === 'tech') {
        for (const [pl, bd] of Object.values(CUPS)) if (pl !== PLAYERS) {
          await fb.deleteDoc(fb.doc(db, bd, uid)).catch(() => {}); await fb.deleteDoc(fb.doc(db, pl, uid)).catch(() => {});
        }
        await fb.deleteUser(user);
      } else await fb.signOut(auth);
      user = null; setStatus('saved');
      return { ok: true };
    } catch (e) { return { ok: false, msg: pinErr(e) }; }
  }
  addEventListener('pagehide', () => { flush(); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });

  window.Cloud = {
    enabled, init, signIn, signUp, signOut, changePin, pull, push, flush, backup, board, deleteMe, slug, within,
    get user() { return user; },
    get status() { return status; },
  };
})();
