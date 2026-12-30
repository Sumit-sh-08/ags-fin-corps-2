/* ==========================================================================
   AGS Fin Corps — testimonials-scroll.js
   Pinned, scroll-scrubbed client-words wall for the homepage.
   Desktop (>= 961px, no reduced motion): GSAP ScrollTrigger pins the stage;
   the full review wall and centred heading are visible from arrival, then
   the wall gently drifts and scales up past the viewport (and fades) as
   the heading releases — fully reversible.
   Mobile: lightweight, reversible reveals. Reduced motion / no GSAP:
   the static heading + card grid in testimonials-scroll.css remains.
   ========================================================================== */

(function () {
  "use strict";

  var section = document.querySelector("[data-testi-wall]");
  if (!section) return;

  var wall = section.querySelector("[data-tw-wall]");
  var centre = section.querySelector("[data-tw-centre]");
  var logo = section.querySelector("[data-tw-logo]");
  var cards = section.querySelectorAll(".tw-card");
  if (!wall || !centre || !cards.length) return;

  var hasObserver = "IntersectionObserver" in window;
  var lightObserver = null;

  /* Lightweight mobile reveals used when GSAP is not loaded --------------- */
  var cleanupLightReveals = function () {
    if (lightObserver) {
      lightObserver.disconnect();
      lightObserver = null;
    }
    section.classList.remove("is-reveal-ready");
    centre.classList.remove("is-inview");
    cards.forEach(function (card) {
      card.classList.remove("is-inview");
    });
  };

  var initLightReveals = function () {
    /* Tablet only (768-960px): below 768px the CSS marquee replaces the
       wall, so the original cards are hidden and need no reveal. */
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
      { rootMargin: "0px 0px -8% 0px", threshold: 0.06 }
    );
    lightObserver.observe(centre);
    cards.forEach(function (card) {
      lightObserver.observe(card);
    });
  };

  var initWithGsap = function () {
    if (!window.gsap || !window.ScrollTrigger) return;
    cleanupLightReveals();
    gsap.registerPlugin(ScrollTrigger);
    ScrollTrigger.config({ ignoreMobileResize: true });

    var mm = gsap.matchMedia();

    /* Desktop pinned presentation ------------------------------------------- */
    /* Desktop pinned presentation ------------------------------------------- */
    mm.add(
      "(min-width: 961px) and (prefers-reduced-motion: no-preference)",
      function () {
        section.classList.add("is-enhanced");

        /* Heading and the first eleven cards fill the wall from the moment
           the section is reached; scrolling reveals four more comments,
           then drifts the wall and zooms through it to the logo finale. */
        gsap.set(wall, {
          scale: 1,
          autoAlpha: 1,
          transformOrigin: "50% 50%"
        });
        gsap.set(centre, { scale: 1, autoAlpha: 1 });
        if (logo) gsap.set(logo, { scale: 0.8, autoAlpha: 0 });

        /* The last four comments (--12 to --15) start hidden and appear
           one by one as scrolling begins, filling the remaining spaces. */
        var newCards = section.querySelectorAll(
          ".tw-card--12, .tw-card--13, .tw-card--14, .tw-card--15"
        );
        if (newCards.length) {
          gsap.set(newCards, { autoAlpha: 0, y: 28, scale: 0.94 });
        }

        var tl = gsap.timeline({
          defaults: { ease: "power2.inOut" },
          scrollTrigger: {
            trigger: section,
            start: "top top",
            end: function () {
              return "+=" + Math.round(window.innerHeight * 1.8);
            },
            pin: true,
            scrub: 0.5,
            anticipatePin: 1,
            invalidateOnRefresh: true
          }
        });

        /* Reading hold: the full initial wall is on screen from arrival,
           with a gentle continued drift so it keeps moving while you read. */
        tl.to(wall, { scale: 1.1, duration: 1.6, ease: "none" }, 0);

        /* As scrolling begins, the last comments appear one by one */
        if (newCards.length) {
          tl.to(
            newCards,
            {
              autoAlpha: 1,
              y: 0,
              scale: 1,
              duration: 0.55,
              stagger: 0.22,
              ease: "power2.out"
            },
            0.3
          );
        }

        /* Zoom through: the wall scales up past the viewport and fades,
           the centred heading fades out, and the AGS logo appears last,
           centred, as the final frame before the section releases */
        tl.to(wall, { scale: 2.9, duration: 2.2, ease: "power2.in" }, 1.6);
        tl.to(wall, { autoAlpha: 0, duration: 0.9, ease: "power1.in" }, 3.3);
        tl.to(
          centre,
          { scale: 1.08, autoAlpha: 0, duration: 0.7 },
          3.15
        );
        if (logo) {
          tl.to(
            logo,
            { scale: 1, autoAlpha: 1, duration: 0.9, ease: "power2.out" },
            3.7
          );
        }
        tl.to({}, { duration: 0.5 }, 4.6); /* logo hold, then release */

        return function () {
          section.classList.remove("is-enhanced");
          gsap.set(wall, { clearProps: "all" });
          gsap.set(centre, { clearProps: "all" });
          if (logo) gsap.set(logo, { clearProps: "all" });
          if (newCards.length) gsap.set(newCards, { clearProps: "all" });
        };
      }
    );

    /* Mobile / tablet: light reversible reveals, no pinning ------------------ */
    mm.add(
      "(max-width: 960px) and (prefers-reduced-motion: no-preference)",
      function () {
        var tweens = [];

        tweens.push(
          gsap.fromTo(
            centre.children,
            { y: 28, autoAlpha: 0 },
            {
              y: 0,
              autoAlpha: 1,
              duration: 0.8,
              stagger: 0.1,
              ease: "power2.out",
              scrollTrigger: {
                trigger: section,
                start: "top 88%",
                toggleActions: "play none none reverse"
              }
            }
          )
        );

        tweens.push(
          gsap.fromTo(
            cards,
            { y: 30, autoAlpha: 0 },
            {
              y: 0,
              autoAlpha: 1,
              duration: 0.75,
              stagger: 0.09,
              ease: "power2.out",
              scrollTrigger: {
                trigger: wall,
                start: "top 92%",
                toggleActions: "play none none reverse"
              }
            }
          )
        );

        return function () {
          tweens.forEach(function (tw) {
            if (tw.scrollTrigger) tw.scrollTrigger.kill();
            tw.kill();
          });
          gsap.set(section.querySelectorAll(".tw-centre, .tw-card"), {
            clearProps: "all"
          });
        };
      }
    );

    /* Refresh after assets settle (debounced) -------------------------------- */
    var refreshTimer = null;
    var refresh = function () {
      window.clearTimeout(refreshTimer);
      refreshTimer = window.setTimeout(function () {
        ScrollTrigger.refresh();
      }, 120);
    };
    if (document.readyState === "complete") refresh();
    else window.addEventListener("load", refresh, { once: true });
  };

  /* Trust counters: 2,000 -> 5,000 count-up when the heading arrives ------ */
  var initTrustCounters = function () {
    var counters = section.querySelectorAll("[data-trust-count]");
    if (!counters.length) return;

    var reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    if (reduced || !hasObserver) return; /* HTML already shows the final */

    var formatCount = function (node, value) {
      var plain = node.getAttribute("data-format") === "plain";
      var number = plain ? String(value) : value.toLocaleString("en-IN");
      return number + (node.getAttribute("data-suffix") || "");
    };

    var animate = function (node) {
      var startTime = null;
      var duration = 800;
      var tick = function (now) {
        if (startTime === null) startTime = now;
        var progress = Math.min(1, (now - startTime) / duration);
        var eased = 1 - Math.pow(1 - progress, 3);
        var value = Math.round(2000 + 3000 * eased);
        node.textContent = formatCount(node, value);
        if (progress < 1) window.requestAnimationFrame(tick);
      };
      window.requestAnimationFrame(tick);
    };

    var trustObserver = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          animate(entry.target);
          trustObserver.unobserve(entry.target);
        });
      },
      { threshold: 0.4 }
    );

    counters.forEach(function (node) {
      trustObserver.observe(node);
    });
  };
  initTrustCounters();

  /* Mobile marquee (<=767px): accessible label + touch drag --------------- */
  var mobileQuery = window.matchMedia("(max-width: 767px)");
  var mobileTitle = section.querySelector("#testi-title-mobile");

  var syncSectionLabel = function () {
    if (mobileTitle && mobileQuery.matches) {
      section.setAttribute("aria-labelledby", "testi-title-mobile");
    } else {
      section.setAttribute("aria-labelledby", "testi-title");
    }
  };
  syncSectionLabel();
  if (mobileQuery.addEventListener) {
    mobileQuery.addEventListener("change", syncSectionLabel);
  }

  /* Horizontal drag scrubs the CSS animation timeline directly, so the
     rows stay seamless. Vertical page scrolling is untouched
     (touch-action: pan-y on the rows). */
  var initMobileMarquee = function () {
    var rows = section.querySelectorAll(".twm-row");
    if (!rows.length) return;

    /* Pause the CSS marquee while the section is off screen. */
    if (hasObserver) {
      var marqueeObserver = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            section.classList.toggle("is-offscreen", !entry.isIntersecting);
          });
        },
        { threshold: 0 }
      );
      marqueeObserver.observe(section);
    }

    var drag = null;

    var endDrag = function () {
      if (!drag) return;
      drag.row.classList.remove("is-dragging");
      if (drag.anim && drag.anim.playState === "paused") drag.anim.play();
      drag = null;
    };

    rows.forEach(function (row) {
      var track = row.querySelector("[data-twm-track]");
      if (!track) return;

      row.addEventListener(
        "pointerdown",
        function (event) {
          if (!mobileQuery.matches) return;
          if (
            window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ) {
            return;
          }
          if (event.button !== undefined && event.button !== 0) return;

          var animations = track.getAnimations();
          var anim = animations.length ? animations[0] : null;
          if (!anim || !anim.effect) return;

          var timing = anim.effect.getTiming();
          var duration = timing.duration;
          var group = track.querySelector(".twm-group");
          if (!duration || typeof duration !== "number" || !group) return;

          drag = {
            row: row,
            anim: anim,
            startX: event.clientX,
            startTime: anim.currentTime || 0,
            duration: duration,
            groupWidth: group.offsetWidth || 1
          };
          row.classList.add("is-dragging");
          anim.pause();
          if (row.setPointerCapture) {
            try {
              row.setPointerCapture(event.pointerId);
            } catch (error) {
              /* Pointer capture is a progressive enhancement. */
            }
          }
        },
        { passive: true }
      );

      row.addEventListener(
        "pointermove",
        function (event) {
          if (!drag || drag.row !== row) return;
          var dx = event.clientX - drag.startX;
          var next =
            drag.startTime - (dx / drag.groupWidth) * drag.duration;
          drag.anim.currentTime =
            ((next % drag.duration) + drag.duration) % drag.duration;
        },
        { passive: true }
      );

      row.addEventListener("pointerup", endDrag, { passive: true });
      row.addEventListener("pointercancel", endDrag, { passive: true });
    });
  };
  initMobileMarquee();

  if (window.gsap && window.ScrollTrigger) {
    initWithGsap();
  } else {
    initLightReveals();
    document.addEventListener("ags:gsap-ready", initWithGsap, { once: true });
  }
})();
