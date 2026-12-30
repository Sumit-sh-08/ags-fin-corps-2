/* ==========================================================================
   AGS Fin Corps — tools.js
   Interactive financial tools: SIP growth, retirement corpus and home-loan
   EMI, plus the personalised Plan Studio (saved locally in the browser).

   Everything here is first-party, dependency-free and works by updating
   existing DOM text — no innerHTML anywhere.
   ========================================================================== */

(function () {
  "use strict";

  var doc = document;

  var reducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;

  var hasObserver = "IntersectionObserver" in window;

  /* ------------------------------------------------------------------
     Formatting helpers
     ------------------------------------------------------------------ */

  var el = function (id) {
    return doc.getElementById(id);
  };

  var num = function (id) {
    var node = el(id);
    return node ? parseFloat(node.value) : 0;
  };

  var formatINR = function (value) {
    return "₹" + Math.round(value).toLocaleString("en-IN");
  };

  var trimNumber = function (value) {
    return String(Math.round(value * 100) / 100);
  };

  var compactINR = function (value) {
    if (value >= 1e7) return "₹" + trimNumber(value / 1e7) + " Cr";
    if (value >= 1e5) return "₹" + trimNumber(value / 1e5) + " L";
    if (value >= 1e3) return "₹" + trimNumber(value / 1e3) + " K";
    return formatINR(value);
  };

  var pluralYears = function (value) {
    return value + (value === 1 ? " year" : " years");
  };

  var percentLabel = function (value, suffix) {
    return trimNumber(value) + (suffix || "% a year");
  };

  /* ------------------------------------------------------------------
     Animated number tweening
     ------------------------------------------------------------------ */

  var tweenText = function (node, to, format) {
    if (!node) return;

    var from = parseFloat(node.getAttribute("data-value"));
    var token;

    if (isNaN(from)) from = to;

    node.setAttribute("data-value", String(to));

    if (reducedMotion || from === to) {
      node.textContent = format(to);
      return;
    }

    token = (node.__tweenToken || 0) + 1;
    node.__tweenToken = token;

    var startTime = null;
    var duration = 560;

    var tick = function (now) {
      if (node.__tweenToken !== token) return;
      if (startTime === null) startTime = now;

      var progress = Math.min(1, (now - startTime) / duration);
      var eased = 1 - Math.pow(1 - progress, 3);

      node.textContent = format(from + (to - from) * eased);

      if (progress < 1) window.requestAnimationFrame(tick);
    };

    window.requestAnimationFrame(tick);
  };

  /* ------------------------------------------------------------------
     Range controls: filled track + live output labels
     ------------------------------------------------------------------ */

  var syncRange = function (input) {
    var min = parseFloat(input.min);
    var max = parseFloat(input.max);
    var value = parseFloat(input.value);
    var ratio = max > min ? (value - min) / (max - min) : 0;

    input.style.setProperty("--fill", (ratio * 100).toFixed(2) + "%");
  };

  var outputFormatters = {
    "sip-monthly": function (v) { return formatINR(v); },
    "sip-years": function (v) { return pluralYears(v); },
    "sip-rate": function (v) { return percentLabel(v); },
    "sip-stepup": function (v) {
      return v === 0 ? "No step-up" : v + "% each year";
    },
    "ret-age": function (v) { return pluralYears(v); },
    "ret-expense": function (v) { return formatINR(v); },
    "ret-savings": function (v) { return compactINR(v); },
    "ret-retire-age": function (v) { return pluralYears(v); },
    "ret-inflation": function (v) { return percentLabel(v); },
    "ret-rate": function (v) { return percentLabel(v); },
    "ret-post-rate": function (v) { return percentLabel(v); },
    "loan-amount": function (v) { return compactINR(v); },
    "loan-rate": function (v) { return percentLabel(v); },
    "loan-years": function (v) { return pluralYears(v); },
    "swp-corpus": function (v) { return compactINR(v); },
    "swp-monthly": function (v) { return formatINR(v); },
    "swp-years": function (v) { return pluralYears(v); },
    "swp-rate": function (v) { return percentLabel(v); },
    "marriage-cost": function (v) { return compactINR(v); },
    "marriage-years": function (v) { return pluralYears(v); },
    "marriage-inflation": function (v) { return percentLabel(v); },
    "marriage-return": function (v) { return percentLabel(v); },
    "education-cost": function (v) { return compactINR(v); },
    "education-years": function (v) { return pluralYears(v); },
    "education-inflation": function (v) { return percentLabel(v); },
    "education-return": function (v) { return percentLabel(v); },
    "delay-monthly": function (v) { return formatINR(v); },
    "delay-years": function (v) { return pluralYears(v); },
    "delay-horizon": function (v) { return pluralYears(v); },
    "delay-return": function (v) { return percentLabel(v); },
    "ls-lumpsum": function (v) { return compactINR(v); },
    "ls-monthly": function (v) { return formatINR(v); },
    "ls-years": function (v) { return pluralYears(v); },
    "ls-rate": function (v) { return percentLabel(v); },
    "ls-stepup": function (v) { return v === 0 ? "No step-up" : v + "% each year"; },
    "stp-amount": function (v) { return compactINR(v); },
    "stp-years": function (v) { return pluralYears(v); },
    "stp-debt-rate": function (v) { return percentLabel(v); },
    "stp-equity-rate": function (v) { return percentLabel(v); },
    "plan-horizon": function (v) { return pluralYears(v); },
    "plan-target": function (v) { return compactINR(v); },
    "plan-capacity": function (v) { return formatINR(v); }
  };

  var syncOutput = function (input) {
    var out = el(input.id + "-out");
    var format = outputFormatters[input.id];
    if (out && format) out.textContent = format(parseFloat(input.value));

    /* Keep manual amount entries in step with their sliders (unless the
       visitor is typing in one right now) */
    var manualIds = {
      "sip-monthly": "sip-amount-input",
      "swp-monthly": "swp-monthly-input",
      "swp-corpus": "swp-corpus-input",
      "marriage-cost": "marriage-cost-input",
      "education-cost": "education-cost-input",
      "delay-monthly": "delay-monthly-input",
      "ls-lumpsum": "ls-lumpsum-input",
      "ls-monthly": "ls-monthly-input",
      "stp-amount": "stp-amount-input"
    };
    if (manualIds[input.id]) {
      var manual = el(manualIds[input.id]);
      if (manual && doc.activeElement !== manual) {
        manual.value = formatINR(parseFloat(input.value)).slice(1);
      }
    }
  };

  var syncAllRanges = function () {
    doc.querySelectorAll('input[type="range"]').forEach(function (input) {
      syncRange(input);
      syncOutput(input);
    });
  };

  /* ------------------------------------------------------------------
     Donut charts
     ------------------------------------------------------------------ */

  var DONUT_C = 2 * Math.PI * 52; /* ≈ 326.73 */

  var setDonut = function (root, fractionA, fractionB) {
    if (!root) return;

    var segA = root.querySelector(".donut__seg--a");
    var segB = root.querySelector(".donut__seg--b");
    var a = Math.max(0, Math.min(1, fractionA || 0));
    var b = Math.max(0, Math.min(1 - a, fractionB || 0));

    if (segA) {
      segA.style.strokeDasharray = a * DONUT_C + " " + DONUT_C;
    }

    if (segB) {
      segB.style.strokeDasharray = b * DONUT_C + " " + DONUT_C;
      segB.style.strokeDashoffset = -(a * DONUT_C);
    }
  };

  /* ------------------------------------------------------------------
     Debounced live-region announcements
     ------------------------------------------------------------------ */

  var statusTimers = {};

  var announce = function (key, text) {
    window.clearTimeout(statusTimers[key]);
    statusTimers[key] = window.setTimeout(function () {
      var region = doc.querySelector('[data-status="' + key + '"]');
      if (region) region.textContent = text;
    }, 850);
  };

  /* ==================================================================
     1. SIP growth
     ================================================================== */

  var calcSip = function (monthly, years, annualRate, stepUpPct) {
    /* Effective monthly rate: (1 + annual)^(1/12) − 1, so 12 monthly
       compounding periods reproduce the assumed annual return exactly */
    var rate = Math.pow(1 + annualRate / 100, 1 / 12) - 1;
    var months = Math.round(years * 12);
    var balance = 0;
    var invested = 0;
    var yearly = [];
    var yearlyInvested = [];
    var month;

    for (month = 1; month <= months; month += 1) {
      var contribution =
        monthly * Math.pow(1 + stepUpPct / 100, Math.floor((month - 1) / 12));

      balance = (balance + contribution) * (1 + rate);
      invested += contribution;

      if (month % 12 === 0) {
        yearly.push(balance);
        yearlyInvested.push(invested);
      }
    }

    return {
      corpus: balance,
      invested: invested,
      gains: balance - invested,
      yearly: yearly,
      yearlyInvested: yearlyInvested
    };
  };

  /* Year-wise stacked bars (ET Money style): invested at the bottom,
     estimated returns stacked on top, final value labelled */
  var barsGroup = el("sip-bars");
  var barsPrimed = false;

  var renderStackedBars = function (group, bottomArr, totalArr, titleFor) {
    if (!group || !totalArr.length) return;

    var plotL = 56;
    var plotR = 590;
    var plotT = 36;
    var plotB = 222;
    var plotH = plotB - plotT;
    var max = 0;
    var count = totalArr.length;
    var slot = (plotR - plotL) / count;
    var barW = Math.max(4, Math.min(30, slot * 0.62));
    var labelEvery = count <= 10 ? 1 : Math.ceil(count / 8);
    var parts = [];
    var i;
    var k;

    for (k = 0; k < count; k += 1) {
      if (totalArr[k] > max) max = totalArr[k];
    }
    if (max <= 0) max = 1;

    for (i = 0; i <= 5; i += 1) {
      var gy = plotB - (i * plotH) / 5;
      parts.push(
        '<line class="sip-chart__grid" x1="' + plotL + '" y1="' + gy.toFixed(1) +
          '" x2="' + plotR + '" y2="' + gy.toFixed(1) + '"/>'
      );
      parts.push(
        '<text class="sip-chart__axis" x="' + (plotL - 8) + '" y="' +
          (gy + 4).toFixed(1) + '" text-anchor="end">' +
          (i === 0 ? "0" : compactINR((max * i) / 5)) +
          "</text>"
      );
    }

    for (k = 0; k < count; k += 1) {
      var bottomK = bottomArr && bottomArr[k] ? bottomArr[k] : 0;
      var hBottom = (bottomK / max) * plotH;
      var hTotal = (totalArr[k] / max) * plotH;
      var x = plotL + slot * k + (slot - barW) / 2;
      var yTop = plotB - hTotal;
      var yMid = plotB - hBottom;
      var cx = x + barW / 2;

      parts.push('<g class="sip-bar-g">');
      parts.push("<title>" + titleFor(k, bottomK, Math.max(0, totalArr[k] - bottomK)) + "</title>");
      if (hBottom > 0) {
        parts.push(
          '<rect class="sip-bar sip-bar--invested" x="' + x.toFixed(1) +
            '" y="' + yMid.toFixed(1) + '" width="' + barW.toFixed(1) +
            '" height="' + hBottom.toFixed(1) + '" rx="2"/>'
        );
      }
      if (hTotal > hBottom) {
        parts.push(
          '<rect class="sip-bar sip-bar--gains" x="' + x.toFixed(1) +
            '" y="' + yTop.toFixed(1) + '" width="' + barW.toFixed(1) +
            '" height="' + (hTotal - hBottom).toFixed(1) + '" rx="2"/>'
        );
      }
      if (k % labelEvery === 0 || k === count - 1) {
        parts.push(
          '<text class="sip-chart__axis" x="' + cx.toFixed(1) + '" y="' +
            (plotB + 18) + '" text-anchor="middle">' + (k + 1) + "Y</text>"
        );
      }
      if (k === count - 1) {
        parts.push(
          '<text class="sip-chart__value" x="' + cx.toFixed(1) + '" y="' +
            (yTop - 8).toFixed(1) + '" text-anchor="middle">' +
            compactINR(totalArr[k]) +
            "</text>"
        );
      }
      parts.push("</g>");
    }

    group.innerHTML = parts.join("");
  };

  var updateBars = function (yearly, yearlyInvested) {
    renderStackedBars(barsGroup, yearlyInvested, yearly, function (k, invested, gains) {
      return "Year " + (k + 1) + ": " + formatINR(invested) +
        " invested, " + formatINR(gains) + " estimated returns";
    });
  };

  var primeBars = function () {
    if (barsPrimed || !barsGroup || reducedMotion) return;
    barsPrimed = true;
    barsGroup.classList.add("is-primed");
    updateSip();
    window.setTimeout(function () {
      barsGroup.classList.remove("is-primed");
    }, 1300);
  };

  /* Manual amount entry: typing a figure drives the slider (and the
     calculation); values are clamped to the slider range for the mode */
  var sipAmountInput = el("sip-amount-input");
  if (sipAmountInput) {
    var commitManualAmount = function (format) {
      var slider = el("sip-monthly");
      if (!slider) return;

      var value = parseFloat(
        sipAmountInput.value.replace(/[^0-9.]/g, "")
      );

      if (isNaN(value)) {
        syncRange(slider);
        syncOutput(slider);
        return;
      }

      value = Math.min(
        parseFloat(slider.max),
        Math.max(parseFloat(slider.min), value)
      );
      slider.value = String(value);
      value = parseFloat(slider.value); /* adopt slider's step-snapped value */
      syncRange(slider);
      syncOutput(slider);
      updateSip();

      if (format) sipAmountInput.value = formatINR(value).slice(1);
    };

    sipAmountInput.addEventListener("input", function () {
      commitManualAmount(false);
    });
    sipAmountInput.addEventListener("change", function () {
      commitManualAmount(true);
    });
    sipAmountInput.addEventListener("blur", function () {
      commitManualAmount(true);
    });
  }

  /* Quick duration presets (5Y / 10Y / 15Y / 20Y / 30Y chips) */
  doc.querySelectorAll("[data-sip-years]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var input = el("sip-years");
      if (!input) return;
      input.value = btn.getAttribute("data-sip-years");
      syncRange(input);
      syncOutput(input);
      updateSip();
    });
  });

  /* Mode toggle (ET Money style): start from a known monthly SIP, or
     solve the monthly SIP needed to reach a goal amount */
  var sipMode = "amount";
  var sipModeValues = { amount: 25000, goal: 5000000 };
  var sipModeRanges = {
    amount: {
      min: 500, max: 200000, step: 500,
      label: "Monthly investment", scaleMin: "₹500", scaleMax: "₹2 L"
    },
    goal: {
      min: 100000, max: 10000000, step: 10000,
      label: "Goal amount", scaleMin: "₹1 L", scaleMax: "₹1 Cr"
    }
  };

  var solveSipForGoal = function (goal, years, annualRate, stepUpPct) {
    var lo = 0;
    var hi = Math.max(goal, 1);
    var guard = 0;

    while (calcSip(hi, years, annualRate, stepUpPct).corpus < goal && guard < 40) {
      hi *= 2;
      guard += 1;
    }
    for (guard = 0; guard < 60; guard += 1) {
      var mid = (lo + hi) / 2;
      if (calcSip(mid, years, annualRate, stepUpPct).corpus < goal) {
        lo = mid;
      } else {
        hi = mid;
      }
    }
    return Math.round((lo + hi) / 2);
  };

  var setSipMode = function (mode) {
    if (!sipModeRanges[mode]) return;
    var input = el("sip-monthly");
    if (!input) return;

    sipModeValues[sipMode] = parseFloat(input.value);
    sipMode = mode;

    var range = sipModeRanges[mode];
    input.min = String(range.min);
    input.max = String(range.max);
    input.step = String(range.step);
    input.value = String(sipModeValues[mode]);

    var label = el("sip-monthly-label");
    if (label) label.textContent = range.label;
    var manual = el("sip-amount-input");
    if (manual) manual.setAttribute("aria-label", range.label + " amount");
    var scaleMin = el("sip-min-label");
    if (scaleMin) scaleMin.textContent = range.scaleMin;
    var scaleMax = el("sip-max-label");
    if (scaleMax) scaleMax.textContent = range.scaleMax;

    doc.querySelectorAll("[data-sip-mode]").forEach(function (btn) {
      var isActive = btn.getAttribute("data-sip-mode") === mode;
      btn.classList.toggle("is-active", isActive);
      btn.setAttribute("aria-pressed", isActive ? "true" : "false");
    });

    syncRange(input);
    syncOutput(input);
    updateSip();
  };

  doc.querySelectorAll("[data-sip-mode]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      setSipMode(btn.getAttribute("data-sip-mode"));
    });
  });

  var updateSip = function () {
    var amount = num("sip-monthly");
    var years = num("sip-years");
    var rate = num("sip-rate");
    var stepUp = num("sip-stepup");
    var goalMode = sipMode === "goal";

    var monthly = goalMode
      ? solveSipForGoal(amount, years, rate, stepUp)
      : amount;
    var result = calcSip(monthly, years, rate, stepUp);
    var gainsPct =
      result.corpus > 0 ? (result.gains / result.corpus) * 100 : 0;

    var heroLabel = el("sip-hero-label");
    if (heroLabel) {
      heroLabel.textContent = goalMode
        ? "Monthly SIP needed"
        : "Estimated corpus";
    }

    tweenText(
      el("sip-corpus"),
      goalMode ? monthly : result.corpus,
      formatINR
    );
    tweenText(el("sip-invested"), result.invested, formatINR);
    tweenText(el("sip-gains"), result.gains, formatINR);
    tweenText(el("sip-gains-pct"), gainsPct, function (value) {
      return Math.round(value) + "%";
    });

    var hint = el("sip-hero-hint");
    if (hint) {
      hint.textContent = goalMode
        ? "to reach " + formatINR(amount) + " in " + pluralYears(years)
        : "at the end of " + pluralYears(years);
    }

    var end = el("sip-curve-end");
    if (end) {
      end.textContent = "Year " + years + " · " + formatINR(result.corpus);
    }

    setDonut(
      doc.querySelector("#panel-sip .donut"),
      result.corpus > 0 ? result.invested / result.corpus : 0,
      result.corpus > 0 ? result.gains / result.corpus : 0
    );

    updateBars(result.yearly, result.yearlyInvested);

    var multiple = el("sip-multiple");
    if (multiple) {
      var ratio =
        result.invested > 0 ? result.corpus / result.invested : 0;
      multiple.textContent =
        "₹1 invested → ₹" +
        (Math.round(ratio * 100) / 100) +
        " estimated";
    }

    doc.querySelectorAll("[data-sip-years]").forEach(function (btn) {
      var isActive = parseFloat(btn.getAttribute("data-sip-years")) === years;
      btn.classList.toggle("is-active", isActive);
      btn.setAttribute("aria-pressed", isActive ? "true" : "false");
    });

    announce(
      "sip",
      goalMode
        ? "Invest " +
            formatINR(monthly) +
            " monthly to reach " +
            formatINR(amount) +
            " in " +
            pluralYears(years) +
            "."
        : "Estimated corpus " +
            formatINR(result.corpus) +
            " from " +
            formatINR(result.invested) +
            " invested over " +
            pluralYears(years) +
            "."
    );
  };

  /* ==================================================================
     2. Retirement
     ================================================================== */

  var RETIREMENT_YEARS = 25;

  var calcRetirement = function (options) {
    var yearsToRetire = Math.max(1, options.retireAge - options.age);
    var futureMonthly =
      options.expense * Math.pow(1 + options.inflation / 100, yearsToRetire);
    var futureAnnual = futureMonthly * 12;

    /* Real (inflation-adjusted) return while drawing the corpus. */
    var real = Math.max((options.postRate - options.inflation) / 100, 0.005);
    var annuityFactor =
      (1 - Math.pow(1 + real, -RETIREMENT_YEARS)) / real;
    var corpus = futureAnnual * annuityFactor;

    var monthlyRate = options.preRate / 100 / 12;
    var months = yearsToRetire * 12;
    var existingFV = options.savings * Math.pow(1 + monthlyRate, months);
    var gap = Math.max(0, corpus - existingFV);

    var factor =
      monthlyRate > 0
        ? ((Math.pow(1 + monthlyRate, months) - 1) / monthlyRate) *
          (1 + monthlyRate)
        : months;

    var sip = factor > 0 ? gap / factor : 0;
    var fundedPct =
      corpus > 0 ? Math.min(100, (existingFV / corpus) * 100) : 0;

    return {
      corpus: corpus,
      futureMonthly: futureMonthly,
      sip: sip,
      fundedPct: fundedPct,
      yearsToRetire: yearsToRetire
    };
  };

  var updateRetire = function () {
    var result = calcRetirement({
      age: num("ret-age"),
      expense: num("ret-expense"),
      savings: num("ret-savings"),
      retireAge: num("ret-retire-age"),
      inflation: num("ret-inflation"),
      preRate: num("ret-rate"),
      postRate: num("ret-post-rate")
    });

    tweenText(el("ret-corpus"), result.corpus, formatINR);
    tweenText(el("ret-future-expense"), result.futureMonthly, formatINR);
    tweenText(el("ret-sip"), result.sip, formatINR);
    tweenText(el("ret-funded-pct"), result.fundedPct, function (value) {
      return Math.round(value) + "%";
    });

    var yearsLeft = el("ret-years-left");
    if (yearsLeft) yearsLeft.textContent = pluralYears(RETIREMENT_YEARS);

    setDonut(
      doc.querySelector("#panel-retire .donut"),
      result.fundedPct / 100,
      0
    );

    announce(
      "retire",
      "Corpus required " +
        formatINR(result.corpus) +
        ". Suggested monthly SIP " +
        formatINR(result.sip) +
        "."
    );
  };

  /* ==================================================================
     3. Home loan
     ================================================================== */

  var calcLoan = function (amount, annualRate, years) {
    var rate = annualRate / 100 / 12;
    var months = years * 12;

    var emi =
      rate > 0
        ? (amount * rate * Math.pow(1 + rate, months)) /
          (Math.pow(1 + rate, months) - 1)
        : amount / months;

    var total = emi * months;
    var balance = amount;
    var yearly = [];
    var y;
    var m;

    for (y = 1; y <= years; y += 1) {
      for (m = 0; m < 12; m += 1) {
        balance = balance + balance * rate - emi;
        if (balance < 0) balance = 0;
      }
      yearly.push(balance);
    }

    return {
      emi: emi,
      total: total,
      interest: total - amount,
      yearly: yearly
    };
  };

  var barsContainer = el("loan-bars");

  var renderLoanBars = function (yearly) {
    if (!barsContainer || !yearly.length) return;

    if (barsContainer.childElementCount !== yearly.length) {
      while (barsContainer.firstChild) {
        barsContainer.removeChild(barsContainer.firstChild);
      }

      yearly.forEach(function () {
        var column = doc.createElement("div");
        column.className = "bars__col";

        var fill = doc.createElement("span");
        fill.className = "bars__fill";

        column.appendChild(fill);
        barsContainer.appendChild(column);
      });
    }

    var max = yearly[0] || 1;

    yearly.forEach(function (balance, index) {
      var column = barsContainer.children[index];
      var fill = column && column.firstChild;
      if (!fill) return;

      var height = Math.max(1.5, (balance / max) * 100);
      fill.style.height = height.toFixed(1) + "%";
    });
  };

  var updateLoan = function () {
    var amount = num("loan-amount");
    var rate = num("loan-rate");
    var years = num("loan-years");

    var result = calcLoan(amount, rate, years);
    var interestPct = result.total > 0 ? (result.interest / result.total) * 100 : 0;

    tweenText(el("loan-emi"), result.emi, formatINR);
    tweenText(el("loan-total"), result.total, formatINR);
    tweenText(el("loan-interest"), result.interest, formatINR);
    tweenText(el("loan-interest-pct"), interestPct, function (value) {
      return Math.round(value) + "%";
    });

    var horizon = el("loan-horizon");
    if (horizon) horizon.textContent = pluralYears(years);

    var barsEnd = el("loan-bars-end");
    if (barsEnd) barsEnd.textContent = "Year " + years;

    setDonut(
      doc.querySelector("#panel-loan .donut"),
      result.total > 0 ? amount / result.total : 0,
      result.total > 0 ? result.interest / result.total : 0
    );

    renderLoanBars(result.yearly);

    announce(
      "loan",
      "EMI " +
        formatINR(result.emi) +
        " over " +
        pluralYears(years) +
        ". Total interest " +
        formatINR(result.interest) +
        "."
    );
  };

  /* ==================================================================
     4. SWP withdrawal
     ================================================================== */

  var calcSwp = function (corpus, monthly, years, annualRate) {
    var rate = Math.pow(1 + annualRate / 100, 1 / 12) - 1;
    var months = Math.round(years * 12);
    var growth = Math.pow(1 + rate, months);

    var remaining =
      corpus * growth -
      (rate > 0 ? monthly * ((growth - 1) / rate) * (1 + rate) : monthly * months);
    remaining = Math.max(0, remaining);

    /* Months until the corpus runs out (withdrawals at month start). */
    var firstInterest = corpus * rate * (1 + rate);
    var depletionMonths;
    if (monthly <= firstInterest) {
      depletionMonths = Infinity;
    } else if (rate > 0) {
      depletionMonths =
        Math.log(monthly / (monthly - firstInterest)) / Math.log(1 + rate);
    } else {
      depletionMonths = corpus / monthly;
    }

    /* Year-wise path for the stacked bars: corpus remaining at each year
       end, plus cumulative withdrawals up to that year */
    var balance = corpus;
    var cumulativeWithdrawn = 0;
    var yearlyRemaining = [];
    var yearlyWithdrawn = [];
    var month;
    for (month = 1; month <= months; month += 1) {
      if (balance > 0) {
        var withdrawal = Math.min(monthly, balance);
        cumulativeWithdrawn += withdrawal;
        balance = (balance - withdrawal) * (1 + rate);
        if (balance < 0.5) balance = 0;
      }
      if (month % 12 === 0) {
        yearlyRemaining.push(balance);
        yearlyWithdrawn.push(cumulativeWithdrawn);
      }
    }

    return {
      remaining: remaining,
      withdrawn: monthly * Math.min(months, depletionMonths),
      lastsYears: depletionMonths / 12,
      yearlyRemaining: yearlyRemaining,
      yearlyWithdrawn: yearlyWithdrawn
    };
  };

  /* Year-wise stacked bars for SWP: corpus remaining (bottom) +
     cumulative withdrawals (top), mirroring the SIP chart */
  var swpBarsGroup = el("swp-bars");
  var swpBarsPrimed = false;

  var updateSwpBars = function (result) {
    var totals = result.yearlyRemaining.map(function (remaining, k) {
      return remaining + result.yearlyWithdrawn[k];
    });
    renderStackedBars(
      swpBarsGroup,
      result.yearlyRemaining,
      totals,
      function (k, remaining, withdrawn) {
        return "Year " + (k + 1) + ": " + formatINR(remaining) +
          " corpus left, " + formatINR(withdrawn) + " withdrawn so far";
      }
    );
  };

  var primeSwpBars = function () {
    if (swpBarsPrimed || !swpBarsGroup || reducedMotion) return;
    swpBarsPrimed = true;
    swpBarsGroup.classList.add("is-primed");
    updateSwp();
    window.setTimeout(function () {
      swpBarsGroup.classList.remove("is-primed");
    }, 1300);
  };

  /* Manual entries for corpus and monthly withdrawal (slider follows) */
  [
    ["swp-corpus", "swp-corpus-input"],
    ["swp-monthly", "swp-monthly-input"]
  ].forEach(function (pair) {
    var manual = el(pair[1]);
    if (!manual) return;

    var commit = function (format) {
      var slider = el(pair[0]);
      if (!slider) return;
      var value = parseFloat(manual.value.replace(/[^0-9.]/g, ""));
      if (isNaN(value)) {
        syncRange(slider);
        syncOutput(slider);
        return;
      }
      value = Math.min(
        parseFloat(slider.max),
        Math.max(parseFloat(slider.min), value)
      );
      slider.value = String(value);
      value = parseFloat(slider.value);
      syncRange(slider);
      syncOutput(slider);
      updateSwp();
      if (format) manual.value = formatINR(value).slice(1);
    };

    manual.addEventListener("input", function () { commit(false); });
    manual.addEventListener("change", function () { commit(true); });
    manual.addEventListener("blur", function () { commit(true); });
  });

  /* Quick duration presets for SWP */
  doc.querySelectorAll("[data-swp-years]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var input = el("swp-years");
      if (!input) return;
      input.value = btn.getAttribute("data-swp-years");
      syncRange(input);
      syncOutput(input);
      updateSwp();
    });
  });

  var updateSwp = function () {
    var years = num("swp-years");
    var result = calcSwp(
      num("swp-corpus"),
      num("swp-monthly"),
      years,
      num("swp-rate")
    );

    tweenText(el("swp-corpus-left"), result.remaining, formatINR);
    tweenText(el("swp-withdrawn"), result.withdrawn, formatINR);

    var lasts = el("swp-lasts");
    if (lasts) {
      lasts.textContent =
        result.lastsYears > 99
          ? "30+ years"
          : pluralYears(Math.max(1, Math.floor(result.lastsYears)));
    }

    var horizon = el("swp-horizon");
    if (horizon) horizon.textContent = pluralYears(years);

    updateSwpBars(result);

    var multiple = el("swp-multiple");
    var startingCorpus = num("swp-corpus");
    if (multiple && startingCorpus > 0) {
      var ratio = Math.round((result.withdrawn / startingCorpus) * 100) / 100;
      multiple.textContent =
        "Withdrawals = " + ratio + "× your starting corpus";
    }

    doc.querySelectorAll("[data-swp-years]").forEach(function (btn) {
      var isActive =
        parseFloat(btn.getAttribute("data-swp-years")) === years;
      btn.classList.toggle("is-active", isActive);
      btn.setAttribute("aria-pressed", isActive ? "true" : "false");
    });

    announce(
      "swp",
      "Estimated corpus left " +
        formatINR(result.remaining) +
        " after " +
        pluralYears(years) +
        " of withdrawals."
    );
  };


  /* ==================================================================
     4b. Goal calculators (Marriage / Education), SIP Delay,
         Lumpsum + SIP, and STP — same panel design as SIP/SWP
     ================================================================== */

  var calcGoal = function (costToday, years, inflationPct, returnPct) {
    var safeYears = Math.max(1, years);
    var futureCost = costToday * Math.pow(1 + inflationPct / 100, safeYears);
    var monthly = solveSipForGoal(futureCost, safeYears, returnPct, 0);
    var result = calcSip(monthly, safeYears, returnPct, 0);
    return {
      futureCost: futureCost,
      monthly: monthly,
      invested: result.invested,
      gains: result.gains,
      yearly: result.yearly,
      yearlyInvested: result.yearlyInvested
    };
  };

  var updateGoalCalc = function (prefix, announceKey) {
    var years = Math.max(1, num(prefix + "-years"));
    var result = calcGoal(
      num(prefix + "-cost"),
      years,
      num(prefix + "-inflation"),
      num(prefix + "-return")
    );

    tweenText(el(prefix + "-monthly"), result.monthly, formatINR);
    tweenText(el(prefix + "-invested"), result.invested, formatINR);
    tweenText(el(prefix + "-gains"), result.gains, formatINR);

    var futureLine = el(prefix + "-future-line");
    if (futureLine) {
      futureLine.textContent =
        "Future cost in " + pluralYears(years) + ": " + formatINR(result.futureCost);
    }

    renderStackedBars(
      el(prefix + "-bars"),
      result.yearlyInvested,
      result.yearly,
      function (k, invested, gains) {
        return "Year " + (k + 1) + ": " + formatINR(invested) +
          " invested, " + formatINR(gains) + " estimated returns";
      }
    );

    doc.querySelectorAll('[data-preset-for="' + prefix + '-years"]').forEach(function (btn) {
      var isActive = parseFloat(btn.getAttribute("data-preset-value")) === years;
      btn.classList.toggle("is-active", isActive);
      btn.setAttribute("aria-pressed", isActive ? "true" : "false");
    });

    announce(
      announceKey,
      "Monthly investment needed " + formatINR(result.monthly) +
        " to reach " + formatINR(result.futureCost) +
        " in " + pluralYears(years) + "."
    );
  };

  var updateMarriage = function () { updateGoalCalc("marriage", "marriage"); };
  var updateEducation = function () { updateGoalCalc("education", "education"); };

  var updateDelay = function () {
    var monthly = num("delay-monthly");
    var delay = Math.max(0, num("delay-years"));
    var horizon = Math.max(1, num("delay-horizon"));
    var rate = num("delay-return");

    var now = calcSip(monthly, horizon, rate, 0);
    var delayedCalc = calcSip(monthly, Math.max(0, horizon - delay), rate, 0);
    var delayedCorpus =
      delayedCalc.yearly.length > 0
        ? delayedCalc.yearly[delayedCalc.yearly.length - 1]
        : 0;
    var costOfDelay = Math.max(0, now.corpus - delayedCorpus);

    var yearlyDelayed = now.yearly.map(function (_, k) {
      return k < delay ? 0 : delayedCalc.yearly[k - delay] || 0;
    });

    tweenText(el("delay-corpus-now"), now.corpus, formatINR);
    tweenText(el("delay-corpus-late"), delayedCorpus, formatINR);
    tweenText(el("delay-cost"), costOfDelay, formatINR);

    var line = el("delay-line");
    if (line) {
      var pctLost = now.corpus > 0 ? Math.round((costOfDelay / now.corpus) * 100) : 0;
      line.textContent =
        "Starting " + delay + (delay === 1 ? " year" : " years") +
        " late costs about " + pctLost + "% of your potential corpus";
    }

    renderStackedBars(
      el("delay-bars"),
      yearlyDelayed,
      now.yearly,
      function (k, delayed, extra) {
        return "Year " + (k + 1) + ": " + formatINR(delayed) +
          " if delayed, " + formatINR(extra) + " extra from starting today";
      }
    );

    doc.querySelectorAll('[data-preset-for="delay-horizon"]').forEach(function (btn) {
      var isActive = parseFloat(btn.getAttribute("data-preset-value")) === horizon;
      btn.classList.toggle("is-active", isActive);
      btn.setAttribute("aria-pressed", isActive ? "true" : "false");
    });

    announce(
      "delay",
      "Starting today builds " + formatINR(now.corpus) +
        "; delaying " + pluralYears(delay) + " leaves " + formatINR(delayedCorpus) + "."
    );
  };

  var calcLumpsumSip = function (lumpsum, monthly, years, annualRate, stepUpPct) {
    var rate = Math.pow(1 + annualRate / 100, 1 / 12) - 1;
    var months = Math.round(Math.max(0, years) * 12);
    var balance = lumpsum;
    var invested = lumpsum;
    var yearly = [];
    var yearlyInvested = [];
    var month;

    for (month = 1; month <= months; month += 1) {
      var contribution =
        monthly * Math.pow(1 + stepUpPct / 100, Math.floor((month - 1) / 12));
      balance = (balance + contribution) * (1 + rate);
      invested += contribution;
      if (month % 12 === 0) {
        yearly.push(balance);
        yearlyInvested.push(invested);
      }
    }

    return {
      corpus: balance,
      invested: invested,
      gains: balance - invested,
      yearly: yearly,
      yearlyInvested: yearlyInvested
    };
  };

  var updateLumpsumSip = function () {
    var years = Math.max(1, num("ls-years"));
    var result = calcLumpsumSip(
      num("ls-lumpsum"),
      num("ls-monthly"),
      years,
      num("ls-rate"),
      num("ls-stepup")
    );

    tweenText(el("ls-corpus"), result.corpus, formatINR);
    tweenText(el("ls-invested"), result.invested, formatINR);
    tweenText(el("ls-gains"), result.gains, formatINR);

    var horizon = el("ls-horizon");
    if (horizon) horizon.textContent = pluralYears(years);

    renderStackedBars(
      el("ls-bars"),
      result.yearlyInvested,
      result.yearly,
      function (k, invested, gains) {
        return "Year " + (k + 1) + ": " + formatINR(invested) +
          " invested, " + formatINR(gains) + " estimated returns";
      }
    );

    doc.querySelectorAll('[data-preset-for="ls-years"]').forEach(function (btn) {
      var isActive = parseFloat(btn.getAttribute("data-preset-value")) === years;
      btn.classList.toggle("is-active", isActive);
      btn.setAttribute("aria-pressed", isActive ? "true" : "false");
    });

    announce(
      "lumpsum-sip",
      "Estimated corpus " + formatINR(result.corpus) +
        " from " + formatINR(result.invested) + " invested over " +
        pluralYears(years) + "."
    );
  };

  var calcStp = function (amount, years, debtPct, equityPct) {
    var safeYears = Math.max(1, years);
    var months = Math.round(safeYears * 12);
    var monthlyTransfer = months > 0 ? amount / months : amount;
    var debtRate = Math.pow(1 + debtPct / 100, 1 / 12) - 1;
    var equityRate = Math.pow(1 + equityPct / 100, 1 / 12) - 1;
    var debtBalance = amount;
    var equityBalance = 0;
    var moved = 0;
    var yearlyMoved = [];
    var yearlyTotal = [];
    var month;

    for (month = 1; month <= months; month += 1) {
      var transfer = Math.min(monthlyTransfer, debtBalance);
      debtBalance -= transfer;
      equityBalance += transfer;
      moved += transfer;
      debtBalance *= 1 + debtRate;
      equityBalance *= 1 + equityRate;
      if (month % 12 === 0) {
        yearlyMoved.push(moved);
        yearlyTotal.push(equityBalance + debtBalance);
      }
    }

    return {
      equity: equityBalance,
      debtLeft: debtBalance,
      total: equityBalance + debtBalance,
      gains: equityBalance + debtBalance - amount,
      yearlyMoved: yearlyMoved,
      yearlyTotal: yearlyTotal
    };
  };

  var updateStp = function () {
    var years = Math.max(1, num("stp-years"));
    var amount = num("stp-amount");
    var result = calcStp(
      amount,
      years,
      num("stp-debt-rate"),
      num("stp-equity-rate")
    );

    tweenText(el("stp-equity"), result.equity, formatINR);
    tweenText(el("stp-total"), result.total, formatINR);
    tweenText(el("stp-gains"), result.gains, formatINR);

    var line = el("stp-line");
    if (line && amount > 0) {
      var ratio = Math.round((result.equity / amount) * 100) / 100;
      line.textContent = "₹1 moved to equity → ₹" + ratio + " estimated";
    }

    renderStackedBars(
      el("stp-bars"),
      result.yearlyMoved,
      result.yearlyTotal,
      function (k, moved, gains) {
        return "Year " + (k + 1) + ": " + formatINR(moved) +
          " moved to equity, " + formatINR(gains) + " estimated gains";
      }
    );

    doc.querySelectorAll('[data-preset-for="stp-years"]').forEach(function (btn) {
      var isActive = parseFloat(btn.getAttribute("data-preset-value")) === years;
      btn.classList.toggle("is-active", isActive);
      btn.setAttribute("aria-pressed", isActive ? "true" : "false");
    });

    announce(
      "stp",
      "Equity corpus " + formatINR(result.equity) +
        " after transferring over " + pluralYears(years) + "."
    );
  };

  /* Manual amount entries + duration presets for the calculators above.
     Committing a typed figure sets the slider and fires its input event,
     so the shared panel updater runs exactly as if the slider moved. */
  var bindManualAmount = function (sliderId, manualId) {
    var manual = el(manualId);
    if (!manual) return;
    var commit = function (format) {
      var slider = el(sliderId);
      if (!slider) return;
      var value = parseFloat(manual.value.replace(/[^0-9.]/g, ""));
      if (isNaN(value)) {
        syncRange(slider);
        syncOutput(slider);
        return;
      }
      value = Math.min(
        parseFloat(slider.max),
        Math.max(parseFloat(slider.min), value)
      );
      slider.value = String(value);
      value = parseFloat(slider.value);
      syncRange(slider);
      syncOutput(slider);
      slider.dispatchEvent(new Event("input", { bubbles: true }));
      if (format) manual.value = formatINR(value).slice(1);
    };
    manual.addEventListener("input", function () { commit(false); });
    manual.addEventListener("change", function () { commit(true); });
    manual.addEventListener("blur", function () { commit(true); });
  };

  [
    ["marriage-cost", "marriage-cost-input"],
    ["education-cost", "education-cost-input"],
    ["delay-monthly", "delay-monthly-input"],
    ["ls-lumpsum", "ls-lumpsum-input"],
    ["ls-monthly", "ls-monthly-input"],
    ["stp-amount", "stp-amount-input"]
  ].forEach(function (pair) { bindManualAmount(pair[0], pair[1]); });

  doc.querySelectorAll("[data-preset-for]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var target = el(btn.getAttribute("data-preset-for"));
      if (!target) return;
      target.value = btn.getAttribute("data-preset-value");
      syncRange(target);
      syncOutput(target);
      target.dispatchEvent(new Event("input", { bubbles: true }));
    });
  });

  /* ==================================================================
     5. Tabs
     ================================================================== */

  var tabs = Array.prototype.slice.call(
    doc.querySelectorAll('[role="tab"]')
  );

  var panelUpdaters = {
    sip: updateSip,
    retire: updateRetire,
    loan: updateLoan,
    swp: updateSwp,
    marriage: updateMarriage,
    education: updateEducation,
    delay: updateDelay,
    "lumpsum-sip": updateLumpsumSip,
    stp: updateStp
  };

  var selectTab = function (tab, moveFocus) {
    tabs.forEach(function (candidate) {
      var isSelected = candidate === tab;
      var panel = el(candidate.getAttribute("aria-controls"));

      candidate.setAttribute("aria-selected", isSelected ? "true" : "false");
      candidate.tabIndex = isSelected ? 0 : -1;

      if (panel) panel.hidden = !isSelected;
    });

    if (moveFocus) tab.focus();

    var updater = panelUpdaters[tab.getAttribute("data-tab")];
    if (updater) updater();
  };

  tabs.forEach(function (tab, index) {
    tab.addEventListener("click", function () {
      selectTab(tab, false);
    });

    tab.addEventListener("keydown", function (event) {
      var next = null;

      if (event.key === "ArrowRight" || event.key === "ArrowDown") {
        next = tabs[(index + 1) % tabs.length];
      } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
        next = tabs[(index - 1 + tabs.length) % tabs.length];
      } else if (event.key === "Home") {
        next = tabs[0];
      } else if (event.key === "End") {
        next = tabs[tabs.length - 1];
      }

      if (next) {
        event.preventDefault();
        selectTab(next, true);
      }
    });
  });

  /* Open the calculator named in the URL (?tab=swp or #panel-swp),
     e.g. from the "More" menu dropdown. */
  var tabFromUrl = (function () {
    var wanted = null;
    try {
      wanted = new URLSearchParams(window.location.search).get("tab");
    } catch (error) {
      /* Older browsers: fall through to the hash check below. */
    }
    if (!wanted) {
      var hash = window.location.hash.replace("#", "");
      var hashMap = {
        "panel-sip": "sip",
        "panel-swp": "swp",
        "panel-retire": "retire",
        "panel-loan": "loan",
        sip: "sip",
        swp: "swp",
        retire: "retire",
        loan: "loan"
      };
      wanted = hashMap[hash] || null;
    }
    return wanted;
  })();

  if (tabFromUrl) {
    var urlTab = tabs.filter(function (candidate) {
      return candidate.getAttribute("data-tab") === tabFromUrl;
    })[0];
    if (urlTab) selectTab(urlTab, false);
  }

  /* ==================================================================
     6. Plan studio
     ================================================================== */

  var STORAGE_KEY = "ags-plan-v1";
  var DRAFT_KEY = "ags-plan-draft";

  var planRoot = doc.querySelector("[data-plan]");

  var GOAL_LABELS = {
    wealth: "Wealth creation",
    retirement: "Retirement",
    home: "Home",
    education: "Child's education",
    protection: "Protection"
  };

  var RISK_LABELS = {
    conservative: "Conservative",
    balanced: "Balanced",
    aggressive: "Aggressive"
  };

  var BASE_ALLOCATIONS = {
    conservative: { equity: 30, debt: 55, gold: 10, cash: 5 },
    balanced: { equity: 60, debt: 25, gold: 10, cash: 5 },
    aggressive: { equity: 80, debt: 10, gold: 7, cash: 3 }
  };

  var ASSET_RETURNS = {
    equity: 11.5,
    debt: 7.5,
    gold: 9,
    cash: 4.5
  };

  var GOAL_NOTES = {
    wealth:
      "Once the SIP is running, we would add an annual rebalance so the portfolio stays on target.",
    retirement:
      "We would stress-test this against inflation and build a debt ladder for the years just before you stop work.",
    home:
      "Keep the down-payment corpus in short-duration debt as the purchase date approaches.",
    education:
      "Education dates are fixed, so we would de-risk gradually from year ten onward.",
    protection:
      "We would start with an emergency reserve and the right cover, then invest whatever is left."
  };

  var RISK_NOTES = {
    conservative:
      "A conservative mix puts capital preservation first—steadier progress, smaller swings.",
    balanced: "",
    aggressive: ""
  };

  var allocationFor = function (risk, horizon) {
    var base = BASE_ALLOCATIONS[risk] || BASE_ALLOCATIONS.balanced;
    var equity = base.equity;
    var debt = base.debt;
    var gold = base.gold;
    var cash = base.cash;

    if (horizon >= 20) {
      equity += 6;
      debt -= 6;
    } else if (horizon >= 10) {
      equity += 3;
      debt -= 3;
    } else if (horizon < 5) {
      equity -= 12;
      debt += 8;
      cash += 4;
    } else if (horizon < 8) {
      equity -= 6;
      debt += 4;
      cash += 2;
    }

    equity = Math.max(5, equity);
    debt = Math.max(5, debt);
    gold = Math.max(5, gold);
    cash = Math.max(2, cash);

    /* Round to whole numbers, keeping the total at exactly 100. */
    equity = Math.round(equity);
    debt = Math.round(debt);
    gold = Math.round(gold);
    cash = 100 - equity - debt - gold;

    if (cash < 2) {
      equity -= 2 - cash;
      cash = 2;
    }

    return { equity: equity, debt: debt, gold: gold, cash: cash };
  };

  var blendedReturn = function (allocation) {
    return (
      (allocation.equity * ASSET_RETURNS.equity +
        allocation.debt * ASSET_RETURNS.debt +
        allocation.gold * ASSET_RETURNS.gold +
        allocation.cash * ASSET_RETURNS.cash) /
      100
    );
  };

  var monthlyFactor = function (annualRatePct, months) {
    var rate = annualRatePct / 100 / 12;
    if (rate <= 0) return months;
    return ((Math.pow(1 + rate, months) - 1) / rate) * (1 + rate);
  };

  var readPlan = function () {
    var goalInput = planRoot.querySelector('input[name="plan-goal"]:checked');
    var riskInput = planRoot.querySelector('input[name="plan-risk"]:checked');

    return {
      name: (el("plan-name").value || "").trim().slice(0, 40),
      goal: goalInput ? goalInput.value : "wealth",
      risk: riskInput ? riskInput.value : "balanced",
      horizon: num("plan-horizon"),
      target: num("plan-target"),
      capacity: num("plan-capacity")
    };
  };

  var planDefaults = {
    name: "",
    goal: "wealth",
    risk: "balanced",
    horizon: 15,
    target: 5000000,
    capacity: 25000
  };

  var applyPlanState = function (state) {
    el("plan-name").value = state.name || "";

    var goal = doc.getElementById("goal-" + state.goal);
    if (goal) goal.checked = true;

    var risk = doc.getElementById("risk-" + state.risk);
    if (risk) risk.checked = true;

    el("plan-horizon").value = String(state.horizon);
    el("plan-target").value = String(state.target);
    el("plan-capacity").value = String(state.capacity);

    syncAllRanges();
  };

  var loadPlanState = function () {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch (error) {
      return null;
    }
  };

  var savePlanState = function (state) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (error) {
      /* Private browsing: the plan still works, it just will not persist. */
    }
  };

  var clearPlanState = function () {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch (error) {
      /* Ignore. */
    }
  };

  var initialsFor = function (name) {
    if (!name) return "AG";

    var words = name.split(/\s+/).filter(Boolean);
    var first = words[0].charAt(0);
    var second = words.length > 1 ? words[1].charAt(0) : "";

    return (first + second).toUpperCase();
  };

  var greetingFor = function (name) {
    var hour = new Date().getHours();
    var part =
      hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

    return name ? part + ", " + name : "Your plan snapshot";
  };

  var planScoreFor = function (state, suggestedSip) {
    var fit;

    if (state.risk === "aggressive") {
      fit = state.horizon >= 10 ? 30 : state.horizon >= 5 ? 15 : 0;
    } else if (state.risk === "balanced") {
      fit = state.horizon >= 3 ? 30 : 10;
    } else {
      fit = 30;
    }

    var ratio = suggestedSip > 0 ? state.capacity / suggestedSip : 2;
    var capacityScore =
      ratio >= 1.2 ? 30 : ratio >= 0.8 ? 24 : ratio >= 0.5 ? 15 : 8;

    var personalScore = (state.goal ? 10 : 0) + (state.name ? 10 : 0);
    var horizonScore =
      state.horizon >= 10 ? 20 : state.horizon >= 5 ? 12 : 6;

    return Math.min(
      100,
      fit + capacityScore + personalScore + horizonScore
    );
  };

  var buildPlanNote = function (state, suggestedSip) {
    var riskLine;

    if (state.risk === "conservative") {
      riskLine = RISK_NOTES.conservative;
    } else if (state.risk === "aggressive") {
      riskLine =
        "An aggressive allocation suits a " +
        state.horizon +
        "-year horizon: more equity for more growth, and the temperament to ride out the dips.";
    } else {
      riskLine =
        "A balanced allocation fits a " +
        state.horizon +
        "-year horizon: growth when you need it, ballast when markets wobble.";
    }

    var capacityLine =
      state.capacity >= suggestedSip
        ? "your " +
          formatINR(state.capacity) +
          " capacity leaves room to step up each year."
        : "your " +
          formatINR(state.capacity) +
          " capacity suggests a smaller target or a longer horizon.";

    var moneyLine =
      "Targeting " +
      compactINR(state.target) +
      " needs about " +
      formatINR(suggestedSip) +
      " a month—";

    return (
      riskLine + " " + moneyLine + capacityLine + " " + GOAL_NOTES[state.goal]
    );
  };

  var buildPlanDraft = function (state, allocation, suggestedSip, score) {
    return [
      "I built a plan snapshot on the AGS Fin Corps tools page:",
      "",
      "Goal: " + GOAL_LABELS[state.goal],
      "Risk profile: " + RISK_LABELS[state.risk],
      "Horizon: " + pluralYears(state.horizon),
      "Target corpus: " + compactINR(state.target),
      "Suggested monthly investment: " +
        formatINR(suggestedSip) +
        " (my capacity: " +
        formatINR(state.capacity) +
        ")",
      "Suggested allocation: " +
        allocation.equity +
        "% equity / " +
        allocation.debt +
        "% debt / " +
        allocation.gold +
        "% gold / " +
        allocation.cash +
        "% cash",
      "Plan strength: " + score + "/100",
      "",
      "I would like to review this with a financial planner."
    ].join("\n");
  };

  var planSaveTimer = null;

  var updatePlan = function () {
    if (!planRoot) return;

    var state = readPlan();
    var allocation = allocationFor(state.risk, state.horizon);
    var rate = blendedReturn(allocation);
    var suggestedSip =
      state.target / monthlyFactor(rate, state.horizon * 12);
    var score = planScoreFor(state, suggestedSip);

    /* Greeting + summary line */
    var greeting = el("plan-greeting");
    if (greeting) greeting.textContent = greetingFor(state.name);

    var avatar = el("plan-avatar");
    if (avatar) avatar.textContent = initialsFor(state.name);

    var sub = el("plan-greet-sub");
    if (sub) {
      sub.textContent =
        RISK_LABELS[state.risk] +
        " · " +
        GOAL_LABELS[state.goal] +
        " · " +
        pluralYears(state.horizon) +
        " horizon";
    }

    /* Strength ring + suggested SIP */
    tweenText(el("plan-score"), score, function (value) {
      return String(Math.round(value));
    });

    setDonut(doc.querySelector(".donut--score"), score / 100, 0);

    tweenText(el("plan-sip"), suggestedSip, formatINR);

    var sipHint = el("plan-sip-hint");
    if (sipHint) {
      sipHint.textContent =
        "to reach " +
        compactINR(state.target) +
        " in " +
        pluralYears(state.horizon);
    }

    /* Allocation bars */
    var setBar = function (key, value) {
      var fill = el("plan-bar-" + key);
      var label = el("plan-pct-" + key);
      if (fill) fill.style.width = value + "%";
      if (label) label.textContent = value + "%";
    };

    setBar("equity", allocation.equity);
    setBar("debt", allocation.debt);
    setBar("gold", allocation.gold);
    setBar("cash", allocation.cash);

    /* Planning note */
    var note = el("plan-note");
    if (note) note.textContent = buildPlanNote(state, suggestedSip);

    /* Persist (debounced) */
    window.clearTimeout(planSaveTimer);
    planSaveTimer = window.setTimeout(function () {
      savePlanState(state);
    }, 300);

    announce(
      "plan",
      "Plan strength " +
        score +
        " out of 100. Suggested monthly investment " +
        formatINR(suggestedSip) +
        "."
    );
  };

  var bindPlan = function () {
    if (!planRoot) return;

    var saved = loadPlanState();
    if (saved && typeof saved === "object") {
      applyPlanState(saved);
    }

    planRoot
      .querySelectorAll("[data-plan-input]")
      .forEach(function (input) {
        var eventName =
          input.type === "radio" || input.type === "text" ? "change" : "input";

        if (input.type === "text") eventName = "input";

        input.addEventListener(eventName, function () {
          if (input.type === "range") {
            syncRange(input);
            syncOutput(input);
          }
          updatePlan();
        });

        if (input.type === "text") {
          input.addEventListener("change", updatePlan);
        }
      });

    var reset = planRoot.querySelector("[data-plan-reset]");
    if (reset) {
      reset.addEventListener("click", function () {
        clearPlanState();
        applyPlanState(planDefaults);
        updatePlan();
      });
    }

    var cta = planRoot.querySelector("[data-plan-cta]");
    if (cta) {
      cta.addEventListener("click", function () {
        var state = readPlan();
        var allocation = allocationFor(state.risk, state.horizon);
        var suggestedSip =
          state.target /
          monthlyFactor(blendedReturn(allocation), state.horizon * 12);
        var score = planScoreFor(state, suggestedSip);

        try {
          window.sessionStorage.setItem(
            DRAFT_KEY,
            buildPlanDraft(state, allocation, suggestedSip, score)
          );
        } catch (error) {
          /* Nothing sensitive is lost if storage is unavailable. */
        }
      });
    }

    updatePlan();
  };

  /* ==================================================================
     6. Wiring
     ================================================================== */

  var bindToolInputs = function () {
    doc.querySelectorAll("[data-tool-input]").forEach(function (input) {
      var updater = panelUpdaters[input.getAttribute("data-tool-input")];

      input.addEventListener("input", function () {
        syncRange(input);
        syncOutput(input);
        if (updater) updater();
      });
    });
  };

  var init = function () {
    syncAllRanges();
    bindToolInputs();
    bindPlan();

    /* Compute all panels up front so switched tabs are never empty. */
    updateSip();
    updateRetire();
    updateLoan();
    updateSwp();
    updateMarriage();
    updateEducation();
    updateDelay();
    updateLumpsumSip();
    updateStp();

    /* Grow the bars in when the stage first scrolls into view. */
    if (hasObserver && barsGroup) {
      var stage = doc.querySelector(".tool-stage");
      if (stage) {
        var stageObserver = new IntersectionObserver(
          function (entries) {
            entries.forEach(function (entry) {
              if (!entry.isIntersecting) return;
              primeBars();
              stageObserver.disconnect();
            });
          },
          { threshold: 0.25 }
        );
        stageObserver.observe(stage);
      } else {
        primeBars();
      }
    }

    /* Grow the SWP bars in when the stage first scrolls into view. */
    if (hasObserver && swpBarsGroup) {
      var swpStage = doc.querySelector(".tool-stage");
      if (swpStage) {
        var swpStageObserver = new IntersectionObserver(
          function (entries) {
            entries.forEach(function (entry) {
              if (!entry.isIntersecting) return;
              primeSwpBars();
              swpStageObserver.disconnect();
            });
          },
          { threshold: 0.25 }
        );
        swpStageObserver.observe(swpStage);
      } else {
        primeSwpBars();
      }
    }
  };

  init();
})();
