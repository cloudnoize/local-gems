// The drive: a real city seen from behind the wheel. The city is built by city.js; its monuments and its tour are in e.g. rome.js.
// makeDrive(canvas) -> { show(id, color), layout(px), frame(now, level, bands, playing), say(text), start(), steer(key, down), slide(x, y) }
// A country is a trip (CITIES, trip.js): one place after another (PLACES, e.g. rome.js). The next place is built while one drives; the change happens in the dark.
// The car drives itself on a tour of the sights, then through streets it hasn't seen yet. Whoever steers takes over; a few seconds after they let go it drives on by itself.
function makeDrive(canvas) {
  const T = THREE, TAU = Math.PI * 2, calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  renderer.autoClear = false; renderer.info.autoReset = false;
  const clock = { value: 0 }, beat = { value: 0 }, eye = new T.PerspectiveCamera(50, 1, .12, 3200);
  let seed = 11; const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * seed / 2147483647; };
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const paint = (w, h, f, o = {}) => { const c = document.createElement("canvas"); c.width = w; c.height = h; f(c.getContext("2d"), w, h); const t = new T.CanvasTexture(c); t.colorSpace = o.data ? T.NoColorSpace : T.SRGBColorSpace; t.anisotropy = 8; if (o.repeat) t.wrapS = t.wrapT = T.RepeatWrapping; return t; };
  const NOISE = `float h1(vec2 q){ return fract(sin(dot(q, vec2(41.3,289.1)))*43758.5453); }
    float n1(vec2 q){ vec2 i=floor(q), f=fract(q); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
    float fbm(vec2 q){ return n1(q)*.5+n1(q*2.03+7.)*.25+n1(q*4.1+3.)*.15+n1(q*8.3)*.1; }`;

  // ---- sky ----------------------------------------------------------------------------------------
  const skyU = { zenith: { value: new T.Color() }, mid: { value: new T.Color() }, low: { value: new T.Color() }, sunDir: { value: new T.Vector3(0, .1, -1) }, sunTint: { value: new T.Color() }, stars: { value: 0 }, t: clock, cover: { value: .5 }, haze: { value: new T.Color() }, dens: { value: .001 }, dusk: { value: new T.Color() }, duskTo: { value: new T.Vector2(-1, 0) }, night: { value: 0 } };
  const SKY = `uniform vec3 zenith, mid, low, sunDir, sunTint, dusk; uniform vec2 duskTo; uniform float stars, t, cover; ${NOISE}
    vec3 skyAt(vec3 d, float detail){ float y = max(d.y, 0.); vec3 c = mix(low, mid, smoothstep(0., .24, y)); c = mix(c, zenith, smoothstep(.12, .72, y));
      float a = max(dot(d, sunDir), 0.); c += sunTint*(pow(a, 6.)*.16 + pow(a, 60.)*.35); float west = max(dot(normalize(d.xz + 1e-5), duskTo), 0.); vec3 last = dusk*(.10 + .90*west*west); c = mix(c, vec3(dot(c, vec3(.3, .5, .2)))*vec3(1.25, .95, .85), .7*exp(-y*6.)*west*min(1., dusk.r*1.4)); c += last*(exp(-y*16.)*.62 + exp(-y*6.)*.13);
      if (detail > 0.) { vec2 p = d.xz/(d.y + .16); float m = fbm(p*vec2(.85, 2.1) + vec2(t*.004, 0.)); float cl = smoothstep(1. - cover*.62, 1.02 - cover*.18, m + .12)*smoothstep(.015, .16, y)*detail; vec3 lit = mix(mid*.55, low*1.25 + sunTint*.35*pow(a, 3.), smoothstep(.9, .35, m)); lit += last*(.30*exp(-y*3.)); c = mix(c, lit, cl*.8);
        vec2 q = vec2(atan(d.x, -d.z)*90., d.y*110.); float r = h1(floor(q)); vec2 g = fract(q) - .5; c += step(.988, r)*smoothstep(.22, .0, length(g))*stars*smoothstep(.12, .5, y)*(1. - cl)*(.6 + .4*sin(t*2. + r*900.)); c += sunTint*smoothstep(.99935, .9996, a)*7.*(1. - cl*.85); }
      return c; }`;
  // drawn after everything solid, so only the sky that shows is worked out
  const skyMat = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: skyU, vertexShader: "varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position = p.xyww; }", fragmentShader: `varying vec3 d; ${SKY} void main(){ gl_FragColor = vec4(skyAt(normalize(d), 1.), 1.); }` });
  const skyBall = new T.Mesh(new T.SphereGeometry(10, 48, 32), skyMat); skyBall.frustumCulled = false; skyBall.renderOrder = 5;

  // ---- finishing: glow, film colours, vignette --------------------------------------------------------
  const rt = (w, h, o = {}) => new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, depthBuffer: false, ...o });
  const full = rt(4, 4, { depthBuffer: true, samples: 4 }), backRT = rt(384, 112, { depthBuffer: true }), refRT = rt(4, 4, { depthBuffer: true }), down = [rt(4, 4), rt(4, 4), rt(4, 4)], blur = [rt(4, 4), rt(4, 4), rt(4, 4)];
  const flatCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new T.Mesh(new T.PlaneGeometry(2, 2)); quad.frustumCulled = false; const flatScene = new T.Scene(); flatScene.add(quad);
  const pass = (frag, uniforms) => new T.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms, vertexShader: "varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }", fragmentShader: "varying vec2 v;\n" + frag });
  const bright = pass("uniform sampler2D a; uniform vec2 d; uniform float cut; void main(){ vec3 c = vec3(0.); for (int i = 0; i < 4; i++) c += min(texture2D(a, v + d*(vec2(float(i - 2*(i/2)), float(i/2))*2. - 1.)).rgb, vec3(12.)); c *= .25; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c*smoothstep(cut, cut + .7, l), 1.); }", { a: { value: null }, d: { value: new T.Vector2() }, cut: { value: .85 } });
  const soft = pass("uniform sampler2D a; uniform vec2 d; void main(){ vec3 c = texture2D(a, v).rgb*.227; c += (texture2D(a, v + d*1.385).rgb + texture2D(a, v - d*1.385).rgb)*.316; c += (texture2D(a, v + d*3.231).rgb + texture2D(a, v - d*3.231).rgb)*.0703; gl_FragColor = vec4(c, 1.); }", { a: { value: null }, d: { value: new T.Vector2() } });
  const finish = pass(`uniform sampler2D a, g0, g1, g2; uniform float t, up, night; float h(vec2 q){ return fract(sin(dot(q, vec2(12.9,78.2)))*43758.5); }
    vec3 film(vec3 x){ x *= .82; return clamp((x*(2.51*x + .03))/(x*(2.43*x + .59) + .14), 0., 1.); }
    void main(){ vec3 c = texture2D(a, v).rgb; c += texture2D(g0, v).rgb*.22 + texture2D(g1, v).rgb*.26 + texture2D(g2, v).rgb*.30; vec2 q = v - .5; c *= 1. - dot(q, q)*.62; c = film(c*(1. + .25*night)); float l = dot(c, vec3(.3,.59,.11)); c = mix(vec3(l), c, 1.06 + .12*night); c = mix(c, c + vec3(.0, .004, .013)*(1. - smoothstep(0., .25, l)), night); c = mix(c, c*c*(3. - 2.*c), .18); c = pow(clamp(c, 0., 1.), vec3(1./2.2)); c += (h(v*961. + fract(t)) - .5)*.022; gl_FragColor = vec4(c*up, 1.); }`, { a: { value: full.texture }, g0: { value: blur[0].texture }, g1: { value: blur[1].texture }, g2: { value: blur[2].texture }, t: clock, up: { value: 1 }, night: skyU.night });
  const run = (m, to) => { quad.material = m; renderer.setRenderTarget(to); renderer.render(flatScene, flatCam); };

  // ---- the car ----------------------------------------------------------------------------------------
  const cabin = new T.Scene(), cab = new T.Group(); cabin.add(cab);
  const cabSky = new T.HemisphereLight(0xffffff, 0x221a18, .5), cabSun = new T.DirectionalLight(0xffffff, 1), cabLamp = new T.PointLight(0xffc98a, 0, 6, 1.4), cabNeon = new T.PointLight(0xffffff, .6, 2.4, 1.6); cabin.add(cabSky, cabSun, cabLamp, cabNeon); const passing = [0, 1, 2].map(() => { const l = new T.PointLight(0xffa552, 0, 0, 1.7); cabin.add(l); return l; });
  const parts = {}, neon = new T.MeshBasicMaterial({ color: "#fff" }), shape = { w: 1, h: 1, dash: .55, wheelX: 250, wheelR: 250, horizon: .34, f: 800 }; let accent = new T.Color("#fff");
  const screens = { hud: document.createElement("canvas"), dials: document.createElement("canvas") }; screens.hud.width = 640; screens.hud.height = 160; screens.dials.width = 640; screens.dials.height = 320;
  const texOf = c => { const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = T.LinearFilter; return t; }, hudTex = texOf(screens.hud), dialTex = texOf(screens.dials);
  const px = (x, y, d, v = new T.Vector3()) => v.set((x - shape.w / 2) / shape.f * d, (shape.h * shape.horizon - y) / shape.f * d, -d);
  function buildCabin() {
    cab.traverse(k => { if (k.geometry) k.geometry.dispose(); if (k.material && k.material !== neon) k.material.dispose(); }); cab.clear();
    const { w, h, dash, wheelX, wheelR, f } = shape, small = w < 860, add = (g, m, p) => { const k = new T.Mesh(g, m); if (p) k.position.copy(p); cab.add(k); return k; };
    const hide = new T.MeshStandardMaterial({ color: "#15171c", roughness: .62, metalness: .1, side: T.DoubleSide }), black = new T.MeshStandardMaterial({ color: "#0b0c10", roughness: .5, metalness: .25, side: T.DoubleSide });
    // dashboard: a soft shelf with a hood over the dials, then a face that drops out of sight
    const far = 1.2, y0 = (h * shape.horizon - dash) / f * far, wide = w / f * far * .5 + .5, hx = (wheelX - w / 2) / f, prof = [[1.2, 0], [1.08, .006], [.95, .0], [.86, -.016], [.8, -.045], [.78, -.075], [.775, -.11], [.78, -.6]], cols = 90, pos = [], ix = [];
    for (const [d, y] of prof) for (let i = 0; i <= cols; i++) { const u = i / cols * 2 - 1, x = u * wide, q = (x / d - hx) * f / Math.max(90, wheelR * .62), bump = small ? 0 : Math.exp(-(q ** 4)) * .03 * smooth(.6, .95, d), drop = (Math.abs(x / d) * f / (w / 2)) ** 3 * .012; pos.push(x, y0 + y + bump - drop, -d); }
    for (let r = 0; r < prof.length - 1; r++) for (let i = 0; i < cols; i++) { const a = r * (cols + 1) + i, b = a + cols + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); }
    const dg = new T.BufferGeometry(); dg.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); dg.setIndex(ix); dg.computeVertexNormals(); add(dg, hide);
    const strip = r => { const a = []; for (let i = 0; i <= cols; i++) { const k = (r * (cols + 1) + i) * 3; a.push(new T.Vector3(pos[k], pos[k + 1] + .003, pos[k + 2] + .003)); } return new T.TubeGeometry(new T.CatmullRomCurve3(a), 140, .0022, 6); }; parts.strip = add(strip(4), neon); const seam = new T.MeshStandardMaterial({ color: "#5a4636", roughness: .8 }); add(strip(1), seam);
    cabNeon.position.set(0, y0 - .03, -.7);
    // the bonnet: two raised wings and a low middle, in the car's own paint
    const bn = [], bi = [], A = 44, B = 16, peak = (h * shape.horizon - (dash - (small ? 34 : 52))) / f * 3; for (let j = 0; j <= B; j++) for (let i = 0; i <= A; i++) { const v = j / B, u = i / A * 2 - 1, d = 1.35 + v * 1.65, x = u * (.98 - v * v * .1) + .33 * (small ? 0 : 1), wing = Math.exp(-(((Math.abs(u) - .74) / .2) ** 2)) * .05 * (1 - v * .35), rib = Math.exp(-(((Math.abs(u) - .24) / .05) ** 2)) * .012; bn.push(x, peak - .01 - .035 * (v ** 6) + (1 - v) * .05 + wing + rib - (Math.abs(u) ** 10) * .12, -d); } for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) { const a = j * (A + 1) + i, b = a + A + 1; bi.push(a, a + 1, b, b, a + 1, b + 1); }
    const bg = new T.BufferGeometry(); bg.setAttribute("position", new T.Float32BufferAttribute(bn, 3)); bg.setIndex(bi); bg.computeVertexNormals(); parts.paint = new T.MeshStandardMaterial({ color: trip ? trip.paint : "#b3131b", roughness: .24, metalness: .2, side: T.DoubleSide }); if (shape.bonnet !== false) add(bg, parts.paint); else bg.dispose(); // no bonnet in the small window: from that low it reads as marks on the glass
    // pillars, roof edge and mirror
    const slab = (a, d = .82, m = black) => { const s = new T.Shape(a.map(([x, y]) => { const p = px(x, y, d); return new T.Vector2(p.x, p.y); })); return add(new T.ExtrudeGeometry(s, { depth: .03, bevelEnabled: true, bevelSize: .004, bevelThickness: .006, bevelSegments: 3 }).translate(0, 0, -d), m); };
    const t = small ? w * .03 : w * .032, lean = small ? w * .05 : w * .085; slab([[-90, dash + 60], [t * .55, dash + 60], [lean + t * 1.5, -60], [-90, -60]]); slab([[w + 90, dash + 60], [w - t * .3, dash + 60], [w - lean * .8 - t * 1.2, -60], [w + 90, -60]]);
    const top = h * (small ? .012 : .028); slab([[-200, -200], [w + 200, -200], [w + 200, top * 1.9], [w * .75, top], [w / 2, top * .75], [w * .25, top], [-200, top * 1.9]]);
    parts.mirror = null; if (!small && h > 560) { const mw = Math.min(230, w * .16), mh = mw * .28, mx = w * .62, my = top + mh * .75, r = mh * .42, round = (x, y, a, b, q) => { const s = new T.Shape(); s.moveTo(x + q, y); s.lineTo(x + a - q, y); s.quadraticCurveTo(x + a, y, x + a, y + q); s.lineTo(x + a, y + b - q); s.quadraticCurveTo(x + a, y + b, x + a - q, y + b); s.lineTo(x + q, y + b); s.quadraticCurveTo(x, y + b, x, y + b - q); s.lineTo(x, y + q); s.quadraticCurveTo(x, y, x + q, y); return s; }, u = .8 / f, c = px(mx, my, .8);
      slab([[mx - 5, 0], [mx + 5, 0], [mx + 4, my], [mx - 4, my]], .83); add(new T.ExtrudeGeometry(round(-mw / 2 * u, -mh / 2 * u, mw * u, mh * u, r * u), { depth: .012, bevelEnabled: true, bevelSize: .004, bevelThickness: .005, bevelSegments: 4 }), black, c);
      const gl = new T.ShapeGeometry(round(-mw / 2 * u + .003, -mh / 2 * u + .003, mw * u - .006, mh * u - .006, r * u - .003), 10), q = gl.attributes.position, uv = []; for (let i = 0; i < q.count; i++) uv.push(.5 - q.getX(i) / (mw * u), .5 + q.getY(i) / (mh * u)); gl.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); parts.mirror = add(gl, new T.MeshBasicMaterial({ map: backRT.texture, color: "#c9ccd6" }), c.clone().add(new T.Vector3(0, 0, .02))); }
    // the dials behind the wheel, and the figures that float on the windscreen
    const D = .77, cw = wheelR * 1.16, see = new T.MeshBasicMaterial({ map: dialTex, transparent: true, depthWrite: false, depthTest: false }); parts.dials = null; if (!small) { parts.dials = add(new T.PlaneGeometry(cw / f * D, cw / 2 / f * D), see, px(wheelX, dash + 26 + cw / 4, D)); parts.dials.renderOrder = 1; }
    const hw = small ? Math.min(230, w * .56) : Math.min(330, w * .24); add(new T.PlaneGeometry(hw / f * 1.1, hw / 4 / f * 1.1), new T.MeshBasicMaterial({ map: hudTex, transparent: true, depthTest: false, depthWrite: false, blending: T.AdditiveBlending }), px(small ? w * .31 : wheelX + wheelR * .1, dash - hw / 8 - (small ? 46 : 76), 1.1)).renderOrder = 9;
    // the wheel: flat at the bottom, three spokes, a row of lights on the rim
    const G = new T.Group(), R = wheelR / f * .62; parts.wheel = G; const tilt = new T.Group(); tilt.position.copy(px(wheelX, small ? dash + wheelR * .78 : dash + wheelR * .98, .62)); tilt.rotation.x = -.32; tilt.add(G); cab.add(tilt); const put = (g, m, x = 0, y = 0, z = 0) => { const k = new T.Mesh(g, m); k.position.set(x, y, z); k.renderOrder = 2; m.transparent = true; G.add(k); return k; };
    class Rim extends T.Curve { getPoint(u, v = new T.Vector3()) { const a = u * TAU + Math.PI / 2, y = Math.sin(a); return v.set(Math.cos(a) * R, Math.max(y * R, -R * .84 + (y * R + R * .84) * .12), 0); } }
    const grip = new T.MeshStandardMaterial({ color: "#1a1c22", roughness: .55 }), suede = new T.MeshStandardMaterial({ color: "#0d0e12", roughness: .95 }), steel = new T.MeshStandardMaterial({ color: "#8d949e", roughness: .3, metalness: .9 }); put(new T.TubeGeometry(new Rim(), 120, R * .085, 14, true), grip); for (const a of [.02, Math.PI - .02]) put(new T.TorusGeometry(R, R * .096, 14, 26, .7).rotateZ(-.35), suede).rotation.z = a;
    const mark = put(new T.TorusGeometry(R, R * .089, 12, 10, .07).rotateZ(Math.PI / 2 - .035), neon); mark.name = "mark"; const spoke = (pts, m = black, z = 0) => put(new T.ExtrudeGeometry(new T.Shape(pts.map(([x, y]) => new T.Vector2(x * R, y * R))), { depth: R * .05, bevelEnabled: true, bevelSize: R * .012, bevelThickness: R * .012, bevelSegments: 2 }), m, 0, 0, z);
    spoke([[-.96, .12], [-.3, .16], [-.3, -.14], [-.94, -.1]]); spoke([[.96, .12], [.3, .16], [.3, -.14], [.94, -.1]]); spoke([[-.13, -.2], [.13, -.2], [.09, -.84], [-.09, -.84]]); put(new T.SphereGeometry(R * .36, 32, 16, 0, TAU, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, .82, .34), hide, 0, -R * .03, R * .03); put(new T.TorusGeometry(R * .1, R * .012, 8, 30), steel, 0, -R * .03, R * .145); for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) put(new T.SphereGeometry(R * .026, 10, 8), i ? steel : neon, sx * R * (.52 + i * .1), 0, R * .062);
    parts.revs = []; for (let i = 0; i < 11; i++) { const a = Math.PI / 2 + (5 - i) * .075, m = new T.MeshBasicMaterial({ color: "#222" }); const k = put(new T.SphereGeometry(R * .019, 10, 8), m, Math.cos(a) * R * 1.0, Math.sin(a) * R * 1.0, R * .085); if (i !== 5) parts.revs.push(k); else k.visible = false; }
  }
  let said = "", place = "", drawn = 0;
  function drawScreens(speed, bands, now) {
    if (now - drawn < 90) return; drawn = now; const c = "#" + accent.getHexString(), kmh = Math.round(speed * 3.6);
    let g = screens.hud.getContext("2d"); g.clearRect(0, 0, 640, 160); g.fillStyle = "#e9fbff"; g.font = "300 118px Commissioner, system-ui, sans-serif"; g.textBaseline = "alphabetic"; g.textAlign = "right"; g.fillText(kmh, 196, 118); g.textAlign = "left"; g.font = "500 27px Commissioner, system-ui, sans-serif"; g.fillStyle = c; g.fillText("km/h", 212, 70); g.fillStyle = "#e9fbff"; g.font = "500 30px Commissioner, system-ui, sans-serif"; let p = place; while (p && g.measureText(p).width > 410) p = p.slice(0, -2).trimEnd() + "…"; g.fillText(p, 212, 114); hudTex.needsUpdate = true;
    if (!parts.dials) return; g = screens.dials.getContext("2d"); g.clearRect(0, 0, 640, 320); g.lineCap = "round"; g.fillStyle = "#05080bf5"; g.beginPath(); g.roundRect(6, 14, 628, 292, [70, 70, 40, 40]); g.fill(); g.strokeStyle = "#ffffff1c"; g.lineWidth = 3; g.stroke();
    const arc = (x, v, n, hue) => { for (let i = 0; i < n; i++) { const u = i / (n - 1), a = Math.PI * (.80 + 1.4 * u), on = u <= v; g.strokeStyle = on ? hue : "#ffffff24"; g.lineWidth = i % 5 ? 4 : 7; g.beginPath(); g.moveTo(x + Math.cos(a) * 112, 168 + Math.sin(a) * 112); g.lineTo(x + Math.cos(a) * (i % 5 ? 98 : 90), 168 + Math.sin(a) * (i % 5 ? 98 : 90)); g.stroke(); } };
    arc(148, clamp(kmh / 140), 36, "#f2fbfb"); arc(492, clamp(.12 + beat.value * 1.15), 36, c); g.textAlign = "center"; g.fillStyle = "#f2fbfb"; g.font = "300 66px Commissioner, system-ui, sans-serif"; g.fillText(kmh, 148, 186); g.font = "500 20px Commissioner, system-ui, sans-serif"; g.fillStyle = "#b9cdd2"; g.fillText("km/h", 148, 216);
    for (let i = 0; i < 9; i++) { const v = bands[Math.floor(i * 4.2)] || 0, k = 8 + v * 74; g.fillStyle = i % 2 ? c : "#f2fbfb"; g.beginPath(); g.roundRect(442 + i * 12, 206 - k, 7, k, 3); g.fill(); }
    if (town) { // the streets around, the way the car faces at the top
      const net = town.city.net, s = Math.sin(me.yaw), k = Math.cos(me.yaw), done = new Set(), x0 = 320, y0 = 214; g.save(); g.beginPath(); g.roundRect(262, 78, 116, 208, 18); g.clip(); g.lineCap = g.lineJoin = "round"; for (let i = -9; i <= 9; i++) for (let j = -9; j <= 9; j++) for (const q of net.grid.get(Math.floor(me.x / 16 + i) * 4096 + Math.floor(me.z / 16 + j)) || []) if (!done.has(q)) { done.add(q); const at = (x, z) => [x0 + ((x - me.x) * k + (z - me.z) * s) * 1.15, y0 + (-(x - me.x) * s + (z - me.z) * k) * 1.15]; g.strokeStyle = q.e.rank > 2 ? "#f2fbfb9a" : "#f2fbfb4d"; g.lineWidth = Math.max(2, q.e.half * 1.5); g.beginPath(); g.moveTo(...at(q.ax, q.az)); g.lineTo(...at(q.bx, q.bz)); g.stroke(); }
      if (way && me.auto) { g.strokeStyle = c; g.lineWidth = 5; g.beginPath(); for (let i = way.i, n = 0; i < way.P.length && n < 130; i += 3, n++) { const p = way.P[i], dx = p[0] - me.x, dz = p[1] - me.z; g[n ? "lineTo" : "moveTo"](x0 + (dx * k + dz * s) * 1.15, y0 + (-dx * s + dz * k) * 1.15); } g.stroke(); } g.fillStyle = "#fff"; g.beginPath(); g.moveTo(x0, y0 - 11); g.lineTo(x0 + 8, y0 + 9); g.lineTo(x0, y0 + 4); g.lineTo(x0 - 8, y0 + 9); g.fill(); g.restore(); }
    g.fillStyle = "#f2fbfb"; g.font = "600 25px Commissioner, system-ui, sans-serif"; let q = said; while (q && g.measureText(q).width > 190) q = q.slice(0, -2).trimEnd() + "…"; g.fillText(q, 320, 56); dialTex.needsUpdate = true;
  }

  // ---- the way ahead: a route through the net, one sight after another, then the streets driven least ------------------------
  const me = { x: 0, z: 0, yaw: 0, turn: 0, v: 0, len: 4.2, auto: true, wheel: 0, idle: 0, acc: 0, spin: 0, give: 0, ex: 0, ez: 0 }, hand = { up: 0, down: 0, left: 0, right: 0, pad: null };
  const COST = [9, 9, 1.15, 1, 1, .9, 1], fine = (e, d) => e.loop[d > 0 ? 0 : 1]; let way = null, used = null, stops = [], goals = [], goal = null;
  const key = (e, d) => e.i * 2 + (d < 0 ? 1 : 0), lane = (e, d) => e.lane !== undefined ? e.lane : (town.def.left ? -1 : 1) * (e.one ? (e.half > 2.9 ? e.half * .5 : 0) : e.half > 2.4 ? Math.min(e.half * .5, 2.2) : 0);
  const headAt = (net, e, d, end) => { const p = net.at(e, (d > 0) === !!end ? e.L : 0); return Math.atan2(p.ux * d, -p.uz * d); }, apart = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  function route(net, e0, d0, goal) { // the cheapest way from the end of this piece of street to one of some junctions
    const n = net.edges.length * 2, cost = new Float64Array(n).fill(1e9), from = new Int32Array(n).fill(-1), heap = [], less = (a, b) => a[0] < b[0];
    const push = q => { let i = heap.push(q) - 1; while (i) { const p = i - 1 >> 1; if (!less(heap[i], heap[p])) break; [heap[i], heap[p]] = [heap[p], heap[i]]; i = p; } }, pop = () => { const r = heap[0], q = heap.pop(); if (heap.length) { heap[0] = q; let i = 0; for (;;) { let a = i * 2 + 1; if (a >= heap.length) break; if (a + 1 < heap.length && less(heap[a + 1], heap[a])) a++; if (!less(heap[a], heap[i])) break; [heap[i], heap[a]] = [heap[a], heap[i]]; i = a; } } return r; };
    const k0 = key(e0, d0); cost[k0] = 0; push([0, k0]);
    while (heap.length) { const [c, k] = pop(); if (c > cost[k]) continue; const e = net.edges[k >> 1], d = k & 1 ? -1 : 1, node = d > 0 ? e.b : e.a; if (goal.has(node) && k !== k0) { const r = []; let q = k; while (q !== k0) { r.push([net.edges[q >> 1], q & 1 ? -1 : 1]); q = from[q]; } return r.reverse(); }
      // once on a street that leads on for ever it stays on those; before that (whoever drove may have left it anywhere) it takes the shortest way back, turning round only if there is no other
      const ok = fine(e, d), go = (f, g, a) => { const w = f.half < 1.7 ? 2.5 : f.half < 2.3 ? 1.4 : 1, q = c + f.L * COST[f.rank] * w * (f.one && g < 0 ? 8 : 1) * (1 + 3 * used[f.i]) + (fine(f, g) ? 0 : 60) + (a > 2.5 ? 500 : a > 1.9 ? 90 : 4 + a * 8), j = key(f, g); if (q < cost[j]) { cost[j] = q; from[j] = k; push([q, j]); } };
      for (const [f, g, a] of net.turns(e, d)) if (f.car && (!ok || fine(f, g) && a < 2.2)) go(f, g, a); if (!ok) go(e, -d, Math.PI); }
    return null;
  }
  const nodeNear = (net, x, z) => { let b = -1, d = 1e9; net.nodes.forEach((p, i) => { const q = Math.hypot(p[0] - x, p[1] - z); if (q < d && net.exits[i].some(([e, g]) => fine(e, -g))) { d = q; b = i; } }); return b; };
  const nodesNear = (net, x, z, r = 32) => { const S = new Set([nodeNear(net, x, z)]); net.nodes.forEach((p, i) => { if (Math.hypot(p[0] - x, p[1] - z) < r && net.exits[i].some(([e, g]) => fine(e, -g))) S.add(i); }); return S; };
  function nextGoal(net) { // after the sights: the far end of a street nobody has shown yet
    if (stops.length) { const g = stops.shift(); goal = { stop: g }; return nodesNear(net, ...g); } goal = null; let best = null, top = -1; for (let i = 0; i < 60; i++) { const e = net.edges[rnd(0, net.edges.length) | 0]; if (!e.loop[0] && !e.loop[1] || e.L < 40 || e.half < 2.2) continue; const d = Math.hypot(e.pts[0][0] - me.x, e.pts[0][1] - me.z), q = (used[e.i] ? -5 : 1) + Math.min(d, 700) / 700 + rnd(0, .6); if (q > top) { top = q; best = e; } } return new Set([best ? best.loop[0] ? best.b : best.a : nodeNear(net, 0, 0)]);
  }
  function extend() { // more road at the end of the plan, until half a kilometre lies ahead
    const net = town.city.net; let tries = 0; while (way.L - way.s < 500 && tries++ < 12) { const r = route(net, way.e, way.d, nextGoal(net)); if (!r || !r.length) continue; let cut = 0; for (const [e, d] of r) { lay(net, e, d); used[e.i]++; way.e = e; way.d = d; if (++cut > 400) break; } shape_(); if (goal) { goal.s = way.L; goals.push(goal); } }
  }
  function lay(net, e, d, s0 = 0) { const o = lane(e, d) * d, n = Math.max(1, Math.round((e.L - s0) / 1.5)); for (let i = 0; i < n; i++) { const q = s0 + (e.L - s0) * (i + .5) / n, p = net.at(e, d > 0 ? q : e.L - q, o); way.raw.push([p.x, p.z, e, q]); } }
  // the plan, rounded: no corner is sharper than a car can take
  function shape_() {
    const R = way.raw; let from = Math.max(0, way.done - 14); const smoothOnce = (P, r) => P.map((p, i) => { let x = 0, z = 0, n = 0; for (let j = -r; j <= r; j++) { const q = P[Math.max(0, Math.min(P.length - 1, i + j))], w = r + 1 - Math.abs(j); x += q[0] * w; z += q[1] * w; n += w; } return [x / n, z / n, p[2]]; }); const base = Math.max(0, from - 10), part = smoothOnce(smoothOnce(R.slice(base), 3), 2);
    way.P.length = from; for (let i = from; i < R.length; i++) way.P.push(part[i - base]); way.cum.length = from; for (let i = from; i < way.P.length; i++) way.cum.push(i ? way.cum[i - 1] + Math.hypot(way.P[i][0] - way.P[i - 1][0], way.P[i][1] - way.P[i - 1][1]) : 0); way.done = R.length; way.L = way.cum[way.cum.length - 1];
    if (way.i > 1200) { const n = way.i - 200; way.raw.splice(0, n); way.P.splice(0, n); way.cum.splice(0, n); way.i -= n; way.done -= n; }
  }
  const spot = (s, o) => { const C = way.cum; let i = way.i; while (i < C.length - 2 && C[i + 1] < s) i++; while (i > 0 && C[i] > s) i--; const a = way.P[i], b = way.P[i + 1] || a, l = C[i + 1] - C[i] || 1, f = clamp((s - C[i]) / l); o.x = a[0] + (b[0] - a[0]) * f; o.z = a[1] + (b[1] - a[1]) * f; o.i = i; o.e = a[2]; return o; };
  const pa = {}, pb = {}, pc = {}, aim = s => { spot(s - 2, pa); spot(s + 2, pb); return Math.atan2(pb.x - pa.x, pa.z - pb.z); },
    glide = (s, o) => { let x = 0, z = 0; for (let i = -2; i <= 2; i++) { const w = (3 - Math.abs(i)) / 9; spot(s + i * .9, pa); x += pa.x * w; z += pa.z * w; } spot(s, o); o.x = x; o.z = z; return o; }, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  function plan() { // from wherever the car stands, in the direction it faces
    if (way) { stops.unshift(...goals.filter(g => g.s > way.s).map(g => g.stop)); goals = []; } const net = town.city.net, u = net.under(me.x, me.z, null, true) || (() => { const n = nodeNear(net, me.x, me.z), [e, g] = net.exits[n].find(([e, g]) => fine(e, g)) || net.exits[n][0]; return { e, s: g > 0 ? 0 : e.L, ux: 0, uz: -1 }; })(), d = u.ux * Math.sin(me.yaw) - u.uz * Math.cos(me.yaw) >= 0 ? 1 : -1, s = d > 0 ? u.s : u.e.L - u.s;
    way = { raw: [], P: [], cum: [], done: 0, L: 0, s: 0, i: 0, e: u.e, d, d0: d }; lay(net, u.e, d, Math.min(s, u.e.L - .5)); if (way.raw.length < 3) way.raw.unshift([me.x, me.z, u.e], [me.x + Math.sin(me.yaw), me.z - Math.cos(me.yaw), u.e]); shape_(); extend(); glide(.01, pc); way.dx = me.x - pc.x; way.dz = me.z - pc.z; me.give = 0; me.auto = true;
  }
  const limit = e => e.rank === 6 ? 36.5 : Math.min([5, 5.5, 8.6, 11, 12.5, 13][e.rank], 2.2 + e.half * 2.7) * (e.foot ? .7 : 1);
  function carAhead() { let free = 99; const hx = Math.sin(me.yaw), hz = -Math.cos(me.yaw); for (const o of town.city.movers) { if (!o.on) continue; const dx = o.x - me.x, dz = o.z - me.z, f = dx * hx + dz * hz, side = Math.abs(dx * hz - dz * hx); if (f > 0 && f < 34 && side < 1.5 && !(Math.cos(o.turn - me.yaw) < -.3 && side > .9)) free = Math.min(free, f - (o.len + me.len) / 2); } return free; }
  function driveItself(dt, music, playing) {
    if (way.L - way.s < 260) extend(); spot(way.s, pc); way.i = pc.i; let want = limit(pc.e) * music;
    for (let d = 2; d < (me.v > 20 ? 110 : 50); d += 3) { const a = apart(aim(way.s + d - 1.5), aim(way.s + d + 1.5)) / 3, e = spot(way.s + d, pb).e, turn = Math.sqrt(2.3 / (e.rank === 6 && a < .02 ? Math.max(a * .2, .001) : Math.max(a, .008))); want = Math.min(want, Math.sqrt(turn * turn + 3.2 * d), Math.sqrt(limit(e) ** 2 + 3.2 * d)); }
    const free = carAhead(); if (free < 30) want = Math.min(want, Math.max(0, (free - 3) * .75)); if (playing === false || calm) want = 0; else if (playing === null) want *= .72;
    // a soft foot: the pedal moves slowly, unless something is close ahead
    me.acc += (clamp((want - me.v) * 1.1, free < 12 ? -8 : -3.6, 1.7) - me.acc) * (1 - Math.exp(-dt * (free < 12 ? 9 : 3))); me.v += me.acc * dt; if (me.v < .02 && want < .05) { me.v = 0; me.acc = 0; } me.v = Math.max(0, me.v);
    way.s += me.v * dt; glide(way.s, pc); const fade = Math.exp(-me.v * dt * .2); way.dx *= fade; way.dz *= fade; // somebody comes the other way in a narrow street: move over in good time
    const hx = Math.sin(me.yaw), hz = -Math.cos(me.yaw), hand_ = town.def.left ? -1 : 1, room = Math.max(0, pc.e.half - .98 - Math.abs(lane(pc.e, 1))); let give = -1; for (const o of town.city.movers) { if (!o.on || Math.cos(o.turn - me.yaw) > -.5) continue; const dx = o.x - me.x, dz = o.z - me.z, f = dx * hx + dz * hz, side = me.give - dx * hz + dz * hx; if (f > -5 && f < 34 && Math.abs(side) < 2.6) give = room; }
    if (give >= 0) { const k = Math.exp(-dt * .9); way.dx *= k; way.dz *= k; } give = Math.max(0, give) * hand_; me.give += (give - me.give) * (1 - Math.exp(-dt * (Math.abs(give) > Math.abs(me.give) ? 1.8 : .8))); me.x = pc.x + way.dx - hz * me.give; me.z = pc.z + way.dz + hx * me.give;
    // the car's nose follows the road like something with weight; it looks ahead by as much as the weight holds it back
    const W = 7; me.spin += (wrap(aim(way.s + .6 + me.v * 2 / W) - me.yaw) * W * W * Math.min(1, me.v / 1.5) - 2 * W * me.spin) * dt; me.yaw += me.spin * dt; me.wheel = clamp(me.spin / Math.max(me.v, 2) * 12, -2.4, 2.4);
  }
  const WHEELS = [[-.85, 2], [.85, 2], [-.85, -1.9], [.85, -1.9]]; // the car's corners: metres to the right and ahead of its middle
  function drivenByHand(dt) {
    const top = town.def.fast || 21, net = town.city.net, pad = hand.pad, side = pad ? clamp(pad[0]) - clamp(-pad[0]) : hand.right - hand.left, gas = pad ? (pad[1] > .5 ? 0 : 1) : hand.up, brake = pad ? (pad[1] > .5 ? 1 : 0) : hand.down, u = net.under(me.x, me.z, null, true);
    if (gas) me.v += (me.v < 0 ? 8 : (top > 21 ? 6 : 4.6) * (1 - me.v / top)) * dt; else if (brake) me.v -= (me.v > 0 ? 9 : 2.5) * dt; else me.v -= Math.sign(me.v) * Math.min(Math.abs(me.v), 1.1 * dt); me.v = clamp(me.v, -3.5, top);
    const max = .60 / (1 + Math.abs(me.v) * .085 + Math.max(0, me.v - 18) ** 2 * .05), keep_ = 1 - Math.exp(-dt * (side ? 4.2 : 6.5)); me.steer = (me.steer || 0) + (side * max - (me.steer || 0)) * keep_; me.yaw += me.v * Math.tan(me.steer) / 2.5 * dt; me.x += Math.sin(me.yaw) * me.v * dt; me.z -= Math.cos(me.yaw) * me.v * dt; me.wheel = me.steer * 3.6; me.spin = me.v * Math.tan(me.steer) / 2.5; me.acc = 0; const x0 = me.x, z0 = me.z;
    if (u) { // the street holds the car: at its edge it slides along, and with the wheel straight it lines up by itself
      const h = Math.atan2(u.ux, -u.uz), d0 = wrap(h - me.yaw), d = Math.abs(d0) > Math.PI / 2 ? wrap(d0 + Math.PI) : d0, sn = Math.sin(me.yaw), cs = Math.cos(me.yaw); let over = u.out + .95; for (const [a, l] of WHEELS) { const v = net.under(me.x + cs * a + sn * l, me.z + sn * a - cs * l, null, true); over = Math.max(over, v ? v.out + .05 : 1); } if (!side && Math.abs(d) < .5) me.yaw += d * (1 - Math.exp(-dt * Math.min(1.8, Math.abs(me.v) * .25)));
      if (over > 0 && u.d > .01) { const k = 1 - Math.exp(-dt * 12), hit = Math.min(over, u.d); me.x += (u.x - me.x) / u.d * hit * k; me.z += (u.z - me.z) / u.d * hit * k; if (Math.abs(d) < 1.1) me.yaw += d * (1 - Math.exp(-dt * 3.2)); me.v *= Math.exp(-dt * Math.min(2.2, .35 + over * 1.2 + Math.abs(Math.sin(d)) * 1.5)); } }
    for (const o of town.city.movers) if (o.on) { const dx = me.x - o.x, dz = me.z - o.z, d = Math.hypot(dx, dz), r = 2.1; if (d < (Math.cos(o.turn - me.yaw) < -.3 ? 1.7 : r) && d > .01) { me.x += dx / d * (r - d); me.z += dz / d * (r - d); me.v *= .6; } else { const free = dx * -Math.sin(me.yaw) + dz * Math.cos(me.yaw), side_ = dx * Math.cos(me.yaw) + dz * Math.sin(me.yaw), off = Math.abs(side_), meets = Math.cos(o.turn - me.yaw) < -.3, close = free > 0 && free < (o.len + me.len) / 2 + (meets ? 2.5 : .4) && off < 1.75; if (close && meets && (gas || me.v > .5)) { const k = Math.min(1.8 - off, 1.7 * dt) * (side_ < -.6 ? -1 : 1); me.x += Math.cos(me.yaw) * k; me.z += Math.sin(me.yaw) * k; } if (me.v > 0 && close && off < 1.5) me.v = Math.min(me.v, meets ? 1.2 : Math.max(0, o.v)); } }
    me.ex += x0 - me.x; me.ez += z0 - me.z;
  }
  const busy = () => hand.up || hand.down || hand.left || hand.right || hand.pad;
  function takeOver() { if (!me.auto || entry < .9) return; me.auto = false; me.steer = 0; me.idle = 0; }

  // ---- one country's drive ------------------------------------------------------------------------------
  let town = null, entry = 1, W = 0, H = 0, last = 0, lookX = 0, push = 0, pace = .4, tick = 0, period = 16.67, gapAt = 0, wheelA = 0, roll = 0, pitch = 0, vWas = 0, odd = 0, nameT = 0, nameWas = "", dpr = 1.5, slow = 0, quality = 2, token = 0, sunIn = 1, fall = 0;
  const hueA = new T.Color(), refEye = new T.PerspectiveCamera(); refEye.matrixAutoUpdate = true;
  // the evening sinks slowly into night while one drives
  function darken(dt) { const k = town.def.sky, l = k.late; if (!l) return; fall = Math.min(1, fall + dt / (l.minutes * 60)); const f = smooth(0, 1, fall); for (const n of ["zenith", "mid", "low", "haze"]) skyU[n].value.set(k[n]).lerp(hueA.set(l[n]), f); skyU.dusk.value.set(k.dusk).multiplyScalar(k.duskPower * (1 - f) + l.duskPower * f); skyU.stars.value = k.stars + (l.stars - k.stars) * f; }
  // the street upside down, for the wet road
  function reflect(cam, w, h) {
    const { U, ground, scene } = town.city; U.refOn.value = 0; if (!skyU.night.value || quality < 2 || town.def.dry) return; const a = Math.max(2, Math.round(w * .42)), b = Math.max(2, Math.round(h * .42)); if (refRT.width !== a || refRT.height !== b) refRT.setSize(a, b);
    refEye.position.set(cam.position.x, -cam.position.y, cam.position.z); refEye.rotation.set(-cam.rotation.x, cam.rotation.y, -cam.rotation.z, "YXZ"); refEye.projectionMatrix.copy(cam.projectionMatrix); refEye.projectionMatrix.elements[9] *= -1; refEye.projectionMatrixInverse.copy(refEye.projectionMatrix).invert();
    const was = ground.map(g => g.visible); ground.forEach(g => { g.visible = false; }); U.view.value.set(1 / a, 1 / b); renderer.setRenderTarget(refRT); renderer.clear(); renderer.render(scene, refEye); ground.forEach((g, i) => { g.visible = was[i]; }); U.ref.value = refRT.texture; U.refOn.value = 1;
  }
  const gaps = new Float32Array(24).fill(16.67), breathe = () => new Promise(ok => { const c = new MessageChannel(); c.port1.onmessage = () => ok(); c.port2.postMessage(0); });
  // ---- the trip: PLACES one after another -------------------------------------------------------------------
  const kit = { T, TAU, clamp, smooth, NOISE, SKY, skyU, clock, paint, surfaces: new Map() }, tinyRT = rt(8, 8, { depthBuffer: true }), visits = {};
  let trip = null, ahead = null, dark = 0, going = false, since = 0, title = "";
  function skyOf(def) { const k = def.sky, a = k.sun[0] / 180 * Math.PI, b = k.sun[1] / 180 * Math.PI;
    skyU.zenith.value.set(k.zenith); skyU.mid.value.set(k.mid); skyU.low.value.set(k.low); skyU.haze.value.set(k.haze); skyU.dens.value = k.dens; skyU.sunTint.value.set(k.sunTint).multiplyScalar(k.sunPower); skyU.stars.value = k.stars; skyU.night.value = k.night || 0; skyU.dusk.value.set(k.dusk || "#000").multiplyScalar(k.duskPower || 0); { const w = (k.duskAt || 270) / 180 * Math.PI; skyU.duskTo.value.set(Math.sin(w), -Math.cos(w)); } skyU.cover.value = k.cover; skyU.sunDir.value.set(Math.sin(a) * Math.cos(b), Math.sin(b), -Math.cos(a) * Math.cos(b)); cabSun.color.set(k.sunTint); cabSky.color.set(k.mid); }
  function drop(it) { if (!it) return; it.city.scene.remove(skyBall); it.city.dispose(); if (it.env) it.env.dispose(); }
  function clear() { if (ahead && ahead.it) drop(ahead.it); ahead = null; drop(town); town = null; }
  // builds a place; softly: while another one is on the screen, a little in every picture
  async function make(id, softly) {
    const def = PLACES[id], city = makeCity(kit, def), it = { id, def, city, env: null }, next = () => softly && document.visibilityState === "visible" ? new Promise(ok => requestAnimationFrame(() => setTimeout(ok))) : breathe(); await city.build(softly); if (renderer.compileAsync) await renderer.compileAsync(city.scene, eye);
    // everything goes to the graphics card now, a few pieces at a time, so that nothing has to be loaded while driving
    const L = []; city.scene.traverse(o => { if (o.isMesh || o.isPoints) L.push([o, o.visible, o.frustumCulled]); }); for (const q of L) { q[0].visible = false; q[0].frustumCulled = false; } let n = 0;
    for (const q of L) { const g = q[0].geometry, size = g.attributes.position ? g.attributes.position.count : 0; q[0].visible = true; n += size; if (n > (softly ? 60000 : 2e6) || q === L[L.length - 1]) { renderer.setRenderTarget(tinyRT); renderer.render(city.scene, eye); for (const p of L) p[0].visible = false; n = 0; await next(); } } for (const [o, v, c] of L) { o.visible = v; o.frustumCulled = c; } return it;
  }
  function enter(it, which) { // the car stands in the new place at once
    if (it !== town) drop(town); else if (it.env) it.env.dispose(); town = it; const { def, city } = it, tours = def.tours, n = which === undefined ? visits[it.id] === undefined ? def.first || 0 : visits[it.id] + 1 : which, tour = tours[n % tours.length]; visits[it.id] = n; skyOf(def); seed = 11 + n * 7;
    const gen = new T.PMREMGenerator(renderer), tiny = new T.Scene(); tiny.add(skyBall); it.env = gen.fromScene(tiny, .02, .1, 100); gen.dispose(); cabin.environment = it.env.texture;
    used = new Uint8Array(city.net.edges.length); stops = tour.stops.slice(); goals = []; way = null; const at = city.net.nearest(tour.start[0], tour.start[1]) || { x: tour.start[0], z: tour.start[1], ux: 0, uz: 0 }, face = tour.start[2] / 180 * Math.PI, way_ = !(at.e && at.e.one) && at.ux * Math.sin(face) - at.uz * Math.cos(face) < 0 ? -1 : 1; Object.assign(me, { x: at.x, z: at.z, yaw: at.ux || at.uz ? Math.atan2(at.ux * way_, -at.uz * way_) : face, v: def.speed || 8, spin: 0, acc: 0, give: 0, ex: 0, ez: 0, auto: true, steer: 0 }); eye.far = def.far || 3200; eye.near = def.near || .12; eye.updateProjectionMatrix();
    city.scene.add(skyBall); plan(); since = 0; place = def.title; nameT = 0; nameWas = ""; title = def.title; going = false; sunIn = 0; lookX = pitch = roll = push = 0; vWas = me.v; eye.position.set(me.x, 2, me.z); city.update(0, me, eye.position);
  }
  const follows = () => { const L = trip.places; return L[(trip.at + 1) % L.length]; };
  function prepare() { const mine = token, box = ahead = { id: follows(), it: null }; make(box.id, true).then(it => { if (mine !== token || ahead !== box) drop(it); else box.it = it; }, e => { console.warn("The next place could not be built.", e); box.failed = true; }); }
  const arrived = () => going || me.auto && !stops.length && (goals.length ? way.s > goals[goals.length - 1].s - 30 : way.s > 120);
  function journey(dt) { // build ahead, go dark at the end of the tour, come out somewhere else
    since += dt; if (calm || !trip || trip.places.length < 2) return; if (!ahead && since > 2.5) prepare(); const go = since > 4 && ahead && ahead.it && arrived(); dark = clamp(dark + (go ? dt / .9 : -dt / 1.3)); if (go && dark >= 1) { const it = ahead.it; ahead = null; trip.at = (trip.at + 1) % trip.places.length; enter(it); }
  }
  async function show(id, color, first, which) { // first, which: start at that place and tour instead of the trip's first
    accent.set(color); neon.color.copy(accent).multiplyScalar(2.2); cabNeon.color.copy(accent); if (town && trip && trip.id === id && (!first || town.id === first)) return; const mine = ++token; clear(); const c = CITIES[id], p0 = first && PLACES[first] ? first : c.places[0]; fall = 0; dark = 0; trip = { id, places: c.places, at: Math.max(0, c.places.indexOf(p0)), paint: c.paint }; skyOf(PLACES[p0]);
    const it = await make(p0); if (mine !== token) { drop(it); return; } enter(it, which); dark = 0; buildCabin(); await breathe();
  }
  const size = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; W = w; H = h; const r = Math.min(devicePixelRatio || 1, dpr, Math.sqrt(2.7e6 / (W * H)) * dpr / 1.5); renderer.setPixelRatio(r); renderer.setSize(W, H, false); const a = Math.round(W * r), b = Math.round(H * r); full.setSize(a, b); [4, 8, 24].forEach((k, i) => { const x = Math.max(2, Math.ceil(a / k)), y = Math.max(2, Math.ceil(b / k)); down[i].setSize(x, y); blur[i].setSize(x, y); });
    Object.assign(shape, { w: W, h: H, f: Math.max(H * .92, W * .6) }); if (W < 860 && H > 520) shape.f = Math.max(W * .95, H * .42); eye.fov = 2 * Math.atan(H / 2 / shape.f) / Math.PI * 180; eye.aspect = W / H;
  };
  const aimLens = () => eye.setViewOffset(W, H, 0, Math.round(H * (.5 - shape.horizon)), W, H);
  // where the dashboard and the wheel go, in pixels of the page
  function layout(o) { size(); const dash = o.dash, y = clamp(dash / H * .62, .2, .4); Object.assign(shape, { dash, wheelX: o.wheelX, wheelR: o.wheelR, horizon: y, bonnet: o.bonnet }); aimLens(); if (town) buildCabin(); }
  new ResizeObserver(() => { if (canvas.clientWidth && town) size(); }).observe(canvas);

  const backEye = new T.PerspectiveCamera(19, 384 / 112, .5, 260);
  function frame(now, level, bands, playing) {
    if (!town || !W) return;
    // an even rhythm: about 60 pictures a second on every screen. A fast screen would otherwise show one picture after one tick and the next after two.
    const gap = now - tick; tick = now; if (gap > 2 && gap < 40) { gaps[gapAt++ % gaps.length] = gap; if (gapAt % 8 === 0) period = [...gaps].sort((a, b) => a - b)[gaps.length >> 1]; } const every = Math.max(1, Math.round(16.67 / period)); if (every > 1 && now - last < (every - .5) * period) return;
    const real = (now - last) / 1000, dt = clamp(real, 0, .05); last = now; clock.value += calm ? 0 : dt; pace += (level - pace) * (1 - Math.exp(-dt / 8)); beat.value += (level - beat.value) * (level > beat.value ? .5 : .12); const t = clock.value, b = beat.value;
    // a slow machine gets fewer pixels, then no mirror
    if (document.visibilityState === "visible" && real < .4) { slow = real > .024 ? slow + 1 : Math.max(0, slow - .25); if (slow > 40) { slow = 0; if (dpr > 1) dpr = Math.max(1, dpr - .25); else if (quality > 1) quality--; else if (dpr > .6) dpr -= .2; size(); aimLens(); } }
    journey(dt); if (!me.auto) { me.idle = busy() ? 0 : me.idle + dt; if (me.idle > 4.5) plan(); } if (me.auto) driveItself(dt, .97 + pace * .12, playing); else drivenByHand(dt); me.turn = me.yaw;
    const { city } = town, scene = city.scene, u = city.net.under(me.x, me.z, null, true), name = u && u.e.name; nameT = name === nameWas ? nameT + dt : 0; nameWas = name; if (name && u.out < .5 && (nameT > .9 || !place) && since > 3.5) place = name; entry = Math.min(1, entry + dt / 2.6); const e = 1 - (1 - entry) ** 3, sky0 = 1 - e, rough = u && u.e.sett ? 1.9 : 1;
    city.update(calm ? 0 : dt, me, eye.position);
    const bend = me.spin, push_ = dt ? (me.v - vWas) / dt : 0, soft_ = r => 1 - Math.exp(-dt * r); vWas = me.v; push += (push_ - push) * soft_(4); roll += (clamp(bend * me.v * .005, -.03, .03) - roll) * soft_(2.5); pitch += (clamp(push * .0022, -.012, .007) - pitch) * soft_(3); wheelA += (me.wheel - wheelA) * soft_(6);
    // the head stays still; only the street ahead is looked at a little earlier in a bend
    lookX += (clamp(me.wheel * .05, -.07, .07) - lookX) * soft_(2); me.ex *= Math.exp(-dt * 6); me.ez *= Math.exp(-dt * 6);
    const by = calm ? 0 : (Math.sin(t * 2.3) + Math.sin(t * 3.7 + 2) * .7) * .0016 * Math.min(1, Math.abs(me.v) / 11) * rough, s = Math.sin(me.yaw), c = Math.cos(me.yaw);
    eye.position.set(me.x + me.ex - c * .36 + s * .1, 1.18 + by, me.z + me.ez - s * .36 - c * .1); eye.rotation.set(0, -me.yaw, 0, "YXZ");
    if (sky0 > .001) { const back = sky0 * 62; eye.position.x += -s * back + c * sky0 * 5; eye.position.z += c * back + s * sky0 * 5; eye.position.y += sky0 * sky0 * 46; eye.rotation.x = -sky0 * .62; }
    eye.rotation.y -= lookX; eye.rotation.x += pitch; eye.rotation.z = -roll; eye.updateMatrixWorld();
    city.U.beamAt.value.set(me.x + s * 1.7, .7, me.z - c * 1.7); city.U.beamTo.value.set(s, -.035, -c); city.U.beamOn.value = (.3 + 2.1 * skyU.night.value) * (1 - sky0) * (town.def.beam || 1); darken(dt); renderer.info.reset();
    if (parts.mirror && quality > 1 && entry > .6 && odd++ % 2 === 0) { backEye.position.set(me.x - s * 2.4, 1.35, me.z + c * 2.4); backEye.rotation.set(.01, -me.yaw + Math.PI, 0, "YXZ"); const on = city.U.beamOn.value; city.U.beamOn.value = 0; city.U.refOn.value = 0; city.U.view.value.set(1 / 384, 1 / 112); renderer.setRenderTarget(backRT); renderer.clear(); renderer.render(scene, backEye); city.U.beamOn.value = on; }
    reflect(eye, full.width, full.height); city.U.view.value.set(1 / full.width, 1 / full.height); renderer.setRenderTarget(full); renderer.clear(); renderer.render(scene, eye);
    // the cabin, drawn over the street with its own light: in the shade of the houses it goes dark, in the sun it lights up
    const inCab = smooth(.5, 1, entry); if (inCab > 0) {
      sunIn += (city.sunny(me.x, 1.4, me.z) - sunIn) * (1 - Math.exp(-dt * 9)); const d = skyU.sunDir.value; cabSun.position.set(d.x * c + d.z * s, d.y, -d.x * s + d.z * c); const nt = skyU.night.value; cabSun.intensity = sunIn * 1.5 * (1 - nt * .86); cabSky.intensity = .55 + sunIn * .35 + nt * 1.6;
      { const L = nt ? city.bulbsNear(me.x, me.z, 3) : []; passing.forEach((l, i) => { const q = L[i]; if (!q) { l.intensity = 0; return; } const dx = q[1][0] - eye.position.x, dz = q[1][2] - eye.position.z; l.position.set(dx * c + dz * s, 3, -dx * s + dz * c); l.intensity = 26 * nt * smooth(17, 8, q[0]); }); } cabLamp.intensity = 0; cabNeon.intensity = .10 + b * .2; cabin.environmentIntensity = .55 + sunIn * .35; if (parts.paint) parts.paint.envMapIntensity = .45 + nt * .15;
      cab.position.set(0, (inCab - 1) * .9, 0); parts.wheel.rotation.z = -wheelA; parts.revs.forEach((k, i) => { const on = Math.abs(i - 4.5) / 5 < b * 1.25; k.material.color.copy(on ? accent : v0).multiplyScalar(on ? 2.4 : 1); });
      drawScreens(Math.abs(me.v), bands, now); const keepP = eye.position.clone(), keepR = eye.rotation.clone(), near = eye.near; eye.near = .04; eye.updateProjectionMatrix(); eye.position.set(0, 0, 0); eye.rotation.set(0, 0, 0, "YXZ"); eye.updateMatrixWorld(); renderer.clearDepth(); renderer.render(cabin, eye); eye.near = near; eye.updateProjectionMatrix(); eye.position.copy(keepP); eye.rotation.copy(keepR); eye.updateMatrixWorld();
    }
    finish.uniforms.up.value = 1 - smooth(0, 1, dark); develop();
  }
  // glow and film: from the full picture to the screen
  function develop() {
    let from = full; bright.uniforms.cut.value = 1.5; for (let i = 0; i < 3; i++) { bright.uniforms.a.value = from.texture; bright.uniforms.d.value.set(.5 / from.width, .5 / from.height).multiplyScalar(i ? 1 : 2); run(bright, down[i]); bright.uniforms.cut.value = -1; from = down[i]; }
    for (let i = 0; i < 3; i++) { for (let j = 0; j < (i ? 2 : 1); j++) { soft.uniforms.a.value = j ? blur[i].texture : down[i].texture; soft.uniforms.d.value.set(1 / down[i].width, 0); const mid = j ? down[i] : blur[i]; if (j) { run(soft, down[i]); soft.uniforms.a.value = down[i].texture; soft.uniforms.d.value.set(0, 1 / down[i].height); run(soft, blur[i]); } else { run(soft, blur[i]); soft.uniforms.a.value = blur[i].texture; soft.uniforms.d.value.set(0, 1 / down[i].height); run(soft, down[i]); soft.uniforms.a.value = down[i].texture; soft.uniforms.d.value.set(0, 0); run(soft, blur[i]); } } }
    run(finish, null);
  }
  const v0 = new T.Color("#1b1d22");
  return {
    show, layout, frame, say(x) { said = x; },
    get seated() { return entry > .6; }, get byHand() { return !me.auto; },
    start() { entry = calm ? 1 : 0; last = performance.now(); me.v = calm ? 0 : 8; },
    // one of up, down, left, right; or a finger on the road: x from -1 to 1, y above .5 brakes, null lifts it
    steer(k, on) { if (calm) return; hand[k] = on ? 1 : 0; if (on) takeOver(); }, slide(x, y) { if (calm) return; hand.pad = x === null ? null : [x, y]; if (x !== null) takeOver(); }, release() { Object.assign(hand, { up: 0, down: 0, left: 0, right: 0, pad: null }); },
    set evening(v) { fall = v; }, get over() { return arrived(); },
    // the whole tour as a list of streets, without driving it
    sketch() { const net = town.city.net, L = []; let e = way.raw[0][2], d = way.d0, m = 0; used.fill(0); for (const s of [...goals.map(g => g.stop), ...stops]) { const r = route(net, e, d, nodesNear(net, ...s)); if (!r) { L.push("(no way to " + s + ")"); continue; } for (const [f, g] of r) { m += f.L; used[f.i]++; e = f; d = g; if (f.name && f.name !== L[L.length - 1]) L.push(f.name); } L.push("|"); } return { km: m / 1000, streets: L.join(" > "), twice: used.reduce((n, v, i) => n + (v > 1 ? net.edges[i].L * (v - 1) : 0), 0) / m }; }, travel() { going = true; }, get title() { return title && since < 5 && entry > .9 ? title : ""; }, get onward() { if (!trip || calm || trip.places.length < 2 || going || dark || !ahead || !ahead.it) return ""; const d = ahead.it.def; return d.go || "On to " + d.title; }, get ahead() { return ahead ? ahead.it ? "ready" : ahead.failed ? "failed" : "building" : ""; },
    // straight to one place, for tests
    async visit(id, which) { const mine = ++token; if (ahead && ahead.it) drop(ahead.it); ahead = null; const it = town && town.id === id ? town : await make(id); if (mine !== token) { if (it !== town) drop(it); return; } /* another route in the same place keeps the place */ trip.at = Math.max(0, trip.places.indexOf(id)); enter(it, which); dark = 0; since = 4; entry = 1; }, get state() { return { id: town && town.id, tour: town ? visits[town.id] % town.def.tours.length : 0, dark, x: me.x, z: me.z, yaw: me.yaw, speed: me.v, auto: me.auto, place, ahead: way && way.L - way.s, stops: stops.length, streets: used && used.reduce((n, v) => n + (v > 0), 0), entry, dpr, quality, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }; },
    get city() { return town && town.city; }, get eye() { return [eye.position.x, eye.position.y, eye.position.z, eye.rotation.x, eye.rotation.y, eye.rotation.z]; },
    free([x, y, z, tx, ty, tz, fov = 45]) { const c = new T.PerspectiveCamera(fov, W / H, .1, Math.max(3000, eye.far)); c.position.set(x, y, z); c.lookAt(tx, ty, tz); town.city.update(.016, { ...me, x, z }, c.position); c.rotation.reorder("YXZ"); c.updateMatrixWorld(); reflect(c, full.width, full.height); town.city.U.view.value.set(1 / full.width, 1 / full.height); renderer.setRenderTarget(full); renderer.clear(); renderer.render(town.city.scene, c); develop(); },
    jump(x, z, yaw) { const net = town.city.net, n = net.under(x, z, null, true), q = n && n.out < 6 ? [n.x, n.z] : net.nodes[nodeNear(net, x, z)]; Object.assign(me, { x: q[0], z: q[1], yaw, v: 6 }); entry = 1; plan(); way.dx = way.dz = 0; me.spin = me.acc = 0; }
  };
}
