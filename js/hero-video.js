/* ==========================================================================
   AGS Fin Corps — hero-video.js
   Plays the homepage hero background video (assets/video/hero-bg.mp4)
   while the hero is on screen, layered over the existing photo
   slideshow. The slideshow remains the fallback when playback is not
   allowed: reduced motion, Save-Data, or slow (2G) connections. Mobile
   browsers often report an effective connection type of "3g" even on
   fast networks, so 3g alone does not block playback here.
   Once the video is actually playing, the hero gains .has-video,
   which hides the slideshow and its synced captions.
   ========================================================================== */

(function () {
  "use strict";

  var hero = document.querySelector(".hero");
  if (!hero) return;
  var video = hero.querySelector(".hero__video");
  if (!video) return;

  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  var conn = navigator.connection || navigator.webkitConnection;
  if (conn && (conn.saveData || /(^|-)2g$/.test(conn.effectiveType || ""))) {
    return;
  }

  /* Mobile browsers (notably iOS Safari) only allow programmatic muted
     autoplay when the muted/playsInline properties are set in JS as
     well as in markup, so set both before any play() call. */
  video.muted = true;
  video.playsInline = true;

  video.addEventListener("playing", function () {
    hero.classList.add("has-video");
  });

  var play = function () {
    var attempt = video.play();
    if (attempt && attempt.catch) attempt.catch(function () {});
  };

  var inView = false;

  if ("IntersectionObserver" in window) {
    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          inView = entry.isIntersecting;
          if (inView) {
            play();
          } else {
            video.pause();
          }
        });
      },
      { threshold: 0.05 }
    );
    observer.observe(hero);
  } else {
    inView = true;
    play();
  }

  /* Stop decoding a hidden tab's video; resume only if still on screen. */
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) {
      video.pause();
    } else if (inView) {
      play();
    }
  });
})();
