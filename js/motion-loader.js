/* ==========================================================================
   AGS Fin Corps — motion-loader.js
   Loads GSAP + ScrollTrigger only when the homepage's desktop pinned
   presentations can actually run (>= 961px, motion allowed). Phones,
   tablets and reduced-motion visitors keep the lightweight CSS/IO reveals
   and never download the animation library.
   ========================================================================== */

(function () {
  "use strict";

  var current = document.currentScript;
  var gsapSrc = current && current.getAttribute("data-gsap");
  var scrollTriggerSrc =
    current && current.getAttribute("data-scrolltrigger");
  if (!gsapSrc || !scrollTriggerSrc) return;

  var desktopQuery = window.matchMedia(
    "(min-width: 961px) and (prefers-reduced-motion: no-preference)"
  );
  var loading = false;

  var loadScript = function (src, onDone) {
    var script = document.createElement("script");
    script.src = src;
    script.async = false;
    script.onload = onDone;
    script.onerror = onDone;
    document.head.appendChild(script);
  };

  var announce = function () {
    /* Defer to the next task so library parsing and section setup never
       stack into a single long task on the main thread. */
    window.setTimeout(function () {
      document.dispatchEvent(new CustomEvent("ags:gsap-ready"));
    }, 0);
  };

  var loadMotion = function () {
    if (loading) return;
    loading = true;
    loadScript(gsapSrc, function () {
      loadScript(scrollTriggerSrc, announce);
    });
  };

  if (desktopQuery.matches) loadMotion();

  if (desktopQuery.addEventListener) {
    desktopQuery.addEventListener("change", function (event) {
      if (event.matches) loadMotion();
    });
  }
})();
