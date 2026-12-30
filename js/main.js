/* ==========================================================================
   AGS Fin Corps — main.js
   Navigation, sticky header, FAQ behaviour and scroll reveals, plus the
   premium motion layer: progress rail, kinetic headline, ambient hero
   canvas, pointer light, tilt/spotlight cards, magnetic buttons and
   animated counters.
   No dependencies. Loaded with "defer".
   ========================================================================== */

(function () {
  "use strict";

  var doc = document;

  var reducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;
  var finePointer = window.matchMedia(
    "(hover: hover) and (pointer: fine)"
  ).matches;
  var hasObserver = "IntersectionObserver" in window;
  var saveData = !!(
    navigator.connection && navigator.connection.saveData
  );

  /* Sticky header + scroll progress -------------------------------------- */
  var header = doc.querySelector("[data-header]");

  var progressBar = null;
  var progressFill = null;

  var makeProgressRail = function () {
    var rail = doc.createElement("div");
    rail.className = "scroll-progress";
    rail.setAttribute("aria-hidden", "true");

    var fill = doc.createElement("div");
    fill.className = "scroll-progress__bar";

    rail.appendChild(fill);
    doc.body.appendChild(rail);

    progressBar = rail;
    progressFill = fill;
  };

  var scrollMax = 0;
  var headerScrolled = false;

  var measureScroll = function () {
    var el = doc.documentElement;
    scrollMax = Math.max(0, el.scrollHeight - el.clientHeight);
  };

  var syncScrollState = function () {
    var y = window.scrollY || window.pageYOffset || 0;

    if (header) {
      var scrolled = y > 8;
      if (scrolled !== headerScrolled) {
        header.classList.toggle("is-scrolled", scrolled);
        headerScrolled = scrolled;
      }
    }

    if (progressFill) {
      var ratio = scrollMax > 0 ? y / scrollMax : 0;
      progressFill.style.setProperty(
        "--p",
        String(ratio < 0 ? 0 : ratio > 1 ? 1 : ratio)
      );
    }
  };

  if (doc.body) makeProgressRail();

  if (header || progressFill) {
    var scrollQueued = false;

    var onScroll = function () {
      if (scrollQueued) return;
      scrollQueued = true;
      window.requestAnimationFrame(function () {
        syncScrollState();
        scrollQueued = false;
      });
    };

    var onResize = function () {
      measureScroll();
      onScroll();
    };

    measureScroll();
    syncScrollState();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });
    window.addEventListener(
      "load",
      function () {
        measureScroll();
        syncScrollState();
      },
      { once: true }
    );

    /* Keep the cached document height fresh when content expands/collapses
       (FAQ items, fonts, images) without reading layout on every scroll frame. */
    if ("ResizeObserver" in window) {
      var bodyObserver = new ResizeObserver(function () {
        measureScroll();
        syncScrollState();
      });
      bodyObserver.observe(doc.body);
    }
  }

  /* Mobile navigation ----------------------------------------------------- */
  var menu = doc.getElementById("mobile-menu");
  var menuOpen = doc.querySelector("[data-menu-open]");

  if (menu && menuOpen) {
    var canUseDialog = typeof menu.showModal === "function";

    if (!canUseDialog) {
      menuOpen.hidden = true;
    } else {
      var openMenu = function () {
        if (!menu.open) menu.showModal();
        menuOpen.setAttribute("aria-expanded", "true");
        doc.documentElement.classList.add("menu-open");
      };

      var closeMenu = function () {
        if (menu.open) menu.close();
      };

      menuOpen.addEventListener("click", openMenu);

      /* Mobile "More" accordion: toggles the calculator list in place. */
      var subToggles = menu.querySelectorAll(".mobile-menu__link--toggle");
      subToggles.forEach(function (toggle) {
        var panel = doc.getElementById(toggle.getAttribute("aria-controls"));
        if (!panel) return;
        toggle.addEventListener("click", function () {
          var expanded = toggle.getAttribute("aria-expanded") === "true";
          toggle.setAttribute("aria-expanded", expanded ? "false" : "true");
          panel.hidden = expanded;
        });
      });

      menu.querySelectorAll("[data-menu-close]").forEach(function (button) {
        button.addEventListener("click", closeMenu);
      });

      menu.querySelectorAll("a").forEach(function (link) {
        link.addEventListener("click", closeMenu);
      });

      /* Clicking the dimmed backdrop closes the panel */
      menu.addEventListener("click", function (event) {
        if (event.target === menu) closeMenu();
      });

      menu.addEventListener("close", function () {
        menuOpen.setAttribute("aria-expanded", "false");
        doc.documentElement.classList.remove("menu-open");
        subToggles.forEach(function (toggle) {
          var panel = doc.getElementById(toggle.getAttribute("aria-controls"));
          toggle.setAttribute("aria-expanded", "false");
          if (panel) panel.hidden = true;
        });
        menuOpen.focus({ preventScroll: true });
      });

      menuOpen.setAttribute("aria-expanded", "false");
    }
  }

  /* Desktop "More" dropdown: click toggles the calculator list ------------ */
  var navDropdown = doc.querySelector(".nav__item--has-dropdown");
  if (navDropdown) {
    var navToggle = navDropdown.querySelector(".nav__link--toggle");
    var navMenu = navDropdown.querySelector(".nav__dropdown");
    if (navToggle && navMenu) {
      var setNavOpen = function (open) {
        navDropdown.classList.toggle("is-open", open);
        navToggle.setAttribute("aria-expanded", open ? "true" : "false");
      };

      navToggle.addEventListener("click", function (event) {
        event.preventDefault();
        setNavOpen(!navDropdown.classList.contains("is-open"));
      });

      doc.addEventListener("click", function (event) {
        if (!navDropdown.contains(event.target)) setNavOpen(false);
      });

      navDropdown.addEventListener("focusout", function () {
        window.setTimeout(function () {
          if (!navDropdown.contains(doc.activeElement)) setNavOpen(false);
        }, 0);
      });

      navDropdown.addEventListener("keydown", function (event) {
        if (event.key === "Escape") {
          setNavOpen(false);
          navToggle.focus();
        } else if (
          event.key === "ArrowDown" &&
          doc.activeElement === navToggle
        ) {
          event.preventDefault();
          setNavOpen(true);
          var firstItem = navMenu.querySelector("a");
          if (firstItem) firstItem.focus();
        }
      });

      navMenu.querySelectorAll("a").forEach(function (link) {
        link.addEventListener("click", function () {
          setNavOpen(false);
        });
      });
    }
  }

  /* FAQ: keep one answer open at a time ----------------------------------- */
  doc.querySelectorAll("[data-faq]").forEach(function (faq) {
    faq.querySelectorAll("details").forEach(function (item) {
      item.addEventListener("toggle", function () {
        if (!item.open) return;
        faq.querySelectorAll("details[open]").forEach(function (other) {
          if (other !== item) other.open = false;
        });
      });
    });
  });

  /* Current year in footer ------------------------------------------------ */
  doc.querySelectorAll("[data-year]").forEach(function (node) {
    node.textContent = String(new Date().getFullYear());
  });

  /* Reveal sections as they enter the viewport ---------------------------- */
  var revealItems = doc.querySelectorAll("[data-reveal], [data-reveal-group]");

  if (revealItems.length && !reducedMotion && hasObserver) {
    try {
      revealItems.forEach(function (item) {
        item.classList.add("reveal-ready");
        if (item.hasAttribute("data-reveal-group")) {
          item.classList.add("reveal-group");
        }
      });

      var revealObserver = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            if (!entry.isIntersecting) return;
            entry.target.classList.add("is-visible");
            revealObserver.unobserve(entry.target);
          });
        },
        { rootMargin: "0px 0px -6% 0px", threshold: 0.08 }
      );

      revealItems.forEach(function (item) {
        revealObserver.observe(item);
      });
    } catch (error) {
      /* Never leave content hidden if anything goes wrong. */
      revealItems.forEach(function (item) {
        item.classList.remove("reveal-ready", "reveal-group", "is-visible");
      });
    }
  }

  /* ==========================================================================
     Motion layer
     ========================================================================== */

  /* Ambient hero canvas: slow-rising wealth motes -------------------------- */
  var initHeroCanvas = function () {
    if (reducedMotion || saveData) return;

    var hero = doc.querySelector(".hero");
    if (!hero) return;

    var canvas = doc.createElement("canvas");
    canvas.className = "hero__canvas";
    canvas.setAttribute("aria-hidden", "true");
    hero.insertBefore(canvas, hero.firstChild);

    var ctx = canvas.getContext("2d");
    if (!ctx) {
      canvas.remove();
      return;
    }

    var palette = [
      "198,160,71",
      "198,160,71",
      "166,124,44",
      "23,70,44"
    ];

    var width = 0;
    var height = 0;
    var motes = [];
    var frameId = null;
    var visible = true;
    var queuedResize = false;
    var lastFrame = 0;

    var makeMote = function (anywhere) {
      var rgb = palette[Math.floor(Math.random() * palette.length)];
      return {
        x: Math.random() * width,
        y: anywhere ? Math.random() * height : height + 12,
        r: 0.7 + Math.random() * 1.7,
        vy: 0.1 + Math.random() * 0.34,
        drift: (Math.random() - 0.5) * 0.16,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.1 + Math.random() * 0.2,
        rgb: rgb
      };
    };

    var seed = function () {
      var count = Math.min(
        36,
        Math.max(16, Math.round((width * height) / 40000))
      );
      motes = [];
      for (var i = 0; i < count; i += 1) motes.push(makeMote(true));
    };

    var resize = function () {
      var rect = hero.getBoundingClientRect();
      var dpr = Math.min(window.devicePixelRatio || 1, 1.5);

      width = Math.max(1, Math.round(rect.width));
      height = Math.max(1, Math.round(rect.height));

      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = width + "px";
      canvas.style.height = height + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      seed();
    };

    /* Capped at ~30fps with time-based movement: the motes stay smooth
       while using a fraction of the CPU/battery of a 60fps canvas. */
    var draw = function (now) {
      if (doc.documentElement.classList.contains("is-navigating")) {
        frameId = null;
        return;
      }
      frameId = window.requestAnimationFrame(draw);

      if (!lastFrame) lastFrame = now - 33;
      var elapsed = Math.min(50, now - lastFrame);
      if (elapsed < 32) return;
      lastFrame = now;
      var step = elapsed / 16.667;

      ctx.clearRect(0, 0, width, height);

      for (var i = 0; i < motes.length; i += 1) {
        var mote = motes[i];

        mote.y -= mote.vy * step;
        mote.phase += 0.007 * step;
        mote.x += (mote.drift + Math.sin(mote.phase) * 0.13) * step;

        if (mote.y < -14 || mote.x < -16 || mote.x > width + 16) {
          motes[i] = makeMote(false);
          continue;
        }

        var alpha =
          mote.alpha * (0.6 + 0.4 * Math.sin(mote.phase * 1.7));

        if (mote.r > 1.7) {
          ctx.globalAlpha = alpha * 0.22;
          ctx.fillStyle = "rgb(" + mote.rgb + ")";
          ctx.beginPath();
          ctx.arc(mote.x, mote.y, mote.r * 3.2, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.globalAlpha = alpha;
        ctx.fillStyle = "rgb(" + mote.rgb + ")";
        ctx.beginPath();
        ctx.arc(mote.x, mote.y, mote.r, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.globalAlpha = 1;
    };

    var start = function () {
      if (frameId === null && visible && !doc.hidden) {
        lastFrame = 0;
        frameId = window.requestAnimationFrame(draw);
      }
    };

    var stop = function () {
      if (frameId !== null) {
        window.cancelAnimationFrame(frameId);
        frameId = null;
      }
    };

    resize();
    start();

    window.addEventListener(
      "resize",
      function () {
        if (queuedResize) return;
        queuedResize = true;
        window.requestAnimationFrame(function () {
          resize();
          queuedResize = false;
        });
      },
      { passive: true }
    );

    doc.addEventListener("visibilitychange", function () {
      if (doc.hidden) stop();
      else start();
    });

    if (hasObserver) {
      var heroObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          visible = entry.isIntersecting;
          hero.classList.toggle("is-offscreen", !visible);
          if (visible) start();
          else stop();
        });
      });
      heroObserver.observe(hero);
    }
  };

  /* Tilt + spotlight cards ------------------------------------------------- */
  var initTiltCards = function () {
    if (!finePointer || reducedMotion) return;

    var cards = doc.querySelectorAll(
      ".service-card, .value-card, .fee-card, .audience-card"
    );

    cards.forEach(function (card) {
      var frameId = null;
      var pointerX = 0;
      var pointerY = 0;

      var apply = function () {
        frameId = null;
        var rect = card.getBoundingClientRect();
        if (!rect.width || !rect.height) return;

        var px = (pointerX - rect.left) / rect.width;
        var py = (pointerY - rect.top) / rect.height;

        card.style.setProperty("--rx", ((0.5 - py) * 6).toFixed(2) + "deg");
        card.style.setProperty("--ry", ((px - 0.5) * 6).toFixed(2) + "deg");
        card.style.setProperty("--mx", (px * 100).toFixed(1) + "%");
        card.style.setProperty("--my", (py * 100).toFixed(1) + "%");
      };

      card.addEventListener(
        "pointerenter",
        function () {
          card.classList.add("is-tilting");
        },
        { passive: true }
      );

      card.addEventListener(
        "pointermove",
        function (event) {
          pointerX = event.clientX;
          pointerY = event.clientY;
          if (frameId === null) frameId = window.requestAnimationFrame(apply);
        },
        { passive: true }
      );

      card.addEventListener("pointerleave", function () {
        if (frameId !== null) {
          window.cancelAnimationFrame(frameId);
          frameId = null;
        }
        card.classList.remove("is-tilting");
        card.style.setProperty("--rx", "0deg");
        card.style.setProperty("--ry", "0deg");
        card.style.setProperty("--mx", "50%");
        card.style.setProperty("--my", "50%");
      });
    });
  };

  /* Magnetic buttons ------------------------------------------------------- */
  var initMagneticButtons = function () {
    if (!finePointer || reducedMotion) return;

    var buttons = doc.querySelectorAll(
      ".hero__actions .btn, .cta-card__actions .btn"
    );

    buttons.forEach(function (button) {
      button.classList.add("is-magnetic");

      var frameId = null;
      var pointerX = 0;
      var pointerY = 0;
      var rect = null;

      var apply = function () {
        frameId = null;
        if (!rect || !rect.width || !rect.height) return;
        var px = (pointerX - rect.left) / rect.width - 0.5;
        var py = (pointerY - rect.top) / rect.height - 0.5;

        button.style.transform =
          "translate3d(" +
          (px * 14).toFixed(1) +
          "px, " +
          (py * 10 - 2).toFixed(1) +
          "px, 0)";
      };

      button.addEventListener(
        "pointerenter",
        function () {
          rect = button.getBoundingClientRect();
          button.classList.remove("is-magnetic-reset");
        },
        { passive: true }
      );

      button.addEventListener(
        "pointermove",
        function (event) {
          pointerX = event.clientX;
          pointerY = event.clientY;
          if (frameId === null) frameId = window.requestAnimationFrame(apply);
        },
        { passive: true }
      );

      button.addEventListener("pointerleave", function () {
        if (frameId !== null) {
          window.cancelAnimationFrame(frameId);
          frameId = null;
        }
        rect = null;
        button.classList.add("is-magnetic-reset");
        button.style.transform = "";
      });

      button.addEventListener("transitionend", function (event) {
        if (event.propertyName === "transform") {
          button.classList.remove("is-magnetic-reset");
        }
      });
    });
  };

  /* Animated counters ------------------------------------------------------ */
  var initCounters = function () {
    var nodes = doc.querySelectorAll("[data-count]");
    if (!nodes.length || !hasObserver) return;

    var format = function (value, decimals) {
      return value.toLocaleString("en-IN", {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals
      });
    };

    var animate = function (node) {
      var target = parseFloat(node.getAttribute("data-count"));
      if (isNaN(target)) return;

      var decimals = parseInt(node.getAttribute("data-decimals") || "0", 10);
      var prefix = node.getAttribute("data-prefix") || "";

      if (reducedMotion) {
        node.textContent = prefix + format(target, decimals);
        return;
      }

      var startTime = null;
      var duration = 1700;

      var tick = function (now) {
        if (startTime === null) startTime = now;
        var progress = Math.min(1, (now - startTime) / duration);
        var eased = progress === 1 ? 1 : 1 - Math.pow(2, -10 * progress);

        node.textContent = prefix + format(target * eased, decimals);

        if (progress < 1) window.requestAnimationFrame(tick);
      };

      window.requestAnimationFrame(tick);
    };

    var counterObserver = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          animate(entry.target);
          counterObserver.unobserve(entry.target);
        });
      },
      { threshold: 0.4 }
    );

    nodes.forEach(function (node) {
      counterObserver.observe(node);
    });
  };

  /* Fast navigation: freeze autonomous motion the moment a same-site
     link is tapped, and prefetch likely next pages while idle so taps
     feel instant instead of staring at the previous page. */
  var initFastNavigation = function () {
    doc.addEventListener(
      "click",
      function (event) {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
          return;
        }
        var target = event.target;
        var link =
          target && target.closest ? target.closest("a[href]") : null;
        if (!link) return;
        if (link.target && link.target !== "_self") return;

        var url;
        try {
          url = new URL(link.href, window.location.href);
        } catch (error) {
          return;
        }
        if (url.origin !== window.location.origin) return;
        if (
          url.pathname === window.location.pathname &&
          url.search === window.location.search
        ) {
          return;
        }
        doc.documentElement.classList.add("is-navigating");
      },
      { capture: true, passive: true }
    );

    /* Intent-based prefetch only: hovering, focusing or touching a nav
       link signals likely navigation, so fetch just that page then.
       (Previously up to six pages were prefetched automatically while
       idle, competing with critical homepage assets during load.) */
    var prefetched = {};

    var prefetchUrl = function (href) {
      if (saveData) return;
      var connection = navigator.connection;
      if (
        connection &&
        (connection.effectiveType === "slow-2g" ||
          connection.effectiveType === "2g")
      ) {
        return;
      }

      var url;
      try {
        url = new URL(href, window.location.href);
      } catch (error) {
        return;
      }
      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname) return;

      var key = url.pathname + url.search;
      if (prefetched[key]) return;
      prefetched[key] = true;

      var prefetch = doc.createElement("link");
      prefetch.rel = "prefetch";
      prefetch.href = url.href;
      doc.head.appendChild(prefetch);
    };

    doc
      .querySelectorAll(".nav__list a[href], .mobile-menu__nav a[href]")
      .forEach(function (link) {
        link.addEventListener("pointerenter", function () {
          prefetchUrl(link.href);
        });
        link.addEventListener("focusin", function () {
          prefetchUrl(link.href);
        });
        link.addEventListener("touchstart", function () {
          prefetchUrl(link.href);
        }, { passive: true });
      });
  };
  initFastNavigation();

  initHeroCanvas();
  initTiltCards();
  initMagneticButtons();
  initCounters();
})();
