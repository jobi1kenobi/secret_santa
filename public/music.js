'use strict';

// A tiny music-box synthesizer playing a medley of public-domain carols.
// Everything is generated with the Web Audio API — no audio files.

(function () {
  const SEMI = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
  const freq = (n) => {
    const m = /^([A-G]#?)(\d)$/.exec(n);
    const midi = 12 * (Number(m[2]) + 1) + SEMI[m[1]];
    return 440 * Math.pow(2, (midi - 69) / 12);
  };
  // Parse "E5:1 G5:.5 R:1" into [[note, beats], ...]
  const seq = (s) => s.trim().split(/\s+/).map((t) => { const [n, b] = t.split(':'); return [n, Number(b)]; });

  const CHORD_ROOTS = { C: ['C3', 'G3'], F: ['F2', 'C3'], G: ['G2', 'D3'], D: ['D3', 'A3'], A: ['A2', 'E3'], E: ['E3', 'B3'], Am: ['A2', 'E3'] };

  const SONGS = [
    {
      title: 'Jingle Bells', bpm: 168, beatsPerBar: 4, bells: true,
      melody: seq(`
        E5:1 E5:1 E5:2  E5:1 E5:1 E5:2  E5:1 G5:1 C5:1.5 D5:.5  E5:4
        F5:1 F5:1 F5:1.5 F5:.5  F5:1 E5:1 E5:1 E5:.5 E5:.5  E5:1 D5:1 D5:1 E5:1  D5:2 G5:2
        E5:1 E5:1 E5:2  E5:1 E5:1 E5:2  E5:1 G5:1 C5:1.5 D5:.5  E5:4
        F5:1 F5:1 F5:1 F5:1  F5:1 E5:1 E5:1 E5:.5 E5:.5  G5:1 G5:1 F5:1 D5:1  C5:4`),
      chords: 'C C C C F C D G C C C C F C G C',
    },
    {
      title: 'Deck the Halls', bpm: 132, beatsPerBar: 4,
      melody: seq(`
        G5:1.5 F5:.5 E5:1 D5:1  C5:1 D5:1 E5:1 C5:1  D5:.5 E5:.5 F5:.5 D5:.5 E5:1.5 D5:.5  C5:1 B4:1 C5:2
        G5:1.5 F5:.5 E5:1 D5:1  C5:1 D5:1 E5:1 C5:1  D5:.5 E5:.5 F5:.5 D5:.5 E5:1.5 D5:.5  C5:1 B4:1 C5:2
        D5:1.5 E5:.5 F5:1 D5:1  E5:1.5 F5:.5 G5:1 D5:1  E5:.5 F#5:.5 G5:1 A5:.5 B5:.5 C6:1  B5:1 A5:1 G5:2
        G5:1.5 F5:.5 E5:1 D5:1  C5:1 D5:1 E5:1 C5:1  A5:.5 A5:.5 A5:.5 A5:.5 G5:1.5 F5:.5  E5:1 D5:1 C5:2`),
      chords: 'C C G C C C G C G C D G C C F C',
    },
    {
      title: 'We Wish You a Merry Christmas', bpm: 150, beatsPerBar: 3, pickup: 1,
      melody: seq(`
        G4:1
        C5:1 C5:.5 D5:.5 C5:.5 B4:.5  A4:1 A4:1 A4:1  D5:1 D5:.5 E5:.5 D5:.5 C5:.5  B4:1 G4:1 G4:1
        E5:1 E5:.5 F5:.5 E5:.5 D5:.5  C5:1 A4:1 G4:.5 G4:.5  A4:1 D5:1 B4:1  C5:2 G4:1
        C5:1 C5:.5 D5:.5 C5:.5 B4:.5  A4:1 A4:1 A4:1  D5:1 D5:.5 E5:.5 D5:.5 C5:.5  B4:1 G4:1 G4:1
        E5:1 E5:.5 F5:.5 E5:.5 D5:.5  C5:1 A4:1 G4:.5 G4:.5  A4:1 D5:1 B4:1  C5:3`),
      chords: 'C F D G C F G C C F D G C F G C',
    },
  ];

  let ctx = null;
  let master = null;
  let playing = false;
  let timer = null;
  let queue = [];     // upcoming events: { t, fn }
  let songIdx = 0;
  let cursor = 0;     // audio time at which the next song starts

  function ensureCtx() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0;
    const comp = ctx.createDynamicsCompressor();
    master.connect(comp).connect(ctx.destination);
    return ctx;
  }

  // Music-box tone: bright sine partials with a quick, bell-like decay.
  function pluck(f, t, dur, vol = 0.22) {
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, t);
    out.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    out.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.6, dur * 2.2));
    out.connect(master);
    [[1, 1], [2, 0.35], [3.01, 0.12], [4.2, 0.05]].forEach(([mult, amp]) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.value = f * mult;
      g.gain.value = amp;
      o.connect(g).connect(out);
      o.start(t);
      o.stop(t + Math.max(0.7, dur * 2.3));
    });
  }

  function bass(f, t, dur) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'triangle';
    o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.13, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(master);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  let noiseBuf = null;
  function bell(t) {
    if (!noiseBuf) {
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.25, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 7000;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.07, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    src.connect(hp).connect(g).connect(master);
    src.start(t);
    src.stop(t + 0.25);
  }

  // Schedule a whole song as a list of timed events; returns its length in seconds.
  function scheduleSong(song, start) {
    const beat = 60 / song.bpm;
    let t = start;
    for (const [n, b] of song.melody) {
      if (n !== 'R') { const tt = t; const f = freq(n); queue.push({ t: tt, fn: () => pluck(f, tt, b * beat) }); }
      t += b * beat;
    }
    const total = t - start;
    const chords = song.chords.split(' ');
    const barStart = start + (song.pickup || 0) * beat;
    chords.forEach((c, i) => {
      const bt = barStart + i * song.beatsPerBar * beat;
      const [root, fifth] = CHORD_ROOTS[c];
      queue.push({ t: bt, fn: () => bass(freq(root), bt, beat * 1.8) });
      const ft = bt + 2 * beat;
      queue.push({ t: ft, fn: () => bass(freq(fifth), ft, beat * 1.4) });
      if (song.bells) {
        for (let k = 0; k < song.beatsPerBar; k++) { const tt = bt + k * beat; queue.push({ t: tt, fn: () => bell(tt) }); }
      }
    });
    queue.sort((a, b) => a.t - b.t);
    return total;
  }

  function tick() {
    if (!playing) return;
    const ahead = ctx.currentTime + 0.25;
    // Queue the next song once the current one is nearly scheduled out.
    if (queue.length === 0 || queue[queue.length - 1].t < ahead + 1) {
      if (cursor < ctx.currentTime) cursor = ctx.currentTime + 0.1;
      const song = SONGS[songIdx % SONGS.length];
      songIdx++;
      cursor += scheduleSong(song, cursor) + 60 / song.bpm * 3; // short pause between carols
    }
    while (queue.length && queue[0].t < ahead) {
      const ev = queue.shift();
      if (ev.t >= ctx.currentTime - 0.05) ev.fn();
    }
  }

  function start() {
    if (!ensureCtx()) return false;
    if (ctx.state === 'suspended') ctx.resume();
    if (!playing) {
      playing = true;
      queue = [];
      cursor = ctx.currentTime + 0.15;
      timer = setInterval(tick, 60);
      tick();
    }
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setTargetAtTime(0.8, ctx.currentTime, 0.3);
    return true;
  }

  function stop() {
    if (!ctx) return;
    playing = false;
    clearInterval(timer);
    queue = [];
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setTargetAtTime(0, ctx.currentTime, 0.1);
  }

  // Sparkly arpeggio for the big reveal.
  function sparkle() {
    if (!ctx || !playing) return; // respect mute
    const t = ctx.currentTime + 0.02;
    ['C6', 'E6', 'G6', 'C7', 'E7', 'G7'].forEach((n, i) => pluck(freq(n), t + i * 0.07, 0.4, 0.16));
  }

  // ---- Sound effects for opening a present (all synthesized) ----

  // One rip of wrapping paper: crackly noise swept through a band-pass filter.
  function rip(t, dur, f0, f1, vol) {
    const sr = ctx.sampleRate;
    const n = Math.floor(sr * dur);
    const buf = ctx.createBuffer(1, n, sr);
    const d = buf.getChannelData(0);
    let amp = 0, target = 0, grain = 0;
    for (let i = 0; i < n; i++) {
      if (--grain <= 0) {
        grain = 30 + Math.random() * 160;                    // 1–4 ms paper fibres snapping
        target = Math.random() < 0.3 ? 0.6 + Math.random() * 0.4 : Math.random() * 0.3;
      }
      amp += (target - amp) * 0.25;
      const x = i / n;
      const env = Math.min(1, x / 0.04) * (x > 0.7 ? (1 - x) / 0.3 : 1);
      d[i] = (Math.random() * 2 - 1) * amp * env;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 0.9;
    bp.frequency.setValueAtTime(f0, t);
    bp.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 500;
    const g = ctx.createGain();
    g.gain.value = vol;
    src.connect(bp).connect(hp).connect(g).connect(master);
    // a little high "zip" layered on top
    const air = ctx.createBiquadFilter();
    air.type = 'highpass';
    air.frequency.value = 6000;
    const ga = ctx.createGain();
    ga.gain.value = vol * 0.35;
    src.connect(air).connect(ga).connect(master);
    src.start(t);
  }

  // Tiny crinkles: short clicks of filtered noise (paper being crumpled).
  function crinkle(t, dur, count, vol) {
    for (let i = 0; i < count; i++) {
      const tt = t + Math.random() * dur;
      const len = 0.004 + Math.random() * 0.018;
      const buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * len), ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let k = 0; k < d.length; k++) d[k] = (Math.random() * 2 - 1) * (1 - k / d.length);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1500 + Math.random() * 5000;
      bp.Q.value = 1.5;
      const g = ctx.createGain();
      g.gain.value = vol * (0.4 + Math.random() * 0.6);
      src.connect(bp).connect(g).connect(master);
      src.start(tt);
    }
  }

  function thump(t, vol = 0.35) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(140, t);
    o.frequency.exponentialRampToValueAtTime(55, t + 0.12);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    o.connect(g).connect(master);
    o.start(t);
    o.stop(t + 0.2);
  }

  // While the present is being shaken: box rattles with a jingle inside.
  function rattle() {
    if (!ctx || !playing) return;
    const t = ctx.currentTime + 0.02;
    for (let i = 0; i < 5; i++) {
      const tt = t + i * 0.19;
      thump(tt, 0.22);
      crinkle(tt, 0.08, 3, 0.18);
      bell(tt + 0.03);
    }
  }

  // The big moment: rip, rip, riiip, crumple, ta-da!
  function tear() {
    if (!ctx || !playing) return;
    const t = ctx.currentTime + 0.02;
    rip(t, 0.16, 1400, 2600, 0.9);
    rip(t + 0.2, 0.42, 1100, 3800, 1.0);
    rip(t + 0.66, 0.22, 1800, 3000, 0.8);
    crinkle(t + 0.85, 0.55, 26, 0.35);
    const s = t + 0.95;
    ['G5', 'C6', 'E6', 'G6', 'C7', 'E7', 'G7'].forEach((n, i) => pluck(freq(n), s + i * 0.06, 0.5, 0.15));
    for (let i = 0; i < 8; i++) bell(s + i * 0.07);
  }

  window.Music = { start, stop, sparkle, shake: rattle, rattle, tear, get playing() { return playing; } };
})();
