






const EventBus = {

  _listeners: {},


  on(event, callback) {
    if (!this._listeners[event]) {
      this._listeners[event] = [];
    }
    this._listeners[event].push(callback);
  },


  emit(event, data) {
    const listeners = this._listeners[event];
    if (listeners) {
      listeners.forEach(cb => cb(data));
    }
  }
};






const AppState = {
  currentYear: 2015,
  yearRange: [2015, 2023],
  selectedCountries: [],
  selectedCountry: null,
  activeVehicleCategories: Object.keys(VEHICLE_CATEGORIES),
  theme: "dark",
  isPlaying: false,
  animationTimer: null
};






document.addEventListener("DOMContentLoaded", async () => {
  try {
    const themeToggle = document.getElementById("theme-toggle");
    const THEME_STORAGE_KEY = "chargingAheadTheme";

    function applyTheme(theme) {
      AppState.theme = theme === "light" ? "light" : "dark";
      document.body.dataset.theme = AppState.theme;
      EventBus.emit("themeChanged", { theme: AppState.theme });

      if (themeToggle) {
        const isLight = AppState.theme === "light";
        themeToggle.setAttribute("aria-pressed", isLight ? "true" : "false");
        themeToggle.setAttribute("aria-label", isLight ? "Switch to dark mode" : "Switch to light mode");
        themeToggle.title = isLight ? "Switch to dark mode" : "Switch to light mode";
      }

      try {
        localStorage.setItem(THEME_STORAGE_KEY, AppState.theme);
      } catch (error) {
        console.warn("Theme preference could not be persisted.", error);
      }
    }

    const storedTheme = (() => {
      try {
        return localStorage.getItem(THEME_STORAGE_KEY);
      } catch (error) {
        return null;
      }
    })();

    applyTheme(storedTheme === "light" ? "light" : "dark");

    if (themeToggle) {
      themeToggle.addEventListener("click", () => {
        applyTheme(AppState.theme === "light" ? "dark" : "light");
      });
    }

    const loadingTargets = document.querySelectorAll(
      "#map-feature-container, #map-container, #area-container, #bar-container, #radar-container, #scatter-container, #trend-container, #connected-container, #sunburst-container, #treemap-container, #bev-phev-container"
    );


    loadingTargets.forEach(el => {
      el.innerHTML = '<div class="loading-spinner">Loading data…</div>';
    });


    const dataset = await loadData();


    loadingTargets.forEach(el => {
      el.innerHTML = '';
    });


    const featureMap = initFeatureMap("#map-feature-container", dataset, EventBus);
    const mapChart = initMap("#map-container", dataset, EventBus);
    const areaChart = initStackedArea("#area-container", dataset, EventBus, { mode: "area" });
    const barChart = initStackedArea("#bar-container", dataset, EventBus, { mode: "bar" });
    const radarChart = initRadar("#radar-container", dataset, EventBus);
    const scatterChart = initScatter("#scatter-container", dataset, EventBus);
    const dualAxisChart = initDualAxis("#trend-container", dataset, EventBus);
    const connScatChart = initConnectedScatter("#connected-container", dataset, EventBus);
    const sunburstChart = initSunburst("#sunburst-container", dataset, EventBus);
    const treemapChart = initTreemap("#treemap-container", dataset, EventBus);
    const bevPhevChart = initBevPhevTransition("#bev-phev-container", dataset, EventBus);
    const insightsPanel = initInsightsPanel(dataset, EventBus);


    const slider = document.getElementById("year-slider");
    const islandSlider = document.getElementById("island-year-slider");
    const yearDisplay = document.getElementById("year-display");
    const islandYearDisplay = document.getElementById("island-year-display");
    const playBtn = document.getElementById("play-pause-btn");
    const islandPlayBtn = document.getElementById("island-play-pause-btn");
    const playIcon = document.getElementById("play-icon");
    const islandPlayIcon = document.getElementById("island-play-icon");
    const controlsPanel = document.getElementById("controls-panel");
    const timelineIsland = document.getElementById("timeline-island");

    const yearInputs = [slider, islandSlider].filter(Boolean);
    const yearDisplays = [yearDisplay, islandYearDisplay].filter(Boolean);
    const playButtons = [playBtn, islandPlayBtn].filter(Boolean);
    const playIcons = [playIcon, islandPlayIcon].filter(Boolean);

    function syncYearUI() {
      yearInputs.forEach(input => {
        if (+input.value !== AppState.currentYear) {
          input.value = AppState.currentYear;
        }
      });

      yearDisplays.forEach(display => {
        display.textContent = AppState.currentYear;
      });
    }

    function syncPlayUI() {
      playButtons.forEach(button => {
        button.classList.toggle("active", AppState.isPlaying);
      });

      playIcons.forEach(icon => {
        icon.textContent = AppState.isPlaying ? "⏸" : "▶";
      });
    }

    yearInputs.forEach(input => {
      input.addEventListener("input", () => {
        const year = +input.value;
        AppState.currentYear = year;
        syncYearUI();
        EventBus.emit("yearChanged", { year, animated: false, source: "manual" });
      });
    });


    playButtons.forEach(button => {
      button.addEventListener("click", () => {
        if (AppState.isPlaying) {
          stopAnimation();
        } else {
          startAnimation();
        }
      });
    });

    EventBus.on("yearChanged", ({ year }) => {
      AppState.currentYear = year;
      syncYearUI();
    });


    const vehicleFilterPills = Array.from(document.querySelectorAll(".vehicle-filter-pill"));
    const vehicleCategoryKeys = Object.keys(VEHICLE_CATEGORIES);

    function syncVehicleFilterPills() {
      vehicleFilterPills.forEach(pill => {
        const isActive = AppState.activeVehicleCategories.includes(pill.dataset.vehicle);
        pill.classList.toggle("active", isActive);
        pill.setAttribute("aria-pressed", isActive ? "true" : "false");
      });
    }

    function emitVehicleCategoryChange() {
      EventBus.emit("vehicleCategoriesChanged", {
        categories: [...AppState.activeVehicleCategories]
      });
    }

    vehicleFilterPills.forEach(pill => {
      pill.addEventListener("click", () => {
        const key = pill.dataset.vehicle;
        const isActive = AppState.activeVehicleCategories.includes(key);

        if (isActive && AppState.activeVehicleCategories.length === 1) {
          return;
        }

        if (isActive) {
          AppState.activeVehicleCategories = AppState.activeVehicleCategories.filter(category => category !== key);
        } else {
          AppState.activeVehicleCategories = vehicleCategoryKeys.filter(category =>
            category === key || AppState.activeVehicleCategories.includes(category)
          );
        }

        syncVehicleFilterPills();
        emitVehicleCategoryChange();
      });
    });

    syncVehicleFilterPills();
    emitVehicleCategoryChange();
    syncPlayUI();
    syncYearUI();
    EventBus.emit("yearChanged", { year: AppState.currentYear, animated: false, source: "initial" });
    EventBus.emit("countryFilterChanged", { countries: [...AppState.selectedCountries] });


    function startAnimation() {
      AppState.isPlaying = true;
      syncPlayUI();


      if (AppState.currentYear >= 2023) {
        AppState.currentYear = 2015;
        syncYearUI();
      }

      AppState.animationTimer = d3.interval(() => {
        AppState.currentYear++;

        if (AppState.currentYear > 2023) {
          stopAnimation();
          return;
        }

        syncYearUI();
        EventBus.emit("yearChanged", { year: AppState.currentYear, animated: true, source: "playback" });
      }, 1200);
    }


    function stopAnimation() {
      AppState.isPlaying = false;
      syncPlayUI();

      if (AppState.animationTimer) {
        AppState.animationTimer.stop();
        AppState.animationTimer = null;
      }
    }


    EventBus.on("yearRangeChanged", ({ start, end }) => {
      AppState.yearRange = [start, end];
      AppState.currentYear = end;
      syncYearUI();
    });


    EventBus.on("countryFilterChanged", ({ countries }) => {
      AppState.selectedCountries = normaliseCountryFilter(countries, dataset.countries);
      AppState.selectedCountry = getSingleCountryFromFilter(AppState.selectedCountries, dataset.countries);
    });


    let islandTicking = false;

    function syncTimelineIslandVisibility() {
      islandTicking = false;

      if (!controlsPanel || !timelineIsland) return;

      const rect = controlsPanel.getBoundingClientRect();
      const shouldShow = rect.bottom <= 28;

      timelineIsland.classList.toggle("visible", shouldShow);
      timelineIsland.setAttribute("aria-hidden", shouldShow ? "false" : "true");
      document.body.classList.toggle("timeline-island-visible", shouldShow);
    }

    function requestTimelineIslandVisibility() {
      if (islandTicking) return;
      islandTicking = true;
      window.requestAnimationFrame(syncTimelineIslandVisibility);
    }

    window.addEventListener("scroll", requestTimelineIslandVisibility, { passive: true });
    window.addEventListener("resize", requestTimelineIslandVisibility);
    requestTimelineIslandVisibility();


    document.addEventListener("keydown", (e) => {
      if (e.code === "Space") {
        e.preventDefault();
        if (AppState.isPlaying) {
          stopAnimation();
        } else {
          startAnimation();
        }
      }
      if (e.code === "ArrowRight" && !AppState.isPlaying) {
        const next = Math.min(2023, AppState.currentYear + 1);
        AppState.currentYear = next;
        syncYearUI();
        EventBus.emit("yearChanged", { year: next, animated: false, source: "manual" });
      }
      if (e.code === "ArrowLeft" && !AppState.isPlaying) {
        const prev = Math.max(2015, AppState.currentYear - 1);
        AppState.currentYear = prev;
        syncYearUI();
        EventBus.emit("yearChanged", { year: prev, animated: false, source: "manual" });
      }
      if (e.code === "Escape") {
        AppState.selectedCountries = [];
        AppState.selectedCountry = null;
        EventBus.emit("countryFilterChanged", { countries: [] });
      }
    });

    console.log("✅ Charging Ahead — Feature map and dashboard visualisations initialised successfully.");

  } catch (error) {
    console.error("❌ Failed to initialise application:", error);
    document.querySelectorAll(
      "#map-feature-container, #map-container, #area-container, #bar-container, #radar-container, #scatter-container, #trend-container, #connected-container, #sunburst-container, #treemap-container"
    ).forEach(el => {
      el.innerHTML = `<div class="loading-spinner" style="color:#ef4444;">Error loading data. Please ensure the CSV file is available.</div>`;
    });
  }
});
