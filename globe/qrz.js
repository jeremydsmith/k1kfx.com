/* K1KFX: borrow the QRZ sign-in saved by k1kfx.com/qrz/ ("Remember me")
   to look up where a callsign is. Same storage keys as the lookup page. */
(function (root) {
  "use strict";
  var QRZ = "https://xmldata.qrz.com/xml/current/";
  var AGENT = "K1KFX-Globe/1.0";
  var K = { creds: "k1kfxQrzCreds", sess: "k1kfxQrzSession" };
  function read(store, k) { try { return JSON.parse(store.getItem(k)); } catch (e) { return null; } }
  function write(store, k, v) { try { v == null ? store.removeItem(k) : store.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function getCreds() { return read(localStorage, K.creds) || read(sessionStorage, K.creds); }
  function getSess() { return read(sessionStorage, K.sess) || read(localStorage, K.sess); }
  function setSess(s) {
    var remember = !!read(localStorage, K.creds);
    write(localStorage, K.sess, remember ? s : null);
    write(sessionStorage, K.sess, remember ? null : s);
  }
  function err(msg, session) { var e = new Error(msg); e.session = !!session; return e; }
  function get(params, ms) {
    var u = QRZ + "?" + Object.keys(params).map(function (k) { return k + "=" + encodeURIComponent(params[k]); }).join(";");
    var ctl = typeof AbortController !== "undefined" ? new AbortController() : null;
    var timer = ctl && setTimeout(function () { ctl.abort(); }, ms || 8000);
    return fetch(u, { credentials: "omit", referrerPolicy: "no-referrer", signal: ctl && ctl.signal }).then(function (r) {
      if (!r.ok) throw err("QRZ answered " + r.status);
      return r.text();
    }).finally(function () { if (timer) clearTimeout(timer); });
  }
  function parse(text) {
    var doc = new DOMParser().parseFromString(text, "application/xml");
    function kids(name) {
      var el = doc.getElementsByTagNameNS("*", name)[0], o = {};
      if (!el) return null;
      for (var i = 0; i < el.children.length; i++) o[el.children[i].localName] = (el.children[i].textContent || "").trim();
      return o;
    }
    return { s: kids("Session") || {}, rec: kids("Callsign") };
  }
  var loginP = null;
  function login() {
    var c = getCreds();
    if (!c) return Promise.reject(err("signin"));
    if (!loginP) {
      loginP = get({ username: c.username, password: c.password, agent: AGENT }).then(function (t) {
        var s = parse(t).s;
        if (!s.Key) throw err(s.Error || "QRZ login failed");
        var sess = { key: s.Key, sub: s.SubExp || "" };
        setSess(sess);
        return sess;
      }).finally(function () { loginP = null; });
    }
    return loginP;
  }
  function withSession(fn) {
    var s = getSess();
    return (s ? Promise.resolve(s) : login()).then(function (s) {
      return fn(s.key).catch(function (e) {
        if (!e.session) throw e;
        return login().then(function (s2) { return fn(s2.key); });
      });
    });
  }
  var cache = {};
  // → Promise<{grid, lat, lon, dxcc, country, state} | null>
  function locate(call, ms) {
    call = String(call || "").toUpperCase();
    if (cache[call] !== undefined) return Promise.resolve(cache[call]);
    return withSession(function (key) {
      return get({ s: key, callsign: call }, ms).then(function (t) {
        var p = parse(t);
        if (p.rec) return p.rec;
        var e = p.s.Error || "";
        if (/not found/i.test(e)) return null;
        throw err(e || "No record", !p.s.Key);
      });
    }).then(function (r) {
      var out = r ? { grid: r.grid || "", lat: r.lat ? +r.lat : null, lon: r.lon ? +r.lon : null, dxcc: r.dxcc ? +r.dxcc : null, country: r.country || "", state: r.state || "" } : null;
      cache[call] = out;
      return out;
    });
  }
  root.K1Qrz = { available: function () { return !!getCreds(); }, locate: locate };
})(typeof globalThis !== "undefined" ? globalThis : this);
