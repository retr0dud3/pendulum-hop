/* ============================================================
   Pendulum Hop — firebase-rank.js
   Global Top 10 leaderboard με Firebase Realtime Database.
   Αν λείπουν τα keys ή δεν υπάρχει σύνδεση → αυτόματο fallback
   σε τοπικό Top 10 στο localStorage. Το nickname μένει στο localStorage.
   ============================================================ */
window.Rank = (function () {
  const C = CONFIG;
  const KEY = "ph_top10";
  const NICK = "ph_nick";
  let db = null;

  function available() {
    return typeof firebase !== "undefined" && !!C.FIREBASE.apiKey && !!C.FIREBASE.databaseURL;
  }

  function init() {
    if (!available()) return;
    try {
      if (!firebase.apps.length) firebase.initializeApp(C.FIREBASE);
      db = firebase.database();
    } catch (e) { db = null; }
  }

  function getNick() { try { return localStorage.getItem(NICK) || ""; } catch (e) { return ""; } }
  function setNick(n) { try { localStorage.setItem(NICK, String(n).slice(0, 12)); } catch (e) {} }

  // ---------- local fallback ----------
  function localList() {
    try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; }
  }
  function localSubmit(name, score, meters) {
    try {
      const l = localList();
      l.push({ name: name, score: score | 0, meters: meters | 0, ts: Date.now() });
      l.sort(function (a, b) { return b.score - a.score; });
      localStorage.setItem(KEY, JSON.stringify(l.slice(0, 10)));
    } catch (e) {}
  }

  // ---------- public API ----------
  async function submit(name, score, meters) {
    name = (name || "PLAYER").slice(0, 12) || "PLAYER";
    localSubmit(name, score, meters); // πάντα τοπικά
    if (!db) return;
    try {
      await db.ref("scores").push({
        name: name,
        score: score | 0,
        meters: meters | 0,
        ts: firebase.database.ServerValue.TIMESTAMP
      });
    } catch (e) { /* offline → μόνο τοπικό */ }
  }

  async function top(n) {
    if (db) {
      try {
        const snap = await db.ref("scores").orderByChild("score").limitToLast(n).once("value");
        const arr = [];
        snap.forEach(function (ch) { arr.push(ch.val()); });
        arr.sort(function (a, b) { return b.score - a.score; });
        if (arr.length) return arr.slice(0, n);
      } catch (e) { /* πέφτουμε στο τοπικό */ }
    }
    return localList().slice(0, n);
  }

  return { init, available, submit, top, getNick, setNick };
})();
