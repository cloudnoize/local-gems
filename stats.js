// Visitor counts, kept by GoatCounter: no cookies, nothing personal. lib/count.js is its own script, served from here.
// COUNTER is the account's name at goatcounter.com. Empty: nothing is counted. Only the public address counts, never localhost.
// To leave your own visits out, open https://othercountries.world/#toggle-goatcounter once in each of your browsers.
// Pages: "/", "/israel", "/israel-rock". Events: "played Israel: Mashina" after half a minute of a song, "refused Israel: Mashina (id)" when YouTube won't play it here,
// "shared Israel: Mashina" when someone shares a song, "came by a link: Israel: Mashina" when a shared link is opened.
(() => {
  const COUNTER = "othercountries", HOME = "othercountries.world";
  if (!COUNTER || location.hostname !== HOME) return;
  window.goatcounter = { no_onload: true, no_events: true, endpoint: `https://${COUNTER}.goatcounter.com/count` };
  const { countries, genres, stations } = CONTENT, heard = new Set(), count = x => window.goatcounter.count && window.goatcounter.count(x);
  // the country and the artist of a video, as they are written in Latin letters
  const whose = id => { for (const [k, list] of Object.entries(stations)) for (const a of list) if (a.songs && a.songs.some(s => s[0] === id)) { const c = countries.find(c => k.startsWith(c.id + "-")); return `${c ? c.name : k}: ${a.latin || a.name}`; } return id; };
  let last = null;
  const page = () => {
    const h = decodeURIComponent(location.hash.slice(1).split("?")[0]), c = countries.find(c => h === c.id || h.startsWith(c.id + "-")), g = c && genres.find(g => h === c.id + "-" + g.id), path = "/" + (g ? h : c ? c.id : "");
    if (path === last) return; last = path; count({ path, title: c ? c.name + (g ? ", " + g.name : "") : "The globe" });
  };
  const s = document.createElement("script"); s.src = "lib/count.js"; s.async = true;
  s.onload = () => {
    page(); addEventListener("hashchange", page);
    setInterval(() => { const id = TUBE.id; if (id && TUBE.playing && TUBE.time > 30 && !heard.has(id)) { heard.add(id); count({ path: "played " + whose(id), title: id, event: true }); } }, 5000);
    addEventListener("shared", e => count({ path: "shared " + whose(e.detail), title: e.detail, event: true }));
    const a = window.GEMS && GEMS.arrived; if (a) count({ path: "came by a link: " + (a.song ? whose(a.song) : "a drive"), title: a.song || a.drive, event: true });
    addEventListener("refused", e => count({ path: `refused ${whose(e.detail)} (${e.detail})`, title: e.detail, event: true }));
  };
  document.head.append(s);
})();
