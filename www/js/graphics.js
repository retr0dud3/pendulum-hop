/* ============================================================
   Pendulum Hop — graphics.js
   High-end procedural vector-glow rendering σε Canvas 2D:
   sky/space/aurora gradients ανά ζώνη ύψους με parallax,
   φωτεινό νήμα εκκρεμούς με ένδειξη φόρτισης & προεπισκόπηση
   εκτόξευσης, squash & stretch παίκτης με trail, δακτύλιοι,
   σωματίδια, shockwaves, combo popups, HUD, overlays, vignette.
   ============================================================ */
window.GFX = (function () {
  const C = CONFIG;

  // ---------- helpers ----------
  function lerp(a, b, t) { return a + (b - a) * t; }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function lerpC(c1, c2, t) {
    return [lerp(c1[0], c2[0], t) | 0, lerp(c1[1], c2[1], t) | 0, lerp(c1[2], c2[2], t) | 0];
  }
  function css(c, a) { return "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + (a === undefined ? 1 : a) + ")"; }

  function zoneIndex(meters) {
    let zi = 0;
    for (let i = 0; i < C.ZONES.length; i++) if (meters >= C.ZONES[i].m) zi = i;
    return zi;
  }
  // χρώμα ζώνης σε ένα ύψος (meters), με lerp στην αρχή της επόμενης ζώνης
  function zoneColorAt(meters, key) {
    const z = C.ZONES;
    let i = 0;
    for (let k = 0; k < z.length; k++) if (meters >= z[k].m) i = k;
    const cur = z[i], nxt = z[i + 1];
    if (!nxt) return cur[key];
    const span = nxt.m - cur.m;
    const t = clamp((meters - cur.m) / span, 0, 0.85);
    return lerpC(cur[key], nxt[key], t);
  }
  function zoneBlendAt(meters) { // flags με lerp
    const z = C.ZONES;
    let i = 0;
    for (let k = 0; k < z.length; k++) if (meters >= z[k].m) i = k;
    const cur = z[i], nxt = z[i + 1];
    if (!nxt) return cur;
    const t = clamp((meters - cur.m) / (nxt.m - cur.m), 0, 0.85);
    return {
      stars: lerp(cur.stars, nxt.stars, t),
      clouds: lerp(cur.clouds, nxt.clouds, t),
      waves: lerp(cur.waves, nxt.waves, t),
      aurora: lerp(cur.aurora, nxt.aurora, t)
    };
  }

  // ---------- procedural starfield / clouds (tile 2x οθόνης για parallax wrap) ----------
  const TILE_H = C.H * 2;
  const stars = [];
  for (let i = 0; i < 240; i++) {
    stars.push({ x: Math.random() * C.W, y: Math.random() * TILE_H, z: 0.15 + Math.random() * 0.5, r: 0.6 + Math.random() * 1.7, tw: Math.random() * 6.28 });
  }
  const clouds = [];
  for (let i = 0; i < 10; i++) {
    clouds.push({ x: Math.random() * C.W, y: Math.random() * TILE_H, z: 0.25 + Math.random() * 0.2, s: 40 + Math.random() * 70, a: 0.10 + Math.random() * 0.12 });
  }

  function wrap(v, m) { return ((v % m) + m) % m; }

  // ---------- background ----------
  function drawBackground(g, ctx, t) {
    const metersTop = Math.max(0, (g.startY - g.camY) / C.PX_PER_M);
    const metersBot = Math.max(0, (g.startY - (g.camY + C.H)) / C.PX_PER_M);
    const top = zoneColorAt(metersTop, "top");
    const bot = zoneColorAt(metersBot, "bottom");
    const grad = ctx.createLinearGradient(0, 0, 0, C.H);
    grad.addColorStop(0, css(top));
    grad.addColorStop(1, css(bot));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, C.W, C.H);

    const zb = zoneBlendAt((metersTop + metersBot) / 2);

    // αστέρια με parallax + twinkle
    if (zb.stars > 0.02) {
      for (let i = 0; i < stars.length; i++) {
        const s = stars[i];
        const sy = wrap(s.y - g.camY * s.z, TILE_H) - C.H * 0.5;
        if (sy < -5 || sy > C.H + 5) continue;
        const a = zb.stars * (0.5 + 0.5 * Math.sin(t * 2 + s.tw));
        ctx.fillStyle = "rgba(255,255,255," + (a * 0.9).toFixed(3) + ")";
        ctx.beginPath(); ctx.arc(s.x, sy, s.r, 0, 6.2832); ctx.fill();
      }
    }
    // σύννεφα (χαμηλές ζώνες)
    if (zb.clouds > 0.03) {
      for (let i = 0; i < clouds.length; i++) {
        const c = clouds[i];
        const sy = wrap(c.y - g.camY * c.z, TILE_H) - C.H * 0.5;
        if (sy < -120 || sy > C.H + 120) continue;
        ctx.fillStyle = "rgba(255,255,255," + (c.a * zb.clouds).toFixed(3) + ")";
        for (let k = -1; k <= 1; k++) {
          ctx.beginPath();
          ctx.ellipse(c.x + k * c.s * 0.7, sy + (k % 2) * 8, c.s * 0.75, c.s * 0.32, 0, 0, 6.2832);
          ctx.fill();
        }
      }
    }
    // aurora (ψηλές ζώνες) — ημιδιαφανείς κυματιστές ζώνες
    if (zb.aurora > 0.03) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (let b = 0; b < 3; b++) {
        const hue = [[40, 255, 170], [120, 180, 255], [220, 120, 255]][b];
        ctx.strokeStyle = "rgba(" + hue[0] + "," + hue[1] + "," + hue[2] + "," + (0.10 * zb.aurora).toFixed(3) + ")";
        ctx.lineWidth = 46 - b * 10;
        ctx.beginPath();
        for (let x = -20; x <= C.W + 20; x += 20) {
          const y = 120 + b * 90 + Math.sin(x * 0.012 + t * 0.5 + b * 2.1) * 55 + Math.sin(x * 0.03 - t * 0.3) * 22;
          if (x === -20) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.restore();
    }
    // κύματα (πολύ ψηλά) — λαμπερές οριζόντιες γραμμές
    if (zb.waves > 0.03) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (let w = 0; w < 3; w++) {
        ctx.strokeStyle = "rgba(90,220,255," + (0.08 * zb.waves).toFixed(3) + ")";
        ctx.lineWidth = 3;
        ctx.beginPath();
        const baseY = 300 + w * 200;
        for (let x = 0; x <= C.W; x += 14) {
          const y = baseY + Math.sin(x * 0.02 + t * 1.2 + w * 2) * 18;
          if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // ---------- text helper ----------
  function text(ctx, str, x, y, size, color, align, weight, glow) {
    ctx.font = (weight || 700) + " " + size + "px -apple-system, 'Segoe UI', Roboto, sans-serif";
    ctx.textAlign = align || "center";
    ctx.textBaseline = "middle";
    if (glow) { ctx.shadowColor = glow; ctx.shadowBlur = size * 0.7; }
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
    ctx.shadowBlur = 0;
  }

  // ---------- world entities ----------
  function drawTether(g, ctx) {
    const p = g.player;
    if (!p.attached) return;
    const a = p.attached;
    const sx = a.x, sy = a.y - g.camY;
    const px = p.x, py = p.y - g.camY;
    const tension = clamp(Math.abs(p.omega) / 14, 0, 1);
    const col = lerpC(C.TETHER_LOW, C.TETHER_HIGH, tension);
    ctx.save();
    ctx.strokeStyle = css(col, 0.95);
    ctx.lineWidth = 3.5;
    ctx.shadowColor = css(col); ctx.shadowBlur = 16 * tension + 6;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(px, py); ctx.stroke();
    ctx.restore();

    // ένδειξη γωνίας στο anchor
    ctx.save();
    ctx.strokeStyle = css(col, 0.5);
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(sx, sy, 30, Math.PI / 2, Math.PI / 2 + p.theta, p.theta < 0); ctx.stroke();
    // προεπισκόπηση εκτόξευσης (dashed βέλος κατά την εφαπτομενική ταχύτητα)
    const sp = Math.hypot(p.vx, p.vy);
    if (sp > 60) {
      const ux = p.vx / sp, uy = p.vy / sp;
      const len = clamp(sp * 0.22, 40, 170);
      ctx.strokeStyle = css(col, 0.75);
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 7]);
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + ux * len, py + uy * len); ctx.stroke();
      ctx.setLineDash([]);
      // μύτη βέλους
      const ang = Math.atan2(uy, ux);
      ctx.fillStyle = css(col, 0.9);
      ctx.beginPath();
      ctx.moveTo(px + ux * len + Math.cos(ang) * 12, py + uy * len + Math.sin(ang) * 12);
      ctx.lineTo(px + ux * len + Math.cos(ang + 2.5) * 10, py + uy * len + Math.sin(ang + 2.5) * 10);
      ctx.lineTo(px + ux * len + Math.cos(ang - 2.5) * 10, py + uy * len + Math.sin(ang - 2.5) * 10);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  function drawAnchor(g, ctx, a, t) {
    const x = a.x, y = a.y - g.camY;
    if (y < -80 || y > C.H + 80) return;
    const tdef = C.NODE_TYPES[a.type];
    const col = tdef.color;
    const pulse = 1 + 0.12 * Math.sin(t * 4 + a.phase);
    let shakeX = 0, shakeY = 0;
    if (a.type === "fragile" && a.hooked) { // τρέμει όσο είναι πιασμένος
      const k = a.timer / a.maxTime;
      shakeX = Math.sin(t * 60) * 3 * k; shakeY = Math.cos(t * 55) * 3 * k;
    }
    ctx.save();
    ctx.translate(x + shakeX, y + shakeY);
    // glow
    ctx.shadowColor = css(col); ctx.shadowBlur = 22;
    ctx.fillStyle = css(col, 0.25);
    ctx.beginPath(); ctx.arc(0, 0, a.r * 2.1 * pulse, 0, 6.2832); ctx.fill();
    // πυρήνας
    ctx.shadowBlur = 10;
    ctx.fillStyle = css(col, 0.95);
    ctx.beginPath(); ctx.arc(0, 0, a.r * pulse, 0, 6.2832); ctx.fill();
    ctx.shadowBlur = 0;
    // εσωτερικό λευκό
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.beginPath(); ctx.arc(0, 0, a.r * 0.45 * pulse, 0, 6.2832); ctx.fill();
    // σύμβολο ανά τύπο
    ctx.strokeStyle = css(col, 0.9); ctx.fillStyle = css(col, 0.9); ctx.lineWidth = 2.4;
    if (a.type === "moving") { // έλλειψη τροχιάς
      ctx.beginPath(); ctx.ellipse(0, 0, a.r + 9, (a.r + 9) * 0.45, 0, 0, 6.2832); ctx.stroke();
    } else if (a.type === "booster") { // διπλό chevron πάνω
      for (let k = 0; k < 2; k++) {
        ctx.beginPath();
        ctx.moveTo(-7, 4 - k * 7); ctx.lineTo(0, -3 - k * 7); ctx.lineTo(7, 4 - k * 7);
        ctx.stroke();
      }
    } else if (a.type === "fragile") { // ραγισμένο περίγραμμα
      ctx.strokeRect(-a.r * 0.8, -a.r * 0.8, a.r * 1.6, a.r * 1.6);
      ctx.beginPath(); ctx.moveTo(-a.r * 0.5, -a.r * 0.5); ctx.lineTo(0, 0); ctx.lineTo(a.r * 0.5, a.r * 0.4); ctx.stroke();
    }
    // aura όταν είναι πιασμένος
    if (a.hooked) {
      ctx.strokeStyle = css(col, 0.8); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, a.r + 8 + Math.sin(t * 10) * 3, 0, 6.2832); ctx.stroke();
    }
    ctx.restore();
  }

  function drawRing(g, ctx, r, t) {
    const x = r.x, y = r.y - g.camY;
    if (y < -90 || y > C.H + 90) return;
    const col = C.RING_COLOR;
    const pr = r.r * (1 + 0.05 * Math.sin(t * 3 + r.x));
    ctx.save();
    ctx.globalAlpha = r.passed ? 0.25 : 1;
    ctx.strokeStyle = css(col, r.passed ? 0.4 : 0.95);
    ctx.lineWidth = r.passed ? 3 : 6;
    ctx.shadowColor = css(col); ctx.shadowBlur = r.passed ? 0 : 18;
    ctx.beginPath(); ctx.arc(x, y, pr + (r.pulse > 0 ? r.pulse * 14 : 0), 0, 6.2832); ctx.stroke();
    if (!r.passed) { // εσωτερικός παλμός
      ctx.strokeStyle = css(col, 0.4); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, pr * 0.65 + Math.sin(t * 5) * 3, 0, 6.2832); ctx.stroke();
    }
    ctx.restore();
    if (r.pulse > 0) r.pulse = Math.max(0, r.pulse - 0.05);
  }

  function drawPickup(g, ctx, s, t) {
    const x = s.x, y = s.y - g.camY + Math.sin(t * 3 + s.phase) * 5;
    if (y < -40 || y > C.H + 40 || s.taken) return;
    ctx.save();
    ctx.translate(x, y); ctx.rotate(t * 1.5 + s.phase);
    ctx.shadowColor = "rgba(255,230,120,1)"; ctx.shadowBlur = 16;
    ctx.fillStyle = "rgba(255,230,120,0.95)";
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + i * (Math.PI * 2 / 5);
      const a2 = a + Math.PI / 5;
      ctx.lineTo(Math.cos(a) * s.r, Math.sin(a) * s.r);
      ctx.lineTo(Math.cos(a2) * s.r * 0.45, Math.sin(a2) * s.r * 0.45);
    }
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  function drawPlayer(g, ctx, t) {
    const p = g.player;
    const x = p.x, y = p.y - g.camY;
    // trail
    for (let i = 0; i < p.trail.length; i++) {
      const tp = p.trail[i];
      const a = (1 - i / p.trail.length) * 0.28;
      ctx.fillStyle = "rgba(110,210,255," + a.toFixed(3) + ")";
      ctx.beginPath(); ctx.arc(tp.x, tp.y - g.camY, p.r * (1 - i / p.trail.length * 0.7), 0, 6.2832); ctx.fill();
    }
    const sp = Math.hypot(p.vx, p.vy);
    const stretch = clamp(sp / 3200, 0, 0.38);
    const ang = sp > 40 ? Math.atan2(p.vy, p.vx) : -Math.PI / 2;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang + Math.PI / 2);
    ctx.scale(1 + stretch, 1 - stretch * 0.7); // squash & stretch κατά μήκος της κίνησης
    const grad = ctx.createRadialGradient(-4, -5, 2, 0, 0, p.r * 1.5);
    grad.addColorStop(0, "rgba(255,255,255,1)");
    grad.addColorStop(0.5, css(C.PLAYER_CORE));
    grad.addColorStop(1, css(C.PLAYER_GLOW));
    ctx.shadowColor = css(C.PLAYER_GLOW); ctx.shadowBlur = 22;
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(0, 0, p.r, 0, 6.2832); ctx.fill();
    ctx.restore();
    // μάτια (κοιτούν προς την κίνηση)
    if (sp > 40 || p.attached) {
      const fx = Math.cos(ang) * 4, fy = Math.sin(ang) * 4;
      ctx.fillStyle = "#0b1026";
      ctx.beginPath(); ctx.arc(x - 5 + fx, y - 2 + fy, 2.6, 0, 6.2832); ctx.fill();
      ctx.beginPath(); ctx.arc(x + 5 + fx, y - 2 + fy, 2.6, 0, 6.2832); ctx.fill();
    }
  }

  function drawParticles(g, ctx) {
    for (let i = 0; i < g.particles.length; i++) {
      const p = g.particles[i];
      const a = clamp(p.life / p.maxLife, 0, 1);
      ctx.fillStyle = css(p.color, a);
      ctx.beginPath(); ctx.arc(p.x, p.y - g.camY, p.size * a + 0.5, 0, 6.2832); ctx.fill();
    }
    for (let i = 0; i < g.shocks.length; i++) {
      const s = g.shocks[i];
      const a = clamp(s.life / s.maxLife, 0, 1);
      ctx.strokeStyle = css(s.color, a * 0.8);
      ctx.lineWidth = 3 * a + 1;
      ctx.beginPath(); ctx.arc(s.x, s.y - g.camY, s.r, 0, 6.2832); ctx.stroke();
    }
    for (let i = 0; i < g.popups.length; i++) {
      const p = g.popups[i];
      const a = clamp(p.life / p.maxLife, 0, 1);
      text(ctx, p.text, p.x, p.y - g.camY, p.size * (1.2 - a * 0.2), css(p.color, a), "center", 800, css(p.color, a * 0.8));
    }
  }

  // ---------- HUD ----------
  function drawHUD(g, ctx) {
    text(ctx, "SCORE " + g.score, 16, 22, 20, "rgba(255,255,255,0.92)", "left", 800, "rgba(110,210,255,0.8)");
    text(ctx, Math.floor(g.meters) + " m", C.W / 2, 22, 22, "rgba(255,255,255,0.95)", "center", 800, "rgba(110,210,255,0.8)");
    if (g.combo >= 2) {
      const pulse = 1 + 0.1 * Math.sin(g.time * 12);
      text(ctx, "COMBO x" + g.combo, C.W - 16, 22, 20 * pulse, "rgba(255,220,120," + (0.75 + 0.25 * Math.sin(g.time * 12)).toFixed(2) + ")", "right", 800, "rgba(255,160,60,0.9)");
    }
    // ένδειξη κοντινότερου πιασίματος
    if (g.state === "play" && !g.player.attached && g.nearAnchor) {
      const a = g.nearAnchor;
      const pulse = 1 + 0.15 * Math.sin(g.time * 8);
      ctx.strokeStyle = "rgba(255,255,255,0.85)";
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 6]);
      ctx.beginPath(); ctx.arc(a.x, a.y - g.camY, (g.grabR + a.r) * pulse * 0.5, 0, 6.2832); ctx.stroke();
      ctx.setLineDash([]);
      if (!g.holding) text(ctx, "ΚΡΑΤΑ!", a.x, a.y - g.camY - 46, 18, "rgba(255,255,255,0.9)", "center", 800, "rgba(110,210,255,0.9)");
    }
  }

  // ---------- Leaderboard table ----------
  function drawLeaderboard(ctx, g, list, x, y, w, title, maxRows) {
    text(ctx, title, x + w / 2, y, 20, "rgba(160,225,255,0.95)", "center", 800, "rgba(110,210,255,0.6)");
    const rows = (list || []).slice(0, maxRows);
    if (!rows.length) {
      text(ctx, "— ακόμα καμία καταχώρηση —", x + w / 2, y + 40, 15, "rgba(255,255,255,0.5)", "center", 400);
      return y + 66;
    }
    let ry = y + 34;
    rows.forEach(function (e, i) {
      const me = (e.name === g.nick);
      if (me) {
        ctx.fillStyle = "rgba(110,210,255,0.16)";
        ctx.beginPath(); ctx.roundRect(x + 6, ry - 13, w - 12, 26, 8); ctx.fill();
      }
      text(ctx, (i + 1) + ".", x + 22, ry, 15, "rgba(255,255,255,0.75)", "left", 700);
      text(ctx, String(e.name || "???").slice(0, 12), x + 52, ry, 15, me ? "#8fe6ff" : "rgba(255,255,255,0.9)", "left", me ? 800 : 500);
      text(ctx, String(e.score | 0), x + w - 18, ry, 15, "rgba(255,235,160,0.95)", "right", 700);
      ry += 26;
    });
    return ry;
  }

  function button(g, ctx, x, y, w, h, label, action, accent) {
    g.ui.push({ x: x, y: y, w: w, h: h, action: action });
    const grad = ctx.createLinearGradient(0, y, 0, y + h);
    if (accent) { grad.addColorStop(0, "#7fe3ff"); grad.addColorStop(1, "#2fa8ff"); }
    else { grad.addColorStop(0, "rgba(255,255,255,0.16)"); grad.addColorStop(1, "rgba(255,255,255,0.07)"); }
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.fill();
    ctx.strokeStyle = accent ? "rgba(255,255,255,0.6)" : "rgba(160,225,255,0.45)";
    ctx.lineWidth = 1.5; ctx.stroke();
    text(ctx, label, x + w / 2, y + h / 2, 20, accent ? "#06121f" : "#eaf6ff", "center", 800);
  }

  // ---------- overlays ----------
  function drawMenu(g, ctx, t) {
    ctx.fillStyle = "rgba(5,8,20,0.45)";
    ctx.fillRect(0, 0, C.W, C.H);
    const bob = Math.sin(t * 1.6) * 6;
    text(ctx, "PENDULUM", C.W / 2, 150 + bob, 52, "#eaf6ff", "center", 900, "rgba(110,210,255,0.9)");
    text(ctx, "HOP", C.W / 2, 205 + bob, 52, "#8fe6ff", "center", 900, "rgba(110,210,255,0.9)");
    text(ctx, "Ξεκινάς κρεμασμένος: ΑΦΗΣΕ για εκτόξευση, ΚΡΑΤΑ κοντά σε κόμβο για να πιαστείς", C.W / 2, 264, 14, "rgba(255,255,255,0.75)", "center", 400);
    text(ctx, "Πέρνα από τους λαμπερούς δακτυλίους για πόντους & combo!", C.W / 2, 286, 14, "rgba(255,235,160,0.8)", "center", 400);
    text(ctx, "RECORD: " + g.best + "  •  " + Math.floor(g.bestMeters) + " m", C.W / 2, 300, 16, "rgba(255,235,160,0.9)", "center", 700);
    if (g.nick) text(ctx, "Παίκτης: " + g.nick, C.W / 2, 326, 14, "rgba(160,225,255,0.8)", "center", 500);

    text(ctx, "▼ ΠΑΤΑ ΟΠΟΥΔΗΠΟΤΕ ΓΙΑ ΝΑ ΠΑΙΞΕΙΣ ▼", C.W / 2, C.H - 250, 18, "rgba(255,255,255," + (0.6 + 0.4 * Math.sin(t * 4)).toFixed(2) + ")", "center", 800, "rgba(110,210,255,0.8)");
    drawLeaderboard(ctx, g, g.menuLB, 70, C.H - 210, C.W - 140, "🏆 TOP 5", 5);
  }

  function drawDraft(g, ctx) {
    ctx.fillStyle = "rgba(5,8,20,0.62)";
    ctx.fillRect(0, 0, C.W, C.H);
    text(ctx, "ΑΝΑΒΑΘΜΙΣΗ!", C.W / 2, 150, 40, "#ffe9a8", "center", 900, "rgba(255,190,80,0.9)");
    text(ctx, "Διάλεξε 1 κάρτα", C.W / 2, 192, 16, "rgba(255,255,255,0.8)", "center", 400);
    const cards = g.draft || [];
    const cw = 150, ch = 210, gap = 15;
    const total = cards.length * cw + (cards.length - 1) * gap;
    let x = (C.W - total) / 2;
    const y = 260;
    cards.forEach(function (u) {
      const lvl = g.upgrades[u.id] || 0;
      g.ui.push({ x: x, y: y, w: cw, h: ch, action: "upg:" + u.id });
      const grad = ctx.createLinearGradient(0, y, 0, y + ch);
      grad.addColorStop(0, "rgba(40,70,120,0.95)");
      grad.addColorStop(1, "rgba(16,26,58,0.95)");
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.roundRect(x, y, cw, ch, 16); ctx.fill();
      ctx.strokeStyle = "rgba(140,225,255,0.7)"; ctx.lineWidth = 2; ctx.stroke();
      text(ctx, u.icon, x + cw / 2, y + 52, 44, "#fff", "center", 400);
      text(ctx, u.name, x + cw / 2, y + 112, 16, "#eaf6ff", "center", 800);
      // περιγραφή με αναδίπλωση
      ctx.font = "400 12.5px -apple-system, 'Segoe UI', Roboto, sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillStyle = "rgba(255,255,255,0.72)";
      wrapText(ctx, u.desc, x + cw / 2, y + 145, cw - 20, 16);
      if (lvl > 0) text(ctx, "Nv." + lvl, x + cw / 2, y + ch - 16, 13, "rgba(255,220,130,0.95)", "center", 800);
      x += cw + gap;
    });
  }
  function wrapText(ctx, str, x, y, maxW, lh) {
    const words = str.split(" ");
    let line = "", yy = y - (lh * 0.5);
    for (let i = 0; i < words.length; i++) {
      const test = line ? line + " " + words[i] : words[i];
      if (ctx.measureText(test).width > maxW && line) { ctx.fillText(line, x, yy); yy += lh; line = words[i]; }
      else line = test;
    }
    if (line) ctx.fillText(line, x, yy);
  }

  function drawGameOver(g, ctx, t) {
    ctx.fillStyle = "rgba(8,4,16,0.55)";
    ctx.fillRect(0, 0, C.W, C.H);
    text(ctx, "ΤΕΛΟΣ!", C.W / 2, 120, 46, "#ffb3c8", "center", 900, "rgba(255,110,160,0.9)");
    text(ctx, "SCORE " + g.score, C.W / 2, 180, 34, "#fff", "center", 900, "rgba(110,210,255,0.9)");
    text(ctx, Math.floor(g.meters) + " m   •   best combo x" + g.maxCombo, C.W / 2, 218, 17, "rgba(255,255,255,0.85)", "center", 500);
    if (g.newBest) text(ctx, "★ ΝΕΟ ΡΕΚΟΡ! ★", C.W / 2, 248, 20, "rgba(255,225,130," + (0.7 + 0.3 * Math.sin(t * 6)).toFixed(2) + ")", "center", 900, "rgba(255,190,60,0.9)");
    drawLeaderboard(ctx, g, g.overLB, 70, 290, C.W - 140, "🏆 GLOBAL TOP 10", 10);
    button(g, ctx, C.W / 2 - 170, C.H - 110, 160, 56, "↻ ΞΑΝΑ", "retry", true);
    button(g, ctx, C.W / 2 + 10, C.H - 110, 160, 56, "Μενού", "menu", false);
  }

  // ---------- vignette ----------
  function drawVignette(ctx) {
    const grad = ctx.createRadialGradient(C.W / 2, C.H / 2, C.H * 0.42, C.W / 2, C.H / 2, C.H * 0.78);
    grad.addColorStop(0, "rgba(0,0,0,0)");
    grad.addColorStop(1, "rgba(0,0,10,0.42)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, C.W, C.H);
  }

  // ---------- main render ----------
  function render(ctx, g, dpr, t) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawBackground(g, ctx, t);

    // world (μετατόπιση κάμερας)
    for (let i = 0; i < g.rings.length; i++) drawRing(g, ctx, g.rings[i], t);
    for (let i = 0; i < g.anchors.length; i++) drawAnchor(g, ctx, g.anchors[i], t);
    for (let i = 0; i < g.pickups.length; i++) drawPickup(g, ctx, g.pickups[i], t);
    drawTether(g, ctx);
    if (g.state !== "menu") drawPlayer(g, ctx, t);
    drawParticles(g, ctx);

    if (g.state === "play" || g.state === "draft") drawHUD(g, ctx);

    if (g.state === "menu") drawMenu(g, ctx, t);
    else if (g.state === "draft") drawDraft(g, ctx);
    else if (g.state === "over") drawGameOver(g, ctx, t);

    drawVignette(ctx);
  }

  return { render, text, zoneIndex, css, lerpC, clamp };
})();
