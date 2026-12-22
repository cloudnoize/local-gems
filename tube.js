// Real songs, played by YouTube's own player. It answers to the same calls as SOUND, so the radio can use either.
// YouTube asks for a player that stays visible, at least 200 pixels on each side, and a page that has an address (not file://).
const TUBE = (() => {
  let yt = null, boot = null, state = -1, id = null, volume = .8, onEnd = null, onChange = null, onFail = null, ticket = 0, at = 0, again = 0;
  const idle = () => {}, ask = (f, d) => { try { return yt && yt[f] ? yt[f]() ?? d : d; } catch { return d; } };
  const start = () => boot ||= new Promise((ok, no) => {
    const s = document.createElement("script"), late = setTimeout(() => no("slow"), 15000);
    window.onYouTubeIframeAPIReady = () => {
      const box = document.createElement("div"); document.querySelector("#tube").replaceChildren(box);
      yt = new YT.Player(box, { width: "100%", height: "100%", playerVars: { playsinline: 1, rel: 0, origin: location.origin }, events: {
        onReady: () => { clearTimeout(late); yt.setVolume(volume * 100); ok(); },
        onStateChange: e => { state = e.data; (onChange || idle)(); if (state === 0 && id) (onEnd || idle)(); },
        // 5 is a stumble of the player itself, not a song that may not be played here: load it once more where it stopped
        onError: e => { const now = performance.now(); if (e.data === 5 && id && now - again > 20000) { again = now; yt.loadVideoById({ videoId: id, startSeconds: at }); } else { (onFail || idle)(e.data); dispatchEvent(new CustomEvent("refused", { detail: id })); } } } });
    };
    s.src = "https://www.youtube.com/iframe_api"; s.onerror = () => { clearTimeout(late); no("offline"); }; document.head.append(s);
  }).catch(e => { boot = null; throw e; });
  return {
    // play now, or only get ready when the page has not been touched yet (browsers block sound until then)
    async load(video, now) {
      const mine = ++ticket; id = video; state = -1; at = 0; again = -1e9;
      if (location.protocol === "file:") return (onFail || idle)("file");
      try { await start(); } catch (e) { if (mine === ticket) (onFail || idle)(e); return; }
      if (mine === ticket) now ? yt.loadVideoById(video) : yt.cueVideoById(video);
    },
    ready: () => start(), // the API, for another player on the page
    play() { ask("playVideo"); }, pause() { ask("pauseVideo"); },
    stop() { ticket++; id = null; state = -1; ask("stopVideo"); },
    seek(t) { if (yt && id) yt.seekTo(Math.max(0, Math.min(this.length - .5, t)), true); },
    get time() { const t = id && state !== -1 ? ask("getCurrentTime", 0) : 0; if (t > 0) at = t; return t; }, get length() { return id && state !== -1 ? ask("getDuration", 0) : 0; },
    get playing() { return state === 1 || state === 3; }, get paused() { return state === 2; }, get id() { return id; },
    set volume(v) { volume = v; if (yt && yt.setVolume) yt.setVolume(v * 100); },
    set ended(f) { onEnd = f; }, set changed(f) { onChange = f; }, set failed(f) { onFail = f; },
    // A page can't hear YouTube's sound, so the ring moves on its own while a song plays.
    level() { const t = performance.now() / 1000; return state === 1 ? .42 + .16 * Math.sin(t * 2.1) + .12 * Math.sin(t * 5.3 + 1) : 0; },
    bands(into) { const t = performance.now() / 1000; for (let i = 0; i < into.length; i++) into[i] = state === 1 ? Math.max(0, (.5 + .28 * Math.sin(t * 2.7 + i * .55) + .22 * Math.sin(t * 4.9 - i * .31)) * (1 - i / into.length * .55)) : 0; return into; },
    shape: n => Array(n).fill(.14)
  };
})();
