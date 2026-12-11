/* K1KFX Propagation — the modeled path one radio signal took through the ionosphere.
   The physics runs ahead of time (hops.py on the home server); this page only reads the
   small JSON files in paths/ and draws them. Version 1: one path per contact, a height
   slider that opens stretched and slides down to true scale, and the story in plain words. */
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); };
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }

  var RE = 6371;               // Earth's radius, km
  var MAX_STRETCH = 4;         // the height slider opens here ("Height stretched 4 times") and slides down to true scale
  var OPEN_STRETCH = MAX_STRETCH;
  // Same band colours as the Globe (globe/app.js BAND_COLOR), so a band looks the same in both.
  var BAND_COLOR = {
    "160m": "#8b7bff", "80m": "#5f86ff", "60m": "#2fa3e6", "40m": "#22c7b8", "30m": "#35cf8d", "20m": "#e3b62e",
    "17m": "#e8913a", "15m": "#f0566a", "12m": "#e95aa8", "10m": "#b26bff"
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
  try { world = Globe({ animateIn: true })(el); } catch (e) { world = new Globe(el, { animateIn: true }); }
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

  // ── layers: the path, its pulse, the markers ──
  var stretch = OPEN_STRETCH;
  function alt(hKm) { return hKm / RE * stretch; }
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
  world
    .ringsData([])
    .ringLat("lat").ringLng("lng")
    .ringColor(function () { return function (t) { return "rgba(255,74,43," + Math.max(0, 1 - t) * 0.9 + ")"; }; })
    .ringMaxRadius(3.2).ringPropagationSpeed(2.2).ringRepeatPeriod(1400);

  function mk(cls, inner) {
    var d = document.createElement("div");
    d.className = "mk " + cls;
    d.innerHTML = inner;
    return d;
  }

  // ── the story in plain words ──
  function bigWords(n) {
    var units = [[1e12, "trillion"], [1e9, "billion"], [1e6, "million"], [1e3, "thousand"]];
    for (var i = 0; i < units.length; i++) if (n >= units[i][0]) return fmt(n / units[i][0]) + " " + units[i][1];
    return fmt(n);
  }
  // A loss in dB, said the way a kid can picture it.
  function leftWords(db) {
    var f = Math.pow(10, -db / 10);
    if (f > 0.9) return "almost nothing lost";
    if (f >= 0.1) return "about " + (Math.round(f * 20) * 5) + "% was left";
    if (f >= 0.01) return "about " + Math.round(f * 100) + "% was left";
    return "only 1 part in " + bigWords(1 / f) + " was left";
  }
  function where(place, prefix) { return place ? prefix + esc(place) : ""; }
  function placeName(full) { return String(full || "").replace(/\s*\([A-R]{2}\d{2}[a-x]{0,2}\)\s*$/i, ""); }
  function timeAt(utc, tz) {
    try { return new Date(utc).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: tz }); } catch (e) { return ""; }
  }
  // The far end's clock from its longitude (sun time, to the hour): no time-zone data needed.
  function farTime(utc, lng) {
    var d = new Date(new Date(utc).getTime() + Math.round(lng / 15) * 3600e3);
    return d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "UTC" });
  }

  var cur = null, story = [];
  function buildStory(j) {
    var c = j.contact, b = j.best, from = c.from, to = c.to;
    var list = [{ km: 0, cls: "end", lat: from.lat, lng: from.lng, h: 0, t: "Left K1KFX at " + esc(from.name), s: "aimed " + b.elev_deg + "° above the horizon" }];
    b.events.forEach(function (e) {
      var o = { km: e.km, lat: e.lat, lng: e.lng, h: e.height_km };
      if (e.kind === "bent back") {
        o.cls = "bend"; o.c = C.bend;
        o.t = "The sky bent it back down, " + fmt(e.height_km) + " km up";
        o.s = [where(e.place, "over "), e.sunlit ? "sun up" : "after dark"].filter(Boolean).join(" · ");
      } else if (e.kind === "touched down") {
        var sea = e.over === "sea";
        o.cls = "touch"; o.c = sea ? C.sea : C.land; o.h = 0;
        o.t = sea ? "Bounced off the sea" : "Bounced off the ground";
        o.s = e.place ? (sea ? esc(e.place) : "in " + esc(e.place)) : (sea ? "touched sea" : "touched land");
      } else if (e.kind === "skimmed past") {
        o.cls = "skim"; o.c = C.skim;
        if (nearMiss(e)) {
          o.t = "Skimmed past, only " + fmt(e.height_km) + " km above " + (e.place ? esc(e.place) : e.over);
          o.s = "came close to the ground but didn't touch";
        } else {
          o.t = "Stayed up high, " + fmt(e.height_km) + " km above " + (e.place ? esc(e.place) : e.over);
          o.s = "it never came down to the ground here";
        }
      } else return;
      list.push(o);
    });
    (j.sun_changes || []).forEach(function (sc) {
      var p = gcAt(from, to, sc.km);
      list.push({ km: sc.km, cls: "sun", lat: p.lat, lng: p.lng, h: 0,
        t: sc.kind === "sunset" ? "The sun had set past here" : "The sun was up past here",
        s: sc.kind === "sunset" ? fmt(sc.km) + " km out · in the dark the D layer is gone" : fmt(sc.km) + " km out · in daylight the D layer wakes up" });
    });
    var secs = b.path_km / 299792;
    list.push({ km: c.ground_km, cls: "end", lat: to.lat, lng: to.lng, h: 0, t: "Arrived at " + esc(c.call) + " in " + esc(placeName(to.name)),
      s: fmt(c.ground_km) + " km away, in about 1/" + Math.round(1 / secs) + " of a second" });
    list.sort(function (a, b) { return a.km - b.km; });
    return list;
  }

  function drawPanel(j) {
    var c = j.contact, b = j.best;
    var color = BAND_COLOR[c.band] || "#ffd23f";
    var day = new Date(c.utc).toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
    var utc = new Date(c.utc).toISOString().slice(11, 16);
    // One example per continent, in the order the index lists them.
    var picks = index.length > 1 ? '<label class="lbl" for="pick">Pick a contact</label><select class="pick" id="pick">' + index.map(function (p) {
      return '<option value="' + esc(p.file) + '"' + (p.file === curFile ? " selected" : "") + ">" +
        esc((p.continent ? p.continent + ": " : "") + placeName(p.to) + " · " + p.call + " · " + p.band.replace("m", " m") + (p.mystery ? " · mystery" : "")) + "</option>";
    }).join("") + "</select>" : "";
    // The picker sits above the fold, so it shows even when the story is folded on a tablet.
    $("#pickBox").innerHTML = picks;
    $("#pickBox").hidden = !picks;
    var head =
      '<div class="sec">' +
      '<div class="call">' + esc(c.call) + "<small>" + esc(placeName(c.to.name)) + "</small></div>" +
      '<div class="facts">' +
      '<div><span class="band" style="background:' + color + '">' + esc(c.band.replace("m", " m")) + "</span>" + esc(c.mode) + " · " + c.freq_mhz.toFixed(3) + " MHz</div>" +
      "<div>" + day + " · " + timeAt(c.utc, "America/Chicago") + " in Nebraska <span style=\"color:var(--dim)\">(" + utc + " UTC)</span></div>" +
      "<div>" + farTime(c.utc, c.to.lng) + " in " + esc(placeName(c.to.name)) + " · " + fmt(c.ground_km) + " km (" + fmt(c.ground_km * 0.621371) + " miles)</div>" +
      "</div>";
    var credit = '<div class="src">Sky model: <a href="https://github.com/victoriyaforsythe/PyIRI" target="_blank" rel="noopener">NASA PyIRI</a> · ' +
      'Land: <a href="https://www.naturalearthdata.com/" target="_blank" rel="noopener">Natural Earth</a></div>';
    if (j.mystery) {
      $("#panelBody").innerHTML = head + "</div>" + mysteryHtml(j) + credit;
      $("#panelSummary").textContent = c.call + " · a mystery";
      return;
    }
    var L = b.loss_db;
    var touches = b.events.filter(function (e) { return e.kind === "touched down"; }).length;
    var skims = b.events.filter(nearMiss).length;
    var html = head +
      '<div class="big">' +
      '<div class="tile"><div class="v">' + b.sky_bounces + '</div><div class="k">times the sky bent it back</div></div>' +
      '<div class="tile"><div class="v">' + touches + '</div><div class="k">times it bounced off the ground' + (skims ? ", and " + skims + " near miss" : "") + "</div></div>" +
      "</div></div>" +
      '<div class="sec"><div class="lbl">The trip</div><ol class="story">' + story.map(function (s) {
        return '<li class="' + s.cls + '" style="--c:' + (s.c || "#fff") + '">' + s.t + (s.s ? "<small>" + s.s + "</small>" : "") + "</li>";
      }).join("") + "</ol></div>" +
      '<div class="sec"><div class="lbl">What it lost on the way</div><div class="loss">' +
      (L.d_layer < 0.5
        ? "<div><b>0 dB</b><span>The D layer was gone<small>it was dark the whole way, and the D layer only forms in daylight</small></span></div>"
        : "<div><b>" + L.d_layer + ' dB</b><span>The D layer ate it<small>a low daytime layer that soaks up signals: ' + leftWords(L.d_layer) + "</small></span></div>") +
      "<div><b>" + L.ground + ' dB</b><span>Bouncing off the ground<small>' + leftWords(L.ground) + "</small></span></div>" +
      "<div><b>" + Math.round(L.spreading) + ' dB</b><span>Spreading out<small>over ' + fmt(b.path_km) + " km of travel, " + leftWords(L.spreading) + "</small></span></div>" +
      "</div></div>" + credit;
    $("#panelBody").innerHTML = html;
    $("#panelSummary").textContent = c.call + " · " + b.sky_bounces + " bends";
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
    var sunset = (j.sun_changes || []).filter(function (x) { return x.kind === "sunset"; })[0];
    var items = [];
    if (g.space.length) items.push('<li class="skim" style="--c:#ff7a5c">Some rays punched through the sky and were lost in space<small>aimed at ' + degs(g.space) + "</small></li>");
    if (g.early.length) items.push('<li class="touch" style="--c:' + C.land + '">Some came back down too soon<small>' + fmt(Math.min.apply(null, lands)) + " to " + fmt(Math.max.apply(null, lands)) + " km out, far short of " + place + "</small></li>");
    if (g.glide.length) items.push('<li class="bend" style="--c:' + C.bend + '">Some glided along high up and never came down<small>aimed at ' + degs(g.glide) + "</small></li>");
    return '<div class="sec"><div class="mystery"><b>A mystery!</b>The model couldn\'t find any way for our signal to reach ' + place +
      ". But " + esc(c.call) + " really did hear us.</div></div>" +
      '<div class="sec"><div class="lbl">What the model shows</div><ol class="story">' + items.join("") + "</ol></div>" +
      '<div class="sec"><div class="lbl">Why?</div><div class="why-text">' +
      (sunset ? "The sun had set " + fmt(sunset.km) + " km out, so most of the path was in the dark. " : "") +
      "In the model, the dark winter sky in the far north was too thin to bend " + esc(c.band.replace("m", " m")) + " back down. " +
      "The real sky that evening must have had more electrons somewhere than the model's typical-month sky. Maybe the northern lights, maybe a dense patch. " +
      "That's the difference between a model and a measurement.</div></div>";
  }
  function drawMystery(j) {
    var c = j.contact, color = BAND_COLOR[c.band] || "#ffd23f", g = fanGroups(j);
    var ground = [];
    for (var km = 0; km <= c.ground_km; km += 100) { var p = gcAt(c.from, c.to, km); ground.push([p.lat, p.lng, 1]); }
    ground.push([c.to.lat, c.to.lng, 1]);
    var paths = [{ pts: ground, color: "rgba(255,255,255,0.55)", stroke: 1.5, dl: 0.01, dg: 0.012, di: 0, at: 0 }];
    // Rays that escape are cut 600 km up: far enough to see they are leaving, short enough to stay on screen.
    (j.fan || []).forEach(function (r) {
      if (r.escaped && !r._cut) { var k = r.path.findIndex(function (p) { return p[2] > 600; }); if (k > 0) r.path = r.path.slice(0, k + 1); r._cut = true; }
    });
    (j.fan || []).forEach(function (r) {
      var col = r.escaped ? "rgba(255,122,92,0.9)" : rgba(color, 0.85);
      paths.push({ pts: r.path, color: col, stroke: 2, dl: 1, dg: 0, di: 0, at: 0 });
      paths.push({ pts: r.path, color: ["rgba(255,255,255,0)", "rgba(255,255,255,0.9)"], stroke: 4, dl: 0.08, dg: 0.92, di: 0, at: 4000 });
    });
    world.pathsData(paths);
    var marks = [];
    marks.push({ lat: c.from.lat, lng: c.from.lng, h: 0, el: mk("end", '<div class="tri"></div><div class="t">K1KFX<small>' + esc(c.from.name) + "</small></div>") });
    marks.push({ lat: c.to.lat, lng: c.to.lng, h: 0, el: mk("end", '<div class="tri"></div><div class="t">' + esc(c.call) + "<small>" + esc(placeName(c.to.name)) + "</small></div>") });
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
    (j.sun_changes || []).forEach(function (sc) {
      var p = gcAt(c.from, c.to, sc.km);
      marks.push({ lat: p.lat, lng: p.lng, h: 0, el: mk("sunset", '<div class="t">☾ ' + (sc.kind === "sunset" ? "sun set" : "sun up") + "</div>") });
    });
    marks.push({ lat: gcAt(c.from, c.to, c.ground_km * 0.62).lat, lng: gcAt(c.from, c.to, c.ground_km * 0.62).lng, h: 0, el: mk("sunset", '<div class="t" style="color:#fff">? no path found ?</div>') });
    world.htmlElementsData(marks);
    world.ringsData([{ lat: c.from.lat, lng: c.from.lng }, { lat: c.to.lat, lng: c.to.lng }]);
  }

  function drawGlobe(j) {
    if (j.mystery) return drawMystery(j);
    var c = j.contact, b = j.best;
    var color = BAND_COLOR[c.band] || "#ffd23f";
    world.pathsData([
      { pts: b.path, color: rgba(color, 0.95), stroke: 3, dl: 1, dg: 0, di: 0, at: 0 },
      // the pulse: a short bright dash that runs from K1KFX to the far station
      { pts: b.path, color: ["rgba(255,255,255,0)", "rgba(255,255,255,1)"], stroke: 6, dl: 0.035, dg: 0.965, di: 0, at: 6000 }
    ]);
    var marks = [];
    marks.push({ lat: c.from.lat, lng: c.from.lng, h: 0, el: mk("end", '<div class="tri"></div><div class="t">K1KFX<small>' + esc(c.from.name) + "</small></div>") });
    marks.push({ lat: c.to.lat, lng: c.to.lng, h: 0, el: mk("end", '<div class="tri"></div><div class="t">' + esc(c.call) + "<small>" + esc(placeName(c.to.name)) + "</small></div>") });
    b.events.forEach(function (e) {
      if (e.kind === "bent back") {
        marks.push({ lat: e.lat, lng: e.lng, h: e.height_km, el: mk("bend", '<div class="t">bent back<small>' + fmt(e.height_km) + " km up</small></div><div class=\"tick\"></div>") });
      } else if (e.kind === "touched down") {
        var sea = e.over === "sea";
        marks.push({ lat: e.lat, lng: e.lng, h: 0, el: mk("touch", '<div class="dot" style="background:' + (sea ? C.sea : C.land) + '"></div><div class="t" style="color:' + (sea ? "#8cc4ff" : "#e0b088") + '">' + (sea ? "touched sea" : "touched land") + "</div>") });
      } else if (e.kind === "skimmed past") {
        marks.push({ lat: e.lat, lng: e.lng, h: e.height_km, el: mk("skim", '<div class="dot" style="background:' + C.skim + '"></div><div class="t" style="color:#ffe27a">' + (nearMiss(e) ? "skimmed past" : "stayed up") + '<small>' + fmt(e.height_km) + " km up</small></div>") });
      }
    });
    (j.sun_changes || []).forEach(function (sc) {
      var p = gcAt(c.from, c.to, sc.km);
      marks.push({ lat: p.lat, lng: p.lng, h: 0, el: mk("sunset", '<div class="t">☾ ' + (sc.kind === "sunset" ? "sun set" : "sun up") + "</div>") });
    });
    world.htmlElementsData(marks);
    world.ringsData([{ lat: c.from.lat, lng: c.from.lng }, { lat: c.to.lat, lng: c.to.lng }]);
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
    var W = window.innerWidth, H = window.innerHeight, l = 0, t = 60, b = 132;
    if (wide()) l = $("#panel").getBoundingClientRect().right + 8;
    else t = 116;
    return { x: l, y: t, w: Math.max(120, W - l), h: Math.max(120, H - t - b), W: W, H: H };
  }
  // The path rides on the far side of the globe from the camera's offset (camera south → path on
  // the upper half), so the globe's centre is pushed the other way by a fifth of the free
  // height: that is where the room is needed for the hops standing up off the edge.
  var shift = [0, 1]; // screen direction to push the globe's centre: [right, down]
  function applyView() {
    var R = freeRect(), k = R.h * 0.2;
    world.globeOffset([Math.round(R.x + R.w / 2 - R.W / 2 + shift[0] * k), Math.round(R.y + R.h / 2 - R.H / 2 + shift[1] * k)]);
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
  function overview(ms) {
    if (!cur) return;
    var c = cur.contact, mid = gcAt(c.from, c.to, c.ground_km / 2);
    var span = centralAngle(c.from, c.to) * 180 / Math.PI;
    var R = freeRect();
    // Of the two sides of the path, look from the one whose direction is nearer due south.
    var b = bearing(mid, c.to), side = [b + 90, b - 90].map(function (x) { return (x % 360 + 360) % 360; });
    var off = Math.abs(side[0] - 180) < Math.abs(side[1] - 180) ? side[0] : side[1];
    var cam = travel(mid, off, 23);
    shift = [Math.sin(off * D2R), -Math.cos(off * D2R)];
    // Room on screen along the path's direction, in screen heights: an east-west path uses the
    // width, a north-south one the height. 1.66 is a wide laptop screen with the panel open.
    var along = (Math.abs(Math.sin(b * D2R)) * R.w + Math.abs(Math.cos(b * D2R)) * R.h) / R.h;
    var narrow = Math.max(1, 1.66 / along);
    applyView();
    world.pointOfView({ lat: cam.lat, lng: cam.lng, altitude: (0.75 + span / 95) * narrow * (cur.mystery ? 1.2 : 1) }, ms == null ? 1600 : ms);
  }
  window.addEventListener("resize", function () { world.width(window.innerWidth).height(window.innerHeight); applyView(); });

  // ── the height slider ──
  var stretchIn = $("#stretchIn");
  stretchIn.max = MAX_STRETCH;
  stretchIn.value = OPEN_STRETCH;
  var pending = false;
  function sayStretch() {
    var s = $("#stretchSay"), w = $("#stretchWhy");
    if (stretch <= 1) {
      s.textContent = "True scale";
      s.classList.add("true");
      w.textContent = "This is real size. The sky the signal used is only about 4% of the way to Earth's center, like the peel on an apple.";
    } else {
      s.textContent = "Height stretched " + stretch + " times";
      s.classList.remove("true");
      w.textContent = "Stretched so you can see the hops. Slide all the way left to see true scale.";
    }
  }
  function redraw() {
    pending = false;
    world.pathPointAlt(function (p) { return alt(p[2]); });
    world.htmlAltitude(function (d) { return alt(d.h) + 0.004; });
  }
  stretchIn.addEventListener("input", function () {
    stretch = +stretchIn.value;
    sayStretch();
    if (!pending) { pending = true; requestAnimationFrame(redraw); }
  });

  // ── panel and menu ──
  $("#panelToggle").addEventListener("click", function () { $("#panel").classList.toggle("closed"); });
  if (wide()) $("#panel").classList.remove("closed");
  $("#pickBox").addEventListener("change", function (ev) {
    if (ev.target.id === "pick" && ev.target.value !== curFile) show(ev.target.value);
  });
  var menu = $("#menu"), menuBtn = $("#menuBtn");
  menuBtn.addEventListener("click", function (ev) { ev.stopPropagation(); menu.hidden = !menu.hidden; menuBtn.setAttribute("aria-expanded", String(!menu.hidden)); });
  document.addEventListener("click", function (ev) { if (!menu.hidden && !menu.contains(ev.target)) { menu.hidden = true; menuBtn.setAttribute("aria-expanded", "false"); } });

  // ── data ──
  var index = [], curFile = null;
  function oops(msg) { var e = $("#empty"); e.hidden = false; e.textContent = msg; }
  function show(file) {
    return fetch("paths/" + encodeURIComponent(file))
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (j) {
        cur = j; curFile = file;
        sunLL = j.sun; sunU.value = sunVec();
        story = j.mystery ? [] : buildStory(j);
        drawPanel(j);
        drawGlobe(j);
        $("#stretch").hidden = false;
        sayStretch();
        applyView();
        overview();
        try { history.replaceState(null, "", "?c=" + encodeURIComponent(file.replace(/\.json$/, ""))); } catch (e) {}
      })
      .catch(function () { oops("That path didn't load. Check the connection and try again."); });
  }
  fetch("paths/index.json", { cache: "no-store" })
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (j) {
      index = j.paths || [];
      if (!index.length) return oops("No paths worked out yet.");
      var want = new URLSearchParams(location.search).get("c");
      var hit = index.filter(function (p) { return want && p.file === want + ".json"; })[0] || index[0];
      applyView();
      return show(hit.file);
    })
    .catch(function () { oops("The list of paths didn't load. Check the connection and try again."); });

  if ("serviceWorker" in navigator && location.protocol === "https:") {
    window.addEventListener("load", function () { navigator.serviceWorker.register("sw.js").catch(function () {}); });
  }
})();
