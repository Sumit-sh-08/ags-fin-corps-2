/* ==========================================================================
   AGS Fin Corp — live-ticker.js
   Live Nifty 50, Sensex and MCX Gold values for the Mutual Funds artwork
   tiles on the homepage Financial Solutions panel. Data comes from
   TradingView's public scanner endpoint (CORS-enabled, no key needed),
   refreshed every 30 seconds while the panel is on screen. Values shown
   are the latest traded/index levels and can be delayed by the exchange.
   ========================================================================== */

(function () {
  "use strict";

  var art = document.querySelector("[data-live-ticker]");
  if (!art) return;

  var status = art.querySelector("[data-live-status]");

  var SYMBOLS = {
    nifty: { symbol: "NSE:NIFTY", prefix: "", decimals: 2 },
    sensex: { symbol: "BSE:SENSEX", prefix: "", decimals: 2 },
    gold: { symbol: "MCX:GOLD1!", prefix: "₹", decimals: 0 }
  };

  var REFRESH_MS = 30000;
  var inView = false;
  var timer = null;
  var everLoaded = false;

  var numberFmt = function (decimals) {
    return new Intl.NumberFormat("en-IN", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    });
  };

  var setStatus = function (text) {
    if (status) status.textContent = text;
  };

  var updateTile = function (key, data) {
    var tile = art.querySelector('[data-live-symbol="' + key + '"]');
    if (!tile || !data || typeof data.close !== "number") return false;

    var cfg = SYMBOLS[key];
    var valueEl = tile.querySelector("[data-live-value]");
    var changeEl = tile.querySelector("[data-live-change]");
    var fmt = numberFmt(cfg.decimals);

    if (valueEl) valueEl.textContent = cfg.prefix + fmt.format(data.close);

    if (changeEl && typeof data.change_abs === "number") {
      var abs = numberFmt(cfg.decimals).format(Math.abs(data.change_abs));
      var pct =
        typeof data.change === "number"
          ? " (" + Math.abs(data.change).toFixed(2) + "%)"
          : "";
      changeEl.textContent =
        (data.change_abs < 0 ? "▼ " : "▲ ") + abs + pct;
    }

    tile.classList.remove("is-up", "is-down");
    tile.classList.add(
      typeof data.change_abs === "number" && data.change_abs < 0
        ? "is-down"
        : "is-up"
    );
    return true;
  };

  var fetchOne = function (key) {
    var url =
      "https://scanner.tradingview.com/symbol?symbol=" +
      encodeURIComponent(SYMBOLS[key].symbol) +
      "&fields=close,change,change_abs,description";
    return fetch(url, { credentials: "omit" })
      .then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.json();
      })
      .then(function (data) {
        return updateTile(key, data);
      });
  };

  var refresh = function () {
    if (document.hidden) return;
    var keys = Object.keys(SYMBOLS);
    Promise.allSettled(keys.map(fetchOne)).then(function (results) {
      var ok = results.some(function (r) {
        return r.status === "fulfilled" && r.value;
      });
      var time = new Date().toLocaleTimeString("en-IN", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: true
      });
      if (ok) {
        everLoaded = true;
        setStatus(
          "Live · updated " + time + " · Gold: MCX futures (₹/10g)"
        );
      } else {
        setStatus(
          everLoaded
            ? "Live feed hiccup — showing last values, retrying…"
            : "Live feed unavailable right now — retrying…"
        );
      }
    });
  };

  var start = function () {
    if (timer) return;
    refresh();
    timer = window.setInterval(refresh, REFRESH_MS);
  };

  if ("IntersectionObserver" in window) {
    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          inView = entry.isIntersecting;
          if (inView) start();
        });
      },
      { threshold: 0.15, rootMargin: "800px 0px 800px 0px" }
    );
    observer.observe(art);
  } else {
    inView = true;
    start();
  }

  document.addEventListener("visibilitychange", function () {
    if (!document.hidden && inView) refresh();
  });
})();
