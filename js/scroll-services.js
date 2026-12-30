/* ==========================================================================
   AGS Fin Corps — scroll-services.js
   Pinned, scroll-scrubbed presentation of the four financial solutions.
   Desktop (>= 961px, no reduced motion): GSAP ScrollTrigger pins the stage
   and scrubs intro -> Mutual Funds -> GIFT City -> Insurance -> NRI Corner.
   Mobile: lightweight, reversible reveals. Reduced motion / no GSAP:
   the static stacked layout in scroll-services.css remains untouched.
   ========================================================================== */

(function () {
  "use strict";

  var section = document.querySelector("[data-scroll-services]");
  if (!section) return;

  var panels = section.querySelectorAll(".ss-panel");
  var progressButtons = section.querySelectorAll("[data-goto]");
  var progressFill = section.querySelector("[data-ss-fill]");
  if (!panels.length) return;

  var hasObserver = "IntersectionObserver" in window;
  var lightObserver = null;

  /* Lightweight mobile reveals used when GSAP is not loaded --------------- */
  var cleanupLightReveals = function () {
    if (lightObserver) {
      lightObserver.disconnect();
      lightObserver = null;
    }
    section.classList.remove("is-reveal-ready");
    panels.forEach(function (panel) {
      panel.classList.remove("is-inview");
    });
  };

  var initLightReveals = function () {
    /* Tablet only (768-960px): at <=767px panels live in the card deck. */
    if (
      !hasObserver ||
      !window.matchMedia("(min-width: 768px) and (max-width: 960px)").matches ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    section.classList.add("is-reveal-ready");
    lightObserver = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          entry.target.classList.toggle("is-inview", entry.isIntersecting);
        });
      },
      { rootMargin: "0px 0px -10% 0px", threshold: 0.06 }
    );
    panels.forEach(function (panel) {
      lightObserver.observe(panel);
    });
  };

  /* Mobile scrolling playcard deck (<=767px) ------------------------------ */
  var initMobileDeck = function () {
    var deck = section.querySelector("[data-ss-deck]");
    var dots = section.querySelectorAll("[data-ss-deck-dot]");
    if (!deck || !dots.length) return;

    var mobileQuery = window.matchMedia("(max-width: 767px)");
    var reducedQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    var activeIndex = 0;
    var queued = false;
    var inView = false;
    var lastInteract = 0;

    var step = function () {
      if (panels.length < 2) return deck.clientWidth || 1;
      return panels[1].offsetLeft - panels[0].offsetLeft || 1;
    };

    var targetLeft = function (index) {
      var panel = panels[index];
      if (!panel) return 0;
      var left =
        panel.offsetLeft -
        deck.offsetLeft -
        (deck.clientWidth - panel.offsetWidth) / 2;
      return Math.max(0, left);
    };

    var nearestIndex = function () {
      return Math.max(
        0,
        Math.min(panels.length - 1, Math.round(deck.scrollLeft / step()))
      );
    };

    var sync = function () {
      var index = nearestIndex();
      if (index === activeIndex) return;
      activeIndex = index;
      panels.forEach(function (panel, i) {
        panel.classList.toggle("is-deck-active", i === index);
      });
      dots.forEach(function (dot, i) {
        if (i === index) dot.setAttribute("aria-current", "true");
        else dot.removeAttribute("aria-current");
      });
    };

    var goTo = function (index, instant) {
      activeIndex = index;
      sync();
      deck.scrollTo({
        left: targetLeft(index),
        behavior: instant || reducedQuery.matches ? "auto" : "smooth"
      });
    };

    deck.addEventListener(
      "scroll",
      function () {
        if (queued) return;
        queued = true;
        window.requestAnimationFrame(function () {
          sync();
          queued = false;
        });
      },
      { passive: true }
    );

    var markInteract = function () {
      lastInteract = Date.now();
    };
    deck.addEventListener("pointerdown", markInteract, { passive: true });
    deck.addEventListener("pointerup", markInteract, { passive: true });
    deck.addEventListener("wheel", markInteract, { passive: true });

    dots.forEach(function (dot, i) {
      dot.addEventListener("click", function () {
        markInteract();
        goTo(i);
      });
    });

    if (mobileQuery.addEventListener) {
      mobileQuery.addEventListener("change", function () {
        markInteract();
        if (mobileQuery.matches) goTo(nearestIndex(), true);
      });
    }

    /* Continuous drift while the deck is on screen (like the testimonial
       marquee): pauses for a few seconds after any touch, wheel or dot
       interaction, and never runs under prefers-reduced-motion. The rAF
       loop itself only runs while the deck can actually drift (mobile,
       on screen, tab visible) instead of scheduling frames forever. */
    var driftId = null;
    var driftLast = null;

    var driftActive = function () {
      return (
        inView &&
        !document.hidden &&
        mobileQuery.matches &&
        !reducedQuery.matches
      );
    };

    var drift = function (now) {
      if (!driftActive()) {
        driftId = null;
        return;
      }
      driftId = window.requestAnimationFrame(drift);
      if (driftLast === null) driftLast = now;
      var elapsed = Math.min(50, now - driftLast);
      driftLast = now;

      if (
        document.documentElement.classList.contains("is-navigating") ||
        Date.now() - lastInteract < 2500
      ) {
        return;
      }

      var maxLeft = deck.scrollWidth - deck.clientWidth;
      if (maxLeft <= 0) return;
      deck.scrollLeft += (40 * elapsed) / 1000;
      if (deck.scrollLeft >= maxLeft - 1) deck.scrollLeft = 0;
    };

    var startDrift = function () {
      if (driftId === null && driftActive()) {
        driftLast = null;
        driftId = window.requestAnimationFrame(drift);
      }
    };

    var stopDrift = function () {
      if (driftId !== null) {
        window.cancelAnimationFrame(driftId);
        driftId = null;
      }
    };

    if (hasObserver) {
      var deckObserver = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            inView = entry.isIntersecting;
            if (inView) startDrift();
            else stopDrift();
          });
        },
        { threshold: 0.25 }
      );
      deckObserver.observe(section);
    }

    if (mobileQuery.addEventListener) {
      mobileQuery.addEventListener("change", function () {
        if (driftActive()) startDrift();
        else stopDrift();
      });
    }
    if (reducedQuery.addEventListener) {
      reducedQuery.addEventListener("change", function () {
        if (driftActive()) startDrift();
        else stopDrift();
      });
    }
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) stopDrift();
      else startDrift();
    });

    startDrift();

    /* Start centred on the first card once fonts/layout settle. */
    var settle = function () {
      if (mobileQuery.matches) goTo(0, true);
    };
    if (document.readyState === "complete") settle();
    else window.addEventListener("load", settle, { once: true });
  };

  var initWithGsap = function () {
    if (!window.gsap || !window.ScrollTrigger) return;
    cleanupLightReveals();
    gsap.registerPlugin(ScrollTrigger);
    ScrollTrigger.config({ ignoreMobileResize: true });

    var mm = gsap.matchMedia();

    /* Helpers --------------------------------------------------------------- */
    /* Helpers --------------------------------------------------------------- */
    var prepStroke = function (path) {
      if (!path || !path.getTotalLength) return 0;
      var len = path.getTotalLength();
      path.style.strokeDasharray = String(len);
      path.style.strokeDashoffset = String(len);
      return len;
    };

    var prepArcs = function (root) {
      var paths = root.querySelectorAll(".ss-globe__arc, .ss-connect path");
      paths.forEach(prepStroke);
      return paths;
    };

    /* Desktop pinned presentation ------------------------------------------- */
    mm.add(
      "(min-width: 961px) and (prefers-reduced-motion: no-preference)",
      function () {
        section.classList.add("is-enhanced");

        var intro = section.querySelector(".ss-intro");
        var cue = section.querySelector(".ss-cue");
        var copies = section.querySelectorAll(".ss-panel__copy");
        var visuals = section.querySelectorAll(".ss-panel__visual");
        var ambients = section.querySelectorAll(".ss-ambient__layer");

        /* Initial states */
        gsap.set(ambients, { autoAlpha: 0 });
        gsap.set(ambients[0], { autoAlpha: 1 });
        gsap.set(panels, { autoAlpha: 0 });
        copies.forEach(function (copy) {
          gsap.set(copy.children, { y: 44, autoAlpha: 0 });
        });
        gsap.set(visuals, { y: 44, scale: 0.96, autoAlpha: 0 });

        var mfTiles = section.querySelectorAll(".ss-live-tile");
        if (mfTiles.length) gsap.set(mfTiles, { y: 14, autoAlpha: 0 });
        prepArcs(panels[1]);
        prepArcs(panels[3]);

        var giftImg = panels[1].querySelector(".ss-photo img");
        if (giftImg) gsap.set(giftImg, { scale: 1.12 });
        gsap.set(panels[2].querySelectorAll(".ss-ring"), { scale: 0.86, autoAlpha: 0 });
        gsap.set(panels[2].querySelectorAll(".ss-chip"), { y: 16, autoAlpha: 0 });
        gsap.set(panels[3].querySelectorAll(".ss-globe__halo"), {
          scale: 0.4,
          autoAlpha: 0,
          svgOrigin: "335 235"
        });

        var tl = gsap.timeline({
          defaults: { ease: "power2.inOut" },
          scrollTrigger: {
            trigger: section,
            start: "top top",
            end: function () {
              return "+=" + Math.round(tl.duration() * 330);
            },
            pin: true,
            scrub: 0.5,
            anticipatePin: 1,
            invalidateOnRefresh: true,
            onUpdate: function (self) {
              syncProgress(self.progress);
            }
          }
        });

        /* Panel in/out builders (reversible via scrub) */
        var panelIn = function (i, track, span) {
          var at = track || "+=0";
          var drift = span || 3;
          tl.addLabel("svc" + (i + 1), at)
            .to(panels[i], { autoAlpha: 1, duration: 0.5 }, at)
            .to(ambients[i], { autoAlpha: 1, duration: 1.1 }, at)
            .to(
              copies[i].children,
              {
                y: 0,
                autoAlpha: 1,
                duration: 0.85,
                stagger: 0.12
              },
              at + 0.05
            )
            .to(
              visuals[i],
              { y: 0, scale: 1, autoAlpha: 1, duration: 1 },
              at + 0.1
            )
            /* Continuous parallax drift across the whole segment, so the
               presentation keeps moving gently even while "holding". */
            .fromTo(
              copies[i],
              { y: 10 },
              { y: -10, duration: drift, ease: "none" },
              at
            )
            .fromTo(
              visuals[i].children,
              { y: 18 },
              { y: -18, duration: drift, ease: "none" },
              at
            );
          return at;
        };

        var panelOut = function (i, at) {
          tl.to(
            copies[i].children,
            {
              y: -44,
              autoAlpha: 0,
              duration: 0.7,
              stagger: 0.06
            },
            at
          )
            .to(
              visuals[i],
              { y: -32, scale: 0.96, autoAlpha: 0, duration: 0.8 },
              at
            )
            .to(panels[i], { autoAlpha: 0, duration: 0.4 }, at + 0.35)
            .to(ambients[i], { autoAlpha: 0, duration: 0.9 }, at);
        };

        /* Intro -> Mutual Funds */
        tl.addLabel("intro", 0);
        if (cue) tl.to(cue, { autoAlpha: 0, duration: 0.35 }, 0);
        tl.to(
          intro.children,
          { y: -44, autoAlpha: 0, duration: 0.8, stagger: 0.08 },
          0.1
        );

        panelIn(0, 0.95, 3);

        /* Mutual Funds detail: live tiles settle in over the artwork */
        var svc1 = tl.labels.svc1;
        if (mfTiles.length) {
          tl.to(mfTiles, { y: 0, autoAlpha: 1, duration: 0.6, stagger: 0.14, ease: "power2.out" }, svc1 + 0.6);
        }
        tl.to({}, { duration: 0.4 }, svc1 + 1.8); /* reading hold */

        /* Mutual Funds -> GIFT City */
        var t2 = tl.labels.svc1 + 2.2;
        panelOut(0, t2);
        panelIn(1, t2 + 0.45, 3.1);
        var svc2 = tl.labels.svc2;
        if (giftImg) {
          tl.fromTo(
            giftImg,
            { scale: 1.12 },
            { scale: 1.02, duration: 1.8, ease: "none" },
            svc2 + 0.1
          );
        }
        tl.to(
          panels[1].querySelectorAll(".ss-connect path"),
          { strokeDashoffset: 0, duration: 1.3, stagger: 0.18, ease: "power1.inOut" },
          svc2 + 0.55
        );
        tl.to({}, { duration: 0.4 }, svc2 + 1.9);

        /* GIFT City -> Insurance */
        var t3 = svc2 + 2.3;
        panelOut(1, t3);
        panelIn(2, t3 + 0.45, 2.95);
        var svc3 = tl.labels.svc3;
        tl.to(
          panels[2].querySelectorAll(".ss-ring"),
          { scale: 1, autoAlpha: 1, duration: 1, stagger: 0.15, ease: "power2.out" },
          svc3 + 0.35
        ).to(
          panels[2].querySelectorAll(".ss-chip"),
          { y: 0, autoAlpha: 1, duration: 0.6, stagger: 0.16 },
          svc3 + 0.85
        );
        tl.to({}, { duration: 0.4 }, svc3 + 1.75);

        /* Insurance -> NRI Corner */
        var t4 = svc3 + 2.15;
        panelOut(2, t4);
        panelIn(3, t4 + 0.45, 2.8);
        var svc4 = tl.labels.svc4;
        tl.to(
          panels[3].querySelectorAll(".ss-globe__arc"),
          { strokeDashoffset: 0, duration: 1.5, stagger: 0.2, ease: "power1.inOut" },
          svc4 + 0.5
        )
          .to(
            panels[3].querySelectorAll(".ss-globe__halo"),
            {
              scale: 1,
              autoAlpha: 1,
              duration: 0.8,
              ease: "power2.out",
              svgOrigin: "335 235"
            },
            svc4 + 1.5
          )
          .to(
            ".ss-globe",
            { rotation: 2, transformOrigin: "50% 50%", duration: 2, ease: "none" },
            svc4 + 0.4
          );
        tl.to({}, { duration: 0.6 }, svc4 + 2.2); /* final hold, then release */

        tl.set(intro, { visibility: "hidden" }, 1.9);

        /* Progress indicator sync + click-to-scroll */
        var starts = [tl.labels.svc1, tl.labels.svc2, tl.labels.svc3, tl.labels.svc4];
        var total = tl.duration();
        var activeIndex = -1;

        function syncProgress(progress) {
          var time = progress * total;
          var idx = -1;
          for (var i = 0; i < starts.length; i++) {
            if (time >= starts[i] - 0.2) idx = i;
          }
          if (idx !== activeIndex) {
            activeIndex = idx;
            progressButtons.forEach(function (btn, i) {
              if (i === idx) btn.setAttribute("aria-current", "true");
              else btn.removeAttribute("aria-current");
            });
          }
          if (progressFill) {
            var span = idx < 0 ? 0 : (time - starts[0]) / (total - starts[0] || 1);
            progressFill.style.transform =
              "scaleX(" + Math.max(0, Math.min(1, span)).toFixed(4) + ")";
          }
        }

        var onProgressClick = function (event) {
          var i = parseInt(event.currentTarget.getAttribute("data-goto"), 10);
          if (isNaN(i) || !starts[i] && i !== 0) return;
          var st = tl.scrollTrigger;
          if (!st) return;
          var target =
            st.start + ((starts[i] + 0.9) / total) * (st.end - st.start);
          window.scrollTo({ top: target, behavior: "smooth" });
        };

        progressButtons.forEach(function (btn) {
          btn.addEventListener("click", onProgressClick);
        });

        /* Cleanup (matchMedia revert) */
        return function () {
          progressButtons.forEach(function (btn) {
            btn.removeEventListener("click", onProgressClick);
          });
          section.classList.remove("is-enhanced");
          gsap.set([panels, copies, visuals], { clearProps: "all" });
          gsap.set(intro, { clearProps: "all" });
          section
            .querySelectorAll(".ss-globe__arc, .ss-connect path")
            .forEach(function (path) {
              path.style.strokeDasharray = "";
              path.style.strokeDashoffset = "";
            });
        };
      }
    );

    /* Mobile / tablet: light reversible reveals, no pinning ------------------ */
    mm.add(
      "(max-width: 960px) and (prefers-reduced-motion: no-preference)",
      function () {
        var tweens = [];

        panels.forEach(function (panel) {
          var bits = panel.querySelectorAll(
            ".ss-panel__copy > *, .ss-panel__visual"
          );
          tweens.push(
            gsap.fromTo(
              bits,
              { y: 34, autoAlpha: 0 },
              {
                y: 0,
                autoAlpha: 1,
                duration: 0.85,
                stagger: 0.09,
                ease: "power2.out",
                scrollTrigger: {
                  trigger: panel,
                  start: "top 82%",
                  toggleActions: "play none none reverse"
                }
              }
            )
          );
        });

        return function () {
          tweens.forEach(function (tw) {
            if (tw.scrollTrigger) tw.scrollTrigger.kill();
            tw.kill();
          });
          gsap.set(section.querySelectorAll(".ss-panel *"), {
            clearProps: "all"
          });
        };
      }
    );

    /* Refresh after assets settle (debounced so multiple image loads only
       trigger one layout recalculation) -------------------------------------- */
    var refreshTimer = null;
    var refresh = function () {
      window.clearTimeout(refreshTimer);
      refreshTimer = window.setTimeout(function () {
        ScrollTrigger.refresh();
      }, 120);
    };
    if (document.readyState === "complete") refresh();
    else window.addEventListener("load", refresh, { once: true });
    section.querySelectorAll("img").forEach(function (img) {
      if (!img.complete) {
        img.addEventListener("load", refresh, { once: true });
      }
    });
  };

  initMobileDeck();

  if (window.gsap && window.ScrollTrigger) {
    initWithGsap();
  } else {
    initLightReveals();
    document.addEventListener("ags:gsap-ready", initWithGsap, { once: true });
  }
})();
