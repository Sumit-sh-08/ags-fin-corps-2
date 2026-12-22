/* ==========================================================================
   AGS Fin Corp — hero-video.js
   Plays the homepage hero background video (assets/video/hero-bg.mp4)
   while the hero is on screen, layered over the existing photo
   slideshow. The slideshow remains the fallback when playback is not
   allowed: reduced motion, Save-Data, or slow (2G/3G) connections.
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
  if (conn && (conn.saveData || /(^|-)2g$|3g/.test(conn.effectiveType || ""))) {
    return;
  }

  video.addEventListener("playing", function () {
    hero.classList.add("has-video");
  });

  var play = function () {
    var attempt = video.play();
    if (attempt && attempt.catch) attempt.catch(function () {});
  };

  if ("IntersectionObserver" in window) {
    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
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
    play();
  }
})();
