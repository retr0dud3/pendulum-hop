/* ============================================================
   Pendulum Hop — physics.js
   2D εκκρεμές + projectile physics. Καλείται με σταθερό dt.
   Συντεταγμένες: y-down (ο παίκτης ανεβαίνει => το y μειώνεται).
   ============================================================ */
window.Physics = (function () {
  const C = CONFIG;

  // "Κούμπωμα" του παίκτη σε κόμβο.
  // Θέση παίκτη: anchor + L * (sin θ, cos θ)  (θ=0 => ακριβώς κάτω από τον κόμβο)
  function attach(p, a) {
    const d = Math.hypot(p.x - a.x, p.y - a.y);
    p.L = Math.max(60, Math.min(C.TETHER_LEN, d));
    p.attached = a;
    p.theta = Math.atan2(p.x - a.x, p.y - a.y);
    // προβολή της τρέχουσας ταχύτητας στην εφαπτομενική διεύθυνση
    const tx = Math.cos(p.theta), ty = -Math.sin(p.theta);
    p.omega = (p.vx * tx + p.vy * ty) / p.L;
    snap(p, a);
  }

  function snap(p, a) {
    p.x = a.x + p.L * Math.sin(p.theta);
    p.y = a.y + p.L * Math.cos(p.theta);
  }

  // Ένα βήμα εκκρεμούς. gMul = πολλαπλασιαστής βαρύτητας/άντλησης (Momentum Surge).
  // Όσο κρατάμε πιασμένοι, το εκκρεμές ΧΤΙΖΕΙ φόρα (arcade pump στην κατεύθυνση
  // της κίνησης) μέχρι το άνω όριο — έτσι η εκτόξευση φτάνει ψηλά.
  function stepPendulum(dt, p, gMul) {
    const a = p.attached;
    if (!a) return;
    const g = C.GRAVITY * (gMul || 1);
    p.omega += -(g / p.L) * Math.sin(p.theta) * dt;
    const pump = 2.4 * (gMul || 1);
    p.omega += pump * (p.omega >= 0 ? 1 : -1) * dt;
    if (p.omega > 13) p.omega = 13; else if (p.omega < -13) p.omega = -13;
    p.theta += p.omega * dt;
    snap(p, a); // ακολουθεί και κινούμενο κόμβο
    // ταχύτητα παίκτη = παράγωγος της θέσης
    p.vx = p.L * p.omega * Math.cos(p.theta);
    p.vy = -p.L * p.omega * Math.sin(p.theta);
  }

  // Απελευθέρωση: διατήρηση εφαπτομενικής ταχύτητας (ήδη στα p.vx/p.vy).
  function release(p) {
    if (p.attached && p.attached.hooked) p.attached.hooked = false;
    p.attached = null;
  }

  // Βλήμα με βαρύτητα + drag + clamp ταχύτητας.
  function stepProjectile(dt, p) {
    p.vy += C.GRAVITY * dt;
    const d = Math.max(0, 1 - C.AIR_DRAG * dt);
    p.vx *= d; p.vy *= d;
    const sp = Math.hypot(p.vx, p.vy);
    if (sp > C.MAX_SPEED) {
      p.vx *= C.MAX_SPEED / sp;
      p.vy *= C.MAX_SPEED / sp;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }

  // Τομή ευθύγραμμου τμήματος (προηγούμενη->τρέχουσα θέση) με κύκλο δακτυλίου.
  function segCircleHit(x1, y1, x2, y2, cx, cy, r) {
    const dx = x2 - x1, dy = y2 - y1;
    const len2 = dx * dx + dy * dy || 1e-9;
    let t = ((cx - x1) * dx + (cy - y1) * dy) / len2;
    t = Math.max(0, Math.min(1, t));
    const px = x1 + t * dx, py = y1 + t * dy;
    const ex = px - cx, ey = py - cy;
    return ex * ex + ey * ey < r * r;
  }

  // Απόσταση σημείου από κύκλο (για πιάσιμο κόμβου)
  function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }

  return { attach, release, stepPendulum, stepProjectile, segCircleHit, dist };
})();
