/* ---- Fast, publication-grade interactive figures for the 4FGL-DR4 unIDs story (arXiv:2611.13095) ---- */
window.UnidStoryInit = function () {
  "use strict";
  if (window.__unidStoryBuilt) { window.UnidStoryRefresh && window.UnidStoryRefresh(); return; }
  var D = window.UNID_DATA;
  if (!D) return;
  window.__unidStoryBuilt = true;

  var root = document.documentElement, TAU = Math.PI * 2;
  var still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var clamp = function (x, a, b) { return Math.max(a, Math.min(b, x)); };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var isES = function () { return window.__lang === "es" || root.lang === "es"; };
  var isLight = function () { return (root.getAttribute("data-theme") || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")) === "light"; };
  var tok = function (k) { return getComputedStyle(root).getPropertyValue(k).trim(); };

  var MONO = '"IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, monospace';
  var SANS = '"IBM Plex Sans", system-ui, -apple-system, sans-serif';
  var SUP = { "-": "⁻", "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹" };
  function pow10Str(e) {
    return "10" + String(e).split("").map(function (ch) { return SUP[ch] || ch; }).join("");
  }
  function fmtMass(m) {
    if (m >= 1000) return (m >= 10000 ? (m / 1000).toFixed(0) : (m / 1000).toFixed(1)) + " TeV";
    return (m >= 100 ? m.toFixed(0) : m.toFixed(1)) + " GeV";
  }

  var CH_LABEL = { bb: "b b̄", cc: "c c̄", WW: "W⁺W⁻", ZZ: "ZZ", ee: "e⁺e⁻", mumu: "μ⁺μ⁻", tautau: "τ⁺τ⁻" };
  function chCol(ch) {
    var d = !isLight();
    var M = d
      ? { bb: "#6FA4FF", cc: "#3CC2B0", WW: "#8B93FF", ZZ: "#4D7FD9", ee: "#F5C257", mumu: "#F59E4C", tautau: "#FF6B7A" }
      : { bb: "#2563EB", cc: "#0D9488", WW: "#4F46E5", ZZ: "#1D4ED8", ee: "#B45309", mumu: "#D97706", tautau: "#DC2626" };
    return M[ch] || tok("--accent");
  }

  // Plasma-like color ramp for detection significance (5 sigma -> 20 sigma, matching Fig. 1)
  var SIG_RAMP = [[48, 18, 128], [132, 32, 168], [202, 72, 120], [242, 140, 62], [252, 224, 96]];
  function sigColor(sig) {
    var t = clamp((sig - 5) / 15, 0, 1) * (SIG_RAMP.length - 1);
    var i = Math.min(SIG_RAMP.length - 2, t | 0), f = t - i;
    var a = SIG_RAMP[i], b = SIG_RAMP[i + 1];
    return "rgb(" + ((a[0] + (b[0] - a[0]) * f) | 0) + "," + ((a[1] + (b[1] - a[1]) * f) | 0) + "," + ((a[2] + (b[2] - a[2]) * f) | 0) + ")";
  }

  function hammerFwd(lDeg, bDeg) {
    var l = lDeg; while (l > 180) l -= 360; while (l < -180) l += 360;
    var lam = -l * Math.PI / 180, phi = bDeg * Math.PI / 180;
    var cphi = Math.cos(phi), den = Math.sqrt(Math.max(1e-6, 1 + cphi * Math.cos(lam * 0.5)));
    return [cphi * Math.sin(lam * 0.5) / den, Math.sin(phi) / den];
  }

  function prepCanvas(cv) {
    if (!cv) return null;
    var r = cv.getBoundingClientRect();
    if (r.width < 30 || r.height < 20) return null;
    var dpr = Math.min(devicePixelRatio || 1, 2);
    var W = Math.round(r.width), H = Math.round(r.height);
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) {
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    }
    var c = cv.getContext("2d");
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, W, H);
    return { c: c, W: W, H: H };
  }

  function drawWave(c, x0, y0, x1, y1, wl, amp, col, lw) {
    var dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy);
    if (L < 3) return;
    var ang = Math.atan2(dy, dx);
    c.save(); c.translate(x0, y0); c.rotate(ang);
    c.strokeStyle = col; c.lineWidth = lw || 1.8; c.lineCap = "round";
    c.beginPath();
    for (var s = 0; s <= L; s += 2) {
      var env = Math.sin(clamp(s / 12, 0, 1) * Math.PI * 0.5) * Math.sin(clamp((L - s) / 12, 0, 1) * Math.PI * 0.5);
      var y = Math.sin(s / wl * TAU) * amp * env;
      if (s === 0) c.moveTo(s, y); else c.lineTo(s, y);
    }
    c.stroke(); c.restore();
  }

  function drawAxes(c, m, W, H, opts) {
    var hair = tok("--hair"), mut = tok("--muted"), light = isLight();
    var x0 = m.l, x1 = W - m.r, y0 = m.t, y1 = H - m.b;
    c.strokeStyle = light ? "rgba(19,26,35,0.075)" : "rgba(220,227,240,0.08)";
    c.lineWidth = 0.8;
    if (opts.xticks) opts.xticks.forEach(function (tk) { c.beginPath(); c.moveTo(tk.x, y0); c.lineTo(tk.x, y1); c.stroke(); });
    if (opts.yticks) opts.yticks.forEach(function (tk) { c.beginPath(); c.moveTo(x0, tk.y); c.lineTo(x1, tk.y); c.stroke(); });
    c.strokeStyle = hair; c.lineWidth = 1.1;
    c.beginPath(); c.moveTo(x0, y0); c.lineTo(x0, y1); c.lineTo(x1, y1); c.stroke();
    c.strokeStyle = light ? "rgba(19,26,35,0.13)" : "rgba(220,227,240,0.13)";
    c.lineWidth = 0.8;
    c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y0); c.lineTo(x1, y1); c.stroke();

    c.font = '10.5px ' + MONO; c.fillStyle = mut;
    if (opts.xticks) {
      c.textAlign = "center";
      opts.xticks.forEach(function (tk) {
        c.strokeStyle = hair; c.beginPath(); c.moveTo(tk.x, y1); c.lineTo(tk.x, y1 + 4); c.stroke();
        c.fillText(tk.lbl, tk.x, y1 + 15);
      });
    }
    if (opts.yticks) {
      c.textAlign = "right";
      opts.yticks.forEach(function (tk) {
        c.strokeStyle = hair; c.beginPath(); c.moveTo(x0 - 4, tk.y); c.lineTo(x0, tk.y); c.stroke();
        c.fillText(tk.lbl, x0 - 7, tk.y + 3.5);
      });
    }
    if (opts.xlabel) {
      c.font = '11px ' + MONO; c.fillStyle = mut; c.textAlign = "center";
      c.fillText(opts.xlabel, (x0 + x1) * 0.5, H - 4);
    }
    if (opts.ylabel) {
      c.save(); c.translate(14, (y0 + y1) * 0.5); c.rotate(-Math.PI / 2);
      c.font = '11px ' + MONO; c.fillStyle = mut; c.textAlign = "center";
      c.fillText(opts.ylabel, 0, 0); c.restore();
    }
  }

  // Load real images once
  var fermiImg = new Image(); fermiImg.src = window.GAMMA_MOLL || "assets/gamma_moll.webp";
  fermiImg.onload = function () { drawSkyIntro(); drawFiltSky(); };
  var earthImg = new Image(); earthImg.src = "assets/earth.png";
  earthImg.onload = function () { annDrawOnce = true; };
  var annDrawOnce = true;

  /* =========================================================================
     FIG 1: Clean all-sky Hammer map of 2,428 4FGL-DR4 unIDs + dark satellites
     ========================================================================= */
  var skyMode = "unids";
  function drawSkyIntro() {
    var cv = document.getElementById("unSkyCv"), p = prepCanvas(cv); if (!p) return;
    var c = p.c, W = p.W, H = p.H;
    var mut = tok("--muted"), dm = tok("--dm"), hair = tok("--hair");
    var rx = Math.min((W - 60) * 0.5, H - 42), ry = rx * 0.5, cx = W * 0.5, cy = H * 0.49;

    c.save();
    c.beginPath(); c.ellipse(cx, cy, rx, ry, 0, 0, TAU); c.clip();
    c.fillStyle = "#050812"; c.fillRect(cx - rx, cy - ry, rx * 2, ry * 2);
    if (fermiImg.complete && fermiImg.naturalWidth) {
      c.save(); c.globalAlpha = skyMode === "both" ? 0.52 : 0.40;
      c.drawImage(fermiImg, cx - rx, cy - ry, rx * 2, ry * 2);
      c.restore();
    }
    // Graticule
    c.strokeStyle = "rgba(255,255,255,0.11)"; c.lineWidth = 0.7;
    [-60, -30, 0, 30, 60].forEach(function (b0) {
      c.beginPath();
      for (var l = -180; l <= 180; l += 8) { var q = hammerFwd(l, b0); if (l === -180) c.moveTo(cx + q[0] * rx, cy - q[1] * ry); else c.lineTo(cx + q[0] * rx, cy - q[1] * ry); }
      c.stroke();
    });
    [-120, -60, 0, 60, 120].forEach(function (l0) {
      c.beginPath();
      for (var b = -88; b <= 88; b += 8) { var q = hammerFwd(l0, b); if (b === -88) c.moveTo(cx + q[0] * rx, cy - q[1] * ry); else c.lineTo(cx + q[0] * rx, cy - q[1] * ry); }
      c.stroke();
    });

    if (skyMode === "both") {
      var sd = 7331, rnd = function () { sd = (sd * 16807) % 2147483647; return (sd - 1) / 2147483646; };
      c.save(); c.globalCompositeOperation = "lighter";
      var g0 = c.createRadialGradient(cx, cy, 0, cx, cy, ry * 0.72);
      g0.addColorStop(0, "rgba(255,220,130,0.5)"); g0.addColorStop(0.35, "rgba(186,68,142,0.22)"); g0.addColorStop(1, "rgba(0,0,0,0)");
      c.fillStyle = g0; c.fillRect(cx - rx, cy - ry, rx * 2, ry * 2);
      for (var k = 0; k < 110; k++) {
        var ll = rnd() * 360 - 180, bb = Math.asin(2 * rnd() - 1) * 180 / Math.PI;
        var xy = hammerFwd(ll, bb), x = cx + xy[0] * rx, y = cy - xy[1] * ry;
        var rr = 3.5 + 8 * Math.pow(rnd(), 2.8);
        var gs = c.createRadialGradient(x, y, 0, x, y, rr);
        gs.addColorStop(0, "rgba(140,228,255,0.72)"); gs.addColorStop(0.45, "rgba(120,160,255,0.24)"); gs.addColorStop(1, "rgba(0,0,0,0)");
        c.fillStyle = gs; c.beginPath(); c.arc(x, y, rr, 0, TAU); c.fill();
      }
      c.restore();
    }

    var unids = D.catalog.unids;
    for (var i = 0; i < unids.length; i++) {
      var u = unids[i], xy2 = hammerFwd(u[1], u[2]), hi = Math.abs(u[2]) > 20;
      c.fillStyle = hi ? "rgba(246,198,102,0.92)" : "rgba(180,196,220,0.32)";
      c.beginPath(); c.arc(cx + xy2[0] * rx, cy - xy2[1] * ry, hi ? 1.55 : 1.0, 0, TAU); c.fill();
    }
    c.restore();

    c.strokeStyle = hair; c.lineWidth = 1.2;
    c.beginPath(); c.ellipse(cx, cy, rx, ry, 0, 0, TAU); c.stroke();
    c.font = '10px ' + MONO; c.fillStyle = mut;
    c.textAlign = "center"; c.fillText("b = +90°", cx, cy - ry - 6); c.fillText("b = −90°", cx, cy + ry + 13);
    c.textAlign = "right"; c.fillText("+180°", cx - rx - 6, cy + 3);
    c.textAlign = "left"; c.fillText("−180°", cx + rx + 6, cy + 3);
    c.textAlign = "left"; c.fillStyle = dm;
    c.fillText("● " + (isES() ? "unIDs |b| > 20° (858)" : "unIDs |b| > 20° (858)"), 4, H - 3);
    c.textAlign = "right"; c.fillStyle = skyMode === "both" ? "#68D4F8" : mut;
    c.fillText(skyMode === "both" ? ("● " + (isES() ? "subhalos oscuros esperados" : "expected dark subhalos")) : ("● " + (isES() ? "plano galáctico |b| ≤ 20° (1.570)" : "Galactic plane |b| ≤ 20° (1,570)")), W - 4, H - 3);
  }

  /* =========================================================================
     FIG 2: Ultra-fast 60fps DM annihilation -> gamma rays reaching real Earth & Fermi
     (Zero radial gradients per frame, cached geometry, IntersectionObserver!)
     ========================================================================= */
  var annCache = { W: 0, H: 0, dpr: 1, sprite: null, theme: "" };
  var annVis = false, annEvents = [], annLast = 0, annHits = [];

  function ensureAnnCache(cv) {
    var r = cv.getBoundingClientRect();
    if (r.width < 30 || r.height < 20) return false;
    var dpr = Math.min(devicePixelRatio || 1, 2);
    var W = Math.round(r.width), H = Math.round(r.height), th = isLight() ? "l" : "d";
    if (annCache.W === W && annCache.H === H && annCache.dpr === dpr && annCache.theme === th && annCache.sprite) return true;
    annCache.W = W; annCache.H = H; annCache.dpr = dpr; annCache.theme = th;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);

    // Pre-render static halo glow sprite once
    var sp = document.createElement("canvas"), sr = Math.round(Math.min(H * 0.45, W * 0.18));
    sp.width = sr * 2; sp.height = sr * 2;
    var sc = sp.getContext("2d");
    var hg = sc.createRadialGradient(sr, sr, 2, sr, sr, sr);
    if (th === "l") {
      hg.addColorStop(0, "rgba(158,108,0,0.22)"); hg.addColorStop(0.5, "rgba(110,72,175,0.11)"); hg.addColorStop(1, "rgba(0,0,0,0)");
    } else {
      hg.addColorStop(0, "rgba(236,198,106,0.28)"); hg.addColorStop(0.5, "rgba(136,88,220,0.15)"); hg.addColorStop(1, "rgba(0,0,0,0)");
    }
    sc.fillStyle = hg; sc.beginPath(); sc.arc(sr, sr, sr, 0, TAU); sc.fill();
    annCache.sprite = sp; annCache.sr = sr;
    annCache.ink = tok("--ink"); annCache.mut = tok("--muted"); annCache.dm = tok("--dm"); annCache.hot = tok("--hot"); annCache.hair = tok("--hair");
    return true;
  }

  function drawAnn(t, dt) {
    var cv = document.getElementById("unAnnCv");
    if (!cv || !annCache.W) return;
    var c = cv.getContext("2d"), W = annCache.W, H = annCache.H, dpr = annCache.dpr;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, W, H);

    var light = annCache.theme === "l";
    var ink = annCache.ink, mut = annCache.mut, dm = annCache.dm, hot = annCache.hot, hair = annCache.hair;
    var s = Math.max(0.65, W / 740);
    var hx = W * 0.20, hy = H * 0.50, hr = Math.min(H * 0.33, W * 0.125);
    var ex = W * 0.85, ey = H * 0.53, er = Math.min(34 * s, H * 0.24);
    var fx = W * 0.73, fy = H * 0.42;

    // Cached dark satellite glow + dashed boundary
    c.drawImage(annCache.sprite, hx - annCache.sr, hy - annCache.sr);
    c.strokeStyle = light ? "rgba(158,108,0,0.34)" : "rgba(236,198,106,0.30)";
    c.setLineDash([3, 5]); c.lineWidth = 1;
    c.beginPath(); c.arc(hx, hy, hr, 0, TAU); c.stroke(); c.setLineDash([]);

    // Ambient orbiting WIMPs (flat circles, super fast)
    var dmCol = light ? "#6D46B8" : "#B89BFF";
    c.fillStyle = dmCol; c.globalAlpha = 0.45;
    for (var i = 0; i < 18; i++) {
      var a = i * 2.39996 + (still ? 0 : t * 0.00055 * (i % 2 ? 1 : -0.75));
      var rr = hr * (0.22 + 0.68 * ((i * 41 % 100) / 100));
      c.beginPath(); c.arc(hx + Math.cos(a) * rr, hy + Math.sin(a) * rr * 0.86, 1.8 * s, 0, TAU); c.fill();
    }
    c.globalAlpha = 1;

    // Straight line-of-sight guide
    c.strokeStyle = hair; c.setLineDash([2, 6]); c.lineWidth = 0.9;
    c.beginPath(); c.moveTo(hx + hr + 6, hy); c.lineTo(fx - 26 * s, fy); c.stroke(); c.setLineDash([]);

    if (!still) {
      if (!annEvents.length || t - annLast > 1950) {
        annLast = t;
        var a0 = -0.5 + (Math.random() - 0.5) * 0.45;
        annEvents.push({ t: 0, dur: 2.9, a1: a0, a2: a0 + Math.PI, hit: false,
          rays: [Math.atan2(fy - hy, fx - hx), -0.95, 0.82, -2.25, 2.35] });
      }
      annEvents = annEvents.filter(function (ev) { ev.t += dt; return ev.t < ev.dur; });
      annHits = annHits.filter(function (h) { h.age += dt; return h.age < 1.2; });
    } else if (!annEvents.length) {
      annEvents.push({ t: 1.5, dur: 2.9, a1: -0.5, a2: Math.PI - 0.5, hit: false,
        rays: [Math.atan2(fy - hy, fx - hx), -0.95, 0.82, -2.25, 2.35] });
    }

    var gamCol = light ? "#B8561C" : "#ECC66A";
    annEvents.forEach(function (ev) {
      var u = ev.t / ev.dur;
      if (u < 0.26) {
        var f = 1 - u / 0.26, d0 = hr * 0.78 * f;
        [ev.a1, ev.a2].forEach(function (ang) {
          var px = hx + Math.cos(ang) * d0, py = hy + Math.sin(ang) * d0;
          c.fillStyle = dmCol; c.beginPath(); c.arc(px, py, 3.8 * s, 0, TAU); c.fill();
          c.font = '11px ' + MONO; c.fillStyle = ink; c.textAlign = "center";
          c.fillText("χ", px, py - 8 * s);
        });
      } else {
        var age = (u - 0.26) / 0.74;
        if (age < 0.16) {
          var fl = 1 - age / 0.16;
          c.fillStyle = "rgba(255,240,185," + (0.8 * fl).toFixed(2) + ")";
          c.beginPath(); c.arc(hx, hy, (5 + 15 * (1 - fl)) * s, 0, TAU); c.fill();
        }
        if (age < 0.34) {
          c.save(); c.globalAlpha = Math.sin(age / 0.34 * Math.PI);
          c.font = '11px ' + MONO; c.fillStyle = dm; c.textAlign = "center";
          c.fillText("χ + χ → γ", hx, hy - hr - 8);
          c.restore();
        }
        ev.rays.forEach(function (ang, idx) {
          if (idx === 0) {
            var k = clamp(age / 0.78, 0, 1);
            if (k >= 0.95 && !ev.hit) { ev.hit = true; annHits.push({ age: 0 }); }
            if (k < 0.99) {
              var dist = Math.hypot(fx - hx, fy - hy);
              var head = k * dist, tail = Math.max(0, head - 48 * s);
              var x0 = hx + Math.cos(ang) * tail, y0 = hy + Math.sin(ang) * tail;
              var x1 = hx + Math.cos(ang) * head, y1 = hy + Math.sin(ang) * head;
              drawWave(c, x0, y0, x1, y1, 9 * s, 3.3 * s, gamCol, 2.0);
              c.fillStyle = gamCol; c.beginPath(); c.arc(x1, y1, 2.6 * s, 0, TAU); c.fill();
              if (k > 0.20 && k < 0.84) {
                c.font = '11px ' + MONO; c.fillStyle = gamCol; c.textAlign = "center";
                c.fillText("γ", (x0 + x1) * 0.5, (y0 + y1) * 0.5 - 10 * s);
              }
            }
          } else {
            var dMax = Math.min(W * 0.25, H * 0.62), h2 = age * dMax, t2 = Math.max(0, h2 - 34 * s);
            var al = clamp(1 - age * 1.15, 0, 1) * 0.52;
            if (al > 0.02) {
              c.save(); c.globalAlpha = al;
              drawWave(c, hx + Math.cos(ang) * t2, hy + Math.sin(ang) * t2, hx + Math.cos(ang) * h2, hy + Math.sin(ang) * h2, 8 * s, 2.5 * s, hot, 1.3);
              c.restore();
            }
          }
        });
      }
    });

    // Orbit ring around real NASA Earth
    c.strokeStyle = hair; c.setLineDash([2, 4]); c.lineWidth = 0.95;
    c.beginPath(); c.ellipse(ex, ey, er * 2.55, er * 1.15, -0.32, 0, TAU); c.stroke(); c.setLineDash([]);

    // Real NASA Apollo 17 Blue Marble Earth!
    if (earthImg.complete && earthImg.naturalWidth) {
      c.save();
      c.beginPath(); c.arc(ex, ey, er, 0, TAU); c.clip();
      c.drawImage(earthImg, ex - er, ey - er, er * 2, er * 2);
      c.restore();
      c.strokeStyle = light ? "rgba(37,99,235,0.28)" : "rgba(120,185,255,0.38)"; c.lineWidth = 1.2;
      c.beginPath(); c.arc(ex, ey, er, 0, TAU); c.stroke();
    } else {
      c.fillStyle = "#2457A0"; c.beginPath(); c.arc(ex, ey, er, 0, TAU); c.fill();
    }

    // Detection pulse rings on Fermi
    annHits.forEach(function (h) {
      var f = h.age / 1.2;
      c.save(); c.strokeStyle = gamCol; c.globalAlpha = (1 - f) * 0.78; c.lineWidth = 1.6;
      c.beginPath(); c.arc(fx, fy, (10 + 24 * f) * s, 0, TAU); c.stroke(); c.restore();
    });

    // Sleek Fermi-LAT icon
    c.save(); c.translate(fx, fy); c.rotate(-0.28); c.scale(s, s);
    c.fillStyle = light ? "#254982" : "#2D5599"; c.strokeStyle = light ? "#131A23" : "#DCE3F0"; c.lineWidth = 1;
    c.fillRect(-26, -3.5, 17, 7); c.strokeRect(-26, -3.5, 17, 7);
    c.fillRect(9, -3.5, 17, 7); c.strokeRect(9, -3.5, 17, 7);
    c.fillStyle = light ? "#C89228" : "#E8BE62";
    c.fillRect(-6.5, -5, 13, 10); c.strokeRect(-6.5, -5, 13, 10);
    c.fillStyle = light ? "#F2F5FA" : "#DDE5F2";
    c.fillRect(-7.5, -13, 15, 8); c.strokeRect(-7.5, -13, 15, 8);
    c.restore();

    // Crisp labels
    c.font = '11px ' + MONO; c.fillStyle = ink; c.textAlign = "center";
    c.fillText(isES() ? "satélite oscuro" : "dark satellite", hx, H - 18);
    c.font = '9.5px ' + MONO; c.fillStyle = mut;
    c.fillText(isES() ? "(sin estrellas · pocos kpc)" : "(no stars · a few kpc)", hx, H - 5);
    c.fillStyle = ink; c.font = '10.5px ' + MONO;
    c.fillText("Fermi-LAT", fx, fy - 24 * s);
    c.fillStyle = mut;
    c.fillText(isES() ? "Tierra" : "Earth", ex, ey + er + 14);
    c.fillText(isES() ? "rayos gamma en línea recta" : "gamma rays travel in straight lines", (hx + fx) * 0.5, H - 8);
  }

  /* =========================================================================
     FIG 3: Static editorial illustration — Milky Way inside host halo ->
            subhalos (dwarfs & dark satellites) -> zoom showing sub-subhalos!
     ========================================================================= */
  function drawHaloSchematic() {
    var cv = document.getElementById("unHaloCv"), p = prepCanvas(cv); if (!p) return;
    var c = p.c, W = p.W, H = p.H, light = isLight();
    var ink = tok("--ink"), mut = tok("--muted"), dm = tok("--dm"), hot = tok("--hot"), hair = tok("--hair");

    var R = Math.min(H * 0.40, W * 0.24), cx = W * 0.30, cy = H * 0.50;
    var zR = Math.min(H * 0.34, W * 0.19), zx = W * 0.77, zy = H * 0.50;

    // 1. LEFT: Milky Way host dark matter halo
    var gHost = c.createRadialGradient(cx, cy, 4, cx, cy, R);
    if (light) {
      gHost.addColorStop(0, "rgba(158,108,0,0.22)"); gHost.addColorStop(0.55, "rgba(104,76,178,0.12)"); gHost.addColorStop(1, "rgba(104,76,178,0.02)");
    } else {
      gHost.addColorStop(0, "rgba(236,198,106,0.24)"); gHost.addColorStop(0.55, "rgba(130,86,214,0.16)"); gHost.addColorStop(1, "rgba(130,86,214,0.02)");
    }
    c.fillStyle = gHost; c.beginPath(); c.arc(cx, cy, R, 0, TAU); c.fill();
    c.strokeStyle = light ? "rgba(104,76,178,0.45)" : "rgba(170,145,235,0.42)";
    c.setLineDash([4, 4]); c.lineWidth = 1.2;
    c.beginPath(); c.arc(cx, cy, R, 0, TAU); c.stroke(); c.setLineDash([]);

    // Milky Way spiral galaxy sketch in center
    c.save(); c.translate(cx, cy); c.rotate(-0.26);
    var mwG = c.createRadialGradient(0, 0, 1, 0, 0, R * 0.26);
    mwG.addColorStop(0, light ? "#B8561C" : "#FFF6D6");
    mwG.addColorStop(0.45, light ? "rgba(158,108,0,0.65)" : "rgba(236,198,106,0.65)");
    mwG.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = mwG; c.beginPath(); c.ellipse(0, 0, R * 0.26, R * 0.085, 0, 0, TAU); c.fill();
    c.fillStyle = light ? "#131A23" : "#FFFDF4";
    c.beginPath(); c.ellipse(0, 0, R * 0.06, R * 0.032, 0, 0, TAU); c.fill();
    c.restore();

    // Helper for small subhalos
    var subCol = light ? "#6D46B8" : "#A78BFA";
    var dwCol = light ? "#B87800" : "#ECC66A";
    function drawSub(x, y, r, isDw) {
      var g = c.createRadialGradient(x, y, 0, x, y, r);
      if (isDw) {
        g.addColorStop(0, light ? "rgba(184,120,0,0.65)" : "rgba(236,198,106,0.75)");
        g.addColorStop(0.55, light ? "rgba(184,120,0,0.22)" : "rgba(236,198,106,0.24)");
        g.addColorStop(1, "rgba(0,0,0,0)");
      } else {
        g.addColorStop(0, light ? "rgba(109,70,184,0.52)" : "rgba(167,139,250,0.62)");
        g.addColorStop(0.55, light ? "rgba(109,70,184,0.18)" : "rgba(167,139,250,0.22)");
        g.addColorStop(1, "rgba(0,0,0,0)");
      }
      c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
      if (isDw) {
        c.fillStyle = light ? "#131A23" : "#FFF8DF";
        c.beginPath(); c.arc(x, y, 2.2, 0, TAU); c.fill();
      }
    }

    // Deterministic subhalos inside the Milky Way halo
    var sd = 3133, rnd = function () { sd = (sd * 16807) % 2147483647; return (sd - 1) / 2147483646; };
    var targetSub = [cx + R * 0.56, cy - R * 0.24, 11];
    var dwSample = [cx - R * 0.44, cy - R * 0.42];
    for (var i = 0; i < 48; i++) {
      var ang = rnd() * TAU, rr = R * (0.28 + 0.64 * Math.sqrt(rnd()));
      var x = cx + Math.cos(ang) * rr, y = cy + Math.sin(ang) * rr;
      if (Math.hypot(x - targetSub[0], y - targetSub[1]) < 16) continue;
      drawSub(x, y, 3.2 + 5.8 * Math.pow(rnd(), 1.8), false);
    }
    // 6 luminous dwarf galaxies
    [dwSample, [cx + R * 0.22, cy + R * 0.55], [cx - R * 0.62, cy + R * 0.24], [cx + R * 0.36, cy - R * 0.64], [cx - R * 0.16, cy + R * 0.72], [cx + R * 0.68, cy + R * 0.32]].forEach(function (pt) {
      drawSub(pt[0], pt[1], 11, true);
    });
    // The highlighted dark subhalo to zoom into!
    drawSub(targetSub[0], targetSub[1], targetSub[2], false);
    c.strokeStyle = subCol; c.lineWidth = 1.4;
    c.beginPath(); c.arc(targetSub[0], targetSub[1], targetSub[2], 0, TAU); c.stroke();

    // 2. Zoom cone from targetSub -> right magnifying lens
    c.strokeStyle = light ? "rgba(109,70,184,0.45)" : "rgba(167,139,250,0.45)";
    c.setLineDash([3, 4]); c.lineWidth = 1;
    c.beginPath();
    c.moveTo(targetSub[0] + 4, targetSub[1] - targetSub[2]); c.lineTo(zx - zR * 0.25, zy - zR);
    c.moveTo(targetSub[0] + 4, targetSub[1] + targetSub[2]); c.lineTo(zx - zR * 0.25, zy + zR);
    c.stroke(); c.setLineDash([]);

    // 3. RIGHT: Zoomed-in dark subhalo containing nested sub-subhalos (and sub-sub-subhalos!)
    var gZ = c.createRadialGradient(zx, zy, 3, zx, zy, zR);
    if (light) {
      gZ.addColorStop(0, "rgba(109,70,184,0.28)"); gZ.addColorStop(0.65, "rgba(109,70,184,0.12)"); gZ.addColorStop(1, "rgba(109,70,184,0.02)");
    } else {
      gZ.addColorStop(0, "rgba(167,139,250,0.34)"); gZ.addColorStop(0.65, "rgba(130,86,214,0.14)"); gZ.addColorStop(1, "rgba(130,86,214,0.02)");
    }
    c.fillStyle = gZ; c.beginPath(); c.arc(zx, zy, zR, 0, TAU); c.fill();
    c.strokeStyle = subCol; c.lineWidth = 1.3;
    c.beginPath(); c.arc(zx, zy, zR, 0, TAU); c.stroke();

    // Sub-subhalos inside the zoomed subhalo
    var subSubs = [
      [-0.42, -0.32, 0.22], [0.36, -0.26, 0.19], [-0.18, 0.40, 0.20], [0.44, 0.34, 0.16],
      [-0.55, 0.16, 0.14], [0.10, -0.54, 0.15], [0.12, 0.08, 0.13], [-0.28, -0.02, 0.11]
    ];
    subSubs.forEach(function (ss, idx) {
      var sx = zx + ss[0] * zR, sy = zy + ss[1] * zR, sr = ss[2] * zR;
      drawSub(sx, sy, sr, false);
      c.strokeStyle = light ? "rgba(109,70,184,0.4)" : "rgba(196,181,253,0.45)";
      c.setLineDash([2, 2.5]); c.lineWidth = 0.9;
      c.beginPath(); c.arc(sx, sy, sr, 0, TAU); c.stroke(); c.setLineDash([]);
      // tiny sub-sub-subhalos inside the biggest sub-subhalos!
      if (idx < 4) {
        drawSub(sx - sr * 0.35, sy - sr * 0.22, sr * 0.28, false);
        drawSub(sx + sr * 0.32, sy + sr * 0.26, sr * 0.24, false);
      }
    });
    // Tiny dots for even smaller unresolved clumps
    for (var m = 0; m < 28; m++) {
      var a2 = rnd() * TAU, r2 = zR * (0.15 + 0.78 * Math.sqrt(rnd()));
      c.fillStyle = light ? "rgba(109,70,184,0.42)" : "rgba(216,180,254,0.52)";
      c.beginPath(); c.arc(zx + Math.cos(a2) * r2, zy + Math.sin(a2) * r2, 1.4, 0, TAU); c.fill();
    }

    // Crisp annotations
    c.font = '10.5px ' + MONO;
    c.fillStyle = ink; c.textAlign = "center";
    c.fillText(isES() ? "Halo de la Vía Láctea (~10¹² M☉)" : "Milky Way dark halo (~10¹² M☉)", cx, cy - R - 8);
    c.fillStyle = mut; c.font = '9.5px ' + MONO;
    c.fillText(isES() ? "Vía Láctea" : "Milky Way", cx, cy + R * 0.20 + 6);

    // Legend under left halo
    c.font = '10px ' + MONO; c.textAlign = "center";
    c.fillStyle = dwCol; c.fillText("● " + (isES() ? "enanas (>10⁷ M☉, con estrellas)" : "dwarfs (>10⁷ M☉, with stars)"), cx, H - 16);
    c.fillStyle = subCol; c.fillText("● " + (isES() ? "satélites oscuros (<10⁷ M☉, sin estrellas)" : "dark satellites (<10⁷ M☉, no stars)"), cx, H - 3);

    // Zoom label
    c.font = '10.5px ' + MONO; c.fillStyle = subCol; c.textAlign = "center";
    c.fillText(isES() ? "Zoom: subhalo → sub-subhalos" : "Zoom: subhalo → sub-subhalos", zx, zy - zR - 8);
    c.font = '9.5px ' + MONO; c.fillStyle = mut;
    c.fillText(isES() ? "estructura jerárquica (ΛCDM)" : "hierarchical structure (ΛCDM)", zx, zy + zR + 15);
  }

  /* =========================================================================
     FIG 4: BIG, CRISP Interactive 4FGL-DR4 Filter Explorer
            Panel A: Full-width Hammer sky map colored by significance (Fig. 1)
            Panel B: Full-width publication E_peak - beta plot with smooth KDE contours (Fig. 3)
     ========================================================================= */
  var FST = { cut1: true, cut2: true, cut3: true, beta: true, mw_c2: true, mw_rad: true, mw_x: true, mw_sim: true };
  var hoverSky = null, hoverBeta = null;

  function evalFilters() {
    var unids = D.catalog.unids, keep = [], n = 0;
    var c1 = 0, c2 = 0, c3 = 0, cb = 0, cmw = 0;
    var mwMask = (FST.mw_c2 ? 1 : 0) | (FST.mw_rad ? 2 : 0) | (FST.mw_x ? 4 : 0) | (FST.mw_sim ? 8 : 0);
    for (var i = 0; i < unids.length; i++) {
      var u = unids[i];
      var ok1 = !FST.cut1 || Math.abs(u[2]) > 20;
      var ok2 = ok1 && (!FST.cut2 || u[3] < 27.69);
      var ok3 = ok2 && (!FST.cut3 || u[4] > 5);
      var okB = ok3 && (!FST.beta || u[7] >= 2);
      var okMW = okB && ((u[8] & mwMask) === 0);
      if (ok1) c1++; if (ok2) c2++; if (ok3) c3++; if (okB) cb++; if (okMW) cmw++;
      keep.push(okMW ? 1 : 0); if (okMW) n++;
    }
    return { keep: keep, n: n, steps: [unids.length, c1, c2, c3, cb, cmw] };
  }

  // Build razor-sharp anti-aliased KDE contour image + vector Marching Squares isolines ONCE
  var kdeCache = null, kdeTheme = "";
  function smoothstep(e0, e1, x) {
    var t = clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  }
  function marchingSegments(grid, gw, gh, level) {
    var segs = [];
    function interp(v1, v2) { return (level - v1) / (v2 - v1 + 1e-12); }
    for (var y = 0; y < gh - 1; y++) {
      for (var x = 0; x < gw - 1; x++) {
        var v0 = grid[y * gw + x], v1 = grid[y * gw + x + 1];
        var v2 = grid[(y + 1) * gw + x + 1], v3 = grid[(y + 1) * gw + x];
        var idx = (v0 >= level ? 1 : 0) | (v1 >= level ? 2 : 0) | (v2 >= level ? 4 : 0) | (v3 >= level ? 8 : 0);
        if (idx === 0 || idx === 15) continue;
        var pts = [];
        if ((v0 >= level) !== (v1 >= level)) pts.push([(x + interp(v0, v1)) / (gw - 1), y / (gh - 1)]);
        if ((v1 >= level) !== (v2 >= level)) pts.push([(x + 1) / (gw - 1), (y + interp(v1, v2)) / (gh - 1)]);
        if ((v2 >= level) !== (v3 >= level)) pts.push([(x + 1 - interp(v2, v3)) / (gw - 1), (y + 1) / (gh - 1)]);
        if ((v3 >= level) !== (v0 >= level)) pts.push([x / (gw - 1), (y + 1 - interp(v3, v0)) / (gh - 1)]);
        if (pts.length === 2) segs.push(pts[0][0], pts[0][1], pts[1][0], pts[1][1]);
        else if (pts.length === 4) {
          segs.push(pts[0][0], pts[0][1], pts[1][0], pts[1][1]);
          segs.push(pts[2][0], pts[2][1], pts[3][0], pts[3][1]);
        }
      }
    }
    return segs;
  }
  function ensureKDE() {
    var th = isLight() ? "l" : "d";
    if (kdeCache && kdeTheme === th) return kdeCache;
    kdeTheme = th;
    var GW = 150, GH = 105;
    var lx0 = -2.2, lx1 = 3.5, ly0 = -2.0, ly1 = 0.0;

    function buildGrid(pts, sx, sy) {
      var g = new Float32Array(GW * GH), mx = 0;
      var lp = pts.filter(function (p) { return p[0] > 0 && p[1] > 0; }).map(function (p) { return [Math.log10(p[0]), Math.log10(p[1])]; });
      for (var py = 0; py < GH; py++) {
        var y = ly1 - py / (GH - 1) * (ly1 - ly0);
        for (var px = 0; px < GW; px++) {
          var x = lx0 + px / (GW - 1) * (lx1 - lx0);
          var sum = 0;
          for (var i = 0; i < lp.length; i++) {
            var dx = (x - lp[i][0]) / sx, dy = (y - lp[i][1]) / sy;
            var d2 = dx * dx + dy * dy;
            if (d2 < 9) sum += Math.exp(-0.5 * d2);
          }
          g[py * GW + px] = sum;
          if (sum > mx) mx = sum;
        }
      }
      if (mx > 0) for (var k = 0; k < g.length; k++) g[k] /= mx;
      return g;
    }

    var gAgn = buildGrid(D.catalog.betaplot.agn, 0.38, 0.18);
    var gPsr = buildGrid(D.catalog.betaplot.psr, 0.24, 0.14);
    var agnRGB = th === "l" ? [59, 130, 224] : [86, 154, 245];
    var psrRGB = th === "l" ? [216, 62, 72] : [244, 102, 114];

    // Render anti-aliased fills at 600x420 via bilinear sampling + smoothstep transitions
    var KW = 600, KH = 420;
    var cv = document.createElement("canvas"); cv.width = KW; cv.height = KH;
    var kx = cv.getContext("2d"), img = kx.createImageData(KW, KH), dat = img.data;
    function bilerp(g, fx, fy) {
      var x0 = fx | 0, y0 = fy | 0, x1 = Math.min(GW - 1, x0 + 1), y1 = Math.min(GH - 1, y0 + 1);
      var tx = fx - x0, ty = fy - y0;
      var i00 = y0 * GW + x0, i10 = y0 * GW + x1, i01 = y1 * GW + x0, i11 = y1 * GW + x1;
      return (g[i00] * (1 - tx) + g[i10] * tx) * (1 - ty) + (g[i01] * (1 - tx) + g[i11] * tx) * ty;
    }
    for (var py2 = 0; py2 < KH; py2++) {
      var fy = py2 / (KH - 1) * (GH - 1);
      for (var px2 = 0; px2 < KW; px2++) {
        var fx = px2 / (KW - 1) * (GW - 1);
        var a = bilerp(gAgn, fx, fy), p = bilerp(gPsr, fx, fy);
        var alA = 0.08 * smoothstep(0.05, 0.075, a) + 0.10 * smoothstep(0.205, 0.235, a) + 0.13 * smoothstep(0.505, 0.54, a);
        var alP = 0.10 * smoothstep(0.04, 0.065, p) + 0.13 * smoothstep(0.165, 0.195, p) + 0.16 * smoothstep(0.465, 0.50, p);
        if (alA < 0.002 && alP < 0.002) continue;
        var outA = alP + alA * (1 - alP);
        var r = (psrRGB[0] * alP + agnRGB[0] * alA * (1 - alP)) / outA;
        var gg = (psrRGB[1] * alP + agnRGB[1] * alA * (1 - alP)) / outA;
        var b = (psrRGB[2] * alP + agnRGB[2] * alA * (1 - alP)) / outA;
        var o = (py2 * KW + px2) << 2;
        dat[o] = r | 0; dat[o + 1] = gg | 0; dat[o + 2] = b | 0; dat[o + 3] = (outA * 255) | 0;
      }
    }
    kx.putImageData(img, 0, 0);

    // Precompute crisp vector contour segments for 1/2/3-sigma outlines
    kdeCache = {
      cv: cv,
      agnLines: [0.06, 0.22, 0.52].map(function (lv) { return marchingSegments(gAgn, GW, GH, lv); }),
      psrLines: [0.05, 0.18, 0.48].map(function (lv) { return marchingSegments(gPsr, GW, GH, lv); })
    };
    return kdeCache;
  }

  function drawFiltSky() {
    var cv = document.getElementById("unFiltSkyCv"), p = prepCanvas(cv); if (!p) return;
    var c = p.c, W = p.W, H = p.H, light = isLight();
    var ink = tok("--ink"), mut = tok("--muted"), hair = tok("--hair");
    var res = evalFilters();

    var padB = 34, padT = 18;
    var rx = Math.min((W - 56) * 0.5, (H - padT - padB)), ry = rx * 0.5;
    var cx = W * 0.5, cy = padT + ry;

    c.save();
    c.beginPath(); c.ellipse(cx, cy, rx, ry, 0, 0, TAU); c.clip();
    c.fillStyle = light ? "#EEF2F7" : "#070B14"; c.fillRect(cx - rx, cy - ry, rx * 2, ry * 2);

    if (fermiImg.complete && fermiImg.naturalWidth) {
      c.save(); c.globalAlpha = light ? 0.10 : 0.22;
      c.drawImage(fermiImg, cx - rx, cy - ry, rx * 2, ry * 2);
      c.restore();
    }

    // Subtle Galactic graticule
    c.strokeStyle = light ? "rgba(19,26,35,0.10)" : "rgba(255,255,255,0.10)"; c.lineWidth = 0.7;
    [-60, -30, 0, 30, 60].forEach(function (b0) {
      c.beginPath();
      for (var l = -180; l <= 180; l += 8) { var q = hammerFwd(l, b0); if (l === -180) c.moveTo(cx + q[0] * rx, cy - q[1] * ry); else c.lineTo(cx + q[0] * rx, cy - q[1] * ry); }
      c.stroke();
    });
    if (FST.cut1) {
      c.fillStyle = light ? "rgba(19,26,35,0.10)" : "rgba(220,227,240,0.08)";
      c.beginPath();
      for (var l1 = -180; l1 <= 180; l1 += 6) { var q1 = hammerFwd(l1, 20); if (l1 === -180) c.moveTo(cx + q1[0] * rx, cy - q1[1] * ry); else c.lineTo(cx + q1[0] * rx, cy - q1[1] * ry); }
      for (var l2 = 180; l2 >= -180; l2 -= 6) { var q2 = hammerFwd(l2, -20); c.lineTo(cx + q2[0] * rx, cy - q2[1] * ry); }
      c.closePath(); c.fill();
    }

    var unids = D.catalog.unids;
    // Rejected sources softly dimmed
    c.fillStyle = light ? "rgba(86,99,115,0.20)" : "rgba(154,166,180,0.18)";
    for (var i = 0; i < unids.length; i++) {
      if (res.keep[i]) continue;
      var xy = hammerFwd(unids[i][1], unids[i][2]);
      c.beginPath(); c.arc(cx + xy[0] * rx, cy - xy[1] * ry, 1.15, 0, TAU); c.fill();
    }
    // Surviving sources colored by detection significance (Fig. 1!)
    var rad = res.n <= 100 ? 3.2 : res.n <= 300 ? 2.4 : 1.9;
    var bestH = null, bestD = 12;
    for (var j = 0; j < unids.length; j++) {
      if (!res.keep[j]) continue;
      var xy2 = hammerFwd(unids[j][1], unids[j][2]), x2 = cx + xy2[0] * rx, y2 = cy - xy2[1] * ry;
      c.fillStyle = sigColor(unids[j][4]);
      c.beginPath(); c.arc(x2, y2, rad, 0, TAU); c.fill();
      if (hoverSky) {
        var dd = Math.hypot(x2 - hoverSky[0], y2 - hoverSky[1]);
        if (dd < bestD) { bestD = dd; bestH = { u: unids[j], x: x2, y: y2 }; }
      }
    }
    if (bestH) {
      c.strokeStyle = "#FFF4CE"; c.lineWidth = 1.6;
      c.beginPath(); c.arc(bestH.x, bestH.y, rad + 3.5, 0, TAU); c.stroke();
    }
    c.restore();

    c.strokeStyle = hair; c.lineWidth = 1.15;
    c.beginPath(); c.ellipse(cx, cy, rx, ry, 0, 0, TAU); c.stroke();

    // Clean significance colorbar below map
    var cbW = Math.min(200, W * 0.42), cbX = cx - cbW * 0.5, cbY = cy + ry + 11;
    var gr = c.createLinearGradient(cbX, 0, cbX + cbW, 0);
    SIG_RAMP.forEach(function (rgb, idx) { gr.addColorStop(idx / (SIG_RAMP.length - 1), "rgb(" + rgb.join(",") + ")"); });
    c.fillStyle = gr; c.fillRect(cbX, cbY, cbW, 7);
    c.strokeStyle = hair; c.lineWidth = 0.7; c.strokeRect(cbX, cbY, cbW, 7);
    c.font = '9.5px ' + MONO; c.fillStyle = mut;
    c.textAlign = "right"; c.fillText("5σ", cbX - 6, cbY + 7);
    c.textAlign = "left"; c.fillText("20σ (" + (isES() ? "significancia" : "significance") + ")", cbX + cbW + 6, cbY + 7);

    // Hover tooltip
    if (bestH) {
      var u0 = bestH.u, l0 = u0[1] > 180 ? u0[1] - 360 : u0[1];
      var lbl = u0[0] + " · (" + l0.toFixed(1) + "°, " + u0[2].toFixed(1) + "°) · " + u0[4].toFixed(1) + "σ · VI=" + u0[3].toFixed(1);
      c.font = '10px ' + MONO;
      var tw = c.measureText(lbl).width + 12, tx = clamp(bestH.x - tw * 0.5, 6, W - tw - 6), ty = Math.max(4, bestH.y - 26);
      c.fillStyle = light ? "rgba(255,255,255,0.94)" : "rgba(11,17,28,0.92)";
      c.strokeStyle = hair; c.lineWidth = 1;
      c.fillRect(tx, ty, tw, 18); c.strokeRect(tx, ty, tw, 18);
      c.fillStyle = ink; c.textAlign = "left"; c.fillText(lbl, tx + 6, ty + 12.5);
    }
  }

  function drawFiltBeta() {
    var cv = document.getElementById("unFiltBetaCv"), p = prepCanvas(cv); if (!p) return;
    var c = p.c, W = p.W, H = p.H, light = isLight();
    var ink = tok("--ink"), mut = tok("--muted"), hot = tok("--hot"), hair = tok("--hair");
    var res = evalFilters();

    var m = { l: 58, r: 18, t: 22, b: 36 };
    var lx0 = -2.2, lx1 = 3.5, ly0 = -2.0, ly1 = 0.0;
    var sx = function (e) { return m.l + (Math.log10(e) - lx0) / (lx1 - lx0) * (W - m.l - m.r); };
    var sy = function (b) { return (H - m.b) - (Math.log10(b) - ly0) / (ly1 - ly0) * (H - m.t - m.b); };

    drawAxes(c, m, W, H, {
      xticks: [-2, -1, 0, 1, 2, 3].map(function (e) { return { x: sx(Math.pow(10, e)), lbl: pow10Str(e) }; }),
      yticks: [-2, -1, 0].map(function (b) { return { y: sy(Math.pow(10, b)), lbl: pow10Str(b) }; }),
      xlabel: "E_peak [GeV]", ylabel: "spectral curvature β"
    });

    c.save(); c.beginPath(); c.rect(m.l, m.t, W - m.l - m.r, H - m.t - m.b); c.clip();
    // Smooth anti-aliased KDE fills + crisp vector contour lines!
    var kde = ensureKDE(), pw = W - m.l - m.r, ph = H - m.t - m.b;
    c.imageSmoothingEnabled = true; c.imageSmoothingQuality = "high";
    c.drawImage(kde.cv, m.l, m.t, pw, ph);
    function strokeSegs(lines, col, alphas) {
      lines.forEach(function (segs, idx) {
        c.strokeStyle = col; c.globalAlpha = alphas[idx]; c.lineWidth = idx === 2 ? 1.1 : 0.8;
        c.beginPath();
        for (var s = 0; s < segs.length; s += 4) {
          c.moveTo(m.l + segs[s] * pw, m.t + segs[s + 1] * ph);
          c.lineTo(m.l + segs[s + 2] * pw, m.t + segs[s + 3] * ph);
        }
        c.stroke();
      });
      c.globalAlpha = 1;
    }
    strokeSegs(kde.agnLines, light ? "#2563EB" : "#6FA4FF", [0.32, 0.48, 0.65]);
    strokeSegs(kde.psrLines, light ? "#DC2626" : "#FF6B7A", [0.35, 0.52, 0.72]);

    // CosmiXs DM region polygon
    var poly = D.catalog.betaplot.dm_poly;
    if (poly && poly.length) {
      c.fillStyle = FST.beta ? (light ? "rgba(147,51,234,0.16)" : "rgba(192,132,252,0.18)") : "rgba(192,132,252,0.06)";
      c.strokeStyle = FST.beta ? (light ? "#7E22CE" : "#C084FC") : "rgba(192,132,252,0.35)";
      c.lineWidth = 1.6;
      c.beginPath();
      poly.forEach(function (pt, idx) {
        var x = sx(Math.max(1e-3, pt[0])), y = sy(Math.max(1e-3, pt[1]));
        if (idx === 0) c.moveTo(x, y); else c.lineTo(x, y);
      });
      c.closePath(); c.fill(); c.stroke();
    }

    var unids = D.catalog.unids;
    // Cut I-III rejected in soft grey
    c.fillStyle = light ? "rgba(86,99,115,0.22)" : "rgba(154,166,180,0.20)";
    for (var i = 0; i < unids.length; i++) {
      if (res.keep[i] || unids[i][7] < 1) continue;
      var ep0 = unids[i][5], bt0 = unids[i][6];
      if (ep0 > 0 && bt0 > 0) { c.beginPath(); c.arc(sx(ep0), sy(bt0), 2.1, 0, TAU); c.fill(); }
    }
    // Surviving unIDs sized by significance (just like Fig. 3!)
    var bestB = null, bestBD = 12;
    for (var k = 0; k < unids.length; k++) {
      if (!res.keep[k]) continue;
      var ep = unids[k][5], bt = unids[k][6];
      if (ep <= 0 || bt <= 0) continue;
      var x = sx(ep), y = sy(bt), r = clamp(2.2 + Math.sqrt(unids[k][4]) * 0.42, 2.5, 5.8);
      c.fillStyle = hot; c.strokeStyle = light ? "#FFFFFF" : "#070B12"; c.lineWidth = 0.7;
      c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.stroke();
      if (hoverBeta) {
        var dd = Math.hypot(x - hoverBeta[0], y - hoverBeta[1]);
        if (dd < bestBD) { bestBD = dd; bestB = { u: unids[k], x: x, y: y, r: r }; }
      }
    }
    if (bestB) {
      c.strokeStyle = "#FFF4CE"; c.lineWidth = 1.6;
      c.beginPath(); c.arc(bestB.x, bestB.y, bestB.r + 3, 0, TAU); c.stroke();
    }

    // Crisp legend top-right
    c.font = '10.5px ' + MONO; c.textAlign = "right";
    c.fillStyle = light ? "#2563EB" : "#6FA4FF"; c.fillText("■ AGN (1–3σ)", W - m.r - 10, m.t + 16);
    c.fillStyle = light ? "#DC2626" : "#FF6B7A"; c.fillText("■ PSR (1–3σ)", W - m.r - 10, m.t + 31);
    c.fillStyle = light ? "#7E22CE" : "#C084FC"; c.fillText("■ DM region (CosmiXs)", W - m.r - 10, m.t + 46);
    c.fillStyle = hot; c.fillText("● " + (isES() ? "unIDs supervivientes" : "surviving unIDs") + " (" + res.n + ")", W - m.r - 10, m.t + 61);
    c.restore();

    c.font = '11px ' + MONO; c.fillStyle = ink; c.textAlign = "left";
    c.fillText(isES() ? "β-plot (LogParabola E_peak vs curvatura β)" : "β-plot (LogParabola E_peak vs curvature β)", m.l + 4, 14);

    if (bestB) {
      var u1 = bestB.u, lbl1 = u1[0] + " · E_peak=" + u1[5].toFixed(2) + " GeV · β=" + u1[6].toFixed(2) + " · " + u1[4].toFixed(1) + "σ";
      c.font = '10px ' + MONO;
      var tw = c.measureText(lbl1).width + 12, tx = clamp(bestB.x - tw * 0.5, m.l + 4, W - m.r - tw - 4), ty = Math.max(m.t + 4, bestB.y - 26);
      c.fillStyle = light ? "rgba(255,255,255,0.94)" : "rgba(11,17,28,0.92)";
      c.strokeStyle = hair; c.lineWidth = 1;
      c.fillRect(tx, ty, tw, 18); c.strokeRect(tx, ty, tw, 18);
      c.fillStyle = ink; c.textAlign = "left"; c.fillText(lbl1, tx + 6, ty + 12.5);
    }
  }

  function drawFilters() {
    var res = evalFilters();
    var cntEl = document.getElementById("unFiltCount");
    if (cntEl) cntEl.innerHTML = "<b>" + res.n.toLocaleString() + "</b> / 2,428 " + (isES() ? "candidatas" : "candidates");
    drawFiltSky();
    drawFiltBeta();
  }

  /* =========================================================================
     FIG 5 (Side-by-Side): CosmiXs DM Spectra (left) + Real Fermipy SED Fit (right)
     ========================================================================= */
  var cxCh = "bb", cxMi = 9, selSrc = "4FGL J2342.4-4739";

  function drawCosmiXs() {
    var cv = document.getElementById("unSpecCv"), p = prepCanvas(cv); if (!p) return;
    var c = p.c, W = p.W, H = p.H;
    var mut = tok("--muted"), compact = W < 420;
    var m = { l: compact ? 42 : 50, r: compact ? 8 : 12, t: 20, b: compact ? 30 : 34 };
    var E = D.cosmixs.E, mass = D.cosmixs.masses[cxMi];
    var xs = function (e) { return m.l + (Math.log10(e) - Math.log10(0.05)) / (Math.log10(1000) - Math.log10(0.05)) * (W - m.l - m.r); };

    var ymax = 1e-4;
    D.cosmixs.channels.forEach(function (ch) {
      var arr = D.cosmixs.dNdE[ch][cxMi];
      for (var i = 0; i < E.length; i++) { var v = E[i] * E[i] * arr[i]; if (v > ymax) ymax = v; }
    });
    var lyMax = Math.ceil(Math.log10(ymax * 1.5)), lyMin = lyMax - 3.5;
    var ys = function (v) { return (H - m.b) - (Math.log10(v) - lyMin) / (lyMax - lyMin) * (H - m.t - m.b); };

    var yts = [];
    for (var ly = Math.ceil(lyMin); ly <= lyMax; ly++) yts.push({ y: ys(Math.pow(10, ly)), lbl: pow10Str(ly) });
    drawAxes(c, m, W, H, {
      xticks: [0.1, 1, 10, 100, 1000].map(function (ev) { return { x: xs(ev), lbl: ev >= 1 ? String(ev) : "0.1" }; }),
      yticks: yts, xlabel: "E [GeV]", ylabel: compact ? "E² dN/dE" : "E² dN/dE [GeV]"
    });

    c.save(); c.beginPath(); c.rect(m.l, m.t, W - m.l - m.r, H - m.t - m.b); c.clip();
    if (mass <= 1000) {
      var xm = xs(mass);
      c.strokeStyle = mut; c.setLineDash([4, 4]); c.lineWidth = 1;
      c.beginPath(); c.moveTo(xm, m.t); c.lineTo(xm, H - m.b); c.stroke(); c.setLineDash([]);
    }
    D.cosmixs.channels.forEach(function (ch) {
      var arr = D.cosmixs.dNdE[ch][cxMi], sel = ch === cxCh, col = chCol(ch);
      if (sel) {
        c.fillStyle = col; c.globalAlpha = 0.13;
        c.beginPath(); var fx = null, lx = null;
        for (var j = 0; j < E.length; j++) {
          var v0 = E[j] * E[j] * arr[j]; if (v0 <= Math.pow(10, lyMin - 0.5)) continue;
          var xj = xs(E[j]), yj = ys(v0);
          if (fx === null) { fx = xj; c.moveTo(xj, H - m.b); c.lineTo(xj, yj); } else c.lineTo(xj, yj);
          lx = xj;
        }
        if (lx !== null) { c.lineTo(lx, H - m.b); c.closePath(); c.fill(); }
      }
      c.strokeStyle = col; c.lineWidth = sel ? 2.3 : 0.95; c.globalAlpha = sel ? 1 : 0.28;
      c.beginPath(); var on = false;
      for (var i = 0; i < E.length; i++) {
        var v = E[i] * E[i] * arr[i];
        if (v <= Math.pow(10, lyMin - 0.5)) { on = false; continue; }
        if (!on) { c.moveTo(xs(E[i]), ys(v)); on = true; } else c.lineTo(xs(E[i]), ys(v));
      }
      c.stroke();
    });
    c.globalAlpha = 1; c.restore();

    var ng = D.cosmixs.Ngamma[cxCh][cxMi];
    c.font = (compact ? '9.5px ' : '10.5px ') + MONO; c.fillStyle = chCol(cxCh); c.textAlign = "left";
    c.fillText("CosmiXs · " + CH_LABEL[cxCh] + " · " + fmtMass(mass) + " · Nγ=" + ng.toFixed(1), m.l + 2, 13);
  }

  function drawFermipyFit() {
    var cv = document.getElementById("unFitCv"), p = prepCanvas(cv); if (!p) return;
    var c = p.c, W = p.W, H = p.H;
    var ink = tok("--ink"), mut = tok("--muted"), compact = W < 420;
    var src = D.fits77.find(function (f) { return f.name === selSrc; }) || D.fits77[2];
    var m = { l: compact ? 42 : 50, r: compact ? 8 : 12, t: 20, b: compact ? 30 : 34 };
    var xs = function (e) { return m.l + (Math.log10(e) - Math.log10(0.05)) / (Math.log10(1000) - Math.log10(0.05)) * (W - m.l - m.r); };

    var pts = src.sed || { E: [], e2f: [], e2f_err: [], ul: [] };
    var vals = [];
    pts.e2f.forEach(function (v) { if (v > 0) vals.push(v); });
    pts.ul.forEach(function (v) { if (v > 0) vals.push(v); });
    var yHi = vals.length ? Math.max.apply(null, vals) * 3.5 : 1e-5;
    var yLo = vals.length ? Math.min.apply(null, vals) * 0.22 : 1e-8;
    var lyMax = Math.ceil(Math.log10(yHi) * 2) / 2, lyMin = Math.min(lyMax - 2.6, Math.floor(Math.log10(yLo)));
    var ys = function (v) { return (H - m.b) - (Math.log10(v) - lyMin) / (lyMax - lyMin) * (H - m.t - m.b); };

    var yts = [];
    for (var ly = Math.ceil(lyMin); ly <= Math.floor(lyMax); ly++) yts.push({ y: ys(Math.pow(10, ly)), lbl: pow10Str(ly) });
    drawAxes(c, m, W, H, {
      xticks: [0.1, 1, 10, 100, 1000].map(function (ev) { return { x: xs(ev), lbl: ev >= 1 ? String(ev) : "0.1" }; }),
      yticks: yts, xlabel: "E [GeV]", ylabel: compact ? "E² dN/dE [MeV/cm²/s]" : "E² dN/dE [MeV cm⁻² s⁻¹]"
    });

    c.save(); c.beginPath(); c.rect(m.l, m.t, W - m.l - m.r, H - m.t - m.b); c.clip();
    if (src.best_astro_curve) {
      c.strokeStyle = mut; c.lineWidth = 1.6; c.setLineDash([5, 4]);
      c.beginPath(); var onA = false;
      src.best_astro_curve.E.forEach(function (ev, i) {
        var v = src.best_astro_curve.e2f[i];
        if (v > Math.pow(10, lyMin - 1)) { if (!onA) { c.moveTo(xs(ev), ys(v)); onA = true; } else c.lineTo(xs(ev), ys(v)); }
      });
      c.stroke(); c.setLineDash([]);
    }
    var dmC = chCol(src.ch);
    if (src.best_dm_curve) {
      c.strokeStyle = dmC; c.lineWidth = 2.2;
      c.beginPath(); var onD = false;
      src.best_dm_curve.E.forEach(function (ev, i) {
        var v = src.best_dm_curve.e2f[i];
        if (v > Math.pow(10, lyMin - 1)) { if (!onD) { c.moveTo(xs(ev), ys(v)); onD = true; } else c.lineTo(xs(ev), ys(v)); }
      });
      c.stroke();
    }
    pts.E.forEach(function (ev, i) {
      var x = xs(ev), v = pts.e2f[i], err = pts.e2f_err[i], ul = pts.ul[i];
      if (v > 0) {
        c.strokeStyle = ink; c.lineWidth = 1.1;
        c.beginPath(); c.moveTo(x, ys(Math.max(Math.pow(10, lyMin), v - (err || 0)))); c.lineTo(x, ys(v + (err || 0))); c.stroke();
        c.fillStyle = ink; c.strokeStyle = tok("--bg"); c.lineWidth = 0.9;
        c.beginPath(); c.arc(x, ys(v), 3.1, 0, TAU); c.fill(); c.stroke();
      } else if (ul > 0) {
        var yu = ys(ul);
        c.strokeStyle = mut; c.globalAlpha = 0.72; c.lineWidth = 1;
        c.beginPath(); c.moveTo(x - 3.2, yu); c.lineTo(x + 3.2, yu); c.moveTo(x, yu); c.lineTo(x, yu + 7); c.stroke();
        c.beginPath(); c.moveTo(x - 2.1, yu + 4.5); c.lineTo(x, yu + 8); c.lineTo(x + 2.1, yu + 4.5); c.stroke();
        c.globalAlpha = 1;
      }
    });
    c.font = (compact ? '8.8px ' : '9.5px ') + MONO; c.textAlign = "right";
    c.fillStyle = ink; c.fillText("● Fermi-LAT", W - m.r - 5, m.t + 12);
    c.fillStyle = dmC; c.fillText("━ " + CH_LABEL[src.ch] + " (" + src.mx.toFixed(1) + " GeV)", W - m.r - 5, m.t + 24);
    c.fillStyle = mut; c.fillText("┄ " + src.astro_model, W - m.r - 5, m.t + 36);
    c.restore();

    c.font = (compact ? '9.5px ' : '10.5px ') + MONO; c.fillStyle = ink; c.textAlign = "left";
    c.fillText(src.name + " · TS=" + src.ts.toFixed(0), m.l + 2, 13);
  }

  /* =========================================================================
     FIG 6: Taller, publication-grade Limits / F_min / N_gamma / J-factor plots
     (PhD canvas has data-force="sv" so it always renders only the limits!)
     ========================================================================= */
  var limTab = "sv", limCh = "bb", limHoverX = null;

  function drawLimitsCanvas(cv) {
    var p = prepCanvas(cv); if (!p) return;
    var c = p.c, W = p.W, H = p.H, light = isLight();
    var ink = tok("--ink"), mut = tok("--muted"), hair = tok("--hair");
    var m = { l: 60, r: 20, t: 24, b: 38 };
    var L = D.limits;
    var tab = cv.dataset.force || limTab;

    if (tab === "fmin" || tab === "ng") {
      var isF = tab === "fmin", ms = isF ? L.masses : D.cosmixs.masses;
      var xs = function (mv) { return m.l + (Math.log10(mv) - Math.log10(5)) / (Math.log10(1e5) - Math.log10(5)) * (W - m.l - m.r); };
      var lyMin = isF ? -11.3 : -1.0, lyMax = isF ? -8.5 : 2.6;
      var ys = function (v) { return (H - m.b) - (Math.log10(v) - lyMin) / (lyMax - lyMin) * (H - m.t - m.b); };

      var yts = [];
      for (var ly = Math.ceil(lyMin); ly <= Math.floor(lyMax); ly++) yts.push({ y: ys(Math.pow(10, ly)), lbl: pow10Str(ly) });
      drawAxes(c, m, W, H, {
        xticks: [[10, "10"], [100, "10²"], [1e3, "10³"], [1e4, "10⁴"], [1e5, "10⁵"]].map(function (t) { return { x: xs(t[0]), lbl: t[1] }; }),
        yticks: yts, xlabel: "mχ [GeV]", ylabel: isF ? "F_min [ph cm⁻² s⁻¹]" : "Nγ [photons / ann.]"
      });

      c.save(); c.beginPath(); c.rect(m.l, m.t, W - m.l - m.r, H - m.t - m.b); c.clip();
      if (isF && L.Fmin_4FGL) {
        var yf = ys(L.Fmin_4FGL);
        c.strokeStyle = mut; c.setLineDash([5, 4]); c.lineWidth = 1.2;
        c.beginPath(); c.moveTo(m.l, yf); c.lineTo(W - m.r, yf); c.stroke(); c.setLineDash([]);
        c.font = '10px ' + MONO; c.fillStyle = mut; c.textAlign = "right";
        c.fillText("4FGL-DR4 threshold", W - m.r - 8, yf - 6);
      }
      D.cosmixs.channels.forEach(function (ch) {
        var sel = ch === limCh, col = chCol(ch), arr = isF ? L.Fmin[ch].mean : D.cosmixs.Ngamma[ch];
        if (isF && sel && L.Fmin[ch].lo) {
          c.fillStyle = col; c.globalAlpha = 0.16;
          c.beginPath();
          ms.forEach(function (mv, i) { if (i === 0) c.moveTo(xs(mv), ys(L.Fmin[ch].hi[i])); else c.lineTo(xs(mv), ys(L.Fmin[ch].hi[i])); });
          for (var i2 = ms.length - 1; i2 >= 0; i2--) c.lineTo(xs(ms[i2]), ys(L.Fmin[ch].lo[i2]));
          c.closePath(); c.fill();
        }
        c.strokeStyle = col; c.lineWidth = sel ? 2.6 : 1.2; c.globalAlpha = sel ? 1 : 0.35;
        c.beginPath(); ms.forEach(function (mv, i) { if (i === 0) c.moveTo(xs(mv), ys(arr[i])); else c.lineTo(xs(mv), ys(arr[i])); }); c.stroke();
      });
      c.globalAlpha = 1; c.restore();
      c.font = '11px ' + MONO; c.fillStyle = chCol(limCh); c.textAlign = "left";
      c.fillText((isF ? "Fermi-LAT sensitivity (|b|>20°, 1σ band) · " : "CosmiXs photon yield (50 MeV–1 TeV) · ") + "χχ → " + CH_LABEL[limCh], m.l + 4, 15);

    } else if (tab === "j") {
      var jd = L.jdist, bins = jd.bins, xMin = bins[0], xMax = bins[bins.length - 1];
      var xsJ = function (v) { return m.l + (v - xMin) / (xMax - xMin) * (W - m.l - m.r); };
      var rows = [
        { lbl: "Subsample I (220th brightest)", col: light ? "#1E7D4B" : "#4FC985", j: jd.s1 },
        { lbl: "Subsample II (77th brightest)", col: light ? "#C47800" : "#F5B841", j: jd.s2 },
        { lbl: "Sensitivity Reach (1st brightest)", col: light ? "#2563EB" : "#6FA4FF", j: jd.sr }
      ];
      var rh = (H - m.t - m.b - 22) / 3;
      rows.forEach(function (row, ri) {
        var y0 = m.t + ri * (rh + 11), y1 = y0 + rh;
        var cnt = row.j.counts_cut, cntNo = row.j.counts_nocut;
        var maxC = Math.max.apply(null, cnt.concat(cntNo || [])) || 1;
        if (cntNo) {
          c.strokeStyle = row.col; c.globalAlpha = 0.45; c.lineWidth = 1;
          c.beginPath();
          for (var k = 0; k < cntNo.length; k++) {
            var bx0 = xsJ(bins[k]), bx1 = xsJ(bins[k + 1]), by = y1 - cntNo[k] / maxC * (rh - 10);
            if (k === 0) c.moveTo(bx0, y1);
            c.lineTo(bx0, by); c.lineTo(bx1, by);
          }
          c.lineTo(xsJ(bins[cntNo.length]), y1); c.stroke();
        }
        c.fillStyle = row.col; c.globalAlpha = 0.42;
        for (var i = 0; i < cnt.length; i++) {
          var x0 = xsJ(bins[i]), x1 = xsJ(bins[i + 1]), bh = cnt[i] / maxC * (rh - 10);
          c.fillRect(x0, y1 - bh, Math.max(1, x1 - x0 - 0.5), bh);
        }
        c.globalAlpha = 1;
        var jx = xsJ(Math.log10(row.j.J95));
        c.strokeStyle = light ? "#DC2626" : "#FF6B7A"; c.setLineDash([4, 3]); c.lineWidth = 1.6;
        c.beginPath(); c.moveTo(jx, y0); c.lineTo(jx, y1); c.stroke(); c.setLineDash([]);
        c.strokeStyle = hair; c.lineWidth = 0.9;
        c.beginPath(); c.moveTo(m.l, y0); c.lineTo(m.l, y1); c.lineTo(W - m.r, y1); c.stroke();
        c.font = '10.5px ' + MONO; c.fillStyle = ink; c.textAlign = "left";
        c.fillText(row.lbl, m.l + 8, y0 + 15);
        c.fillStyle = light ? "#DC2626" : "#FF6B7A"; c.textAlign = "right";
        c.fillText("J₉₅ = " + row.j.J95.toExponential(1) + " GeV² cm⁻⁵", W - m.r - 8, y0 + 15);
      });
      c.font = '10.5px ' + MONO; c.fillStyle = mut; c.textAlign = "center";
      [18, 19, 20, 21].forEach(function (v) { c.fillText(String(v), xsJ(v), H - m.b + 15); });
      c.fillText("log₁₀(J [GeV² cm⁻⁵]) · Via Lactea II (1,000 realizations, M < 10⁷ M☉)", (m.l + W - m.r) * 0.5, H - 4);

    } else {
      var svd = L.sv[limCh] || L.sv.bb;
      var xsL = function (mv) { return m.l + (Math.log10(mv) - Math.log10(5)) / (Math.log10(1e4) - Math.log10(5)) * (W - m.l - m.r); };
      var lyMin3 = -27, lyMax3 = -22;
      var ysL = function (v) { return (H - m.b) - (Math.log10(v) - lyMin3) / (lyMax3 - lyMin3) * (H - m.t - m.b); };

      var yts3 = [];
      for (var ly3 = -27; ly3 <= -22; ly3++) yts3.push({ y: ysL(Math.pow(10, ly3)), lbl: pow10Str(ly3) });
      drawAxes(c, m, W, H, {
        xticks: [[10, "10"], [100, "10²"], [1e3, "10³"], [1e4, "10⁴"]].map(function (t) { return { x: xsL(t[0]), lbl: t[1] }; }),
        yticks: yts3, xlabel: "mχ [GeV]", ylabel: "⟨σv⟩ [cm³ s⁻¹]"
      });

      c.save(); c.beginPath(); c.rect(m.l, m.t, W - m.l - m.r, H - m.t - m.b); c.clip();
      if (L.thermal) {
        c.strokeStyle = mut; c.setLineDash([2, 3]); c.lineWidth = 1.5;
        c.beginPath(); L.thermal.m.forEach(function (mv, i) { if (i === 0) c.moveTo(xsL(mv), ysL(L.thermal.sv[i])); else c.lineTo(xsL(mv), ysL(L.thermal.sv[i])); }); c.stroke(); c.setLineDash([]);
      }
      if (svd.dsphs) {
        c.strokeStyle = light ? "#DC2626" : "#FF6B7A"; c.setLineDash([6, 3, 2, 3]); c.lineWidth = 1.6;
        c.beginPath(); svd.dsphs.forEach(function (pt, i) { if (i === 0) c.moveTo(xsL(pt[0]), ysL(pt[1])); else c.lineTo(xsL(pt[0]), ysL(pt[1])); }); c.stroke(); c.setLineDash([]);
      }
      if (svd.cb19) {
        c.strokeStyle = light ? "#4F46E5" : "#8B93FF"; c.setLineDash([6, 3, 2, 3]); c.lineWidth = 1.4;
        c.beginPath(); svd.cb19.forEach(function (pt, i) { if (i === 0) c.moveTo(xsL(pt[0]), ysL(pt[1])); else c.lineTo(xsL(pt[0]), ysL(pt[1])); }); c.stroke(); c.setLineDash([]);
      }

      var cols = light ? { s1: "#1E7D4B", s2: "#C47800", sr: "#2563EB" } : { s1: "#4FC985", s2: "#F5B841", sr: "#6FA4FF" };
      ["s1", "s2", "sr"].forEach(function (k) {
        var b = svd[k]; if (!b) return;
        c.fillStyle = cols[k]; c.globalAlpha = 0.18;
        c.beginPath(); b.m.forEach(function (mv, i) { if (i === 0) c.moveTo(xsL(mv), ysL(b.hi[i])); else c.lineTo(xsL(mv), ysL(b.hi[i])); });
        for (var i = b.m.length - 1; i >= 0; i--) c.lineTo(xsL(b.m[i]), ysL(b.lo[i]));
        c.closePath(); c.fill(); c.globalAlpha = 1;
        c.strokeStyle = cols[k]; c.lineWidth = 2.4;
        c.beginPath(); b.m.forEach(function (mv, i) { var ym = Math.sqrt(b.lo[i] * b.hi[i]); if (i === 0) c.moveTo(xsL(mv), ysL(ym)); else c.lineTo(xsL(mv), ysL(ym)); }); c.stroke();
      });

      if (limHoverX !== null && limHoverX >= m.l && limHoverX <= W - m.r && svd.sr) {
        var frac = (limHoverX - m.l) / (W - m.l - m.r);
        var hm = Math.pow(10, Math.log10(5) + frac * (Math.log10(1e4) - Math.log10(5)));
        var bestI = 0, bestD = 1e9;
        svd.sr.m.forEach(function (mv, i) { var d = Math.abs(Math.log10(mv / hm)); if (d < bestD) { bestD = d; bestI = i; } });
        var xh = xsL(svd.sr.m[bestI]);
        c.strokeStyle = hair; c.setLineDash([2, 3]); c.lineWidth = 1;
        c.beginPath(); c.moveTo(xh, m.t); c.lineTo(xh, H - m.b); c.stroke(); c.setLineDash([]);
        var srMid = Math.sqrt(svd.sr.lo[bestI] * svd.sr.hi[bestI]);
        var s2Mid = Math.sqrt(svd.s2.lo[bestI] * svd.s2.hi[bestI]);
        c.fillStyle = cols.sr; c.beginPath(); c.arc(xh, ysL(srMid), 4.2, 0, TAU); c.fill();
        c.fillStyle = cols.s2; c.beginPath(); c.arc(xh, ysL(s2Mid), 4.2, 0, TAU); c.fill();
        c.font = '10.5px ' + MONO; c.textAlign = xh > W - 190 ? "right" : "left";
        var tx = xh + (xh > W - 190 ? -8 : 8);
        c.fillStyle = ink; c.fillText("mχ = " + fmtMass(svd.sr.m[bestI]), tx, H - m.b - 36);
        c.fillStyle = cols.s2; c.fillText("S2: " + s2Mid.toExponential(1), tx, H - m.b - 22);
        c.fillStyle = cols.sr; c.fillText("SR: " + srMid.toExponential(1), tx, H - m.b - 8);
      }

      var lx = m.l + 12, ly0 = m.t + 16;
      c.font = '10.5px ' + MONO; c.textAlign = "left";
      var legs = [
        [cols.s1, "━ Subsample I (220 unIDs)"],
        [cols.s2, "━ Subsample II (77 unIDs)"],
        [cols.sr, "━ Sensitivity Reach (1 unID)"],
        [mut, "┈ Thermal relic (Steigman+12)"]
      ];
      if (svd.dsphs) legs.push([light ? "#DC2626" : "#FF6B7A", "╍ dSphs (Circiello+26)"]);
      if (svd.cb19) legs.push([light ? "#4F46E5" : "#8B93FF", "╍ 3FGL SR (CB+19)"]);
      legs.forEach(function (lg, idx) { c.fillStyle = lg[0]; c.fillText(lg[1], lx, ly0 + idx * 15); });
      c.restore();

      c.font = '11px ' + MONO; c.fillStyle = ink; c.textAlign = "left";
      c.fillText("95% upper limits · χχ → " + CH_LABEL[limCh], m.l + 4, 15);
    }
  }

  function drawAllStatic() {
    drawSkyIntro();
    var annCv = document.getElementById("unAnnCv");
    if (annCv) { ensureAnnCache(annCv); drawAnn(performance.now(), 0.016); }
    drawHaloSchematic();
    drawFilters();
    drawCosmiXs();
    drawFermipyFit();
    document.querySelectorAll("canvas.un-lim-cv").forEach(drawLimitsCanvas);
  }

  // Controls
  document.querySelectorAll("[data-unsky]").forEach(function (b) {
    b.addEventListener("click", function () {
      skyMode = b.dataset.unsky;
      document.querySelectorAll("[data-unsky]").forEach(function (x) { x.setAttribute("aria-pressed", x.dataset.unsky === skyMode ? "true" : "false"); });
      drawSkyIntro();
    });
  });
  document.querySelectorAll("[data-unfilt]").forEach(function (cb) {
    cb.addEventListener("change", function () { FST[cb.dataset.unfilt] = cb.checked; drawFilters(); });
  });
  var skyFiltCv = document.getElementById("unFiltSkyCv");
  if (skyFiltCv) {
    skyFiltCv.addEventListener("pointermove", function (e) { var r = skyFiltCv.getBoundingClientRect(); hoverSky = [e.clientX - r.left, e.clientY - r.top]; drawFiltSky(); });
    skyFiltCv.addEventListener("pointerleave", function () { hoverSky = null; drawFiltSky(); });
  }
  var betaFiltCv = document.getElementById("unFiltBetaCv");
  if (betaFiltCv) {
    betaFiltCv.addEventListener("pointermove", function (e) { var r = betaFiltCv.getBoundingClientRect(); hoverBeta = [e.clientX - r.left, e.clientY - r.top]; drawFiltBeta(); });
    betaFiltCv.addEventListener("pointerleave", function () { hoverBeta = null; drawFiltBeta(); });
  }
  document.querySelectorAll("[data-uncx]").forEach(function (b) {
    b.addEventListener("click", function () {
      cxCh = b.dataset.uncx;
      document.querySelectorAll("[data-uncx]").forEach(function (x) { x.setAttribute("aria-pressed", x.dataset.uncx === cxCh ? "true" : "false"); });
      drawCosmiXs();
    });
  });
  var cxSl = document.getElementById("unMassSlide");
  if (cxSl) {
    cxSl.max = D.cosmixs.masses.length - 1; cxSl.value = cxMi;
    cxSl.addEventListener("input", function (e) { cxMi = +e.target.value; drawCosmiXs(); });
  }
  var srcSel = document.getElementById("unSrcSel");
  if (srcSel) {
    var sorted = D.fits77.filter(function (f) { return f.sed && f.sed.E && f.sed.E.length; }).slice().sort(function (a, b) {
      var pa = (a.name === "4FGL J2342.4-4739" ? -2 : a.name === "4FGL J1225.9+2951" ? -1 : 0);
      var pb = (b.name === "4FGL J2342.4-4739" ? -2 : b.name === "4FGL J1225.9+2951" ? -1 : 0);
      return pa !== pb ? pa - pb : b.ts - a.ts;
    });
    srcSel.innerHTML = sorted.map(function (f) {
      return '<option value="' + f.name + '"' + (f.name === selSrc ? ' selected' : '') + '>' + f.name + ' · ' + CH_LABEL[f.ch] + ' (' + f.mx.toFixed(0) + ' GeV, TS ' + f.ts.toFixed(0) + ')</option>';
    }).join("");
    srcSel.addEventListener("change", function (e) { selSrc = e.target.value; drawFermipyFit(); });
  }
  document.querySelectorAll("[data-unlimtab]").forEach(function (b) {
    b.addEventListener("click", function () {
      limTab = b.dataset.unlimtab;
      document.querySelectorAll("[data-unlimtab]").forEach(function (x) { x.setAttribute("aria-pressed", x.dataset.unlimtab === limTab ? "true" : "false"); });
      document.querySelectorAll("canvas.un-lim-cv").forEach(drawLimitsCanvas);
    });
  });
  document.querySelectorAll("[data-unlimch]").forEach(function (sel) {
    sel.addEventListener("change", function (e) {
      limCh = e.target.value;
      document.querySelectorAll("[data-unlimch]").forEach(function (s) { s.value = limCh; });
      document.querySelectorAll("canvas.un-lim-cv").forEach(drawLimitsCanvas);
    });
  });
  document.querySelectorAll("canvas.un-lim-cv").forEach(function (cv) {
    cv.addEventListener("pointermove", function (e) {
      if ((cv.dataset.force || limTab) !== "sv") return;
      var r = cv.getBoundingClientRect();
      limHoverX = e.clientX - r.left;
      drawLimitsCanvas(cv);
    });
    cv.addEventListener("pointerleave", function () {
      if (limHoverX !== null) { limHoverX = null; drawLimitsCanvas(cv); }
    });
  });

  // IntersectionObserver: ONLY animate #unAnnCv when actually visible on screen!
  var annCvEl = document.getElementById("unAnnCv");
  if (annCvEl && window.IntersectionObserver) {
    new IntersectionObserver(function (es) {
      annVis = es[0].isIntersecting;
      if (annVis && !raf && root.getAttribute("data-page") === "unids") { lastT = 0; raf = requestAnimationFrame(tick); }
    }, { threshold: 0.05 }).observe(annCvEl);
  } else { annVis = true; }

  var raf = 0, lastT = 0;
  function tick(t) {
    if (root.getAttribute("data-page") !== "unids" || (!annVis && !annDrawOnce)) { raf = 0; lastT = 0; return; }
    var dt = lastT ? Math.min(0.05, (t - lastT) / 1000) : 0.016;
    lastT = t;
    annDrawOnce = false;
    drawAnn(t, dt);
    if (!still && annVis) raf = requestAnimationFrame(tick);
    else { raf = 0; lastT = 0; }
  }

  window.UnidStoryRefresh = function () {
    drawAllStatic();
    if (!raf && (annVis || annDrawOnce)) { lastT = 0; raf = requestAnimationFrame(tick); }
  };
  var rt = 0;
  addEventListener("resize", function () { clearTimeout(rt); rt = setTimeout(function () { if (root.getAttribute("data-page") === "unids") window.UnidStoryRefresh(); }, 100); });
  document.addEventListener("click", function (e) { if (e.target.closest && e.target.closest('[data-view="unids"] .chooser .char')) setTimeout(function () { window.UnidStoryRefresh(); }, 50); });
  new MutationObserver(function () { if (root.getAttribute("data-page") === "unids") window.UnidStoryRefresh(); }).observe(root, { attributes: true, attributeFilter: ["data-theme", "lang"] });

  window.UnidStoryRefresh();
};
