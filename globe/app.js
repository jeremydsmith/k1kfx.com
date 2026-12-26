/* K1KFX Globe — every contact on a spinning 3D globe, plus live mode for the kids. */
(function () {
  "use strict";
  var G = window.K1Geo;
  var $ = function (s) { return document.querySelector(s); };
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }

  // ── colours (band palette after IU2VWK's WK Reporter) ──
  // HF only: VHF and up (6m, 2m, 70cm…) is local and never shown, even if it's in a log.
  var BAND_ORDER = ["2200m", "630m", "160m", "80m", "60m", "40m", "30m", "20m", "17m", "15m", "12m", "10m"];
  var BAND_COLOR = {
    "160m": "#8b7bff", "80m": "#5f86ff", "60m": "#2fa3e6", "40m": "#22c7b8", "30m": "#35cf8d", "20m": "#e3b62e",
    "17m": "#e8913a", "15m": "#f0566a", "12m": "#e95aa8", "10m": "#b26bff"
  };
  function onHF(q) { return BAND_ORDER.indexOf(q.b) >= 0; }
  var MODE_BASE = ["FT8", "FT4", "SSB"];
  var PLAIN = "#aeb8cc"; // chips that are not bands: colour only means "on"
  var HOT = "#ff4a2b";
  function bandColor(b) { return BAND_COLOR[b] || "#9aa3b5"; }
  function rgba(hex, a) {
    var n = parseInt(hex.slice(1), 16);
    return "rgba(" + (n >> 16) + "," + ((n >> 8) & 255) + "," + (n & 255) + "," + a + ")";
  }

  // ── saved settings ──
  var PREF_KEY = "k1kfxGlobePrefs", LIVE_KEY = "k1kfxGlobeLive";
  function load(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  var prefs = Object.assign({ bandsOff: [], modesOff: [], usa: true, dx: true, time: "all", sound: true, showLog: true, lastBand: "20m", lastMode: "SSB" }, load(PREF_KEY, {}));
  var live = Object.assign({ on: false, me: null, qsos: [] }, load(LIVE_KEY, {}));
  delete prefs.units; // miles only now; an old "km" choice must not linger
  // What the next visit starts with. A picked day is never saved (it would look like missing
  // contacts next time), and opening someone's shared link leaves this device's filters alone.
  var FILTERS = ["bandsOff", "modesOff", "usa", "dx", "time", "showLog", "op"];
  var keep = Object.assign({}, prefs), shared = false;
  function savePrefs() {
    Object.keys(prefs).forEach(function (k) {
      if (shared && FILTERS.indexOf(k) >= 0) return;
      if (k === "time" && prefs.time === "custom") return;
      keep[k] = prefs[k];
    });
    save(PREF_KEY, keep);
  }
  function saveLive() {
    try { localStorage.setItem(LIVE_KEY, JSON.stringify(live)); }
    catch (e) { toast("This browser won't store live contacts (private mode or full). Download them from the menu before you close it.", 7000); }
  }

  // Whose contacts: one published log per callsign, picked at the bottom of the menu.
  var HOME_OP = "K1KFX", LOGS = { K1KFX: "../logs/qsos.json", KG0ANE: "../logs/kg0ane.json" };
  if (!LOGS[prefs.op]) prefs.op = HOME_OP;
  var ready = { K1KFX: true }; // callsigns whose log has contacts; the switch shows once there are two
  function mine(q) { return (q.op || HOME_OP) === prefs.op; }
  function myLive() { return live.qsos.filter(mine); }
  function drawOp() {
    $("#who").textContent = prefs.op;
    document.title = prefs.op + " Globe · every contact, around the world";
  }

  var hist = [];         // published log
  var meta = null;       // qsos.json header
  var shown = [];        // after filters

  // ── the globe ──
  var el = $("#globe");
  if (typeof window.Globe === "undefined") {
    // The 3D library never arrived (first visit with no signal, or a blocked CDN).
    var none = $("#empty");
    none.hidden = false;
    none.innerHTML = "The globe needs an internet connection the first time it opens on a device. Connect once, and after that it also works on a weak hotspot.";
    return;
  }
  var world;
  try { world = Globe({ animateIn: true })(el); } catch (e) { world = new Globe(el, { animateIn: true }); }
  var IMG = "https://cdn.jsdelivr.net/npm/three-globe@2.45.7/example/img/";
  world
    .globeImageUrl(IMG + "earth-night.jpg")
    .bumpImageUrl(IMG + "earth-topology.png")
    .backgroundImageUrl(IMG + "night-sky.png")
    .showAtmosphere(true).atmosphereColor("#4f8dff").atmosphereAltitude(0.2)
    .width(window.innerWidth).height(window.innerHeight)
    .pointOfView({ lat: 28, lng: -55, altitude: wide() ? 2.4 : 3.1 }, 0);
  try {
    var mat = world.globeMaterial();
    mat.emissive && mat.emissive.setHex(0x0b1d3a);
    mat.emissiveIntensity = 0.9;
    mat.shininess = 6;
  } catch (e) {}
  try { world.renderer().setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); } catch (e) {}

  // ── daylight: the day picture on the sunlit half, the night picture (city lights) on the
  // rest, and a soft warm band along the grey line. The sun follows the clock and the season.
  // The day picture (1.5 MB) is fetched after the globe shows and fades in; the offline helper
  // keeps it on the device, so it downloads once. Until then (or if it fails) the globe is all night.
  var DAY_URL = IMG + "earth-blue-marble.jpg";
  var sunU = { value: [1, 0, 0] }, dayU = { value: null }, mixU = { value: 0 };
  function sunDir() {
    var now = new Date(), doy = (now - Date.UTC(now.getUTCFullYear(), 0, 0)) / 864e5;
    var dec = -23.44 * Math.cos(2 * Math.PI * (doy + 10) / 365); // the sun's latitude
    var h = now.getUTCHours() + now.getUTCMinutes() / 60;
    var lng = (((12 - h) * 15) % 360 + 540) % 360 - 180;           // where it is noon
    var p = world.getCoords(dec, lng, 0), r = Math.hypot(p.x, p.y, p.z) || 1;
    return [p.x / r, p.y / r, p.z / r];
  }
  function startDaylight() {
    var mat = world.globeMaterial();
    if (!mat || !mat.map || dayU.value) return;
    fetch(DAY_URL, { integrity: "sha384-WYiguPtKwuPEK83DE9Mqd1R5lyFaETsDP4D++ot+fAjbjwmg0v+6gelxSOTyCOH2", credentials: "omit" })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.blob(); })
      .then(function (blob) {
        return new Promise(function (ok, bad) {
          var img = new Image(), url = URL.createObjectURL(blob);
          img.onload = function () { URL.revokeObjectURL(url); ok(img); };
          img.onerror = function () { URL.revokeObjectURL(url); bad(new Error("day picture")); };
          img.src = url;
        });
      })
      .then(function (img) {
        // The library's own texture class, so no second copy of three.js is needed.
        var tex = new mat.map.constructor(img);
        tex.colorSpace = mat.map.colorSpace;
        tex.anisotropy = mat.map.anisotropy;
        tex.needsUpdate = true;
        dayU.value = tex;
        sunU.value = sunDir();
        mat.onBeforeCompile = function (sh) {
          sh.uniforms.dayMap = dayU; sh.uniforms.sunDir = sunU; sh.uniforms.dayMix = mixU;
          sh.fragmentShader = "uniform sampler2D dayMap;\nuniform vec3 sunDir;\nuniform float dayMix;\n" +
            sh.fragmentShader.replace("#include <map_fragment>", [
              "#include <map_fragment>",
              "vec3 sunV = normalize((viewMatrix * vec4(sunDir, 0.0)).xyz);",
              "float cz = dot(normalize(vNormal), sunV);",
              // Twilight: toward the edge the day side loses its colour and dims to grey, then
              // fades into the night side, over roughly 10 degrees of the globe.
              "vec3 dayC = texture2D(dayMap, vMapUv).rgb;",
              "vec3 dusk = mix(vec3(dot(dayC, vec3(0.3, 0.59, 0.11))), dayC, smoothstep(0.0, 0.16, cz));",
              "dusk *= 0.5 + 0.5 * smoothstep(-0.05, 0.16, cz);",
              "float lit = smoothstep(-0.1, 0.07, cz) * dayMix;",
              "diffuseColor.rgb = mix(diffuseColor.rgb, dusk, lit);"
            ].join("\n"));
        };
        mat.customProgramCacheKey = function () { return "k1kfx-daylight"; };
        mat.needsUpdate = true;
        var t0 = performance.now();
        (function fade(t) { mixU.value = Math.min(1, (t - t0) / 1500); if (mixU.value < 1) requestAnimationFrame(fade); })(t0);
        setInterval(function () { sunU.value = sunDir(); }, 60e3);
      })
      .catch(function () {});
  }
  world.onGlobeReady(function () { setTimeout(startDaylight, 400); });

  // points = contact stations
  world
    .pointsData([])
    .pointLat("lat").pointLng("lng")
    .pointColor("color")
    .pointAltitude(function (d) { return d.live ? 0.02 : 0.006; })
    .pointRadius(function (d) { var k = window.innerWidth < 600 ? 1.5 : 1; return (d.live ? 0.3 : 0.17) * k; })
    .pointResolution(10)
    .pointsMerge(false)
    .pointsTransitionDuration(400)
    .pointLabel(function (d) {
      var q = d.q;
      return '<div class="tip"><b>' + esc(q.c) + "</b> " + (q.live ? "· live" : "") + "<br><span>" + esc(placeName(q)) + "</span><br>" +
        esc(q.b) + " · " + esc(q.m) + " · " + esc(fmtDist(q.km)) + "</div>";
    })
    .onPointClick(function (d) { showCard(d.q); })
    .onArcClick(function (a, ev) { var q = nearTap(ev); if (q) showCard(q); })
    .onGlobeClick(function (c, ev) { var q = nearTap(ev); if (q) showCard(q); else hideCard(); });

  // A tap that misses every dot picks the closest one on screen, within a finger's reach.
  // A lone DX dot gets the whole zone; in a crowd (the US) the nearest dot still wins.
  function nearTap(ev) {
    if (!ev || ev.clientX == null || !lastPts) return null;
    var reach = (matchMedia("(pointer: coarse)").matches ? 34 : 18), best = null, bd = reach * reach;
    var rect = el.getBoundingClientRect(), x = ev.clientX - rect.left, y = ev.clientY - rect.top;
    var cam = world.camera().position;
    lastPts.forEach(function (p) {
      var alt = p.live ? 0.02 : 0.006, w = world.getCoords(p.lat, p.lng, alt);
      // Skip dots on the far side of the globe.
      if (w.x * (cam.x - w.x) + w.y * (cam.y - w.y) + w.z * (cam.z - w.z) <= 0) return;
      var sc = world.getScreenCoords(p.lat, p.lng, alt), dx = sc.x - x, dy = sc.y - y, d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = p.q; }
    });
    return best;
  }

  // arcs = the signals
  world
    .arcsData([])
    .arcStartLat("sLat").arcStartLng("sLng").arcEndLat("eLat").arcEndLng("eLng")
    .arcColor("color")
    .arcStroke(function (d) { return d.stroke == null ? null : d.stroke; })
    .arcDashLength("dl").arcDashGap("dg").arcDashInitialGap("di").arcDashAnimateTime("at")
    .arcAltitudeAutoScale(0.42)
    .arcsTransitionDuration(900);

  // rings = where we operated from (and live pings)
  world
    .ringsData([])
    .ringLat("lat").ringLng("lng")
    .ringColor(function (d) { return function (t) { return rgba(d.color, Math.max(0, 1 - t) * (d.a || 0.9)); }; })
    .ringMaxRadius("r").ringPropagationSpeed("speed").ringRepeatPeriod("period");

  var controls = world.controls();
  controls.autoRotate = true;
  controls.autoRotateSpeed = 0.32;
  controls.enableDamping = true;
  var idleTimer = null;
  controls.addEventListener("start", function () { controls.autoRotate = false; clearTimeout(idleTimer); });
  controls.addEventListener("end", function () { clearTimeout(idleTimer); idleTimer = setTimeout(function () { if (!busy) controls.autoRotate = true; }, 25000); });
  // ── fit the globe into the space the panels leave free ──
  // The canvas stays full-screen (stars everywhere), but the camera's view is
  // shifted so the globe is centred in the open area, and zoom is worked out
  // from that area's size so nothing ends up under a panel or off the edge.
  function wide() { return window.innerWidth > 820; }
  function freeRect() {
    var W = window.innerWidth, H = window.innerHeight, l = 0, t = 60, r = 0, b = 12;
    if (wide()) l = $("#panel").getBoundingClientRect().right + 8;
    else t = 116; // top bar + the folded Filters bar
    if (live.on) b = 104; // + Contact bar
    return { x: l, y: t, w: Math.max(120, W - l - r), h: Math.max(120, H - t - b), W: W, H: H };
  }
  function applyView() {
    var R = freeRect();
    var cx = R.x + R.w / 2, cy = R.y + R.h / 2;
    // Through the library's own setting: setting the camera directly gets wiped by its next update.
    world.globeOffset([Math.round(cx - R.W / 2), Math.round(cy - R.H / 2)]);
  }
  // Largest half-angle (radians) the camera can use and still keep things inside the free area.
  function allowance(mv, mh) {
    var R = freeRect(), cam = world.camera(), t = Math.tan((cam.fov || 50) * Math.PI / 360);
    return Math.atan(Math.min(t * (R.h / R.H) * mv, t * (R.w / R.H) * mh));
  }
  // Altitude that shows the whole globe.
  function wholeAlt() {
    // Live mode keeps the whole globe on screen with a margin so every dot is visible.
    return Math.max(1.0, Math.min(6, 1 / Math.sin(allowance(0.85, live.on ? 0.9 : 0.97)) - 1));
  }
  // Altitude that keeps two points (central angle theta, radians) on screen with room to spare.
  function spanAlt(theta) {
    var phi = Math.min(1.45, theta / 2 + 0.14), a = allowance(0.8, 0.8);
    var D = Math.cos(phi) + Math.sin(phi) / Math.tan(a);
    return Math.max(0.5, Math.min(6, D - 1));
  }
  var wasWide = wide();
  function relayout() {
    // Turning a tablet to portrait: fold the filters so they don't cover the globe.
    var w = wide();
    if (w !== wasWide && !w) $("#panel").classList.add("closed");
    wasWide = w;
    world.width(window.innerWidth).height(window.innerHeight);
    applyView();
  }
  window.addEventListener("resize", relayout);
  window.addEventListener("orientationchange", function () { setTimeout(function () { relayout(); world.pointOfView({ altitude: wholeAlt() }, 600); }, 300); });

  // ── data ──
  // Resolves true when the log changed, false when it didn't, null when it couldn't be fetched
  // (a failed reload keeps what is already on screen).
  function loadLog() {
    var op = prefs.op;
    return fetch(LOGS[op] + "?ts=" + Date.now(), { cache: "no-store" })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (j) {
        if (op !== prefs.op) return false; // switched to someone else meanwhile
        if (meta && j && meta.updated === j.updated) return false;
        meta = j; hist = (j.qsos || []).filter(function (q) { return q.la != null && q.q !== "none" && onHF(q); });
        if (hist.length) ready[op] = true;
        indexHist(); indexCrowd();
        // Thousands of pins: fewer sides each, so phones keep up.
        world.pointResolution(hist.length > 1500 ? 5 : hist.length > 600 ? 7 : 10);
        return true;
      })
      .catch(function () { return null; });
  }

  // Is there a log for the other callsigns yet? Asked quietly at the start.
  function findOthers() {
    Object.keys(LOGS).forEach(function (op) {
      if (ready[op]) return;
      fetch(LOGS[op] + "?ts=" + Date.now(), { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; })
        .then(function (j) { if (j && (j.qsos || []).length) ready[op] = true; }).catch(function () {});
    });
  }
  function setOp(op) {
    if (op === prefs.op || busy) return;
    var was = prefs.op, wasMeta = meta;
    prefs.op = op; meta = null;
    loadLog().then(function (ok) {
      if (prefs.op !== op) return;
      if (ok === null) { prefs.op = was; meta = wasMeta; toast("Couldn't load " + op + "'s contacts. Try again in a moment.", 4000); return; }
      savePrefs(); drawOp(); hideCard();
      if (range) setTime("custom", range); // the address bar's link follows
      render(); flyHome();
      toast("Showing " + op + "'s contacts");
    });
  }

  // ── filters ──
  var TIMES = [["today", "Today"], ["week", "Week"], ["month", "Month"], ["year", "Year"], ["all", "All"]];
  function since(t) {
    var now = new Date();
    if (t === "today") { var d = new Date(now); d.setHours(0, 0, 0, 0); return d.getTime(); }
    if (t === "week") return now.getTime() - 7 * 864e5;
    if (t === "month") return now.getTime() - 30 * 864e5;
    if (t === "year") return now.getTime() - 365 * 864e5;
    return 0;
  }
  // ── a picked day, or several, and its link ──
  // A day means midnight to midnight where it was picked, which crosses two UTC days. The link
  // carries the dates (and the time zone, unless it is home's), so it opens the same contacts
  // and the same dates for family in any time zone: /globe/?day=2026-12-12&to=2026-12-13
  var HOME_TZ = "America/Chicago";
  var range = null; // { from, to: "YYYY-MM-DD", tz, start, end: ms }
  function deviceTz() { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || HOME_TZ; } catch (e) { return HOME_TZ; } }
  function realDay(s) { return /^\d{4}-\d{2}-\d{2}$/.test(s || "") && !isNaN(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s; }
  // The date it is in a time zone at a given moment.
  function dayIn(ms, tz) {
    var p = {};
    new Intl.DateTimeFormat("en-US", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(ms).forEach(function (x) { p[x.type] = x.value; });
    return p.year + "-" + p.month + "-" + p.day;
  }
  // The moment a date starts in a time zone (daylight saving included).
  function dayStart(day, tz) {
    var utc = Date.parse(day), f = new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" });
    function offset(ms) {
      var p = {};
      f.formatToParts(ms).forEach(function (x) { p[x.type] = +x.value; });
      return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - ms;
    }
    var t = utc - offset(utc);
    return utc - offset(t);
  }
  function makeRange(from, to, tz) {
    if (!realDay(from)) return null;
    if (!realDay(to)) to = from;
    if (to < from) { var x = from; from = to; to = x; }
    try { dayStart(from, tz); } catch (e) { tz = HOME_TZ; } // a time zone this browser doesn't know
    var after = new Date(Date.parse(to) + 864e5).toISOString().slice(0, 10);
    return { from: from, to: to, tz: tz, start: dayStart(from, tz), end: dayStart(after, tz) };
  }
  function rangeLabel(r) {
    function d(day, o) { return new Date(day).toLocaleDateString("en-US", Object.assign({ timeZone: "UTC" }, o)); }
    var y = r.to.slice(0, 4) !== String(new Date().getFullYear()) ? ", " + r.to.slice(0, 4) : "", md = { month: "short", day: "numeric" };
    if (r.from === r.to) return d(r.from, { weekday: "short", month: "short", day: "numeric" }) + y;
    if (r.from.slice(0, 7) === r.to.slice(0, 7)) return d(r.from, md) + " – " + +r.to.slice(8) + y;
    var y1 = r.from.slice(0, 4) !== r.to.slice(0, 4) ? ", " + r.from.slice(0, 4) : "";
    return d(r.from, md) + y1 + " – " + d(r.to, md) + (y1 && !y ? ", " + r.to.slice(0, 4) : y);
  }
  function rangeQuery(r) {
    return "?day=" + r.from + (r.to !== r.from ? "&to=" + r.to : "") + (r.tz !== HOME_TZ ? "&tz=" + r.tz : "") + (prefs.op !== HOME_OP ? "&op=" + prefs.op.toLowerCase() : "");
  }
  // The address bar follows the picked day, so copying it or reloading works too.
  function setTime(t, r) {
    prefs.time = t; range = t === "custom" ? r : null;
    try { history.replaceState(null, "", location.pathname + (range ? rangeQuery(range) : "")); } catch (e) {}
  }
  function shareRange() {
    var url = location.origin + location.pathname + rangeQuery(range);
    if (navigator.share && matchMedia("(pointer: coarse)").matches) {
      navigator.share({ title: prefs.op + " Globe", text: prefs.op + " radio contacts, " + rangeLabel(range), url: url })
        .catch(function (e) { if (!e || e.name !== "AbortError") copyLink(url); });
    } else copyLink(url);
  }
  function copyLink(url) {
    function ask() { prompt("Copy this link:", url); }
    if (!navigator.clipboard) { ask(); return; }
    navigator.clipboard.writeText(url).then(function () { toast("Link copied. Paste it to share " + rangeLabel(range) + "."); }, ask);
  }
  (function openShared() {
    var p = new URLSearchParams(location.search), r = makeRange(p.get("day"), p.get("to"), p.get("tz") || HOME_TZ);
    if (!r) return;
    shared = true; range = r;
    var op = String(p.get("op") || "").toUpperCase();
    prefs.op = LOGS[op] ? op : HOME_OP;
    Object.assign(prefs, { bandsOff: [], modesOff: [], usa: true, dx: true, showLog: true, time: "custom" });
  })();

  // A live contact that has since been uploaded in a log is already in hist: count it once.
  var histByCall = {};
  function callKeys(c) { return [G.baseCall(c)].concat(String(c).split("/")); }
  function indexHist() {
    histByCall = {};
    hist.forEach(function (h) { h._ms = Date.parse(h.t); callKeys(h.c).forEach(function (k) { (histByCall[k] = histByCall[k] || []).push(h); }); });
  }
  // How many contacts ended up in the same part of the world (about 10 degrees either way).
  var crowd = {};
  function crowdKey(la, lo) { return Math.floor(la / 10) + "," + ((Math.floor(lo / 10) % 36) + 36) % 36; }
  function indexCrowd() {
    crowd = {};
    hist.forEach(function (h) { var k = crowdKey(h.la, h.lo); crowd[k] = (crowd[k] || 0) + 1; });
  }
  function neighbours(q) {
    var n = 0;
    for (var i = -1; i <= 1; i++) for (var j = -1; j <= 1; j++) n += crowd[crowdKey(q.la + i * 10, q.lo + j * 10)] || 0;
    return Math.max(1, n);
  }
  function inLog(q) {
    var t = Date.parse(q.t);
    return callKeys(q.c).some(function (k) {
      return (histByCall[k] || []).some(function (h) { return h.b === q.b && Math.abs(h._ms - t) <= 15 * 60e3 && G.callsMatch(h.c, q.c); });
    });
  }
  // Built once per render (and reused by the filters, counts and stats it draws).
  var poolCache = null;
  function buildPool() {
    var withLog = prefs.showLog || !live.on;
    var list = withLog ? hist.slice() : [];
    var lq = myLive().filter(onHF);
    list = list.concat(withLog ? lq.filter(function (q) { return !inLog(q); }) : lq);
    return list;
  }
  function pool() { return poolCache || (poolCache = buildPool()); }
  // The USA filter means the lower 48 (and DC). Alaska and Hawaii are their own DXCC entities,
  // so they are DX, though they still count as US states; ships and planes are DX too.
  function lower48(q) { return !!q.usa && +q.d === 291 && !G.atSea(q.c); }
  function passes(q, ignore) {
    if (ignore !== "band" && prefs.bandsOff.indexOf(q.b) >= 0) return false;
    if (ignore !== "mode" && prefs.modesOff.indexOf(q.m) >= 0) return false;
    if (lower48(q) ? !prefs.usa : !prefs.dx) return false;
    var ms = q._ms || (q._ms = Date.parse(q.t));
    return range ? ms >= range.start && ms < range.end : ms >= since(prefs.time);
  }

  function chip(label, color, on, count, attrs) {
    return '<button class="chip' + (on ? " on" : "") + (count === 0 ? " zero" : "") + '" style="--c:' + color + '" ' + (attrs || "") + ">" +
      esc(label) + (count ? '<span class="n">' + count + "</span>" : "") + "</button>";
  }
  function counts(field, ignore) {
    var c = {};
    pool().forEach(function (q) { if (passes(q, ignore)) c[q[field]] = (c[q[field]] || 0) + 1; });
    return c;
  }
  function bandList() {
    // Only bands with at least one contact (log or live), whatever the other filters say,
    // so a chip never vanishes just because "Today" is picked. A new band appears when first used.
    var seen = {};
    pool().forEach(function (q) { if (q.b) seen[q.b] = 1; });
    var list = BAND_ORDER.filter(function (b) { return seen[b]; });
    Object.keys(seen).forEach(function (b) { if (list.indexOf(b) < 0) list.push(b); });
    return list;
  }
  function modeList() {
    var list = MODE_BASE.slice();
    pool().forEach(function (q) { if (q.m && list.indexOf(q.m) < 0) list.push(q.m); });
    return list;
  }
  function drawFilters() {
    var bc = counts("b", "band"), mc = counts("m", "mode");
    $("#bands").innerHTML = bandList().map(function (b) {
      return chip(b, bandColor(b), prefs.bandsOff.indexOf(b) < 0, bc[b] || 0, 'data-band="' + esc(b) + '"');
    }).join("");
    $("#modes").innerHTML = modeList().map(function (m) {
      return chip(m, PLAIN, prefs.modesOff.indexOf(m) < 0, mc[m] || 0, 'data-mode="' + esc(m) + '"');
    }).join("");
    $("#regions").innerHTML = chip("USA", PLAIN, prefs.usa, 0, 'data-region="usa"') + chip("DX", PLAIN, prefs.dx, 0, 'data-region="dx"');
    $("#regions").querySelectorAll(".chip").forEach(function (c) { c.classList.remove("zero"); });
    $("#times").innerHTML = TIMES.map(function (t) { return chip(t[1], HOT, prefs.time === t[0], 0, 'data-time="' + t[0] + '"'); }).join("");
    $("#times").querySelectorAll(".chip").forEach(function (c) { c.classList.remove("zero"); });
    $("#custom").innerHTML = range
      ? '<button data-custom="pick" class="on">' + esc(rangeLabel(range)) + '</button><button data-custom="share">share</button>'
      : '<button data-custom="pick">custom</button>';
    var bl = bandList(), ml = modeList();
    var off = prefs.bandsOff.filter(function (b) { return bl.indexOf(b) >= 0; }).length + prefs.modesOff.filter(function (m) { return ml.indexOf(m) >= 0; }).length + (prefs.usa ? 0 : 1) + (prefs.dx ? 0 : 1);
    $("#panelSummary").textContent = (range ? rangeLabel(range) : (TIMES.filter(function (t) { return t[0] === prefs.time; })[0] || [0, ""])[1]) + (off ? " · filtered" : "") + " ▾";
  }
  // Only this one; or, when it already is the only one, everything back on.
  function solo(key, v, all) {
    var alone = all.every(function (x) { return (prefs[key].indexOf(x) < 0) === (x === v); });
    prefs[key] = alone ? [] : all.filter(function (x) { return x !== v; });
  }
  // Hold a band or mode: only this one. Hold it again: all of them.
  var hold = null, held = false;
  function endHold() { if (hold) { clearTimeout(hold.t); hold = null; } }
  $("#panel").addEventListener("pointerdown", function (e) {
    endHold(); held = false;
    var b = e.target.closest("[data-band], [data-mode]");
    if (!b || e.button) return;
    var band = b.dataset.band, v = band || b.dataset.mode;
    hold = { x: e.clientX, y: e.clientY, t: setTimeout(function () {
      hold = null; held = true; // the finger lifting afterwards is not a tap
      solo(band ? "bandsOff" : "modesOff", v, band ? bandList() : modeList());
      try { navigator.vibrate && navigator.vibrate(15); } catch (err) {}
      savePrefs(); render();
    }, 450) };
  });
  $("#panel").addEventListener("pointermove", function (e) { if (hold && Math.hypot(e.clientX - hold.x, e.clientY - hold.y) > 10) endHold(); });
  ["pointerup", "pointercancel", "pointerleave"].forEach(function (n) { $("#panel").addEventListener(n, endHold); });
  $("#panel").addEventListener("contextmenu", function (e) { if (e.target.closest(".chip")) e.preventDefault(); });
  var tapTimes = {};
  $("#panel").addEventListener("click", function (e) {
    var b = e.target.closest("button");
    if (held && e.detail) { held = false; return; }
    if (!b) return;
    if (b.dataset.custom) {
      if (b.dataset.custom === "share") shareRange(); else openDays();
      return;
    }
    if (b.dataset.band || b.dataset.mode) {
      var k2 = b.dataset.band ? "bandsOff" : "modesOff", v = b.dataset.band || b.dataset.mode;
      var all = b.dataset.band ? bandList() : modeList();
      var now = Date.now(), dbl = tapTimes[v] && now - tapTimes[v] < 350;
      tapTimes[v] = now;
      if (dbl) prefs[k2] = all.filter(function (x) { return x !== v; }); // double-tap: only this one
      else {
        var i = prefs[k2].indexOf(v);
        if (i >= 0) prefs[k2].splice(i, 1); else prefs[k2].push(v);
      }
    } else if (b.dataset.region) {
      prefs[b.dataset.region] = !prefs[b.dataset.region];
      if (!prefs.usa && !prefs.dx) prefs[b.dataset.region === "usa" ? "dx" : "usa"] = true;
    } else if (b.dataset.time) {
      setTime(b.dataset.time);
    } else if (b.id === "panelToggle") {
      $("#panel").classList.toggle("closed");
      return;
    } else return;
    savePrefs();
    render();
  });

  // ── pick a day ──
  var toTouched = false;
  function daysPicked() { return makeRange($("#dayFrom").value, $("#dayTo").value, deviceTz()); }
  function countDays() {
    var r = daysPicked();
    var n = r ? pool().filter(function (q) { var t = Date.parse(q.t); return t >= r.start && t < r.end; }).length : 0;
    $("#daysMsg").textContent = r ? (n ? n + " contact" + (n === 1 ? "" : "s") : "No contacts") + " · " + rangeLabel(r) : "Pick a day.";
  }
  function openDays() {
    var tz = deviceTz(), today = dayIn(Date.now(), tz), last = hist[hist.length - 1];
    var from = range ? range.from : last ? dayIn(Date.parse(last.t), tz) : today;
    $("#dayFrom").value = from; $("#dayTo").value = range ? range.to : from;
    $("#dayFrom").max = $("#dayTo").max = today;
    toTouched = !!range && range.to !== range.from;
    countDays();
    $("#daysScrim").hidden = false;
  }
  $("#dayFrom").addEventListener("input", function () {
    // One day unless a later last day was chosen.
    if (!toTouched || $("#dayTo").value < this.value) $("#dayTo").value = this.value;
    countDays();
  });
  $("#dayTo").addEventListener("input", function () { toTouched = true; countDays(); });
  $("#daysCancel").addEventListener("click", function () { $("#daysScrim").hidden = true; });
  $("#daysForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var r = daysPicked();
    if (!r) return;
    $("#daysScrim").hidden = true;
    setTime("custom", r);
    savePrefs(); render();
  });

  // ── stats ──
  function fmtDist(km) { return km == null ? "?" : Math.round(km / G.KM_PER_MI).toLocaleString() + " mi"; }
  function drawStats() {
    var countries = {}, states = {}, parks = {}, bands = {}, far = null;
    shown.forEach(function (q) {
      var sea = G.atSea(q.c);
      if (q.co && !sea) countries[q.co] = 1;
      if (!sea && q.usa && q.st && G.STATES[q.st] && !G.CA_PROV[q.st] && q.st !== "DC") states[q.st] = 1;
      if (q.p) parks[q.p] = 1;
      bands[q.b] = (bands[q.b] || 0) + 1;
      if (q.km != null && (!far || q.km > far.km)) far = q;
    });
    var busiest = Object.keys(bands).sort(function (a, b) { return bands[b] - bands[a]; })[0];
    function tile(v, k, wide) { return '<div class="tile' + (wide ? " wide" : "") + '"><div class="v">' + v + '</div><div class="k">' + k + "</div></div>"; }
    $("#stats").innerHTML =
      tile(shown.length.toLocaleString(), "Contacts") +
      tile(Object.keys(countries).length, "Countries") +
      tile(Object.keys(states).length, "US states") +
      tile(Object.keys(parks).length, "Parks") +
      tile(busiest ? '<span style="color:' + bandColor(busiest) + '">' + esc(busiest) + "</span>" : "–", "Busiest band") +
      tile(far ? Math.round(far.km / G.KM_PER_MI).toLocaleString() + "<small>mi</small>" : "–", "Farthest") +
      (far ? tile(esc(far.c) + "<small>" + esc(far.co || "") + "</small>", "Farthest contact", true) : "");
    var upd = meta && meta.updated ? new Date(meta.updated) : null;
    $("#foot").innerHTML = (upd ? "Log updated " + upd.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : "No log uploaded yet") +
      (myLive().length ? " · " + myLive().length + " live on this device" : "") +
      ' · <a href="https://iu2vwk.com/wkreporter/" target="_blank" rel="noopener">style after WK Reporter</a>';
  }

  // ── draw the globe layers ──
  // Animated signals cost the most; small screens (usually small GPUs) get fewer.
  var ANIMATED_MAX = Math.min(window.innerWidth, window.innerHeight) < 600 ? 90 : 160;
  // Faint lines for every contact add up; past this many only the newest get one (all keep their pin).
  var STILL_MAX = Math.min(window.innerWidth, window.innerHeight) < 600 ? 500 : 1200;
  var dramaArcs = [], dramaRings = [];
  // The globe library rebuilds any object it hasn't seen before, so each contact keeps the
  // same point and arc objects between renders; a filter tap then only adds or removes some.
  var ptCache = new WeakMap(), arcCache = new WeakMap(), spotCache = new WeakMap(), lastPts = null, lastArcs = null;
  // Where to draw a station. The log keeps only 4-character grid squares (about 100 × 70 miles),
  // so drawing everyone at the square's centre makes a tidy lattice. Instead each station gets
  // its own fixed spot inside its square, picked from its callsign: random-looking, the same
  // every time, and never outside the square the log says. Rough "middle of the state or
  // country" pins get a small spread so stacked contacts don't hide each other.
  function hash01(s, salt) {
    var h = 2166136261 ^ salt;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
    return (h >>> 0) / 4294967296;
  }
  // ── land check, so a pin scattered inside a coastal grid square doesn't end up at sea ──
  // Natural Earth 1:110m land outlines (world-atlas TopoJSON, about 55 kB). Coarse, but at
  // globe scale it tells land from sea well enough.
  function decodeLand(topo) {
    var sc = topo.transform.scale, tr = topo.transform.translate;
    var arcs = topo.arcs.map(function (a) {
      var x = 0, y = 0;
      return a.map(function (p) { x += p[0]; y += p[1]; return [x * sc[0] + tr[0], y * sc[1] + tr[1]]; });
    });
    var rings = [];
    function ring(idx) {
      var pts = [];
      idx.forEach(function (i) {
        var a = i < 0 ? arcs[~i].slice().reverse() : arcs[i];
        pts = pts.concat(pts.length ? a.slice(1) : a);
      });
      // Rings that cross the date line (Eurasia, Fiji…) jump from +180 to -180: unwrap them so
      // the outline is continuous (points are copied, because arcs are shared between rings).
      for (var k = 1; k < pts.length; k++) {
        pts[k] = pts[k].slice();
        while (pts[k][0] - pts[k - 1][0] > 180) pts[k][0] -= 360;
        while (pts[k][0] - pts[k - 1][0] < -180) pts[k][0] += 360;
      }
      // A ring that goes all the way round (Antarctica) is closed through its pole.
      var n = pts.length - 1;
      if (n > 0 && Math.abs(pts[n][0] - pts[0][0]) > 180) {
        var pole = pts[0][1] < 0 ? -90 : 90;
        pts.push([pts[n][0], pole], [pts[0][0], pole], pts[0].slice());
      }
      var b = [Infinity, 90, -Infinity, -90];
      pts.forEach(function (p) { b[0] = Math.min(b[0], p[0]); b[1] = Math.min(b[1], p[1]); b[2] = Math.max(b[2], p[0]); b[3] = Math.max(b[3], p[1]); });
      rings.push({ pts: pts, box: b });
    }
    function geom(g) {
      if (g.type === "GeometryCollection") g.geometries.forEach(geom);
      else if (g.type === "Polygon") g.arcs.forEach(ring);
      else if (g.type === "MultiPolygon") g.arcs.forEach(function (poly) { poly.forEach(ring); });
    }
    geom(topo.objects.land);
    return rings;
  }
  // Even-odd over every ring: holes (big lakes) count as water, as they should. Unwrapped rings
  // can reach past ±180°, so the point is also tried one turn east and west.
  function onLand(rings, lat, lng) { return hit(rings, lat, lng) !== hit(rings, lat, lng - 360) !== hit(rings, lat, lng + 360); }
  function hit(rings, lat, lng) {
    var inside = false;
    rings.forEach(function (r) {
      var b = r.box;
      if (lng < b[0] || lng > b[2] || lat < b[1] || lat > b[3]) return;
      var p = r.pts;
      for (var i = 0, j = p.length - 1; i < p.length; j = i++) {
        if ((p[i][1] > lat) !== (p[j][1] > lat) && lng < (p[j][0] - p[i][0]) * (lat - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) inside = !inside;
      }
    });
    return inside;
  }

  var landRings = null;
  var LAND_URL = "https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/land-110m.json";
  // Resolves when the outlines are in (or failed: pins then go where they always did).
  var landReady = fetch(LAND_URL, { integrity: "sha384-5oFOGoMd0tkagYW08lVco4uAi7XDEDBwBxOdeKx+SA1ihbsHiR/aFAJGretluTzG", credentials: "omit" })
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (t) {
      landRings = decodeLand(t);
      // Pins placed before the outlines arrived are placed again.
      spotCache = new WeakMap(); ptCache = new WeakMap(); arcCache = new WeakMap();
      return true;
    })
    .catch(function () { return false; });
  // Outlines that arrive late (slow signal) move any pin that was drawn at sea.
  landReady.then(function (ok) { if (ok) render(); });

  function spot(q) {
    var s = spotCache.get(q);
    if (s) return s;
    var key = G.baseCall(q.c) + "|" + (q.g || q.st || q.co || "");
    // The area the pin may go in: the grid square (2° × 1° for four characters, 5′ × 2.5′,
    // about 4 × 3 miles, for six), or a small spread round a state or country centre.
    var c, h, exact = false;
    if (q.g && G.grid4(q.g) && /^(grid|qrz|callook)$/.test(q.q || "grid")) {
      var g = G.grid6(q.g), size = G.gridSize(g);
      c = G.gridToLatLon(g); h = [size[0] * 0.48, size[1] * 0.48];
      exact = String(q.g).length >= 6; // already precise: no land check
    } else {
      c = [q.la, q.lo]; h = [0.45, 0.6];
    }
    function at(k) { return [c[0] + (hash01(key, 2 + 2 * k) - 0.5) * 2 * h[0], c[1] + (hash01(key, 1 + 2 * k) - 0.5) * 2 * h[1]]; }
    s = at(0);
    // A coastal square can be mostly sea: find a spot on land inside the same square. If the
    // outlines show no land there at all (a small island they leave out), keep the first spot.
    // Never for a ship or plane (/MM, /AM), and never for an island country the outlines leave
    // out (its centre reads as sea): Aruba must not end up in Venezuela, nor the BVI on Puerto Rico.
    var ent = q.d && G.entityByDxcc(q.d);
    var keep = exact || G.atSea(q.c) || (landRings && ent && !onLand(landRings, ent.lat, ent.lon));
    if (landRings && !keep && !onLand(landRings, s[0], s[1])) {
      var found = null;
      for (var k = 1; k < 12 && !found; k++) { var t = at(k); if (onLand(landRings, t[0], t[1])) found = t; }
      if (!found) {
        var land = [];
        for (var i = 0; i < 24; i++) for (var j = 0; j < 24; j++) {
          var p = [c[0] - h[0] + (i + 0.5) * h[0] / 12, c[1] - h[1] + (j + 0.5) * h[1] / 12];
          if (onLand(landRings, p[0], p[1])) land.push(p);
        }
        if (land.length) {
          // Spread within the chosen cell, so stations in a mostly-sea square don't stack.
          found = land[Math.floor(hash01(key, 99) * land.length)];
          var jig = [found[0] + (hash01(key, 97) - 0.5) * h[0] / 12, found[1] + (hash01(key, 98) - 0.5) * h[1] / 12];
          if (onLand(landRings, jig[0], jig[1])) found = jig;
        }
      }
      if (found) s = found;
    }
    spotCache.set(q, s);
    return s;
  }
  function pointFor(q) {
    var p = ptCache.get(q);
    if (!p) { var s = spot(q); p = { lat: s[0], lng: s[1], color: q.live ? "#ffffff" : bandColor(q.b), q: q, live: !!q.live }; ptCache.set(q, p); }
    return p;
  }
  function arcsFor(q) {
    var a = arcCache.get(q);
    if (!a) {
      var s = spot(q), c = bandColor(q.b), base = { sLat: q.ml[0], sLng: q.ml[1], eLat: s[0], eLng: s[1], q: q };
      var speed = 2600 + Math.min(4000, (q.km || 2000) * 0.25);
      // Nearby contacts get fine, faint lines (they all start at home and would pile up into a
      // blob); far ones get bolder, brighter lines. Eased on a log scale between 500 and 3,000
      // miles, so the change is gradual and nobody should notice it happening.
      var km = q.km != null ? q.km : G.distKm(q.ml, s);
      var e = Math.max(0, Math.min(1, Math.log(km / G.KM_PER_MI / 500) / Math.log(3000 / 500)));
      e = e * e * (3 - 2 * e);
      // Japan's many lines add up; a lone one to Chad or Australia has to show by itself, so the
      // fewer neighbours a far contact has, the more its line is lifted.
      var lone = e / Math.sqrt(neighbours(q));
      a = {
        still: Object.assign({}, base, { color: rgba(c, q.live ? 0.55 : 0.17 + 0.18 * e + 0.2 * lone), stroke: 0.06 + 0.18 * e + 0.12 * lone, dl: 1, dg: 0, di: 0, at: 0 }),
        moving: Object.assign({}, base, { color: [rgba(c, 0.15), rgba(c, 0.95)], dl: 0.22, dg: 1.6, di: Math.random() * 1.8, at: speed })
      };
      arcCache.set(q, a);
    }
    return a;
  }
  function same(a, b) { if (!a || a.length !== b.length) return false; for (var i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; }
  function render() {
    poolCache = buildPool();
    shown = pool().filter(function (q) { return passes(q); });
    drawFilters();
    drawStats();
    var pts = shown.map(pointFor);
    var arcs = [];
    var recent = shown.filter(function (q) { return q.ml; }).slice().sort(function (a, b) { return a.t < b.t ? 1 : -1; });
    recent.forEach(function (q, i) {
      var a = arcsFor(q);
      if (i < STILL_MAX) arcs.push(a.still);
      if (i < ANIMATED_MAX) arcs.push(a.moving);
    });
    arcs = arcs.concat(dramaArcs);
    // Nothing changed (a tab coming back): leave the 3D scene alone.
    if (!same(lastPts, pts)) { world.pointsData(pts); lastPts = pts; }
    if (!same(lastArcs, arcs)) { world.arcsData(arcs); lastArcs = arcs; }
    drawRings();
    var emp = $("#empty");
    if (!pool().length) { emp.hidden = false; emp.innerHTML = live.on ? "Tap <b>+ Contact</b> when you make a contact!" : "No contacts yet."; }
    else if (!shown.length) { emp.hidden = false; emp.textContent = "No contacts match these filters."; }
    else emp.hidden = true;
  }
  function drawRings() {
    var seen = {}, rings = [];
    shown.forEach(function (q) {
      if (!q.ml) return;
      var k = q.ml[0] + "," + q.ml[1];
      if (seen[k]) return;
      seen[k] = 1;
      rings.push({ lat: q.ml[0], lng: q.ml[1], color: HOT, r: 2.2, speed: 1.6, period: 1600, a: 0.8 });
    });
    if (live.on && live.me) rings.push({ lat: live.me.lat, lng: live.me.lon, color: "#ffffff", r: 3, speed: 2.2, period: 1100, a: 0.9 });
    world.ringsData(rings.slice(0, 60).concat(dramaRings));
  }

  // ── contact card ──
  function placeName(q) {
    if (G.atSea(q.c)) return /\/AM(\/|$)/i.test(q.c) ? "In the air" : "At sea";
    var s = q.st && G.STATES[q.st] && (q.usa || q.d === 1) ? G.STATES[q.st][2] : "";
    return [s, q.co].filter(Boolean).join(", ") || "Unknown place";
  }
  function showCard(q) {
    var d = new Date(q.t);
    var rough = q.q === "state" ? "Shown in the middle of the state" : (q.q === "dxcc" || q.q === "prefix") ? "Shown in the middle of the country" : "";
    var rows = [
      ["When", d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) + " · " + q.t.slice(11, 16) + " UTC"],
      ["Band", '<span class="tag" style="background:' + rgba(bandColor(q.b), 0.3) + '">' + esc(q.b) + '</span><span class="tag">' + esc(q.m) + "</span>"]
    ];
    if (q.rs || q.rr) rows.push(["Signals", "sent " + esc(q.rs || "–") + " · got " + esc(q.rr || "–")]);
    if (q.p) rows.push(["From park", esc(q.p)]);
    else if (q.mg) rows.push(["From", esc(q.mg)]);
    if (q.g) rows.push(["Their grid", esc(q.g)]);
    var card = $("#card");
    card.innerHTML = '<button class="x" aria-label="Close">×</button>' +
      '<div class="call">' + esc(q.c) + "</div>" +
      '<div class="where">' + esc(placeName(q)) + (q.live ? " · live" : "") + "</div>" +
      '<div class="big">' + esc(fmtDist(q.km)) + " <small>away" + (q.km != null ? " · " + Math.round(q.km).toLocaleString() + " km" : "") + "</small></div>" +
      '<div class="rows">' + rows.map(function (r) { return "<span>" + r[0] + "</span><span>" + r[1] + "</span>"; }).join("") + "</div>" +
      (rough ? '<div class="more">' + rough + "</div>" : "") +
      '<a class="qrz" href="https://www.qrz.com/db/' + encodeURIComponent(G.baseCall(q.c)) + '" target="_blank" rel="noopener">Look up on QRZ ↗</a>';
    card.hidden = false;
    card.querySelector(".x").onclick = hideCard;
  }
  function hideCard() { $("#card").hidden = true; }

  // ── clock ──
  function tick() {
    var d = new Date();
    $("#clock").innerHTML = d.toISOString().slice(11, 19) + "<small>UTC</small>";
  }
  setInterval(tick, 1000); tick();

  // ── menu ──
  function drawMenu() {
    var lq = myLive().reverse(), ops = Object.keys(LOGS).filter(function (o) { return ready[o] || o === prefs.op; });
    $("#menu").innerHTML =
      '<button data-act="live">Live mode <span class="val">' + (live.on ? "ON" : "off") + "</span></button>" +
      (live.on ? '<button data-act="showlog">Show my logbook too <span class="val">' + (prefs.showLog ? "yes" : "no") + "</span></button>" : "") +
      '<button data-act="sound">Sounds <span class="val">' + (prefs.sound ? "on" : "off") + "</span></button>" +
      '<button data-act="home">Spin to current location</button><hr>' +
      '<button data-act="refresh">Refresh contacts</button>' +
      '<a href="/propagation/">📡 How signals travel</a>' +
      "<hr><div class=\"head\">Live contacts on this device</div>" +
      '<div class="live-list">' + (lq.length ? lq.map(function (q) {
        return '<div class="row"><span class="c">' + esc(q.c) + '</span><span class="d">' + esc(q.b) + " · " + esc(fmtDist(q.km)) + '</span><button data-del="' + esc(q.id) + '" aria-label="Remove ' + esc(q.c) + '">✕</button></div>';
      }).join("") : '<div class="none">None yet. Turn on Live mode and tap + Contact.</div>') + "</div>" +
      (lq.length ? '<button data-act="export">Download live contacts <span class="val">ADIF</span></button>' +
        '<button data-act="clearlive">Clear live contacts <span class="val">' + lq.length + "</span></button>" : "") +
      (ops.length > 1 ? '<hr><div class="head">Contacts from</div><div class="ops">' + ops.map(function (o) {
        return '<button class="chip' + (o === prefs.op ? " on" : "") + '" data-op="' + o + '" aria-pressed="' + (o === prefs.op) + '">' + o + "</button>";
      }).join("") + "</div>" : "");
  }
  function toggleMenu(open) {
    var m = $("#menu");
    if (open == null) open = m.hidden;
    if (open) drawMenu();
    m.hidden = !open;
    $("#menuBtn").setAttribute("aria-expanded", open ? "true" : "false");
  }
  $("#menuBtn").addEventListener("click", function (e) { e.stopPropagation(); toggleMenu(); });
  document.addEventListener("click", function (e) { if (!$("#menu").hidden && !e.target.closest("#menu") && !e.target.closest("#menuBtn")) toggleMenu(false); });
  $("#menu").addEventListener("click", function (e) {
    var b = e.target.closest("button");
    if (!b) return;
    var act = b.dataset.act;
    if (b.dataset.op) { toggleMenu(false); setOp(b.dataset.op); return; }
    if (b.dataset.del) {
      if (!confirm("Remove this live contact?")) return;
      live.qsos = live.qsos.filter(function (q) { return q.id !== b.dataset.del; });
      saveLive(); render(); drawMenu(); return;
    }
    if (act === "export") { exportLive(); return; }
    if (act === "live") setLive(!live.on);
    else if (act === "showlog") { prefs.showLog = !prefs.showLog; savePrefs(); render(); }
    else if (act === "sound") { prefs.sound = !prefs.sound; savePrefs(); if (prefs.sound) ding(); }
    else if (act === "home") { toggleMenu(false); flyHome(); return; }
    else if (act === "refresh") { toggleMenu(false); refresh(true); return; }
    else if (act === "clearlive") {
      if (!confirm("Remove all " + myLive().length + " live contacts from this device? Your uploaded log is not affected.")) return;
      live.qsos = live.qsos.filter(function (q) { return !mine(q); }); saveLive(); render();
    }
    drawMenu();
  });
  // Live contacts as an ADIF file, to keep or import into Wavelog (the master log).
  function exportLive() {
    function f(name, v) { v = v == null ? "" : String(v); if (!v) return ""; return "<" + name + ":" + new TextEncoder().encode(v).length + ">" + v + " "; }
    var MODES = { FT4: ["MFSK", "FT4"], FreeDV: ["DIGITALVOICE", "FREEDV"], JS8: ["MFSK", "JS8"] };
    var body = myLive().map(function (q) {
      var mm = MODES[q.m] || [q.m, ""];
      return f("CALL", q.c) + f("QSO_DATE", q.t.slice(0, 10).replace(/-/g, "")) + f("TIME_ON", q.t.slice(11, 19).replace(/:/g, "")) +
        f("BAND", q.b) + f("MODE", mm[0]) + f("SUBMODE", mm[1]) + f("GRIDSQUARE", q.g) + f("STATE", q.st) + f("DXCC", q.d) +
        f("MY_GRIDSQUARE", q.mg) + f("STATION_CALLSIGN", prefs.op) + "<EOR>";
    }).join("\n");
    var text = "K1KFX Globe live contacts\n<ADIF_VER:5>3.1.5 <PROGRAMID:16>K1KFX Globe live <EOH>\n" + body + "\n";
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
    a.download = prefs.op.toLowerCase() + "-live-" + new Date().toISOString().slice(0, 10) + ".adi";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 3000);
  }
  // Where we are: the live spot, else where the newest contact was made (whatever day is shown).
  function flyHome() {
    var p = live.on && live.me ? [live.me.lat, live.me.lon] : (hist[hist.length - 1] || {}).ml;
    if (p) world.pointOfView({ lat: p[0] - 4, lng: p[1] + 25, altitude: wholeAlt() }, 1500);
  }

  // ── live mode ──
  function setLive(on) {
    live.on = on; saveLive();
    $("#liveBtn").classList.toggle("on", on);
    $("#liveBtn").setAttribute("aria-pressed", on ? "true" : "false");
    $("#livebar").hidden = !on;
    applyView();
    drawWhere();
    if (on) {
      if (meStale()) useGps(true);
      else flyHome();
      if (!wide()) $("#panel").classList.add("closed");
    }
    render();
  }
  $("#liveBtn").addEventListener("click", function () { setLive(!live.on); });

  // Where we are is only trusted for 6 hours: next weekend's park is somewhere else.
  function meStale() { return !live.me || Date.now() - (live.me.at || 0) > 6 * 3600e3; }
  function drawWhere() {
    $("#whereBtn").textContent = live.me ? "📍 " + live.me.label : "📍 Where are you?";
  }
  function setMe(lat, lon, label) {
    live.me = { lat: Math.round(lat * 1000) / 1000, lon: Math.round(lon * 1000) / 1000, grid: G.latLonToGrid(lat, lon, 6), label: label, at: Date.now() };
    saveLive(); drawWhere(); render();
    world.pointOfView({ lat: lat - 4, lng: lon + 25, altitude: wholeAlt() }, 1500);
  }
  var gpsSeq = 0; // a late GPS answer must not replace a place typed in meanwhile
  function useGps(quiet) {
    var msg = $("#whereMsg"), ticket = ++gpsSeq;
    if (!navigator.geolocation) { if (!quiet) msg.textContent = "This device can't share its location. Type a grid or park instead."; else openWhere(); return; }
    msg.textContent = "Asking the GPS…";
    navigator.geolocation.getCurrentPosition(function (pos) {
      if (ticket !== gpsSeq) return;
      var la = pos.coords.latitude, lo = pos.coords.longitude;
      setMe(la, lo, G.latLonToGrid(la, lo, 4) + " · GPS");
      msg.textContent = "";
      closeWhere();
    }, function () {
      if (ticket !== gpsSeq) return;
      msg.textContent = "Couldn't get GPS. Type a grid square or park number.";
      if (quiet) openWhere();
    }, { enableHighAccuracy: false, timeout: 15000, maximumAge: 10 * 60e3 });
  }
  function openWhere() { $("#whereScrim").hidden = false; $("#whereIn").value = ""; }
  function closeWhere() { $("#whereScrim").hidden = true; }
  $("#whereBtn").addEventListener("click", function () { $("#whereMsg").textContent = ""; openWhere(); });
  $("#whereCancel").addEventListener("click", function () { gpsSeq++; closeWhere(); });
  $("#gpsBtn").addEventListener("click", function () { useGps(false); });
  $("#whereForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var v = $("#whereIn").value.trim().toUpperCase(), msg = $("#whereMsg");
    gpsSeq++;
    var ll = G.gridToLatLon(v);
    if (ll && /^[A-R]{2}\d{2}([A-X]{2})?$/.test(v)) { setMe(ll[0], ll[1], v); closeWhere(); return; }
    if (/^[A-Z0-9]{1,4}-\d{4,5}$/.test(v)) {
      msg.textContent = "Looking up " + v + "…";
      parkLocation(v).then(function (p) {
        if (!p) { msg.textContent = "Couldn't find park " + v + "."; return; }
        setMe(p.lat, p.lon, v + (p.name ? " · " + p.name : ""));
        closeWhere();
      }, function () { msg.textContent = "Couldn't reach the POTA site. Try a grid square instead."; });
      return;
    }
    msg.textContent = "Type a grid like EN10 or a park like US-13629.";
  });
  function timeoutFetch(url, ms) {
    var ctl = new AbortController(), t = setTimeout(function () { ctl.abort(); }, ms || 6000);
    return fetch(url, { signal: ctl.signal, credentials: "omit", referrerPolicy: "no-referrer" }).finally(function () { clearTimeout(t); });
  }
  function parkLocation(ref) {
    return timeoutFetch("https://api.pota.app/park/" + encodeURIComponent(ref), 8000).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      if (!j || j.latitude == null) return null;
      return { lat: +j.latitude, lon: +j.longitude, name: j.name || "" };
    });
  }

  // ── add a contact ──
  // Places whose stations are in the FCC database (callook.info).
  var US_FCC = { 291: 1, 6: 1, 110: 1, 202: 1, 9: 1, 103: 1, 123: 1, 166: 1, 182: 1, 285: 1, 297: 1, 515: 1 };
  var ADD_BANDS = ["160m", "80m", "60m", "40m", "30m", "20m", "17m", "15m", "12m", "10m"];
  // The form asks only for the callsign: band and mode are the last ones used (20m SSB at first),
  // just for the line's colour and the ADIF download.
  var addBand = ADD_BANDS.indexOf(prefs.lastBand) >= 0 ? prefs.lastBand : "20m", addMode = prefs.lastMode || "SSB";
  var addSeq = 0; // each lookup's ticket; Cancel or a new lookup makes older ones stale
  $("#addBtn").addEventListener("click", function () {
    audio(); // start sound inside the tap, or iPhones and iPads stay silent
    if (!live.me) { openWhere(); $("#whereMsg").textContent = "First, where are you?"; return; }
    $("#callIn").value = ""; $("#addMsg").textContent = "";
    $("#addGo").disabled = false;
    $("#addScrim").hidden = false;
    setTimeout(function () { $("#callIn").focus(); }, 50);
  });
  $("#addCancel").addEventListener("click", function () { addSeq++; $("#addScrim").hidden = true; });
  $("#addForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var parts = $("#callIn").value.toUpperCase().trim().split(/\s+/), msg = $("#addMsg");
    var call = (parts[0] || "").replace(/[^A-Z0-9/]/g, ""), seaGrid = G.grid6(parts[1] || "");
    if (!/^[A-Z0-9/]{3,15}$/.test(call) || !/\d/.test(call)) { msg.textContent = "That doesn't look like a callsign. It needs letters and a number."; return; }
    if (busy) endDrama();
    audio();
    $("#addGo").disabled = true;
    msg.className = "msg ok"; msg.textContent = "Finding " + call + " on the map…";
    var ticket = ++addSeq;
    // At sea or in the air: a lookup finds their home, so only a grid they give us will do.
    var found;
    if (G.atSea(call)) {
      var sll = seaGrid && G.gridToLatLon(seaGrid);
      if (!sll) { msg.className = "msg"; msg.textContent = "They're at sea or in the air. Ask for their grid and type it after the call, like " + call + " FK49."; $("#addGo").disabled = false; return; }
      found = Promise.resolve({ lat: sll[0], lon: sll[1], grid: seaGrid, how: "grid" });
    } else found = findStation(call, "");
    found.then(function (loc) {
      if (ticket !== addSeq) return; // cancelled while looking
      msg.className = "msg";
      if (!loc) { msg.textContent = "Couldn't work out where " + call + " is. Check the callsign and try again."; $("#addGo").disabled = false; return; }
      var q = {
        id: "L" + Date.now().toString(36), live: true, op: prefs.op, c: call, t: new Date().toISOString().slice(0, 19) + "Z", b: addBand, m: addMode,
        la: loc.lat, lo: loc.lon, g: loc.grid || undefined, q: loc.how, st: loc.st || undefined, d: loc.dxcc || undefined, co: loc.country || undefined,
        usa: loc.dxcc ? G.isUSA(loc.dxcc) : false, ml: [live.me.lat, live.me.lon], mg: live.me.grid ? live.me.grid.slice(0, 4) : undefined
      };
      q.km = Math.round(G.distKm(q.ml, [q.la, q.lo]));
      var badges = badgesFor(q);
      live.qsos.push(q); saveLive();
      $("#addScrim").hidden = true;
      drama(q, badges);
    }).catch(function () {
      if (ticket !== addSeq) return;
      msg.className = "msg"; msg.textContent = "Something went wrong. Try again?"; $("#addGo").disabled = false;
    });
  });

  // Where is this station? QRZ (if signed in on this device) → callook (US) → chosen state → callsign prefix.
  function findStation(call, chosenState) {
    var where = G.locationPart(call) || call;
    var ent = G.prefixLookup(call);
    function fromGrid(grid, how, extra) {
      var g = G.grid6(grid), ll = g && G.grid4(g) !== "JJ00" && G.gridToLatLon(g); // JJ00 = 0°,0°: no real position
      if (!ll) return null;
      return Object.assign({ lat: ll[0], lon: ll[1], grid: g, how: how, dxcc: ent && ent.dxcc, country: ent && ent.name }, extra || {});
    }
    // W1AW/7WY says its own state; a lookup would find W1AW's home in Connecticut.
    var here = G.portableState && G.portableState(call), hs = here && G.stateCentre(here, 291);
    if (hs) return Promise.resolve({ lat: hs.lat, lon: hs.lon, how: "state", st: here, dxcc: 291, country: "United States" });
    // A known Antarctic base: its own grid, not McMurdo (and not Germany for DP1POL).
    if (G.baseGrid && G.baseGrid(where)) return Promise.resolve(fromGrid(G.baseGrid(where), "grid"));
    var qrzP = Promise.resolve(null), callookP = Promise.resolve(null);
    if (window.K1Qrz && K1Qrz.available()) {
      qrzP = Promise.resolve().then(function () {
        return K1Qrz.locate(where, 5000).then(function (r) {
          if (!r) return null;
          var grid = r.grid || (r.lat != null ? G.latLonToGrid(r.lat, r.lon, 6) : "");
          var e2 = r.dxcc && G.entityByDxcc(r.dxcc);
          return fromGrid(grid, "qrz", { dxcc: r.dxcc || (ent && ent.dxcc), country: (e2 && e2.name) || r.country || (ent && ent.name), st: r.state || undefined });
        }).catch(function () { return null; });
      });
    }
    if ((ent ? US_FCC[ent.dxcc] : /^[AKNW]/.test(where)) && where.indexOf("/") < 0) {
      callookP = Promise.resolve().then(function () {
        return timeoutFetch("https://callook.info/" + encodeURIComponent(where) + "/json", 5000).then(function (r) { return r.json(); }).then(function (j) {
          if (!j || j.status !== "VALID" || !j.location) return null;
          var g = j.location.gridsquare || (j.location.latitude ? G.latLonToGrid(+j.location.latitude, +j.location.longitude, 6) : "");
          var st = /,\s*([A-Z]{2})\s+\d{5}/.exec((j.address && j.address.line2) || "");
          if (st && (!G.STATES[st[1]] || G.CA_PROV[st[1]])) st = null;
          var dx = st ? (st[1] === "AK" ? 6 : st[1] === "HI" ? 110 : 291) : (ent && ent.dxcc) || 291;
          var e3 = G.entityByDxcc(dx);
          return fromGrid(g, "callook", { dxcc: dx, country: e3 ? e3.name : "United States", st: st ? st[1] : undefined });
        }).catch(function () { return null; });
      });
    }
    // QRZ first, else callook, but never more than 7 seconds in all: then the fallbacks below.
    var steps = qrzP.then(function (hit) { return hit || callookP; });
    var deadline = new Promise(function (r) { setTimeout(function () { r(null); }, 7000); });
    var picked = /^dx:(\d+)$/.exec(chosenState || "");
    var pickedEnt = picked && G.entityByDxcc(+picked[1]);
    if (picked) chosenState = "";
    return Promise.race([steps, deadline]).then(function (hit) {
      if (hit) { if (chosenState && !hit.st) hit.st = chosenState; return hit; }
      if (pickedEnt) return { lat: pickedEnt.lat, lon: pickedEnt.lon, how: "dxcc", dxcc: pickedEnt.dxcc, country: pickedEnt.name };
      if (chosenState) {
        var dx = G.CA_PROV[chosenState] ? 1 : chosenState === "AK" ? 6 : chosenState === "HI" ? 110 : 291;
        var s = G.stateCentre(chosenState, dx);
        if (s) return { lat: s.lat, lon: s.lon, how: "state", st: chosenState, dxcc: dx, country: (G.entityByDxcc(dx) || {}).name || "United States" };
      }
      if (ent) return { lat: ent.lat, lon: ent.lon, how: "prefix", dxcc: ent.dxcc, country: ent.name };
      return null;
    });
  }

  function badgesFor(q) {
    var all = hist.concat(myLive());
    var dayStart = since("today");
    var today = all.filter(function (x) { return Date.parse(x.t) >= dayStart; });
    var b = [];
    var key = q.co || "";
    if (key && !all.some(function (x) { return x.co === key; })) b.push(["🌍 First ever " + key + "!", ""]);
    else if (key && !lower48(q) && !today.some(function (x) { return x.co === key; })) b.push(["🌍 New country today!", "blue"]);
    if (q.usa && q.st && G.STATES[q.st] && q.st !== "DC" && !today.some(function (x) { return x.usa && x.st === q.st; })) b.push(["⭐ New state today: " + G.STATES[q.st][2], "green"]);
    var prevFar = today.reduce(function (m, x) { return x.km != null && x.km > m ? x.km : m; }, 0);
    if (today.length && q.km > prevFar) b.push(["🏆 Farthest today!", ""]);
    return b;
  }

  // ── the drama ──
  var busy = false;
  function slerpMid(a, b) {
    var r = Math.PI / 180;
    function v(p) { return [Math.cos(p[0] * r) * Math.cos(p[1] * r), Math.cos(p[0] * r) * Math.sin(p[1] * r), Math.sin(p[0] * r)]; }
    var A = v(a), B = v(b), m = [A[0] + B[0], A[1] + B[1], A[2] + B[2]], n = Math.hypot(m[0], m[1], m[2]) || 1;
    return { lat: Math.asin(m[2] / n) / r, lng: Math.atan2(m[1], m[0]) / r };
  }
  function drama(q, badges) {
    busy = true;
    hideCard(); toggleMenu(false);
    controls.autoRotate = false;
    // make sure the new contact isn't hidden by a filter
    if (prefs.bandsOff.indexOf(q.b) >= 0) prefs.bandsOff.splice(prefs.bandsOff.indexOf(q.b), 1);
    if (prefs.modesOff.indexOf(q.m) >= 0) prefs.modesOff.splice(prefs.modesOff.indexOf(q.m), 1);
    if (lower48(q)) prefs.usa = true; else prefs.dx = true;
    if (!passes(q)) setTime("today");
    savePrefs();
    var at = spot(q);
    var mid = slerpMid(q.ml, at);
    var alt = spanAlt(q.km / 6371);
    world.pointOfView({ lat: mid.lat, lng: mid.lng, altitude: alt }, 1500);
    whoosh(1.6);
    var c = bandColor(q.b);
    setTimeout(function () {
      dramaArcs = [
        { sLat: q.ml[0], sLng: q.ml[1], eLat: at[0], eLng: at[1], color: ["#ffffff", c], dl: 0.45, dg: 0.55, di: 1, at: 1100, stroke: 0.9 },
        { sLat: q.ml[0], sLng: q.ml[1], eLat: at[0], eLng: at[1], color: [rgba(HOT, 0.9), rgba(c, 0.9)], dl: 1, dg: 0, di: 0, at: 0, stroke: 0.35 }
      ];
      dramaRings = [{ lat: q.ml[0], lng: q.ml[1], color: "#ffffff", r: 5, speed: 5, period: 500, a: 1 }];
      render();
    }, 500);
    setTimeout(function () {
      dramaRings = [{ lat: at[0], lng: at[1], color: c, r: 9, speed: 7, period: 380, a: 1 }, { lat: at[0], lng: at[1], color: "#ffffff", r: 5, speed: 4, period: 700, a: 1 }];
      render();
      ding(badges.length);
      showDrama(q, badges);
    }, 1700);
  }
  function showDrama(q, badges) {
    var d = $("#drama"), dist = q.km / G.KM_PER_MI;
    $("#dWho").innerHTML = esc(q.c) + "<small>" + esc(placeName(q)) + "</small>";
    $("#dNum").innerHTML = '<span id="dCount">0</span><small>miles</small>';
    var mi = q.km / G.KM_PER_MI, hrs = mi / 65, pct = Math.round(mi / 24901 * 100);
    var line1 = mi >= 2500 ? "That's " + pct + "% of the way around the whole Earth! 🌍"
      : hrs >= 24 ? "That's " + (Math.round(hrs / 24 * 10) / 10) + " days of driving, non-stop! 🚗"
      : hrs >= 1 ? "That's about " + Math.round(hrs) + " hour" + (Math.round(hrs) === 1 ? "" : "s") + " of driving, non-stop! 🚗"
      : "That's about " + Math.max(1, Math.round(hrs * 60)) + " minutes of driving 🚗";
    var sec = q.km / 299792;
    var line2 = "…and your voice got there in " + (sec < 0.001 ? "less than a thousandth" : sec < 0.01 ? (Math.round(sec * 1000) + " thousandths") : (Math.round(sec * 100) + " hundredths")) + " of a second ⚡";
    $("#dCmp").innerHTML = "<div>" + esc(line1) + "</div><div>" + esc(line2) + "</div>";
    $("#dCmp").classList.remove("in");
    $("#dBadges").innerHTML = "";
    d.hidden = false;
    requestAnimationFrame(function () { d.classList.add("show"); });
    var t0 = performance.now(), dur = 1700, gen = ++dramaGen;
    (function step(now) {
      if (gen !== dramaGen) return; // dismissed early: no badges, fanfare or confetti afterwards
      var p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 3);
      var n = $("#dCount");
      if (n) n.textContent = Math.round(dist * e).toLocaleString();
      if (p < 1) { if (p > 0.1 && Math.random() < 0.35) tickSound(); requestAnimationFrame(step); }
      else {
        $("#dCmp").classList.add("in");
        badges.forEach(function (b, i) {
          setTimeout(function () {
            if (gen !== dramaGen) return;
            $("#dBadges").insertAdjacentHTML("beforeend", '<div class="badge ' + b[1] + '">' + esc(b[0]) + "</div>");
            fanfare(i);
          }, 350 + i * 450);
        });
        if (badges.some(function (b) { return /country|First/.test(b[0]); })) confetti();
      }
    })(t0);
    $("#dismiss").hidden = false;
    clearTimeout(showDrama.t);
    showDrama.t = setTimeout(endDrama, 9500 + badges.length * 600);
  }
  var dramaGen = 0;
  function endDrama() {
    dramaGen++;
    clearTimeout(showDrama.t);
    var d = $("#drama");
    d.classList.remove("show");
    d.hidden = true;
    $("#dismiss").hidden = true;
    dramaArcs = []; dramaRings = [];
    busy = false;
    render();
    clearTimeout(idleTimer);
    idleTimer = setTimeout(function () { controls.autoRotate = true; }, 20000);
  }
  $("#dismiss").addEventListener("click", endDrama);
  function confetti() {
    var colors = ["#ff4a2b", "#ffd479", "#22c7b8", "#5f86ff", "#e95aa8", "#35cf8d"];
    for (var i = 0; i < 70; i++) {
      var s = document.createElement("div");
      s.className = "confetti";
      s.style.left = Math.random() * 100 + "vw";
      s.style.background = colors[i % colors.length];
      s.style.animationDuration = 2.2 + Math.random() * 2 + "s";
      s.style.animationDelay = Math.random() * 0.6 + "s";
      s.style.transform = "rotate(" + Math.random() * 360 + "deg)";
      document.body.appendChild(s);
      setTimeout(s.remove.bind(s), 5200);
    }
  }

  // ── sounds (made in the browser, nothing to download) ──
  var ac = null;
  function audio() {
    if (!prefs.sound) return null;
    try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === "suspended") ac.resume(); } catch (e) { return null; }
    return ac;
  }
  function whoosh(sec) {
    var a = audio(); if (!a) return;
    var len = Math.floor(a.sampleRate * sec), buf = a.createBuffer(1, len, a.sampleRate), data = buf.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    var src = a.createBufferSource(); src.buffer = buf;
    var f = a.createBiquadFilter(); f.type = "bandpass"; f.Q.value = 2.5;
    f.frequency.setValueAtTime(250, a.currentTime); f.frequency.exponentialRampToValueAtTime(3200, a.currentTime + sec * 0.85);
    var g = a.createGain(); g.gain.setValueAtTime(0.0001, a.currentTime); g.gain.exponentialRampToValueAtTime(0.35, a.currentTime + sec * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + sec);
    src.connect(f); f.connect(g); g.connect(a.destination); src.start(); src.stop(a.currentTime + sec);
  }
  function tone(freq, start, dur, vol, type) {
    var a = audio(); if (!a) return;
    var o = a.createOscillator(), g = a.createGain();
    o.type = type || "sine"; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, a.currentTime + start);
    g.gain.exponentialRampToValueAtTime(vol || 0.25, a.currentTime + start + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + start + dur);
    o.connect(g); g.connect(a.destination); o.start(a.currentTime + start); o.stop(a.currentTime + start + dur + 0.05);
  }
  function ding() { tone(880, 0, 0.5, 0.25); tone(1320, 0.08, 0.7, 0.18); }
  function tickSound() { tone(1800 + Math.random() * 400, 0, 0.03, 0.04, "square"); }
  function fanfare(i) { [523, 659, 784, 1047].forEach(function (f, k) { tone(f * (1 + i * 0.12), k * 0.09, 0.35, 0.16, "triangle"); }); }

  // ── start ──
  function toast(t, ms) { var el2 = $("#toast"); el2.textContent = t; el2.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(function () { el2.hidden = true; }, ms || 3000); }
  if (!wide()) $("#panel").classList.add("closed");
  $("#liveBtn").classList.toggle("on", live.on);
  $("#liveBtn").setAttribute("aria-pressed", live.on ? "true" : "false");
  $("#livebar").hidden = !live.on;
  drawOp(); findOthers();
  applyView();
  world.pointOfView({ altitude: wholeAlt() }, 0);
  drawWhere();
  // Live contacts and filters appear at once, even while the log is still on its way.
  render();
  // LIVE left on from another day: yesterday's park is not where we are now.
  if (live.on && meStale() && !shared) useGps(true);
  // If this device's choice can't be loaded, show K1KFX rather than an empty globe.
  var first = loadLog().then(function (ok) {
    if (ok !== null || prefs.op === HOME_OP) return ok;
    prefs.op = HOME_OP; drawOp();
    return loadLog();
  });
  Promise.all([first, Promise.race([landReady, new Promise(function (r) { setTimeout(r, 2500); })])]).then(function () {
    render();
    if (live.on && live.me && !shared) flyHome();
    else if (hist.length) { var last = (shared && shown[shown.length - 1]) || hist[hist.length - 1]; if (last.ml) world.pointOfView({ lat: last.ml[0] - 6, lng: last.ml[1] + 32, altitude: wholeAlt() }, 2000); }
    if (!hist.length && !live.qsos.length) toast(meta ? "No log uploaded yet. Turn on LIVE to add contacts." : "Couldn't load the log right now. Live mode still works.", 5000);
  });
  // Fetch the log again. "loud" is the menu button: it always says what happened.
  function refresh(loud) {
    if (busy) { if (loud) toast("One moment, still showing the last contact."); return; }
    var before = hist.length;
    if (loud) toast("Checking for new contacts…", 8000);
    loadLog().then(function (changed) {
      if (changed) render();
      if (!loud && !changed) return;
      if (changed === null) { toast("Couldn't reach the site. Showing what's already here.", 4000); return; }
      var n = hist.length - before;
      toast(changed ? (n > 0 ? n + " new contact" + (n === 1 ? "" : "s") + "!" : "Log updated.") : "Up to date (" + hist.length + " contacts).", 3500);
    });
  }
  // Pick up a new upload when the app comes back, and every 10 minutes while it stays open.
  document.addEventListener("visibilitychange", function () { if (!document.hidden) refresh(false); });
  setInterval(function () { if (!document.hidden) refresh(false); }, 10 * 60e3);

  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
    navigator.serviceWorker.register("sw.js").catch(function () {});
  }
})();
