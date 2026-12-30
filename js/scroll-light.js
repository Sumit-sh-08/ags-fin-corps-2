/* ==========================================================================
   AGS Fin Corps — scroll-light.js
   Scrolling spotlight for the Financial Solutions section: a single soft
   light behind the playcard visuals whose colour and position morph
   continuously with scroll progress through the four panels
   (Mutual Funds gold -> GIFT City blue -> Insurance rose -> NRI teal),
   the way a light source drifts across the section while scrolling.

   Works in every layout the section supports:
   - desktop pinned stage (progress measured on the ScrollTrigger
     pin-spacer),
   - stacked tablet/static layout (progress from panel centres),
   - mobile card deck (progress from horizontal deck scroll).
   The light fades in only once the first playcard (Mutual Funds)
   reaches the viewport — it stays off during the section intro.
   Colour, position and opacity are eased toward their scroll targets
   each frame, so transitions glide instead of stepping.
   Under prefers-reduced-motion the light stays off (CSS default).
   ========================================================================== */

(function () {
  "use strict";

  var section = document.querySelector("[data-scroll-services]");
  if (!section) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  var panels = section.querySelectorAll(".ss-panel");
  if (panels.length < 2) return;
  var deck = section.querySelector("[data-ss-deck]");

  /* Per-panel light stops: colour (rgb) + spotlight centre (%). */
  var STOPS = [
    { rgb: [212, 175, 55], x: 72, y: 42 },
    { rgb: [74, 138, 224], x: 70, y: 38 },
    { rgb: [216, 138, 110], x: 74, y: 46 },
    { rgb: [64, 190, 170], x: 70, y: 40 }
  ];

  var clamp = function (v, lo, hi) {
    return Math.min(hi, Math.max(lo, v));
  };
  var lerp = function (a, b, t) {
    return a + (b - a) * t;
  };

  /* Fractional panel index (0..n-1) + light opacity (0..1) for the
     current scroll position. Opacity stays 0 through the intro and
     fades in as the first playcard arrives. */
  var state = function () {
    var max = panels.length - 1;
    var vh = window.innerHeight;

    /* Fade-in for stacked/deck layouts: as the first card rises into
       the viewport (top crosses the lower third of the screen). */
    var firstCardOpacity = function () {
      var top = panels[0].getBoundingClientRect().top;
      return clamp((vh - top) / (vh * 0.35), 0, 1);
    };

    /* Mobile deck: horizontal scroll through swipeable cards. */
    if (deck && window.innerWidth <= 767 && panels.length > 1) {
      var step = panels[1].offsetLeft - panels[0].offsetLeft;
      if (step > 0 && deck.scrollWidth > deck.clientWidth) {
        return {
          f: clamp(deck.scrollLeft / step, 0, max),
          o: firstCardOpacity()
        };
      }
    }

    /* Desktop pinned stage: progress through the pin-spacer, mapped
       through the GSAP timeline's panel segments in scroll-services.js
       (labels svc1 0.95, transitions 3.15 / 5.9 / 8.5, total ~11.75)
       so the light morphs while panels crossfade, then holds. */
    var spacer = section.closest(".pin-spacer");
    if (spacer) {
      var sr = spacer.getBoundingClientRect();
      var totalPx = sr.height - window.innerHeight;
      if (totalPx > 0) {
        var time = clamp(-sr.top / totalPx, 0, 1) * 11.75;
        var anchors = [
          [0, 0],
          [3.15, 0],
          [4.7, 1],
          [5.9, 1],
          [7.45, 2],
          [8.5, 2],
          [10.05, 3],
          [11.75, 3]
        ];
        for (var a = 1; a < anchors.length; a++) {
          if (time <= anchors[a][0]) {
            var t0 = anchors[a - 1][0];
            var t1 = anchors[a][0];
            var f0 = anchors[a - 1][1];
            var f1 = anchors[a][1];
            return {
              f: f0 + ((time - t0) / (t1 - t0)) * (f1 - f0),
              /* Off during the intro; fades in as Mutual Funds (the
                 first playcard, label at 0.95) settles in. */
              o: clamp((time - 0.55) / 1.1, 0, 1)
            };
          }
        }
        return { f: max, o: 1 };
      }
    }

    /* Stacked layout: interpolate by panel centres vs viewport centre. */
    var vc = window.innerHeight / 2;
    var centers = [];
    panels.forEach(function (panel) {
      var r = panel.getBoundingClientRect();
      centers.push(r.top + r.height / 2);
    });
    if (vc <= centers[0]) return { f: 0, o: firstCardOpacity() };
    for (var i = 1; i < centers.length; i++) {
      if (vc <= centers[i]) {
        var span = centers[i] - centers[i - 1];
        return {
          f: span > 0 ? (i - 1) + (vc - centers[i - 1]) / span : i,
          o: firstCardOpacity()
        };
      }
    }
    return { f: max, o: firstCardOpacity() };
  };

  /* Smooth transitions: the spotlights target values (colour, position,
     opacity) are recomputed on scroll, and a rAF loop eases the live
     values toward them with a short time constant, so the light glides
     between panels instead of stepping with each scroll tick. */
  var TAU = 190; /* ms — higher is floatier/slower */
  var current = null;
  var target = null;
  var rafId = null;
  var lastTick = 0;

  var computeTarget = function () {
    var s = state();
    var f = s.f;
    var i = Math.min(panels.length - 2, Math.floor(f));
    var t = clamp(f - i, 0, 1);
    var a = STOPS[i];
    var b = STOPS[Math.min(i + 1, STOPS.length - 1)];
    if (!a || !b) return null;
    return {
      r: lerp(a.rgb[0], b.rgb[0], t),
      g: lerp(a.rgb[1], b.rgb[1], t),
      b: lerp(a.rgb[2], b.rgb[2], t),
      x: lerp(a.x, b.x, t),
      y: lerp(a.y, b.y, t),
      o: s.o
    };
  };

  var render = function (v) {
    section.style.setProperty(
      "--ss-light-rgb",
      Math.round(v.r) + ", " + Math.round(v.g) + ", " + Math.round(v.b)
    );
    section.style.setProperty("--ss-light-x", v.x.toFixed(2) + "%");
    section.style.setProperty("--ss-light-y", v.y.toFixed(2) + "%");
    section.style.setProperty("--ss-light-opacity", v.o.toFixed(3));
  };

  var nearViewport = function () {
    var r = section.getBoundingClientRect();
    return r.bottom > -240 && r.top < window.innerHeight + 240;
  };

  var tick = function (now) {
    rafId = null;
    if (!target || !current) return;
    var dt = Math.min(64, now - lastTick || 16);
    lastTick = now;
    var k = 1 - Math.exp(-dt / TAU);

    ["r", "g", "b", "x", "y", "o"].forEach(function (key) {
      current[key] += (target[key] - current[key]) * k;
    });

    var settled =
      Math.abs(target.r - current.r) < 0.5 &&
      Math.abs(target.g - current.g) < 0.5 &&
      Math.abs(target.b - current.b) < 0.5 &&
      Math.abs(target.x - current.x) < 0.05 &&
      Math.abs(target.y - current.y) < 0.05 &&
      Math.abs(target.o - current.o) < 0.002;

    if (settled) {
      current = {
        r: target.r,
        g: target.g,
        b: target.b,
        x: target.x,
        y: target.y,
        o: target.o
      };
      render(current);
      return;
    }
    render(current);
    if (nearViewport()) rafId = window.requestAnimationFrame(tick);
  };

  var schedule = function () {
    var next = computeTarget();
    if (!next) return;
    target = next;
    if (!current) {
      /* First paint: snap to target so there is no sweep from defaults. */
      current = {
        r: next.r,
        g: next.g,
        b: next.b,
        x: next.x,
        y: next.y,
        o: next.o
      };
      render(current);
      return;
    }
    if (rafId === null && nearViewport()) {
      lastTick = performance.now();
      rafId = window.requestAnimationFrame(tick);
    }
  };

  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule);
  if (deck) deck.addEventListener("scroll", schedule, { passive: true });
  /* The pinned stage animates on scroll, so re-apply after fonts/layout
     settle as well as on the next scroll tick. */
  window.addEventListener("load", schedule);
  schedule();
})();
