/* ==========================================================================
   AGS Fin Corp — mutual-funds-scroll.js
   Drives the Mutual Funds "What's included" pop-up card deck.

   As the visitor scrolls down, the card stage pins beneath the header and
   each card pops up over the one before it, with earlier cards easing back
   into the stack. Scrolling back up plays the stack in reverse.

   The static grid is the default; this script adds .is-pop and manages
   the scroll runway, sticky position and per-card progress variables.
   It stays disabled under prefers-reduced-motion and restores the plain
   grid if the visitor switches to reduced motion while on the page.
   ========================================================================== */

(function () {
  "use strict";

  var stack = document.querySelector("[data-mf-stack]");
  if (!stack) return;

  var stage = stack.querySelector(".mf-stack__stage");
  if (!stage) return;

  var cards = Array.prototype.slice.call(
    stage.querySelectorAll(".mf-stack__card")
  );
  if (cards.length < 2) return;

  var header = document.querySelector("[data-header]");
  var reducedQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

  var active = false;
  var stageObserver = null;
  var rafId = 0;
  var resizeTimer = 0;
  var pinStart = 0;
  var duration = 0;
  var transition = 0;
  var transitionGap = 0;

  var clamp = function (value, lo, hi) {
    return Math.min(hi, Math.max(lo, value));
  };

  var easeOutCubic = function (t) {
    return 1 - Math.pow(1 - t, 3);
  };

  var currentScrollY = function () {
    return window.scrollY || window.pageYOffset || 0;
  };

  var clearStyles = function () {
    stack.style.removeProperty("height");
    stack.style.removeProperty("--mf-stick-top");
    cards.forEach(function (card) {
      card.style.removeProperty("--mf-progress");
      card.style.removeProperty("--mf-opacity");
      card.style.removeProperty("--mf-depth");
    });
  };

  var measure = function () {
    var vh = window.innerHeight || document.documentElement.clientHeight;
    var headerH = header ? header.offsetHeight : 0;
    var stageH = stage.offsetHeight;
    if (!stageH) return;

    /* Scroll runway: each incoming card pops up over one full segment,
       then the settled card holds briefly before the next card starts. A
       final hold lets the completed stack rest before it unpins. */
    transition = clamp(Math.round(vh * 0.58), 340, 560);
    transitionGap = Math.round(transition * 0.28);
    var hold = clamp(Math.round(vh * 0.38), 200, 380);
    duration =
      (cards.length - 1) * transition +
      (cards.length - 2) * transitionGap +
      hold;

    /* Sit the stage comfortably below the sticky header, biased toward
       the upper part of the viewport so incoming cards have room below. */
    var available = Math.max(0, vh - headerH - stageH);
    var stickTop = Math.round(headerH + Math.max(18, available * 0.32));
    if (stickTop + stageH > vh - 12) {
      stickTop = Math.max(headerH + 10, vh - stageH - 12);
    }

    stack.style.setProperty("--mf-stick-top", stickTop + "px");
    stack.style.height = Math.round(stageH + duration) + "px";

    var stackTop = stack.getBoundingClientRect().top + currentScrollY();
    pinStart = stackTop - stickTop;
  };

  var update = function () {
    if (!active) return;

    var scrolled = clamp(currentScrollY() - pinStart, 0, duration);
    var eased = [];
    var i;

    for (i = 0; i < cards.length; i++) {
      if (i === 0) {
        eased[i] = 1;
      } else {
        var startAt = (i - 1) * (transition + transitionGap);
        var t = (scrolled - startAt) / transition;
        eased[i] = easeOutCubic(clamp(t, 0, 1));
      }
    }

    for (i = 0; i < cards.length; i++) {
      var depth = 0;
      for (var j = i + 1; j < cards.length; j++) {
        depth += eased[j];
      }
      /* Fade in quickly at the start of the rise so the incoming card
         covers the previous one cleanly instead of ghosting through it. */
      var opacity = Math.min(1, eased[i] * 8);
      cards[i].style.setProperty("--mf-progress", eased[i].toFixed(3));
      cards[i].style.setProperty("--mf-opacity", opacity.toFixed(3));
      cards[i].style.setProperty("--mf-depth", depth.toFixed(3));
    }
  };

  var queueUpdate = function () {
    if (!active || rafId) return;
    rafId = window.requestAnimationFrame(function () {
      rafId = 0;
      update();
    });
  };

  var refresh = function () {
    if (!active) return;
    measure();
    update();
  };

  var onResize = function () {
    if (!active) return;
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(refresh, 80);
  };

  var enable = function () {
    if (active) return;
    active = true;

    stack.classList.add("is-pop");
    measure();
    update();

    window.addEventListener("scroll", queueUpdate, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });
    window.addEventListener("orientationchange", onResize, { passive: true });
    window.addEventListener("load", onResize, { once: true });

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () {
        if (active) refresh();
      });
    }

    if ("ResizeObserver" in window) {
      stageObserver = new ResizeObserver(function () {
        if (active) refresh();
      });
      stageObserver.observe(stage);
    }
  };

  var disable = function () {
    if (!active) return;
    active = false;

    window.clearTimeout(resizeTimer);
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    if (stageObserver) {
      stageObserver.disconnect();
      stageObserver = null;
    }

    window.removeEventListener("scroll", queueUpdate);
    window.removeEventListener("resize", onResize);
    window.removeEventListener("orientationchange", onResize);

    stack.classList.remove("is-pop");
    clearStyles();
  };

  var syncMotionPreference = function () {
    if (reducedQuery.matches) {
      disable();
    } else {
      enable();
    }
  };

  syncMotionPreference();

  if (reducedQuery.addEventListener) {
    reducedQuery.addEventListener("change", syncMotionPreference);
  } else if (reducedQuery.addListener) {
    reducedQuery.addListener(syncMotionPreference);
  }
})();
