// Things that many places need: mountains on the horizon, towns that climb a slope, castle walls from a plan, ships and boats, washing lines, strings of lights.
var SIGHTS = (() => {
  const T = THREE, TAU = Math.PI * 2, rad = Math.PI / 180, { M, BOX, ball, tube } = BODIES, { at, mean, arc, dome } = MASON, { clamp, smooth, mix, n1, dice, lights } = LAND;
  const inside = (r, x, z) => { let c = false; for (let i = 0; i < r.length; i++) { const a = r[(i || r.length) - 1], b = r[i]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  const toLine = (r, x, z, closed) => { let m = 1e9; for (let i = closed ? 0 : 1; i < r.length; i++) { const a = r[(i || r.length) - 1], b = r[i], dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)); m = Math.min(m, Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z)); } return m; };
  // walls from a plan: ring of [x, z], from y0 up by h; k shrinks the plan about its middle
  const block = (K, ring, y0, h, c, kind, k = 1) => { const [mx, mz] = mean(ring), s = new T.Shape(ring.map(([x, z]) => new T.Vector2(mx + (x - mx) * k, -(mz + (z - mz) * k)))); K.put(new T.ExtrudeGeometry(s, { depth: h, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, y0, 0), c, kind, undefined); };
  // battlements along a ring
  const teeth = (K, ring, y, c, kind, step = 3, w = 1.5, h = 1.5, k = 1) => { const [mx, mz] = mean(ring), R = ring.map(([x, z]) => [mx + (x - mx) * k, mz + (z - mz) * k]); R.forEach((a, i) => { const b = R[(i + 1) % R.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.floor(l / step); for (let j = 0; j < n; j++) { const t = (j + .5) / n; K.put(BOX, c, kind, M(mix(a[0], b[0], t), y, mix(a[1], b[1], t), .8, h, w, 0, Math.atan2(b[0] - a[0], b[1] - a[1]))); } }); };

  // mountains far away, dark against the sky, their feet in the haze: height(x, z) over a fan of bearings (degrees) and distances around [x0, z0]. o: veil 0..1 how much haze, snow the height where it begins, body the colour
  async function ridge(K, x0, z0, from, to, radii, height, o = {}) {
    const step = o.step || 1, n = Math.round((to - from) / step) + 1, m = radii.length, p = new Float32Array(n * m * 3), ix = []; let top = 1; for (let i = 0; i < n; i++) { const a = (from + i * step) * rad; for (let j = 0; j < m; j++) { const x = x0 + Math.sin(a) * radii[j], z = z0 - Math.cos(a) * radii[j], y = height(x, z), k = (i * m + j) * 3; p[k] = x; p[k + 1] = y; p[k + 2] = z; top = Math.max(top, y); if (i && j) { const q = i * m + j, b = q - m; if (Math.max(p[q * 3 + 1], p[b * 3 + 1], p[q * 3 - 2], p[b * 3 - 2]) > (o.sea === undefined ? -1e9 : o.sea)) ix.push(b - 1, b, q - 1, q - 1, b, q); } } if (K.tired()) await K.rest("mountains"); }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals();
    const k = K.add(g, K.keep(new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { ...K.U, top: { value: o.top || top }, veil: { value: o.veil === undefined ? .8 : o.veil }, snow: { value: o.snow || 1e6 }, body: { value: new T.Color(o.body || "#2b3350") } }, vertexShader: "varying vec3 w, N; void main(){ w = position; N = normal; gl_Position = projectionMatrix*viewMatrix*vec4(position, 1.); }",
      fragmentShader: `varying vec3 w, N; uniform float top, veil, snow; uniform vec3 body; ${K.LIT}
        void main(){ vec3 n = normalize(N); if (n.y < 0.) n = -n; float d = length(w - cameraPosition), b = n1(w.xz*.004)*.5 + n1(w.xz*.013)*.3 + n1(w.xz*.041)*.2, m = max(dot(normalize(n + vec3(b - .5, 0., n1(w.xz*.011 + 9.) - .5)*.5), sunDir), 0.); vec3 c = body*(.16 + .55*m)*(.6 + .8*b); float s = smoothstep(-.12, .12, (w.y - snow)/top + (n1(w.xz*.006) - .5)*.28)*smoothstep(.35, .62, n.y + (b - .5)*.3); c = mix(c, vec3(.34, .40, .56)*(.30 + 1.1*m), s);
          float k = veil*smoothstep(600., 9000., d)*(1. - .72*smoothstep(0., .75, w.y/top)); gl_FragColor = vec4(mix(c, haze, k), 1.); }` }))); k.frustumCulled = false; return k;
  }

  // houses that climb a slope. spots: [x, y, z, turn, w, h, d]; o: colours, roof ("flat", a colour for gables), lit share of windows, floor height, glass colours
  async function climb(K, spots, o = {}) {
    const r = dice(o.seed || 51), C = o.colours || ["#efe6d6", "#e8d3b0", "#dca98a", "#e7c07e", "#f3eee2", "#cf8f76", "#e2b9a0"], floor = o.floor || 3.2, sink = o.sink || 7, kind = o.kind || "matte", warm = o.glow || ["#ffb860", "#ffc97e", "#ffdba0", "#ffa94e"]; let i = 0;
    for (const [x, y, z, turn, w, h, d, c] of spots) { const p = at(K, x, z, turn, y - sink), H = h + sink, col = c || C[r(0, C.length) | 0]; p.box(col, kind, 0, 0, 0, w, H, d); if (!o.roof || o.roof === "flat") { p.box(col, kind, 0, H, -d / 2 + .12, w, .7, .24); if (r() < .4) p.box(col, kind, r(-.25, .25) * w, H, d * .15, w * .4, 2.4, d * .4); } else p.gable(o.roof, "tiles", 0, H, -d / 2 - .3, w + .8, w * (o.pitch || .24), d + .6);
      const n = Math.max(1, Math.round(w / 3)), f = Math.max(1, Math.round((h - .6) / floor)); for (let a = 0; a < n; a++) for (let b = 0; b < f; b++) { const u = (a + .5 - n / 2) * (w / n), v = sink + .9 + b * floor; if (r() < (o.lit || .5)) p.box(warm[r(0, warm.length) | 0], "glow", u, v, -d / 2 - .03, .95, 1.5, .1); else p.box("#232a33", "glass", u, v, -d / 2 - .02, .95, 1.5, .08); if (o.balcony && r() < o.balcony) p.box("#e9e2d2", kind, u, v - .25, -d / 2 - .45, 1.7, .9, .12); }
      for (const e of [-1, 1]) if (r() < .6) p.box(warm[r(0, 4) | 0], "glow", e * (w / 2 + .02), sink + .9 + (r(0, f) | 0) * floor, r(-.3, .3) * d, .08, 1.4, .9);
      if (++i % 45 === 0) await K.flush(o.mat); }
    await K.flush(o.mat);
  }

  // a ship for travellers, all lit, l metres long, its bow toward heading turn
  async function ship(K, x, z, turn, l = 230, y = 0, o = {}) {
    const p = at(K, x, z, turn, y), w = l * .13, plan = (k, a, b) => { const s = new T.Shape(); s.moveTo(-w / 2 * k, -a); s.lineTo(w / 2 * k, -a); s.lineTo(w / 2 * k, b * .62); s.quadraticCurveTo(w / 2 * k, b * .86, 0, b); s.quadraticCurveTo(-w / 2 * k, b * .86, -w / 2 * k, b * .62); return s; }, up = (s, h) => new T.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 8 }).rotateX(-Math.PI / 2), hull = o.hull || "#eef1f4";
    p(up(plan(1, l / 2, l / 2), 4), o.band || "#16294d", "paint", M(0, -1.5, 0)); p(up(plan(1, l / 2, l / 2), 9), hull, "paint", M(0, 2.5, 0)); const n = o.decks || 7; for (let i = 0; i < n; i++) { const a = l / 2 * (.96 - i * .03), b = l / 2 * (.80 - i * .055), k = i ? .97 : .99; p(up(plan(k, a, b), 2.9), i % 2 ? "#8f6a38" : "#a17c48", "glow", M(0, 11.5 + i * 3, 0)); p(up(plan(k + .035, a + .6, b + .6), .95), hull, "paint", M(0, 11.5 + i * 3, 0)); for (let q = -a + 2; q < b * .62; q += 3.4) for (const s of [-1, 1]) p.box(hull, "paint", s * w / 2 * (k + .006), 12.4 + i * 3, -q, .3, 2.1, .9); if (i % 2) await K.flush(K.mats.thing); }
    const Y = 11.5 + n * 3; p(up(plan(.9, l * .40, l * .18), .5), hull, "paint", M(0, Y, 0)); p.box(o.funnel || "#15305e", "paint", 0, Y, l * .2, 8, 11, 15); p.box("#f2c14a", "glow", 0, Y + 7, l * .2, 8.2, 1.4, 15.2); p(tube(.4, 14, .2, 8), hull, "paint", M(0, Y, -l * .12)); for (let i = 0; i <= 26; i++) { const t = i / 26, c = Math.sin(t * Math.PI), q = p.box; q("#fff0cc", "glow", 0, mix(Y + 3, Y + 13, 1 - Math.abs(t - .42) / .58), mix(-l * .46, l * .44, t), .5, .5, .5); }
    for (let i = 0; i < 12; i++) { const a = turn * rad, q = (i / 11 - .5) * l * .9; for (const s of [-1, 1]) K.bulbs.push([x + Math.sin(a) * q + Math.cos(a) * s * w * .52, y + 10, z - Math.cos(a) * q + Math.sin(a) * s * w * .52, 5, 1.4, 1.0, .55]); } await K.flush(K.mats.thing);
  }
  // small boats at their moorings: [x, z, turn, length, mast]
  async function boats(K, list, y = -.1) {
    const r = dice(91), C = ["#eef0ee", "#e9e4d6", "#2c5f94", "#b8322c", "#eef0ee", "#e0b548", "#2f7a6d"], hull = (() => { const s = new T.Shape(); s.moveTo(-.17, -.5); s.lineTo(.17, -.5); s.quadraticCurveTo(.22, .1, 0, .5); s.quadraticCurveTo(-.22, .1, -.17, -.5); return new T.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false, curveSegments: 5 }).rotateX(-Math.PI / 2); })(); let i = 0;
    for (const [x, z, turn, l, mast] of list) { const p = at(K, x, z, turn, y), c = C[r(0, C.length) | 0]; p(hull, c, "paint", M(0, 0, 0, l, l * .11, l)); p(hull, "#8a5a34", "matte", M(0, l * .112, 0, l * .86, .03, l * .86)); if (l > 6) { p.box("#f0eee8", "paint", 0, l * .11, l * .05, l * .2, l * .09, l * .32); p.box("#1b222b", "glass", 0, l * .145, -l * .112, l * .18, l * .04, .05); } if (mast) { p(tube(.06, l * 1.25, .035, 5), "#d9dbdb", "metal", M(0, l * .1, -l * .06)); p.box("#e6e3da", "matte", 0, l * .28, l * .14, .22, .22, l * .4); K.bulbs.push([x, y + l * 1.36, z, .8, 1.5, 1.35, 1.1]); } if (++i % 40 === 0) await K.flush(K.mats.thing); }
    await K.flush(K.mats.thing);
  }

  // what hangs across the narrow streets. want(e, x, z) picks the streets
  async function washing(K, want, o = {}) {
    const r = dice(o.seed || 61), C = o.colours || ["#f2efe8", "#f2efe8", "#dfe7ee", "#c9d8e6", "#e8c9b8", "#b23a34", "#35618f", "#e7c766", "#5f7f5f"], most = o.most || 240; let n = 0;
    for (const e of K.net.edges) { if (e.L < 10 || e.rank > 3 || e.gap[0] + e.gap[1] > (o.wide || 10) || e.gap[0] + e.gap[1] < 2.4) continue; for (let s = r(4, 14); s < e.L - 4; s += r(o.every || 12, (o.every || 12) * 2)) { const a = K.net.at(e, s, -e.gap[0]), b = K.net.at(e, s, e.gap[1]); if (!want(e, a.x, a.z) || n > most) continue; n++; const y = r(7.6, 13.5), l = Math.hypot(b.x - a.x, b.z - a.z), ang = Math.atan2(b.x - a.x, b.z - a.z); K.put(BOX, "#c9c9c4", "matte", M((a.x + b.x) / 2, y, (a.z + b.z) / 2, .02, .02, l, 0, ang)); for (let q = .5; q < l - .6;) { const w = r(.35, 1.2), h = r(.5, 1.15); if (r() < .85) { const t = (q + w / 2) / l; K.put(BOX, C[r(0, C.length) | 0], "matte", M(mix(a.x, b.x, t), y - h, mix(a.z, b.z, t), .03, h, w, 0, ang + r(-.06, .06))); } q += w + r(.05, .3); } } if (K.tired()) await K.flush(K.mats.thing); }
    await K.flush(K.mats.thing); return n;
  }
  // strings of warm bulbs from house to house
  async function garlands(K, want, o = {}) {
    const r = dice(o.seed || 67), step = o.every || 22, C = o.colours || ["#ffd08a"], high = o.high || 7.4; let n = 0;
    for (const e of K.net.edges) { const g = e.gap[0] + e.gap[1]; if (g > (o.wide || 26) || g < 4) continue; for (let s = step * .6; s < e.L - 3; s += step) { const a = K.net.at(e, s, -e.gap[0] + .1), b = K.net.at(e, s + r(-3, 3), e.gap[1] - .1); if (!want(e, a.x, a.z) || n > (o.most || 160)) continue; n++; const l = Math.hypot(b.x - a.x, b.z - a.z), k = Math.max(6, Math.round(l / .8)); for (let i = 0; i <= k; i++) { const t = i / k, y = high - 4 * l * .055 * t * (1 - t), x = mix(a.x, b.x, t), z = mix(a.z, b.z, t); K.put(BOX, C[i % C.length], "glow", M(x, y, z, .11, .14, .11)); if (i % 3 === 1) K.bulbs.push([x, y + .05, z, .75, ...(o.halo || [1.5, .95, .42])]); } K.put(BOX, "#17181b", "matte", M((a.x + b.x) / 2, high - l * .055 * .62, (a.z + b.z) / 2, .015, .015, l, 0, Math.atan2(b.x - a.x, b.z - a.z))); } if (K.tired()) await K.flush(K.mats.thing); }
    await K.flush(K.mats.thing); return n;
  }
  // a round tower with a wider crown
  const tower = (K, x, z, r, h, c, kind, y = 0, o = {}) => { const n = 22; K.put(tube(r * 1.1, h * .22, r, n), c, kind, M(x, y, z)); K.put(tube(r, h * .6, r, n), c, kind, M(x, y + h * .2, z)); K.put(tube(r, 1.6, r * 1.14, n), c, kind, M(x, y + h * .8, z)); K.put(tube(r * 1.14, h * .2 - 1.6, r * 1.14, n), c, kind, M(x, y + h * .8 + 1.6, z)); if (o.cap) K.put(new T.ConeGeometry(r * 1.2, o.cap, n), o.roof || "#8a5237", "tiles", M(x, y + h + o.cap / 2, z)); else { const k = Math.round(r * 1.7); for (let i = 0; i < k; i++) { const a = i / k * TAU; K.put(BOX, c, kind, M(x + Math.cos(a) * r * 1.09, y + h, z + Math.sin(a) * r * 1.09, r * .16, 1.5, TAU * r / k * .62, 0, -a)); } } };
  // trams in the middle of the named streets: two tracks, the wires on poles between them, a few trams standing on them.
  // o: body, band (the windows' strip, a dark glass that glows at night), skirt (the lower body's colour), roof, cars (sections per tram), most (how many trams), every (a pole every n pieces)
  async function tramway(K, names, o = {}) {
    const hd = (a, b) => Math.atan2(b[0] - a[0], -(b[1] - a[1])) / rad, E = K.net.edges.filter(e => names.includes(e.name)), m = K.mats.thing; let n = 0;
    for (const e of E) { for (let s = 0; s < e.L - .5; s += 6) { const a = K.net.at(e, s, 0), b = K.net.at(e, Math.min(e.L, s + 6), 0), L = Math.hypot(b.x - a.x, b.z - a.z); if (L < .3) continue; const p = at(K, (a.x + b.x) / 2, (a.z + b.z) / 2, hd([a.x, a.z], [b.x, b.z]));
        for (const q of [-2.42, -.98, .98, 2.42]) p.box("#55575c", "metal", q, 0, 0, .08, .05, L + .1); for (const q of [-1.7, 1.7]) p.box("#1e1e20", "metal", q, 6.1, 0, .03, .03, L + .1); if (n++ % (o.every || 6) === 0) { p.box("#6a6c70", "metal", 0, 0, 0, .26, 6.9, .26); p.box("#6a6c70", "metal", 0, 6.3, 0, 4.2, .14, .14); } }
      if (K.tired()) await K.rest("rails"); }
    const tram = (e, s0, side) => { for (let k = 0; k < (o.cars || 5); k++) { const a = K.net.at(e, s0 + k * 9.1, side), b = K.net.at(e, s0 + k * 9.1 + 8.7, side), L = Math.hypot(b.x - a.x, b.z - a.z), p = at(K, (a.x + b.x) / 2, (a.z + b.z) / 2, hd([a.x, a.z], [b.x, b.z])); p.box(o.body || "#cfd3d7", "paint", 0, .32, 0, 2.65, 3.05, L); if (o.skirt) p.box(o.skirt, "paint", 0, .3, 0, 2.67, .85, L + .01); p.box(o.band || "#3a3a30", "glow", 0, 1.15, 0, 2.7, 1.35, L - 1); p.box(o.roof || "#2a2d31", "metal", 0, 3.37, 0, 1.4, .4, L * .6); } };
    const long = E.filter(e => e.L > 70).sort((a, b) => b.L - a.L); for (let i = 0; i < Math.min(o.most || 2, long.length); i++) tram(long[i * 2] || long[i], 8 + i * 6, i % 2 ? -1.7 : 1.7); await K.flush(m);
  }
  return { inside, toLine, block, teeth, ridge, climb, ship, boats, washing, garlands, tower, lights, tramway };
})();
