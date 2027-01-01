// Addresses: "#" is the globe, "#greece" opens Greece's radio over it, "#greece-rock" opens it with that station on,
// "#greece-mix" plays from all of Greece's stations at random, "#mix" from every country (the world mix).
// A shared link adds what was on: "#greece-rock?song=<video>&drive=<video>&t=<seconds>" opens that song first, with that drive in the window from that moment.
// A country with a city in CITIES opens as a drive inside the radio, in place of its small scene; a button makes it the full-screen drive.
{
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const { countries, stations } = CONTENT, country = id => countries.find(c => c.id === id);
  const kinds = CONTENT.genres, has = id => kinds.filter(g => stations[id + "-" + g.id]); // the genres this country has a station for
  const MIX = { id: "mix", name: "Mix" }, offer = id => [MIX, ...has(id)]; // the ring: the mix first, then the stations
  let genres = CONTENT.genres, G = genres.length;
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const world = $("#world"), deck = $("#deck"), tags = $("#tags"), ray = $("#beam polygon"), fade = $("#ray");
  const ICON = {
    back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5h2.6v14H5zM20 5.600v12.800L9 12z"/></svg>', next: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16.400 5H19v14h-2.600zM4 5.600v12.800L15 12z"/></svg>',
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.500 4.500v15L20 12z"/></svg>', pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.500 5h4v14h-4zM13.500 5h4v14h-4z"/></svg>',
    down: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9l7 7 7-7" fill="none" stroke="currentColor" stroke-width="2.400" stroke-linecap="round" stroke-linejoin="round"/></svg>', shut: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round"/></svg>',
    loud: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM15.500 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/></svg>', eq: '<span class="eq" aria-hidden="true"><b></b><b></b><b></b></span>'
  };
  let globe = null, stage = null, here = null, genre = null, index = 0, volume = .8, ticket = 0, loop = 0, shape = null;
  let S = SOUND, song = 0, stay = false; // S: what is playing, the placeholder tunes or YouTube. stay: go on with this artist
  let tour = false, queue = [], fails = 0; // tour: the world mix is on. queue: what a mix has played, and the next one
  let drive = null, car = false, ride = false, big = false, trip = 0; const veil = $("#veil");
  let dial = 0, aim = 0, turning = null, spot = null, shown = 0; const bands = new Float32Array(48);
  let want = null, arrived = null, pend = null; // want: what a shared link asks for, until the radio has it. pend: a song picked from all the songs

  // ---- globe ------------------------------------------------------------------
  tags.innerHTML = countries.map(c => `<div class="tag" data-id="${c.id}" style="--c:${c.color}"><b>${esc(c.name)}</b><span dir="auto">${c.native === c.name ? "" : esc(c.native)}</span></div>`).join("");
  $("#places").innerHTML = [...countries].sort((a, b) => a.name.localeCompare(b.name)).map(c => `<a href="#${c.id}" data-id="${c.id}" style="--c:${c.color}"><i></i>${esc(c.name)}</a>`).join("");
  const named = new Set(), wide = {}, gauge = () => { for (const t of tags.children) wide[t.dataset.id] = t.firstElementChild.offsetWidth; }; gauge(); document.fonts.ready.then(gauge);
  const lit = id => { for (const a of $("#places").children) a.classList.toggle("on", a.dataset.id === (here || id)); };
  const rect = () => { const s = getComputedStyle(deck), px = k => parseFloat(s[k]) || 0; return { x: px("left"), y: px("top"), w: deck.offsetWidth, h: deck.offsetHeight }; };
  function link(p) {
    // the light from the country to the nearest edge of the radio
    if (!here || deck.hidden) return; const d = rect(), side = innerWidth >= 860, r = 30;
    ray.setAttribute("points", side ? `${p.x},${p.y} ${d.x + 2},${d.y + r} ${d.x + 2},${d.y + d.h - r}` : `${p.x},${p.y} ${d.x + r},${d.y + 2} ${d.x + d.w - r},${d.y + 2}`);
    fade.setAttribute("x1", p.x); fade.setAttribute("y1", p.y); fade.setAttribute("x2", side ? d.x : p.x); fade.setAttribute("y2", side ? p.y : d.y);
  }
  try {
    globe = makeGlobe($("#globe"), countries, {
      onHover: lit, onPick: id => { if (id !== here) location.hash = id; },
      onFrame(list, zoom) {
        const kept = []; // names that fit: where two would touch, the one shown before stays
        for (const p of [...list].sort((a, b) => b.hot - a.hot || (named.has(b.id) - named.has(a.id)) || b.facing - a.facing)) {
          const w = p.hot ? 0 : (wide[p.id] || 60) / 2 + 5, fits = p.facing > .12 && kept.every(q => Math.abs(q.x - p.x) > q.w + w || Math.abs(q.y - p.y) > 25); if (fits) { kept.push({ x: p.x, y: p.y, w }); named.add(p.id); } else named.delete(p.id);
        }
        for (const p of list) {
          const t = tags.querySelector(`[data-id=${p.id}]`), near = Math.max(0, Math.min(1, (p.facing - .12) * 5)) * (p.hot || named.has(p.id) ? 1 : 0);
          const show = here ? (p.hot ? 0 : near) : near * (1 - Math.min(1, zoom * 3)) * (p.hot || !list.some(q => q.hot) ? 1 : 0);
          t.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px)`; t.style.opacity = show.toFixed(2); t.classList.toggle("on", p.hot && !here);
          if (p.id === here) { spot = { x: p.mx, y: p.my }; link(spot); }
        }
      }
    });
    globe.ready.then(() => world.classList.add("ready"));
  } catch (e) { world.classList.add("flat", "ready"); console.warn("No 3D here, showing the list only.", e); }
  for (const a of $("#places").children) {
    const on = () => globe && globe.hover(a.dataset.id), off = () => globe && !here && globe.hover(null);
    a.addEventListener("pointerenter", e => e.pointerType === "mouse" && on()); a.addEventListener("pointerleave", off); a.addEventListener("focus", on); a.addEventListener("blur", off);
  }
  $("#how-open").onclick = () => { shut(); $("#how").showModal(); };
  // the country menu over the bottom bar
  const drop = $("#drop"), chooser = $("#chooser"), shut = () => { drop.hidden = true; chooser.setAttribute("aria-expanded", "false"); if (globe && !here) globe.hover(null); };
  chooser.onclick = e => { e.stopPropagation(); if (!drop.hidden) return shut(); drop.hidden = false; chooser.setAttribute("aria-expanded", "true"); drop.scrollTop = 0; if (!e.detail) $("#places a").focus({ preventScroll: true }); }; // the keyboard lands in the list; a tap only opens it
  drop.addEventListener("click", e => { if (e.target.closest("a")) shut(); });
  addEventListener("pointerdown", e => { if (!drop.hidden && !e.target.closest("#drop, #chooser")) shut(); });
  addEventListener("keydown", e => { if (e.key === "Escape" && !drop.hidden) { shut(); chooser.focus(); } });
  drop.addEventListener("keydown", e => { const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); const A = [...drop.querySelectorAll("a, button")], i = A.indexOf(document.activeElement); A[Math.max(0, Math.min(A.length - 1, i + d))].focus(); });
  $("#how").addEventListener("click", e => { if (e.target === $("#how")) $("#how").close(); });

  // ---- the radio: built once, filled per country ---------------------------------
  deck.innerHTML = `
    <canvas id="road" aria-hidden="true"></canvas><p id="tip">${matchMedia("(pointer: coarse)").matches ? "Take the wheel: hold the road and slide" : "Take the wheel: arrow keys drive, N plays the next song, T travels on"}</p><p id="town" aria-live="polite"></p><button id="onward" hidden></button><a id="osm" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">Map © OpenStreetMap contributors</a><div id="panel" aria-hidden="true"></div>
    <button id="home" type="button"><span id="tiny"></span><b>Back to globe</b></button>
    <div class="bar"><h2><span id="land"></span><span id="native" dir="auto"></span></h2>
      <button class="pill" id="station" type="button" aria-haspopup="listbox" aria-expanded="false" aria-controls="menu"><i></i><span>Stations</span>${ICON.down}</button>
      <button class="pill" id="close" type="button" aria-label="Close the radio">${ICON.shut}</button></div>
    <ul id="menu" class="glass" role="listbox" aria-label="Station" tabindex="-1" hidden></ul>
    <div class="view"><canvas id="stage" aria-hidden="true"></canvas><button id="where" type="button" aria-haspopup="true" aria-expanded="false" aria-controls="spots" title="Go somewhere else"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-6.5-5.8-6.5-11a6.5 6.5 0 0 1 13 0c0 5.2-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/></svg><span></span><svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button><div id="spots" role="menu" hidden></div><div id="real" hidden><div id="realtube"></div></div><div id="realbar" role="slider" tabindex="0" aria-label="Move through the video" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" hidden><i><b></b></i><span></span></div><button id="big" type="button" aria-label="Full-screen drive"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg></button><div class="dash"><div class="cockpit" aria-hidden="true"><div class="gauges"><div class="gauge" id="speed"><svg viewBox="0 0 100 100"><path class="track" d="M13.6 71A42 42 0 1 1 86.4 71"/><path class="fill" pathLength="100" d="M13.6 71A42 42 0 1 1 86.4 71"/></svg><b>0</b><small>km/h</small></div><div class="gauge" id="rpm"><svg viewBox="0 0 100 100"><path class="track" d="M13.6 71A42 42 0 1 1 86.4 71"/><path class="fill" pathLength="100" d="M13.6 71A42 42 0 1 1 86.4 71"/></svg><b>0.8</b><small>rpm</small></div></div>
      <svg class="wheel" viewBox="-150 -150 300 300"><g><circle class="rim" r="132"/><circle class="edge" r="141"/><circle class="edge" r="123"/><path class="spoke" d="M-126 -9H-40Q-30 -9 -26 -2V9H-126ZM126 -9H40Q30 -9 26 -2V9H126Z"/><path class="spoke" d="M-16 26H16L12 126H-12Z"/><circle class="hub" r="34"/><circle class="logo" r="7"/></g></svg></div>
      <div class="screen"><div id="video" hidden><div id="tube"></div><p id="oops" role="alert" hidden></p></div></div></div><div class="dial" aria-hidden="true"></div>
      <div class="glass sheet" id="story" role="region" aria-label="Story" tabindex="0"></div><div class="glass sheet" id="list" role="region" aria-label="Playlist"></div></div>
    <div class="foot"><div class="now" aria-live="polite"></div>
      <div class="after" role="group" aria-label="What plays next" hidden><span>Up next</span><button type="button" data-stay="0"></button><button type="button" data-stay="1"></button><a class="pill" id="channel" target="_blank" rel="noopener"></a></div>
      <div class="wave"><span id="gone">0:00</span><canvas id="wave" role="slider" tabindex="0" aria-label="Position in the song" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"></canvas><span id="left">0:00</span></div></div>
    <div class="keys"><label class="vol">${ICON.loud}<input id="volume" type="range" min="0" max="100" value="80" aria-label="Volume"></label>
      <div class="move"><button id="back" type="button" aria-label="Previous">${ICON.back}</button><button id="play" type="button" aria-label="Play">${ICON.play}</button><button id="next" type="button" aria-label="Next">${ICON.next}</button></div>
      <div class="tabs"><button class="pill" type="button" data-tab="story" aria-expanded="false" aria-controls="story" title="Story"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.01"/></svg><span>Story</span></button><button class="pill" type="button" data-tab="list" aria-expanded="false" aria-controls="list" title="Playlist"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h10"/></svg><span>Playlist</span></button><button class="pill" type="button" id="share" title="Share"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 14.5V3.5M7.5 8 12 3.5 16.5 8M7 11.5H5.5v9h13v-9H17"/></svg><span>Share</span></button></div></div>
    <p id="note" role="status" aria-live="polite" hidden></p>
    <div id="band" role="radiogroup" aria-label="Station"></div>`;
  const ring = deck.querySelector(".dial"), list = () => genre === "mix" ? queue : stations[here + "-" + genre] || [];
  const chips = ring, kids = () => [...ring.children]; // the ring's buttons are made again for every country
  try { if (typeof makeStage === "function") stage = makeStage($("#stage")); } catch (e) { console.warn("No 3D scene here.", e); }
  // the playlist panel: this station, or every song of the country (the user, 2027-01-01: A to Z by the song's name, then the artist, in sections by genre)
  $("#list").innerHTML = `<div class="seg" role="tablist" aria-label="Which songs"><button type="button" role="tab" data-mode="st" aria-selected="true">Station</button><button type="button" role="tab" data-mode="all" aria-selected="false">All songs</button></div><div id="pane-st"></div><div id="pane-all" hidden></div>`;

  const tab = id => { for (const b of deck.querySelectorAll("[data-tab]")) { const on = b.dataset.tab === id && b.getAttribute("aria-expanded") !== "true"; b.setAttribute("aria-expanded", on); $("#" + b.dataset.tab).classList.toggle("on", on); } };
  for (const b of deck.querySelectorAll("[data-tab]")) b.onclick = () => tab(b.dataset.tab);
  $("#close").onclick = $("#home").onclick = () => { location.hash = ""; };
  // next and previous follow the choice: the next artist in the station, or more from this one until the songs run out
  // a mix can begin in the middle of an artist's songs: from there it goes round until all of them have been on
  const songs = () => (list()[index] || {}).songs || [], first = () => (list()[index] || {}).first || 0, after = () => { const n = (song + 1) % (songs().length || 1); return n === first() ? -1 : n; };
  const next = () => stay && after() >= 0 ? sing(after()) : go(index + 1), back = () => stay && song !== first() ? sing((song - 1 + songs().length) % songs().length, "-40px") : go(index - 1);
  $("#back").onclick = back; $("#next").onclick = next; for (const b of deck.querySelectorAll("[data-stay]")) b.onclick = () => { stay = b.dataset.stay === "1"; choice(); };
  $("#play").onclick = () => genre ? toggle() : pick(Math.round(aim));
  const loud = v => { volume = v; SOUND.volume = TUBE.volume = v; $("#volume").style.setProperty("--v", v * 100 + "%"); }; $("#volume").oninput = e => loud(e.target.value / 100); loud(.8);

  // choosing a station: the menu, a name on the ring, or turning the ring
  const pick = i => { SOUND.wake(); const h = here + "-" + genres[i].id; if (location.hash.slice(1) === h) tune(genres[i].id); else location.hash = h; };
  const menu = $("#menu"), station = $("#station"); let at = 0;
  const point = i => { const items = [...menu.children]; at = (i + G) % G; items.forEach((x, j) => x.classList.toggle("at", j === at)); menu.setAttribute("aria-activedescendant", items[at].id); };
  const open = yes => { menu.hidden = !yes; station.setAttribute("aria-expanded", yes); if (yes) { point(Math.round(aim)); menu.focus({ preventScroll: true }); } };
  const choose = i => { open(false); station.focus({ preventScroll: true }); pick(i); };
  station.onpointerdown = e => { if (!menu.hidden) e.preventDefault(); }; station.onclick = () => open(menu.hidden);
  station.onkeydown = e => { if (!car && (e.key === "ArrowDown" || e.key === "ArrowUp")) { e.preventDefault(); open(true); } };
  menu.onkeydown = e => {
    if (e.key === "ArrowDown") point(at + 1); else if (e.key === "ArrowUp") point(at - 1); else if (e.key === "Home") point(0); else if (e.key === "End") point(G - 1);
    else if (e.key === "Enter" || e.key === " ") choose(at); else if (e.key === "Escape") { open(false); station.focus(); } else if (e.key === "Tab") { open(false); return; } else return;
    e.preventDefault(); e.stopPropagation();
  };
  menu.onpointermove = e => { const li = e.target.closest("li"); if (li) point([...menu.children].indexOf(li)); };
  menu.onclick = e => { const li = e.target.closest("li"); if (li) choose([...menu.children].indexOf(li)); };
  menu.onblur = e => { if (e.relatedTarget !== station) open(false); };
  ring.onclick = e => { const b = e.target.closest("button"); if (b && !(tour && b.dataset.i === "0")) pick(+b.dataset.i); };
  const st = $("#stage");
  st.onpointerdown = e => { turning = { x: e.clientX, from: aim, moved: 0 }; st.setPointerCapture(e.pointerId); st.classList.add("turning"); };
  st.onpointermove = e => { if (!turning) return; const d = e.clientX - turning.x; turning.moved = Math.max(turning.moved, Math.abs(d)); aim = Math.max(-.35, Math.min(G - .65, turning.from - d / (stage ? stage.gap : 120))); };
  st.onpointerup = st.onpointercancel = e => { if (!turning) return; const t = turning, i = Math.max(0, Math.min(G - 1, Math.round(aim))); turning = null; st.classList.remove("turning"); aim = i; if (e.type === "pointercancel") { aim = Math.round(t.from); return; } if (t.moved > 8 && (genres[i].id !== genre)) pick(i); };

  // position in the song
  const wave = $("#wave"), clock = s => `${s / 60 | 0}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
  const seek = e => { const b = wave.getBoundingClientRect(); S.seek(S.length * Math.max(0, Math.min(1, (e.clientX - b.left) / b.width))); }; let seeking = false;
  wave.onpointerdown = e => { seeking = true; wave.setPointerCapture(e.pointerId); seek(e); }; wave.onpointermove = e => seeking && seek(e); wave.onpointerup = wave.onpointercancel = () => { seeking = false; };
  wave.onkeydown = e => { const d = { ArrowRight: 5, ArrowLeft: -5 }[e.key]; if (d) { e.preventDefault(); e.stopPropagation(); S.seek(S.time + d); } };
  function drawWave(level) {
    const w = wave.clientWidth, h = wave.clientHeight, r = Math.min(2, devicePixelRatio || 1); if (!w) return; if (wave.width !== Math.round(w * r)) { wave.width = Math.round(w * r); wave.height = Math.round(h * r); }
    const g = wave.getContext("2d"), n = Math.floor(w / 5), all = S.length, at = S.time, done = all ? at / all : 0; g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, w, h);
    // a thin line: the played part in the station's colour, a dot where the song is (the user, 2026-12-22: cleaner)
    const y = h / 2, x = Math.max(4, Math.min(w - 4, done * w)), col = getComputedStyle(deck).getPropertyValue("--c").trim() || "#fff"; void n; void level;
    g.lineCap = "round"; g.lineWidth = 2; g.strokeStyle = "#d8f4f52e"; g.beginPath(); g.moveTo(4, y); g.lineTo(w - 4, y); g.stroke();
    if (all) { g.strokeStyle = col; g.beginPath(); g.moveTo(4, y); g.lineTo(x, y); g.stroke(); g.fillStyle = "#fff"; g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); }
    $("#gone").textContent = clock(at || 0); $("#left").textContent = clock(all || 0); wave.setAttribute("aria-valuenow", Math.round(done * 100));
  }

  // the country's name, colour, scene and ring
  function wear(id) {
    const c = country(id); genres = offer(id); G = genres.length; deck.style.setProperty("--c", c.color); $("#beam").style.color = c.color; deck.setAttribute("aria-label", c.name + " radio"); document.title = c.name + " – Other Countries";
    ring.innerHTML = genres.map((g, i) => `<button type="button" tabindex="${car ? 0 : -1}" data-i="${i}">${esc(i || !tour ? g.name : "World mix")}</button>`).join("");
    band.innerHTML = genres.map((g, i) => `<button type="button" role="radio" aria-checked="false" tabindex="${i ? -1 : 0}" data-i="${i}">${esc(i || !tour ? g.name : "World mix")}</button>`).join("");
    $("#land").textContent = c.name; $("#native").textContent = c.native === c.name ? "" : c.native; if (stage && !wheels(id)) stage.show(id, c.color);
    if (!$("#pane-all").hidden) allSongs(); // the list of all songs follows the country
    menu.innerHTML = genres.map(g => `<li role="option" id="o-${g.id}" aria-selected="false"><span>${esc(g.name)}${g.id === "local" ? `<small>${esc(c.local)}</small>` : g.id === "mix" ? "<small>All stations, in random order</small>" : ""}</span>${ICON.eq}</li>`).join(""); return c;
  }
  function dress(id) {
    const c = wear(id); station.querySelector("span").textContent = "Stations"; deck.classList.remove("tuned"); mark(-1); menu.hidden = true; station.setAttribute("aria-expanded", "false");
    $(".now").className = "now"; $(".now").innerHTML = `<p class="n"></p><div><p class="a">${wheels(id) || films(id) ? "Pick a station" : "Turn the ring"}</p><p class="b">${wheels(id) ? "The music sets the speed" : "or pick a station to start the music"}</p></div>`;
    $(".after").hidden = $("#video").hidden = true; tab(""); for (const b of deck.querySelectorAll("#back, #next, [data-tab], #share")) b.disabled = true; shape = null; aim = 0; if (drive) drive.say(""); face();
  }
  // the station buttons under the video (the user, 2026-12-22: "I want the stations to be radio buttons below the video"): one is always on
  const band = $("#band"), mark = i => [...band.children].forEach((b, j) => { b.setAttribute("aria-checked", j === i); b.tabIndex = j === (i < 0 ? 0 : i) ? 0 : -1; });
  band.onclick = e => { const b = e.target.closest("button"); if (b && !(tour && b.dataset.i === "0")) pick(+b.dataset.i); };
  band.onkeydown = e => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); e.stopPropagation(); const B = [...band.children], i = (Math.max(0, B.indexOf(document.activeElement)) + d + B.length) % B.length; B[i].focus(); pick(i); };
  const face = () => { const p = S.playing; $("#play").innerHTML = p ? ICON.pause : ICON.play; $("#play").setAttribute("aria-label", p ? "Pause" : "Play"); deck.classList.toggle("playing", p); };
  const toggle = () => { if (S.playing) S.pause(); else S.play(); face(); };
  const hush = () => { SOUND.stop(); TUBE.stop(); };
  SOUND.ended = TUBE.ended = () => next(); TUBE.changed = () => { if (S !== TUBE) return; if (TUBE.playing) fails = 0; face(); };

  function tune(g) {
    genre = g; index = 0; aim = genres.findIndex(x => x.id === g); const name = genres[aim].name, c = country(here);
    station.querySelector("span").textContent = tour ? "World mix" : name; [...menu.children].forEach((li, i) => li.setAttribute("aria-selected", i === aim && !tour)); mark(aim); deck.classList.add("tuned");
    for (const b of deck.querySelectorAll("button:disabled")) b.disabled = false;
    if (g === "mix") { if (!tour) { queue = []; const f = want && want.song && found(want.song, here); if (f) queue.push(seed(f)); } } else lines(g === "local" ? "Local music from " + c.name : name + " from " + c.name, list(), t => t.idea ? "<i>Suggested</i>" : "");
    // a shared link: its song first, in the station it was heard on
    const w = g !== "mix" && want && want.song, n = w ? list().findIndex(t => t.songs && t.songs.some(s => s[0] === w)) : -1;
    hush(); SOUND.tuning(); index = 0; if (n >= 0) go(n, 620, list()[n].songs.findIndex(s => s[0] === w)); else go(0, 620);
  }
  const lines = (title, L, note) => { $("#pane-st").innerHTML = `<h3>${esc(title)}</h3><ol>${L.map((t, i) => `<li><button type="button" data-n="${i}"><em>${i + 1}</em><span><b dir="auto">${esc(t.latin || t.name)}</b><small dir="auto">${esc(t.songs ? t.songs[t.first || 0][1] : t.songLatin || t.song)}</small></span>${note(t)}${ICON.eq}</button></li>`).join("")}</ol>`; };

  // ---- the mixes: a random genre, then a random artist who has not been on yet, then any of their songs ----------
  const any = a => a[Math.random() * a.length | 0], who = t => t.latin || t.name, kind = t => kinds.find(k => k.id === t.kind).name, fresh = {}; let unseen = [];
  const pool = c => kinds.flatMap(k => (stations[c + "-" + k.id] || []).filter(t => t.songs).map(t => ({ t, k: k.id })));
  function deal(c) {
    const last = queue[queue.length - 1];
    if (!(fresh[c] || []).length) { fresh[c] = pool(c); if (last && fresh[c].length > 1) fresh[c] = fresh[c].filter(x => who(x.t) !== who(last)); }
    const k = any([...new Set(fresh[c].map(x => x.k))]), { t } = any(fresh[c].filter(x => x.k === k)); fresh[c] = fresh[c].filter(x => who(x.t) !== who(t));
    return { ...t, kind: k, country: c, first: Math.random() * t.songs.length | 0 };
  }
  // a shared song: where it is (in one country, or anywhere), and the mix's first entry made of it; the mix then deals the others
  function found(id, only) {
    for (const c of only ? [only] : countries.map(c => c.id)) for (const { t, k } of pool(c)) { const n = t.songs.findIndex(s => s[0] === id); if (n >= 0) return { t, k, c, n }; }
    return null;
  }
  const seed = f => { fresh[f.c] = (fresh[f.c] && fresh[f.c].length ? fresh[f.c] : pool(f.c)).filter(x => who(x.t) !== who(f.t)); return { ...f.t, kind: f.k, country: f.c, first: f.n }; };
  // the world mix visits every country once, in random order, before any comes round again
  const abroad = () => { const last = queue.length ? queue[queue.length - 1].country : null; if (!unseen.length) unseen = countries.map(c => c.id); const c = any(unseen.length > 1 ? unseen.filter(c => c !== last) : unseen); unseen = unseen.filter(x => x !== c); return c; };
  const fill = n => { while (queue.length <= n) queue.push(deal(tour ? abroad() : here)); };
  $("#list").onclick = e => { const b = e.target.closest("button"); if (!b) return; if (b.dataset.mode) pane(b.dataset.mode); else if (b.dataset.id) hear(b.dataset.g, b.dataset.id); else if (b.dataset.n) go(+b.dataset.n); };
  // every song of the country: titles as written, in their own alphabet's order (Latin first, then Greek, Cyrillic, Hebrew, Arabic and so on), then by artist
  const coll = new Intl.Collator("en", { sensitivity: "base", numeric: true, ignorePunctuation: true }), fold = s => String(s || "").toLowerCase().normalize("NFKD").replace(/\p{M}/gu, "");
  let allFor = null;
  function pane(m) { for (const b of $("#list").querySelectorAll("[data-mode]")) b.setAttribute("aria-selected", b.dataset.mode === m); $("#pane-st").hidden = m !== "st"; $("#pane-all").hidden = m !== "all"; if (m === "all") allSongs(); $("#list").scrollTop = 0; }
  function allSongs() {
    if (allFor === here) return; allFor = here; const c = country(here), box = $("#pane-all"), say = n => n + " songs, A to Z in each genre";
    const parts = has(here).map(g => { const rows = []; for (const t of stations[here + "-" + g.id] || []) for (const s of t.songs || []) rows.push({ id: s[0], title: s[1], gloss: s[2], t }); rows.sort((a, b) => coll.compare(a.title, b.title) || coll.compare(who(a.t), who(b.t))); return { g, rows }; });
    const n = parts.reduce((k, p) => k + p.rows.length, 0);
    box.innerHTML = `<h3>All songs from ${esc(c.name)}</h3><label class="find"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg><input type="search" placeholder="Find a song or an artist" aria-label="Find a song or an artist" autocomplete="off"></label><p class="count">${say(n)}</p>`
      + parts.map(({ g, rows }) => `<section><h4>${esc(g.name)} <small>${rows.length}</small></h4><ol>${rows.map(r => `<li data-k="${esc(fold([r.title, r.gloss, r.t.name, r.t.latin].join(" ")))}"><button type="button" data-id="${esc(r.id)}" data-g="${g.id}"><span><b dir="auto">${esc(r.title)}</b><small><bdi>${esc(r.t.name)}</bdi>${r.t.latin ? " · " + esc(r.t.latin) : ""}</small>${r.gloss ? `<small class="gl">${esc(r.gloss)}</small>` : ""}</span>${ICON.eq}</button></li>`).join("")}</ol></section>`).join("")
      + `<p class="none" hidden>No song or artist by that name in ${esc(c.name)}.</p>`;
    box.querySelector("input").oninput = e => { const q = fold(e.target.value.trim()); let shown = 0; for (const s of box.querySelectorAll("section")) { let k = 0; for (const li of s.querySelectorAll("li")) { const on = !q || li.dataset.k.includes(q); li.hidden = !on; k += on; } s.hidden = !k; shown += k; } box.querySelector(".none").hidden = shown > 0; box.querySelector(".count").textContent = q ? shown + (shown === 1 ? " song" : " songs") + " found" : say(n); };
    markAll();
  }
  const markAll = () => { const s = songs()[song], id = s && s[0], box = $("#pane-all"); for (const x of box.querySelectorAll("[aria-current]")) x.removeAttribute("aria-current"); const b = id && box.querySelector(`[data-id="${CSS.escape(id)}"]`); if (b) b.setAttribute("aria-current", "true"); };
  // a song picked there plays in its own station; the drive in the window stays
  function hear(g, id) {
    if (genre === g && !tour) { const L = list(), n = L.findIndex(t => t.songs && t.songs.some(s => s[0] === id)); if (n >= 0) go(n, 0, L[n].songs.findIndex(s => s[0] === id)); return; }
    pend = id; location.hash = here + "-" + g;
  }
  // in the car a long name gets smaller letters instead of being cut
  const snug = () => { const a = $(".now .a"); a.style.fontSize = ""; if (car && a.scrollWidth > a.clientWidth) a.style.fontSize = Math.max(15, parseFloat(getComputedStyle(a).fontSize) * a.clientWidth / a.scrollWidth * .97) + "px"; };
  // what the screen says about the artist and the song that is on
  function tell(from) {
    const t = list()[index], s = t.songs && t.songs[song], now = $(".now"); now.style.setProperty("--from", from);
    const mix = genre === "mix", title = s ? s[1] : t.song, gloss = s ? [t.latin, s[2]].filter(Boolean).join(", ") : t.latin ? t.latin + ", " + t.songLatin : "";
    now.innerHTML = `<p class="n">${mix ? "" : index + 1}</p><div><p class="a" dir="auto">${esc(t.name)}</p><p class="b">${mix ? `<i class="kind">${esc(kind(t))}</i>` : ""}<bdi>${esc(title)}</bdi>${gloss ? `<small>${esc(gloss)}</small>` : ""}</p></div>`; now.classList.remove("swap"); void now.offsetWidth; now.classList.add("swap"); snug();
    deck.querySelectorAll("#pane-st button").forEach((b, j) => { if (j === index) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current"); }); markAll();
  }
  const out = (label, to) => `<a href="${esc(to)}" target="_blank" rel="noopener">${esc(label)}</a>`, short = t => t.latin || t.name;
  function story() {
    const t = list()[index];
    $("#story").innerHTML = t.songs
      ? `<h3 dir="auto">${esc(short(t))}</h3><p class="mean">${t.latin ? `<bdi>${esc(t.name)}</bdi>` : ""}${t.idea ? "<i>Suggested, not confirmed yet</i>" : ""}</p><p class="why">${esc(t.why)}</p><p>${esc(t.who)}</p><p class="go">${out(t.channel[0], t.channel[1])}</p>${t.tips ? `<h4>Who recommends them</h4><ul class="tips">${t.tips.map(s => `<li>${out(s[0], s[1])}<span>${esc(s[2])}</span></li>`).join("")}</ul>` : ""}
        <h4>Songs</h4><ol class="songs">${t.songs.map((s, i) => `<li><button type="button" data-song="${i}"><span><b dir="auto">${esc(s[1])}</b>${s[2] || !i && t.year ? `<small>${esc([s[2], i ? "" : t.year].filter(Boolean).join(", "))}</small>` : ""}</span>${ICON.eq}</button></li>`).join("")}</ol><p class="from">Facts from ${t.sources.map(s => out(s[0], s[1])).join(", ")}</p>`
      : `<h3 dir="auto">${esc(short(t))}</h3><p class="mean">“${esc(t.meaning)}”, ${esc(t.year)}</p><p class="why">${esc(t.why)}</p><p>${esc(t.who)}</p><h4>Why you haven't met them</h4><p>${esc(t.hidden)}</p><blockquote><p dir="auto">${esc(t.line)}</p><footer>${esc(t.lineEn)}</footer></blockquote>`;
    $("#story").scrollTop = 0;
  }
  // the choice under the title: both play at once; the bright one is also what follows when the song ends
  function choice() {
    const L = list(), t = L[index], real = !!t.songs, row = $(".after"); row.hidden = $("#video").hidden = !real; if (!real) return;
    const [a, b] = row.querySelectorAll("button"), n = L[(index + 1) % L.length], s = t.songs[after()]; if (!s) stay = false;
    a.innerHTML = `<b>Next artist</b><small dir="auto">${esc(short(n) + (tour && n.country ? ", " + country(n.country).name : ""))}</small>`; b.innerHTML = `<b>Same artist</b><small dir="auto">${s ? esc(s[1]) : "That was the last song"}</small>`; b.disabled = !s;
    a.setAttribute("aria-pressed", !stay); b.setAttribute("aria-pressed", stay); $("#channel").textContent = t.channel[1].includes("/channel/") ? "YouTube channel" : "Search YouTube"; $("#channel").href = t.channel[1]; $("#channel").setAttribute("aria-label", short(t) + ": " + t.channel[0]);
    deck.querySelectorAll("[data-song]").forEach((x, i) => { if (i === song) x.setAttribute("aria-current", "true"); else x.removeAttribute("aria-current"); });
  }
  const touched = () => navigator.userActivation ? navigator.userActivation.hasBeenActive : true;
  TUBE.failed = why => {
    if (S !== TUBE || !TUBE.id) return; const s = songs()[song], mine = ticket; face(); $("#oops").hidden = false;
    // a mix moves on by itself when YouTube refuses a song, unless song after song is refused
    if (genre === "mix" && typeof why === "number" && ++fails < 5) setTimeout(() => mine === ticket && go(index + 1), 3000);
    $("#oops").innerHTML = `${why === "file" ? `Songs can't play when the page is opened as a file. Double-click start.command in the site's folder, then <a href="http://localhost:8123/${esc(location.hash)}">continue here</a>.` : why === "offline" || why === "slow" ? "YouTube can't be reached. Check the connection, then choose the song again." : "YouTube won't play this one here."} ${out("Open it on YouTube", "https://www.youtube.com/watch?v=" + s[0])}`;
  };
  // another song by the same artist
  function sing(n, from = n < song ? "-40px" : "40px") { ticket++; song = n; tell(from); choice(); $("#oops").hidden = true; TUBE.load(songs()[n][0], touched()); face(); }
  $("#story").addEventListener("click", e => { const b = e.target.closest("[data-song]"); if (b) { stay = +b.dataset.song > 0; sing(+b.dataset.song); } });

  async function go(i, wait = 0, start) {
    const mix = genre === "mix"; if (mix) { if (i < 0) return S.seek(0); fill(i + 1); }
    const L = list(); if (!L.length) return; const n = (i + L.length) % L.length, t = L[n], mine = ++ticket, from = i < index ? "-40px" : "40px"; index = n; song = start >= 0 ? start : t.first || 0; stay = false;
    if (tour && t.country !== here) { here = t.country; wear(here); aim = 0; lit(here); if (globe) globe.dock(here, deck.classList.contains("open") ? null : () => rise(null)); }
    if (mix) lines(tour ? "World mix" : "Mix from " + country(here).name, L.slice(0, Math.max(n + 1, L.length - 1)), t => `<i>${esc(tour ? country(t.country).name : kind(t))}</i>`); if (drive) drive.say(mix ? kind(t) : genres.find(g => g.id === genre).name);
    hush(); S = t.songs ? TUBE : SOUND; shape = null; $("#oops").hidden = true; tell(from); story(); choice(); face();
    if (t.songs) { await new Promise(ok => setTimeout(ok, wait)); if (mine !== ticket) return; shape = TUBE.shape(200); TUBE.load(t.songs[song][0], touched()); return; }
    const [b] = await Promise.all([SOUND.tune(here, genre, n), new Promise(ok => setTimeout(ok, wait))]);
    if (mine !== ticket) return;
    SOUND.load(b); shape = SOUND.shape(200); if (touched()) SOUND.play(); face();
    setTimeout(() => mine === ticket && SOUND.tune(here, genre, (n + 1) % L.length), 400);
  }

  // the trip: the name of a place when the car gets there, and the way to the next one
  let townWas = "", onWas = ""; const trek = () => { const t = drive.title, o = drive.onward; if (t !== townWas) { townWas = t; const p = $("#town"); if (t) p.textContent = t; p.classList.toggle("on", !!t); } if (o !== onWas) { onWas = o; const b = $("#onward"); if (o) b.textContent = o + " →"; b.hidden = !o; } };
  const run = now => {
    if (!here) return; loop = requestAnimationFrame(run); const l = S.level(); shown += (l - shown) * (l > shown ? .5 : .14); S.bands(bands);
    dial += (aim - dial) * (calm ? 1 : .13);
    if (real.on) realSync();
    if (car || ride) { if (!real.on) drive.frame(now, shown, bands, S.playing ? true : S.paused ? false : null); const at = drive.state.id; if (!real.on && at && at !== placed && PLACES[at]) { placed = at; where.querySelector("span").textContent = PLACES[at].title; if (!spots.hidden) showSpots(true); } if (car && drive.seated !== seated) seat(drive.seated); kids().forEach((b, i) => b.classList.toggle("at", genres[i].id === genre)); if (car) trek(); }
    else if (stage && !deck.classList.contains("ride")) { stage.frame(now, shown, bands, dial); stage.spots(G, dial).forEach(([x, y, f], i) => { const b = kids()[i], on = Math.round(dial) === i, half = b.offsetWidth / 2, wide = $("#stage").clientWidth, X = Math.max(half + 6, Math.min(wide - half - 6, x)), room = Math.max(0, 1 - Math.abs(X - x) / 46); b.style.transform = `translate(-50%,-50%) translate(${X.toFixed(1)}px,${Math.min(y, $("#stage").clientHeight - 19).toFixed(1)}px)`; const see = Math.max(0, Math.min(1, (f - .12) * 2.2) * room); b.style.opacity = see.toFixed(2); b.style.visibility = see < .3 ? "hidden" : ""; b.classList.toggle("at", on); }); }
    drawWave(shown); side(); if (deck.classList.contains("real")) dash(now);
  };
  // the dashboard under the road: the wheel turns a little with the road, the dials follow the music (0 when it stops)
  const dial$ = id => ({ fill: $(`#${id} .fill`), num: $(`#${id} b`), v: 0 }), SP = dial$("speed"), RP = dial$("rpm"), wheelG = $(".wheel g");
  function dash(now) {
    const go = !!S.playing, low = bands.length ? (bands[0] + bands[1] + bands[2] + bands[3]) / 4 : 0, lv = Math.max(shown, low);
    SP.v += ((go ? 38 + Math.min(1, lv) * 72 : 0) - SP.v) * .04; RP.v += ((go ? 1.4 + Math.min(1, lv) * 3.8 : .8) - RP.v) * .12;
    SP.fill.style.strokeDasharray = `${(SP.v / 160 * 100).toFixed(1)} 100`; SP.num.textContent = Math.round(SP.v);
    RP.fill.style.strokeDasharray = `${(RP.v / 8 * 100).toFixed(1)} 100`; RP.num.textContent = RP.v.toFixed(1);
    const t = now / 1000; wheelG.style.transform = `rotate(${go ? (Math.sin(t * .31) * 5 + Math.sin(t * .83) * 1.6).toFixed(2) : 0}deg)`;
  }
  // with a real drive the song's name and station go beside the song's video, under the road, phone and desktop alike
  const nowBox = $(".now"), foot = $(".foot"), side = () => { const on = innerWidth >= 860 && innerHeight > 520 && deck.classList.contains("real") && !car && $(".view").clientWidth >= 760, box = on ? $(".screen") : foot; if (nowBox.parentNode !== box) { if (on) box.append(nowBox); else foot.prepend(nowBox); } nowBox.classList.toggle("side", on); };

  // ---- opening and closing --------------------------------------------------------
  // A country with a road of its own opens as a drive. The world mix stays in the glass radio until every country has one.
  const wheels = () => false; // the 3D drives are off (2026-12-22)
  const wait = ms => new Promise(ok => setTimeout(ok, calm ? 0 : ms));
  function fit() {
    if (!car) { if (ride) layRide(); return; } const p = $("#panel"), w = innerWidth, h = innerHeight, low = h <= 520, wide = w >= 860 && !low, dash = wide ? p.offsetTop - 18 : low ? h * .47 : p.offsetTop - 6; // offsets, so that the rising of the panel does not count
    deck.style.setProperty("--dash", h - dash + "px"); deck.style.setProperty("--under", h - (wide ? dash - 12 : low ? h - 8 : $(".now").offsetTop) + "px"); drive.layout({ dash, wheelX: wide ? (p.offsetLeft - 10) / 2 : w * .3, wheelR: wide ? Math.min(p.offsetLeft * .46, (h - dash) * .62) : w * .27 }); snug();
  }
  // the controls rise with the cabin, once the car has landed on its road
  let seated = false; const seat = yes => { seated = yes; deck.classList.toggle("seated", yes); deck.classList.remove("settled"); if (yes) setTimeout(() => { if (seated) { deck.classList.add("settled"); if (!calm) tip(true); } }, 750); };
  let due = 0; addEventListener("resize", () => { cancelAnimationFrame(due); due = requestAnimationFrame(fit); });
  // hands on the wheel: the arrow keys or WASD, or a finger on the road: slide to steer, pull down to brake
  const KEYS = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right", KeyW: "up", KeyS: "down", KeyA: "left", KeyD: "right" }; let grip = null, told = 0;
  const tip = on => { $("#tip").classList.toggle("on", on); clearTimeout(told); if (on) told = setTimeout(() => tip(false), 12000); };
  $("#onward").onclick = e => { drive.travel(); e.currentTarget.blur(); };
  const glass = $("#road"); glass.onpointerdown = e => { if (!drive || !car || e.button) return; grip = [e.clientX, e.clientY, e.pointerId]; glass.setPointerCapture(e.pointerId); drive.slide(0, 0); tip(false); if (document.activeElement) document.activeElement.blur(); };
  const letGo = () => { if (grip) { grip = null; drive.slide(null); } }; glass.onpointerup = glass.onpointercancel = letGo; addEventListener("blur", () => { letGo(); if (drive) drive.release(); });
  glass.onpointermove = e => { if (grip) { if (e.pointerId === grip[2]) drive.slide(Math.max(-1, Math.min(1, (e.clientX - grip[0]) / Math.min(150, innerWidth * .28))), (e.clientY - grip[1]) / 90); } };
  async function getIn(id) {
    const mine = ++trip, c = country(id), on = () => mine === trip && here === id; veil.style.setProperty("--c", c.color); veil.firstElementChild.textContent = c.native; deck.classList.remove("open");
    if (globe && !calm && !car) await new Promise(ok => globe.dive(id, ok)); if (!on()) return; veil.classList.add("on"); await wait(260); if (!on()) return;
    try { if (!drive) drive = makeDrive(glass); await drive.show(id, c.color); } catch (e) { console.warn("No drive here, showing the radio instead.", e); drive = false; if (on()) { stepOut(); enter(id); } return; }
    if (!on()) return; car = true; deck.classList.add("car"); deck.hidden = false; $("#tiny").append($("#globe")); if (globe) globe.mini(true); chips.removeAttribute("aria-hidden"); for (const b of kids()) b.tabIndex = 0;
    fit(); drive.start(); seat(drive.seated); void deck.offsetWidth; deck.classList.add("open"); veil.classList.remove("on"); const first = [station, kids()[Math.max(0, genres.findIndex(g => g.id === genre))]].find(x => x.offsetWidth); if (first) first.focus({ preventScroll: true });
  }
  function stepOut() {
    veil.classList.remove("on"); if (!car) return; car = false; drive.release(); tip(false); deck.classList.remove("car", "open"); deck.hidden = true; world.prepend($("#globe")); if (globe) globe.mini(false); chips.setAttribute("aria-hidden", "true"); for (const b of kids()) { b.tabIndex = -1; b.classList.remove("at"); }
  }
  // the drive inside the pop-up, in place of the little scene: it drives by itself, the song's video is the car's screen; the button makes it the full-screen drive
  // the car's screen stands in the middle of the dashboard, under the windscreen: the dashboard is as tall as the screen (YouTube asks for at least 200 by 200)
  const view = $(".view"), layRide = () => { if (!drive || !ride) return; const W = view.clientWidth, H = view.clientHeight, scr = $("#video").offsetHeight || 200; view.classList.toggle("low", H < 500); if (W && H) drive.layout({ dash: Math.max(H * .35, H - scr - 22), wheelX: W * .13, wheelR: Math.min(W * .14, H * .3), bonnet: false }); };
  async function rideIn(id, first, which) {
    const mine = ++trip, c = country(id), on = () => mine === trip && here === id && !car; realOut(); deck.classList.add("ride"); view.prepend(glass);
    try { if (!drive) drive = makeDrive(glass); await drive.show(id, c.color, first, which); if (first && drive.state.id !== first) await drive.visit(first, which); } catch (e) { console.warn("No drive here, showing the scene instead.", e); drive = false; if (on()) { rideOut(); if (stage) stage.show(id, c.color); } return; }
    if (!on()) return; ride = true; layRide(); drive.start();
  }
  function rideOut() { realOut(); ride = false; deck.classList.remove("ride"); if (glass.parentNode !== deck) deck.prepend(glass); }
  function goBig() { if (!ride || !drive) return; big = true; ride = false; deck.classList.remove("ride"); deck.prepend(glass); car = true; deck.classList.add("car"); $("#tiny").append($("#globe")); if (globe) globe.mini(true); chips.removeAttribute("aria-hidden"); for (const b of kids()) b.tabIndex = 0; fit(); seat(drive.seated); }
  function goSmall() { if (!car) return; big = false; car = false; drive.release(); tip(false); deck.classList.remove("car", "seated", "settled"); world.prepend($("#globe")); if (globe) { globe.mini(false); globe.dock(here); } for (const b of kids()) b.classList.remove("at"); chips.setAttribute("aria-hidden", "true"); view.prepend(glass); deck.classList.add("ride"); ride = true; layRide(); }
  // where to drive: every place of the country, and the routes of the one you are in (keys 1-9 and shift+1-9 do the same)
  const where = $("#where"), spots = $("#spots"); let placed = "";
  $(".bar h2").after(where); // the place sits under the country's name, off the road
  const legName = (d, n) => { const t = d.tours[n]; return t.name || (Array.isArray(t) ? (t[2] > 0 ? d.go || "There" : "The way back") : "Route " + (n + 1)); };
  function showSpots(on) {
    if (on && (drive && ride || films(here) || skies(here))) { const s = drive && ride ? drive.state : {}, row = (p, n, text, cls) => `<button type="button" role="menuitem" data-p="${p}" data-n="${n}"${cls ? ` class="${cls}"` : ""}>${esc(text)}</button>`;
      const vids = films(here) ? `<p>Real drives · video</p>` + VIDEOS[here].map((v, i) => `<button type="button" role="menuitem" data-v="${i}"${real.on && real.v === v ? ' class="here"' : ""}>${esc(v.title)}<small>filmed by ${esc(v.by)}</small></button>`).join("") : "";
      const air = skies(here) ? `<p>From above · drone</p>` + DRONES[here].map((v, i) => `<button type="button" role="menuitem" data-d="${i}"${real.on && real.v === v ? ' class="here"' : ""}>${esc(v.title)}<small>filmed by ${esc(v.by)}</small></button>`).join("") : "";
      // the real drives first, as they are the default; then the drone films and the 3D drives
      spots.innerHTML = `<p>${esc(country(here).name)}</p>` + vids + air + (wheels(here) && (vids || air) ? `<p>3D drives</p>` : "") + (wheels(here) ? CITIES[here].places : []).filter((p, i, A) => PLACES[p] && A.indexOf(p) === i).map(p => { const d = PLACES[p], me = p === s.id; return row(p, me ? s.tour : 0, d.title, me && !real.on ? "here" : "") + (me && !real.on && d.tours.length > 1 ? `<div class="legs">${d.tours.map((t, n) => row(p, n, legName(d, n), n === s.tour ? "at" : "")).join("")}</div>` : ""); }).join(""); }
    spots.hidden = !on; where.setAttribute("aria-expanded", on);
    const me = on && spots.querySelector(".here"); if (me) spots.scrollTop = Math.max(0, me.offsetTop - spots.clientHeight / 2 + me.offsetHeight / 2);
  }
  where.onclick = e => { e.stopPropagation(); showSpots(spots.hidden); };
  spots.onclick = e => { const b = e.target.closest("button"); e.stopPropagation(); if (!b) return; showSpots(false); where.blur(); if (b.dataset.v) return realIn(VIDEOS[here][+b.dataset.v]); if (b.dataset.d) return realIn(DRONES[here][+b.dataset.d], "drone"); if (!ride) { where.querySelector("span").textContent = PLACES[b.dataset.p].title; where.classList.add("going"); return rideIn(here, b.dataset.p, +b.dataset.n).finally(() => where.classList.remove("going")); } if (real.on) realOut(); const s = drive.state; if (b.dataset.p === s.id && +b.dataset.n === s.tour) return; where.querySelector("span").textContent = PLACES[b.dataset.p].title; where.classList.add("going"); drive.visit(b.dataset.p, +b.dataset.n).finally(() => where.classList.remove("going")); };
  addEventListener("pointerdown", e => { if (!spots.hidden && !spots.contains(e.target) && !where.contains(e.target)) showSpots(false); });
  // a real driving video in the window (proof of concept): YouTube's own player, muted, nothing on top of it; the song's screen stays on the dashboard under it
  const real = { on: false, yt: null, v: null, was: null }, films = id => typeof VIDEOS !== "undefined" && !!(VIDEOS[id] && VIDEOS[id].length), skies = id => typeof DRONES !== "undefined" && !!(DRONES[id] && DRONES[id].length);
  // a country with videos and no 3D drive: the pop-up's window is its first video
  function filmIn(id) { rideOut(); deck.classList.add("ride"); const w = filmed(want && want.drive); if (w) realIn(w.v, w.kind, want.t); else realIn(VIDEOS[id][0]); }
  // a drive asked for by a link: a driving video or a drone film of any country (the world mix moves on while the window stays)
  const filmed = id => { if (!id) return null; for (const [all, kind] of [[VIDEOS, "video"], [typeof DRONES !== "undefined" ? DRONES : {}, "drone"]]) for (const list of Object.values(all)) { const v = list.find(v => v.video === id); if (v) return { v, kind }; } return null; };
  async function realIn(v, kind = "video", from) {
    const at = here, mine = real.n = (real.n || 0) + 1; try { await TUBE.ready(); } catch { return; } if (here !== at || mine !== real.n || !deck.classList.contains("ride") || car) return; // a later choice wins
    real.on = true; real.v = v; real.was = null; deck.classList.add("real"); $("#real").hidden = false; bar.hidden = false; barShow(0, 0, 0); where.querySelector("span").textContent = v.title + " · " + kind;
    if (!real.yt) { const box = document.createElement("div"); $("#realtube").replaceChildren(box); real.yt = new YT.Player(box, { width: "100%", height: "100%", videoId: v.video, playerVars: { playsinline: 1, rel: 0, controls: 0, iv_load_policy: 3, mute: 1, start: from > 0 ? from : v.start, origin: location.origin }, events: { onReady: e => { e.target.mute(); real.was = null; const p = real.pend; real.pend = null; if (p) p(); } } }); }
    // with no song playing the drive waits at its start; pausing a video that is still loading would lose that start
    else { const y = real.yt, go = { videoId: v.video, startSeconds: from > 0 ? from : v.start }, put = () => { if (S.playing) y.loadVideoById(go); else { y.cueVideoById(go); real.was = false; } }; if (y.cueVideoById) put(); else real.pend = put; } // a player not ready yet takes it when it is
  }
  // the time bar under the window: where the video is, click or drag to move, arrow keys jump 30 s; it sits under the player, never on it
  const bar = $("#realbar"), hms = t => { t = Math.max(0, Math.floor(t)); const h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, s = t % 60; return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(s).padStart(2, "0"); };
  let dragging = false;
  function barShow(f, t, d) { bar.style.setProperty("--f", f); bar.querySelector("span").textContent = d ? hms(t) + " / " + hms(d) : ""; bar.setAttribute("aria-valuenow", Math.round(f * 100)); bar.setAttribute("aria-valuetext", d ? hms(t) + " of " + hms(d) : ""); }
  function barTick() { const y = real.yt; if (!real.on || dragging || !y || !y.getDuration) return; const d = y.getDuration() || 0, t = y.getCurrentTime() || 0; barShow(d ? t / d : 0, t, d); }
  setInterval(barTick, 500);
  const barAt = e => { const r = bar.getBoundingClientRect(); return Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)); }, barDur = () => (real.yt && real.yt.getDuration && real.yt.getDuration()) || 0;
  function barGo(f) { const d = barDur(); if (!d) return; real.yt.seekTo(f * d, true); real.aim = f * d; real.aimAt = Date.now(); barShow(f, f * d, d); }
  bar.addEventListener("pointerdown", e => { if (!barDur()) return; dragging = true; bar.setPointerCapture(e.pointerId); bar.classList.add("drag"); const f = barAt(e), d = barDur(); barShow(f, f * d, d); });
  bar.addEventListener("pointermove", e => { if (!dragging) return; const f = barAt(e), d = barDur(); barShow(f, f * d, d); });
  const barUp = e => { if (!dragging) return; dragging = false; bar.classList.remove("drag"); barGo(barAt(e)); };
  bar.addEventListener("pointerup", barUp); bar.addEventListener("pointercancel", () => { dragging = false; bar.classList.remove("drag"); });
  bar.addEventListener("keydown", e => { const d = barDur(), step = { ArrowRight: 30, ArrowLeft: -30, PageUp: 300, PageDown: -300 }[e.key]; if (!d || !step) return; e.preventDefault(); e.stopPropagation(); const from = Date.now() - (real.aimAt || 0) < 1500 ? real.aim : real.yt.getCurrentTime(); barGo(Math.min(1, Math.max(0, (from + step) / d))); });
  function realOut() { if (!real.on) return; real.on = false; deck.classList.remove("real"); $("#real").hidden = true; bar.hidden = true; placed = ""; try { real.yt.pauseVideo(); } catch {} }
  // the drive goes with the music: the video plays while a song plays and stops when it stops
  function realSync() { if (real.hold) return; const go = !!S.playing; if (go === real.was || !real.yt || !real.yt.playVideo) return; real.was = go; try { go ? real.yt.playVideo() : real.yt.pauseVideo(); } catch {} }
  $("#big").onclick = e => { e.currentTarget.blur(); if (car) goSmall(); else goBig(); };
  document.fonts.ready.then(fit);
  // the radio grows out of the country
  function rise(from) { if (!here || car) return; deck.hidden = false; const d = rect(), p = spot || { x: d.x, y: d.y + d.h / 2 }; deck.style.setProperty("--ox", p.x - d.x + "px"); deck.style.setProperty("--oy", p.y - d.y + "px"); void deck.offsetWidth; deck.classList.add("open"); if (!from) station.focus({ preventScroll: true }); }
  function enter(id) {
    const from = here; here = id; genre = null; ticket++; hush(); dress(id); lit(id); world.classList.add("docked"); cancelAnimationFrame(loop);
    if (wheels(id) && big) { rideOut(); getIn(id); loop = requestAnimationFrame(run); return; } trip++; stepOut();
    const up = () => { if (here === id) rise(from); }; if (globe) globe.dock(id, from ? null : up); if (from || !globe) up(); loop = requestAnimationFrame(run); if (films(id)) filmIn(id); else rideOut();
  }
  function leave() {
    rideOut(); const was = here, drove = car || veil.classList.contains("on"); here = null; genre = null; tour = false; ticket++; trip++; hush(); cancelAnimationFrame(loop); document.title = "Other Countries"; world.classList.remove("docked"); deck.classList.remove("open"); lit(null); spot = null;
    if (drove) { veil.classList.add("on"); wait(300).then(() => { if (here) return; stepOut(); if (globe) globe.home(); }); return was; }
    if (globe) globe.home();
    setTimeout(() => { if (!here) deck.hidden = true; }, calm ? 0 : 460); if (deck.contains(document.activeElement)) document.activeElement.blur(); return was;
  }
  function route() {
    // a shared link: remember what it asks for, and keep only the station in the address
    const raw = location.hash.slice(1), q = raw.indexOf("?"), h = decodeURIComponent(q < 0 ? raw : raw.slice(0, q)), ask = new URLSearchParams(q < 0 ? "" : raw.slice(q + 1));
    want = ask.get("song") || ask.get("drive") ? { song: ask.get("song"), drive: ask.get("drive"), t: Math.max(0, +ask.get("t") || 0) } : pend ? { song: pend, keep: true } : null; pend = null;
    if (want && !want.keep) { arrived = arrived || want; history.replaceState(null, "", "#" + h); }
    try { routeTo(h); } finally { want = null; }
  }
  function routeTo(h) {
    if (h === "mix") { if (tour && !want) return; tour = true; queue = []; unseen = []; const f = want && want.song && found(want.song); if (f) { queue.push(seed(f)); unseen = countries.map(c => c.id).filter(c => c !== f.c); } else fill(0); enter(queue[0].country); tune("mix"); return; }
    const been = tour; tour = false; const c = countries.find(c => h === c.id || h.startsWith(c.id + "-")), g = c && offer(c.id).find(g => h === c.id + "-" + g.id);
    if (!c) { if (here) leave(); return; }
    if (here !== c.id || been || (want && !want.keep)) enter(c.id); // a song from the list keeps the radio and its drive
    // a country opens on its mix and plays at once (the user, 2026-12-22); the address says so without a new step in the history
    if (!g) { history.replaceState(null, "", "#" + c.id + "-mix"); if (genre !== "mix") tune("mix"); return; }
    if (genre !== g.id || want) tune(g.id);
  }
  // sharing what is on: the song, its station and the drive in the window, from where the drive is now
  const note = (text, ms = 2600) => { const p = $("#note"); p.textContent = text; p.hidden = false; p.classList.remove("on"); void p.offsetWidth; p.classList.add("on"); clearTimeout(note.t); note.t = setTimeout(() => { p.classList.remove("on"); p.hidden = true; }, ms); };
  function shareLink() {
    const t = list()[index], s = t && t.songs && t.songs[song]; if (!s) return null;
    const q = new URLSearchParams({ song: s[0] }); if (real.on && real.v) { q.set("drive", real.v.video); let at = 0; try { at = real.yt.getCurrentTime() || 0; } catch {} if (at > 1) q.set("t", Math.floor(at)); }
    const url = location.origin + location.pathname + "#" + (tour ? "mix" : here + "-" + genre) + "?" + q;
    const text = `${short(t)}, “${s[1]}”` + " from " + country(t.country || here).name + (real.on && real.v ? ", on the road: " + real.v.title : "") + ". Found on Other Countries";
    return { url, text, song: s[0] };
  }
  $("#share").onclick = async () => {
    const l = shareLink(); if (!l) return; dispatchEvent(new CustomEvent("shared", { detail: l.song }));
    if (navigator.share && matchMedia("(pointer: coarse)").matches) { try { await navigator.share({ title: "Other Countries", text: l.text, url: l.url }); } catch {} return; }
    try { await navigator.clipboard.writeText(l.url); note("Link copied: send it to a friend"); } catch { note(l.url, 12000); }
  };
  addEventListener("hashchange", route);
  addEventListener("keydown", e => {
    if (!here || e.metaKey || e.ctrlKey || e.altKey) return; const el = document.activeElement;
    if (e.key === "Escape") { if (!spots.hidden) { showSpots(false); where.focus(); } else if (deck.querySelector(".sheet.on")) tab(""); else if (car) goSmall(); else location.hash = ""; }
    else if (el.tagName === "INPUT") return;
    else if (car && KEYS[e.code]) { if (el.closest && el.closest("#menu, #wave")) return; e.preventDefault(); drive.steer(KEYS[e.code], true); tip(false); }
    else if ((car || ride) && /^Digit[1-9]$/.test(e.code) && drive.state.id && CITIES[here]) { const n = +e.code.slice(5) - 1, P = CITIES[here].places; if (e.shiftKey) { if (P[n]) drive.visit(P[n], 0); } else drive.visit(drive.state.id, n); } // 1-9: that tour of this place; shift+1-9: that place of the country
    else if (car && e.code === "KeyT" && drive.onward) drive.travel(); else if (car && genre && e.code === "KeyN") next(); else if (car && genre && e.code === "KeyB") back();
    else if (!car && genre && e.key === "ArrowRight") next(); else if (!car && genre && e.key === "ArrowLeft") back();
    else if (genre && e.key === " " && !/^(BUTTON|A)$/.test(el.tagName)) { e.preventDefault(); toggle(); }
  });
  addEventListener("keyup", e => { if (drive && KEYS[e.code]) drive.steer(KEYS[e.code], false); });
  // after a click on the song line or the volume, the arrow keys belong to the car again
  deck.addEventListener("pointerup", e => { if (car && e.target.closest("#wave, input")) document.activeElement.blur(); });
  if (globe) globe.start();
  route();
  window.GEMS = { get arrived() { return arrived; }, get link() { return shareLink(); }, get drive() { return drive; }, get realPlayer() { return real.yt; }, realSync(on) { real.hold = on; }, get real() { try { return real.on && real.yt && real.yt.getPlayerState ? { state: real.yt.getPlayerState(), time: real.yt.getCurrentTime(), muted: real.yt.isMuted(), quality: real.yt.getPlaybackQuality() } : null; } catch { return null; } }, get state() { return { car, tour, queue: queue.map(t => [t.country, t.kind, who(t), t.first]), here, genre, index, song, stay, video: TUBE.id, playing: S.playing, time: S.time, length: S.length, dial, aim }; }, globe, stage };
}
