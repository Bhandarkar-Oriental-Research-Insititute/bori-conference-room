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

  var angle = 0, canFlip = false, lastFocus = null;

  function flipped() { return Math.round(angle / 180) % 2 !== 0; }

  function render(animate) {
    card.classList.toggle("no-anim", !animate || reduceMotion.matches);
    card.style.transform = "rotateY(" + angle + "deg)";
    var f = flipped();
    root.classList.toggle("is-back", f);
    front.inert = f; back.inert = !f;
    front.setAttribute("aria-hidden", f ? "true" : "false");
    back.setAttribute("aria-hidden", f ? "false" : "true");
    flipBtn.textContent = f ? "Show manuscript" : "Show transcription";
    hint.textContent = !canFlip ? "Tap the image to zoom in or out"
      : f ? "Swipe or use the button to turn back to the manuscript"
      : "Tap to zoom. Swipe, or use the button, to turn the page over";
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
    root.classList.remove("zoomed");
    angle += dir < 0 ? -180 : 180;
    render(true);
  }

  function open(m, showBack) {
    lastFocus = document.activeElement;
    canFlip = has(m.transcription);
    titleEl.textContent = m.title;
    img.src = m.image; img.alt = "Photograph of " + m.title;
    root.classList.remove("zoomed");
    leaf.replaceChildren.apply(leaf, canFlip ? [el("p", { class: "leaf-kicker", lang: "en", text: "Transcription" })]
      .concat(richText(m.transcription, m.lang || "sa"))
      .concat(has(m.status) ? [el("p", { class: "status", lang: "en", text: m.status })] : []) : []);
    leaf.scrollTop = 0;
    root.classList.toggle("single", !canFlip);
    flipBtn.hidden = !canFlip;
    angle = canFlip && showBack ? 180 : 0;
    root.hidden = false;
    document.body.style.overflow = "hidden";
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

  /* Swipe / drag to turn the card. The card follows the finger and
     settles on whichever side it is closer to when released. */
  var drag = null, suppressClick = false, down = null;
  scene.addEventListener("pointerdown", function (e) {
    down = { x: e.clientX, y: e.clientY };
    stopPeek();
    if (!canFlip || e.button > 0) return;
    if (!flipped() && root.classList.contains("zoomed")) return; // let the zoomed image pan
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, active: false };
  });
  scene.addEventListener("pointermove", function (e) {
    if (!drag || e.pointerId !== drag.id) return;
    var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.active) {
      if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
      drag.active = true;
      scene.setPointerCapture(e.pointerId);
      card.classList.add("no-anim");
    }
    drag.dx = dx;
    var turn = Math.max(-180, Math.min(180, dx / scene.clientWidth * 220));
    card.style.transform = "rotateY(" + (angle + turn) + "deg)";
  });
  function endDrag(e, cancelled) {
    if (!drag || e.pointerId !== drag.id) return;
    var d = drag; drag = null;
    if (!d.active) return;
    suppressClick = true;
    setTimeout(function () { suppressClick = false; }, 0);
    if (!cancelled && Math.abs(d.dx) > scene.clientWidth * 0.18) flip(d.dx);
    else render(true);
  }
  scene.addEventListener("pointerup", function (e) { endDrag(e, false); });
  scene.addEventListener("pointercancel", function (e) { endDrag(e, true); });

  img.addEventListener("click", function (e) {
    e.stopPropagation();
    // a click that ends a drag (or a pan of the zoomed image) is not a tap
    stopPeek();
    if (suppressClick || (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8)) return;
    root.classList.toggle("zoomed");
  });
  stage.addEventListener("click", function (e) { if (e.target === stage && !suppressClick) close(); });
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
