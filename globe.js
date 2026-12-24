// The globe. Earth is one sphere; each country with music is a separate raised piece that lifts on hover.
// makeGlobe(canvas, countries, { onHover, onPick, onFrame }) -> { hover, dock, home, start, place }
// dock(id) moves the globe aside and keeps it running behind the radio. dive(id, done) falls into the country instead.
// mini(true) is for when the canvas sits small on a dashboard: the globe fills it.
function makeGlobe(canvas, countries, on) {
  const T = THREE, RAD = Math.PI / 180;
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.outputColorSpace = T.LinearSRGBColorSpace;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(30, 1, 0.1, 50);
  const tilt = new T.Group(), spin = new T.Group();
  scene.add(tilt); tilt.add(spin);

  const at = (lon, lat) => {
    const p = (lon + 180) * RAD, c = Math.cos(lat * RAD);
    return new T.Vector3(-Math.cos(p) * c, Math.sin(lat * RAD), Math.sin(p) * c);
  };
  const image = src => {
    const t = new T.Texture(), img = new Image();
    t.anisotropy = renderer.capabilities.getMaxAnisotropy(); t.wrapS = T.RepeatWrapping;
    const ready = new Promise(ok => { img.onload = () => { t.image = img; t.needsUpdate = true; ok(); }; });
    img.src = src;
    return [t, ready];
  };
  const [day, r1] = image(EARTH.day), [aux, r2] = image(EARTH.aux);
  const n = countries.length;
  const shared = {
    day: { value: day }, aux: { value: aux }, time: { value: 0 }, dim: { value: 0 }, still: { value: 0 },
    sun: { value: new T.Vector3(-0.62, 0.42, 0.66).normalize() }
  };
  const common = `
    uniform sampler2D day, aux; uniform float time, dim, still; uniform vec3 sun;
    vec3 ground(vec3 d, float relief){
      float l = dot(d, vec3(.3,.6,.1));
      vec3 c = mix(vec3(l), d, 1.15) * vec3(1.28,1.12,.9) + vec3(.10,.075,.03);
      return c * (.45 + relief * 1.12);
    }`;

  // Sky: drawn behind everything, so the globe's haze can melt into it.
  const sky = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
    depthTest: false, depthWrite: false,
    uniforms: { mid: { value: new T.Vector2() }, size: { value: new T.Vector2(1, 1) }, rad: { value: 1 }, time: shared.time },
    vertexShader: "varying vec2 p; void main(){ p = position.xy*.5+.5; gl_Position = vec4(position.xy, 1., 1.); }",
    fragmentShader: `
      varying vec2 p; uniform vec2 mid, size; uniform float rad, time;
      float h(vec2 q){ return fract(sin(dot(q, vec2(12.9898,78.233)))*43758.5453); }
      void main(){
        vec3 top = vec3(.035,.205,.255), low = vec3(.10,.40,.43), warm = vec3(.96,.60,.43);
        float y = p.y;
        vec3 c = mix(low, top, smoothstep(0., .75, y));
        c = mix(c, warm, smoothstep(.34, -.22, y) * .82);
        vec2 px = p * size; float d = length(px - mid) / rad;
        c += vec3(.95,.62,.42) * .20 * exp(-max(d - 1., 0.) * 3.4) * (.55 + .45 * dot(normalize(px - mid + .001), normalize(vec2(-.8,.6))));
        vec2 g = floor(px / 46.), f = fract(px / 46.) - .5; float s = h(g);
        vec2 o = (vec2(h(g + 3.1), h(g + 7.7)) - .5) * .7;
        float star = smoothstep(.034, .0, length(f - o)) * step(.72, s) * smoothstep(.25, .8, y);
        c += star * (.35 + .3 * sin(time * (.5 + s) + s * 40.)) * vec3(1.,.95,.85);
        c += (h(px) - .5) / 160.;
        gl_FragColor = vec4(c, 1.);
      }`
  }));
  sky.frustumCulled = false; sky.renderOrder = -10; scene.add(sky);

  const earthU = {
    ...shared,
    spot: { value: countries.map(c => at(c.lon, c.lat)) },
    tint: { value: countries.map(c => new T.Color().setStyle(c.color, T.LinearSRGBColorSpace)) },
    glow: { value: countries.map(() => 0) }, reach: { value: countries.map(c => c.reach * RAD) }
  };
  spin.add(new T.Mesh(new T.SphereGeometry(1, 128, 96), new T.ShaderMaterial({
    uniforms: earthU,
    vertexShader: `varying vec2 vUv; varying vec3 vN, vP, vO;
      void main(){ vUv = uv; vO = normalize(position); vN = normalize(normalMatrix * normal);
        vec4 m = modelViewMatrix * vec4(position,1.); vP = m.xyz; gl_Position = projectionMatrix * m; }`,
    fragmentShader: common + `
      varying vec2 vUv; varying vec3 vN, vP, vO;
      uniform vec3 spot[${n}], tint[${n}]; uniform float glow[${n}], reach[${n}];
      void main(){
        vec3 N = normalize(vN), V = normalize(-vP);
        vec3 d = texture2D(day, vUv).rgb, a = texture2D(aux, vUv).rgb;
        float s = dot(N, sun), lit = smoothstep(-.22, .62, s), land = smoothstep(.35, .65, a.b);
        vec3 sea = mix(vec3(.02,.20,.27), vec3(.06,.42,.47), smoothstep(.02,.34, d.g + d.b * .5));
        float shore = smoothstep(.0, .5, textureLod(aux, vUv, 3.5).b) * (1. - land);
        sea += shore * vec3(.10,.22,.20);
        vec3 H = normalize(sun + V);
        sea += vec3(1.,.86,.66) * pow(max(dot(N,H),0.), 38.) * .42;
        vec3 c = mix(sea, ground(d, a.r), land);
        vec3 dark = mix(vec3(.012,.085,.125), vec3(.035,.135,.165) * (.6 + a.r * .8), land);
        vec3 bright = c * (.30 + .92 * smoothstep(0.,1.,s)) ;
        vec3 o = mix(dark, bright, lit);
        o += vec3(.62,.25,.13) * smoothstep(.0,.35,lit) * (1. - smoothstep(.3,.8,lit)) * mix(.07, .26, land);
        float city = a.g * a.g * 1.1 + a.g * .55;
        o += vec3(1.,.74,.44) * city * (1. - smoothstep(.12,.7,lit)) * 1.9;
        o *= 1. - dim * .42;
        for (int i = 0; i < ${n}; i++) {
          float ang = acos(clamp(dot(normalize(vO), spot[i]), -1., 1.));
          float idle = 0., e = ang - reach[i] * .55;
          float w = fract(ang * 7.5 - time * mix(.16, .42, glow[i]));
          float ring = smoothstep(.80,.94,w) * smoothstep(1.,.965,w);
          float far = mix(.16, .60, glow[i]);
          ring *= smoothstep(far, 0., e) * smoothstep(-.01,.05,e) * (1. - still);
          o += mix(tint[i], vec3(1.), .25) * ring * mix(idle, .95, glow[i]);
          o += tint[i] * glow[i] * .34 * exp(-max(e,0.) * 9.);
        }
        float rim = pow(1. - max(dot(N,V),0.), 3.2);
        o = mix(o, mix(vec3(.10,.36,.42), vec3(1.,.78,.60), smoothstep(-.1,.6,s)), rim * .82);
        gl_FragColor = vec4(o, 1.);
      }`
  })));

  const haze = new T.Mesh(new T.SphereGeometry(1.13, 96, 64), new T.ShaderMaterial({
    side: T.BackSide, transparent: true, depthWrite: false, uniforms: shared,
    vertexShader: "varying vec3 vN, vP; void main(){ vN = normalize(normalMatrix*normal); vec4 m = modelViewMatrix*vec4(position,1.); vP = m.xyz; gl_Position = projectionMatrix*m; }",
    fragmentShader: `varying vec3 vN, vP; uniform vec3 sun;
      void main(){ vec3 N = normalize(vN), V = normalize(-vP);
        float f = pow(clamp(-dot(N,V) * 1.9, 0., 1.), 2.6), s = smoothstep(-.55,.75, dot(N, sun));
        gl_FragColor = vec4(mix(vec3(.16,.52,.56), vec3(1.,.80,.62), s), f * mix(.30,.85,s)); }`
  }));
  tilt.add(haze);

  // --- countries -------------------------------------------------------------
  const LAYERS = 34;
  const pieces = countries.map((c, i) => {
    const rings = SHAPES[c.id], pts = rings.flat();
    const lons = pts.map(p => p[0]), lats = pts.map(p => p[1]);
    const grow = Math.max(Math.max(...lons) - Math.min(...lons), Math.max(...lats) - Math.min(...lats)) * .09;
    const b = [Math.min(...lons) - grow, Math.min(...lats) - grow, Math.max(...lons) + grow, Math.max(...lats) + grow];
    const k = Math.cos((b[1] + b[3]) / 2 * RAD), wDeg = (b[2] - b[0]) * k, hDeg = b[3] - b[1];
    const px = 1024 / Math.max(wDeg, hDeg), cv = document.createElement("canvas");
    cv.width = Math.round(wDeg * px); cv.height = Math.round(hDeg * px);
    const g = cv.getContext("2d");
    const trace = () => { g.beginPath(); for (const r of rings) r.forEach((p, j) => g[j ? "lineTo" : "moveTo"]((p[0] - b[0]) * k * px, (b[3] - p[1]) * px)); };
    g.lineJoin = "round";
    g.fillStyle = "#000"; g.fillRect(0, 0, cv.width, cv.height);
    trace(); g.fillStyle = g.strokeStyle = "#f00"; g.lineWidth = 5; g.fill("evenodd"); g.stroke();
    g.globalCompositeOperation = "lighter"; trace(); g.strokeStyle = "#0f0"; g.lineWidth = 12; g.stroke();
    const mask = new T.CanvasTexture(cv); mask.anisotropy = 8;

    const S = 40, pos = [], uv = [], guv = [], idx = [];
    for (let y = 0; y <= S; y++) for (let x = 0; x <= S; x++) {
      const lon = b[0] + (b[2] - b[0]) * x / S, lat = b[1] + (b[3] - b[1]) * y / S, v = at(lon, lat);
      pos.push(v.x, v.y, v.z); uv.push(x / S, y / S); guv.push((lon + 180) / 360, (lat + 90) / 180);
      if (x < S && y < S) { const o = y * (S + 1) + x; idx.push(o, o + 1, o + S + 2, o, o + S + 2, o + S + 1); }
    }
    const geo = new T.InstancedBufferGeometry(); geo.instanceCount = LAYERS;
    geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    geo.setAttribute("guv", new T.Float32BufferAttribute(guv, 2));
    geo.setAttribute("layer", new T.InstancedBufferAttribute(Float32Array.from({ length: LAYERS }, (_, j) => j / (LAYERS - 1)), 1));
    geo.setIndex(idx);
    const u = { ...shared, mask: { value: mask }, mid: { value: at(c.lon, c.lat) }, tint: earthU.tint.value[i], lift: { value: 0 }, size: { value: 1 } };
    u.tint = { value: earthU.tint.value[i] };
    const vert = `attribute vec2 guv; attribute float layer; uniform vec3 mid; uniform float lift, size;
      varying vec2 vUv, vG; varying vec3 vN, vP; varying float vL;
      void main(){ vUv = uv; vG = guv; vL = layer;
        vec3 p = normalize(mid + (position - mid) * size);
        vN = normalize(normalMatrix * p);
        vec4 m = modelViewMatrix * vec4(p * (1.0015 + SHADOW), 1.); vP = m.xyz; gl_Position = projectionMatrix * m; }`;
    const shade = new T.Mesh(geo.clone(), new T.ShaderMaterial({
      uniforms: u, transparent: true, depthWrite: false, side: T.DoubleSide,
      vertexShader: vert.replace("SHADOW", "0."),
      fragmentShader: `uniform sampler2D mask; uniform float lift; varying vec2 vUv; varying vec3 vN, vP; varying vec2 vG; varying float vL;
        void main(){ float a = textureLod(mask, vUv + vec2(-.5,.4) * lift, 4.6).r; gl_FragColor = vec4(0.,.05,.07, a * min(lift * 14., .62)); }`
    }));
    shade.geometry.instanceCount = 1; shade.renderOrder = 1;
    const body = new T.Mesh(geo, new T.ShaderMaterial({
      uniforms: u, side: T.DoubleSide, alphaToCoverage: true,
      vertexShader: vert.replace("SHADOW", "layer * lift"),
      fragmentShader: common + `uniform sampler2D mask; uniform vec3 tint; uniform float lift;
        varying vec2 vUv, vG; varying vec3 vN, vP; varying float vL;
        void main(){
          vec2 m = texture2D(mask, vUv).rg; float w = max(fwidth(m.r), .02);
          float alpha = smoothstep(.5 - w, .5 + w, m.r); if (alpha < .02) discard;
          vec3 a = texture2D(aux, vG).rgb, d = texture2D(day, vG).rgb, N = normalize(vN);
          float up = clamp(lift * 18., 0., 1.), light = .74 + .34 * smoothstep(-.3,.8, dot(N, sun));
          float relief = .62 + a.r * .78;
          vec3 top = mix(ground(d, a.r), tint * relief, .80 + .20 * up) * light;
          top += (tint * .35 + .28) * m.g * mix(.55, 1., up);
          top += tint * (.10 + .08 * sin(time * 2.)) * (1. - up);
          vec3 side = tint * mix(.22, .62, vL) * light;
          gl_FragColor = vec4(mix(side, top, step(.97, vL)), alpha);
        }`
    }));
    body.frustumCulled = shade.frustumCulled = false; body.renderOrder = 2;
    spin.add(shade, body);
    return { c, u, mid: at(c.lon, c.lat), top: at(c.lon, b[3] - grow * .6), lift: 0, size: c.size[0], rings };
  });

  // --- movement --------------------------------------------------------------
  let lon = -22, lat = 14, vLon = 0, vLat = 0, hot = null, drag = null, zoom = 0, deep = 0, small = false, fly = null, idleFor = 9, running = false, last = 0, moved = 0;
  let W = 1, H = 1, cx = 0, cy = 0, R = 1, DX = 0, DY = 0, DR = 1, aside = 34, pointer = null;
  const size = () => {
    W = canvas.clientWidth || 1; H = canvas.clientHeight || 1;
    renderer.setPixelRatio(Math.max(1.5, Math.min(devicePixelRatio || 1, 2))); renderer.setSize(W, H, false);
    camera.aspect = W / H;
    const wide = W >= 860;
    // the globe alone in the middle; the slim bar at the bottom (2026-12-22)
    cx = W / 2; cy = wide ? H * .48 : H * .49;
    R = wide ? Math.min(H * .4, W * .3) : Math.min(W * .46, H * .32);
    // where the globe goes while a radio is open: a big curve at the left, or behind the top on phones
    DX = wide ? W * .09 : W * .34; DY = wide ? H * .52 : H * .2; DR = wide ? Math.min(H * .78, W * .44) : W * .64; aside = wide ? 20 : 12;
    if (small) { cx = DX = W / 2; cy = DY = H / 2; R = DR = Math.min(W, H) * .47; aside = 0; }
  };
  const turn = d => ((d + 540) % 360) - 180;
  const ease = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
  const view = new T.Vector3(), ray = new T.Raycaster(), ball = new T.Sphere(new T.Vector3(), 1.02);
  const place = p => {
    view.copy(p.top).sub(p.mid).multiplyScalar(p.size).add(p.mid).normalize().multiplyScalar(1 + p.lift * 1.2).applyMatrix4(spin.matrixWorld);
    const side = p.mid.clone().multiplyScalar(1 + p.lift).applyMatrix4(spin.matrixWorld).project(camera);
    const facing = view.clone().normalize().dot(camera.position.clone().sub(view).normalize());
    view.project(camera);
    return { x: (view.x + 1) / 2 * W, y: (1 - view.y) / 2 * H, facing, mx: (side.x + 1) / 2 * W, my: (1 - side.y) / 2 * H };
  };
  const inside = (p, x, y) => {
    let hit = false;
    for (const r of p.rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++)
      if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) hit = !hit;
    return hit;
  };
  const under = (x, y) => {
    ray.setFromCamera(new T.Vector2(x / W * 2 - 1, 1 - y / H * 2), camera);
    const q = ray.ray.intersectSphere(ball, new T.Vector3()); if (!q) return null;
    spin.worldToLocal(q).normalize();
    const la = Math.asin(q.y) / RAD, lo = turn(Math.atan2(q.z, -q.x) / RAD - 180);
    let best = null, near = 1e9;
    for (const p of pieces) {
      const a = q.angleTo(p.mid) / RAD, hit = inside(p, lo, la);
      if ((hit || a < p.c.grab) && a - (hit ? 50 : 0) < near) { near = a - (hit ? 50 : 0); best = p.c.id; }
    }
    return best;
  };
  const hover = (id, pull) => {
    if (id !== hot) { hot = id; on.onHover(id); canvas.style.cursor = id ? "pointer" : "grab"; }
    api.pull = id ? pull : false;
  };

  const frame = now => {
    if (!running) return;
    requestAnimationFrame(frame);
    if (api.docked && !fly && now - last < 30) return;
    // after a slow load the first frame can carry a time before start(): never step backwards
    const dt = Math.max(0, Math.min(.05, (now - last) / 1000)); last = now;
    shared.time.value += calm ? 0 : dt;
    const k = 1 - Math.exp(-dt * 7), target = pieces.find(p => p.c.id === hot);
    if (fly) {
      fly.t = Math.min(1, fly.t + dt / (calm ? .01 : fly.time));
      const e = ease(fly.t);
      lon = fly.lon + turn(fly.to[0] - fly.lon) * Math.min(1, e * 1.25); lat = fly.lat + (fly.to[1] - fly.lat) * Math.min(1, e * 1.25);
      zoom = fly.zoom + (fly.to[2] - fly.zoom) * e - (fly.hop ? .34 * Math.sin(Math.PI * e) : 0);
      if (fly.deep) deep = e;
      if (fly.mark && fly.t > (fly.deep ? .72 : .52)) { const m = fly.mark; fly.mark = null; m(); }
      if (fly.t === 1) { const d = fly.done; fly = null; idleFor = 0; if (d) d(); }
    } else if (api.docked) {
      const c = target.c, t = shared.time.value;
      lon += turn(c.lon - aside - lon) * (1 - Math.exp(-dt * .9)); lat += ((c.dock ?? c.lat * .6) - lat) * (1 - Math.exp(-dt * .9)); void t; // dock: the latitude the globe stops at while the window is open (Russia's body is far north)
    } else if (!drag) {
      lon += vLon * dt; lat += vLat * dt; const f = Math.exp(-dt * 2.6); vLon *= f; vLat *= f;
      idleFor += dt;
      if (target) {
        // a listed country swings to the front; one under the pointer only leans toward the viewer
        const pull = api.pull ? 2.4 : 0;
        lon += turn(target.c.lon - lon) * (1 - Math.exp(-dt * pull)); lat += (target.c.lat * .75 - lat) * (1 - Math.exp(-dt * pull));
        idleFor = 0;
      } else if (idleFor > 1.2 && !calm) {
        // drift slowly over the countries with music, from the Americas to Japan and back
        const goal = 36 + 100 * Math.sin(shared.time.value * .05 - .55), s = Math.min(1, (idleFor - 1.2) / 3);
        lon += turn(goal - lon) * (1 - Math.exp(-dt * .55 * s)); lat += (10 - lat) * (1 - Math.exp(-dt * .4 * s));
      }
    }
    lat = Math.max(-70, Math.min(70, lat)); lon = turn(lon);
    spin.rotation.y = -(lon + 90) * RAD; tilt.rotation.x = lat * RAD;
    const r = (R + (DR - R) * zoom) * (1 + 4.2 * deep * deep), x = cx + (DX - cx) * zoom + (W / 2 - cx) * deep * (1 - zoom), y = cy + (DY - cy) * zoom + (H / 2 - cy) * deep * (1 - zoom);
    camera.position.z = Math.sqrt(1 + (H / 2 / (r * Math.tan(15 * RAD))) ** 2);
    camera.setViewOffset(W, H, W / 2 - x, H / 2 - y, W, H);
    const pr = renderer.getPixelRatio();
    sky.material.uniforms.mid.value.set(x * pr, (H - y) * pr); sky.material.uniforms.size.value.set(W * pr, H * pr); sky.material.uniforms.rad.value = r * pr;
    pieces.forEach((p, i) => {
      const up = p.c.id === hot ? 1 : 0, high = p.c.lift * (1 - .6 * zoom), spring = 1 - Math.exp(-dt * (up ? 9 : 6));
      p.vel = ((p.vel || 0) + ((up ? high : .006) - p.lift) * 190 * dt) * Math.exp(-dt * 15);
      p.lift += calm ? (up ? high : .006) - p.lift : p.vel * dt * 3.2;
      p.size += (p.c.size[up] - p.size) * spring;
      p.u.lift.value = Math.max(.002, p.lift); p.u.size.value = p.size;
      earthU.glow.value[i] += (up - earthU.glow.value[i]) * k;
    });
    shared.dim.value += ((api.docked ? 1.45 : hot ? 1 : 0) - shared.dim.value) * k; shared.still.value += ((api.docked ? 1 : 0) - shared.still.value) * k;
    scene.updateMatrixWorld();
    camera.updateMatrixWorld();
    renderer.render(scene, camera);
    on.onFrame(pieces.map(p => ({ id: p.c.id, hot: p.c.id === hot, ...place(p) })), zoom);
    if (api.docked) canvas.style.cursor = pointer && !fly && ![null, hot].includes(under(pointer.x, pointer.y)) ? "pointer" : "default";
    else if (pointer && !drag && !fly && !api.locked) { const id = under(pointer.x, pointer.y); if (id !== hot) hover(id, false); }
  };

  const where = e => { const b = canvas.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
  canvas.addEventListener("pointerdown", e => {
    if (fly) return; const p = where(e); drag = { ...p, t: performance.now() }; moved = 0; vLon = vLat = 0; canvas.setPointerCapture(e.pointerId); canvas.style.cursor = "grabbing";
  });
  canvas.addEventListener("pointermove", e => {
    const p = where(e); if (e.pointerType === "mouse") { pointer = p; if (!api.docked) api.locked = false; }
    if (!drag || api.docked) return;
    const dx = p.x - drag.x, dy = p.y - drag.y, now = performance.now(), dt = Math.max(.008, (now - drag.t) / 1000), s = 57 / R;
    moved += Math.abs(dx) + Math.abs(dy); lon -= dx * s; lat += dy * s; vLon = -dx * s / dt * .6; vLat = dy * s / dt * .6; idleFor = 0;
    if (moved > 8 && hot) hover(null);
    drag = { ...p, t: now };
  });
  const drop = e => {
    if (!drag) return; drag = null; canvas.style.cursor = "grab";
    if (moved < 9 && e.type === "pointerup") { vLon = vLat = 0; const p = where(e), id = under(p.x, p.y); if (id) on.onPick(id); else if (hot && !api.docked) hover(null); }
  };
  canvas.addEventListener("pointerup", drop); canvas.addEventListener("pointercancel", drop);
  canvas.addEventListener("pointerleave", () => { pointer = null; if (!drag && !fly && !api.locked) hover(null); });
  new ResizeObserver(size).observe(canvas);

  const api = {
    locked: false, pull: false, docked: false, ready: Promise.all([r1, r2]),
    hover(id) { if (api.docked) return; api.locked = !!id; hover(id, true); },
    dock(id, mark) {
      const c = countries.find(c => c.id === id), hop = api.docked; hover(id, true); api.locked = api.docked = true; drag = null; api.start();
      fly = { t: 0, time: hop ? 1.2 : 1.35, lon, lat, zoom, hop, to: [c.lon - aside, c.lat * .6, 1], mark };
    },
    dive(id, mark) {
      const c = countries.find(c => c.id === id); hover(id, true); api.locked = api.docked = true; drag = null; api.start();
      fly = { t: 0, time: 1.25, lon, lat, zoom, deep: true, to: [c.lon, c.lat, 0], mark };
    },
    mini(yes) { small = yes; deep = 0; zoom = yes ? 1 : 0; if (yes) fly = null; size(); },
    home() {
      api.locked = api.docked = false; pointer = null; hover(null); api.start();
      fly = { t: 0, time: 1.3, lon, lat, zoom, to: [lon, lat * .6, 0] };
    },
    place(id) { return place(pieces.find(p => p.c.id === id)); },
    look(a, b) { lon = a; lat = b; },
    start() { if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); } },
    stop() { running = false; }
  };
  size();
  return api;
}
