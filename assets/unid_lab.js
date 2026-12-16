/* ---- Fermi-LAT DM Sensitivity Maps & Dark Satellites All-Sky Lab (arXiv:2611.13095) ---- */
window.UnidLabInit = function () {
  "use strict";
  if (window.__unidLabBuilt) { window.UnidLabRefresh && window.UnidLabRefresh(); return; }
  var D = window.UNID_DATA, S = window.UNID_SENS;
  if (!D || !S) return;
  window.__unidLabBuilt = true;

  var root = document.documentElement, TAU = Math.PI * 2;
  var clamp = function (x, a, b) { return Math.max(a, Math.min(b, x)); };
  var tok = function (k) { return getComputedStyle(root).getPropertyValue(k).trim(); };
  var isLight = function () { return (root.getAttribute("data-theme") || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")) === "light"; };
  var $ = function (id) { return document.getElementById("ul-" + id); };

  var CH_LABEL = { bb: "b b̄", cc: "c c̄", WW: "W⁺W⁻", ZZ: "ZZ", ee: "e⁺e⁻", mumu: "μ⁺μ⁻", tautau: "τ⁺τ⁻" };
  var CH_COL = { bb: "#3B82F6", cc: "#06B6D4", WW: "#6366F1", ZZ: "#1D4ED8", ee: "#F59E0B", mumu: "#F97316", tautau: "#EF4444" };
  var CMAPS = {
    inferno: [[0, 0, 4], [40, 11, 84], [101, 21, 110], [159, 42, 99], [212, 72, 66], [245, 125, 21], [250, 193, 39], [252, 255, 164]],
    viridis: [[68, 1, 84], [72, 40, 120], [62, 74, 137], [49, 104, 142], [38, 130, 142], [53, 183, 121], [144, 215, 67], [253, 231, 37]],
    magma: [[0, 0, 4], [28, 16, 68], [79, 18, 123], [129, 37, 129], [181, 54, 122], [229, 80, 100], [251, 135, 97], [252, 253, 191]]
  };

  function sampleCmap(name, t) {
    var st = CMAPS[name] || CMAPS.inferno;
    t = clamp(t, 0, 1);
    var x = t * (st.length - 1), i = Math.min(st.length - 2, x | 0), f = x - i;
    return [
      (st[i][0] + (st[i + 1][0] - st[i][0]) * f) | 0,
      (st[i][1] + (st[i + 1][1] - st[i][1]) * f) | 0,
      (st[i][2] + (st[i + 1][2] - st[i][2]) * f) | 0
    ];
  }

  function hammerFwd(lDeg, bDeg) {
    var l = lDeg; while (l > 180) l -= 360; while (l < -180) l += 360;
    var lam = -l * Math.PI / 180, phi = bDeg * Math.PI / 180;
    var cphi = Math.cos(phi), den = Math.sqrt(Math.max(1e-6, 1 + cphi * Math.cos(lam * 0.5)));
    return [cphi * Math.sin(lam * 0.5) / den, Math.sin(phi) / den];
  }
  function hammerInv(xn, yn) {
    if (xn * xn + yn * yn > 1) return null;
    var X = 2 * Math.SQRT2 * xn, Y = Math.SQRT2 * yn, zz = 1 - 0.5 * (xn * xn + yn * yn);
    if (zz <= 0) return null;
    var z = Math.sqrt(zz);
    return [-2 * Math.atan2(z * X, 2 * (2 * z * z - 1)) * 180 / Math.PI, Math.asin(clamp(z * Y, -1, 1)) * 180 / Math.PI];
  }

  // Decode base64 uint8 quantized sensitivity map (cached)
  var NL = S.meta.nl, NB = S.meta.nb;
  var decCache = {};
  function getMap(ch, mi) {
    var key = ch + ":" + mi;
    if (decCache[key]) return decCache[key];
    var obj = S.maps[ch][mi];
    var bin = atob(obj.d), arr = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    var out = { lo: obj.lo, hi: obj.hi, u8: arr };
    decCache[key] = out;
    return out;
  }

  function evalLogFmin(map, lDeg, bDeg) {
    var l = lDeg; while (l > 180) l -= 360; while (l < -180) l += 360;
    // l_desc: il=0 is l=+180, il=NL-1 is l=-180; ib=0 is b=-90, ib=NB-1 is b=+90
    var fx = ((180 - l) / 360) * NL - 0.5;
    var fy = ((bDeg + 90) / 180) * NB - 0.5;
    var i0 = ((Math.floor(fx) % NL) + NL) % NL, i1 = (i0 + 1) % NL;
    var j0 = clamp(Math.floor(fy), 0, NB - 1), j1 = clamp(j0 + 1, 0, NB - 1);
    var tx = fx - Math.floor(fx), ty = clamp(fy - j0, 0, 1);
    var u = map.u8;
    var v00 = u[j0 * NL + i0], v10 = u[j0 * NL + i1], v01 = u[j1 * NL + i0], v11 = u[j1 * NL + i1];
    var v = (v00 * (1 - tx) + v10 * tx) * (1 - ty) + (v01 * (1 - tx) + v11 * tx) * ty;
    return map.lo + (v / 255) * (map.hi - map.lo);
  }

  function fminAt(ch, mi, lDeg, bDeg) {
    return Math.pow(10, evalLogFmin(getMap(ch, mi), lDeg, bDeg));
  }

  var st = {
    ch: "bb", mi: 9, // ~100 GeV
    mask: false, showUnids: true, proj: "hammer", cmap: "inferno",
    curveTab: "fmin", // "fmin" | "sv"
    selL: 45, selB: 40, selUnid: null
  };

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
    return { c: c, W: W, H: H };
  }

  // Offscreen raster cache for the sky map (rebuilt when ch/mi/proj/cmap/mask changes)
  var rasterCv = document.createElement("canvas"), rasterKey = "";
  function ensureRaster() {
    var key = [st.ch, st.mi, st.proj, st.cmap, st.mask].join("|");
    if (key === rasterKey) return rasterCv;
    rasterKey = key;
    var RW = 480, RH = 240;
    rasterCv.width = RW; rasterCv.height = RH;
    var cx = rasterCv.getContext("2d"), img = cx.createImageData(RW, RH), data = img.data;
    var map = getMap(st.ch, st.mi), span = Math.max(0.05, map.hi - map.lo);

    for (var py = 0; py < RH; py++) {
      var yn = 1 - (py + 0.5) / RH * 2;
      for (var px = 0; px < RW; px++) {
        var xn = (px + 0.5) / RW * 2 - 1, lDeg, bDeg;
        if (st.proj === "hammer") {
          var lb = hammerInv(xn, yn);
          if (!lb) continue;
          lDeg = lb[0]; bDeg = lb[1];
        } else {
          lDeg = -xn * 180; bDeg = yn * 90;
        }
        var lf = evalLogFmin(map, lDeg, bDeg);
        // Bright = better sensitivity (lower Fmin) OR higher Fmin? Standard Fermi sensitivity maps: brighter/hotter = higher Fmin (harder, Galactic plane), darker/cooler = lower Fmin (more sensitive, poles)
        var t = clamp((lf - map.lo) / span, 0, 1);
        var rgb = sampleCmap(st.cmap, t);
        var o = (py * RW + px) << 2;
        if (st.mask && Math.abs(bDeg) <= 20) {
          data[o] = (rgb[0] * 0.28 + 30) | 0;
          data[o + 1] = (rgb[1] * 0.28 + 34) | 0;
          data[o + 2] = (rgb[2] * 0.28 + 44) | 0;
          data[o + 3] = 255;
        } else {
          data[o] = rgb[0]; data[o + 1] = rgb[1]; data[o + 2] = rgb[2]; data[o + 3] = 255;
        }
      }
    }
    cx.putImageData(img, 0, 0);
    return rasterCv;
  }

  function mapBox(W, H) {
    var padX = 24, padY = 14;
    var rx = Math.min((W - padX * 2) * 0.5, H - padY * 2), ry = rx * 0.5;
    return { cx: W * 0.5, cy: H * 0.5, rx: rx, ry: ry };
  }
  function projPt(g, lDeg, bDeg) {
    var l = lDeg; while (l > 180) l -= 360; while (l < -180) l += 360;
    if (st.proj === "hammer") {
      var xy = hammerFwd(l, bDeg);
      return [g.cx + xy[0] * g.rx, g.cy - xy[1] * g.ry];
    }
    return [g.cx - (l / 180) * g.rx, g.cy - (bDeg / 90) * g.ry];
  }

  function drawSky() {
    var cv = $("skycv"), p = prepCanvas(cv); if (!p) return;
    var c = p.c, W = p.W, H = p.H, light = isLight();
    var mut = tok("--muted"), dm = tok("--dm"), hair = tok("--hair");
    c.fillStyle = light ? "#E6EBF2" : "#070B12";
    c.fillRect(0, 0, W, H);

    var g = mapBox(W, H), x0 = g.cx - g.rx, y0 = g.cy - g.ry, mw = g.rx * 2, mh = g.ry * 2;
    var rc = ensureRaster();
    c.save();
    if (st.proj === "hammer") { c.beginPath(); c.ellipse(g.cx, g.cy, g.rx, g.ry, 0, 0, TAU); c.clip(); }
    c.imageSmoothingEnabled = true; c.imageSmoothingQuality = "high";
    c.drawImage(rc, x0, y0, mw, mh);

    // Subtle Galactic grid + |b|=20° guide
    c.strokeStyle = "rgba(255,255,255,0.16)"; c.lineWidth = 0.7;
    c.beginPath(); c.moveTo(x0, g.cy); c.lineTo(x0 + mw, g.cy); c.stroke();
    c.beginPath(); c.moveTo(g.cx, y0); c.lineTo(g.cx, y0 + mh); c.stroke();
    if (st.mask) {
      c.strokeStyle = "rgba(255,255,255,0.45)"; c.setLineDash([4, 4]); c.lineWidth = 0.9;
      [-20, 20].forEach(function (b0) {
        c.beginPath();
        for (var l = -180; l <= 180; l += 6) {
          var q = projPt(g, l, b0);
          if (l === -180) c.moveTo(q[0], q[1]); else c.lineTo(q[0], q[1]);
        }
        c.stroke();
      });
      c.setLineDash([]);
    }

    // Plot the 77 Subsample II unIDs
    if (st.showUnids) {
      D.fits77.forEach(function (f) {
        var q = projPt(g, f.glon, f.glat);
        var isSel = st.selUnid && st.selUnid.name === f.name;
        c.fillStyle = isSel ? "#FFF4CE" : "rgba(139,228,255,0.85)";
        c.strokeStyle = "#070B12"; c.lineWidth = 0.8;
        c.beginPath(); c.arc(q[0], q[1], isSel ? 4.4 : 2.5, 0, TAU); c.fill(); c.stroke();
      });
    }

    // Selected sky point crosshair
    var sq = projPt(g, st.selL, st.selB);
    c.strokeStyle = "#FFE08A"; c.lineWidth = 1.6;
    c.beginPath(); c.arc(sq[0], sq[1], 8.5, 0, TAU); c.stroke();
    c.beginPath();
    c.moveTo(sq[0] - 13, sq[1]); c.lineTo(sq[0] - 4, sq[1]);
    c.moveTo(sq[0] + 4, sq[1]); c.lineTo(sq[0] + 13, sq[1]);
    c.moveTo(sq[0], sq[1] - 13); c.lineTo(sq[0], sq[1] - 4);
    c.moveTo(sq[0], sq[1] + 4); c.lineTo(sq[0], sq[1] + 13);
    c.stroke();
    c.restore();

    // Border & edge coordinate labels
    c.strokeStyle = hair; c.lineWidth = 1.1;
    if (st.proj === "hammer") { c.beginPath(); c.ellipse(g.cx, g.cy, g.rx, g.ry, 0, 0, TAU); c.stroke(); }
    else c.strokeRect(x0, y0, mw, mh);

    c.font = '9.5px "IBM Plex Mono", monospace'; c.fillStyle = mut;
    c.textAlign = "center"; c.fillText("+90°", g.cx, y0 - 4); c.fillText("−90°", g.cx, y0 + mh + 10);
    c.textAlign = "right"; c.fillText("+180°", x0 - 4, g.cy + 3);
    c.textAlign = "left"; c.fillText("−180°", x0 + mw + 4, g.cy + 3);

    // Colorbar
    var cb = $("cbcv"), map = getMap(st.ch, st.mi);
    if (cb) {
      var cbx = cb.getContext("2d");
      for (var i = 0; i < cb.width; i++) {
        var rgb = sampleCmap(st.cmap, i / (cb.width - 1));
        cbx.fillStyle = "rgb(" + rgb[0] + "," + rgb[1] + "," + rgb[2] + ")";
        cbx.fillRect(i, 0, 1, cb.height);
      }
      $("cbLo").textContent = Math.pow(10, map.lo).toExponential(1);
      $("cbHi").textContent = Math.pow(10, map.hi).toExponential(1);
    }
  }

  function drawSpectrum() {
    var cv = $("speccv"), p = prepCanvas(cv); if (!p) return;
    var c = p.c, W = p.W, H = p.H, light = isLight();
    var ink = tok("--ink"), mut = tok("--muted"), dm = tok("--dm"), hair = tok("--hair");
    c.fillStyle = light ? "#F5F7FA" : "#0B111C"; c.fillRect(0, 0, W, H);
    var m = { l: 54, r: 14, t: 22, b: 30 };

    var E = D.cosmixs.E, dNdE = D.cosmixs.dNdE[st.ch][st.mi], Ng = D.cosmixs.Ngamma[st.ch][st.mi];
    var fLoc = fminAt(st.ch, st.mi, st.selL, st.selB);
    var fMean = D.limits.Fmin[st.ch].mean[st.mi];

    // E^2 dPhi/dE [MeV cm^-2 s^-1] = 1000 * E[GeV]^2 * (Fmin / Ngamma) * dN/dE[GeV^-1]
    var curLoc = E.map(function (e, i) { return 1000 * e * e * (fLoc / Ng) * dNdE[i]; });
    var curMean = E.map(function (e, i) { return 1000 * e * e * (fMean / Ng) * dNdE[i]; });

    var allV = curLoc.concat(curMean).filter(function (v) { return v > 0; });
    if (st.selUnid && st.selUnid.sed) {
      st.selUnid.sed.e2f.forEach(function (v) { if (v > 0) allV.push(v); });
      st.selUnid.sed.ul.forEach(function (v) { if (v > 0) allV.push(v); });
    }
    var yMax = allV.length ? Math.max.apply(null, allV) * 2.8 : 1e-6;
    var lyMax = Math.ceil(Math.log10(yMax) * 2) / 2, lyMin = lyMax - 3.2;
    var xs = function (e) { return m.l + (Math.log10(e) - Math.log10(0.05)) / (Math.log10(1000) - Math.log10(0.05)) * (W - m.l - m.r); };
    var ys = function (v) { return (H - m.b) - (Math.log10(v) - lyMin) / (lyMax - lyMin) * (H - m.t - m.b); };

    c.save(); c.beginPath(); c.rect(m.l, m.t, W - m.l - m.r, H - m.t - m.b); c.clip();
    c.strokeStyle = light ? "rgba(19,26,35,0.08)" : "rgba(255,255,255,0.07)"; c.lineWidth = 0.8;
    [0.1, 1, 10, 100, 1000].forEach(function (e) { var x = xs(e); c.beginPath(); c.moveTo(x, m.t); c.lineTo(x, H - m.b); c.stroke(); });
    for (var ly = Math.ceil(lyMin); ly <= Math.floor(lyMax); ly++) { var y = ys(Math.pow(10, ly)); c.beginPath(); c.moveTo(m.l, y); c.lineTo(W - m.r, y); c.stroke(); }

    function trace(arr, col, lw, dash) {
      c.strokeStyle = col; c.lineWidth = lw; c.setLineDash(dash || []);
      c.beginPath(); var on = false;
      for (var i = 0; i < E.length; i++) {
        var v = arr[i];
        if (v <= Math.pow(10, lyMin - 0.6)) { on = false; continue; }
        var x = xs(E[i]), y = ys(v);
        if (!on) { c.moveTo(x, y); on = true; } else c.lineTo(x, y);
      }
      c.stroke(); c.setLineDash([]);
    }
    trace(curMean, mut, 1.3, [4, 4]);
    trace(curLoc, CH_COL[st.ch] || dm, 2.4, []);

    // If a real Subsample II unID was clicked, overlay its real Fermi-LAT SED!
    if (st.selUnid && st.selUnid.sed) {
      var sd = st.selUnid.sed;
      if (st.selUnid.best_dm_curve) {
        c.strokeStyle = "#ECC66A"; c.lineWidth = 1.6; c.setLineDash([2, 2]);
        c.beginPath(); var on2 = false;
        st.selUnid.best_dm_curve.E.forEach(function (e, i) {
          var v = st.selUnid.best_dm_curve.e2f[i];
          if (v > Math.pow(10, lyMin - 0.8)) { if (!on2) { c.moveTo(xs(e), ys(v)); on2 = true; } else c.lineTo(xs(e), ys(v)); }
        });
        c.stroke(); c.setLineDash([]);
      }
      sd.E.forEach(function (e, i) {
        var x = xs(e), v = sd.e2f[i], err = sd.e2f_err[i], ul = sd.ul[i];
        if (v > 0) {
          c.strokeStyle = ink; c.lineWidth = 1;
          c.beginPath(); c.moveTo(x, ys(Math.max(Math.pow(10, lyMin), v - (err || 0)))); c.lineTo(x, ys(v + (err || 0))); c.stroke();
          c.fillStyle = ink; c.beginPath(); c.arc(x, ys(v), 2.8, 0, TAU); c.fill();
        } else if (ul > 0) {
          var yu = ys(ul); c.strokeStyle = mut; c.lineWidth = 0.9;
          c.beginPath(); c.moveTo(x - 3, yu); c.lineTo(x + 3, yu); c.moveTo(x, yu); c.lineTo(x, yu + 7); c.stroke();
        }
      });
    }
    c.restore();

    c.strokeStyle = hair; c.lineWidth = 1; c.strokeRect(m.l, m.t, W - m.l - m.r, H - m.t - m.b);
    c.font = '9.5px "IBM Plex Mono", monospace'; c.fillStyle = mut; c.textAlign = "center";
    [0.1, 1, 10, 100, 1000].forEach(function (e) { c.fillText(e >= 1 ? e : "0.1", xs(e), H - m.b + 12); });
    c.fillText("E [GeV]", (m.l + W - m.r) * 0.5, H - 3);
    c.textAlign = "right";
    for (var ly2 = Math.ceil(lyMin); ly2 <= Math.floor(lyMax); ly2++) c.fillText("10^" + ly2, m.l - 5, ys(Math.pow(10, ly2)) + 3);
    c.textAlign = "left"; c.fillStyle = ink;
    c.fillText(st.selUnid ? ("5σ DM threshold + " + st.selUnid.name + " SED [MeV cm⁻² s⁻¹]") : ("5σ DM threshold E² dΦ/dE [MeV cm⁻² s⁻¹] · dashed: |b|>20° mean"), m.l + 2, 14);
  }

  function drawCurve() {
    var cv = $("curvecv"), p = prepCanvas(cv); if (!p) return;
    var c = p.c, W = p.W, H = p.H, light = isLight();
    var ink = tok("--ink"), mut = tok("--muted"), dm = tok("--dm"), hair = tok("--hair");
    c.fillStyle = light ? "#F5F7FA" : "#0B111C"; c.fillRect(0, 0, W, H);
    var m = { l: 54, r: 14, t: 22, b: 30 };
    var L = D.limits, ms = S.masses;

    if (st.curveTab === "fmin") {
      var xs = function (mv) { return m.l + (Math.log10(mv) - Math.log10(5)) / (Math.log10(1e5) - Math.log10(5)) * (W - m.l - m.r); };
      var lyMin = -11.3, lyMax = -7.6;
      var ys = function (v) { return (H - m.b) - (Math.log10(v) - lyMin) / (lyMax - lyMin) * (H - m.t - m.b); };
      var fLocArr = ms.map(function (_, i) { return fminAt(st.ch, i, st.selL, st.selB); });
      var band = L.Fmin[st.ch];

      c.save(); c.beginPath(); c.rect(m.l, m.t, W - m.l - m.r, H - m.t - m.b); c.clip();
      c.strokeStyle = light ? "rgba(19,26,35,0.08)" : "rgba(255,255,255,0.07)"; c.lineWidth = 0.8;
      [10, 100, 1e3, 1e4, 1e5].forEach(function (mv) { var x = xs(mv); c.beginPath(); c.moveTo(x, m.t); c.lineTo(x, H - m.b); c.stroke(); });
      for (var ly = -11; ly <= -8; ly++) { var y = ys(Math.pow(10, ly)); c.beginPath(); c.moveTo(m.l, y); c.lineTo(W - m.r, y); c.stroke(); }

      // Sky-mean |b|>20° 1-sigma band
      c.fillStyle = CH_COL[st.ch]; c.globalAlpha = 0.18;
      c.beginPath();
      ms.forEach(function (mv, i) { var x = xs(mv), y = ys(band.hi[i]); if (i === 0) c.moveTo(x, y); else c.lineTo(x, y); });
      for (var i2 = ms.length - 1; i2 >= 0; i2--) c.lineTo(xs(ms[i2]), ys(band.lo[i2]));
      c.closePath(); c.fill(); c.globalAlpha = 1;

      c.strokeStyle = mut; c.setLineDash([4, 4]); c.lineWidth = 1.2;
      c.beginPath(); ms.forEach(function (mv, i) { var x = xs(mv), y = ys(band.mean[i]); if (i === 0) c.moveTo(x, y); else c.lineTo(x, y); }); c.stroke();
      c.setLineDash([]);

      // 4FGL-DR4 nominal line
      var y4 = ys(L.Fmin_4FGL);
      c.strokeStyle = "rgba(239,68,68,0.55)"; c.setLineDash([2, 3]); c.lineWidth = 1;
      c.beginPath(); c.moveTo(m.l, y4); c.lineTo(W - m.r, y4); c.stroke(); c.setLineDash([]);

      // Local Fmin(m_chi) at clicked (l, b)
      c.strokeStyle = CH_COL[st.ch]; c.lineWidth = 2.3;
      c.beginPath(); ms.forEach(function (mv, i) { var x = xs(mv), y = ys(fLocArr[i]); if (i === 0) c.moveTo(x, y); else c.lineTo(x, y); }); c.stroke();

      // Highlight selected mass
      var sx = xs(ms[st.mi]), sy = ys(fLocArr[st.mi]);
      c.fillStyle = "#ECC66A"; c.strokeStyle = "#070B12"; c.lineWidth = 1.4;
      c.beginPath(); c.arc(sx, sy, 4.8, 0, TAU); c.fill(); c.stroke();
      c.restore();

      c.strokeStyle = hair; c.lineWidth = 1; c.strokeRect(m.l, m.t, W - m.l - m.r, H - m.t - m.b);
      c.font = '9.5px "IBM Plex Mono", monospace'; c.fillStyle = mut; c.textAlign = "center";
      [[10, "10"], [100, "10²"], [1e3, "10³"], [1e4, "10⁴"], [1e5, "10⁵"]].forEach(function (t) { c.fillText(t[1], xs(t[0]), H - m.b + 12); });
      c.fillText("mχ [GeV]", (m.l + W - m.r) * 0.5, H - 3);
      c.textAlign = "right";
      for (var ly2 = -11; ly2 <= -8; ly2++) c.fillText("10^" + ly2, m.l - 5, ys(Math.pow(10, ly2)) + 3);
      c.textAlign = "left"; c.fillStyle = ink;
      c.fillText("Local F_min(mχ) at selected (l, b) vs |b|>20° band", m.l + 2, 14);
    } else {
      // <sv> limits for current channel
      var svd = L.sv[st.ch] || L.sv.bb;
      var xs2 = function (mv) { return m.l + (Math.log10(mv) - Math.log10(5)) / (Math.log10(1e4) - Math.log10(5)) * (W - m.l - m.r); };
      var ys2 = function (v) { return (H - m.b) - (Math.log10(v) + 27) / 5 * (H - m.t - m.b); };
      c.save(); c.beginPath(); c.rect(m.l, m.t, W - m.l - m.r, H - m.t - m.b); c.clip();
      c.strokeStyle = light ? "rgba(19,26,35,0.08)" : "rgba(255,255,255,0.07)"; c.lineWidth = 0.8;
      [10, 100, 1e3, 1e4].forEach(function (mv) { var x = xs2(mv); c.beginPath(); c.moveTo(x, m.t); c.lineTo(x, H - m.b); c.stroke(); });
      for (var ly3 = -27; ly3 <= -22; ly3++) { var y = ys2(Math.pow(10, ly3)); c.beginPath(); c.moveTo(m.l, y); c.lineTo(W - m.r, y); c.stroke(); }
      if (L.thermal) {
        c.strokeStyle = mut; c.setLineDash([2, 3]); c.lineWidth = 1.3;
        c.beginPath(); L.thermal.m.forEach(function (mv, i) { if (i === 0) c.moveTo(xs2(mv), ys2(L.thermal.sv[i])); else c.lineTo(xs2(mv), ys2(L.thermal.sv[i])); }); c.stroke(); c.setLineDash([]);
      }
      if (svd.dsphs) {
        c.strokeStyle = "#EF4444"; c.setLineDash([5, 3, 2, 3]); c.lineWidth = 1.4;
        c.beginPath(); svd.dsphs.forEach(function (pt, i) { if (i === 0) c.moveTo(xs2(pt[0]), ys2(pt[1])); else c.lineTo(xs2(pt[0]), ys2(pt[1])); }); c.stroke(); c.setLineDash([]);
      }
      [["s1", "#2E9E5E"], ["s2", "#F59E0B"], ["sr", "#3B82F6"]].forEach(function (pair) {
        var b = svd[pair[0]], col = pair[1]; if (!b) return;
        c.fillStyle = col; c.globalAlpha = 0.18;
        c.beginPath(); b.m.forEach(function (mv, i) { if (i === 0) c.moveTo(xs2(mv), ys2(b.hi[i])); else c.lineTo(xs2(mv), ys2(b.hi[i])); });
        for (var i = b.m.length - 1; i >= 0; i--) c.lineTo(xs2(b.m[i]), ys2(b.lo[i]));
        c.closePath(); c.fill(); c.globalAlpha = 1;
        c.strokeStyle = col; c.lineWidth = 2;
        c.beginPath(); b.m.forEach(function (mv, i) { var ym = Math.sqrt(b.lo[i] * b.hi[i]); if (i === 0) c.moveTo(xs2(mv), ys2(ym)); else c.lineTo(xs2(mv), ys2(ym)); }); c.stroke();
      });
      c.restore();
      c.strokeStyle = hair; c.lineWidth = 1; c.strokeRect(m.l, m.t, W - m.l - m.r, H - m.t - m.b);
      c.font = '9.5px "IBM Plex Mono", monospace'; c.fillStyle = mut; c.textAlign = "center";
      [[10, "10"], [100, "10²"], [1e3, "10³"], [1e4, "10⁴"]].forEach(function (t) { c.fillText(t[1], xs2(t[0]), H - m.b + 12); });
      c.fillText("mχ [GeV]", (m.l + W - m.r) * 0.5, H - 3);
      c.textAlign = "right";
      for (var ly4 = -27; ly4 <= -22; ly4++) c.fillText("10^" + ly4, m.l - 5, ys2(Math.pow(10, ly4)) + 3);
      c.textAlign = "left"; c.fillStyle = ink;
      c.fillText("95% UL ⟨σv⟩ [cm³ s⁻¹] · S1 (green) · S2 (amber) · SR (blue)", m.l + 2, 14);
    }
  }

  function updateReadout() {
    var mass = S.masses[st.mi], fLoc = fminAt(st.ch, st.mi, st.selL, st.selB);
    var fMean = D.limits.Fmin[st.ch].mean[st.mi], Ng = D.cosmixs.Ngamma[st.ch][st.mi];
    var jThermal = (8 * Math.PI * fLoc * mass * mass) / (2.2e-26 * Ng);
    $("massVal").textContent = mass >= 1000 ? (mass / 1000).toFixed(1) + " TeV" : mass.toFixed(1) + " GeV";
    var lFmt = (st.selL >= 0 ? "+" : "−") + Math.abs(st.selL).toFixed(1) + "°";
    var bFmt = (st.selB >= 0 ? "+" : "−") + Math.abs(st.selB).toFixed(1) + "°";
    $("readout").innerHTML =
      '<span>(l, b) <b>' + lFmt + ', ' + bFmt + '</b>' + (st.selUnid ? ' · <b>' + st.selUnid.name + '</b>' : '') + '</span>' +
      '<span>F<sub>min</sub> <b>' + fLoc.toExponential(2) + '</b> ph cm⁻² s⁻¹</span>' +
      '<span>⟨F<sub>min</sub>⟩<sub>|b|&gt;20°</sub> <b>' + fMean.toExponential(2) + '</b></span>' +
      '<span>N<sub>γ</sub> <b>' + Ng.toFixed(1) + '</b></span>' +
      '<span>J<sub>5σ,th</sub> <b>' + jThermal.toExponential(1) + '</b> GeV² cm⁻⁵</span>';
  }

  function renderAll() {
    updateReadout();
    drawSky();
    drawSpectrum();
    drawCurve();
  }

  function downloadFile(name, text, mime) {
    var blob = new Blob([text], { type: mime || "text/plain" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  // Controls
  $("ch").addEventListener("change", function (e) { st.ch = e.target.value; renderAll(); });
  $("mass").max = S.masses.length - 1; $("mass").value = st.mi;
  $("mass").addEventListener("input", function (e) { st.mi = +e.target.value; renderAll(); });
  $("mask").addEventListener("change", function (e) { st.mask = e.target.checked; renderAll(); });
  $("unids").addEventListener("change", function (e) { st.showUnids = e.target.checked; renderAll(); });
  $("proj").addEventListener("change", function (e) { st.proj = e.target.value; renderAll(); });
  $("cmap").addEventListener("change", function (e) { st.cmap = e.target.value; renderAll(); });

  document.querySelectorAll("#unidlab [data-ulcurve]").forEach(function (b) {
    b.addEventListener("click", function () {
      st.curveTab = b.dataset.ulcurve;
      document.querySelectorAll("#unidlab [data-ulcurve]").forEach(function (x) { x.setAttribute("aria-pressed", x.dataset.ulcurve === st.curveTab ? "true" : "false"); });
      drawCurve();
    });
  });

  // Click on sky map -> pick (l, b) or snap to nearest of the 77 unIDs if within 10px
  $("skycv").addEventListener("pointerdown", function (e) {
    var cv = $("skycv"), r = cv.getBoundingClientRect(), g = mapBox(r.width, r.height);
    var mx = e.clientX - r.left, my = e.clientY - r.top;
    // Check unIDs first if visible
    if (st.showUnids) {
      var best = null, bd = 11;
      D.fits77.forEach(function (f) {
        var q = projPt(g, f.glon, f.glat), d = Math.hypot(q[0] - mx, q[1] - my);
        if (d < bd) { bd = d; best = f; }
      });
      if (best) {
        var l = best.glon > 180 ? best.glon - 360 : best.glon;
        st.selL = l; st.selB = best.glat; st.selUnid = best;
        renderAll(); return;
      }
    }
    var xn = (mx - g.cx) / g.rx, yn = (g.cy - my) / g.ry, lb;
    if (st.proj === "hammer") lb = hammerInv(xn, yn);
    else if (Math.abs(xn) <= 1 && Math.abs(yn) <= 1) lb = [-xn * 180, yn * 90];
    if (!lb) return;
    st.selL = lb[0]; st.selB = lb[1]; st.selUnid = null;
    renderAll();
  });

  // Download buttons
  $("dlMap").addEventListener("click", function () {
    var map = getMap(st.ch, st.mi), mass = S.masses[st.mi];
    var lines = ["# Fermi-LAT 4FGL-DR4 5-sigma DM sensitivity map (Valenciano et al., arXiv:2611.13095)",
      "# Channel: " + st.ch + ", m_chi: " + mass + " GeV, grid: " + NL + "x" + NB + " Galactic (deg), Fmin [ph cm^-2 s^-1]",
      "glon_deg,glat_deg,Fmin_ph_cm2_s"];
    for (var ib = 0; ib < NB; ib++) {
      var b = -90 + (ib + 0.5) / NB * 180;
      for (var il = 0; il < NL; il++) {
        var l = 180 - (il + 0.5) / NL * 360;
        var lf = map.lo + (map.u8[ib * NL + il] / 255) * (map.hi - map.lo);
        lines.push(l.toFixed(2) + "," + b.toFixed(2) + "," + Math.pow(10, lf).toExponential(4));
      }
    }
    downloadFile("fermi_Fmin_" + st.ch + "_" + Math.round(mass) + "GeV.csv", lines.join("\n"), "text/csv");
  });

  $("dlSpec").addEventListener("click", function () {
    var mass = S.masses[st.mi], fLoc = fminAt(st.ch, st.mi, st.selL, st.selB);
    var E = D.cosmixs.E, dNdE = D.cosmixs.dNdE[st.ch][st.mi], Ng = D.cosmixs.Ngamma[st.ch][st.mi];
    var lines = ["# 5-sigma DM threshold spectrum at (l=" + st.selL.toFixed(1) + ", b=" + st.selB.toFixed(1) + "), ch=" + st.ch + ", m_chi=" + mass + " GeV, Fmin=" + fLoc.toExponential(4) + " ph cm^-2 s^-1",
      "E_GeV,dNdE_GeV-1,E2dPhidE_MeV_cm2_s"];
    E.forEach(function (e, i) {
      var e2f = 1000 * e * e * (fLoc / Ng) * dNdE[i];
      lines.push(e + "," + dNdE[i] + "," + e2f.toExponential(4));
    });
    downloadFile("fermi_5sigma_spec_" + st.ch + "_" + Math.round(mass) + "GeV.csv", lines.join("\n"), "text/csv");
  });

  $("dlJson").addEventListener("click", function () {
    var payload = {
      reference: "Valenciano, Sanchez-Conde & Martin Camalich (2026), arXiv:2611.13095",
      channel: st.ch,
      masses_GeV: D.limits.masses,
      Fmin_highlat_ph_cm2_s: D.limits.Fmin[st.ch],
      Ngamma_50MeV_1TeV: D.cosmixs.Ngamma[st.ch],
      limits_sv_cm3_s: D.limits.sv[st.ch]
    };
    downloadFile("fermi_dm_limits_" + st.ch + ".json", JSON.stringify(payload, null, 2), "application/json");
  });

  window.UnidLabRefresh = function () { renderAll(); };
  addEventListener("resize", function () { if (root.getAttribute("data-page") === "unidlab") renderAll(); });
  new MutationObserver(function () { if (root.getAttribute("data-page") === "unidlab") renderAll(); }).observe(root, { attributes: true, attributeFilter: ["data-theme", "lang"] });

  renderAll();
};
