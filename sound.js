// Placeholder music. Every tune is composed and rendered here from the country, the genre and the rank,
// so the radio has something to play until real recordings are added. tune(country, genre, n) -> AudioBuffer
const SOUND = (() => {
  let ctx, out, meter, data, freq, source, startedAt = 0, offset = 0, buffer = null, playing = false, level = .8, onEnd = null;
  const cache = new Map();
  const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const hash = s => [...s].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261);
  const hz = m => 440 * 2 ** ((m - 69) / 12);
  const MODES = { minor: [0,2,3,5,7,8,10], hijaz: [0,1,4,5,7,8,10], harmonic: [0,2,3,5,7,8,11], lydian: [0,2,4,6,7,9,11], dorian: [0,2,3,5,7,9,10], major: [0,2,4,5,7,9,11] };
  const HOME = {
    argentina: { modes: ["harmonic","minor","major"], local: "tango" }, greece: { modes: ["harmonic","hijaz","dorian"], local: "rebetiko" },
    israel: { modes: ["hijaz","minor","dorian"], local: "oud" }, poland: { modes: ["minor","lydian","dorian"], local: "mazurka" }
  };
  const PROG = [[0,5,2,6],[0,3,5,4],[0,6,5,4],[0,2,3,4],[0,5,3,4]];

  async function tune(country, genre, n) {
    const id = [country, genre, n].join("-"); if (cache.has(id)) return cache.get(id);
    const r = rng(hash(id)), pick = a => a[r() * a.length | 0], home = HOME[country], style = genre === "local" ? home.local : genre;
    const beats = style === "mazurka" ? 3 : 4;
    const bpm = { rock: 116, pop: 98, electronic: 108, "house-trance": 127, tango: 122, rebetiko: 92, oud: 96, mazurka: 152 }[style] + (r() * 12 - 5 | 0);
    const mode = MODES[style === "oud" ? "hijaz" : style === "tango" ? "harmonic" : style === "mazurka" ? pick(["lydian","minor"]) : style === "rebetiko" ? pick(["harmonic","hijaz"]) : pick(home.modes)];
    const root = 45 + (r() * 10 | 0), s16 = 60 / bpm / 4, perBar = beats * 4, bars = Math.max(12, Math.round(38 / (s16 * perBar) / 4) * 4);
    // Written two bars at a time, each piece in its own small context, then joined: one big context takes many seconds.
    const SR = 44100, PIECE = 2, TAIL = 2.6, barLen = perBar * s16, total = Math.ceil((bars * barLen + TAIL) * SR), pieces = [];
    const blank = (ch, n) => new AudioBuffer({ numberOfChannels: ch, length: n, sampleRate: SR });
    let C, main, pump, wet, kit;
    const deg = d => root + 12 * Math.floor(d / 7) + mode[((d % 7) + 7) % 7], prog = pick(PROG);

    const ir = blank(2, SR * 2.2);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0; for (let i = 0; i < d.length; i++) { lp += (r() * 2 - 1 - lp) * .35; d[i] = lp * (1 - i / d.length) ** 3.2; } }
    const noise = blank(1, SR); { const d = noise.getChannelData(0); for (let i = 0; i < SR; i++) d[i] = r() * 2 - 1; }
    const open = () => {
      C = new OfflineAudioContext(2, Math.ceil((PIECE * barLen + TAIL) * SR), SR); main = C.createGain(); main.connect(C.destination); pump = C.createGain(); pump.connect(main);
      wet = C.createConvolver(); wet.buffer = ir; const wg = C.createGain(); wg.gain.value = .5; wet.connect(wg).connect(main); kit = bus(.9, 0, .06);
    };
    const bus = (gain, pan = 0, send = .2, to = main) => { const g = C.createGain(), p = C.createStereoPanner(), w = C.createGain(); g.gain.value = gain; p.pan.value = pan; w.gain.value = send; g.connect(p); p.connect(to); p.connect(w).connect(wet); return g; };
    const env = (t, a, peak, len, rel) => { const g = C.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.setTargetAtTime(peak * .7, t + a, len * .5 + .02); g.gain.setTargetAtTime(0, t + len, rel / 3); return g; };
    const synth = (to, t, m, len, o = {}) => {
      const g = env(t, o.a ?? .008, o.v ?? .5, len, o.rel ?? .12), f = C.createBiquadFilter(); f.type = "lowpass"; f.Q.value = o.q ?? .8;
      f.frequency.setValueAtTime(o.f0 ?? 4000, t); f.frequency.exponentialRampToValueAtTime(o.f1 ?? o.f0 ?? 4000, t + (o.ft ?? len)); f.connect(g).connect(to);
      for (const c of o.det ?? [0]) { const w = C.createOscillator(); w.type = o.type ?? "sawtooth"; w.frequency.value = hz(m); w.detune.value = c;
        if (o.vib) { const l = C.createOscillator(), a = C.createGain(); l.frequency.value = 5.4; a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(o.vib, t + len * .7 + .05); l.connect(a).connect(w.detune); l.start(t); l.stop(t + len + 1); }
        if (o.slide) { w.detune.setValueAtTime(c + o.slide, t); w.detune.linearRampToValueAtTime(c, t + .07); }
        w.connect(f); w.start(t); w.stop(t + len + (o.rel ?? .12) * 2 + .05); }
    };
    const strings = new Map();
    const pluck = (to, t, m, v = .6, bright = .5, damp = .996) => {
      const k = m + "/" + bright + "/" + damp;
      if (!strings.has(k)) { const N = SR * 1.6 | 0, b = blank(1, N), d = b.getChannelData(0), P = SR / hz(m), L = Math.floor(P - .5), fr = P - .5 - L, q = new Float32Array(L + 2); let lp = 0;
        for (let i = 0; i < q.length; i++) { lp += (r() * 2 - 1 - lp) * bright; q[i] = lp; }
        let w = 0, pv = 0; const Q = q.length;
        for (let i = 0; i < N; i++) { const a = q[(w - L + Q) % Q], b2 = q[(w - L - 1 + 2 * Q) % Q], x = a * (1 - fr) + b2 * fr, y = (x + pv) * .5 * damp; pv = x; d[i] = y * Math.min(1, (N - i) / 4000); q[w] = y; w = (w + 1) % Q; }
        let pk = 0; for (const x of d) pk = Math.max(pk, Math.abs(x)); for (let i = 0; i < N; i++) d[i] /= pk || 1; strings.set(k, b); }
      const s = C.createBufferSource(), g = C.createGain(); s.buffer = strings.get(k); g.gain.value = v; s.connect(g).connect(to); s.start(t);
    };
    const hit = (to, t, type, freq, q, len, v) => { const s = C.createBufferSource(), f = C.createBiquadFilter(), g = C.createGain(); s.buffer = noise; f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + len); s.connect(f).connect(g).connect(to); s.start(t, r() * .5, len + .05); };
    const drum = (to, t, f0, f1, drop, len, v) => { const o = C.createOscillator(), g = C.createGain(); o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + drop); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + len); o.connect(g).connect(to); o.start(t); o.stop(t + len + .05); };
    const kick = (t, v = .9) => drum(kit, t, 150, 47, .07, .3, v), snare = (t, v = .5) => { hit(kit, t, "bandpass", 1900, .6, .16, v); drum(kit, t, 230, 170, .03, .1, v * .6); }, hat = (t, v = .16, len = .04) => hit(kit, t, "highpass", 8200, .7, len, v);

    // a two-bar idea, answered and repeated: A A' B A'
    const cells = beats === 3 ? [[0,3,4,8],[0,4,6,8],[0,2,4,8,10]] : [[0,3,6,8,12],[0,4,6,10,12],[0,2,4,8,11,14],[0,6,8,10]];
    const idea = () => { const c = pick(cells); let d = pick([0,2,4]); return c.map((p, i) => { if (i) d = Math.max(-2, Math.min(8, d + pick([-2,-1,-1,1,1,2]))); return [p, d, (c[i + 1] ?? perBar) - p]; }); };
    const A = [idea(), idea()], B = [idea(), idea()], A2 = [A[0], A[1].map((x, i, a) => i === a.length - 1 ? [x[0], 0, x[2]] : x)];
    const form = [A, A2, B, A2];

    for (let b = 0; b < bars; b++) {
      if (b % PIECE === 0) { if (b) pieces.push(C.startRendering()); open(); }
      const T0 = (b % PIECE) * barLen, at = p => T0 + p * s16, ch = prog[(b >> (beats === 3 ? 1 : 0)) % 4], tri = [0, 2, 4].map(x => deg(ch + x));
      const intro = b < 2, part = b / bars, thin = part > .48 && part < .6, last = b === bars - 1;
      const lead = !intro && !last ? form[(b >> 1) % 4][b % 2].map(([p, d, l]) => [at(p), deg(d + 7 + (p % 4 ? 0 : 0)), l * s16]) : [];
      const all = p => Array.from({ length: perBar / p }, (_, i) => i * p);
      if (last) { tri.forEach((m, i) => style === "house-trance" || style === "electronic" ? synth(bus(.25, 0, .5), T0, m + 12, 1.2, { f0: 1800, f1: 300, rel: 1 }) : pluck(bus(.5, 0, .5), T0 + i * .03, deg([0, 4, 7][i]) + 12, .7, .6, .998)); continue; }
      if (style === "rock") {
        const gl = bus(.16, -.55, .1), gr = bus(.16, .55, .1), bs = bus(.55), ld = bus(.2, .1, .35);
        for (const p of all(2)) { const v = p % 8 ? .42 : .6; for (const [g, d] of [[gl, -7], [gr, 8]]) for (const iv of [0, 7, 12]) synth(g, at(p), deg(ch) + iv, s16 * (intro ? 1.1 : 1.8), { v, det: [d, d + 4], f0: intro ? 900 : 2600, f1: intro ? 500 : 1500, q: 1.6 }); if (!intro) synth(bs, at(p), deg(ch) - 12, s16 * 1.7, { type: "triangle", f0: 900, v: .7 }); }
        if (!intro && !thin) { [0, 7, 10].forEach(p => kick(at(p))); [4, 12].forEach(p => snare(at(p), .7)); all(2).forEach(p => hat(at(p), p % 4 ? .12 : .2, .06)); } else all(4).forEach(p => hat(at(p), .14));
        lead.forEach(([t, m, l]) => synth(ld, t, m, l * .9, { det: [-5, 5], f0: 3400, vib: 16, v: .55, rel: .2 }));
      } else if (style === "pop") {
        const ep = bus(.2, -.2, .3), bs = bus(.5), bl = bus(.26, .25, .5);
        [0, 6, 10].forEach(p => tri.forEach(m => synth(ep, at(p), m + 12, s16 * 3.4, { type: "triangle", v: .6, f0: 2600, f1: 700, rel: .4 })));
        if (!intro) { [0, 6, 8, 14].forEach(p => synth(bs, at(p), deg(ch) - 12, s16 * 1.8, { type: "triangle", f0: 700, v: .7 })); }
        if (!intro && !thin) { [0, 8, 10].forEach(p => kick(at(p), .7)); [4, 12].forEach(p => hit(kit, at(p), "bandpass", 1500, .8, .13, .55)); all(2).forEach(p => hat(at(p + (p % 4 ? .18 : 0)), p % 4 ? .13 : .07)); }
        lead.forEach(([t, m, l]) => { synth(bl, t, m + 12, l * .6, { type: "sine", v: .6, rel: .5 }); synth(bl, t, m + 24, .05, { type: "sine", v: .16, rel: .3 }); });
      } else if (style === "electronic") {
        const pad = bus(.10, 0, .6, pump), arp = bus(.17, .35, .45), bs = bus(.5, 0, 0, pump), bp = bus(.2, -.35, .6);
        tri.forEach(m => synth(pad, T0, m + 12, perBar * s16 * .96, { a: .25, det: [-9, 7], f0: 500 + part * 900, f1: 1100 + part * 900, rel: .5 }));
        all(1).forEach(p => { if (r() < (thin ? .4 : .75)) synth(arp, at(p), tri[(p * 5 + b) % 3] + 12 + 12 * (p % 4 === 3), s16 * .5, { type: "square", v: .4, f0: 900 + 1800 * part, f1: 300, rel: .08 }); });
        if (!intro) [0, 3, 10].forEach(p => synth(bs, at(p), deg(ch) - 12, s16 * 2.4, { type: "sine", v: .9, rel: .1 }));
        if (!intro && !thin) { [0, 3, 10].forEach(p => kick(at(p), .8)); [4, 12].forEach(p => hit(kit, at(p), "bandpass", 2600, 1.6, .09, .7)); all(1).forEach(p => r() < .6 && hat(at(p), .05 + r() * .1, .025)); }
        lead.filter((_, i) => i % 2 === 0).forEach(([t, m]) => synth(bp, t, m + 12, .1, { type: "sine", v: .7, rel: .7 }));
      } else if (style === "house-trance") {
        const st = bus(.11, 0, .4, pump), bs = bus(.36, 0, 0, pump), ld = bus(.13, 0, .5, pump);
        if (!thin) all(4).forEach(p => { kick(at(p), 1); pump.gain.setValueAtTime(.25, at(p)); pump.gain.linearRampToValueAtTime(1, at(p + 3.2)); });
        if (b > 1) [2, 6, 10, 14].forEach(p => hat(at(p), .26, .09)); if (b > 3 && !thin) { all(1).forEach(p => hat(at(p), .06)); [4, 12].forEach(p => hit(kit, at(p), "bandpass", 1500, .9, .14, .5)); }
        const open = thin ? 600 + 5200 * (part - .48) / .12 : 1300 + 1900 * part;
        if (!intro) all(1).forEach(p => p % 4 && synth(bs, at(p), deg(ch) - 12, s16 * .7, { f0: 420, f1: 180, v: .7, rel: .04 }));
        [0, 3, 6, 10, 13].forEach(p => tri.forEach(m => synth(st, at(p), m + 12, s16 * 1.2, { det: [-12, 0, 12], f0: open, f1: open * .35, v: .5, rel: .12 })));
        if (part > .3) lead.forEach(([t, m, l]) => synth(ld, t, m + 12, l * .7, { det: [-14, -5, 5, 14], f0: open * 1.6, v: .5, rel: .2 }));
      } else if (style === "tango") {
        const bd = bus(.17, .25, .3), bs = bus(.75, -.1, .1), vl = bus(.13, -.4, .5), gt = bus(.3, -.3, .25);
        (b % 4 === 3 ? [0, 4, 8, 12] : [0, 6, 8, 12]).forEach((p, i) => { pluck(bs, at(p), deg(i === 2 ? ch + 4 : ch) - 12, i ? .6 : .85, .35, .993); if (!intro) tri.forEach(m => synth(bd, at(p), m + 12, s16 * (i ? .9 : 1.6), { type: "square", det: [-6, 6], f0: 1700, f1: 900, v: i ? .4 : .62, rel: .05 })); });
        if (thin || intro) all(2).forEach((p, i) => pluck(gt, at(p), tri[[0, 1, 2, 1][i % 4]] + 12, .5, .5));
        lead.forEach(([t, m, l], i) => synth(b / bars > .6 ? vl : bd, t, m + (b / bars > .6 ? 12 : 0), l * .85, { type: "sawtooth", det: [-5, 6], a: .03, f0: 2400, v: .9, vib: 14, rel: .1, slide: i ? 0 : -90 }));
      } else if (style === "mazurka") {
        const fd = bus(.17, .15, .35), ac = bus(.10, -.3, .25), bs = bus(.6, 0, .1);
        pluck(bs, at(0), deg(ch) - 12, .85, .35, .992); [4, 8].forEach((p, i) => tri.forEach(m => synth(ac, at(p), m + 12, s16 * 1.8, { type: "square", det: [-8, 8], f0: 1800, v: (b % 2 ? i : !i) ? .85 : .5, rel: .06 })));
        if (!intro) { kick(at(0), .4); hit(kit, at(b % 2 ? 8 : 4), "bandpass", 900, 1, .08, .4); }
        lead.forEach(([t, m, l]) => synth(fd, t, m + 12, l * .88, { a: .02, det: [-4, 4], f0: 3000, v: .9, vib: 18, rel: .08, slide: -60 }));
      } else {
        // plucked strings over a hand drum: oud in Israel, bouzouki in Greece
        const oud = style === "oud", st = bus(oud ? .42 : .34, -.12, .3), lo = bus(.5, .15, .15), dr = bus(.75, .1, .12);
        (oud ? [[0, 1], [3, 0], [6, 0], [8, 1], [12, 0]] : [[0, 1], [4, 0], [6, 0], [8, 1], [12, 0], [14, 0]]).forEach(([p, low]) => { if (intro && b === 0) return; low ? drum(dr, at(p), 170, 88, .05, .28, .8) : hit(dr, at(p), "bandpass", 2300, 2.4, .05, .6); });
        (oud ? [0, 8] : [0, 4, 8, 12]).forEach((p, i) => { pluck(lo, at(p), deg(ch) - (oud ? 0 : 12 * (i % 2 ? 0 : 1)), .7, .3, .995); if (!oud && i % 2) tri.forEach(m => pluck(lo, at(p), m + 12, .28, .6, .99)); });
        lead.forEach(([t, m, l]) => { const n = oud ? (l > s16 * 3 ? 2 : 1) : Math.max(1, Math.round(l / (s16 * .5))); for (let i = 0; i < n; i++) { pluck(st, t + l * i / n, m + (oud ? 0 : 12), i ? .42 : .8, oud ? .35 : .8, oud ? .995 : .993); if (!oud) pluck(st, t + l * i / n + .004, m, .3, .8, .993); } });
        if (intro) all(2).forEach((p, i) => pluck(st, at(p), deg([0, 4, 7, 4, 1, 4, 7, 4][i % 8]) + (oud ? 0 : 12), .5, .5));
      }
    }
    pieces.push(C.startRendering());
    const joined = blank(2, total);
    (await Promise.all(pieces)).forEach((p, k) => { const at = Math.round(k * PIECE * barLen * SR); for (let c = 0; c < 2; c++) { const d = joined.getChannelData(c), s = p.getChannelData(c), n = Math.min(s.length, total - at); for (let i = 0; i < n; i++) d[at + i] += s[i]; } });
    const F = new OfflineAudioContext(2, total, SR), comp = F.createDynamicsCompressor(), whole = F.createBufferSource(); comp.threshold.value = -16; comp.ratio.value = 3; whole.buffer = joined; whole.connect(comp).connect(F.destination); whole.start();
    const buf = await F.startRendering();
    // same loudness for every tune
    let sum = 0, peak = 0; for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c); for (let i = 0; i < d.length; i++) { sum += d[i] * d[i]; const a = Math.abs(d[i]); if (a > peak) peak = a; } }
    const g = .135 / Math.sqrt(sum / buf.length / 2 || 1);
    for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = .95 * Math.tanh(d[i] * g); }
    buf.info = { bpm, bars, style, rms: Math.sqrt(sum / buf.length / 2) * g, peak: peak * g };
    if (cache.size > 5) cache.delete(cache.keys().next().value); cache.set(id, buf); return buf;
  }

  const wake = () => {
    if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)(); out = ctx.createGain(); out.gain.value = level; meter = ctx.createAnalyser(); meter.fftSize = 2048; meter.smoothingTimeConstant = .78; data = new Uint8Array(2048); freq = new Uint8Array(1024); out.connect(meter).connect(ctx.destination); }
    if (ctx.state !== "running") ctx.resume();
  };
  const halt = () => { if (source) { source.onended = null; try { source.stop(); } catch {} source = null; } };
  // the sound of turning the dial between stations
  const tuning = () => {
    wake(); const t = ctx.currentTime, L = .75, b = ctx.createBuffer(1, ctx.sampleRate * L, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (.5 + .5 * Math.sin(i / 900 + Math.sin(i / 5000) * 4));
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), o = ctx.createOscillator(), og = ctx.createGain();
    s.buffer = b; f.type = "bandpass"; f.Q.value = 1.4; f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(3200, t + L * .6); f.frequency.exponentialRampToValueAtTime(1200, t + L);
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.16, t + .05); g.gain.linearRampToValueAtTime(0, t + L);
    o.frequency.setValueAtTime(1900, t); o.frequency.exponentialRampToValueAtTime(260, t + L * .7); og.gain.setValueAtTime(.022, t); og.gain.linearRampToValueAtTime(0, t + L * .75);
    s.connect(f).connect(g).connect(out); o.connect(og).connect(out); s.start(t); o.start(t); o.stop(t + L);
  };
  const api = {
    // n bars from low to high, 0..1, for the ring
    bands(into) {
      const n = into.length; if (!playing || !meter) { into.fill(0); return into; }
      meter.getByteFrequencyData(freq); const loud = Math.max(.2, level);
      for (let i = 0; i < n; i++) { const a = 2 * 2 ** (i / n * 8), b = 2 * 2 ** ((i + 1) / n * 8); let m = 0; for (let k = a | 0; k <= b && k < 700; k++) m = Math.max(m, freq[k]); into[i] = Math.min(1, Math.max(0, (m / 255 - .22) * 1.25) * (.75 + .5 * i / n) / loud ** .25); }
      return into;
    },
    // the shape of the loaded tune, n values 0..1
    shape(n) { if (!buffer) return null; const d = buffer.getChannelData(0), W = d.length / n, o = []; let top = .001; for (let i = 0; i < n; i++) { let s = 0, c = 0; for (let k = i * W | 0; k < (i + 1) * W; k += 23) { s += d[k] * d[k]; c++; } o.push(Math.sqrt(s / c)); top = Math.max(top, o[i]); } return o.map(v => v / top); },
    tune, wake, tuning,
    load(b) { halt(); buffer = b; offset = 0; playing = false; },
    play() { if (!buffer || playing) return; wake(); source = ctx.createBufferSource(); source.buffer = buffer; source.connect(out); source.onended = () => { source = null; playing = false; offset = 0; if (onEnd) onEnd(); }; source.start(0, offset); startedAt = ctx.currentTime - offset; playing = true; },
    pause() { if (!playing) return; offset = ctx.currentTime - startedAt; halt(); playing = false; },
    seek(t) { if (!buffer) return; const go = playing; halt(); playing = false; offset = Math.max(0, Math.min(buffer.duration - .05, t)); if (go) api.play(); },
    stop() { halt(); playing = false; offset = 0; buffer = null; },
    get time() { return playing ? ctx.currentTime - startedAt : offset; }, get length() { return buffer ? buffer.duration : 0; }, get playing() { return playing; },
    set volume(v) { level = v * v; if (out) out.gain.setTargetAtTime(level, ctx.currentTime, .02); }, set ended(f) { onEnd = f; },
    level() { if (!playing || !meter) return 0; meter.getByteTimeDomainData(data); let s = 0; for (const x of data) s += ((x - 128) / 128) ** 2; return Math.min(1, Math.sqrt(s / data.length) * 4.2 / Math.max(.15, level)); }
  };
  return api;
})();
