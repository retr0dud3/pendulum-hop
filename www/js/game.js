/* ============================================================
   Pendulum Hop — game.js
   Main loop με σταθερό dt (accumulator), Hold & Release input,
   κάμερα που ανεβαίνει, spawner, milestones με 3 κάρτες,
   game over + υποβολή σκορ + instant retry.
   ============================================================ */
(function () {
  const C = CONFIG;

  // roundRect polyfill για παλαιότερα browsers
  if (typeof CanvasRenderingContext2D !== "undefined" && !CanvasRenderingContext2D.prototype.roundRect) {
    CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
      r = Math.min(r, w / 2, h / 2);
      this.moveTo(x + r, y);
      this.arcTo(x + w, y, x + w, y + h, r);
      this.arcTo(x + w, y + h, x, y + h, r);
      this.arcTo(x, y + h, x, y, r);
      this.arcTo(x, y, x + w, y, r);
      this.closePath();
      return this;
    };
  }

  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const nickbar = document.getElementById("nickbar");
  const nickInput = document.getElementById("nick");
  const nickGo = document.getElementById("nickGo");
  const muteBtn = document.getElementById("muteBtn");

  let dpr = 1;
  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = C.W * dpr;
    canvas.height = C.H * dpr;
    const s = Math.min(window.innerWidth / C.W, window.innerHeight / C.H);
    canvas.style.width = (C.W * s) + "px";
    canvas.style.height = (C.H * s) + "px";
  }
  window.addEventListener("resize", resize);
  window.addEventListener("orientationchange", resize);
  resize();

  // ---------- global game state (διαβάζεται από GFX) ----------
  const G = window.Game = {
    state: "menu",           // menu | play | draft | over
    player: null,
    anchors: [], rings: [], pickups: [],
    particles: [], shocks: [], popups: [],
    camY: 0, startY: C.H - 160,
    time: 0,
    score: 0, ringPts: 0, meters: 0,
    combo: 0, maxCombo: 0, comboT: 0,
    upgrades: { tether: 0, surge: 0, rings: 0, air: 0, catch: 0 },
    nextMilestone: C.MILESTONE_M,
    draft: null,
    ui: [],                  // hit-rects κουμπιών (γεμίζουν στο render)
    holding: false,
    nearAnchor: null, grabR: C.GRAB_RADIUS,
    zone: 0,
    best: 0, bestMeters: 0, newBest: false,
    nick: "",
    menuLB: [], overLB: [],
    submitted: false
  };
  try {
    G.best = parseInt(localStorage.getItem("ph_best") || "0", 10) || 0;
    G.bestMeters = parseFloat(localStorage.getItem("ph_bestm") || "0") || 0;
  } catch (e) {}

  let player = null;
  let holding = false;

  Rank.init();
  G.nick = Rank.getNick();
  if (!G.nick) nickbar.classList.remove("hidden");

  function zoneIndex(m) { return GFX.zoneIndex(m); }
  function grabRadius() {
    return C.GRAB_RADIUS * (1 + 0.4 * G.upgrades.tether) * (1 + 0.2 * G.upgrades.catch);
  }

  // ---------- run lifecycle ----------
  function resetRun() {
    player = Entities.makePlayer();
    G.player = player;
    G.anchors = []; G.rings = []; G.pickups = [];
    G.particles = []; G.shocks = []; G.popups = [];
    G.camY = 0;
    G.score = 0; G.ringPts = 0; G.meters = 0;
    G.combo = 0; G.maxCombo = 0; G.comboT = 0;
    G.upgrades = { tether: 0, surge: 0, rings: 0, air: 0, catch: 0 };
    G.nextMilestone = C.MILESTONE_M;
    G.draft = null; G.submitted = false; G.newBest = false;
    G.zone = 0;
    // Κόμβος εκκίνησης: ο παίκτης ξεκινά κρεμασμένος από σταθερό κόμβο και
    // ταλαντεύεται αργά — ασφαλές ξεκίνημα, χωρίς άμεσο game over.
    const startAnchor = Entities.makeAnchor("fixed", C.W / 2, player.y - C.TETHER_LEN);
    G.anchors.push(startAnchor);
    Entities.Spawner.reset(startAnchor.y);
    Entities.Spawner.ensure(G.camY, 0, G);
    Physics.attach(player, startAnchor);
    player.omega = 2.6; // αρχική φόρα ταλάντωσης
    startAnchor.hooked = true;
  }

  let suppressRelease = false; // το tap που ξεκινάει το run δεν κάνει και release

  function startRun() {
    resetRun();
    G.state = "play";
    suppressRelease = true;
    AudioSys.startMusic(0);
    AudioSys.click();
    G.popups.push(Entities.popup(player.x, player.y - 70, "ΑΦΗΣΕ ΓΙΑ ΕΚΤΟΞΕΥΣΗ!", [160, 230, 255], 22));
  }

  function gameOver() {
    G.state = "over";
    AudioSys.over();
    AudioSys.stopMusic();
    Entities.burst(G.particles, player.x, player.y, 26, [255, 150, 190], 420, 0.9, 4);
    G.shocks.push(Entities.shockwave(player.x, player.y, 130, [255, 150, 190]));
    const m = Math.floor(G.meters);
    if (G.score > G.best) {
      G.best = G.score; G.newBest = true;
      try {
        localStorage.setItem("ph_best", String(G.best));
        localStorage.setItem("ph_bestm", String(m));
        G.bestMeters = m;
      } catch (e) {}
    }
    if (!G.submitted) {
      G.submitted = true;
      Rank.submit(G.nick || "PLAYER", G.score, { meters: m }).then(function () { return Rank.top(10); })
        .then(function (l) { G.overLB = l; })
        .catch(function () { G.overLB = []; });
    }
  }

  function openDraft() {
    G.state = "draft";
    AudioSys.milestone();
    const pool = C.UPGRADES.slice();
    G.draft = [];
    for (let i = 0; i < 3 && pool.length; i++) {
      G.draft.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    }
  }

  function selectUpgrade(id) {
    G.upgrades[id] = (G.upgrades[id] || 0) + 1;
    AudioSys.upgrade();
    G.nextMilestone += C.MILESTONE_M;
    G.draft = null;
    G.state = "play";
    Entities.burst(G.particles, player.x, player.y, 20, [140, 255, 170], 320, 0.7, 4);
  }

  // ---------- mechanics ----------
  function tryAttach() {
    if (player.attached) return;
    const gr = grabRadius();
    let best = null, bestD = 1e9;
    for (let i = 0; i < G.anchors.length; i++) {
      const a = G.anchors[i];
      if (a.broken) continue;
      const d = Physics.dist(player.x, player.y, a.x, a.y);
      if (d < gr + a.r && d < bestD) { best = a; bestD = d; }
    }
    if (best) {
      Physics.attach(player, best);
      best.hooked = true;
      if (best.type === "fragile") best.timer = 0;
      G.combo = 0; G.comboT = 0;
      AudioSys.hook();
      G.shocks.push(Entities.shockwave(best.x, best.y, 70, C.NODE_TYPES[best.type].color));
      Entities.burst(G.particles, best.x, best.y, 10, C.NODE_TYPES[best.type].color, 260, 0.5, 3);
    }
  }

  function doRelease() {
    if (!player.attached) return;
    const a = player.attached;
    Physics.release(player);
    let mult = 1;
    if (a.type === "booster") mult = 1.38;
    player.vx *= mult; player.vy *= mult;
    player.vy -= 170 * G.upgrades.air; // Air Boost: ώθηση προς τα πάνω
    const sp = Math.hypot(player.vx, player.vy);
    AudioSys.release(sp / C.MAX_SPEED);
    G.shocks.push(Entities.shockwave(player.x, player.y, 90, [255, 255, 255]));
    Entities.burst(G.particles, player.x, player.y, 12, [200, 240, 255], 300, 0.5, 3);
  }

  function passRing(r) {
    r.passed = true; r.pulse = 1;
    G.combo = Math.min(G.combo + 1, 9);
    G.maxCombo = Math.max(G.maxCombo, G.combo);
    G.comboT = C.COMBO_WINDOW;
    const pts = 100 * G.combo;
    G.ringPts += pts;
    AudioSys.ring(G.combo);
    G.popups.push(Entities.popup(r.x, r.y - 20, "+" + pts + (G.combo >= 2 ? "  x" + G.combo + "!" : ""), [255, 235, 140], 24 + G.combo * 2));
    G.shocks.push(Entities.shockwave(r.x, r.y, r.r + 46, C.RING_COLOR, 0.4));
    Entities.burst(G.particles, r.x, r.y, 14, C.RING_COLOR, 300, 0.6, 3);
    // μικρή ώθηση ταχύτητας
    const sp = Math.hypot(player.vx, player.vy) || 1;
    player.vx *= 1.03; player.vy *= 1.03;
  }

  // ---------- update ----------
  function update(dt) {
    G.time += dt;
    Entities.updateParticles(G.particles, dt, G.camY);
    Entities.updateShocks(G.shocks, dt);
    Entities.updatePopups(G.popups, dt);

    if (G.state === "menu") {
      // αργή κάμερα στο menu για αισθητική
      G.camY -= dt * 12;
      if (G.camY < -4000) G.camY = 0;
      Entities.Spawner.ensure(G.camY, Math.max(0, (G.startY - G.camY) / C.PX_PER_M), G);
      for (let i = 0; i < G.anchors.length; i++) Entities.updateAnchor(G.anchors[i], dt, G.time);
      return;
    }
    if (G.state !== "play") return;

    // κόμβοι
    for (let i = 0; i < G.anchors.length; i++) Entities.updateAnchor(G.anchors[i], dt, G.time);
    Entities.Spawner.ensure(G.camY, G.meters, G);

    const prevX = player.x, prevY = player.y;

    if (player.attached) {
      const a = player.attached;
      Physics.stepPendulum(dt, player, 1 + 0.25 * G.upgrades.surge);
      if (a.type === "fragile" && a.hooked) {
        a.timer += dt;
        if (a.timer >= a.maxTime) { // σπάει!
          a.broken = true;
          doRelease();
          G.popups.push(Entities.popup(a.x, a.y - 30, "ΣΠΑΣΕ!", [255, 120, 200], 22));
        }
      }
      AudioSys.tick(Math.abs(player.omega) / 14);
    } else {
      Physics.stepProjectile(dt, player);

      // επαφή με κόμβους (όχι απ' τον οποίο μόλις άφησες)
      for (let i = 0; i < G.anchors.length; i++) {
        const a = G.anchors[i];
        if (a.broken) continue;
        const dx = player.x - a.x, dy = player.y - a.y;
        const d = Math.hypot(dx, dy), min = a.r + player.r;
        if (d < min && d > 0.001) {
          const nx = dx / d, ny = dy / d;
          player.x = a.x + nx * min;
          player.y = a.y + ny * min;
          const vn = player.vx * nx + player.vy * ny;
          if (vn < 0) {
            player.vx -= 1.5 * vn * nx;
            player.vy -= 1.5 * vn * ny;
            if (Math.abs(vn) > 260) {
              AudioSys.thud();
              Entities.burst(G.particles, player.x, player.y, 6, C.NODE_TYPES[a.type].color, 200, 0.4, 3);
            }
          }
        }
      }

      // δακτύλιοι
      const ringR = C.RING_R * (1 + 0.3 * G.upgrades.rings);
      for (let i = 0; i < G.rings.length; i++) {
        const r = G.rings[i];
        if (!r.passed && Physics.segCircleHit(prevX, prevY, player.x, player.y, r.x, r.y, ringR + 6)) {
          passRing(r);
        }
      }

      // αστέρια
      for (let i = 0; i < G.pickups.length; i++) {
        const s = G.pickups[i];
        if (!s.taken && Physics.dist(player.x, player.y, s.x, s.y) < player.r + s.r + 4) {
          s.taken = true;
          G.ringPts += C.STAR_PTS;
          AudioSys.star();
          G.popups.push(Entities.popup(s.x, s.y - 16, "+" + C.STAR_PTS, [255, 230, 120], 22));
          Entities.burst(G.particles, s.x, s.y, 12, [255, 230, 120], 240, 0.5, 3);
        }
      }

      if (holding) tryAttach();

      // κοντινότερος κόμβος για το hint
      G.grabR = grabRadius();
      let near = null, nd = 1e9;
      for (let i = 0; i < G.anchors.length; i++) {
        const a = G.anchors[i];
        if (a.broken) continue;
        const d = Physics.dist(player.x, player.y, a.x, a.y);
        if (d < G.grabR + a.r && d < nd) { near = a; nd = d; }
      }
      G.nearAnchor = near;
    }

    // trail
    player.trail.unshift({ x: player.x, y: player.y });
    if (player.trail.length > 16) player.trail.pop();

    // κάμερα: ανεβαίνει μόνο προς τα πάνω, ομαλά
    const target = player.y - C.H * C.CAM_ANCHOR;
    if (target < G.camY) G.camY += (target - G.camY) * Math.min(1, dt * 5);

    // ύψος / σκορ
    const m = Math.max(0, (G.startY - player.y) / C.PX_PER_M);
    G.meters = Math.max(G.meters, m);
    G.score = G.ringPts + Math.floor(G.meters * 10);

    // combo timer
    if (G.combo > 0) {
      G.comboT -= dt;
      if (G.comboT <= 0) G.combo = 0;
    }

    // milestone → draft
    if (G.meters >= G.nextMilestone) openDraft();

    // ζώνη μουσικής
    const z = zoneIndex(G.meters);
    if (z !== G.zone) { G.zone = z; AudioSys.setSong(z); }

    // καθαρισμός οντοτήτων κάτω από την οθόνη
    G.anchors = G.anchors.filter(function (a) { return !a.broken && (a.y < G.camY + C.H + 600 || a === player.attached); });
    G.rings = G.rings.filter(function (r) { return !r.passed && r.y < G.camY + C.H + 400; });
    G.pickups = G.pickups.filter(function (s) { return !s.taken && s.y < G.camY + C.H + 400; });

    // πέσιμο κάτω από το ορατό πεδίο → game over (στα πρώτα μέτρα, δίχτυ ασφαλείας: αναπήδηση)
    if (player.y > G.camY + C.H + C.FALL_MARGIN) {
      if (G.meters < 10 && !player.attached) {
        player.y = G.camY + C.H + C.FALL_MARGIN;
        player.vy = -750;
        player.vx *= 0.6;
        G.popups.push(Entities.popup(player.x, player.y - 50, "ΠΡΟΣΕΞΕ!", [255, 150, 120], 26));
        AudioSys.thud();
      } else {
        gameOver();
      }
    }
  }

  // ---------- input ----------
  function toLogical(e) {
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width * C.W, y: (e.clientY - r.top) / r.height * C.H };
  }

  function handleAction(action) {
    AudioSys.click();
    if (action === "retry") startRun();
    else if (action === "menu") {
      G.state = "menu";
      resetRun();
      G.state = "menu";
      Rank.top(5).then(function (l) { G.menuLB = l; });
    } else if (action.indexOf("upg:") === 0) {
      selectUpgrade(action.slice(4));
    }
  }

  canvas.addEventListener("pointerdown", function (e) {
    e.preventDefault();
    AudioSys.unlock();
    const p = toLogical(e);
    for (let i = 0; i < G.ui.length; i++) {
      const b = G.ui[i];
      if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) { handleAction(b.action); return; }
    }
    if (G.state === "menu") startRun();
    else if (G.state === "play") { holding = true; G.holding = true; tryAttach(); }
  });
  function releasePointer() {
    if (suppressRelease) { suppressRelease = false; holding = false; G.holding = false; return; }
    if (G.state === "play" && player && player.attached) doRelease();
    holding = false; G.holding = false;
  }
  canvas.addEventListener("pointerup", function (e) { e.preventDefault(); releasePointer(); });
  canvas.addEventListener("pointercancel", releasePointer);
  canvas.addEventListener("contextmenu", function (e) { e.preventDefault(); });

  // ---------- DOM controls ----------
  nickGo.addEventListener("click", function () {
    const v = nickInput.value.trim();
    if (v) { Rank.setNick(v); G.nick = v; }
    nickbar.classList.add("hidden");
    AudioSys.unlock(); AudioSys.click();
  });
  nickInput.addEventListener("keydown", function (e) { if (e.key === "Enter") nickGo.click(); });

  function refreshMuteIcon() { muteBtn.textContent = AudioSys.isMuted() ? "🔇" : "🔊"; }
  muteBtn.addEventListener("click", function () { AudioSys.unlock(); AudioSys.toggleMute(); refreshMuteIcon(); });
  refreshMuteIcon();

  // ---------- main loop: σταθερό dt ----------
  const DT = 1 / 120;
  let last = performance.now();
  let acc = 0;

  function frame(now) {
    requestAnimationFrame(frame);
    let ft = (now - last) / 1000;
    last = now;
    if (ft > 0.25) ft = 0.25;
    acc += ft;
    while (acc >= DT) { update(DT); acc -= DT; }
    G.ui.length = 0;
    GFX.render(ctx, G, dpr, now / 1000);
  }

  // αρχική κατάσταση: menu με world για αισθητικό background
  resetRun();
  G.state = "menu";
  Rank.top(5).then(function (l) { G.menuLB = l; });
  requestAnimationFrame(frame);
})();
