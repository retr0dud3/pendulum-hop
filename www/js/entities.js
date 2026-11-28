/* ============================================================
   Pendulum Hop — entities.js
   Player, κόμβοι (Fixed/Moving/Booster/Fragile), δακτύλιοι,
   pickups, σωματίδια, shockwaves, popups + spawner επιπέδων.
   ============================================================ */
window.Entities = (function () {
  const C = CONFIG;

  function rand(a, b) { return a + Math.random() * (b - a); }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }

  // ---------- Player ----------
  function makePlayer() {
    return {
      x: C.W / 2, y: C.H - 160,
      vx: 0, vy: 0,
      r: C.PLAYER_R,
      attached: null,       // anchor ή null
      theta: 0, omega: 0, L: C.TETHER_LEN,
      trail: [],            // [{x,y}] για motion trail
      face: 0               // γωνία ματιών
    };
  }

  // ---------- Anchors / Nodes ----------
  function makeAnchor(type, x, y) {
    const t = C.NODE_TYPES[type];
    const a = {
      type: type, x: x, y: y, r: t.r,
      baseX: x, baseY: y,
      broken: false, hooked: false,
      timer: 0, maxTime: C.FRAGILE_TIME,
      phase: rand(0, Math.PI * 2)
    };
    if (type === "moving") {
      if (Math.random() < 0.5) { // οριζόντια ταλάντωση
        a.mode = "h";
        a.amp = rand(55, 95);
        a.speed = rand(0.7, 1.4) * (Math.random() < 0.5 ? -1 : 1);
      } else { // κυκλική τροχιά
        a.mode = "c";
        a.cx = x; a.cy = y; a.cr = rand(45, 85);
        a.speed = rand(0.8, 1.5) * (Math.random() < 0.5 ? -1 : 1);
        a.ang = rand(0, Math.PI * 2);
      }
    }
    return a;
  }

  function updateAnchor(a, dt, t) {
    if (a.broken) return;
    if (a.type === "moving") {
      if (a.mode === "h") {
        a.x = clamp(a.baseX + Math.sin(t * a.speed + a.phase) * a.amp, 50, C.W - 50);
      } else {
        a.ang += dt * a.speed;
        a.x = a.cx + Math.cos(a.ang) * a.cr;
        a.y = a.cy + Math.sin(a.ang) * a.cr * 0.55;
      }
    }
  }

  // ---------- Rings / Pickups ----------
  function makeRing(x, y, r) { return { x: x, y: y, r: r, passed: false, pulse: 0 }; }
  function makePickup(x, y) { return { x: x, y: y, r: 12, taken: false, phase: rand(0, 6.28) }; }

  // ---------- Particles / Shockwaves / Popups ----------
  function particle(x, y, vx, vy, life, color, size) {
    return { x: x, y: y, vx: vx, vy: vy, life: life, maxLife: life, color: color, size: size };
  }
  function shockwave(x, y, maxR, color, life) {
    return { x: x, y: y, r: 6, maxR: maxR, life: life || 0.45, maxLife: life || 0.45, color: color };
  }
  function popup(x, y, text, color, size) {
    return { x: x, y: y, text: text, color: color, size: size || 26, life: 1.1, maxLife: 1.1 };
  }

  function burst(arr, x, y, n, color, speed, life, size) {
    for (let i = 0; i < n; i++) {
      const a = rand(0, Math.PI * 2), s = rand(speed * 0.3, speed);
      arr.push(particle(x, y, Math.cos(a) * s, Math.sin(a) * s, rand(life * 0.5, life), color, rand(size * 0.5, size)));
    }
  }

  function updateParticles(arr, dt, camY) {
    for (let i = arr.length - 1; i >= 0; i--) {
      const p = arr[i];
      p.life -= dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vy += C.GRAVITY * 0.25 * dt;
      if (p.life <= 0) arr.splice(i, 1);
    }
  }
  function updateShocks(arr, dt) {
    for (let i = arr.length - 1; i >= 0; i--) {
      const s = arr[i];
      s.life -= dt;
      s.r += (s.maxR - s.r) * Math.min(1, dt * 10);
      if (s.life <= 0) arr.splice(i, 1);
    }
  }
  function updatePopups(arr, dt) {
    for (let i = arr.length - 1; i >= 0; i--) {
      const p = arr[i];
      p.life -= dt; p.y -= 46 * dt;
      if (p.life <= 0) arr.splice(i, 1);
    }
  }

  // ---------- Spawner: φτιάχνει σειρές κόμβων/δακτυλίων όσο ανεβαίνει η κάμερα ----------
  const Spawner = {
    nextY: 0,
    reset(startY) { this.nextY = startY - 250; },
    ensure(topY, meters, world) {
      while (this.nextY > topY - C.H * 2) this.row(meters, world);
    },
    row(meters, world) {
      const y = this.nextY;
      let type, x;
      if (meters < 40) {
        // εκκίνηση: πάντα σταθερός κόμβος κοντά στο κέντρο, εύκολο πρώτο πιάσιμο
        type = "fixed";
        x = rand(C.W / 2 - 90, C.W / 2 + 90);
      } else {
        // τα βάρη αλλάζουν με το ύψος: ψηλότερα = περισσότεροι κινούμενοι/εύθραυστοι
        const wF = 0.45 - Math.min(0.15, meters * 0.00003);
        const wM = 0.25 + Math.min(0.10, meters * 0.00002);
        const wB = 0.15;
        const wFr = 0.15 + Math.min(0.15, meters * 0.00003);
        const roll = Math.random();
        if (roll < wF) type = "fixed";
        else if (roll < wF + wM) type = "moving";
        else if (roll < wF + wM + wB) type = "booster";
        else type = "fragile";
        x = rand(75, C.W - 75);
      }
      world.anchors.push(makeAnchor(type, x, y));

      // δακτύλιος ανάμεσα (συχνά μετατοπισμένος για να απαιτεί swing)
      if (Math.random() < 0.8) {
        world.rings.push(makeRing(
          clamp(x + rand(-170, 170), 60, C.W - 60),
          y - rand(95, 165),
          C.RING_R
        ));
      }
      // αστέρι συλλογής
      if (Math.random() < 0.18) {
        world.pickups.push(makePickup(rand(70, C.W - 70), y - rand(60, 130)));
      }
      this.nextY -= rand(140, 205);
    }
  };

  return {
    rand, clamp,
    makePlayer, makeAnchor, updateAnchor, makeRing, makePickup,
    particle, shockwave, popup, burst,
    updateParticles, updateShocks, updatePopups,
    Spawner
  };
})();
