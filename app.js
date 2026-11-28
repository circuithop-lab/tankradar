/* ==========================================================================
   TankRadar — Interactive Gas Station & Fuel Price App (E10, E5, Diesel)
   ========================================================================== */

(() => {
  "use strict";

  const DEMO_API_KEY = "00000000-0000-0000-0000-000000000002";
  const TANKERKOENIG_URL = "https://creativecommons.tankerkoenig.de/json/list.php";
  const NOMINATIM_URL = "https://nominatim.openstreetmap.org/search";

  const STORAGE_KEYS = {
    apiKey: "tankradar_api_key",
    gmapsKey: "tankradar_gmaps_key",
    mapViewType: "tankradar_map_view_type",
    favorites: "tankradar_favorites",
    theme: "tankradar_theme",
  };

  // Brand styling accents
  const BRAND_COLORS = {
    aral: { bg: "#005aa9", text: "#ffffff" },
    shell: { bg: "#fbce07", text: "#1e293b" },
    totalenergies: { bg: "#ed1c24", text: "#ffffff" },
    total: { bg: "#ed1c24", text: "#ffffff" },
    esso: { bg: "#d91e2a", text: "#ffffff" },
    jet: { bg: "#ffdd00", text: "#0f172a" },
    hem: { bg: "#00843d", text: "#ffffff" },
    star: { bg: "#e30613", text: "#ffffff" },
    sprint: { bg: "#009ee3", text: "#ffffff" },
    agip: { bg: "#facc15", text: "#0f172a" },
    eni: { bg: "#facc15", text: "#0f172a" },
    avia: { bg: "#dc2626", text: "#ffffff" },
    orlen: { bg: "#d90429", text: "#ffffff" },
    bft: { bg: "#1d4ed8", text: "#ffffff" },
  };

  // Fallback dataset if network/API is unreachable
  const FALLBACK_STATIONS = [
    { id: "fb-1", name: "JET Berlin Frankfurter Allee", brand: "JET", street: "Frankfurter Allee", houseNumber: "180", postCode: 10365, place: "Berlin", lat: 52.5138, lng: 13.4832, isOpen: true },
    { id: "fb-2", name: "Sprint Berlin Kniprodestr.", brand: "Sprint", street: "Kniprodestr.", houseNumber: "25", postCode: 10407, place: "Berlin", lat: 52.5338, lng: 13.4449, isOpen: true },
    { id: "fb-3", name: "HEM Berlin Landsberger Allee", brand: "HEM", street: "Landsberger Allee", houseNumber: "112", postCode: 10369, place: "Berlin", lat: 52.5276, lng: 13.4621, isOpen: true },
    { id: "fb-4", name: "TotalEnergies Berlin Mitte", brand: "TotalEnergies", street: "Margarete-Sommer-Str.", houseNumber: "2", postCode: 10407, place: "Berlin", lat: 52.5308, lng: 13.4409, isOpen: true },
    { id: "fb-5", name: "Aral Tankstelle Holzmarktstr.", brand: "ARAL", street: "Holzmarktstraße", houseNumber: "12", postCode: 10179, place: "Berlin", lat: 52.5141, lng: 13.4214, isOpen: true },
    { id: "fb-6", name: "Shell Berlin Torstraße", brand: "Shell", street: "Torstraße", houseNumber: "94", postCode: 10119, place: "Berlin", lat: 52.5284, lng: 13.4018, isOpen: true },
    { id: "fb-7", name: "Esso Station Alexanderplatz", brand: "Esso", street: "Mollstraße", houseNumber: "19", postCode: 10249, place: "Berlin", lat: 52.5252, lng: 13.4235, isOpen: true },
    { id: "fb-8", name: "Star Tankstelle Prenzlauer Berg", brand: "Star", street: "Prenzlauer Allee", houseNumber: "148", postCode: 10409, place: "Berlin", lat: 52.5431, lng: 13.4272, isOpen: false },
  ];

  // Application State
  const state = {
    lat: 52.5200,
    lng: 13.4050,
    radius: 5,
    fuel: "e10", // 'e10' | 'e5' | 'diesel'
    sort: "price", // 'price' | 'dist'
    openOnly: true,
    favoritesOnly: false,
    apiKey: localStorage.getItem(STORAGE_KEYS.apiKey) || "",
    gmapsKey: localStorage.getItem(STORAGE_KEYS.gmapsKey) || "",
    mapViewType: localStorage.getItem(STORAGE_KEYS.mapViewType) || "map", // 'map' | 'satellite'
    mapEngine: "leaflet", // 'leaflet' | 'google'
    isLiveMode: false,
    stations: [],
    selectedId: null,
    tankLiters: 50,
    favorites: new Set(JSON.parse(localStorage.getItem(STORAGE_KEYS.favorites) || "[]")),
    theme: localStorage.getItem(STORAGE_KEYS.theme) || "light",
    loading: false,
    userLocation: null, // { lat, lng, accuracy }
  };

  // Leaflet instances
  let map = null;
  let tileLayer = null;
  let radiusCircle = null;
  let userLocationMarker = null;
  let userAccuracyCircle = null;
  let markersById = new Map();
  let suppressMoveEnd = false;

  // Google Maps JavaScript API instances
  let gmap = null;
  let gmapLoadedKey = "";
  let gmapRadiusCircle = null;
  let gmapUserMarker = null;
  let gmapUserAccuracyCircle = null;
  let gmapMarkersById = new Map();
  let GMapCircleClass = null;
  let GMapAdvancedMarkerClass = null;

  // DOM References
  const dom = {
    searchForm: document.getElementById("searchForm"),
    locationInput: document.getElementById("locationInput"),
    geolocateBtn: document.getElementById("geolocateBtn"),
    mapGeolocateBtn: document.getElementById("mapGeolocateBtn"),
    workspace: document.getElementById("workspace"),
    mobileViewBtns: document.querySelectorAll(".mobile-view-btn"),
    mapEl: document.getElementById("map"),
    gmapEl: document.getElementById("gmap"),
    mapTypeBtns: document.querySelectorAll(".map-type-btn"),
    apiSettingsBtn: document.getElementById("apiSettingsBtn"),
    modeDot: document.getElementById("modeDot"),
    modeLabel: document.getElementById("modeLabel"),
    refreshBtn: document.getElementById("refreshBtn"),
    themeToggleBtn: document.getElementById("themeToggleBtn"),

    fuelTabs: document.querySelectorAll(".fuel-tab"),
    tabMinE10: document.getElementById("tabMinE10"),
    tabMinE5: document.getElementById("tabMinE5"),
    tabMinDiesel: document.getElementById("tabMinDiesel"),

    radiusSlider: document.getElementById("radiusSlider"),
    radiusValue: document.getElementById("radiusValue"),
    sortSelect: document.getElementById("sortSelect"),
    openOnlyCheckbox: document.getElementById("openOnlyCheckbox"),
    favoritesOnlyCheckbox: document.getElementById("favoritesOnlyCheckbox"),
    stationCount: document.getElementById("stationCount"),

    statLow: document.getElementById("statLow"),
    statAvg: document.getElementById("statAvg"),
    statHigh: document.getElementById("statHigh"),
    statSave: document.getElementById("statSave"),

    stationList: document.getElementById("stationList"),
    lastUpdated: document.getElementById("lastUpdated"),
    searchAreaBtn: document.getElementById("searchAreaBtn"),

    detailDrawer: document.getElementById("detailDrawer"),
    closeDrawerBtn: document.getElementById("closeDrawerBtn"),
    drawerBrand: document.getElementById("drawerBrand"),
    drawerStatus: document.getElementById("drawerStatus"),
    drawerDist: document.getElementById("drawerDist"),
    drawerName: document.getElementById("drawerName"),
    drawerAddress: document.getElementById("drawerAddress"),
    drawerTileE10: document.getElementById("drawerTileE10"),
    drawerTileE5: document.getElementById("drawerTileE5"),
    drawerTileDiesel: document.getElementById("drawerTileDiesel"),
    drawerPriceE10: document.getElementById("drawerPriceE10"),
    drawerPriceE5: document.getElementById("drawerPriceE5"),
    drawerPriceDiesel: document.getElementById("drawerPriceDiesel"),
    calcFuelLabel: document.getElementById("calcFuelLabel"),
    calcLitersVal: document.getElementById("calcLitersVal"),
    tankSlider: document.getElementById("tankSlider"),
    calcTotal: document.getElementById("calcTotal"),
    calcSavings: document.getElementById("calcSavings"),
    drawerNavigateBtn: document.getElementById("drawerNavigateBtn"),
    drawerFavBtn: document.getElementById("drawerFavBtn"),
    drawerFavIcon: document.getElementById("drawerFavIcon"),
    drawerCopyBtn: document.getElementById("drawerCopyBtn"),

    apiModal: document.getElementById("apiModal"),
    closeModalBtn: document.getElementById("closeModalBtn"),
    apiKeyForm: document.getElementById("apiKeyForm"),
    apiKeyInput: document.getElementById("apiKeyInput"),
    gmapsKeyInput: document.getElementById("gmapsKeyInput"),
    clearApiKeyBtn: document.getElementById("clearApiKeyBtn"),
    toast: document.getElementById("toast"),
  };

  /* --------------------------------------------------------------------------
     Utilities
     -------------------------------------------------------------------------- */

  // Deterministic hash from station ID so simulated demo prices stay stable
  function hashString(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0) / 4294967295;
  }

  // Realistic brand price bias (in cents)
  function brandBiasCents(brand = "") {
    const b = brand.toLowerCase();
    if (b.includes("jet") || b.includes("hem") || b.includes("sprint") || b.includes("star") || b.includes("bft")) {
      return -3;
    }
    if (b.includes("aral") || b.includes("shell")) {
      return 3;
    }
    return 0;
  }

  // Generate realistic German fuel prices ending in .xx9 for demo mode
  function simulateRealisticPrices(station) {
    const seed = hashString(station.id || station.name || "station");
    const bias = brandBiasCents(station.brand);

    // Base realistic German market levels (€/L)
    const offsetCents = Math.round((seed - 0.5) * 14) + bias; // roughly -10 to +10 cents
    const e10 = Math.round((1.699 + offsetCents / 100) * 100) / 100 + 0.009;
    const e5 = +(e10 + 0.06).toFixed(3);
    const dieselJitter = Math.round((hashString((station.id || "") + "d") - 0.5) * 6) / 100;
    const diesel = Math.round((1.609 + (offsetCents / 100) * 0.8 + dieselJitter) * 100) / 100 + 0.009;

    return {
      ...station,
      e10: +e10.toFixed(3),
      e5: +e5.toFixed(3),
      diesel: +diesel.toFixed(3),
    };
  }

  // Format German fuel price with superscript 9th-cent digit: e.g. 1.68⁹
  function formatPriceHTML(price, withEuro = false) {
    if (typeof price !== "number" || !isFinite(price) || price <= 0) {
      return "—";
    }
    const fixed = price.toFixed(3); // "1.689"
    const main = fixed.slice(0, -1); // "1.68"
    const sup = fixed.slice(-1); // "9"
    return `${main}<sup>${sup}</sup>${withEuro ? '<span class="eur">€</span>' : ""}`;
  }

  function formatPricePlain(price) {
    if (typeof price !== "number" || !isFinite(price) || price <= 0) return "—";
    return `€${price.toFixed(3)}`;
  }

  function getBrandStyle(brand = "") {
    const key = brand.trim().toLowerCase();
    for (const [k, style] of Object.entries(BRAND_COLORS)) {
      if (key.includes(k)) return style;
    }
    return null;
  }

  function haversineKm(lat1, lng1, lat2, lng2) {
    const R = 6371;
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLng = ((lng2 - lng1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos((lat1 * Math.PI) / 180) *
        Math.cos((lat2 * Math.PI) / 180) *
        Math.sin(dLng / 2) ** 2;
    return +(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(1);
  }

  function escapeHTML(str = "") {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatAddress(st) {
    const line1 = [st.street, st.houseNumber].filter(Boolean).join(" ").trim();
    const line2 = [st.postCode, st.place].filter(Boolean).join(" ").trim();
    return [line1, line2].filter(Boolean).join(", ") || "Address unavailable";
  }

  let toastTimer = null;
  function showToast(msg) {
    dom.toast.textContent = msg;
    dom.toast.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      dom.toast.classList.add("hidden");
    }, 2800);
  }

  /* --------------------------------------------------------------------------
     Map Initialization (Google Maps JS API + Leaflet Fallback)
     -------------------------------------------------------------------------- */

  function initLeafletMap() {
    if (map) return;
    map = L.map("map", {
      center: [state.lat, state.lng],
      zoom: 13,
      zoomControl: false,
    });

    L.control.zoom({ position: "bottomright" }).addTo(map);
    applyMapTiles();

    map.on("moveend", () => {
      if (state.mapEngine !== "leaflet") return;
      if (suppressMoveEnd) {
        suppressMoveEnd = false;
        return;
      }
      const center = map.getCenter();
      const movedKm = haversineKm(state.lat, state.lng, center.lat, center.lng);
      if (movedKm > 0.6) {
        dom.searchAreaBtn.classList.remove("hidden");
      }
    });
  }

  function loadGoogleMapsBootstrap(apiKey) {
    return new Promise((resolve, reject) => {
      if (window.google && window.google.maps && window.google.maps.importLibrary) {
        resolve();
        return;
      }
      // Official Maps JavaScript API dynamic library import loader
      ((g) => {
        var h, a, k, p = "The Google Maps JavaScript API", c = "google", l = "importLibrary", q = "__ib__", m = document, b = window;
        b = b[c] || (b[c] = {});
        var d = b.maps || (b.maps = {}), r = new Set(), e = new URLSearchParams(),
          u = () => h || (h = new Promise(async (f, n) => {
            await (a = m.createElement("script"));
            e.set("libraries", [...r] + "");
            for (k in g) e.set(k.replace(/[A-Z]/g, (t) => "_" + t[0].toLowerCase()), g[k]);
            e.set("callback", c + ".maps." + q);
            a.src = `https://maps.${c}apis.com/maps/api/js?` + e;
            d[q] = f;
            a.onerror = () => (h = n(Error(p + " could not load.")));
            a.nonce = m.querySelector("script[nonce]")?.nonce || "";
            m.head.append(a);
          }));
        d[l] ? console.warn(p + " only loads once.") : (d[l] = (f, ...n) => r.add(f) && u().then(() => d[l](f, ...n)));
      })({
        key: apiKey,
        v: "weekly",
        language: "en",
        region: "DE",
      });

      resolve();
    });
  }

  async function initGoogleMap(apiKey) {
    // Graceful fallback if the provided Google Maps API key fails auth
    window.gm_authFailure = () => {
      console.warn("Google Maps authentication failed — falling back to OpenStreetMap / Esri.");
      switchToLeafletEngine();
      showToast("Google Maps key rejected — switched to fallback map");
    };

    try {
      await loadGoogleMapsBootstrap(apiKey);
      const { Map: GoogleMap, Circle } = await google.maps.importLibrary("maps");
      const { AdvancedMarkerElement } = await google.maps.importLibrary("marker");

      GMapCircleClass = Circle;
      GMapAdvancedMarkerClass = AdvancedMarkerElement;
      gmapLoadedKey = apiKey;

      dom.mapEl.classList.add("hidden");
      dom.gmapEl.classList.remove("hidden");
      state.mapEngine = "google";

      const targetZoom = state.radius <= 3 ? 14 : state.radius <= 7 ? 13 : state.radius <= 14 ? 12 : 11;
      const mapTypeId = state.mapViewType === "satellite" ? "hybrid" : "roadmap";

      if (!gmap) {
        gmap = new GoogleMap(dom.gmapEl, {
          center: { lat: state.lat, lng: state.lng },
          zoom: targetZoom,
          mapId: "DEMO_MAP_ID",
          mapTypeId,
          mapTypeControl: false,
          fullscreenControl: false,
          streetViewControl: true,
          zoomControl: true,
          gestureHandling: "greedy",
          internalUsageAttributionIds: ["gmp_git_agentskills_v1"],
        });

        gmap.addListener("dragend", () => {
          if (state.mapEngine !== "google") return;
          const center = gmap.getCenter();
          if (!center) return;
          const movedKm = haversineKm(state.lat, state.lng, center.lat(), center.lng());
          if (movedKm > 0.6) {
            dom.searchAreaBtn.classList.remove("hidden");
          }
        });
      } else {
        gmap.setMapTypeId(mapTypeId);
        gmap.setCenter({ lat: state.lat, lng: state.lng });
        gmap.setZoom(targetZoom);
      }

      updateRadiusCircle();
      renderUserLocationMarker();
      renderAll();
      return true;
    } catch (err) {
      console.warn("Failed to initialize Google Maps:", err);
      switchToLeafletEngine();
      showToast("Could not load Google Maps — using fallback map");
      return false;
    }
  }

  function switchToLeafletEngine() {
    state.mapEngine = "leaflet";
    dom.gmapEl.classList.add("hidden");
    dom.mapEl.classList.remove("hidden");
    initLeafletMap();
    applyMapTiles();
    if (map) {
      setTimeout(() => map.invalidateSize(), 60);
    }
    updateRadiusCircle();
    renderUserLocationMarker();
    renderAll();
  }

  async function initMap() {
    initLeafletMap();
    if (state.gmapsKey.trim()) {
      await initGoogleMap(state.gmapsKey.trim());
    }
    syncMapTypeButtons();
  }

  function syncMapTypeButtons() {
    dom.mapTypeBtns.forEach((btn) => {
      const active = btn.dataset.mapType === state.mapViewType;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-selected", String(active));
    });
  }

  function setMapViewType(viewType) {
    state.mapViewType = viewType === "satellite" ? "satellite" : "map";
    localStorage.setItem(STORAGE_KEYS.mapViewType, state.mapViewType);
    syncMapTypeButtons();

    if (state.mapEngine === "google" && gmap) {
      gmap.setMapTypeId(state.mapViewType === "satellite" ? "hybrid" : "roadmap");
    } else {
      applyMapTiles();
    }
  }

  function applyMapTiles() {
    if (!map) return;
    if (tileLayer) {
      map.removeLayer(tileLayer);
    }

    const isSatellite = state.mapViewType === "satellite";
    dom.mapEl.classList.toggle("satellite-mode", isSatellite);

    if (isSatellite) {
      tileLayer = L.tileLayer(
        "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
        {
          attribution: "Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics",
          maxZoom: 19,
        }
      ).addTo(map);
    } else {
      tileLayer = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        maxZoom: 19,
      }).addTo(map);
    }
  }

  function setMapViewCenter(lat, lng, zoom) {
    if (state.mapEngine === "google" && gmap) {
      gmap.setCenter({ lat, lng });
      if (typeof zoom === "number") gmap.setZoom(zoom);
    } else if (map) {
      suppressMoveEnd = true;
      map.setView([lat, lng], zoom, { animate: true });
    }
  }

  function panMapTo(lat, lng) {
    if (state.mapEngine === "google" && gmap) {
      gmap.panTo({ lat, lng });
    } else if (map) {
      suppressMoveEnd = true;
      map.panTo([lat, lng], { animate: true, duration: 0.4 });
    }
  }

  function getActiveMapCenter() {
    if (state.mapEngine === "google" && gmap) {
      const c = gmap.getCenter();
      return c ? { lat: c.lat(), lng: c.lng() } : { lat: state.lat, lng: state.lng };
    }
    if (map) {
      const c = map.getCenter();
      return { lat: c.lat, lng: c.lng };
    }
    return { lat: state.lat, lng: state.lng };
  }

  function updateRadiusCircle() {
    if (state.mapEngine === "google" && gmap && GMapCircleClass) {
      if (gmapRadiusCircle) {
        gmapRadiusCircle.setMap(null);
      }
      gmapRadiusCircle = new GMapCircleClass({
        map: gmap,
        center: { lat: state.lat, lng: state.lng },
        radius: state.radius * 1000,
        strokeColor: "#2563eb",
        strokeWeight: 1.5,
        strokeOpacity: 0.4,
        fillColor: "#2563eb",
        fillOpacity: 0.06,
        clickable: false,
      });
      return;
    }

    if (!map) return;
    if (radiusCircle) {
      map.removeLayer(radiusCircle);
    }
    radiusCircle = L.circle([state.lat, state.lng], {
      radius: state.radius * 1000,
      color: "#2563eb",
      weight: 1.5,
      opacity: 0.35,
      fillColor: "#2563eb",
      fillOpacity: 0.05,
      interactive: false,
    }).addTo(map);
  }

  /* --------------------------------------------------------------------------
     Data Fetching (Tankerkönig API + Smart Demo Fallback)
     -------------------------------------------------------------------------- */

  async function fetchStations({ recenterMap = true } = {}) {
    state.loading = true;
    dom.refreshBtn.classList.add("spinning");
    dom.searchAreaBtn.classList.add("hidden");
    renderSkeletons();

    const activeKey = state.apiKey.trim() || DEMO_API_KEY;
    const isPersonalKey = Boolean(state.apiKey.trim());

    const params = new URLSearchParams({
      lat: state.lat.toFixed(5),
      lng: state.lng.toFixed(5),
      rad: String(state.radius),
      sort: "dist",
      type: "all",
      apikey: activeKey,
    });

    try {
      const res = await fetch(`${TANKERKOENIG_URL}?${params.toString()}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();

      if (!data.ok) {
        throw new Error(data.message || "Tankerkönig API error");
      }

      let stations = (data.stations || []).map((st) => ({
        ...st,
        brand: (st.brand || st.name || "Independent").trim(),
        e10: typeof st.e10 === "number" ? st.e10 : null,
        e5: typeof st.e5 === "number" ? st.e5 : null,
        diesel: typeof st.diesel === "number" ? st.diesel : null,
      }));

      // Detect Tankerkönig demo placeholder prices (all 1.009)
      const isPlaceholderPrices =
        !isPersonalKey ||
        (stations.length > 0 &&
          stations.every(
            (s) =>
              (s.e10 === 1.009 || s.e10 === null) &&
              (s.e5 === 1.009 || s.e5 === null) &&
              (s.diesel === 1.009 || s.diesel === null)
          ));

      if (isPlaceholderPrices) {
        stations = stations.map(simulateRealisticPrices);
        state.isLiveMode = false;
      } else {
        state.isLiveMode = true;
      }

      state.stations = stations;
    } catch (err) {
      console.warn("Tankerkönig fetch failed, using offline fallback:", err);
      state.isLiveMode = false;
      state.stations = FALLBACK_STATIONS.map((st) => ({
        ...simulateRealisticPrices(st),
        dist: haversineKm(state.lat, state.lng, st.lat, st.lng),
      }));
      showToast("Showing offline demo stations");
    } finally {
      state.loading = false;
      dom.refreshBtn.classList.remove("spinning");
    }

    updateModeBadge();
    updateRadiusCircle();

    if (recenterMap) {
      const targetZoom = state.radius <= 3 ? 14 : state.radius <= 7 ? 13 : state.radius <= 14 ? 12 : 11;
      setMapViewCenter(state.lat, state.lng, targetZoom);
    }

    const now = new Date();
    dom.lastUpdated.textContent = `Updated ${now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`;

    renderAll();
  }

  function updateModeBadge() {
    if (state.isLiveMode) {
      dom.modeDot.classList.add("live");
      dom.modeLabel.textContent = "Live MTS-K";
    } else {
      dom.modeDot.classList.remove("live");
      dom.modeLabel.textContent = "Demo Prices";
    }
  }

  /* --------------------------------------------------------------------------
     Filtering, Sorting & Stats
     -------------------------------------------------------------------------- */

  function getFilteredStations() {
    let list = [...state.stations];

    if (state.openOnly) {
      list = list.filter((s) => s.isOpen);
    }
    if (state.favoritesOnly) {
      list = list.filter((s) => state.favorites.has(s.id));
    }

    const fuel = state.fuel;
    list.sort((a, b) => {
      if (state.sort === "price") {
        const pa = typeof a[fuel] === "number" ? a[fuel] : 999;
        const pb = typeof b[fuel] === "number" ? b[fuel] : 999;
        if (pa !== pb) return pa - pb;
        return (a.dist ?? 999) - (b.dist ?? 999);
      }
      return (a.dist ?? 999) - (b.dist ?? 999);
    });

    return list;
  }

  function computeStats(stations, fuel) {
    const prices = stations
      .map((s) => s[fuel])
      .filter((p) => typeof p === "number" && isFinite(p) && p > 0);

    if (prices.length === 0) {
      return { min: null, max: null, avg: null };
    }
    const min = Math.min(...prices);
    const max = Math.max(...prices);
    const avg = prices.reduce((acc, v) => acc + v, 0) / prices.length;
    return { min, max, avg };
  }

  function getPriceTier(price, stats, isOpen) {
    if (!isOpen) return "tier-closed";
    if (typeof price !== "number" || stats.min === null) return "tier-mid";
    const span = stats.max - stats.min;
    if (span < 0.01) return "tier-cheap";
    const ratio = (price - stats.min) / span;
    if (ratio <= 0.33) return "tier-cheap";
    if (ratio <= 0.68) return "tier-mid";
    return "tier-high";
  }

  /* --------------------------------------------------------------------------
     Rendering
     -------------------------------------------------------------------------- */

  function renderSkeletons() {
    dom.stationList.innerHTML = Array.from({ length: 6 })
      .map(() => '<div class="skeleton-card"></div>')
      .join("");
  }

  function renderAll() {
    const filtered = getFilteredStations();
    const stats = computeStats(filtered, state.fuel);

    // Update fuel tab lowest prices
    const minE10 = computeStats(filtered, "e10").min;
    const minE5 = computeStats(filtered, "e5").min;
    const minDiesel = computeStats(filtered, "diesel").min;
    dom.tabMinE10.innerHTML = minE10 ? formatPriceHTML(minE10, true) : "—";
    dom.tabMinE5.innerHTML = minE5 ? formatPriceHTML(minE5, true) : "—";
    dom.tabMinDiesel.innerHTML = minDiesel ? formatPriceHTML(minDiesel, true) : "—";

    // Update summary stats
    dom.stationCount.textContent = `${filtered.length} station${filtered.length === 1 ? "" : "s"}`;
    dom.statLow.innerHTML = stats.min ? formatPriceHTML(stats.min, true) : "—";
    dom.statAvg.innerHTML = stats.avg ? formatPriceHTML(stats.avg, true) : "—";
    dom.statHigh.innerHTML = stats.max ? formatPriceHTML(stats.max, true) : "—";

    if (stats.min !== null && stats.max !== null) {
      const save50 = (stats.max - stats.min) * 50;
      dom.statSave.textContent = `€${save50.toFixed(2)}`;
    } else {
      dom.statSave.textContent = "—";
    }

    renderStationList(filtered, stats);
    renderMapMarkers(filtered, stats);

    // Keep detail drawer synced if open
    if (state.selectedId) {
      const selected = state.stations.find((s) => s.id === state.selectedId);
      if (selected) {
        renderDetailDrawer(selected, stats);
      } else {
        closeDetailDrawer();
      }
    }
  }

  function renderStationList(stations, stats) {
    if (stations.length === 0) {
      dom.stationList.innerHTML = `
        <div class="empty-state">
          <h3>No gas stations found</h3>
          <p>Try increasing the search radius, turning off filters, or searching another city.</p>
        </div>
      `;
      return;
    }

    const html = stations
      .map((st) => {
        const isSelected = st.id === state.selectedId;
        const isFav = state.favorites.has(st.id);
        const activePrice = st[state.fuel];
        const isBest =
          st.isOpen &&
          stats.min !== null &&
          typeof activePrice === "number" &&
          Math.abs(activePrice - stats.min) < 0.0005;

        const brandStyle = getBrandStyle(st.brand);
        const brandInline = brandStyle
          ? `style="background:${brandStyle.bg};color:${brandStyle.text}"`
          : "";

        const priceCell = (fuelKey, label) => {
          const val = st[fuelKey];
          const isCurrent = state.fuel === fuelKey;
          const isCheapCell = isCurrent && isBest;
          return `
            <div class="mini-price ${isCurrent ? "active-fuel" : ""} ${isCheapCell ? "is-cheapest" : ""}">
              <span class="mini-fuel-label">${label}</span>
              <span class="mini-fuel-val">${formatPriceHTML(val, true)}</span>
            </div>
          `;
        };

        return `
          <article class="station-card ${isSelected ? "selected" : ""} ${st.isOpen ? "" : "closed"}"
                   data-id="${escapeHTML(st.id)}"
                   role="listitem"
                   tabindex="0">
            <div class="card-top">
              <div class="card-title-group">
                <div class="card-badges">
                  <span class="brand-pill" ${brandInline}>${escapeHTML(st.brand)}</span>
                  ${isBest ? '<span class="best-badge">★ Best Price</span>' : ""}
                  <span class="open-badge ${st.isOpen ? "" : "is-closed"}">
                    ${st.isOpen ? "● Open" : "● Closed"}
                  </span>
                </div>
                <h3 class="card-name">${escapeHTML(st.name)}</h3>
                <div class="card-meta">${escapeHTML(formatAddress(st))}</div>
              </div>
              <div class="card-right">
                <span class="card-dist">${typeof st.dist === "number" ? `${st.dist.toFixed(1)} km` : ""}</span>
                <button type="button"
                        class="fav-star-btn ${isFav ? "active" : ""}"
                        data-fav-id="${escapeHTML(st.id)}"
                        title="${isFav ? "Remove from favorites" : "Save to favorites"}"
                        aria-label="Toggle favorite">
                  ${isFav ? "★" : "☆"}
                </button>
              </div>
            </div>
            <div class="card-prices">
              ${priceCell("e10", "E10")}
              ${priceCell("e5", "E5")}
              ${priceCell("diesel", "Diesel")}
            </div>
          </article>
        `;
      })
      .join("");

    dom.stationList.innerHTML = html;
  }

  function renderMapMarkers(stations, stats) {
    if (state.mapEngine === "google" && gmap && GMapAdvancedMarkerClass) {
      gmapMarkersById.forEach((m) => {
        m.map = null;
      });
      gmapMarkersById.clear();

      stations.forEach((st) => {
        if (typeof st.lat !== "number" || typeof st.lng !== "number") return;

        const price = st[state.fuel];
        const tier = getPriceTier(price, stats, st.isOpen);
        const isSelected = st.id === state.selectedId;

        const pill = document.createElement("div");
        pill.className = `price-pill gmap-pill ${tier} ${isSelected ? "selected" : ""}`;
        pill.innerHTML = formatPriceHTML(price);
        pill.title = `${st.name} (${formatPricePlain(price)})`;

        const marker = new GMapAdvancedMarkerClass({
          map: gmap,
          position: { lat: st.lat, lng: st.lng },
          title: st.name,
          zIndex: isSelected ? 1000 : tier === "tier-cheap" ? 300 : 100,
        });
        // CF7: prefer marker.append(htmlElement) over assigning to .content
        marker.append(pill);

        marker.addListener("click", () => {
          selectStation(st.id, { scrollList: true, panMap: false });
        });

        gmapMarkersById.set(st.id, marker);
      });
      return;
    }

    if (!map) return;

    markersById.forEach((m) => map.removeLayer(m));
    markersById.clear();

    stations.forEach((st) => {
      if (typeof st.lat !== "number" || typeof st.lng !== "number") return;

      const price = st[state.fuel];
      const tier = getPriceTier(price, stats, st.isOpen);
      const isSelected = st.id === state.selectedId;

      const icon = L.divIcon({
        className: "price-marker-wrap",
        html: `<div class="price-pill ${tier} ${isSelected ? "selected" : ""}">${formatPriceHTML(price)}</div>`,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });

      const marker = L.marker([st.lat, st.lng], {
        icon,
        zIndexOffset: isSelected ? 1000 : tier === "tier-cheap" ? 300 : 100,
      }).addTo(map);

      marker.on("click", () => {
        selectStation(st.id, { scrollList: true, panMap: false });
      });

      markersById.set(st.id, marker);
    });
  }

  /* --------------------------------------------------------------------------
     Station Selection & Detail Drawer
     -------------------------------------------------------------------------- */

  function selectStation(id, { scrollList = false, panMap = true } = {}) {
    state.selectedId = id;
    const station = state.stations.find((s) => s.id === id);
    if (!station) return;

    const filtered = getFilteredStations();
    const stats = computeStats(filtered, state.fuel);

    renderAll();
    renderDetailDrawer(station, stats);

    if (panMap && typeof station.lat === "number" && typeof station.lng === "number") {
      panMapTo(station.lat, station.lng);
    }

    if (scrollList) {
      const card = dom.stationList.querySelector(`.station-card[data-id="${CSS.escape(id)}"]`);
      if (card) {
        card.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
    }
  }

  function renderDetailDrawer(st, stats) {
    dom.detailDrawer.classList.remove("hidden");

    const brandStyle = getBrandStyle(st.brand);
    dom.drawerBrand.textContent = st.brand;
    if (brandStyle) {
      dom.drawerBrand.style.background = brandStyle.bg;
      dom.drawerBrand.style.color = brandStyle.text;
    } else {
      dom.drawerBrand.style.background = "";
      dom.drawerBrand.style.color = "";
    }

    dom.drawerStatus.textContent = st.isOpen ? "● Open" : "● Closed";
    dom.drawerStatus.classList.toggle("is-closed", !st.isOpen);
    dom.drawerDist.textContent = typeof st.dist === "number" ? `${st.dist.toFixed(1)} km away` : "";

    dom.drawerName.textContent = st.name;
    dom.drawerAddress.textContent = formatAddress(st);

    dom.drawerPriceE10.innerHTML = formatPriceHTML(st.e10, true);
    dom.drawerPriceE5.innerHTML = formatPriceHTML(st.e5, true);
    dom.drawerPriceDiesel.innerHTML = formatPriceHTML(st.diesel, true);

    [dom.drawerTileE10, dom.drawerTileE5, dom.drawerTileDiesel].forEach((tile) => {
      tile.classList.toggle("active", tile.dataset.fuel === state.fuel);
    });

    // Update Fill-Up Estimator
    const fuelNames = { e10: "E10", e5: "E5", diesel: "Diesel" };
    dom.calcFuelLabel.textContent = fuelNames[state.fuel];
    dom.calcLitersVal.textContent = String(state.tankLiters);
    dom.tankSlider.value = String(state.tankLiters);

    const unitPrice = st[state.fuel];
    if (typeof unitPrice === "number" && unitPrice > 0) {
      const total = unitPrice * state.tankLiters;
      dom.calcTotal.textContent = `€${total.toFixed(2)}`;

      if (stats.max !== null && stats.max > unitPrice) {
        const saved = (stats.max - unitPrice) * state.tankLiters;
        dom.calcSavings.textContent = `Save €${saved.toFixed(2)}`;
      } else {
        dom.calcSavings.textContent = "Area high";
      }
    } else {
      dom.calcTotal.textContent = "N/A";
      dom.calcSavings.textContent = "—";
    }

    // Directions link
    dom.drawerNavigateBtn.href = `https://www.google.com/maps/dir/?api=1&destination=${st.lat},${st.lng}`;

    // Favorite button
    const isFav = state.favorites.has(st.id);
    dom.drawerFavIcon.textContent = isFav ? "★" : "☆";
    dom.drawerFavBtn.innerHTML = `<span id="drawerFavIcon">${isFav ? "★" : "☆"}</span> ${isFav ? "Saved" : "Save"}`;
  }

  function closeDetailDrawer() {
    state.selectedId = null;
    dom.detailDrawer.classList.add("hidden");
    renderAll();
  }

  function toggleFavorite(id) {
    if (state.favorites.has(id)) {
      state.favorites.delete(id);
      showToast("Removed from favorites");
    } else {
      state.favorites.add(id);
      showToast("Saved to favorites");
    }
    localStorage.setItem(STORAGE_KEYS.favorites, JSON.stringify([...state.favorites]));
    renderAll();
  }

  /* --------------------------------------------------------------------------
     Location Search & Geolocation
     -------------------------------------------------------------------------- */

  async function searchLocation(query) {
    const trimmed = query.trim();
    if (!trimmed) return;

    try {
      const url = `${NOMINATIM_URL}?format=json&limit=1&countrycodes=de&q=${encodeURIComponent(trimmed)}`;
      const res = await fetch(url, {
        headers: { Accept: "application/json" },
      });
      const results = await res.json();

      if (!results || results.length === 0) {
        showToast(`No location found for "${trimmed}"`);
        return;
      }

      const best = results[0];
      state.lat = parseFloat(best.lat);
      state.lng = parseFloat(best.lon);
      closeDetailDrawer();
      showToast(`Showing stations near ${best.display_name.split(",")[0]}`);
      await fetchStations({ recenterMap: true });
    } catch (err) {
      console.error("Geocoding error:", err);
      showToast("Could not look up that location");
    }
  }

  function renderUserLocationMarker() {
    if (!state.userLocation) return;

    const { lat, lng, accuracy } = state.userLocation;

    if (state.mapEngine === "google" && gmap && GMapAdvancedMarkerClass) {
      if (gmapUserAccuracyCircle) {
        gmapUserAccuracyCircle.setMap(null);
      }
      if (gmapUserMarker) {
        gmapUserMarker.map = null;
      }

      if (typeof accuracy === "number" && accuracy > 0 && GMapCircleClass) {
        gmapUserAccuracyCircle = new GMapCircleClass({
          map: gmap,
          center: { lat, lng },
          radius: Math.min(accuracy, 400),
          strokeColor: "#2563eb",
          strokeWeight: 1,
          strokeOpacity: 0.35,
          fillColor: "#3b82f6",
          fillOpacity: 0.14,
          clickable: false,
        });
      }

      const dotEl = document.createElement("div");
      dotEl.className = "user-location-dot gmap-dot";
      dotEl.title = "Your current location";

      gmapUserMarker = new GMapAdvancedMarkerClass({
        map: gmap,
        position: { lat, lng },
        title: "Your location",
        zIndex: 1500,
      });
      gmapUserMarker.append(dotEl);
      return;
    }

    if (!map) return;

    if (userAccuracyCircle) {
      map.removeLayer(userAccuracyCircle);
    }
    if (userLocationMarker) {
      map.removeLayer(userLocationMarker);
    }

    if (typeof accuracy === "number" && accuracy > 0) {
      userAccuracyCircle = L.circle([lat, lng], {
        radius: Math.min(accuracy, 400),
        color: "#2563eb",
        weight: 1,
        opacity: 0.35,
        fillColor: "#3b82f6",
        fillOpacity: 0.12,
        interactive: false,
      }).addTo(map);
    }

    const userIcon = L.divIcon({
      className: "user-location-wrap",
      html: '<div class="user-location-dot" title="Your current location"></div>',
      iconSize: [0, 0],
      iconAnchor: [0, 0],
    });

    userLocationMarker = L.marker([lat, lng], {
      icon: userIcon,
      zIndexOffset: 1500,
    })
      .bindTooltip("Your location", { direction: "top", offset: [0, -12] })
      .addTo(map);
  }

  function setLocatingUI(isLocating) {
    dom.geolocateBtn.classList.toggle("locating", isLocating);
    dom.mapGeolocateBtn?.classList.toggle("locating", isLocating);
  }

  function useGeolocation() {
    if (!navigator.geolocation) {
      showToast("Geolocation is not supported by your browser");
      return;
    }
    setLocatingUI(true);
    showToast("Finding your location…");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocatingUI(false);
        state.lat = pos.coords.latitude;
        state.lng = pos.coords.longitude;
        state.userLocation = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
        };
        dom.mapGeolocateBtn?.classList.add("active");
        dom.locationInput.value = "My current location";
        closeDetailDrawer();
        renderUserLocationMarker();
        fetchStations({ recenterMap: true });
        showToast("Showing your current location");
      },
      (err) => {
        setLocatingUI(false);
        if (err && err.code === 1) {
          showToast("Location access denied — please allow location in browser settings");
        } else {
          showToast("Could not determine your current location");
        }
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  /* --------------------------------------------------------------------------
     Theme
     -------------------------------------------------------------------------- */

  function applyTheme(theme) {
    state.theme = theme;
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem(STORAGE_KEYS.theme, theme);
    applyMapTiles();
  }

  /* --------------------------------------------------------------------------
     Event Listeners
     -------------------------------------------------------------------------- */

  function bindEvents() {
    // Location search
    dom.searchForm.addEventListener("submit", (e) => {
      e.preventDefault();
      searchLocation(dom.locationInput.value);
    });

    dom.geolocateBtn.addEventListener("click", useGeolocation);
    dom.mapGeolocateBtn?.addEventListener("click", useGeolocation);

    // Map / Satellite View Switcher
    dom.mapTypeBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        setMapViewType(btn.dataset.mapType);
      });
    });

    // Mobile view switcher (Split / List / Map)
    dom.mobileViewBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const view = btn.dataset.view;
        dom.mobileViewBtns.forEach((b) => {
          const active = b === btn;
          b.classList.toggle("active", active);
          b.setAttribute("aria-selected", String(active));
        });
        dom.workspace.setAttribute("data-mobile-view", view);
        if (map && view !== "list") {
          setTimeout(() => map.invalidateSize(), 60);
        }
      });
    });

    window.addEventListener("resize", () => {
      if (map) map.invalidateSize();
    });

    // Fuel tabs
    dom.fuelTabs.forEach((tab) => {
      tab.addEventListener("click", () => {
        setFuelType(tab.dataset.fuel);
      });
    });

    // Drawer fuel tiles also switch active fuel
    [dom.drawerTileE10, dom.drawerTileE5, dom.drawerTileDiesel].forEach((tile) => {
      tile.addEventListener("click", () => {
        setFuelType(tile.dataset.fuel);
      });
    });

    // Radius slider
    dom.radiusSlider.addEventListener("input", () => {
      state.radius = parseInt(dom.radiusSlider.value, 10);
      dom.radiusValue.textContent = `${state.radius} km`;
      updateRadiusCircle();
    });
    dom.radiusSlider.addEventListener("change", () => {
      fetchStations({ recenterMap: false });
    });

    // Sort & toggles
    dom.sortSelect.addEventListener("change", () => {
      state.sort = dom.sortSelect.value;
      renderAll();
    });
    dom.openOnlyCheckbox.addEventListener("change", () => {
      state.openOnly = dom.openOnlyCheckbox.checked;
      renderAll();
    });
    dom.favoritesOnlyCheckbox.addEventListener("change", () => {
      state.favoritesOnly = dom.favoritesOnlyCheckbox.checked;
      renderAll();
    });

    // Station list click / keyboard delegation
    dom.stationList.addEventListener("click", (e) => {
      const favBtn = e.target.closest("[data-fav-id]");
      if (favBtn) {
        e.stopPropagation();
        toggleFavorite(favBtn.dataset.favId);
        return;
      }
      const card = e.target.closest(".station-card");
      if (card) {
        selectStation(card.dataset.id, { scrollList: false, panMap: true });
      }
    });

    dom.stationList.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        const card = e.target.closest(".station-card");
        if (card) {
          e.preventDefault();
          selectStation(card.dataset.id, { scrollList: false, panMap: true });
        }
      }
    });

    // Map "Search this area"
    dom.searchAreaBtn.addEventListener("click", () => {
      const center = getActiveMapCenter();
      state.lat = center.lat;
      state.lng = center.lng;
      fetchStations({ recenterMap: false });
    });

    // Detail drawer actions
    dom.closeDrawerBtn.addEventListener("click", closeDetailDrawer);
    dom.tankSlider.addEventListener("input", () => {
      state.tankLiters = parseInt(dom.tankSlider.value, 10);
      const selected = state.stations.find((s) => s.id === state.selectedId);
      if (selected) {
        renderDetailDrawer(selected, computeStats(getFilteredStations(), state.fuel));
      }
    });

    dom.drawerFavBtn.addEventListener("click", () => {
      if (state.selectedId) toggleFavorite(state.selectedId);
    });

    dom.drawerCopyBtn.addEventListener("click", () => {
      const st = state.stations.find((s) => s.id === state.selectedId);
      if (!st) return;
      navigator.clipboard?.writeText(`${st.name}, ${formatAddress(st)}`);
      showToast("Address copied to clipboard");
    });

    // Refresh & Theme
    dom.refreshBtn.addEventListener("click", () => {
      fetchStations({ recenterMap: false });
    });
    dom.themeToggleBtn.addEventListener("click", () => {
      applyTheme(state.theme === "dark" ? "light" : "dark");
    });

    // API Key Modal
    dom.apiSettingsBtn.addEventListener("click", () => {
      dom.apiKeyInput.value = state.apiKey;
      dom.gmapsKeyInput.value = state.gmapsKey;
      dom.apiModal.classList.remove("hidden");
      dom.apiKeyInput.focus();
    });
    dom.closeModalBtn.addEventListener("click", () => {
      dom.apiModal.classList.add("hidden");
    });
    dom.apiModal.addEventListener("click", (e) => {
      if (e.target === dom.apiModal) dom.apiModal.classList.add("hidden");
    });
    dom.apiKeyForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      state.apiKey = dom.apiKeyInput.value.trim();
      const newGmapsKey = dom.gmapsKeyInput.value.trim();
      const gmapsChanged = newGmapsKey !== state.gmapsKey;
      state.gmapsKey = newGmapsKey;

      localStorage.setItem(STORAGE_KEYS.apiKey, state.apiKey);
      localStorage.setItem(STORAGE_KEYS.gmapsKey, state.gmapsKey);
      dom.apiModal.classList.add("hidden");

      if (gmapsChanged) {
        if (state.gmapsKey) {
          if (gmapLoadedKey && gmapLoadedKey !== state.gmapsKey) {
            showToast("Reloading to apply new Google Maps API key…");
            setTimeout(() => window.location.reload(), 600);
            return;
          }
          showToast("Loading Google Maps…");
          await initGoogleMap(state.gmapsKey);
        } else {
          switchToLeafletEngine();
          showToast("Switched to OpenStreetMap / Esri Satellite");
        }
      } else {
        showToast(state.apiKey ? "Saved settings — connecting live…" : "Saved settings (Demo Prices)");
      }

      fetchStations({ recenterMap: false });
    });
    dom.clearApiKeyBtn.addEventListener("click", () => {
      state.apiKey = "";
      state.gmapsKey = "";
      localStorage.removeItem(STORAGE_KEYS.apiKey);
      localStorage.removeItem(STORAGE_KEYS.gmapsKey);
      dom.apiKeyInput.value = "";
      dom.gmapsKeyInput.value = "";
      dom.apiModal.classList.add("hidden");
      switchToLeafletEngine();
      showToast("Reset to default Demo Mode & fallback map");
      fetchStations({ recenterMap: false });
    });

    // Escape closes modal or drawer
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        if (!dom.apiModal.classList.contains("hidden")) {
          dom.apiModal.classList.add("hidden");
        } else if (!dom.detailDrawer.classList.contains("hidden")) {
          closeDetailDrawer();
        }
      }
    });
  }

  function setFuelType(fuel) {
    state.fuel = fuel;
    dom.fuelTabs.forEach((tab) => {
      const active = tab.dataset.fuel === fuel;
      tab.classList.toggle("active", active);
      tab.setAttribute("aria-selected", String(active));
    });
    renderAll();
  }

  /* --------------------------------------------------------------------------
     Bootstrap
     -------------------------------------------------------------------------- */

  function init() {
    applyTheme(state.theme);
    initMap();
    bindEvents();
    fetchStations({ recenterMap: true });
  }

  init();
})();
