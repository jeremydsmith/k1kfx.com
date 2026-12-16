/* ============================================================================
   K1KFX shared kit: links, top bar and footer for every K1KFX site.

   THE LINKS LIVE HERE AND ONLY HERE. When a site moves (for example parks.k1kfx.com
   becomes pota.k1kfx.com), change it once below and every page follows.

   On a page:
     <header data-k1kfx-nav data-current="pota"></header>   (optional top bar)
     <a data-k1kfx-link="pota" href="https://...">...</a>   (href kept in sync)
     <footer data-k1kfx-footer></footer>
   ========================================================================== */
(function () {
  var K = {
    links: {
      home: { label: "K1KFX", url: "https://k1kfx.com/" },
      pota: { label: "Parks on the Air", url: "https://pota.k1kfx.com/" },
      parks: { label: "Rare Parks Finder", url: "https://pota.k1kfx.com/parks/" },
      sats: { label: "Satellites", url: "https://sats.k1kfx.com/" },
      planner: { label: "Satellite Pass Planner", url: "https://sats.k1kfx.com/planner/" },
      hunt: { label: "Fox Hunting", url: "https://hunt.k1kfx.com/" },
      foxpursuit: { label: "Fox Pursuit", url: "https://hunt.k1kfx.com/foxpursuit/dashboard.html" },
      globe: { label: "QSO Globe", nav: "Globe", url: "https://k1kfx.com/globe/" },
      propagation: { label: "Propagation", url: "https://k1kfx.com/propagation/" },
      study: { label: "Technician Cup", url: "https://k1kfx.com/study/" },
      lookup: { label: "Callsign Lookup", url: "https://k1kfx.com/qrz/" },
      qrz:  { label: "K1KFX on QRZ", url: "https://www.qrz.com/db/K1KFX" },
      // track: true adds UTM tags, so the business sites' Google Analytics can count visitors sent from here
      sc:   { label: "Smith Counseling", url: "https://smithcounseling.org/", track: true },
      mrc:  { label: "Marriage Recovery Course", url: "https://www.marriagerecoverycourse.com/", track: true }
    }
  };
  window.K1KFX = K;

  // Adds UTM tags to a tracked link. In Google Analytics a visit then shows as
  // source "k1kfx.com", medium "referral", campaign "k1kfx", and content = which page and which spot
  // sent it (for example "pota.k1kfx.com-footer" or "k1kfx.com-card").
  function href(key, spot) {
    var l = K.links[key];
    if (!l.track) return l.url;
    var host = String(location.hostname || "k1kfx.com").replace(/^www./, "");
    return l.url + (l.url.indexOf("?") < 0 ? "?" : "&") +
      "utm_source=k1kfx.com&utm_medium=referral&utm_campaign=k1kfx&utm_content=" +
      encodeURIComponent(host + "-" + spot);
  }
  K.href = href;

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }
  // inNav: use the link's short "nav" label (if it has one) in the top bar
  function a(key, current, inNav) {
    var l = K.links[key], label = (inNav && l.nav) || l.label;
    if (!l.url) return '<span class="todo">' + esc(label) + "</span>";
    return '<a href="' + esc(href(key, "footer")) + '"' + (key === current ? ' aria-current="page"' : "") + ">" + esc(label) + "</a>";
  }
  function li(keys, current, inNav) {
    return keys.map(function (k) { return "<li>" + a(k, current, inNav) + "</li>"; }).join("");
  }

  function render() {
    document.querySelectorAll("[data-k1kfx-link]").forEach(function (el) {
      var key = el.getAttribute("data-k1kfx-link"), l = K.links[key];
      if (l && l.url) el.href = href(key, el.getAttribute("data-k1kfx-spot") || "card");
    });

    document.querySelectorAll("header[data-k1kfx-nav]").forEach(function (el) {
      var cur = el.getAttribute("data-current") || "";
      el.className = "k-nav";
      el.innerHTML =
        '<div class="k-wrap">' +
        '<a class="k-nav-home" href="' + esc(K.links.home.url) + '">K1KFX</a>' +
        '<nav aria-label="K1KFX sites"><ul>' + li(["pota", "sats", "hunt", "globe", "lookup"], cur, true) + "</ul></nav>" +
        "</div>";
    });

    document.querySelectorAll("footer[data-k1kfx-footer]").forEach(function (el) {
      var extra = el.innerHTML.trim(); // a page may put its own credits inside the footer tag
      el.className = "k-footer";
      el.innerHTML =
        '<div class="k-wrap">' +
        "<div><h4>K1KFX</h4><ul>" + li(["home", "qrz"]) + "<li>Lincoln, Nebraska</li></ul></div>" +
        "<div><h4>On the air</h4><ul>" + li(["pota", "sats", "hunt", "globe", "propagation", "lookup"]) + "</ul></div>" +
        "<div><h4>At work</h4><ul>" + li(["sc", "mrc"]) + "</ul></div>" +
        (extra ? '<div class="k-extra">' + extra + "</div>" : "") +
        "</div>";
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", render);
  else render();
})();
