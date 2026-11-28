/* ============================================================
   Pendulum Hop — audio.js
   Web Audio API: generative μουσική (lookahead scheduler, αλλάζει
   ανά ζώνη ύψους) + procedural SFX. Ξεκλειδώνει στο 1ο tap.
   ============================================================ */
window.AudioSys = (function () {
  const C = CONFIG;
  let ctx = null;
  let master, musicBus, sfxBus, arpSend, delayNode, delayFb;
  let noiseBuf = null;
  let muted = false;
  try { muted = localStorage.getItem("ph_mute") === "1"; } catch (e) {}

  // 5 "τραγούδια» — κάθε ζώνη ύψους παίζει άλλο (min(zone, len-1))
  // chords = ημιτόνια πάνω από το root, 4 συγχορδίες (1 ανά μέτρο)
  const SONGS = [
    { bpm: 82,  root: 220.00, chords: [[0, 3, 7, 10], [8, 12, 15, 19], [5, 8, 12, 15], [3, 7, 10, 14]] },  // A minor, ήρεμο
    { bpm: 96,  root: 196.00, chords: [[0, 4, 7, 11], [9, 12, 16, 19], [5, 9, 12, 16], [7, 11, 14, 17]] },  // G major
    { bpm: 108, root: 261.63, chords: [[0, 3, 7, 10], [10, 14, 17, 22], [8, 12, 15, 19], [5, 8, 12, 17]] }, // C minor
    { bpm: 120, root: 174.61, chords: [[0, 4, 7, 12], [5, 9, 12, 16], [10, 14, 17, 21], [7, 11, 14, 19]] }, // F major
    { bpm: 132, root: 146.83, chords: [[0, 3, 7, 10], [0, 3, 7, 14], [5, 8, 12, 15], [3, 7, 10, 15]] }   // D minor, κορύφωση
  ];

  let songIdx = 0;
  let playing = false;
  let step = 0;
  let nextT = 0;
  let schedTimer = null;

  function freq(root, semi) { return root * Math.pow(2, semi / 12); }

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 1;
      master.connect(ctx.destination);

      musicBus = ctx.createGain(); musicBus.gain.value = 0.5; musicBus.connect(master);
      sfxBus = ctx.createGain(); sfxBus.gain.value = 0.9; sfxBus.connect(master);

      // feedback delay για το arp ("space" αίσθηση)
      delayNode = ctx.createDelay(1.0); delayNode.delayTime.value = 0.27;
      delayFb = ctx.createGain(); delayFb.gain.value = 0.34;
      const delayWet = ctx.createGain(); delayWet.gain.value = 0.3;
      arpSend = ctx.createGain(); arpSend.gain.value = 1;
      arpSend.connect(delayNode); delayNode.connect(delayFb); delayFb.connect(delayNode);
      delayNode.connect(delayWet); delayWet.connect(musicBus);

      // noise buffer για hats / whoosh
      const len = ctx.sampleRate * 1;
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      return true;
    } catch (e) { ctx = null; return false; }
  }

  function unlock() {
    if (!ensure()) return;
    if (ctx.state === "suspended") ctx.resume();
  }

  function toggleMute() {
    muted = !muted;
    try { localStorage.setItem("ph_mute", muted ? "1" : "0"); } catch (e) {}
    if (master) master.gain.value = muted ? 0 : 1;
    return muted;
  }
  function isMuted() { return muted; }

  // ---------- envelopes / instruments ----------
  function env(g, t, a, d, peak) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }
  function osc(type, f, t, dur, peak, dest, detune) {
    const o = ctx.createOscillator(); o.type = type; o.frequency.value = f;
    if (detune) o.detune.value = detune;
    const g = ctx.createGain(); env(g, t, 0.008, dur, peak);
    o.connect(g); g.connect(dest);
    o.start(t); o.stop(t + dur + 0.1);
    return o;
  }
  function pad(chord, t, dur) {
    const song = SONGS[songIdx];
    chord.forEach(function (semi) {
      const f = freq(song.root, semi - 12);
      [-7, 7].forEach(function (det) {
        const o = ctx.createOscillator(); o.type = "sawtooth";
        o.frequency.value = f; o.detune.value = det;
        const flt = ctx.createBiquadFilter(); flt.type = "lowpass"; flt.frequency.value = 850;
        const g = ctx.createGain(); env(g, t, 0.5, dur, 0.045);
        o.connect(flt); flt.connect(g); g.connect(musicBus);
        o.start(t); o.stop(t + dur + 0.6);
      });
    });
  }
  function bass(f, t) { osc("sine", f, t, 0.3, 0.20, musicBus); }
  function arp(semi, t) {
    const song = SONGS[songIdx];
    const f = freq(song.root, semi + 12);
    const o = ctx.createOscillator(); o.type = "triangle"; o.frequency.value = f;
    const g = ctx.createGain(); env(g, t, 0.005, 0.24, 0.10);
    o.connect(g); g.connect(arpSend); g.connect(musicBus);
    o.start(t); o.stop(t + 0.35);
  }
  function hat(t) {
    const src = ctx.createBufferSource(); src.buffer = noiseBuf;
    const hp = ctx.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 7000;
    const g = ctx.createGain(); env(g, t, 0.002, 0.04, 0.05);
    src.connect(hp); hp.connect(g); g.connect(musicBus);
    src.start(t); src.stop(t + 0.08);
  }
  function kick(t) {
    const o = ctx.createOscillator(); o.type = "sine";
    o.frequency.setValueAtTime(130, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    const g = ctx.createGain(); env(g, t, 0.004, 0.18, 0.4);
    o.connect(g); g.connect(musicBus);
    o.start(t); o.stop(t + 0.25);
  }

  // ---------- scheduler ----------
  function scheduleStep(s, t) {
    const song = SONGS[songIdx];
    const bar = Math.floor(s / 16) % 4;
    const chord = song.chords[bar];
    const barDur = 60 / song.bpm * 4;
    if (s % 16 === 0) pad(chord, t, barDur);
    if (s % 8 === 0) bass(freq(song.root / 2, chord[0]), t);
    const density = song.bpm >= 120 ? 1 : 2; // πιο πυκνό arp στα γρήγορα
    if (s % density === 0) arp(chord[(s * 5 + bar * 2) % chord.length] + 12, t);
    if (s % 4 === 2) hat(t);
    if (s % 16 === 0 || s % 16 === 10) kick(t);
  }
  function schedule() {
    if (!ctx || !playing) return;
    const stepDur = 60 / SONGS[songIdx].bpm / 4;
    while (nextT < ctx.currentTime + 0.18) {
      scheduleStep(step, nextT);
      nextT += stepDur;
      step = (step + 1) % 64;
    }
  }
  function startMusic(zoneIdx) {
    if (!ensure()) return;
    unlock();
    songIdx = Math.max(0, Math.min(zoneIdx, SONGS.length - 1));
    if (!playing) {
      playing = true; step = 0; nextT = ctx.currentTime + 0.06;
      schedTimer = setInterval(schedule, 25);
    }
  }
  function setSong(zoneIdx) { // ομαλή εναλλαγή ζώνης
    const ni = Math.max(0, Math.min(zoneIdx, SONGS.length - 1));
    if (ni !== songIdx) { songIdx = ni; step = 0; if (ctx) nextT = ctx.currentTime + 0.05; }
  }
  function stopMusic() {
    playing = false;
    if (schedTimer) { clearInterval(schedTimer); schedTimer = null; }
  }

  // ---------- SFX ----------
  function now() { return ctx ? ctx.currentTime : 0; }
  function sfx(fn) { if (!ctx) return; try { fn(now()); } catch (e) {} }

  function hook() { // πιάσιμο κόμβου
    sfx(function (t) {
      osc("square", 480, t, 0.07, 0.12, sfxBus);
      osc("square", 720, t + 0.05, 0.09, 0.12, sfxBus);
    });
  }
  let lastTick = 0;
  function tick(level) { // tension tick στο εκκρεμές (rate-limited)
    if (!ctx) return;
    const t = ctx.currentTime;
    if (t - lastTick < 0.09) return;
    lastTick = t;
    sfx(function (tt) {
      const o = ctx.createOscillator(); o.type = "sine";
      o.frequency.value = 900 + 500 * Math.min(1, level);
      const g = ctx.createGain(); env(g, tt, 0.002, 0.05, 0.06 + 0.06 * level);
      o.connect(g); g.connect(sfxBus); o.start(tt); o.stop(tt + 0.08);
    });
  }
  function release(power) { // εκτόξευση
    sfx(function (t) {
      const p = Math.min(1, power);
      const o = ctx.createOscillator(); o.type = "sawtooth";
      o.frequency.setValueAtTime(220, t);
      o.frequency.exponentialRampToValueAtTime(660 + 500 * p, t + 0.16);
      const g = ctx.createGain(); env(g, t, 0.01, 0.22, 0.16 + 0.14 * p);
      o.connect(g); g.connect(sfxBus); o.start(t); o.stop(t + 0.3);
      // whoosh
      const src = ctx.createBufferSource(); src.buffer = noiseBuf;
      const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.Q.value = 1.2;
      bp.frequency.setValueAtTime(400, t);
      bp.frequency.exponentialRampToValueAtTime(3200, t + 0.2);
      const ng = ctx.createGain(); env(ng, t, 0.01, 0.24, 0.12 + 0.12 * p);
      src.connect(bp); bp.connect(ng); ng.connect(sfxBus);
      src.start(t); src.stop(t + 0.3);
    });
  }
  function ring(combo) { // πέρασμα από δακτύλιο — ανεβαίνουσα νότα με το combo
    sfx(function (t) {
      const f = 440 * Math.pow(2, Math.min(combo, 12) * 2 / 12);
      osc("triangle", f, t, 0.18, 0.20, sfxBus);
      osc("sine", f * 2, t + 0.04, 0.22, 0.12, sfxBus);
      osc("sine", f * 3, t + 0.08, 0.18, 0.06, sfxBus);
    });
  }
  function star() {
    sfx(function (t) {
      osc("sine", 880, t, 0.12, 0.16, sfxBus);
      osc("sine", 1320, t + 0.06, 0.16, 0.14, sfxBus);
    });
  }
  function upgrade() {
    sfx(function (t) {
      [523, 659, 784, 1046].forEach(function (f, i) {
        osc("triangle", f, t + i * 0.06, 0.25, 0.14, sfxBus);
      });
    });
  }
  function milestone() {
    sfx(function (t) {
      [392, 523, 659].forEach(function (f, i) {
        osc("square", f, t + i * 0.09, 0.2, 0.08, sfxBus);
      });
    });
  }
  function thud() {
    sfx(function (t) { osc("sine", 120, t, 0.12, 0.18, sfxBus); });
  }
  function over() {
    sfx(function (t) {
      [440, 349, 293, 220].forEach(function (f, i) {
        osc("triangle", f, t + i * 0.16, 0.35, 0.16, sfxBus);
      });
    });
  }
  function click() { sfx(function (t) { osc("square", 660, t, 0.05, 0.08, sfxBus); }); }

  document.addEventListener("visibilitychange", function () {
    if (!ctx) return;
    if (document.hidden) ctx.suspend(); else ctx.resume();
  });

  return {
    unlock, toggleMute, isMuted,
    startMusic, setSong, stopMusic,
    hook, tick, release, ring, star, upgrade, milestone, thud, over, click
  };
})();
