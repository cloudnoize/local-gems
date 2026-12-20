// The round stage inside the radio: a small living scene per country, the ring of sound around it, and the tuning ring.
// makeStage(canvas) -> { show(id, color), frame(now, level, bands, dial), spots(n, dial), size }
function makeStage(canvas) {
  const T = THREE, TAU = Math.PI * 2, calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(26, 1, 1, 80), accent = new T.Color("#fff");
  scene.add(new T.HemisphereLight(0x9edbe6, 0x2b2430, 1.15));
  const sun = new T.DirectionalLight(0xffd2a0, 2.4); sun.position.set(-7, 6, 6); scene.add(sun);
  const rim = new T.DirectionalLight(0x4fd0e0, 1.1); rim.position.set(6, 3, -7); scene.add(rim);
  const glowLight = new T.PointLight(0xffffff, 14, 14, 1.6); glowLight.position.set(0, 2.6, 2.4); scene.add(glowLight);

  // ---- shared parts ---------------------------------------------------------
  let seed = 7; const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * seed / 2147483647; };
  const paint = (w, h, f) => { const c = document.createElement("canvas"); c.width = w; c.height = h; f(c.getContext("2d"), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };
  const puff = paint(128, 128, g => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, "#fff"); r.addColorStop(.25, "#ffffff90"); r.addColorStop(.6, "#ffffff1c"); r.addColorStop(1, "#fff0"); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
  const mat = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: .62, metalness: .08, ...o });
  const lamp = (color, o = {}) => new T.MeshBasicMaterial({ color, toneMapped: false, ...o });
  const add = (to, geo, m, x = 0, y = 0, z = 0) => { const k = new T.Mesh(geo, m); k.position.set(x, y, z); to.add(k); return k; };
  const box = (to, w, h, d, m, x, y, z) => add(to, new T.BoxGeometry(w, h, d), m, x, y + h / 2, z);
  const outline = (k, color, opacity = .5, angle = 30) => { k.add(new T.LineSegments(new T.EdgesGeometry(k.geometry, angle), new T.LineBasicMaterial({ color, transparent: true, opacity, toneMapped: false }))); return k; };
  const glow = (to, color, s, x, y, z, opacity = 1) => { const k = new T.Sprite(new T.SpriteMaterial({ map: puff, color, transparent: true, opacity, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false })); k.scale.setScalar(s); k.position.set(x, y, z); to.add(k); return k; };
  const windows = (cols, rows, share, tints, frame = "#0000") => paint(cols * 8, rows * 8, (g, w, h) => {
    g.fillStyle = "#000"; g.fillRect(0, 0, w, h);
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) { if (frame !== "#0000") { g.fillStyle = frame; g.fillRect(x * 8, y * 8, 8, 8); g.fillStyle = "#01080b"; g.fillRect(x * 8 + 1, y * 8 + 1, 6, 6); } if (rnd() < share) { g.globalAlpha = rnd(.45, 1); g.fillStyle = tints[rnd(0, tints.length) | 0]; g.fillRect(x * 8 + 1.5, y * 8 + 1.5, 5, 5); g.globalAlpha = 1; } }
  });
  // a tower: shape is box, round or tri; its windows brighten with the music
  const tower = (s, x, z, w, h, d, o = {}) => {
    const cols = Math.max(3, Math.round(w * (o.shape ? 22 : 9))), rows = Math.max(4, Math.round(h * 9));
    const side = mat(o.color || "#1d4a57", { metalness: .35, roughness: .32, emissive: "#fff", emissiveMap: windows(cols, rows, o.lit ?? .42, o.tints || ["#ffd79a", "#ffe9c4", "#8fe6f2"], o.frame), emissiveIntensity: .8 });
    s.lit.push(side); const cap = mat(o.cap || o.color || "#1d4a57");
    const geo = o.shape ? new T.CylinderGeometry((o.top ?? 1) * w / 2, w / 2, h, o.shape === "tri" ? 3 : 40, 1) : new T.BoxGeometry(w, h, d);
    const k = add(s.g, geo, o.shape ? [side, cap, cap] : [side, side, cap, cap, side, side], x, h / 2 + (o.y || 0), z); k.rotation.y = o.turn || 0;
    return outline(k, o.line || "#8fe0ea", o.edge ?? .38);
  };
  const person = (to, color, x, z, h = .42, skin = "#c98c62") => { const p = new T.Group(); p.position.set(x, 0, z); add(p, new T.CapsuleGeometry(h * .15, h * .42, 4, 10), mat(color), 0, h * .42, 0); add(p, new T.SphereGeometry(h * .13, 14, 10), mat(skin), 0, h * .86, 0); to.add(p); return p; };
  const palm = (to, x, z, h = 1.1) => {
    const g = new T.Group(), lean = rnd(-.14, .14), curve = new T.QuadraticBezierCurve3(new T.Vector3(), new T.Vector3(lean * .3, h * .6, 0), new T.Vector3(lean, h, 0));
    add(g, new T.TubeGeometry(curve, 8, .028, 6), mat("#8a6544")); const leaf = mat("#2f9c6a", { side: T.DoubleSide, emissive: "#0c3a2a" });
    for (let i = 0; i < 9; i++) { const q = new T.PlaneGeometry(.12, .62, 2, 6), p = q.attributes.position; for (let k = 0; k < p.count; k++) { const t = p.getY(k) / .62 + .5, wide = Math.sin(Math.PI * Math.min(1, t * .92 + .06)), u = p.getX(k); p.setXYZ(k, u * wide, .2 * Math.sin(t * 2.5) - t * t * .34 - Math.abs(u) * .5, t * .6); } q.computeVertexNormals(); const l = add(g, q, leaf, lean, h, 0); l.rotation.y = i / 9 * TAU + rnd(-.2, .2); }
    g.position.set(x, 0, z); to.add(g); return g;
  };
  const sea = (deep, shallow, glint, gx = 0) => new T.ShaderMaterial({
    uniforms: { t: clock, a: { value: new T.Color(deep) }, b: { value: new T.Color(shallow) }, c: { value: new T.Color(glint) }, gx: { value: gx } },
    vertexShader: "varying vec3 p; void main(){ p = (modelMatrix * vec4(position,1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(p,1.); }",
    fragmentShader: `varying vec3 p; uniform float t, gx; uniform vec3 a, b, c;
      float h(vec2 q){ return fract(sin(dot(q, vec2(41.3,289.1)))*43758.5); }
      float n(vec2 q){ vec2 i=floor(q), f=fract(q); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      void main(){ float w = n(p.xz*vec2(2.2,5.)+vec2(t*.25,t*.5))*.6 + n(p.xz*vec2(5.,12.)-vec2(t*.3,t*.2))*.4;
        vec3 o = mix(a, b, w*w*1.3); float path = exp(-pow((p.x-gx)*(.95 + .1*(p.z+5.)), 2.)*.7);
        o += c * smoothstep(.56,.78,w) * (path*1.5 + .10); gl_FragColor = vec4(o,1.);
        #include <colorspace_fragment>
      }`
  });
  const drift = (s, count, color, size, step, area = 4.6, top = 5) => {
    const pos = new Float32Array(count * 3), v = []; for (let i = 0; i < count; i++) { const a = rnd(0, TAU), r = Math.sqrt(rnd()) * area; pos.set([Math.cos(a) * r, rnd(0, top), Math.sin(a) * r], i * 3); v.push([rnd(.5, 1.3), rnd(0, TAU)]); }
    const geo = new T.BufferGeometry(); geo.setAttribute("position", new T.BufferAttribute(pos, 3));
    const k = new T.Points(geo, new T.PointsMaterial({ map: puff, color, size, transparent: true, opacity: .9, depthWrite: false })); s.g.add(k);
    s.move.push((t, dt) => { for (let i = 0; i < count; i++) { pos[i * 3 + 1] -= dt * step * v[i][0]; pos[i * 3] += Math.sin(t * .8 + v[i][1]) * dt * .12; if (pos[i * 3 + 1] < .02) pos[i * 3 + 1] = top; } geo.attributes.position.needsUpdate = true; });
  };
  const clock = { value: 0 }, beat = { value: 0 };

  // ---- the first four places; the others are in scenes.js --------------------------------------------------------
  const PLACES = {
    argentina(s) {
      const { g } = s, AX = 1.34, tall = a => .34 + .86 * (.5 - .5 * Math.sin(a)) ** .8; // a = PI/2 faces the viewer: the near stand is low
      add(g, new T.CircleGeometry(4.95, 80).rotateX(-Math.PI / 2), mat("#123a35"), 0, .01, 0);
      const pitch = paint(512, 320, (c, w, h) => { for (let i = 0; i < 10; i++) { c.fillStyle = i % 2 ? "#2f9f52" : "#278a47"; c.fillRect(i * w / 10, 0, w / 10 + 1, h); } c.strokeStyle = "#f4fff4"; c.lineWidth = 4; c.strokeRect(18, 18, w - 36, h - 36); c.beginPath(); c.moveTo(w / 2, 18); c.lineTo(w / 2, h - 18); c.moveTo(w / 2 + 44, h / 2); c.arc(w / 2, h / 2, 44, 0, TAU); c.stroke(); c.strokeRect(18, h / 2 - 72, 78, 144); c.strokeRect(w - 96, h / 2 - 72, 78, 144); });
      add(g, new T.PlaneGeometry(3.5, 2.15).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ map: pitch, roughness: .9, emissive: "#fff", emissiveMap: pitch, emissiveIntensity: .42 }), 0, .04, 0);
      for (const x of [-1.62, 1.62]) { const m = lamp("#fff"); box(g, .03, .26, .03, m, x, .04, -.27); box(g, .03, .26, .03, m, x, .04, .27); box(g, .03, .03, .57, m, x, .28, 0); }
      const stand = (r0, r1, y0, y1, m, from = 0, to = TAU) => { const N = 90, p = [], ix = []; for (let i = 0; i <= N; i++) { const a = from + (to - from) * i / N, k = tall(a); p.push(Math.cos(a) * r0 * AX, y0 * k, Math.sin(a) * r0, Math.cos(a) * r1 * AX, y1 * k, Math.sin(a) * r1); if (i < N) ix.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3); } const q = new T.BufferGeometry(); q.setAttribute("position", new T.Float32BufferAttribute(p, 3)); q.setIndex(ix); q.computeVertexNormals(); return add(g, q, m); };
      const concrete = mat("#2c5a66", { side: T.DoubleSide }); stand(1.5, 2.32, .06, .82, concrete); stand(2.36, 2.98, 1., 1.62, concrete); stand(2.98, 3.08, 1.62, .02, mat("#e9f3f4", { side: T.DoubleSide, emissive: "#173f4a" })); stand(2.32, 2.36, .82, 1., lamp("#7fd0f2", { side: T.DoubleSide }));
      stand(2.42, 3.2, 2.12, 2.2, mat("#f3fbff", { side: T.DoubleSide, emissive: "#3a6c7c", transparent: true, opacity: .9 }), Math.PI * 1.04, Math.PI * 1.96); stand(2.4, 2.43, 2.1, 2.14, lamp("#fff3cf", { side: T.DoubleSide }), Math.PI * 1.04, Math.PI * 1.96);
      const pos = [], col = [], ph = [], pal = ["#8fd3f5", "#f7fbff", "#5cb8ea", "#f7fbff", "#ffd24a"].map(c => new T.Color(c));
      for (let i = 0; i < 5200; i++) { const a = rnd(0, TAU), up = rnd() < .5, u = rnd(.04, .97), r = up ? 2.36 + .62 * u : 1.5 + .82 * u, y = up ? 1 + .62 * u : .06 + .76 * u, c = pal[rnd(0, 5) | 0]; pos.push(Math.cos(a) * r * AX, y * tall(a) + .035, Math.sin(a) * r); col.push(c.r, c.g, c.b); ph.push(rnd(0, TAU)); }
      const cg = new T.BufferGeometry(); cg.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); cg.setAttribute("tint", new T.Float32BufferAttribute(col, 3)); cg.setAttribute("ph", new T.Float32BufferAttribute(ph, 1));
      g.add(new T.Points(cg, new T.ShaderMaterial({ uniforms: { t: clock, beat, px }, vertexShader: "attribute vec3 tint; attribute float ph; uniform float t, beat, px; varying vec3 c; void main(){ vec3 p = position; p.y += abs(sin(t*5.2+ph)) * (.015 + beat*.15); float wave = smoothstep(.93,1.,sin(atan(p.z,p.x)*1. - t*.9)); p.y += wave*.07; c = tint*(.62 + wave*.6 + beat*.45); vec4 m = modelViewMatrix*vec4(p,1.); gl_PointSize = px*.062/-m.z; gl_Position = projectionMatrix*m; }", fragmentShader: "varying vec3 c; void main(){ if(length(gl_PointCoord-.5)>.5) discard; gl_FragColor = vec4(c,1.);\n#include <colorspace_fragment>\n}" })));
      const flag = paint(256, 160, (c, w, h) => { c.fillStyle = "#6cc3ee"; c.fillRect(0, 0, w, h); c.fillStyle = "#fff"; c.fillRect(0, h / 3, w, h / 3); c.fillStyle = "#ffc02e"; c.translate(w / 2, h / 2); for (let i = 0; i < 16; i++) { c.rotate(TAU / 16); c.beginPath(); c.moveTo(-3, 0); c.lineTo(0, 24); c.lineTo(3, 0); c.fill(); } c.beginPath(); c.arc(0, 0, 12, 0, TAU); c.fill(); });
      const fg = new T.PlaneGeometry(1.9, .78, 24, 8), rest = fg.attributes.position.array.slice(), banner = add(g, fg, new T.MeshBasicMaterial({ map: flag, side: T.DoubleSide }), 0, .98, -1.92); banner.rotation.x = -.72;
      s.move.push(t => { const p = fg.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(rest[i * 3] * 4 - t * 3) * .045 * (1 + beat.value) + Math.sin(rest[i * 3 + 1] * 6 + t * 2) * .02); p.needsUpdate = true; });
      // the Obelisco and the city behind
      const stone = mat("#f5f1e6", { emissive: "#8a6b3c", emissiveIntensity: .5 }), ob = add(g, new T.CylinderGeometry(.21, .31, 4.5, 4), stone, -2.5, 2.25, -3.55); ob.rotation.y = .6; outline(ob, "#fff3cf", .7); const tip = add(g, new T.ConeGeometry(.21, .36, 4), stone, -2.5, 4.68, -3.55); tip.rotation.y = .6; glow(g, "#ff5a4a", .34, -2.5, 4.9, -3.55); glow(g, "#ffd9a0", 2.2, -2.5, 1, -3.4, .4);
      for (const [x, z, w, h] of [[-3.5, -2.9, .5, 1.5], [-1.5, -4.3, .55, 2.5], [-.7, -4.5, .5, 1.9], [.2, -4.5, .6, 2.9], [1, -4.4, .45, 2.2], [1.8, -4.2, .6, 3.2], [2.7, -3.7, .5, 2.4], [3.5, -3, .5, 1.7]]) tower(s, x, z, w, h, w);
      for (const [x, z, r] of [[-3.75, -1.5, .5], [3.75, -1.5, -.5], [-3.3, 2.3, 2.5], [3.3, 2.3, -2.5]]) {
        const far = z < 0, h = far ? 3.5 : 2.3, m = new T.Group(); m.position.set(x, 0, z); g.add(m); add(m, new T.CylinderGeometry(.025, .05, h, 8), mat("#cfdde0"), 0, h / 2, 0);
        const head = new T.Group(); head.position.y = h; head.lookAt(new T.Vector3(-x, h - 2.2, -z)); m.add(head); box(head, .56, .34, .05, mat("#33555e"), 0, -.17, 0); for (let i = 0; i < 12; i++) add(head, new T.CircleGeometry(.045, 12), lamp("#fffbe8"), -.2 + (i % 4) * .134, -.1 + (i / 4 | 0) * .1, .03); s.pulse.push([glow(m, "#fff2cc", 1.25, 0, h, 0, .85), .55]);
        const beam = add(head, new T.CylinderGeometry(.14, .95, 3.6, 28, 1, true).translate(0, -1.8, 0).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: "#fff0c4", transparent: true, opacity: .045, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, toneMapped: false })); s.beams.push([beam, .045]);
      }
      const team = []; for (let i = 0; i < 12; i++) team.push([person(g, i % 2 ? "#6cc3ee" : "#ff5d6c", rnd(-1.4, 1.4), rnd(-.85, .85), .23), rnd(0, 9), rnd(.2, .4)]);
      const ball = add(g, new T.SphereGeometry(.045, 14, 10), lamp("#fff")); s.move.push(t => { team.forEach(([p, f, v], i) => { p.position.x = Math.sin(t * v + f) * 1.4; p.position.z = Math.cos(t * v * .8 + f * 2.1) * .85; p.position.y = .04 + Math.abs(Math.sin(t * 7 + i)) * .02; }); const k = (t * .55) % 1, i = Math.floor(t * .55) % 12, a = team[i][0].position, b = team[(i + 5) % 12][0].position; ball.position.lerpVectors(a, b, k); ball.position.y = .09 + Math.sin(Math.PI * k) * .55; });
      for (const [x, z, c] of [[-2.6, -1.2, "#63c4f2"], [2.6, -1.2, "#ffffff"], [0, -2.4, "#63c4f2"]]) for (let i = 0; i < 9; i++) { const k = new T.Sprite(new T.SpriteMaterial({ map: puff, color: c, transparent: true, depthWrite: false, opacity: 0 })); g.add(k); s.move.push(t => { const u = (t * .16 + i / 9) % 1; k.position.set(x + Math.sin(i * 2 + u * 4) * .18 + u * .7, 1.2 + u * 1.7, z); k.scale.setScalar(.3 + u * 1.5); k.material.opacity = Math.sin(Math.PI * u) * (.16 + beat.value * .2); }); }
      const N = 260, conf = new T.InstancedMesh(new T.PlaneGeometry(.06, .035), new T.MeshBasicMaterial({ side: T.DoubleSide, toneMapped: false }), N), d = new T.Object3D(), bits = []; for (let i = 0; i < N; i++) { bits.push([rnd(-3.4, 3.4), rnd(0, 4), rnd(-2.6, 2.4), rnd(.25, .6), rnd(0, 9)]); conf.setColorAt(i, new T.Color(["#8fd3f5", "#ffffff", "#ffd24a"][i % 3])); } g.add(conf);
      s.move.push((t, dt) => { bits.forEach((b, i) => { b[1] -= b[3] * dt; if (b[1] < .1) b[1] = 4; d.position.set(b[0] + Math.sin(t + b[4]) * .2, b[1], b[2]); d.rotation.set(t * 2 + b[4], t * 1.6 + b[4], t); d.updateMatrix(); conf.setMatrixAt(i, d.matrix); }); conf.instanceMatrix.needsUpdate = true; });
    },

    greece(s) {
      const { g } = s; add(g, new T.CircleGeometry(4.95, 80).rotateX(-Math.PI / 2), sea("#0a5d86", "#37b6cf", "#ffc07a", 2.5), 0, .02, 0);
      const orb = new T.Sprite(new T.SpriteMaterial({ map: paint(256, 256, c => { const r = c.createLinearGradient(0, 20, 0, 236); r.addColorStop(0, "#ffe2a0"); r.addColorStop(.55, "#ffae5c"); r.addColorStop(1, "#ff6f61"); c.fillStyle = r; c.beginPath(); c.arc(128, 128, 118, 0, TAU); c.fill(); }), transparent: true, depthWrite: false, toneMapped: false })); orb.position.set(2.5, 1.35, -5.4); g.add(orb); const aura = glow(g, "#ff8a4a", 7, 2.5, 1.35, -5.6, .7); aura.renderOrder = 1; orb.renderOrder = 2;
      s.move.push(() => orb.scale.setScalar(2.25 * (1 + beat.value * .05)));
      const rock = mat("#a5644e", { roughness: 1, flatShading: true }), white = mat("#fffaf2", { emissive: "#5b4a57", emissiveIntensity: .42 }), blue = mat("#1f7fd6", { roughness: .3, emissive: "#0b3f86" }), hole = lamp("#ffcf87"), door = mat("#1c63b0", { emissive: "#0a2f66" });
      const steps = [[0, 3.1, .42], [.42, 2.65, .5], [.92, 2.15, .5], [1.42, 1.62, .5], [1.92, 1.05, .46]];
      steps.forEach(([y, r, h], i) => { const q = new T.CylinderGeometry(r * .96, r * 1.05, h, 15, 1), p = q.attributes.position; for (let k = 0; k < p.count; k++) { const a = Math.atan2(p.getZ(k), p.getX(k)), w = 1 + .06 * Math.sin(a * 5 + i * 1.7) + .04 * Math.sin(a * 9 + i); p.setX(k, p.getX(k) * w * 1.18); p.setZ(k, p.getZ(k) * w * .82); } q.computeVertexNormals(); add(g, q, rock, -1.55, y + h / 2, -1.55); });
      const house = (x, y, z, w, h, dep, dome) => { const b = new T.Group(); b.position.set(x, y, z); b.rotation.y = rnd(-.12, .12); g.add(b); outline(box(b, w, h, dep, white, 0, 0, 0), "#ffffff", .25); const n = w > .5 ? 2 : 1; for (let i = 0; i < n; i++) { const X = n > 1 ? (i - .5) * w * .5 : 0; if (rnd() < .65) { add(b, new T.CapsuleGeometry(.05, .1, 4, 12), hole, X, h * .42, dep / 2 - .035); } else box(b, .12, .22, .02, door, X, .02, dep / 2); } box(b, w * 1.04, .035, dep * 1.04, white, 0, h, 0); if (dome) { add(b, new T.CylinderGeometry(w * .36, w * .38, .1, 28), white, 0, h + .07, 0); add(b, new T.SphereGeometry(w * .36, 28, 14, 0, TAU, 0, Math.PI / 2), blue, 0, h + .11, 0); add(b, new T.CylinderGeometry(.01, .01, .16, 6), white, 0, h + .2 + w * .33, 0); } };
      [[0, 8, .42], [1, 8, .92], [2, 7, 1.42], [3, 5, 1.92], [4, 3, 2.38]].forEach(([ring, n, y]) => { const r = [2.72, 2.3, 1.82, 1.28, .62][ring]; for (let i = 0; i < n; i++) { const a = Math.PI * (.06 + .88 * (i + .5) / n) + (ring % 2 ? .06 : -.05); house(-1.55 + Math.cos(a) * r * 1.13, y, -1.55 + Math.sin(a) * r * .76, rnd(.36, .62), rnd(.3, .5), rnd(.36, .48), (i * 3 + ring * 2) % 7 === 3 || ring === 4 && i === 1); } });
      for (let i = 0; i < 16; i++) { const a = rnd(.1, 3), k = i % 4, r = [2.95, 2.5, 2.02, 1.5][k]; add(g, new T.IcosahedronGeometry(rnd(.08, .15), 1), mat("#ff3f96", { flatShading: true, emissive: "#7a0d42" }), -1.55 + Math.cos(a) * r * 1.16, [.46, .96, 1.46, 1.96][k], -1.55 + Math.sin(a) * r * .8); }
      // the beach club: deck, infinity pool, loungers, dancers
      const club = new T.Group(); club.position.set(1.35, .1, 1.75); g.add(club); const deck = mat("#f3e3c8", { emissive: "#3a2a22" }); const base = add(club, new T.CylinderGeometry(1, 1.03, .3, 60), deck, 0, 0, 0); base.scale.set(2.35, 1, 1.28);
      const water = new T.ShaderMaterial({ uniforms: { t: clock, beat }, vertexShader: "varying vec2 p; void main(){ p = position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }", fragmentShader: "varying vec2 p; uniform float t, beat; void main(){ vec2 q = p*6.; float a = 0.; for(int i=0;i<3;i++){ q += vec2(sin(q.y*1.3+t), cos(q.x*1.2+t*.9)); a += 1./max(.35,length(vec2(sin(q.x),cos(q.y)))*2.2); } vec3 c = mix(vec3(.02,.55,.72), vec3(.55,1.,1.), smoothstep(1.2,3.6,a)); gl_FragColor = vec4(c*(1.+beat*.5),1.); }" });
      const pool = new T.Shape(); pool.moveTo(-.95, -.3); pool.bezierCurveTo(-1, .45, .9, .5, 1, .1); pool.bezierCurveTo(1.05, -.45, -.9, -.6, -.95, -.3); add(club, new T.ShapeGeometry(pool, 30).rotateX(-Math.PI / 2), water, .55, .165, .42); s.pulse.push([glow(club, "#57f0ff", 3.2, .6, .25, .4, .35), .4]);
      const cloth = mat("#ffffff", { side: T.DoubleSide, emissive: "#6b5a50" }), cush = mat("#ff9a5c", { emissive: "#5a2410" });
      for (let i = 0; i < 5; i++) { const x = -1.75 + i * .62, z = -.62 + Math.abs(i - 2) * .06; box(club, .13, .06, .38, cush, x - .1, .16, z); box(club, .13, .06, .38, cush, x + .1, .16, z); add(club, new T.CylinderGeometry(.012, .012, .62, 6), mat("#caa77c"), x, .46, z - .05); add(club, new T.ConeGeometry(.3, .14, 8, 1, true), cloth, x, .8, z - .05); }
      const crowd = []; for (let i = 0; i < 9; i++) crowd.push(person(club, ["#ff5d8a", "#5cc4ff", "#ffd24a", "#ffffff"][i % 4], -1.6 + (i % 5) * .2 + rnd(-.04, .04), .12 + (i / 5 | 0) * .26, .34)); s.move.push(t => crowd.forEach((p, i) => { p.position.y = .15 + Math.abs(Math.sin(t * 4.2 + i)) * (.015 + beat.value * .14); p.rotation.y = Math.sin(t * 2 + i) * .5; }));
      for (let k = 0; k < 2; k++) { const A = new T.Vector3(-2.05 + k * 2.05, .95, .62 - k * .1), B = new T.Vector3(k * 2.05, .95, .52 + k * .1); for (let i = 0; i <= 10; i++) { const u = i / 10, p = A.clone().lerp(B, u); p.y -= Math.sin(Math.PI * u) * .22; add(club, new T.SphereGeometry(.024, 8, 6), lamp("#ffe0a0"), p.x, p.y, p.z); if (i % 3 === 1) s.pulse.push([glow(club, "#ffc46b", .3, p.x, p.y, p.z, .7), .5]); } }
      for (const [x, z, k, v] of [[3.1, -1.5, 1, .12], [1.5, -3.3, .72, -.09], [-3.6, 2.4, .6, .1]]) { const y = new T.Group(); y.scale.setScalar(k); g.add(y); const hull = new T.Shape(); hull.moveTo(-.75, 0); hull.lineTo(.6, 0); hull.quadraticCurveTo(.85, .12, 1.02, .24); hull.lineTo(-.8, .24); const hg = new T.ExtrudeGeometry(hull, { depth: .34, bevelEnabled: true, bevelSize: .04, bevelThickness: .05, bevelSegments: 3 }); hg.translate(0, 0, -.17); add(y, hg, mat("#ffffff", { roughness: .25, emissive: "#4a4650" })); box(y, .95, .15, .3, mat("#16323e", { roughness: .1, metalness: .6, emissive: "#ffcf87", emissiveIntensity: .25 }), -.15, .28, 0); box(y, .72, .13, .26, mat("#ffffff"), -.22, .43, 0); box(y, .4, .1, .2, mat("#16323e", { roughness: .1 }), -.26, .56, 0); box(y, 1.2, .015, .37, lamp("#6fe8ff"), -.1, .25, 0); glow(y, "#6fe8ff", 1.8, 0, .1, .1, .35); s.move.push(t => { y.position.set(x + Math.sin(t * v) * .45, .02 + Math.sin(t * 1.1 + x) * .015, z); y.rotation.set(0, v < 0 ? Math.PI : 0, Math.sin(t * .9 + x) * .015); }); }
    },

    israel(s) {
      const { g } = s; add(g, new T.CircleGeometry(4.95, 80).rotateX(-Math.PI / 2), mat("#24505a"), 0, .01, 0);
      const front = (z, y, m) => { const a = Math.acos(z / 4.94), sh = new T.Shape(), N = 50; for (let i = 0; i <= N; i++) { const b = -a + 2 * a * i / N; sh[i ? "lineTo" : "moveTo"](Math.sin(b) * 4.94, -Math.cos(b) * 4.94); } for (let i = 0; i <= 30; i++) { const x = Math.sin(a) * 4.94 * (1 - 2 * i / 30); sh.lineTo(x, -z - Math.sin(x * 1.7) * .07); } add(g, new T.ShapeGeometry(sh, 4).rotateX(-Math.PI / 2), m, 0, y, 0); };
      front(.95, .03, mat("#e2bd85", { roughness: 1, emissive: "#4a2f18" })); front(3.02, .045, lamp("#dff6f4")); front(3.1, .055, sea("#0f7f93", "#55d0d2", "#ffe0ac", -1.5));
      box(g, 9.2, .05, .42, mat("#d9cfc0"), 0, .02, .62); for (let i = 0; i < 12; i++) box(g, .3, .012, .05, lamp("#ffe2a8"), -3.9 + i * .71, .07, .62);
      const grid = { tints: ["#ffe9c4", "#ffd79a", "#bff3f7"], frame: "#5d757c", lit: .5, line: "#fff0d4", edge: .5, color: "#8ea6ab", cap: "#c9d5d6" };
      tower(s, -.95, -1.25, 1.06, 4.15, 0, { ...grid, shape: "round" }); tower(s, .35, -1.75, 1.36, 3.75, 0, { ...grid, shape: "tri", turn: .35 }); tower(s, 1.5, -1.3, .88, 3.35, .88, { ...grid, turn: .3 }); box(g, 3.6, .3, 1.6, mat("#b9c6c8", { emissive: "#24343a" }), .3, .01, -1.35);
      for (const [x, z, w, h, o] of [[-2.35, -1.7, .68, 3.1], [-3.15, -1.1, .55, 2.2], [-2.5, -3, .75, 3.7, { color: "#25606e" }], [-1.3, -3.4, .7, 2.7], [.1, -3.9, .72, 3.2], [1.4, -3.4, .6, 4.3, { color: "#25606e" }], [2.5, -2.6, .7, 3.5], [3.25, -1.5, .58, 2.4], [2.55, -.95, .5, 1.6], [-3.9, -1.9, .5, 1.6], [3.8, -2.3, .5, 1.9]]) tower(s, x, z, w, h, w * .9, { turn: rnd(-.2, .2), ...o });
      const plaster = mat("#fff6e6", { emissive: "#5a4636", emissiveIntensity: .5 }); for (const [x, w] of [[-3.85, .62], [-2.95, .74], [-2, .6], [2.15, .66], [3.05, .7], [3.9, .56]]) { const b = new T.Group(); b.position.set(x, 0, -.12); g.add(b); const h = rnd(.62, .86); outline(box(b, w, h, .55, plaster, 0, 0, 0), "#fff", .25); for (let k = 0; k < 3; k++) { box(b, w * .8, .06, .02, lamp(k % 2 ? "#ffd48c" : "#7fb9c2"), 0, .14 + k * .22, .28); box(b, w * .92, .05, .1, plaster, 0, .05 + k * .22, .3); } const sol = box(b, .2, .015, .16, mat("#234f78", { metalness: .5, roughness: .2 }), -.08, h + .05, 0); sol.rotation.x = .6; const tank = add(b, new T.CylinderGeometry(.045, .045, .18, 12), mat("#fff"), .14, h + .1, -.06); tank.rotation.z = Math.PI / 2; }
      for (const x of [-4.1, -3.2, -2.2, -.9, .8, 2.1, 3.2, 4.1]) palm(g, x, .42, rnd(.85, 1.15));
      const racket = (p, side, c) => { const r = new T.Group(); r.position.set(side * .13, .36, .02); add(r, new T.CylinderGeometry(.085, .085, .015, 20), mat(c, { emissive: c, emissiveIntensity: .25 }), side * .13, .05, 0).rotation.set(Math.PI / 2, 0, Math.PI / 2 * 0); const h = add(r, new T.CapsuleGeometry(.014, .13, 3, 6), mat("#c98c62"), side * .05, 0, 0); h.rotation.z = -side * 1.2; p.add(r); return r; };
      const A = person(g, "#ff5d6c", -1.15, 2.12, .62), B = person(g, "#ffd24a", .75, 2.12, .62), ra = racket(A, 1, "#ff8a3d"), rb = racket(B, -1, "#5cc4ff"), mb = add(g, new T.SphereGeometry(.038, 12, 10), lamp("#fff8d8")), tail = glow(g, "#fff0b0", .3, 0, 0, 0, .7);
      s.move.push(t => { const u = t * 1.55, k = u % 1, odd = Math.floor(u) % 2, x0 = -.84, x1 = .44, x = odd ? x1 + (x0 - x1) * k : x0 + (x1 - x0) * k; mb.position.set(x, .42 + Math.sin(Math.PI * k) * .26, 2.14); tail.position.copy(mb.position); ra.rotation.z = odd ? 0 : Math.max(0, 1 - k * 4) * .8; rb.rotation.z = odd ? -Math.max(0, 1 - k * 4) * .8 : 0; A.position.y = .03 + (odd ? 0 : Math.max(0, .06 - k * .2)); B.position.y = .03 + (odd ? Math.max(0, .06 - k * .2) : 0); });
      for (const [x, z, c] of [[-3, 1.75, "#ff8a3d"], [2.1, 1.65, "#5cc4ff"], [3, 2.05, "#ff5d8a"], [-2.15, 2.35, "#ffffff"]]) { add(g, new T.CylinderGeometry(.014, .014, .7, 6), mat("#fff"), x, .36, z); const u = add(g, new T.ConeGeometry(.4, .2, 10, 1, true), mat(c, { side: T.DoubleSide, flatShading: true, emissive: c, emissiveIntensity: .22 }), x, .72, z); u.rotation.z = .12; box(g, .2, .05, .5, mat("#fff"), x + .22, .05, z + .05); }
      const hut = new T.Group(); hut.position.set(1.5, 0, 2.5); g.add(hut); for (const [a, b] of [[-.2, -.14], [.2, -.14], [-.2, .14], [.2, .14]]) box(hut, .04, .34, .04, mat("#fff"), a, 0, b); box(hut, .56, .28, .42, mat("#ff8a3d", { emissive: "#5a2408" }), 0, .34, 0); box(hut, .45, .13, .01, lamp("#ffe9c4"), 0, .42, .215); box(hut, .66, .04, .52, mat("#fff"), 0, .62, 0);
      for (const [z, v, c, f] of [[.56, .62, "#5cf0ff", 0], [.7, -.5, "#ff5d8a", 3], [.56, .55, "#ffd24a", 5.2]]) { const r = person(g, "#17323a", 0, z, .42), dir = Math.sign(v); box(r, .3, .025, .07, mat("#e8f2f3"), 0, .0, 0); box(r, .02, .34, .02, mat("#e8f2f3"), dir * .13, 0, 0); box(r, .32, .012, .1, lamp(c), 0, -.02, 0); glow(r, c, .7, 0, .03, 0, .6); glow(r, "#fff6d8", .35, dir * .2, .3, 0, .9); s.move.push(t => { const x = ((t * v + f) % 9 + 9) % 9 - 4.5; r.position.set(x, .09, z); r.visible = Math.abs(x) < 4.3; }); }
      for (const [r, h, v, f] of [[2.3, 3.5, .22, 0], [3.2, 2.6, -.17, 2], [1.5, 4.7, .28, 4]]) { const d = new T.Group(); g.add(d); box(d, .16, .05, .1, mat("#10262c"), 0, 0, 0); const props = []; for (const [a, b] of [[-.14, -.12], [.14, -.12], [-.14, .12], [.14, .12]]) { box(d, .02, .02, .02, mat("#e8f2f3"), a, .03, b); props.push(add(d, new T.BoxGeometry(.16, .004, .014), lamp("#cfeff2"), a, .06, b)); } const eye = glow(d, "#ff8a3d", .36, 0, .02, .05, 1); const ray = add(d, new T.ConeGeometry(.42, 1.9, 24, 1, true).translate(0, -.95, 0), new T.MeshBasicMaterial({ color: "#ffd9a8", transparent: true, opacity: .07, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, toneMapped: false })); s.beams.push([ray, .07]); s.move.push(t => { const a = t * v + f; d.position.set(Math.cos(a) * r, h + Math.sin(t * .9 + f) * .16, Math.sin(a) * r * .7 - .4); props.forEach(p => { p.rotation.y = t * 40; }); ray.rotation.z = Math.sin(t * .8 + f) * .3; eye.material.opacity = Math.sin(t * 5 + f) > 0 ? 1 : .15; }); }
    },

    poland(s) {
      const { g } = s, snowy = paint(512, 512, (c, w) => { c.fillStyle = "#16343f"; c.fillRect(0, 0, w, w); for (let i = 0; i < 420; i++) { const r = rnd(14, 70); c.globalAlpha = rnd(.08, .34); c.drawImage(puff.image, rnd(-20, w), rnd(-20, w), r, r * .8); } c.globalAlpha = 1; c.strokeStyle = "#102c37"; c.lineWidth = 40; c.beginPath(); c.arc(w / 2, w / 2, 183, 0, TAU); c.stroke(); c.strokeStyle = "#9fc3cd"; c.lineWidth = 2; for (const r of [177, 189]) { c.beginPath(); c.arc(w / 2, w / 2, r, 0, TAU); c.stroke(); } });
      add(g, new T.CircleGeometry(4.95, 80).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ map: snowy, roughness: .35, metalness: .25 }), 0, .01, 0);
      // the Palace of Culture
      const st = { color: "#c9a98a", cap: "#ead9c4", line: "#ffe2bb", edge: .5, lit: .5, tints: ["#ffcf87", "#ffe0a8"] }, pz = -1.55;
      tower(s, 0, pz, 2.5, .62, 1.5, st); tower(s, 0, pz, 1.5, 1.15, 1.2, st); for (const [a, b] of [[-.66, -.5], [.66, -.5], [-.66, .5], [.66, .5]]) tower(s, a, pz + b, .34, 1.5, .34, st); tower(s, 0, pz, .82, 3.1, .82, st); tower(s, 0, pz, .6, .42, .6, { ...st, y: 3.1 }); tower(s, 0, pz, .4, .34, .4, { ...st, y: 3.52 }); add(g, new T.ConeGeometry(.15, .3, 8), mat("#ead9c4"), 0, 4.01, pz); add(g, new T.CylinderGeometry(.008, .03, 1, 8), mat("#f3e7d6"), 0, 4.6, pz); glow(g, "#ff4a5c", .5, 0, 5.1, pz); s.pulse.push([glow(g, "#ff9a6a", 3.2, 0, 1.2, pz - .9, .25), .2]);
      for (const [x, z, ry] of [[0, .305, 0], [.305, 0, Math.PI / 2], [-.305, 0, -Math.PI / 2]]) { const f = add(g, new T.CircleGeometry(.15, 28), lamp("#fff2d0"), x, 3.31, pz + z); f.rotation.y = ry; }
      const glass = { color: "#1c5468", tints: ["#8fe6f2", "#d9fbff", "#ffd79a"], line: "#8ff0ff", lit: .4 };
      tower(s, -1.95, -1.9, .78, 4.1, .7, glass); add(g, new T.CylinderGeometry(.01, .025, 1, 6), mat("#dff"), -1.75, 4.6, -1.9); glow(g, "#ff4a5c", .36, -1.75, 5.1, -1.9);
      const sail = new T.Shape(); sail.moveTo(-.42, 0); sail.lineTo(.42, 0); sail.bezierCurveTo(.62, 1.6, .5, 2.9, -.18, 3.7); sail.bezierCurveTo(-.5, 2.6, -.52, 1.2, -.42, 0); const sg = new T.ExtrudeGeometry(sail, { depth: .42, bevelEnabled: false, curveSegments: 20 }), sm = mat("#1f6a80", { metalness: .5, roughness: .22, emissive: "#fff", emissiveMap: windows(9, 9, .4, glass.tints), emissiveIntensity: .8 }); sm.emissiveMap.wrapS = sm.emissiveMap.wrapT = T.RepeatWrapping; s.lit.push(sm); outline(add(g, sg, sm, 2.05, 0, -2.1), "#8ff0ff", .5, 40);
      tower(s, 3.05, -1.35, .82, 3.2, 0, { ...glass, shape: "round", top: .8 }); for (const [x, z, w, h] of [[-3.15, -1.5, .7, 3], [-2.8, -3, .7, 3.5], [-1.3, -3.6, .6, 2.6], [.9, -3.8, .7, 3.1], [2.4, -3.4, .6, 2.6], [3.85, -2.1, .5, 2], [-4.05, -1.9, .5, 1.9]]) tower(s, x, z, w, h, w, glass);
      for (let i = 0; i < 5; i++) { const x = [-3.3, -2.2, 2, 2.95, 3.9][i]; tower(s, x, -.25, .78, [.9, 1.15, 1.05, .85, .75][i], .6, { color: "#6f4a4c", cap: "#eaf6fa", line: "#ffd2bd", tints: ["#ffcf87"], lit: .55 }); }
      // neon signs
      const neon = (word, color, x, y, z, w, font = "700 118px Commissioner, sans-serif") => { const t = paint(512, 160, (c, W, H) => { c.font = font; c.textAlign = "center"; c.textBaseline = "middle"; c.lineJoin = "round"; c.shadowColor = color; for (const [b, lw, st2] of [[26, 13, color], [10, 11, color], [0, 4, "#fff"]]) { c.shadowBlur = b; c.lineWidth = lw; c.strokeStyle = st2; c.strokeText(word, W / 2, H / 2); } }); const k = add(g, new T.PlaneGeometry(w, w * 160 / 512), new T.MeshBasicMaterial({ map: t, transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, toneMapped: false }), x, y, z); const halo = glow(g, color, w * 1.3, x, y, z - .3, .12); s.move.push(tm => { const on = Math.sin(tm * 1.7 + x) > -.96 || Math.sin(tm * 31) > 0; k.material.opacity = on ? .8 + beat.value * .4 : .2; halo.material.opacity = on ? .1 + beat.value * .2 : .02; }); };
      neon("KINO", "#ff2f76", -2.2, 1.42, .12, 1.75); neon("RADIO", "#1fd8ff", 2.2, 1.34, .12, 1.8); neon("BAR", "#ffb21f", 3.62, 1, .12, 1.3); neon("NOC", "#8dff3a", -3.5, 1.12, .12, 1.3);
      // the tram on its ring
      const cars = [0, 1, 2].map(i => { const c = new T.Group(); g.add(c); box(c, .82, .3, .27, mat("#e8313f", { roughness: .25, emissive: "#4a0710" }), 0, .07, 0); box(c, .83, .12, .275, lamp("#fff0c9"), 0, .2, 0); for (let k = 0; k < 5; k++) box(c, .025, .13, .28, mat("#8c1a24"), -.33 + k * .165, .195, 0); box(c, .8, .05, .24, mat("#f7f2e6"), 0, .37, 0); if (!i) { glow(c, "#fff3cf", .8, .45, .16, 0, 1); } if (i === 2) glow(c, "#ff4a5c", .4, -.44, .16, 0, .9); return c; });
      s.move.push(t => cars.forEach((c, i) => { const a = -t * .34 + i * .255; c.position.set(Math.cos(a) * 3.54, .03, Math.sin(a) * 3.54); c.rotation.y = -a + Math.PI / 2; }));
      for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + .2, x = Math.cos(a) * 4.35, z = Math.sin(a) * 4.35; if (z < -1.5) continue; add(g, new T.CylinderGeometry(.012, .018, .62, 6), mat("#9fb8bf"), x, .31, z); add(g, new T.SphereGeometry(.035, 10, 8), lamp("#ffe9c0"), x, .64, z); glow(g, "#ffc98a", .55, x, .64, z, .6); }
      for (let i = 0; i < 9; i++) { const a = rnd(.15, 2.99), r = rnd(1.2, 2.7), x = Math.cos(a) * r, z = Math.sin(a) * r * .9 + .3, h = rnd(.45, .7); for (let k = 0; k < 3; k++) { add(g, new T.ConeGeometry((.2 - k * .045) * h * 1.6, h * .5, 9), mat("#2a6b5c", { flatShading: true }), x, h * (.3 + k * .26), z); add(g, new T.ConeGeometry((.13 - k * .03) * h * 1.6, h * .22, 9), mat("#f2fbff", { flatShading: true }), x, h * (.46 + k * .26), z); } add(g, new T.SphereGeometry(.02, 6, 6), lamp("#ffd24a"), x, h * 1.12, z); }
      const coats = ["#ff5d6c", "#5cc4ff", "#ffd24a", "#ffffff"], folk = []; for (let i = 0; i < 8; i++) folk.push(person(g, coats[i % 4], rnd(-1.8, 1.8), rnd(1.3, 2.5), .32)); s.move.push(t => folk.forEach((p, i) => { p.position.y = Math.abs(Math.sin(t * 4 + i)) * (.01 + beat.value * .1); }));
      drift(s, 620, "#f4fbff", .15, .42);
    }
  };

  const KIT = { T, TAU, rnd, paint, puff, mat, lamp, add, box, outline, glow, windows, tower, person, palm, sea, drift, clock, beat }; // the tools scenes.js builds with

  // ---- the plate, the ring of sound and the tuning ring --------------------------
  const px = { value: 600 }, plate = new T.Group(); scene.add(plate);
  add(plate, new T.CylinderGeometry(5, 4.86, .3, 96, 1), mat("#2b6f7c", { metalness: .3, roughness: .35, emissive: "#0a2e38" }), 0, -.15, 0);
  const tintA = lamp("#fff"), edge = add(plate, new T.TorusGeometry(5, .022, 8, 160).rotateX(Math.PI / 2), tintA, 0, 0, 0);
  const light = paint(4, 64, (c, w, h) => { const r = c.createLinearGradient(0, 0, 0, h); r.addColorStop(0, "#fff0"); r.addColorStop(.35, "#ffffff70"); r.addColorStop(1, "#fff"); c.fillStyle = r; c.fillRect(0, 0, w, h); });
  const BARS = 200, bars = new T.InstancedMesh(new T.PlaneGeometry(.075, 1).translate(0, .5, 0), new T.MeshBasicMaterial({ map: light, side: T.DoubleSide, toneMapped: false, transparent: true, depthWrite: false, blending: T.AdditiveBlending }), BARS), o = new T.Object3D(), tint = new T.Color(); plate.add(bars);
  const high = new Float32Array(BARS), TICKS = 240, ticks = new T.InstancedMesh(new T.BoxGeometry(.018, .012, .16), new T.MeshBasicMaterial({ color: "#d8f4f5", transparent: true, opacity: .55, toneMapped: false }), TICKS), wheel = new T.Group(); plate.add(wheel); wheel.add(ticks);
  for (let i = 0; i < TICKS; i++) { const a = i / TICKS * TAU, big = i % 8 === 0; o.position.set(Math.sin(a) * 6.12, 0, Math.cos(a) * 6.12); o.rotation.set(0, a, 0); o.scale.set(1, 1, big ? 1.9 : 1); o.updateMatrix(); ticks.setMatrixAt(i, o.matrix); }
  const mark = add(plate, new T.ConeGeometry(.12, .32, 3).rotateX(-Math.PI / 2), tintA, 0, .02, 6.5); mark.scale.y = .3;
  const markGlow = glow(plate, "#fff", 1.5, 0, .05, 6.1, .8), under = add(plate, new T.PlaneGeometry(17, 17).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: puff, transparent: true, opacity: .35, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false }), 0, -.5, 0);

  const GAP = .6; let place = null, born = 0, last = 0, W = 1, H = 1, mx = 0, my = 0, sway = 0, tall = 0;
  const size = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; W = w; H = h;
    const r = Math.max(1.25, Math.min(devicePixelRatio || 1, 2)); renderer.setPixelRatio(r); renderer.setSize(W, H, false); camera.aspect = W / H; camera.updateProjectionMatrix();
    const half = Math.tan(13 * Math.PI / 180), wide = W > 560 ? 7.5 : 6.5; tall = Math.max(wide / (half * camera.aspect), 5 / half); px.value = H * r / (2 * half);
  };
  new ResizeObserver(size).observe(canvas);
  canvas.addEventListener("pointermove", e => { if (e.pointerType === "mouse") { const b = canvas.getBoundingClientRect(); mx = (e.clientX - b.left) / b.width - .5; my = (e.clientY - b.top) / b.height - .5; } });
  canvas.addEventListener("pointerleave", () => { mx = my = 0; });
  let ax = 0, ay = 0;

  return {
    show(id, color) {
      if (place) { place.g.traverse(k => { if (k.geometry) k.geometry.dispose(); for (const m of [].concat(k.material || [])) { for (const t of [m.map, m.emissiveMap]) if (t && t !== puff) t.dispose(); m.dispose(); } }); scene.remove(place.g); }
      seed = 7; place = { g: new T.Group(), lit: [], pulse: [], beams: [], move: [] }; accent.set(color); tintA.color.copy(accent); markGlow.material.color.copy(accent); under.material.color.copy(accent); glowLight.color.copy(accent).lerp(new T.Color("#fff"), .4);
      (PLACES[id] || SCENES[id])(place, KIT); for (const p of place.pulse) p[2] = p[0].scale.x; scene.add(place.g); born = performance.now(); size();
    },
    frame(now, level, bands, dial) {
      if (!place) return; const dt = Math.max(0, Math.min(.05, (now - last) / 1000)); last = now; clock.value += calm ? 0 : dt; const t = clock.value;
      beat.value += (level - beat.value) * (level > beat.value ? .5 : .12); const b = beat.value, up = calm ? 1 : Math.min(1, (now - born) / 1300), rise = 1 - (1 - up) ** 4;
      place.g.scale.set(1, Math.max(.001, rise), 1);
      for (const m of place.lit) m.emissiveIntensity = .62 + b * .9; for (const [k, a, s0] of place.pulse) { k.material.opacity = a + b * .55; k.scale.setScalar(s0 * (1 + b * .22)); } for (const [k, a] of place.beams) k.material.opacity = a + b * .09;
      for (const f of place.move) f(t, dt);
      for (let i = 0; i < BARS; i++) { const k = Math.min(i, BARS - i) / (BARS / 2), v = bands[Math.min(bands.length - 1, k * bands.length | 0)]; high[i] += (v - high[i]) * (v > high[i] ? .55 : .13); const a = (i + .5) / BARS * TAU + Math.PI, idle = .035 + .02 * Math.sin(t * 1.6 + i * .35); o.position.set(Math.sin(a) * 5.5, 0, Math.cos(a) * 5.5); o.rotation.set(0, a, 0); o.scale.set(1, (idle + high[i] ** 1.5 * 1.35) * rise, 1); o.updateMatrix(); bars.setMatrixAt(i, o.matrix); bars.setColorAt(i, tint.copy(accent).multiplyScalar(.5 + high[i] * .8)); }
      bars.instanceMatrix.needsUpdate = true; bars.instanceColor.needsUpdate = true; wheel.rotation.y = -dial * GAP; markGlow.material.opacity = .6 + b * .4; under.material.opacity = .22 + b * .3; edge.scale.setScalar(1 + b * .006);
      ax += (mx - ax) * .05; ay += (my - ay) * .05; sway = calm ? 0 : Math.sin(t * .16) * .13; const a = sway + ax * .5, el = .37 + ay * -.16;
      camera.position.set(Math.sin(a) * Math.cos(el) * tall, Math.sin(el) * tall + .78, Math.cos(a) * Math.cos(el) * tall); camera.lookAt(0, .78, 0);
      // the plate and its ring always face the viewer; only the scene seems to turn
      plate.rotation.y = a; renderer.render(scene, camera);
    },
    // where the station names go: [x, y, nearness to the front]
    spots(n, dial) { const v = new T.Vector3(); plate.updateMatrixWorld(); return Array.from({ length: n }, (_, i) => { const a = (i - dial) * GAP; v.set(Math.sin(a) * 7.05, 0, Math.cos(a) * 7.05).applyMatrix4(plate.matrixWorld).project(camera); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H, Math.cos(a)]; }); },
    get gap() { return W / 7; }
  };
}
