/* K1KFX Propagation — the modeled path one radio signal took through the ionosphere.
   The physics runs ahead of time (hops.py on the home server); this page only reads the
   small JSON files in paths/ and draws them. Version 1: one path per contact, a height
   slider that opens stretched and slides down to true scale, and the story in plain words. */
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); };
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }

  var RE = 6371;               // Earth's radius, km
  var MAX_STRETCH = 3;         // the height slider opens here (3 times) and slides down to true scale
  var OPEN_STRETCH = MAX_STRETCH;
  // Same band colours as the Globe (globe/app.js BAND_COLOR), so a band looks the same in both.
  var BAND_COLOR = {
    "160m": "#8b7bff", "80m": "#5f86ff", "60m": "#2fa3e6", "40m": "#22c7b8", "30m": "#35cf8d", "20m": "#e3b62e",
    "17m": "#e8913a", "15m": "#f0566a", "12m": "#e95aa8", "10m": "#b26bff"
  };
  // Mode badges: lime, pale and neutral shades, because the bands already use the rest of the wheel.
  var MODE_COLOR = {
    FT8: "#c8ea4e", FT4: "#f1f4fa", SSB: "#ffc8b0", FreeDV: "#bdf3e0", JS8: "#9ba8bd", MFSK: "#d8a9b4", CW: "#d3c19c"
  };
  // A dip between two bends that stays this close to the ground is a near miss ("skimmed past");
  // higher than this it simply stayed up in the sky between bends.
  var NEAR_MISS_KM = 30;
  function nearMiss(e) { return e.kind === "skimmed past" && e.height_km <= NEAR_MISS_KM; }
  var C = { sea: "#3a9bff", land: "#b07a46", skim: "#ffd23f", bend: "#ffd23f", end: "#ff4a2b" };
  function rgba(hex, a) {
    var n = parseInt(hex.slice(1), 16);
    return "rgba(" + (n >> 16) + "," + ((n >> 8) & 255) + "," + (n & 255) + "," + a + ")";
  }
  function fmt(n) { return Math.round(n).toLocaleString("en-US"); }

  // ── the globe (same look as /globe/) ──
  var el = $("#globe");
  if (typeof window.Globe === "undefined") {
    var none = $("#empty");
    none.hidden = false;
    none.textContent = "The globe needs an internet connection the first time it opens on a device. Connect once, and after that it works on a weak hotspot too.";
    return;
  }
  var world;
  // No spin-in, and start just east of DC (not globe.gl's 0°,0° off Africa) while the first path loads.
  try { world = Globe({ animateIn: false })(el); } catch (e) { world = new Globe(el, { animateIn: false }); }
  world.pointOfView({ lat: 37, lng: -70, altitude: 2.1 }, 0);
  var IMG = "https://cdn.jsdelivr.net/npm/three-globe@2.45.7/example/img/";
  world
    .globeImageUrl(IMG + "earth-night.jpg")
    .bumpImageUrl(IMG + "earth-topology.png")
    .backgroundImageUrl(IMG + "night-sky.png")
    .showAtmosphere(true).atmosphereColor("#4f8dff").atmosphereAltitude(0.15)
    .width(window.innerWidth).height(window.innerHeight);
  try {
    var mat0 = world.globeMaterial();
    mat0.emissive && mat0.emissive.setHex(0x0b1d3a);
    mat0.emissiveIntensity = 0.9;
    mat0.shininess = 6;
  } catch (e) {}
  try { world.renderer().setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); } catch (e) {}
  var controls = world.controls();
  controls.autoRotate = false;
  controls.enableDamping = true;

  // ── daylight for the moment of the contact (copied from the Globe's shader). The sun's
  // position comes from the path file, so the grey line is where it was when the signal flew.
  var DAY_URL = IMG + "earth-blue-marble.jpg";
  var sunU = { value: [1, 0, 0] }, dayU = { value: null }, mixU = { value: 0 };
  var sunLL = null;
  function sunVec() {
    if (!sunLL) return [1, 0, 0];
    var p = world.getCoords(sunLL.lat, sunLL.lng, 0), r = Math.hypot(p.x, p.y, p.z) || 1;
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
        var tex = new mat.map.constructor(img);
        tex.colorSpace = mat.map.colorSpace;
        tex.anisotropy = mat.map.anisotropy;
        tex.needsUpdate = true;
        dayU.value = tex;
        sunU.value = sunVec();
        mat.onBeforeCompile = function (sh) {
          sh.uniforms.dayMap = dayU; sh.uniforms.sunDir = sunU; sh.uniforms.dayMix = mixU;
          sh.fragmentShader = "uniform sampler2D dayMap;\nuniform vec3 sunDir;\nuniform float dayMix;\n" +
            sh.fragmentShader.replace("#include <map_fragment>", [
              "#include <map_fragment>",
              "vec3 sunV = normalize((viewMatrix * vec4(sunDir, 0.0)).xyz);",
              "float cz = dot(normalize(vNormal), sunV);",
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
      })
      .catch(function () {});
  }
  world.onGlobeReady(function () { setTimeout(startDaylight, 400); });

  // ── great-circle helper: where a point "km along the path" sits ──
  function vec(lat, lng) {
    var a = lat * Math.PI / 180, o = lng * Math.PI / 180;
    return [Math.cos(a) * Math.cos(o), Math.cos(a) * Math.sin(o), Math.sin(a)];
  }
  function ll(v) {
    var r = Math.hypot(v[0], v[1], v[2]);
    return { lat: Math.asin(v[2] / r) * 180 / Math.PI, lng: Math.atan2(v[1], v[0]) * 180 / Math.PI };
  }
  function gcAt(from, to, km) {
    var a = vec(from.lat, from.lng), b = vec(to.lat, to.lng);
    var dot = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    var w = [b[0] - a[0] * dot, b[1] - a[1] * dot, b[2] - a[2] * dot], wn = Math.hypot(w[0], w[1], w[2]) || 1;
    var t = km / RE, c = Math.cos(t), s = Math.sin(t);
    return ll([a[0] * c + w[0] / wn * s, a[1] * c + w[1] / wn * s, a[2] * c + w[2] / wn * s]);
  }

  // ── sky layers: where the signal bent back says which layer did it. The same colours are used
  // for the little "force field" at each bend, its ripple and the key in the panel. ──
  var LAYERS = {
    D: { name: "D layer", c: "#ff5a4f", h: "60–90 km", what: "daytime only · absorbs signals, no bending" },
    E: { name: "E layer", c: "#7cff6b", h: "90–150 km", what: "bends signals back down" },
    F1: { name: "F1 layer", c: "#39c8ff", h: "150–220 km", what: "daytime only · bends signals back down" },
    F2: { name: "F2 layer", c: "#ff6bd8", h: "220–400 km", what: "day and night · bends signals back down" }
  };
  function layerOf(e) {
    if (e.height_km < 150) return "E";
    if (e.height_km < 220 && e.sunlit) return "F1";
    return "F2";
  }
  var reduceMotion = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  // A colour pushed toward the night-sky background by t (0 = full colour, 1 = background).
  // Solid, not see-through, so the many short pieces of a path never stack into beads.
  function dim(hex, t) {
    var n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    return "rgb(" + Math.round(r + (4 - r) * t) + "," + Math.round(g + (6 - g) * t) + "," + Math.round(b + (12 - b) * t) + ")";
  }

  // ── layers: the path, its pulse, the markers ──
  var stretch = OPEN_STRETCH;
  function alt(hKm) { return hKm / RE * stretch; }
  // The pulse moves at one steady speed and is one length on every path (a short path is
  // crossed quickly, a long one slowly), instead of taking the same time for any distance.
  var PULSE_KM_S = 2300, PULSE_KM = 500;
  var PULSE_MS = 6000, PULSE_LEN = 0.035; // set for each path in drawGlobe
  world
    .pathsData([])
    .pathPoints("pts")
    .pathPointLat(function (p) { return p[0]; })
    .pathPointLng(function (p) { return p[1]; })
    .pathPointAlt(function (p) { return alt(p[2]); })
    .pathColor("color")
    .pathStroke("stroke")
    .pathDashLength("dl").pathDashGap("dg").pathDashInitialGap("di").pathDashAnimateTime("at")
    .pathResolution(1)
    .pathTransitionDuration(0);
  world
    .htmlElementsData([])
    .htmlLat("lat").htmlLng("lng")
    .htmlAltitude(function (d) { return alt(d.h) + 0.004; })
    .htmlElement(function (d) { return d.el; })
    .htmlTransitionDuration(0);
  // Labels on the far side of the globe are hidden (and can't be tapped).
  if (typeof world.htmlElementVisibilityModifier === "function") {
    world.htmlElementVisibilityModifier(function (el, on) { el.style.visibility = on ? "visible" : "hidden"; });
  }
  // Rings: a beacon is added for a moment each time the pulse bends off a sky layer or touches
  // the sea or land (and removed again), so it sits at that height.
  world
    .ringsData([])
    .ringLat("lat").ringLng("lng")
    .ringAltitude(function (d) { return d.h ? alt(d.h) : 0.0015; })
    .ringColor(function (d) { var c = d.c || C.end, a = d.a || 0.9; return function (t) { return rgba(c, Math.pow(Math.max(0, 1 - t), 0.6) * a); }; })
    .ringMaxRadius(function (d) { return d.r || 3.2; })
    .ringPropagationSpeed(function (d) { return d.s || 2.2; })
    .ringRepeatPeriod(function (d) { return d.p || 1400; });

  world
    .polygonsData([])
    .polygonGeoJsonGeometry("geo")
    .polygonAltitude(function (d) { return alt(d.h); })
    .polygonCapColor("color")
    .polygonCapMaterial(function (d) { return d.mat || null; })
    .polygonSideColor(function () { return "rgba(0,0,0,0)"; })
    .polygonStrokeColor(function () { return false; })
    .polygonCapCurvatureResolution(2)
    .polygonsTransitionDuration(0);
  var DISK_DEG = 3.6; // outer radius of a layer disk, in degrees of arc (about 400 km)
  function disk(lat, lng, rDeg) {
    var ring = [];
    for (var k = 0; k <= 48; k++) {
      var p = travel({ lat: lat, lng: lng }, k * 7.5, rDeg); // compass order (clockwise seen from above): the globe fills the inside
      ring.push([p.lng, p.lat]);
    }
    return { type: "Polygon", coordinates: [ring] };
  }
  // One disk per sky bounce, glowing in the layer's colour at the centre and fading to clear at
  // the edge. (It used to be three see-through plates stacked a hair apart; the graphics card
  // couldn't tell which was in front, so they shimmered while the globe turned.) The fade is a
  // small shader on a material made from the globe's own material class (globe.gl keeps
  // three.js private). It writes no depth and sits a touch behind in depth, so it can't fight
  // the line or the bounce beacons. Without the shader it falls back to one plain soft disk.
  function glowMaterial(lat, lng, color) {
    var M;
    try { M = world.globeMaterial().constructor; } catch (e) {}
    if (!M) return null;
    var n = parseInt(color.slice(1), 16), p = world.getCoords(lat, lng, 0), r = Math.hypot(p.x, p.y, p.z) || 1;
    var u = {
      glowCol: { value: [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255] },
      glowDir: { value: [p.x / r, p.y / r, p.z / r] },
      glowRad: { value: DISK_DEG * D2R }
    };
    var m = new M({ transparent: true, depthWrite: false, side: 2, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 4 });
    m.onBeforeCompile = function (sh) {
      sh.uniforms.glowCol = u.glowCol; sh.uniforms.glowDir = u.glowDir; sh.uniforms.glowRad = u.glowRad;
      sh.vertexShader = "varying vec3 vGlowPos;\nvoid main() {\n  vec4 w = modelMatrix * vec4(position, 1.0);\n  vGlowPos = w.xyz;\n  gl_Position = projectionMatrix * viewMatrix * w;\n}";
      sh.fragmentShader = "uniform vec3 glowCol;\nuniform vec3 glowDir;\nuniform float glowRad;\nvarying vec3 vGlowPos;\nvoid main() {\n" +
        "  float d = clamp(length(normalize(vGlowPos) - glowDir) / glowRad, 0.0, 1.0);\n" +
        "  gl_FragColor = vec4(glowCol, mix(0.8, 0.32, smoothstep(0.0, 1.0, d)) * (1.0 - smoothstep(0.86, 1.0, d)));\n}";
    };
    m.customProgramCacheKey = function () { return "k1kfx-glow"; };
    return m;
  }
  var glowMats = [];
  function layerDisks(lat, lng, h, color) {
    var mat = glowMaterial(lat, lng, color);
    return [{ geo: disk(lat, lng, DISK_DEG), h: h, color: rgba(color, 0.3), mat: mat }];
  }

  function mk(cls, inner) {
    var d = document.createElement("div");
    d.className = "mk " + cls;
    d.innerHTML = inner;
    return d;
  }

  // One box: how many times it bounced off the sky, the land and the sea.
  function bouncedOff(b) {
    var land = 0, sea = 0;
    b.events.forEach(function (e) { if (e.kind === "touched down") { if (e.over === "sea") sea++; else land++; } });
    function n(label, v, c) { return '<div class="n"><span style="color:' + c + '">' + label + "</span><b>" + v + "</b></div>"; }
    return '<div class="tile bounced"><div class="k">Bounced off</div><div class="row">' +
      n("Sky", b.sky_bounces, "#fff") + n("Land", land, C.land) + n("Sea", sea, C.sea) + "</div></div>";
  }
  // What it lost, one row per cause, said as what each one "ate" and how much was left after it
  // (they stack: each takes its share of what is left). Land soaks up far more than the sea.
  function lossRows(b, L, allDark, toName) {
    var land = { db: 0, n: 0 }, sea = { db: 0, n: 0 };
    (b.hop_list || []).forEach(function (h) {
      var g = h.lands_on === "land" ? land : h.lands_on === "sea" ? sea : null;
      if (g) { g.db += h.ground_db || 0; g.n++; }
    });
    var left = 1, first = true, rows = "";
    function share(e) {
      if (e >= 0.97) return "almost all";
      if (e >= 0.85) return "most";
      if (e >= 0.72) return "three quarters";
      if (e >= 0.6) return "two thirds";
      if (e >= 0.4) return "half";
      if (e >= 0.29) return "a third";
      if (e >= 0.2) return "a quarter";
      return "a bit";
    }
    function leftSay(f) {
      if (f >= 0.1) return Math.round(f * 20) * 5 + "% left";
      if (f >= 0.01) return Math.round(f * 100) + "% left";
      return "under 1%";
    }
    // One line per cause: what was left (the number), then what took it.
    function row(num, what, small) {
      return "<div><b>" + num + "</b><span>" + what + (small ? "<small>" + small + "</small>" : "") + "</span></div>";
    }
    function step(db, who, verb) {
      var e = 1 - Math.pow(10, -db / 10);
      left *= 1 - e;
      var said = e < 0.1 ? "barely touched it" : verb + " " + (first ? Math.round(e * 20) * 5 + "%" : share(e));
      if (e >= 0.1) first = false;
      rows += row(leftSay(left), who + " " + said);
    }
    if (L.d_layer < 0.5) rows += row("100% left", allDark ? "No D layer at night" : "The D layer barely touched it");
    else step(L.d_layer, "The D layer", "soaked up");
    if (land.n) step(land.db, land.n > 1 ? land.n + " land bounces" : "A land bounce", "took");
    if (sea.n) step(sea.db, sea.n > 1 ? sea.n + " sea bounces" : "A sea bounce", "took");
    rows += row("almost 0%", "Spreading out took the rest", "it thinned out over " + fmt(b.path_km) + " km, like ripples in a pond");
    // The punchline: turn the trillions back into watts.
    var total = (L.d_layer || 0) + land.db + sea.db + L.spreading;
    return rows + "</div>" + '<div class="arrived">If we sent 100 watts, about <b>' + tinyWatts(100 * Math.pow(10, -total / 10)) +
      " watts</b> reached " + esc(theFor(toName)) + ", and the radio still heard it.</div>";
  }
  // 1.9e-14 -> "0.00000000000002" (one digit that counts, every zero written out).
  function tinyWatts(w) {
    if (w >= 0.1) return w.toFixed(1);
    var z = Math.ceil(-Math.log10(w)), d = Math.round(w * Math.pow(10, z));
    if (d >= 10) { z -= 1; d = Math.round(d / 10); }
    return "0." + new Array(z).join("0") + d;
  }
  function plural(n, one, many) { return n + " " + (n === 1 ? one : many); }
  function where(place, prefix) { return place ? prefix + esc(place) : ""; }
  function placeName(full) { return String(full || "").replace(/\s*\([A-R]{2}\d{2}[a-x]{0,2}\)\s*$/i, ""); }
  // "Killdeer Lake US-13629" → "Killdeer Lake": the park number means nothing to a kid.
  function kidPlace(name) { return String(name || "").replace(/\s+[A-Z0-9]{1,4}-\d{1,6}$/, ""); }
  function bandWords(b) { return String(b || "").replace("m", " m"); }
  function timeAt(utc, tz) {
    try { return new Date(utc).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: tz }); } catch (e) { return ""; }
  }
  // The far end's clock: its real time zone when the path file has one, otherwise sun time
  // from its longitude.
  function farTime(c) {
    if (c.to.tz) { var t = timeAt(c.utc, c.to.tz); if (t) return t; }
    var d = new Date(new Date(c.utc).getTime() + Math.round(c.to.lng / 15) * 3600e3);
    return d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "UTC" });
  }
  function sunMark(kind) { return kind === "sunset" ? "☾ sun set" : "☀ sun up"; }

  var cur = null, story = [];
  // Island groups and a few countries read with "the" in a sentence ("Arrived in the Azores").
  function theFor(n) { return /^(Azores|Bahamas|Philippines|Netherlands|Canary Islands|Falkland Islands|Solomon Islands|Cook Islands|Marshall Islands|Faroe Islands|Maldives|Seychelles|United States|United Kingdom|Dominican Republic|Czech Republic)$/.test(n) ? "the " + n : n; }
  // The trip, one short line per step (same wording on every path).
  function buildStory(j) {
    var c = j.contact, b = j.best, to = c.to;
    var home = kidPlace(c.from.name).split(",")[0];
    var list = [{ km: 0, cls: "end", t: "Left " + esc(home) + " at " + b.elev_deg + "° above the horizon" }];
    b.events.forEach(function (e) {
      var o = { km: e.km }, over = e.place ? " over " + esc(e.place) : "";
      if (e.kind === "bent back") {
        var L = LAYERS[layerOf(e)];
        o.cls = "bend"; o.c = L.c;
        o.t = "Bent thru the " + L.name + over;
      } else if (e.kind === "touched down") {
        var sea = e.over === "sea";
        o.cls = "touch"; o.c = sea ? C.sea : C.land;
        o.t = sea ? "Bounced off " + (e.place ? esc(e.place) : "the sea") : "Bounced off land" + (e.place ? " in " + esc(e.place) : "");
      } else if (e.kind === "skimmed past") {
        o.cls = "skim"; o.c = C.skim;
        o.t = nearMiss(e) ? "Skimmed past, " + fmt(e.height_km) + " km above " + (e.place ? esc(e.place) : "the " + e.over) : "Stayed up high" + over;
      } else return;
      list.push(o);
    });
    (j.sun_changes || []).forEach(function (sc) {
      var night = sc.kind === "sunset";
      list.push({ km: sc.km, cls: night ? "sun" : "sunup", t: "Crossed into " + (night ? "night" : "daylight") + (sc.place ? " over " + esc(sc.place) : "") });
    });
    var secs = b.path_km / 299792;
    list.push({ km: c.ground_km, cls: "end", t: "Arrived in " + esc(theFor(placeName(to.name))) + " " + fmt(c.ground_km) + " km away, in 1/" + Math.round(1 / secs) + " of a second" });
    list.sort(function (a, b) { return a.km - b.km; });
    return list;
  }

  // The contact picker sits above the fold, so it shows even when the story is folded on a tablet.
  function drawPicker() {
    var picks = index.length > 1 ? '<select class="pick" id="pick" aria-label="Pick a contact (or tap a station on the globe)">' + index.map(function (p) {
      return '<option value="' + esc(p.file) + '"' + (p.file === curFile ? " selected" : "") + ">" +
        esc((p.continent && p.continent !== placeName(p.to) ? p.continent + ": " : "") + placeName(p.to) + (p.mystery ? " · mystery" : "")) + "</option>";
    }).join("") + "</select>" : "";
    $("#pickBox").innerHTML = picks;
    $("#pickBox").hidden = !picks;
  }

  var CREDIT = '<div class="src">Sky model: <a href="https://github.com/victoriyaforsythe/PyIRI" target="_blank" rel="noopener">PyIRI</a> (U.S. Naval Research Laboratory) · ' +
    'Land: <a href="https://www.naturalearthdata.com/" target="_blank" rel="noopener">Natural Earth</a></div>';

  function drawPanel(j) {
    var c = j.contact, b = j.best;
    var color = BAND_COLOR[c.band] || "#ffd23f";
    var day = new Date(c.utc).toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric", timeZone: "America/Chicago" }); // the Nebraska date, now that the UTC time is gone
    var place = esc(theFor(placeName(c.to.name)));
    // Three short lines: who, when, and how far and fast (a mystery has no angle or time to show).
    var head =
      '<div class="sec">' +
      '<div class="call">' + esc(c.call) + '<span class="band" style="background:' + color + '">' + esc(bandWords(c.band)) + "</span>" +
      '<span class="band" style="background:' + (MODE_COLOR[c.mode] || "#c9d1e0") + '">' + esc(c.mode) + "</span><small>" + day + "</small></div>" +
      '<div class="facts">' +
      "<div>" + timeAt(c.utc, "America/Chicago") + " in NE · " + farTime(c) + " in " + place + "</div>" +
      '<div class="speed">' + (b ? "Left at " + b.elev_deg + "° · " : "") + fmt(c.ground_km * 0.621371) + " miles" +
      (b ? " · 1/" + Math.round(299792 / b.path_km) + " of a second" : "") + "</div>" +
      "</div>";
    if (j.mystery) {
      $("#panelBody").innerHTML = head + "</div>" + mysteryHtml(j) + CREDIT;
      $("#panelSummary").textContent = c.call + " · a mystery";
      return;
    }
    var L = b.loss_db;
    var allDark = (b.hop_list || []).every(function (h) { return !h.sun_up && !h.sun_down; });
    // The key: only the layers this path met, lowest first.
    var met = {};
    b.events.forEach(function (e) { if (e.kind === "bent back") met[layerOf(e)] = true; });
    if (L.d_layer >= 0.5) met.D = true;
    var key = ["D", "E", "F1", "F2"].filter(function (k) { return met[k]; }).map(function (k) {
      var x = LAYERS[k];
      return '<li style="--c:' + x.c + '"><b>' + x.name + "</b> " + x.h + "<small>" + x.what + "</small></li>";
    }).join("");
    var html = head +
      bouncedOff(b) + "</div>" +
      '<div class="sec"><div class="lbl">The sky layers it met</div><ul class="layers">' + key + "</ul>" +
      "</div>" +

      '<div class="sec"><div class="lbl">What it lost on the way</div>' +
      '<div class="loss">' +
      lossRows(b, L, allDark, placeName(c.to.name)) + "</div>" +
      // Step by step: closed, at the very end, for reading aloud and screen readers (the globe shows it all).
      '<details class="sec steps"><summary>Step by step</summary><ol class="story">' + story.map(function (s) {
        return '<li class="' + s.cls + '" style="--c:' + (s.c || "#fff") + '">' + s.t + (s.s ? "<small>" + s.s + "</small>" : "") + "</li>";
      }).join("") + "</ol></details>" + CREDIT;
    $("#panelBody").innerHTML = html;
    $("#panelSummary").textContent = c.call + " · " + plural(b.sky_bounces, "hop", "hops");
  }

  // ── a contact the model can't explain: show the rays that set off toward it ──
  function fanGroups(j) {
    var g = { space: [], early: [], glide: [] };
    (j.fan || []).forEach(function (r) {
      if (r.escaped) g.space.push(r);
      else if (r.lands_km == null) g.glide.push(r);
      else g.early.push(r);
    });
    return g;
  }
  function mysteryHtml(j) {
    var c = j.contact, g = fanGroups(j), place = esc(placeName(c.to.name));
    var degs = function (list) { return list.map(function (r) { return r.elev_deg + "°"; }).join(", "); };
    var lands = g.early.map(function (r) { return r.lands_km; });
    var items = [];
    if (g.space.length) items.push('<li class="skim" style="--c:#ff7a5c">Some rays punched through the sky and were lost in space<small>aimed at ' + degs(g.space) + "</small></li>");
    if (g.early.length) items.push('<li class="touch" style="--c:' + C.land + '">Some came back down too soon<small>' + fmt(Math.min.apply(null, lands)) + " to " + fmt(Math.max.apply(null, lands)) + " km out, far short of " + place + "</small></li>");
    if (g.glide.length) items.push('<li class="bend" style="--c:' + C.bend + '">Some glided along high up and never came down<small>aimed at ' + degs(g.glide) + "</small></li>");
    // The "why" is written by hand for each mystery (contacts/<call>.json); this is the fallback.
    var why = j.why ? esc(j.why) : "The model uses a typical sky for that month. The real sky that day must have been different somewhere along the way. That's the difference between a model and a real contact.";
    return '<div class="sec"><div class="mystery"><b>A mystery!</b>The model couldn\'t find any way for our signal to reach ' + place +
      ". But " + esc(c.call) + " really did hear us.</div></div>" +
      '<div class="sec"><div class="lbl">What the model shows</div><ol class="story">' + items.join("") + "</ol></div>" +
      '<div class="sec"><div class="lbl">Why?</div><div class="why-text">' + why + "</div></div>";
  }

  // ── markers: the two ends of this contact, plus every other modeled station to tap ──
  function endMarks(c) {
    return [
      { lat: c.from.lat, lng: c.from.lng, h: 0, el: mk("end", '<div class="tri"></div><div class="t">K1KFX<small>' + esc(kidPlace(c.from.name)) + "</small></div>") },
      { lat: c.to.lat, lng: c.to.lng, h: 0, el: mk("end", '<div class="tri"></div><div class="t">' + esc(c.call) + "<small>" + esc(placeName(c.to.name)) + "</small></div>") }
    ];
  }
  function stationMarks() {
    return index.filter(function (p) { return p.file !== curFile && typeof p.lat === "number" && typeof p.lng === "number"; }).map(function (p) {
      var d = mk("station", '<div class="pin" style="--c:' + (BAND_COLOR[p.band] || "#ffd23f") + '"></div><div class="t">' + esc(p.call) + "<small>" + esc(placeName(p.to)) + "</small></div>");
      d.setAttribute("role", "button");
      d.tabIndex = 0;
      d.setAttribute("aria-label", "Show the path to " + p.call + " in " + placeName(p.to));
      d.addEventListener("click", function (ev) { ev.stopPropagation(); show(p.file); });
      d.addEventListener("keydown", function (ev) { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); show(p.file); } });
      return { lat: p.lat, lng: p.lng, h: 0, el: d };
    });
  }
  // The two ends no longer pulse: the only animations are the bounces themselves.
  function endRings() { return []; }
  function sunMarks(j) {
    var c = j.contact;
    return (j.sun_changes || []).map(function (sc) {
      var p = gcAt(c.from, c.to, sc.km);
      return { lat: p.lat, lng: p.lng, h: 0, el: mk("sunset" + (sc.kind === "sunset" ? "" : " up"), '<div class="t">' + sunMark(sc.kind) + "</div>") };
    });
  }

  function drawMystery(j) {
    var c = j.contact, color = BAND_COLOR[c.band] || "#ffd23f", g = fanGroups(j);
    anim = null;
    var ground = [];
    for (var km = 0; km <= c.ground_km; km += 100) { var p = gcAt(c.from, c.to, km); ground.push([p.lat, p.lng, 1]); }
    ground.push([c.to.lat, c.to.lng, 1]);
    var paths = [{ pts: ground, color: "rgba(255,255,255,0.55)", stroke: 1.5, dl: 0.01, dg: 0.012, di: 0, at: 0 }];
    // Rays that escape are cut 600 km up: far enough to see they are leaving, short enough to stay on screen.
    (j.fan || []).forEach(function (r) {
      if (r.escaped && !r._cut) { var k = r.path.findIndex(function (p) { return p[2] > 600; }); if (k > 0) r.path = r.path.slice(0, k + 1); r._cut = true; }
    });
    // Every ray carries its pulse at the same speed, so short rays finish first and wait;
    // the longest ray takes FAN_MS, and they all set off together again once it is done.
    var FAN_MS = 6000, FAN_PULSE = 0.08, FAN_REST = 0.1;
    var lens = (j.fan || []).map(function (r) { return len3d(r.path); });
    var Lmax = Math.max.apply(null, lens.concat([1e-6]));
    (j.fan || []).forEach(function (r, i) {
      var col = r.escaped ? "rgba(255,122,92,0.9)" : rgba(color, 0.85);
      paths.push({ pts: r.path, color: col, stroke: 2, dl: 1, dg: 0, di: 0, at: 0 });
      if (!reduceMotion) {
        var Li = Math.max(lens[i], 1e-6), at = FAN_MS * Li / Lmax;
        var cycle = FAN_MS * (1 + FAN_PULSE + FAN_REST) / at, dl = FAN_PULSE * Lmax / Li;
        paths.push({ pts: r.path, color: ["rgba(255,255,255,0)", "rgba(255,255,255,0.9)"], stroke: 4, dl: dl, dg: cycle - dl, di: 0, at: at });
      }
    });
    world.pathsData(paths);
    var marks = endMarks(c);
    function endOf(r) { return r.path[r.path.length - 1]; }
    if (g.space.length) {
      var top = g.space.reduce(function (a, r) { return endOf(r)[2] > endOf(a)[2] ? r : a; });
      var e1 = endOf(top);
      marks.push({ lat: e1[0], lng: e1[1], h: e1[2], el: mk("bend", '<div class="t" style="color:#ffb4a3">lost in space</div>') });
    }
    if (g.early.length) {
      var far = g.early.reduce(function (a, r) { return r.lands_km > a.lands_km ? r : a; });
      var e2 = endOf(far);
      marks.push({ lat: e2[0], lng: e2[1], h: 0, el: mk("touch", '<div class="dot" style="background:' + C.land + '"></div><div class="t" style="color:#e0b088">came down too soon</div>') });
    }
    g.glide.forEach(function (r) {
      var e3 = endOf(r);
      marks.push({ lat: e3[0], lng: e3[1], h: e3[2], el: mk("bend", '<div class="t">never came down</div><div class="tick"></div>') });
    });
    var q = gcAt(c.from, c.to, c.ground_km * 0.62);
    marks.push({ lat: q.lat, lng: q.lng, h: 0, el: mk("sunset", '<div class="t" style="color:#fff">? no path found ?</div>') });
    world.htmlElementsData(marks.concat(sunMarks(j), stationMarks()));
    world.polygonsData([]);
    world.ringsData(endRings(c));
  }

  // ── the signal fading along the path ──
  // At every point, how many dB the signal has lost since it left: spreading out grows smoothly
  // with distance (measured from 200 km, so the first stretch doesn't swamp the rest), the D layer
  // takes its bite where the ray passes through it going up and coming down (on the sunlit
  // pass, when only one end of the hop is in daylight), and each bounce off the ground takes a
  // step. The line keeps its full band colour and only gets thinner as the signal weakens,
  // reaching its thinnest at the far station (or sooner on a path that loses more than FADE_DB).
  var FADE_DB = 40, STROKE_START = 7, STROKE_END = 1.4;
  function cumKm(pts) {
    var out = [0];
    for (var i = 1; i < pts.length; i++) out.push(out[i - 1] + hav(pts[i - 1], pts[i]));
    return out;
  }
  function lossSteps(b) {
    var steps = [];
    (b.hop_list || []).forEach(function (h) {
      var cut = (h.to_km - h.from_km) * 0.12, d = h.d_layer_db || 0;
      if (d > 0) {
        var up = h.sun_up && !h.sun_down ? 1 : (!h.sun_up && h.sun_down ? 0 : 0.5);
        if (up > 0) steps.push({ km: h.from_km + cut, db: d * up, kind: "D" });
        if (up < 1) steps.push({ km: h.to_km - cut, db: d * (1 - up), kind: "D" });
      }
      if (h.ground_db > 0) steps.push({ km: h.to_km, db: h.ground_db, kind: "ground" });
    });
    return steps.sort(function (x, y) { return x.km - y.km; });
  }
  function hav(a, b) {
    var r = Math.PI / 180, la1 = a[0] * r, la2 = b[0] * r, dl = (b[1] - a[1]) * r;
    var c = Math.sin(la1) * Math.sin(la2) + Math.cos(la1) * Math.cos(la2) * Math.cos(dl);
    return RE * Math.acos(Math.max(-1, Math.min(1, c)));
  }
  function fadeSegments(b, color, cum) {
    var steps = lossSteps(b), pts = b.path, n = pts.length, si = 0, stepDb = 0;
    var db = new Array(n), jump = new Array(n);
    for (var i = 0; i < n; i++) {
      var before = stepDb;
      while (si < steps.length && steps[si].km <= cum[i]) { stepDb += steps[si].db; si++; }
      jump[i] = stepDb - before;
      db[i] = stepDb + 20 * Math.log10(Math.max(cum[i], 200) / 200);
    }
    var scale = Math.max(FADE_DB, db[n - 1]);
    function look(x) {
      var t = Math.min(1, x / scale);
      return { stroke: STROKE_START - (STROKE_START - STROKE_END) * t, color: color };
    }
    var segs = [], piece = [pts[0]], pieceDb = db[0];
    for (var k = 1; k < n; k++) {
      piece.push(pts[k]);
      // A new piece every half dB, and always right at a bounce or a D-layer pass, so the steps
      // land where they happen (the piece before a step is drawn without it).
      if (db[k] - pieceDb >= 0.5 || jump[k] > 0 || k === n - 1) {
        var lk = look((pieceDb + db[k] - jump[k]) / 2);
        segs.push({ pts: piece, color: lk.color, stroke: lk.stroke, dl: 1, dg: 0, di: 0, at: 0 });
        piece = [pts[k]]; pieceDb = db[k];
      }
    }
    return segs;
  }

  // ── the beacons: each time the white pulse bends off a sky layer or touches the sea or land,
  // one beacon flashes there (and only there). The pulse's place is
  // read from the globe's own pulse line, so the ripple fires exactly when the pulse arrives. ──
  var anim = null;
  // Length of a path as drawn (height stretch included), in Earth radii.
  function len3d(pts) {
    var t = 0, prev = null;
    pts.forEach(function (p) {
      var v = vec(p[0], p[1]), r = 1 + alt(p[2]);
      v = [v[0] * r, v[1] * r, v[2] * r];
      if (prev) t += Math.hypot(v[0] - prev[0], v[1] - prev[1], v[2] - prev[2]);
      prev = v;
    });
    return t;
  }
  function along3d(pts) {
    var out = [0], prev = null;
    pts.forEach(function (p, i) {
      var v = vec(p[0], p[1]), r = 1 + alt(p[2]);
      v = [v[0] * r, v[1] * r, v[2] * r];
      if (prev) out.push(out[i - 1] + Math.hypot(v[0] - prev[0], v[1] - prev[1], v[2] - prev[2]));
      prev = v;
    });
    var total = out[out.length - 1] || 1;
    return out.map(function (x) { return x / total; });
  }
  function nearestIdx(cum, km) {
    var lo = 0, hi = cum.length - 1;
    while (hi - lo > 1) { var m = (lo + hi) >> 1; if (cum[m] < km) lo = m; else hi = m; }
    return km - cum[lo] < cum[hi] - km ? lo : hi;
  }
  function placeHits() {
    if (!anim) return;
    var frac = along3d(anim.pts);
    anim.hits.forEach(function (h) { h.f = frac[h.i]; });
  }
  function pulseHead() {
    var line = anim.line;
    if (line && line.material && line.material.dashSize != null) {
      var m = line.material, a = m.dashSize + m.gapSize, off = (-m.dashOffset) % a;
      if (off < 0) off += a;
      return (off / a + PULSE_LEN) % 1;
    }
    return ((performance.now() - anim.t0) / PULSE_MS + PULSE_LEN) % 1;
  }
  function findPulseLine() {
    if (!anim) return;
    var found = null;
    try {
      // globe.gl ties each data item to its 3-D object; the first pulse piece starts at the
      // path's start with no offset, so its dash phase is the whole pulse's phase.
      var g = anim.first && anim.first.__threeObjPath;
      var o = g && g.children && g.children[0];
      if (o && o.material && o.material.dashSize != null) found = o;
    } catch (e) {}
    anim.line = found;
  }
  function fire(h) {
    var r = h.kind === "touch" ? 5 : 7, sp = 6;
    [0, 220, 440].forEach(function (delay, n) {
      setTimeout(function () {
        if (!anim) return;
        var now = performance.now();
        var ring = { lat: h.lat, lng: h.lng, h: h.h, c: n === 0 ? "#ffffff" : h.c, r: r * (1 - n * 0.15), s: sp, p: 1e9, a: 1, dies: now + r / sp * 1000 + 100 };
        anim.live = anim.live.filter(function (x) { return x.dies > now; }).concat([ring]);
        world.ringsData(anim.base.concat(anim.live));
      }, delay);
    });
  }
  function tick() {
    requestAnimationFrame(tick);
    if (!anim || reduceMotion || document.hidden) return;
    var head = pulseHead(), prev = anim.last;
    anim.last = head;
    if (prev == null || Math.abs(head - prev) > 0.5 && head > prev) return;
    anim.hits.forEach(function (h) {
      if (prev <= head ? (h.f > prev && h.f <= head) : (h.f > prev || h.f <= head)) fire(h);
    });
  }
  requestAnimationFrame(tick);

  var PULSE_PIECES = 14;
  function pulsePieces(b, cum) {
    var frac = along3d(b.path), n = b.path.length, out = [];
    var total = cum[n - 1] || 1;
    for (var k = 0; k < PULSE_PIECES; k++) {
      var i0 = Math.round(k * (n - 1) / PULSE_PIECES), i1 = Math.round((k + 1) * (n - 1) / PULSE_PIECES);
      if (i1 <= i0) continue;
      var a = frac[i0], L = Math.max(1e-6, frac[i1] - a), cycle = 1 / L;
      // width follows the line underneath (by distance), a little wider so the pulse shows over it
      var t = (cum[i0] + cum[i1]) / 2 / total;
      out.push({
        pts: b.path.slice(i0, i1 + 1),
        color: ["rgba(255,255,255,0.15)", "rgba(255,255,255,1)"],
        stroke: STROKE_START + 1.5 - (STROKE_START - STROKE_END) * t,
        dl: PULSE_LEN * cycle, dg: (1 - PULSE_LEN) * cycle, di: ((1 - a) * cycle) % cycle,
        at: PULSE_MS * L, pulse: k
      });
    }
    return out;
  }

  function drawGlobe(j) {
    if (j.mystery) return drawMystery(j);
    var c = j.contact, b = j.best;
    var color = BAND_COLOR[c.band] || "#ffd23f";
    var cum = cumKm(b.path);
    var hits = [], disks = [];
    var marks = endMarks(c);
    b.events.forEach(function (e) {
      if (e.kind === "bent back") {
        var L = LAYERS[layerOf(e)];
        var el = mk("bend", '<div class="t" style="color:' + L.c + '">' + L.name + "<small>" + fmt(e.height_km) + " km up</small></div>");
        marks.push({ lat: e.lat, lng: e.lng, h: e.height_km, el: el });
        disks = disks.concat(layerDisks(e.lat, e.lng, e.height_km, L.c));
        hits.push({ i: nearestIdx(cum, e.km), lat: e.lat, lng: e.lng, h: e.height_km, c: L.c, el: el, kind: "bend" });
      } else if (e.kind === "touched down") {
        var sea = e.over === "sea";
        hits.push({ i: nearestIdx(cum, e.km), lat: e.lat, lng: e.lng, h: 0, c: sea ? C.sea : C.land, kind: "touch" });
        marks.push({ lat: e.lat, lng: e.lng, h: 0, el: mk("touch", '<div class="dot" style="background:' + (sea ? C.sea : C.land) + '"></div><div class="t" style="color:' + (sea ? "#8cc4ff" : "#e0b088") + '">' + (sea ? "touched sea" : "touched land") + "</div>") });
      } else if (e.kind === "skimmed past") {
        marks.push({ lat: e.lat, lng: e.lng, h: e.height_km, el: mk("skim", '<div class="dot" style="background:' + C.skim + '"></div><div class="t" style="color:#ffe27a">' + (nearMiss(e) ? "skimmed past" : "stayed up") + '<small>' + fmt(e.height_km) + " km up</small></div>") });
      }
    });
    // the pulse: a bright dash that runs from K1KFX to the far station, wide at the start
    PULSE_MS = Math.max(1500, b.path_km / PULSE_KM_S * 1000);
    PULSE_LEN = Math.min(0.12, PULSE_KM / b.path_km);
    var pulse = reduceMotion ? [] : pulsePieces(b, cum);
    world.pathsData(fadeSegments(b, color, cum).concat(pulse));
    world.htmlElementsData(marks.concat(sunMarks(j), stationMarks()));
    world.polygonsData(disks);
    // the glow materials of the last path are no longer drawn: free them
    glowMats.forEach(function (m) { m.dispose(); });
    glowMats = disks.map(function (d) { return d.mat; }).filter(Boolean);
    var base = endRings(c);
    world.ringsData(base);
    anim = { pts: b.path, hits: hits, base: base, live: [], line: null, first: pulse[0] || null, t0: performance.now(), last: null };
    placeHits();
    setTimeout(findPulseLine, 60);
  }

  // ── camera: from beside the path (the side nearer south) and a little above, so both ends
  // show and the hops stand up in profile against the globe's edge. Looking from the south
  // works for an east-west path like Chad; a north-south path like Chile is seen from the
  // west or east instead, or the hops would point straight at the camera. ──
  function centralAngle(a, b) {
    var u = vec(a.lat, a.lng), v = vec(b.lat, b.lng);
    return Math.acos(Math.max(-1, Math.min(1, u[0] * v[0] + u[1] * v[1] + u[2] * v[2])));
  }
  function wide() { return window.innerWidth > 820; }
  function freeRect() {
    var W = window.innerWidth, H = window.innerHeight, l = 0, t = 60, b = 76; // b: the height slider box
    var box = $("#panel").getBoundingClientRect();
    if (wide()) l = box.right + 8;
    else t = Math.max(116, box.bottom + 8); // the picker (and the folded story) sit on top
    return { x: l, y: t, w: Math.max(120, W - l), h: Math.max(120, H - t - b), W: W, H: H };
  }
  // The path rides on the far side of the globe from the camera's offset (camera south → path on
  // the upper half), so the globe's centre is pushed the other way by a fifth of the free
  // height: that is where the room is needed for the hops standing up off the edge.
  var shift = [0, 1]; // screen direction to push the globe's centre: [right, down]
  // ms: glide the globe's place on screen along with the camera, instead of snapping it there first
  // (a snap made a new pick look like a jump, then a turn).
  var offAnim = 0;
  function applyView(ms) {
    var R = freeRect(), k = R.h * (R.w / R.h < 0.8 ? 0.08 : 0.2); // tall phone: little push, or the top sits empty
    var to = [Math.round(R.x + R.w / 2 - R.W / 2 + shift[0] * k), Math.round(R.y + R.h / 2 - R.H / 2 + shift[1] * k)];
    var me = ++offAnim, from = world.globeOffset() || [0, 0];
    if (!ms || reduceMotion) return world.globeOffset(to);
    var t0 = performance.now();
    (function step(now) {
      if (me !== offAnim) return;
      var t = Math.min(1, (now - t0) / ms), e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      world.globeOffset([from[0] + (to[0] - from[0]) * e, from[1] + (to[1] - from[1]) * e]);
      if (t < 1) requestAnimationFrame(step);
    })(t0);
  }
  var D2R = Math.PI / 180;
  // Compass bearing (degrees) of the great circle at point a heading toward b.
  function bearing(a, b) {
    var p1 = a.lat * D2R, p2 = b.lat * D2R, dl = (b.lng - a.lng) * D2R;
    return Math.atan2(Math.sin(dl) * Math.cos(p2), Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl)) / D2R;
  }
  // The point reached by going d degrees of arc from a on compass bearing brg.
  function travel(a, brg, d) {
    var p1 = a.lat * D2R, l1 = a.lng * D2R, t = brg * D2R, r = d * D2R;
    var p2 = Math.asin(Math.sin(p1) * Math.cos(r) + Math.cos(p1) * Math.sin(r) * Math.cos(t));
    var l2 = l1 + Math.atan2(Math.sin(t) * Math.sin(r) * Math.cos(p1), Math.cos(r) - Math.sin(p1) * Math.sin(p2));
    return { lat: p2 / D2R, lng: ((l2 / D2R) + 540) % 360 - 180 };
  }
  var OPEN_TURN_MS = 4200;
  // On the opener the final frame also takes in Hawaii, so a first-time viewer sees there is more
  // out west to tap (the turn from DC already shows the Azores). Later picks are framed on their own.
  var lure = null;
  function overview(ms) {
    if (!cur) return;
    var c = cur.contact, mid = gcAt(c.from, c.to, c.ground_km / 2);
    var span = centralAngle(c.from, c.to) * 180 / Math.PI;
    var R = freeRect();
    // Of the two sides of the path, look from the one whose direction is nearer due south.
    var b = bearing(mid, c.to);
    if (lure && !cur.mystery) {
      // On a narrow phone the extra station counts for less, so the path stays nearer the middle.
      var lw = R.w / R.h < 0.8 ? 0.75 : 1, sum = [0, 0, 0];
      [c.from, c.to, lure].forEach(function (p, i) { var v = vec(p.lat, p.lng), w = i === 2 ? lw : 1; sum[0] += v[0] * w; sum[1] += v[1] * w; sum[2] += v[2] * w; });
      mid = ll(sum);
      span = Math.max(span, centralAngle(c.from, lure) * 180 / Math.PI, centralAngle(c.to, lure) * 180 / Math.PI);
      b = bearing(lure, c.to);
    }
    var side = [b + 90, b - 90].map(function (x) { return (x % 360 + 360) % 360; });
    var off = Math.abs(side[0] - 180) < Math.abs(side[1] - 180) ? side[0] : side[1];
    var cam = travel(mid, off, 23);
    shift = [Math.sin(off * D2R), -Math.cos(off * D2R)];
    // Room on screen along the path's direction, in screen heights: an east-west path uses the
    // width, a north-south one the height. 1.66 is a wide laptop screen with the panel open.
    var sx = Math.abs(Math.sin(b * D2R)), sy = Math.abs(Math.cos(b * D2R));
    var phone = R.w / R.h < 0.8;
    // On a tall phone the simple sum overstates the room for a slanted path; measure it properly there.
    var along = phone ? Math.hypot(sx * R.w, sy * R.h) / R.h : (sx * R.w + sy * R.h) / R.h;
    // A phone held upright has much less room than this suggests, so it backs off a bit more.
    var narrow = Math.max(1, 1.66 / along);
    var dur = ms == null ? 1600 : ms;
    applyView(dur);
    world.pointOfView({ lat: cam.lat, lng: cam.lng, altitude: (0.75 + span / 95) * narrow * (cur.mystery ? 1.2 : 1) }, dur);
  }
  // A resize keeps the view; turning a tablet (portrait ↔ landscape) frames the path again.
  var portrait = window.innerHeight > window.innerWidth, resizeT = null;
  window.addEventListener("resize", function () {
    world.width(window.innerWidth).height(window.innerHeight);
    applyView();
    clearTimeout(resizeT);
    resizeT = setTimeout(function () {
      var p = window.innerHeight > window.innerWidth;
      if (p !== portrait) { portrait = p; overview(600); }
    }, 300);
  });

  // ── the height slider ──
  var stretchIn = $("#stretchIn");
  stretchIn.max = MAX_STRETCH;
  stretchIn.value = OPEN_STRETCH;
  var pending = false;
  function sayStretch() {
    stretchIn.setAttribute("aria-valuetext", stretch <= 1 ? "true scale" : "height stretched " + stretch + " times");
  }
  function redraw() {
    pending = false;
    if (cur && cur.mystery && !reduceMotion) drawMystery(cur); // ray lengths change with the stretch; keep one shared speed
    world.pathPointAlt(function (p) { return alt(p[2]); });
    world.htmlAltitude(function (d) { return alt(d.h) + 0.004; });
    world.ringAltitude(function (d) { return d.h ? alt(d.h) : 0.0015; });
    world.polygonAltitude(function (d) { return alt(d.h); });
    placeHits();
    if (anim) { anim.last = null; setTimeout(findPulseLine, 60); }
  }
  stretchIn.addEventListener("input", function () {
    stretch = +stretchIn.value;
    sayStretch();
    if (!pending) { pending = true; requestAnimationFrame(redraw); }
  });

  // ── panel and menu ──
  var toggle = $("#panelToggle");
  function setFold(closed) {
    $("#panel").classList.toggle("closed", closed);
    toggle.setAttribute("aria-expanded", String(!closed));
  }
  toggle.addEventListener("click", function () { setFold(!$("#panel").classList.contains("closed")); setTimeout(applyView, 0); });
  setFold(!wide());
  $("#pickBox").addEventListener("change", function (ev) {
    if (ev.target.id === "pick" && ev.target.value !== curFile) show(ev.target.value);
  });
  var menu = $("#menu"), menuBtn = $("#menuBtn");
  function setMenu(open) { menu.hidden = !open; menuBtn.setAttribute("aria-expanded", String(open)); }
  menuBtn.addEventListener("click", function (ev) { ev.stopPropagation(); setMenu(menu.hidden); });
  document.addEventListener("click", function (ev) { if (!menu.hidden && !menu.contains(ev.target)) setMenu(false); });
  document.addEventListener("keydown", function (ev) { if (ev.key === "Escape" && !menu.hidden) { setMenu(false); menuBtn.focus(); } });

  // ── data ──
  var index = [], curFile = null, asked = 0, shown = false;
  function oops(msg) { var e = $("#empty"); e.hidden = false; e.textContent = msg; }
  // plain: the opener the page picked itself, so the address stays plain /propagation/ (a bookmark
  // or home-screen icon then always opens the tool, not one contact).
  // Building a new path's 3-D shapes stalls the page for a moment. A camera move started before
  // that would be half over when the screen next updates (a jump, then a slow finish), so moves
  // wait until the new path has been drawn.
  function afterDraw(fn) { requestAnimationFrame(function () { requestAnimationFrame(function () { requestAnimationFrame(fn); }); }); }
  function show(file, plain) {
    var me = ++asked;
    return fetch("paths/" + encodeURIComponent(file))
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (j) {
        if (me !== asked) return; // a newer pick is on its way: let it win
        var was = { cur: cur, file: curFile, story: story };
        try {
          cur = j; curFile = file;
          story = j.mystery ? [] : buildStory(j);
          drawPicker(); drawPanel(j); drawGlobe(j);
        } catch (err) {
          // Put the last good path back, and say the file is the problem (not the connection).
          cur = was.cur; curFile = was.file; story = was.story;
          if (cur) { try { drawPanel(cur); drawGlobe(cur); } catch (e2) {} }
          var bad = new Error("draw"); bad.draw = true; throw bad;
        }
        $("#empty").hidden = true;
        sunLL = j.sun; sunU.value = sunVec();
        $("#stretch").hidden = false;
        sayStretch();
        // The first view appears in place; the globe used to start at 0°,0° (off Africa) and swing over.
        var hi = index.filter(function (p) { return p.call === "WH6HID" && p.lat != null; })[0];
        lure = plain && hi && hi.file !== file ? { lat: hi.lat, lng: hi.lng } : null;
        if (!shown && plain && !reduceMotion) {
          // The opener starts just east of Washington, DC (the Azores in view out east), then turns
          // slowly to frame Costa Rica: a gentle, more 3-D way in.
          world.pointOfView({ lat: 37, lng: -70, altitude: 2.1 }, 0);
          afterDraw(function () { if (me === asked) overview(OPEN_TURN_MS); });
        } else if (!shown) overview(0);
        else afterDraw(function () { if (me === asked) overview(); });
        shown = true;
        try { history.replaceState(null, "", plain ? location.pathname : "?c=" + encodeURIComponent(file.replace(/\.json$/, ""))); } catch (e) {}
      })
      .catch(function (err) {
        if (me !== asked) return;
        drawPicker(); // shows the last good contact again, so the failed one can be picked again
        oops(err && err.draw ? "That path's file has a problem, so it can't be drawn. Pick another one." : "That path didn't load. Check the connection and try again.");
      });
  }
  fetch("paths/index.json", { cache: "no-store" })
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (j) {
      index = (j.paths || []).filter(function (p) { return p && p.file; });
      if (!index.length) { $("#panel").hidden = true; return oops("No paths worked out yet."); }
      var want = new URLSearchParams(location.search).get("c");
      // With no contact in the link, open on Costa Rica: one clean bounce, close to home, before the long ones.
      var asked4 = index.filter(function (p) { return want && p.file === want + ".json"; })[0];
      var hit = asked4 || index.filter(function (p) { return p.call === "TI3IEY"; })[0] || index[0];
      drawPicker();
      applyView();
      return show(hit.file, !asked4);
    })
    .catch(function () { oops("The list of paths didn't load. Check the connection and try again."); });

  if ("serviceWorker" in navigator && location.protocol === "https:") {
    window.addEventListener("load", function () { navigator.serviceWorker.register("sw.js").catch(function () {}); });
  }
})();
