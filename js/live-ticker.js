/* ==========================================================================
   AGS Fin Corp — live-ticker.js
   Live Nifty 50, Sensex and MCX Gold values for the Mutual Funds artwork
   tiles on the homepage Financial Solutions panel, plus indexed
   performance lines drawn over the chart box printed in the artwork.
   Data comes from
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
      "&fields=close,change,change_abs,description,Perf.Y,Perf.6M,Perf.3M,Perf.1M,Perf.W";
    return fetch(url, { credentials: "omit" })
      .then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.json();
      })
      .then(function (data) {
        return { key: key, data: data, ok: updateTile(key, data) };
      });
  };

  /* Graph inside the artwork: each index as an indexed-performance line
     over the last year. Scanner Perf.* fields give the % return over
     each trailing horizon, which converts to sampled price levels at
     those dates; every series is normalised to 0% one year ago so the
     three indices share one axis. Plot area matches the chart box
     printed in mfplay.svg (x276-566, y118-224 in 640x400 coords). */
  var HORIZONS = [
    { field: "Perf.Y", days: 365 },
    { field: "Perf.6M", days: 182 },
    { field: "Perf.3M", days: 91 },
    { field: "Perf.1M", days: 30 },
    { field: "Perf.W", days: 7 }
  ];
  var PLOT = { x0: 276, x1: 566, y0: 118, y1: 224 };

  var seriesFor = function (data) {
    if (!data || typeof data["Perf.Y"] !== "number") return null;
    var perfY = data["Perf.Y"];
    var points = [{ days: 365, pct: 0 }];
    HORIZONS.forEach(function (h) {
      var perf = data[h.field];
      if (typeof perf !== "number" || h.days === 365) return;
      var pct =
        ((1 + perfY / 100) / (1 + perf / 100) - 1) * 100;
      points.push({ days: h.days, pct: pct });
    });
    points.push({ days: 0, pct: perfY });
    return points;
  };

  var drawChart = function (byKey) {
    var series = {};
    var all = [0];
    Object.keys(SYMBOLS).forEach(function (key) {
      var pts = seriesFor(byKey[key]);
      if (pts && pts.length > 2) {
        series[key] = pts;
        pts.forEach(function (p) {
          all.push(p.pct);
        });
      }
    });
    var keys = Object.keys(series);
    if (!keys.length) return;

    var min = Math.min.apply(null, all);
    var max = Math.max.apply(null, all);
    var pad = (max - min) * 0.15 + 0.5;
    min -= pad;
    max += pad;
    var xFor = function (days) {
      return PLOT.x0 + (1 - Math.sqrt(days / 365)) * (PLOT.x1 - PLOT.x0);
    };
    var yFor = function (pct) {
      return PLOT.y0 + ((max - pct) / (max - min)) * (PLOT.y1 - PLOT.y0);
    };
    var r1 = function (n) {
      return Math.round(n * 10) / 10;
    };

    keys.forEach(function (key) {
      var line = art.querySelector('[data-chart-line="' + key + '"]');
      var tip = art.querySelector('[data-chart-tip="' + key + '"]');
      if (!line) return;
      var pts = series[key];
      line.setAttribute(
        "d",
        pts
          .map(function (p, i) {
            return (i === 0 ? "M" : "L") + r1(xFor(p.days)) + " " + r1(yFor(p.pct));
          })
          .join(" ")
      );
      if (tip) {
        var last = pts[pts.length - 1];
        tip.setAttribute("cx", r1(xFor(last.days)));
        tip.setAttribute("cy", r1(yFor(last.pct)));
      }
    });

    var zeroY = r1(yFor(0));
    var zeroLine = art.querySelector("[data-chart-zero]");
    var zeroLabel = art.querySelector("[data-chart-zero-label]");
    if (zeroLine) {
      zeroLine.setAttribute("y1", zeroY);
      zeroLine.setAttribute("y2", zeroY);
    }
    if (zeroLabel) zeroLabel.setAttribute("y", zeroY - 4);
    art.classList.add("is-chart-live");
  };

  var refresh = function () {
    if (document.hidden) return;
    var keys = Object.keys(SYMBOLS);
    Promise.allSettled(keys.map(fetchOne)).then(function (results) {
      var byKey = {};
      var ok = false;
      results.forEach(function (r) {
        if (r.status === "fulfilled" && r.value) {
          byKey[r.value.key] = r.value.data;
          if (r.value.ok) ok = true;
        }
      });
      drawChart(byKey);
      var time = new Date().toLocaleTimeString("en-IN", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: true
      });
      if (ok) {
        everLoaded = true;
        setStatus(
          "Live · updated " +
            time +
            " · Graph: indices vs 1 year ago · Gold: MCX futures (₹/10g)"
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
