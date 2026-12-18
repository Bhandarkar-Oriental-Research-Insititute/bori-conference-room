/*
 * Renders the manuscript pages. The content lives in manuscripts/<id>/manuscript.json;
 * build.py turns it into data.js, which sets window.MANUSCRIPTS before this file runs.
 * Each manuscript's page is index.html#<id>, the address its QR code points to.
 */
var MANUSCRIPTS = window.MANUSCRIPTS || [];
var SITE_TITLE = "Bhandarkar Oriental Research Institute";

/* ---------- small DOM helper ---------- */
function el(tag, attrs, children) {
  var n = document.createElement(tag);
  if (attrs) for (var k in attrs) {
    if (k === "text") n.textContent = attrs[k];
    else if (k === "class") n.className = attrs[k];
    else if (k.slice(0, 2) === "on") n.addEventListener(k.slice(2), attrs[k]);
    else n.setAttribute(k, attrs[k]);
  }
  (children || []).forEach(function (c) { if (c) n.appendChild(c); });
  return n;
}
function has(s) { return !!(s && s.trim()); }

/* Text with paragraphs separated by blank lines; a line that is only
   "[Label]" becomes a small heading. Returns an array of nodes. */
function richText(body, lang) {
  var out = [];
  body.trim().split(/\n\s*\n/).forEach(function (chunk) {
    var lines = chunk.split("\n");
    if (/^\[[^\]]+\]$/.test(lines[0].trim())) {
      out.push(el("p", { class: "text-label", lang: "en", text: lines.shift().trim().slice(1, -1) }));
    }
    // keep a danda with the word before it, so "॥" never starts a line
    if (lines.length) out.push(el("p", { class: "text-body", lang: lang, text: lines.join("\n").replace(/ +([।॥])/g, "\u00a0$1") }));
  });
  return out;
}

var app = document.getElementById("app");

/* ---------- collection page ---------- */
function renderIndex() {
  document.title = "Manuscripts in the Conference Room – " + SITE_TITLE;
  var rows = MANUSCRIPTS.map(function (m) {
    var d = m.details || {};
    var facts = [d.Language, d.Script].filter(Boolean).map(function (v) { return v.split(",")[0]; }).join(", ");
    return el("li", null, [
      el("a", { class: "entry", href: "#" + m.id }, [
        el("span", { class: "entry-img" }, [el("img", { src: m.image, alt: "", loading: "lazy" })]),
        el("span", { class: "entry-text" }, [
          el("span", { class: "entry-title", text: m.title }),
          m.subtitle ? el("span", { class: "entry-sub", text: m.subtitle }) : null,
          facts ? el("span", { class: "entry-facts", text: facts }) : null
        ])
      ])
    ]);
  });
  app.replaceChildren(
    el("section", { class: "intro" }, [
      el("h1", { text: "Manuscripts in the Conference Room" }),
      el("p", { class: "lede", text: "These folios from the Institute’s collection hang in this room. Choose one to see it up close, with its details and text." })
    ]),
    el("ol", { class: "handlist" }, rows)
  );
}

/* ---------- single manuscript page ---------- */
function prose(heading, text) {
  return has(text) ? el("section", { class: "block" }, [el("h2", { text: heading }), el("p", { class: "prose", text: text })]) : null;
}

function renderManuscript(m, i) {
  document.title = m.title + " – " + SITE_TITLE;
  var n = MANUSCRIPTS.length;
  var prev = MANUSCRIPTS[(i - 1 + n) % n], next = MANUSCRIPTS[(i + 1) % n];
  var canFlip = has(m.transcription);

  var dl = el("dl", { class: "details" });
  Object.keys(m.details || {}).forEach(function (k) {
    dl.appendChild(el("div", null, [el("dt", { text: k }), el("dd", { text: m.details[k] })]));
  });

  var textSection = null;
  if (canFlip || has(m.translation)) {
    textSection = el("section", { class: "block translation" }, [
      el("div", { class: "block-head" }, [
        el("h2", { text: "Translation" }),
        canFlip ? el("button", { class: "linkish", type: "button", text: "View transcription", onclick: function () { viewer.open(m, true); } }) : null
      ]),
      el("div", { class: "translation-text", lang: "en" },
        has(m.translation) ? richText(m.translation, "en") : [el("p", { class: "text-body muted", text: "The English translation of this page is being prepared." })]),
      has(m.status) ? el("p", { class: "status", text: m.status }) : null
    ]);
  }

  app.replaceChildren(
    el("nav", { class: "crumbs", "aria-label": "Collection" }, [
      el("a", { href: "#", text: "All manuscripts" }),
      el("span", { text: (i + 1) + " of " + n })
    ]),
    el("article", { class: "folio" }, [
      el("header", { class: "folio-head" }, [
        el("h1", { text: m.title }),
        m.subtitle ? el("p", { class: "lede", text: m.subtitle }) : null
      ]),
      el("div", { class: "folio-top" }, [
        el("figure", { class: "plate" }, [
          el("button", { class: "plate-btn", type: "button", "aria-label": "Enlarge image of " + m.title, onclick: function () { viewer.open(m, false); } }, [
            el("img", { src: m.image, alt: "Photograph of " + m.title })
          ]),
          el("figcaption", { text: canFlip ? "Tap the image to enlarge it. Turn it over to read the transcription." : "Tap the image to enlarge it." })
        ]),
        dl.children.length ? el("section", { class: "details-wrap", "aria-label": "Details" }, [dl]) : null
      ]),
      el("div", { class: "folio-text" }, [
        prose("About this manuscript", m.description),
        prose("On this page", m.page),
        textSection
      ])
    ]),
    el("nav", { class: "pager", "aria-label": "Other manuscripts" }, [
      el("a", { class: "pager-prev", href: "#" + prev.id }, [el("span", { class: "pager-label", text: "Previous" }), el("span", { text: prev.title })]),
      el("a", { class: "pager-next", href: "#" + next.id }, [el("span", { class: "pager-label", text: "Next" }), el("span", { text: next.title })])
    ])
  );
}

/* ---------- routing ---------- */
function route() {
  viewer.close(true);
  var id = location.hash.replace(/^#/, "");
  var i = MANUSCRIPTS.findIndex(function (m) { return m.id === id; });
  if (i >= 0) renderManuscript(MANUSCRIPTS[i], i); else renderIndex();
  window.scrollTo(0, 0);
  if (location.hash) app.focus({ preventScroll: true });
}

/* ---------- viewer: the image on the front, the transcription on the back ---------- */
var viewer = (function () {
  var root = document.getElementById("viewer");
  var scene = root.querySelector(".v-scene");
  var card = root.querySelector(".v-card");
  var front = root.querySelector(".v-front");
  var back = root.querySelector(".v-back");
  var stage = root.querySelector(".v-stage");
  var img = stage.querySelector("img");
  var leaf = root.querySelector(".v-leaf");
  var flipBtn = root.querySelector(".v-flip");
  var titleEl = root.querySelector(".v-title");
  var hint = root.querySelector(".v-hint");
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  var coarse = window.matchMedia("(pointer: coarse)");

  var angle = 0, canFlip = false, lastFocus = null;
  function flipped() { return Math.round(angle / 180) % 2 !== 0; }

  /* ---- zoom: the image is scaled and panned with a transform ---- */
  var MAX_ZOOM = 5, TAP_ZOOM = 2.5;
  var z = { s: 1, x: 0, y: 0 };
  function clampPan() {
    var mx = Math.max(0, (img.offsetWidth * z.s - stage.clientWidth) / 2);
    var my = Math.max(0, (img.offsetHeight * z.s - stage.clientHeight) / 2);
    z.x = Math.max(-mx, Math.min(mx, z.x));
    z.y = Math.max(-my, Math.min(my, z.y));
  }
  function applyZoom(animate) {
    if (z.s <= 1.01) { z.s = 1; z.x = 0; z.y = 0; }
    clampPan();
    img.classList.toggle("no-anim", !animate || reduceMotion.matches);
    img.style.transform = "translate(" + z.x + "px," + z.y + "px) scale(" + z.s + ")";
    root.classList.toggle("zoomed", z.s > 1);
  }
  /* Scale to s, keeping the screen point (px, py) still under the finger or cursor. */
  function zoomAt(s, px, py, animate) {
    s = Math.max(1, Math.min(MAX_ZOOM, s));
    var r = stage.getBoundingClientRect();
    var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    var ux = (px - cx - z.x) / z.s, uy = (py - cy - z.y) / z.s;
    z.x = px - cx - s * ux; z.y = py - cy - s * uy; z.s = s;
    applyZoom(animate);
  }
  function resetZoom(animate) { z = { s: 1, x: 0, y: 0 }; applyZoom(animate); }
  function toggleZoomAt(px, py) { zoomAt(z.s > 1 ? 1 : TAP_ZOOM, px, py, true); }

  function render(animate) {
    card.classList.toggle("no-anim", !animate || reduceMotion.matches);
    card.style.transform = "rotateY(" + angle + "deg)";
    var f = flipped();
    root.classList.toggle("is-back", f);
    front.inert = f; back.inert = !f;
    front.setAttribute("aria-hidden", f ? "true" : "false");
    back.setAttribute("aria-hidden", f ? "false" : "true");
    flipBtn.textContent = f ? "Show manuscript" : "Show transcription";
    var touch = coarse.matches;
    hint.textContent = !canFlip
      ? (touch ? "Double-tap or pinch to zoom" : "Click to zoom")
      : f ? (touch ? "Tap an edge or swipe to turn back to the manuscript" : "Click an edge to turn back to the manuscript")
      : (touch ? "Tap an edge or swipe to turn the page. Double-tap or pinch to zoom" : "Click an edge to turn the page. Click the middle to zoom");
  }

  /* On opening, the card lifts slightly at one edge and settles back,
     a hint that it can be turned over. Any interaction stops it. */
  var peekTimer = null, peekAnim = null;
  function peek() {
    peekTimer = null;
    if (!canFlip || root.hidden || reduceMotion.matches || !card.animate) return;
    var a = angle;
    // each half eases on its own: out gently, a soft pause at the edge, back slowly
    peekAnim = card.animate([
      { transform: "rotateY(" + a + "deg)", easing: "cubic-bezier(0.33, 0, 0.25, 1)" },
      { transform: "rotateY(" + (a - 12) + "deg)", offset: 0.4, easing: "cubic-bezier(0.45, 0, 0.2, 1)" },
      { transform: "rotateY(" + a + "deg)" }
    ], { duration: 1600, easing: "linear" });
    peekAnim.onfinish = function () { peekAnim = null; };
  }
  function stopPeek() {
    clearTimeout(peekTimer); peekTimer = null;
    if (peekAnim) { peekAnim.cancel(); peekAnim = null; }
  }

  function flip(dir) {
    if (!canFlip) return;
    stopPeek();
    resetZoom(false);
    angle += dir < 0 ? -180 : 180;
    render(true);
  }

  function open(m, showBack) {
    lastFocus = document.activeElement;
    canFlip = has(m.transcription);
    titleEl.textContent = m.title;
    img.src = m.image; img.alt = "Photograph of " + m.title;
    leaf.replaceChildren.apply(leaf, canFlip ? [el("p", { class: "leaf-kicker", lang: "en", text: "Transcription" })]
      .concat(richText(m.transcription, m.lang || "sa"))
      .concat(has(m.status) ? [el("p", { class: "status", lang: "en", text: m.status })] : []) : []);
    leaf.scrollTop = 0;
    root.classList.toggle("single", !canFlip);
    flipBtn.hidden = !canFlip;
    angle = canFlip && showBack ? 180 : 0;
    root.hidden = false;
    document.body.style.overflow = "hidden";
    resetZoom(false);
    render(false);
    (canFlip ? flipBtn : root.querySelector(".v-close")).focus();
    stopPeek();
    if (canFlip) peekTimer = setTimeout(peek, 150);
  }

  function close(silent) {
    if (root.hidden) return;
    stopPeek();
    root.hidden = true;
    document.body.style.overflow = "";
    if (!silent && lastFocus) lastFocus.focus();
  }

  /* ---- gestures ----
     Edges (outer ~18% each side): tap or click turns the page.
     Middle: click (mouse) or double-tap (touch) zooms; pinch and wheel zoom;
     drag pans when zoomed, and otherwise a horizontal swipe turns the page,
     the card following the finger. */
  function edgeOf(x) {
    var r = scene.getBoundingClientRect();
    var w = Math.max(48, Math.min(160, r.width * 0.18));
    return x < r.left + w ? "left" : x > r.right - w ? "right" : null;
  }

  var pts = new Map(), g = null, lastTap = null;
  function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
  function mid(a, b) { return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; }

  scene.addEventListener("pointerdown", function (e) {
    if (e.button > 0) return;
    stopPeek();
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 2 && !flipped()) {
      // second finger: start a pinch (abandoning any swipe in progress)
      if (g && g.mode === "swipe") render(true);
      var p = Array.from(pts.values());
      g = { mode: "pinch", d0: dist(p[0], p[1]), s0: z.s, m0: mid(p[0], p[1]), x0: z.x, y0: z.y };
      return;
    }
    if (pts.size > 1) return;
    g = { mode: null, id: e.pointerId, x: e.clientX, y: e.clientY, t: Date.now(), px: z.x, py: z.y, dx: 0 };
  });

  scene.addEventListener("pointermove", function (e) {
    if (!pts.has(e.pointerId)) {
      // mouse hovering: show what a click would do here
      if (e.pointerType === "mouse") {
        var edge = canFlip && !(z.s > 1 && !flipped()) && edgeOf(e.clientX);
        scene.dataset.hover = edge || (flipped() ? "" : z.s > 1 ? "zoom-out" : "zoom-in");
      }
      return;
    }
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (!g) return;

    if (g.mode === "pinch") {
      var p = Array.from(pts.values());
      if (p.length < 2) return;
      var m = mid(p[0], p[1]);
      var s = Math.max(1, Math.min(MAX_ZOOM, g.s0 * dist(p[0], p[1]) / g.d0));
      // keep the point under the fingers' midpoint fixed, and follow it as it moves
      var r = stage.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      var ux = (g.m0.x - cx - g.x0) / g.s0, uy = (g.m0.y - cy - g.y0) / g.s0;
      z.s = s; z.x = m.x - cx - s * ux; z.y = m.y - cy - s * uy;
      applyZoom(false);
      return;
    }
    if (e.pointerId !== g.id) return;
    var dx = e.clientX - g.x, dy = e.clientY - g.y;

    if (!g.mode) {
      if (Math.hypot(dx, dy) < 8) return;
      if (z.s > 1 && !flipped()) g.mode = "pan";
      else if (canFlip && Math.abs(dx) > Math.abs(dy) * 1.2) { g.mode = "swipe"; card.classList.add("no-anim"); }
      else { g.mode = "scroll"; return; } // vertical: let the leaf scroll
      scene.setPointerCapture(e.pointerId);
    }
    if (g.mode === "pan") {
      z.x = g.px + dx; z.y = g.py + dy;
      applyZoom(false);
    } else if (g.mode === "swipe") {
      g.dx = dx;
      var turn = Math.max(-180, Math.min(180, dx / scene.clientWidth * 220));
      card.style.transform = "rotateY(" + (angle + turn) + "deg)";
    }
  });

  function onTap(e) {
    var zoomedFront = z.s > 1 && !flipped();
    var edge = canFlip && !zoomedFront && edgeOf(e.clientX);
    if (edge) { lastTap = null; flip(edge === "right" ? -1 : 1); return; }
    if (flipped()) return; // the middle of the transcription does nothing
    if (e.pointerType === "mouse") { toggleZoomAt(e.clientX, e.clientY); return; }
    // touch / pen: double-tap in the middle zooms
    var now = Date.now();
    if (lastTap && now - lastTap.t < 320 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 40) {
      lastTap = null;
      toggleZoomAt(e.clientX, e.clientY);
    } else {
      lastTap = { t: now, x: e.clientX, y: e.clientY };
    }
  }

  function end(e, cancelled) {
    if (!pts.has(e.pointerId)) return;
    pts.delete(e.pointerId);
    if (!g) return;
    if (g.mode === "pinch") {
      if (pts.size === 0) { g = null; applyZoom(true); }
      return;
    }
    if (e.pointerId !== g.id) return;
    var d = g; g = null;
    if (d.mode === "swipe") {
      if (!cancelled && Math.abs(d.dx) > scene.clientWidth * 0.18) flip(d.dx);
      else render(true);
    } else if (!d.mode && !cancelled && Date.now() - d.t < 500) {
      onTap(e);
    }
  }
  scene.addEventListener("pointerup", function (e) { end(e, false); });
  scene.addEventListener("pointercancel", function (e) { end(e, true); });
  scene.addEventListener("pointerleave", function () { delete scene.dataset.hover; });

  scene.addEventListener("wheel", function (e) {
    if (flipped() || e.deltaY === 0) return;
    e.preventDefault();
    stopPeek();
    zoomAt(z.s * Math.exp(-e.deltaY * 0.0015), e.clientX, e.clientY, false);
  }, { passive: false });

  img.addEventListener("dragstart", function (e) { e.preventDefault(); });
  window.addEventListener("resize", function () { if (!root.hidden) applyZoom(false); });
  flipBtn.addEventListener("click", function () { flip(-1); });
  root.querySelector(".v-close").addEventListener("click", function () { close(); });
  document.addEventListener("keydown", function (e) {
    if (root.hidden) return;
    if (e.key === "Escape") close();
    else if (e.key === "ArrowLeft") flip(-1);
    else if (e.key === "ArrowRight") flip(1);
  });

  return { open: open, close: close };
})();

window.addEventListener("hashchange", route);
route();
