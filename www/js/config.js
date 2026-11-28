/* ============================================================
   Pendulum Hop — config.js
   Όλες οι σταθερές του παιχνιδιού σε ένα μέρος.
   ============================================================ */
window.CONFIG = {
  // Λογικό μέγεθος canvas (9:16 portrait)
  W: 540,
  H: 960,

  // Κλίμακα κόσμου: 1 μέτρο = PX_PER_M pixels (το ύψος μετριέται προς τα πάνω)
  PX_PER_M: 12,

  // Φυσική
  GRAVITY: 2600,          // px/s^2 (arcade gravity, y-down)
  TETHER_LEN: 195,        // μήκος νήματος εκκρεμούς (px)
  GRAB_RADIUS: 100,       // ακτίνα πιασίματος κόμβου
  PLAYER_R: 15,           // ακτίνα παίκτη
  MAX_SPEED: 2600,        // clamp ταχύτητας
  AIR_DRAG: 0.05,         // γραμμική απόσβεση στον αέρα (ανά s)
  FALL_MARGIN: 150,       // πόσο κάτω από την οθόνη επιτρέπεται πριν το game over

  // Πρόοδος
  MILESTONE_M: 250,       // κάθε 250m milestone με 3 κάρτες αναβάθμισης
  CAM_ANCHOR: 0.40,       // σε ποιο κλάσμα του ύψους κάθεται ο παίκτης στην κάμερα
  COMBO_WINDOW: 3.0,      // χρόνος (s) για να κρατηθεί το combo μετά από δακτύλιο

  // ---- Firebase (project retrodude-games, web app retrodude-games-web) ----
  // Τα web keys είναι δημόσια από σχεδιασμό — η προστασία είναι στα RTDB rules.
  // Το leaderboard γράφει στο node: games/<GAME_ID>/scores
  GAME_ID: "pendulum-hop",
  FIREBASE: {
    apiKey: "AIzaSyA8bzihS8lLrt-yB8kilb9Ibdm71yrVCIg",
    authDomain: "retrodude-games.firebaseapp.com",
    databaseURL: "https://retrodude-games-default-rtdb.europe-west1.firebasedatabase.app",
    projectId: "retrodude-games",
    storageBucket: "retrodude-games.firebasestorage.app",
    appId: "1:362610082498:web:ed1254ad7df4e9aa06715b"
  },

  // ---- Ζώνες ύψους (χρώματα RGB arrays για εύκολο lerp ανάμεσά τους) ----
  // top = χρώμα στο πάνω μέρος της οθόνης (υψηλότερα), bottom = κάτω.
  ZONES: [
    { m: 0,    top: [24, 36, 74],    bottom: [255, 158, 125], stars: 0.12, clouds: 1, waves: 0, aurora: 0.00 }, // αυγή
    { m: 200,  top: [58, 140, 205],  bottom: [190, 232, 255], stars: 0.00, clouds: 1, waves: 0, aurora: 0.00 }, // πρωινό
    { m: 600,  top: [63, 111, 181],  bottom: [255, 210, 125], stars: 0.00, clouds: 1, waves: 0, aurora: 0.00 }, // μεσημέρι
    { m: 1200, top: [53, 35, 94],    bottom: [255, 126, 103], stars: 0.30, clouds: 0, waves: 0, aurora: 0.00 }, // ηλιοβασίλεμα
    { m: 2000, top: [20, 27, 61],    bottom: [122, 75, 148],  stars: 0.60, clouds: 0, waves: 0, aurora: 0.15 }, // λυκόφως
    { m: 3200, top: [5, 8, 22],      bottom: [27, 42, 82],    stars: 1.00, clouds: 0, waves: 0, aurora: 0.45 }, // νύχτα / διάστημα
    { m: 5000, top: [2, 4, 12],      bottom: [14, 59, 67],    stars: 1.00, clouds: 0, waves: 1, aurora: 0.90 }  // aurora
  ],

  // ---- Τύποι κόμβων ----
  NODE_TYPES: {
    fixed:   { color: [90, 220, 255],  w: 0.45, r: 16, label: "Σταθερός" },
    moving:  { color: [255, 200, 90],  w: 0.25, r: 15, label: "Κινούμενος" },
    booster: { color: [140, 255, 140], w: 0.15, r: 17, label: "Booster" },
    fragile: { color: [255, 120, 200], w: 0.15, r: 15, label: "Εύθραυστος" }
  },
  FRAGILE_TIME: 2.2,      // s που αντέχει ο εύθραυστος κόμβος πριν σπάσει

  // ---- Δακτύλιοι στόχων ----
  RING_R: 46,
  RING_COLOR: [255, 240, 150],

  // ---- Αστέρια συλλογής ----
  STAR_PTS: 250,

  // ---- Κάρτες αναβάθμισης (εμφανίζονται 3 κάθε MILESTONE_M μέτρα) ----
  UPGRADES: [
    { id: "tether", icon: "🕸️", name: "Longer Tether",  desc: "+40% ακτίνα πιασίματος κόμβων" },
    { id: "surge",  icon: "⚡", name: "Momentum Surge", desc: "+25% φόρα στο εκκρεμές" },
    { id: "rings",  icon: "💍", name: "Wide Rings",     desc: "Μεγαλύτεροι δακτύλιοι στόχων" },
    { id: "air",    icon: "🎈", name: "Air Boost",      desc: "Ώθηση προς τα πάνω στην απελευθέρωση" },
    { id: "catch",  icon: "🧲", name: "Safe Catch",     desc: "+20% πιο εύκολο πιάσιμο στον αέρα" }
  ],

  // Χρώματα παίκτη / νήματος
  PLAYER_CORE: [235, 250, 255],
  PLAYER_GLOW: [110, 210, 255],
  TETHER_LOW: [110, 220, 255],   // χαμηλή φόρτιση
  TETHER_HIGH: [255, 110, 220]   // υψηλή φόρτιση (έτοιμος για εκτόξευση)
};
