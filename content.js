// The countries and the genres. The music is in one file per country (israel.js, japan.js and so on): see the top of israel.js for the form.
// A station is one genre in one country: CONTENT.stations["greece-rock"] = [ ...up to 10 artists, number 1 first ]. A country shows only the genres it has a station for.
const CONTENT = {
  genres: [
    { id: "rock", name: "Rock" },
    { id: "songwriters", name: "Songwriters & indie" },
    { id: "pop", name: "Pop" },
    { id: "electronic", name: "Electronic" },
    { id: "house-trance", name: "House & trance" },
    { id: "local", name: "Local" },
    { id: "instrumental", name: "Instrumental" }
  ],
  // lon/lat: where the globe turns to. lift: how far the country rises on hover. size: [resting, hovered].
  // grab: how close the pointer must be, in degrees. reach: the country's own radius, in degrees.
  countries: [
    { id: "argentina", name: "Argentina", native: "Argentina", lon: -65, lat: -37, color: "#ffc93c", lift: .046, size: [1, 1.07], grab: 6, reach: 13,
      local: "Tango, milonga and folklore" },
    { id: "brazil", name: "Brazil", native: "Brasil", lon: -53, lat: -11, color: "#43d97b", lift: .046, size: [1, 1.05], grab: 6, reach: 18,
      local: "Samba, carimbó and Amazon guitar" },
    { id: "france", name: "France", native: "France", lon: 2.5, lat: 46.6, color: "#ff9ad5", lift: .062, size: [1.01, 1.35], grab: 4, reach: 5,
      local: "Breton, Occitan, Corsican and Creole songs" },
    { id: "germany", name: "Germany", native: "Deutschland", lon: 10.4, lat: 51.1, color: "#c9f24b", lift: .062, size: [1.01, 1.4], grab: 3.5, reach: 4.5,
      local: "Liedermacher, old folk songs and dialect" },
    { id: "greece", name: "Greece", native: "Ελλάδα", lon: 23, lat: 38.8, color: "#5cc4ff", lift: .062, size: [1.02, 1.5], grab: 4.2, reach: 4.5,
      local: "Rebetiko and island songs" },
    { id: "israel", name: "Israel", native: "ישראל", lon: 35, lat: 31.4, color: "#ff8a3d", lift: .062, size: [1.35, 3.1], grab: 4.2, reach: 2.6,
      local: "Piyut, Mizrahi and Yemenite songs" },
    { id: "italy", name: "Italy", native: "Italia", lon: 12.5, lat: 42.6, color: "#57dba0", lift: .062, size: [1.01, 1.4], grab: 3.5, reach: 5,
      local: "Naples, Sardinia, Sicily and pizzica" },
    { id: "japan", name: "Japan", native: "日本", lon: 138, lat: 37.5, color: "#ff85b8", lift: .062, size: [1.01, 1.3], grab: 5, reach: 8,
      local: "Okinawan songs, shamisen and ballads" },
    { id: "norway", name: "Norway", native: "Norge", lon: 14, lat: 64.5, color: "#b99aff", lift: .055, size: [1.01, 1.25], grab: 3.5, reach: 7,
      local: "Hardanger fiddles, joik and ballads" },
    { id: "poland", name: "Poland", native: "Polska", lon: 19.3, lat: 52.1, color: "#ff5d6c", lift: .062, size: [1.02, 1.4], grab: 4.5, reach: 4.5,
      local: "Village fiddles and mazurkas" },
    { id: "korea", name: "South Korea", native: "대한민국", lon: 127.8, lat: 36.3, color: "#7ee6ff", lift: .062, size: [1.1, 1.8], grab: 4, reach: 3,
      local: "Pansori, shaman songs and old strings" },
    { id: "sweden", name: "Sweden", native: "Sverige", lon: 16.5, lat: 62, color: "#7fb0ff", lift: .055, size: [1.01, 1.25], grab: 3.5, reach: 6.5,
      local: "Folk fiddles, joik and troubadours" },
    { id: "turkey", name: "Turkey", native: "Türkiye", lon: 35.3, lat: 39, color: "#2fe0c8", lift: .062, size: [1.01, 1.35], grab: 4, reach: 7,
      local: "Bards, saz, clarinet and Istanbul classics" },
    { id: "ukraine", name: "Ukraine", native: "Україна", lon: 31.3, lat: 49, color: "#ffe04a", lift: .062, size: [1.01, 1.3], grab: 4, reach: 7,
      local: "Village voices, bandura and kobza" }
  ],
  stations: {}
};
