# Pendulum Hop 🌀

Vertical-climbing arcade παιχνίδι με εκκρεμές — καθαρό HTML5 Canvas 2D + Web Audio, χωρίς εξωτερικά assets (όλα procedural). Με Hold & Release πιάνεσαι από φωτεινούς κόμβους, χτίζεις φόρα και εκτοξεύεσαι περνώντας από δακτυλίους για combo. Κάρτες αναβάθμισης κάθε 250 m, global Top 10 leaderboard (Firebase ή τοπικό fallback), έτοιμο για GitHub Pages και Android/iOS μέσω Capacitor.

## Τοπικό τρέξιμο

```bash
npm run dev        # http://localhost:8080 (φακελ ottimo www/)
```

ή απλώς άνοιξε το `www/index.html` σε browser.

## 1) Νέο GitHub repo + GitHub Pages

```bash
git init
git add -A
git commit -m "Pendulum Hop v1.0"
git branch -M main
git remote add origin git@github.com:<you>/pendulum-hop.git
git push -u origin main
```

Στο repo στο GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions** (το `.github/workflows/deploy.yml` κάνει deploy αυτόματα σε κάθε push στο `main`, από τον φάκελο `www/`). Το site θα είναι διαθέσιμο στο `https://<you>.github.io/pendulum-hop/`.

## 2) Firebase project + leaderboard

1. [Firebase console](https://console.firebase.google.com/) → **Add project** → όνομα π.χ. `pendulum-hop-xxxxx`.
2. **Build → Realtime Database → Create Database** (region europe-west1, **test mode** για αρχή).
3. **Project settings → General → Your apps → Add app → Web** — ανέγραψε το `firebaseConfig`.
4. Βάλε τα κλειδιά στο `www/js/config.js` στο πεδίο `FIREBASE` (ιδίως `apiKey`, `databaseURL`, `projectId`, `appId`).
5. Κανόνες ασφαλείας για δημόσιο leaderboard (RTDB → Rules):

```json
{
  "rules": {
    "scores": {
      ".read": true,
      ".write": true,
      ".indexOn": "score",
      "$id": {
        ".validate": "newData.hasChildren(['name','score','meters']) && newData.child('name').val().length <= 12 && newData.child('score').val() >= 0 && newData.child('score').val() < 1e9"
      }
    }
  }
}
```

Χωρίς keys το game δουλεύει κανονικά με τοπικό Top 10 (localStorage).

## 3) Android / iOS με Capacitor

```bash
npm install
npx cap add android
npx cap add ios        # θέλει Xcode + CocoaPods σε Mac
npx cap sync           # αντιγράφει το www/ στα native projects — τρέξ' το μετά από ΚΑΘΕ αλλαγή
npx cap open android   # ή: npx cap open ios
```

Τρέξιμο σε συσκευή: άνοιξε το project στο Android Studio / Xcode και κάνε run, ή στο κινητό από το ίδιο WiFi στο `http://<mac-ip>:8080` (με `npm run dev`).

## Χειρισμός

- Ξεκινάς **κρεμασμένος** από έναν σταθερό κόμβο: **άφησε** αμέσως για την πρώτη εκτόξευση.
- Στον αέρα, **πάτα & κράτα** κοντά σε κόμβο → γαντζώνεσαι και κάνεις εκκρεμές.
- **Άφησε** → εκτοξεύεσαι με την τρέχουσα φόρα.
- Πέρνα από **δακτύλιους** για πόντους & combo (ανεβαίνουσα νότα).
- Κάθε **250 m**: διάλεξε 1 από 3 κάρτες αναβάθμισης.
- Μην μείνεις κάτω από την οθόνη!

## Δομή

```
www/
  index.html          # δομή + Firebase CDN compat SDKs + σειρά φόρτωσης scripts
  css/style.css       # 9:16 portrait, safe-area insets, zero scroll
  js/config.js        # όλες οι σταθερές + Firebase config placeholder
  js/audio.js         # Web Audio: μουσική ανά ζώνη ύψους + SFX
  js/graphics.js      # procedural vector-glow rendering, HUD, overlays
  js/physics.js       # εκκρεμές + projectile, σταθερό dt
  js/entities.js      # player, κόμβοι, δακτύλιοι, spawner, particles
  js/firebase-rank.js # Top 10 (Firebase RTDB) με localStorage fallback
  js/game.js          # main loop, input, κάμερα, milestones, states
```
