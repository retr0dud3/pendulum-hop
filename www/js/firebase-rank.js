/* ============================================================
   RetroDude Games — shared/firebase-rank.js
   Κοινός generic leaderboard module για όλα τα games.
   Χρήση: αντιγράψε το αρχείο στο <game>/www/js/firebase-rank.js
   (ή τρέξε ./sync-shared.sh) και στο config.js του game όρισε:

     const FIREBASE_CONFIG = { ... };        // του project retrodude-games
     const GAME_ID = 'pendulum-hop';          // node: games/<GAME_ID>/scores

   API: Rank.init(), Rank.submit(name, score, extra?), Rank.top(n),
        Rank.getNick(), Rank.setNick(n), Rank.available()
   Αν λείπει το firebase SDK ή τα keys → αυτόματο localStorage fallback.
   ============================================================ */
window.Rank = (function () {
  let db = null;
  let gameId = (typeof CONFIG !== "undefined" && CONFIG.GAME_ID) || "default";
  let fbCfg = (typeof CONFIG !== "undefined" && CONFIG.FIREBASE) ||
              (typeof FIREBASE_CONFIG !== "undefined" ? FIREBASE_CONFIG : null);
  const localKey = "rdg_top10_" + gameId;
  const nickKey = "rdg_nick";

  function available() {
    return typeof firebase !== "undefined" && !!(fbCfg && fbCfg.apiKey && fbCfg.databaseURL);
  }
  function init() {
    if (!available()) return;
    try {
      if (!firebase.apps.length) firebase.initializeApp(fbCfg);
      db = firebase.database();
    } catch (e) { db = null; }
  }
  function node() { return "games/" + gameId + "/scores"; }

  function getNick() { try { return localStorage.getItem(nickKey) || ""; } catch (e) { return ""; } }
  function setNick(n) { try { localStorage.setItem(nickKey, String(n).slice(0, 12)); } catch (e) {} }

  function localList() {
    try { return JSON.parse(localStorage.getItem(localKey)) || []; } catch (e) { return []; }
  }
  function localSubmit(entry) {
    try {
      const l = localList();
      l.push(entry);
      l.sort(function (a, b) { return b.score - a.score; });
      localStorage.setItem(localKey, JSON.stringify(l.slice(0, 10)));
    } catch (e) {}
  }

  async function submit(name, score, extra) {
    name = (name || "PLAYER").slice(0, 12) || "PLAYER";
    const entry = Object.assign({ name: name, score: score | 0, ts: Date.now() }, extra || {});
    localSubmit(entry);
    if (!db) return;
    try {
      await db.ref(node()).push(Object.assign({}, entry, {
        ts: firebase.database.ServerValue.TIMESTAMP
      }));
    } catch (e) { /* offline → μόνο τοπικό */ }
  }

  async function top(n) {
    if (db) {
      try {
        const snap = await db.ref(node()).orderByChild("score").limitToLast(n).once("value");
        const arr = [];
        snap.forEach(function (ch) { arr.push(ch.val()); });
        arr.sort(function (a, b) { return b.score - a.score; });
        if (arr.length) return arr.slice(0, n);
      } catch (e) { /* fallback τοπικό */ }
    }
    return localList().slice(0, n);
  }

  return { init, available, submit, top, getNick, setNick };
})();
