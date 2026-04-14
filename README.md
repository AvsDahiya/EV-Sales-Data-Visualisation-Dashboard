# Charging Ahead: Are Nations Ready for the EV Revolution?

**F20DV Data Visualisation & Analytics — Group 8 | Dubai Campus | 2025–2026**

An interactive data dashboard exploring the gap between EV adoption and public charging infrastructure across 10 countries from 2015 to 2023, built with D3.js v7.

---

## Running the Project

No build step is required. Because the dashboard loads a local CSV file and a TopoJSON asset via `fetch`, it must be served over HTTP — opening `index.html` directly as a `file://` URL will fail.

**Recommended: use a local server**

```bash
# Python (built-in)
python -m http.server 8080

# Node (if http-server is installed)
npx http-server .
```

Then open `http://localhost:8080` in your browser.

---

## Project Structure

```
project/
├── index.html                  # Main page — layout, panels, script tags
├── css/
│   └── styles.css              # All styles (dark/light theme, grid, charts)
├── js/
│   ├── dataLoader.js           # CSV loading, numeric parsing, derived fields
│   ├── main.js                 # EventBus, AppState, global timeline & filters
│   ├── choroplethBubble.js     # 3D interactive globe (geoOrthographic)
│   ├── interactiveMap2d.js     # 2D feature map with country labels (geoNaturalEarth1)
│   ├── stackedArea.js          # EV Sales Area & Bar Composition (d3.stack)
│   ├── radarChart.js           # Infrastructure Readiness radar chart
│   ├── scatterRace.js          # Infrastructure Pressure Ranking (bump/slope)
│   ├── dualAxisTrend.js        # Adoption vs. Infrastructure dual-axis trend
│   ├── connectedScatter.js     # Range Anxiety Trajectory (connected scatterplot)
│   ├── sunburstChart.js        # EV Market Sunburst (country → vehicle hierarchy)
│   ├── treemapChart.js         # EV Market Treemap (country → vehicle hierarchy)
│   ├── bevPhevTransition.js    # BEV vs. PHEV Transition line chart
│   └── insightsPanel.js        # Static key-insights cards
├── data/
│   └── ACTUAL_FULL_FINAL_DATASET.csv   # 90 country-year rows (10 countries × 9 years)
└── assets/
    └── world-110m.json         # TopoJSON world map (required by both map charts)
```

---

## Visualisations

| Chart | File | Key technique |
|---|---|---|
| 3D Global EV Landscape | `choroplethBubble.js` | `d3.geoOrthographic`, drag-to-rotate, depth-based bubble clipping |
| 2D Global EV Landscape | `interactiveMap2d.js` | `d3.geoNaturalEarth1`, centroid labels, EventBus click filtering |
| EV Sales Area Composition | `stackedArea.js` | `d3.stack`, `d3.area`, brushX time-range filter |
| EV Sales Bar Composition | `stackedArea.js` | Same module, `mode: "bar"` option |
| Infrastructure Readiness | `radarChart.js` | Polar coordinates, min-max normalisation per dimension |
| Infrastructure Pressure Ranking | `scatterRace.js` | Pre-computed pressure/health ranks, bump & slope view modes |
| Adoption vs. Infrastructure | `dualAxisTrend.js` | Dual independent Y-scales, gap-fill area, dual-handle range slider |
| Range Anxiety Trajectory | `connectedScatter.js` | `d3.scaleLog` on both axes, trajectory paths per country |
| EV Market Sunburst | `sunburstChart.js` | `d3.partition`, arc drill-down |
| EV Market Treemap | `treemapChart.js` | `d3.treemap`, hierarchical country → vehicle layout |
| BEV vs. PHEV Transition | `bevPhevTransition.js` | Multi-line chart of BEV share over time |

---

## Architecture

### EventBus (`main.js`)
A lightweight publish-subscribe object that decouples every chart from every other chart. Charts emit and listen on named events:

| Event | Emitted by | Consumed by |
|---|---|---|
| `yearChanged` | Global timeline slider, island slider | All charts |
| `yearRangeChanged` | Area chart brush, trend slider | Connected scatter, main |
| `countryFilterChanged` | Maps, legend clicks, Escape key | All charts |
| `vehicleCategoriesChanged` | Vehicle-type pill buttons | Stacked area / bar |
| `themeChanged` | Theme toggle | Globe, map fills |

### AppState (`main.js`)
A single shared object holding `currentYear`, `selectedCountries`, `activeVehicleCategories`, `theme`, and animation state. Updated by the global timeline; charts keep their own local copies updated via EventBus.

### Floating Timeline Island (`main.js`)
A sticky control bar that appears automatically when the user scrolls past the main controls panel. It mirrors the year slider, play button, and vehicle-type pills so the timeline is always accessible.

### Keyboard Controls
| Key | Action |
|---|---|
| `Space` | Play / Pause the global timeline |
| `←` / `→` | Step one year back / forward |
| `Escape` | Clear all country filters |

---

## Dataset

**File:** `data/ACTUAL_FULL_FINAL_DATASET.csv`  
**Coverage:** 10 countries × 9 years (2015–2023) = 90 rows

**Countries:** Australia, Brazil, Canada, China, France, Germany, India, Norway, United Kingdom, United States

**Key columns (raw):**

| Column | Description |
|---|---|
| `country`, `year` | Identifiers |
| `ev_sales_cars`, `ev_sales_vans`, `ev_sales_buses`, `ev_sales_trucks`, `ev_sales_2_and_3_wheelers` | Per-type annual EV sales |
| `sum_total_evs_phev_bev` | Total plug-in sales (BEV + PHEV) |
| `total_sales_BEV`, `total_sales_PHEV` | BEV / PHEV split |
| `charging_stations_count` | Public charging stations |
| `total_vehicles_registered` | Total fleet (used as population proxy) |
| `gov_incentive_amount` | Government incentive (currency units) |
| `electricity_price_per_kWh`, `fuel_price_per_liter` | Energy prices |
| `co2_emissions_per_vehicle` | CO₂ per vehicle |

**Derived fields** (computed in `dataLoader.js`):

| Field | Formula |
|---|---|
| `ev_market_share` | `sum_total_evs_phev_bev / total_vehicles_registered × 100` |
| `charger_density` | `charging_stations_count / total_vehicles_registered × 1000` |
| `govt_incentive_score` | `min(10, gov_incentive_amount / 1000)` |
| `low_electricity_price` | `max(0, 10 − electricity_price_per_kWh × 25)` |
| `charger_adequacy` | `min(10, charging_stations_count / sum_total_evs_phev_bev × 100)` |
| `co2_reduction_pct` | Reduction vs each country's 2015 baseline |
