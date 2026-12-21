// Addresses: "#" is the globe, "#greece" opens Greece's radio over it, "#greece-rock" opens it with that station on,
// "#greece-mix" plays from all of Greece's stations at random, "#mix" from every country (the world mix).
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
  let dial = 0, aim = 0, turning = null, spot = null, shown = 0; const bands = new Float32Array(48);

  // ---- globe ------------------------------------------------------------------
  tags.innerHTML = countries.map(c => `<div class="tag" data-id="${c.id}" style="--c:${c.color}"><b>${esc(c.name)}</b><span dir="auto">${c.native === c.name ? "" : esc(c.native)}</span></div>`).join("");
  $("#places").innerHTML = countries.map(c => `<a href="#${c.id}" data-id="${c.id}" style="--c:${c.color}"><i></i>${esc(c.name)}</a>`).join("");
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
  $("#how-open").onclick = () => $("#how").showModal();
  $("#how").addEventListener("click", e => { if (e.target === $("#how")) $("#how").close(); });

  // ---- the radio: built once, filled per country ---------------------------------
  deck.innerHTML = `
    <div class="bar"><h2><span id="land"></span><span id="native" dir="auto"></span></h2>
      <button class="pill" id="station" type="button" aria-haspopup="listbox" aria-expanded="false" aria-controls="menu"><i></i><span>Stations</span>${ICON.down}</button>
      <button class="pill" id="close" type="button" aria-label="Close the radio">${ICON.shut}</button></div>
    <ul id="menu" class="glass" role="listbox" aria-label="Station" tabindex="-1" hidden></ul>
    <div class="view"><canvas id="stage" aria-hidden="true"></canvas><div id="video" hidden><div id="tube"></div><p id="oops" role="alert" hidden></p></div><div class="dial" aria-hidden="true"></div>
      <div class="glass sheet" id="story" role="region" aria-label="Story" tabindex="0"></div><div class="glass sheet" id="list" role="region" aria-label="Playlist"></div></div>
    <div class="foot"><div class="now" aria-live="polite"></div>
      <div class="after" role="group" aria-label="What plays next" hidden><span>Up next</span><button type="button" data-stay="0"></button><button type="button" data-stay="1"></button><a class="pill" id="channel" target="_blank" rel="noopener"></a></div>
      <div class="wave"><span id="gone">0:00</span><canvas id="wave" role="slider" tabindex="0" aria-label="Position in the song" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"></canvas><span id="left">0:00</span></div></div>
    <div class="keys"><label class="vol">${ICON.loud}<input id="volume" type="range" min="0" max="100" value="80" aria-label="Volume"></label>
      <div class="move"><button id="back" type="button" aria-label="Previous">${ICON.back}</button><button id="play" type="button" aria-label="Play">${ICON.play}</button><button id="next" type="button" aria-label="Next">${ICON.next}</button></div>
      <div class="tabs"><button class="pill" type="button" data-tab="story" aria-expanded="false" aria-controls="story">Story</button><button class="pill" type="button" data-tab="list" aria-expanded="false" aria-controls="list">Playlist</button></div></div>`;
  const ring = deck.querySelector(".dial"), list = () => genre === "mix" ? queue : stations[here + "-" + genre] || [];
  try { stage = makeStage($("#stage")); } catch (e) { console.warn("No 3D scene here.", e); }

  const tab = id => { for (const b of deck.querySelectorAll("[data-tab]")) { const on = b.dataset.tab === id && b.getAttribute("aria-expanded") !== "true"; b.setAttribute("aria-expanded", on); $("#" + b.dataset.tab).classList.toggle("on", on); } };
  for (const b of deck.querySelectorAll("[data-tab]")) b.onclick = () => tab(b.dataset.tab);
  $("#close").onclick = () => { location.hash = ""; };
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
  station.onkeydown = e => { if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); open(true); } };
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
    for (let i = 0; i < n; i++) { const u = (i + .5) / n, near = Math.exp(-(((u - done) * n / 7) ** 2)), a = shape ? shape[Math.min(shape.length - 1, u * shape.length | 0)] : .06, k = Math.max(3, Math.min(h, (a * .62 + near * level * .45) * h)); g.fillStyle = shape && u <= done ? country(here).color : "#d8f4f54d"; g.beginPath(); g.roundRect(i * 5 + 1, (h - k) / 2, 3, k, 1.5); g.fill(); }
    $("#gone").textContent = clock(at || 0); $("#left").textContent = clock(all || 0); wave.setAttribute("aria-valuenow", Math.round(done * 100));
  }

  // the country's name, colour, scene and ring
  function wear(id) {
    const c = country(id); genres = offer(id); G = genres.length; deck.style.setProperty("--c", c.color); $("#beam").style.color = c.color; deck.setAttribute("aria-label", c.name + " radio"); document.title = c.name + " – Other Countries";
    ring.innerHTML = genres.map((g, i) => `<button type="button" tabindex="-1" data-i="${i}">${esc(i || !tour ? g.name : "World mix")}</button>`).join("");
    $("#land").textContent = c.name; $("#native").textContent = c.native === c.name ? "" : c.native; if (stage) stage.show(id, c.color);
    menu.innerHTML = genres.map(g => `<li role="option" id="o-${g.id}" aria-selected="false"><span>${esc(g.name)}${g.id === "local" ? `<small>${esc(c.local)}</small>` : g.id === "mix" ? "<small>All stations, in random order</small>" : ""}</span>${ICON.eq}</li>`).join(""); return c;
  }
  function dress(id) {
    const c = wear(id); station.querySelector("span").textContent = "Stations"; menu.hidden = true; station.setAttribute("aria-expanded", "false");
    $(".now").className = "now"; $(".now").innerHTML = `<p class="n"></p><div><p class="a">Turn the ring</p><p class="b">or pick a station to start the music</p></div>`;
    $(".after").hidden = $("#video").hidden = true; tab(""); for (const b of deck.querySelectorAll("#back, #next, [data-tab]")) b.disabled = true; shape = null; aim = 0; face();
  }
  const face = () => { const p = S.playing; $("#play").innerHTML = p ? ICON.pause : ICON.play; $("#play").setAttribute("aria-label", p ? "Pause" : "Play"); deck.classList.toggle("playing", p); };
  const toggle = () => { if (S.playing) S.pause(); else S.play(); face(); };
  const hush = () => { SOUND.stop(); TUBE.stop(); };
  SOUND.ended = TUBE.ended = () => next(); TUBE.changed = () => { if (S !== TUBE) return; if (TUBE.playing) fails = 0; face(); };

  function tune(g) {
    genre = g; index = 0; aim = genres.findIndex(x => x.id === g); const name = genres[aim].name, c = country(here);
    station.querySelector("span").textContent = tour ? "World mix" : name; [...menu.children].forEach((li, i) => li.setAttribute("aria-selected", i === aim && !tour));
    for (const b of deck.querySelectorAll("button:disabled")) b.disabled = false;
    if (g === "mix") { if (!tour) queue = []; } else lines(g === "local" ? "Local music from " + c.name : name + " from " + c.name, list(), t => t.idea ? "<i>Suggested</i>" : "");
    hush(); SOUND.tuning(); index = 0; go(0, 620);
  }
  const lines = (title, L, note) => { $("#list").innerHTML = `<h3>${esc(title)}</h3><ol>${L.map((t, i) => `<li><button type="button" data-n="${i}"><em>${i + 1}</em><span><b dir="auto">${esc(t.latin || t.name)}</b><small dir="auto">${esc(t.songs ? t.songs[t.first || 0][1] : t.songLatin || t.song)}</small></span>${note(t)}${ICON.eq}</button></li>`).join("")}</ol>`; };

  // ---- the mixes: a random genre, then a random artist who has not been on yet, then any of their songs ----------
  const any = a => a[Math.random() * a.length | 0], who = t => t.latin || t.name, kind = t => kinds.find(k => k.id === t.kind).name, fresh = {}; let unseen = [];
  function deal(c) {
    const last = queue[queue.length - 1], all = () => kinds.flatMap(k => (stations[c + "-" + k.id] || []).filter(t => t.songs).map(t => ({ t, k: k.id })));
    if (!(fresh[c] || []).length) { fresh[c] = all(); if (last && fresh[c].length > 1) fresh[c] = fresh[c].filter(x => who(x.t) !== who(last)); }
    const k = any([...new Set(fresh[c].map(x => x.k))]), { t } = any(fresh[c].filter(x => x.k === k)); fresh[c] = fresh[c].filter(x => who(x.t) !== who(t));
    return { ...t, kind: k, country: c, first: Math.random() * t.songs.length | 0 };
  }
  // the world mix visits every country once, in random order, before any comes round again
  const abroad = () => { const last = queue.length ? queue[queue.length - 1].country : null; if (!unseen.length) unseen = countries.map(c => c.id); const c = any(unseen.length > 1 ? unseen.filter(c => c !== last) : unseen); unseen = unseen.filter(x => x !== c); return c; };
  const fill = n => { while (queue.length <= n) queue.push(deal(tour ? abroad() : here)); };
  $("#list").onclick = e => { const b = e.target.closest("button"); if (b) go(+b.dataset.n); };
  // what the screen says about the artist and the song that is on
  function tell(from) {
    const t = list()[index], s = t.songs && t.songs[song], now = $(".now"); now.style.setProperty("--from", from);
    const mix = genre === "mix", title = s ? s[1] : t.song, gloss = s ? [t.latin, s[2]].filter(Boolean).join(", ") : t.latin ? t.latin + ", " + t.songLatin : "";
    now.innerHTML = `<p class="n">${mix ? "" : index + 1}</p><div><p class="a" dir="auto">${esc(t.name)}</p><p class="b">${mix ? `<i class="kind">${esc(kind(t))}</i>` : ""}<bdi>${esc(title)}</bdi>${gloss ? `<small>${esc(gloss)}</small>` : ""}</p></div>`; now.classList.remove("swap"); void now.offsetWidth; now.classList.add("swap");
    deck.querySelectorAll("#list button").forEach((b, j) => { if (j === index) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current"); });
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
  // the choice under the title: what follows this song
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

  async function go(i, wait = 0) {
    const mix = genre === "mix"; if (mix) { if (i < 0) return S.seek(0); fill(i + 1); }
    const L = list(); if (!L.length) return; const n = (i + L.length) % L.length, t = L[n], mine = ++ticket, from = i < index ? "-40px" : "40px"; index = n; song = t.first || 0; stay = false;
    if (tour && t.country !== here) { here = t.country; wear(here); aim = 0; lit(here); if (globe) globe.dock(here, deck.classList.contains("open") ? null : () => rise(null)); }
    if (mix) lines(tour ? "World mix" : "Mix from " + country(here).name, L.slice(0, Math.max(n + 1, L.length - 1)), t => `<i>${esc(tour ? country(t.country).name : kind(t))}</i>`);
    hush(); S = t.songs ? TUBE : SOUND; shape = null; $("#oops").hidden = true; tell(from); story(); choice(); face();
    if (t.songs) { await new Promise(ok => setTimeout(ok, wait)); if (mine !== ticket) return; shape = TUBE.shape(200); TUBE.load(t.songs[song][0], touched()); return; }
    const [b] = await Promise.all([SOUND.tune(here, genre, n), new Promise(ok => setTimeout(ok, wait))]);
    if (mine !== ticket) return;
    SOUND.load(b); shape = SOUND.shape(200); if (touched()) SOUND.play(); face();
    setTimeout(() => mine === ticket && SOUND.tune(here, genre, (n + 1) % L.length), 400);
  }

  const run = now => {
    if (!here) return; loop = requestAnimationFrame(run); const l = S.level(); shown += (l - shown) * (l > shown ? .5 : .14); S.bands(bands);
    dial += (aim - dial) * (calm ? 1 : .13);
    if (stage) { stage.frame(now, shown, bands, dial); stage.spots(G, dial).forEach(([x, y, f], i) => { const b = ring.children[i], on = Math.round(dial) === i, half = b.offsetWidth / 2, wide = $("#stage").clientWidth, X = Math.max(half + 6, Math.min(wide - half - 6, x)), room = Math.max(0, 1 - Math.abs(X - x) / 46); b.style.transform = `translate(-50%,-50%) translate(${X.toFixed(1)}px,${Math.min(y, $("#stage").clientHeight - 19).toFixed(1)}px)`; const see = Math.max(0, Math.min(1, (f - .12) * 2.2) * room); b.style.opacity = see.toFixed(2); b.style.visibility = see < .3 ? "hidden" : ""; b.classList.toggle("at", on); }); }
    drawWave(shown);
  };

  // ---- opening and closing --------------------------------------------------------
  // the radio grows out of the country
  function rise(from) { if (!here) return; deck.hidden = false; const d = rect(), p = spot || { x: d.x, y: d.y + d.h / 2 }; deck.style.setProperty("--ox", p.x - d.x + "px"); deck.style.setProperty("--oy", p.y - d.y + "px"); void deck.offsetWidth; deck.classList.add("open"); if (!from) station.focus({ preventScroll: true }); }
  function enter(id) {
    const from = here; here = id; genre = null; ticket++; hush(); dress(id); lit(id); world.classList.add("docked"); cancelAnimationFrame(loop);
    const up = () => { if (here === id) rise(from); };
    if (globe) globe.dock(id, from ? null : up); if (from || !globe) up(); loop = requestAnimationFrame(run);
  }
  function leave() {
    const was = here; here = null; genre = null; tour = false; ticket++; hush(); cancelAnimationFrame(loop); document.title = "Other Countries"; world.classList.remove("docked"); deck.classList.remove("open"); lit(null); spot = null; if (globe) globe.home();
    setTimeout(() => { if (!here) deck.hidden = true; }, calm ? 0 : 460); if (deck.contains(document.activeElement)) document.activeElement.blur(); return was;
  }
  function route() {
    if (location.hash === "#mix") { if (tour) return; tour = true; queue = []; unseen = []; fill(0); enter(queue[0].country); tune("mix"); return; }
    const been = tour; tour = false; const h = decodeURIComponent(location.hash.slice(1)), c = countries.find(c => h === c.id || h.startsWith(c.id + "-")), g = c && offer(c.id).find(g => h === c.id + "-" + g.id);
    if (!c) { if (here) leave(); return; }
    if (here !== c.id || been) enter(c.id);
    if (g && genre !== g.id) tune(g.id); else if (!g && genre) { genre = null; ticket++; hush(); dress(c.id); }
  }
  addEventListener("hashchange", route);
  addEventListener("keydown", e => {
    if (!here || e.metaKey || e.ctrlKey || e.altKey) return; const el = document.activeElement;
    if (e.key === "Escape") { if (deck.querySelector(".sheet.on")) tab(""); else location.hash = ""; }
    else if (el.tagName === "INPUT") return;
    else if (genre && e.key === "ArrowRight") next(); else if (genre && e.key === "ArrowLeft") back();
    else if (genre && e.key === " " && !/^(BUTTON|A)$/.test(el.tagName)) { e.preventDefault(); toggle(); }
  });
  if (globe) globe.start();
  route();
  window.GEMS = { get state() { return { tour, queue: queue.map(t => [t.country, t.kind, who(t), t.first]), here, genre, index, song, stay, video: TUBE.id, playing: S.playing, time: S.time, length: S.length, dial, aim }; }, globe, stage };
}
