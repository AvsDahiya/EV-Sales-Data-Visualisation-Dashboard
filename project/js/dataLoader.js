






const COUNTRY_COLOURS = {
  "Australia": "#10b981",
  "Brazil": "#22c55e",
  "Canada": "#a855f7",
  "China": "#ef4444",
  "France": "#8b5cf6",
  "Germany": "#f59e0b",
  "India": "#f97316",
  "Norway": "#06b6d4",
  "United Kingdom": "#ec4899",
  "United States": "#3b82f6"
};


const COUNTRY_SHORT = {
  "Australia": "AU",
  "Brazil": "BR",
  "Canada": "CA",
  "China": "CN",
  "France": "FR",
  "Germany": "DE",
  "India": "IN",
  "Norway": "NO",
  "United Kingdom": "UK",
  "United States": "US"
};


function normaliseCountryFilter(countries, availableCountries) {
  if (!Array.isArray(countries) || !Array.isArray(availableCountries)) {
    return [];
  }

  const allowed = new Set(availableCountries);
  const seen = new Set();

  return availableCountries.filter(country => {
    const include = countries.includes(country) && allowed.has(country) && !seen.has(country);
    if (include) {
      seen.add(country);
    }
    return include;
  });
}


function getCountriesForFilter(selectedCountries, availableCountries) {
  const normalised = normaliseCountryFilter(selectedCountries, availableCountries);
  return normalised.length ? normalised : [...availableCountries];
}


function toggleCountryInFilter(selectedCountries, country, availableCountries) {
  const normalised = normaliseCountryFilter(selectedCountries, availableCountries);
  if (!country || !availableCountries.includes(country)) {
    return normalised;
  }

  const next = new Set(normalised);
  if (next.has(country)) {
    next.delete(country);
  } else {
    next.add(country);
  }

  return availableCountries.filter(name => next.has(name));
}


function getSingleCountryFromFilter(selectedCountries, availableCountries) {
  const normalised = normaliseCountryFilter(selectedCountries, availableCountries);
  return normalised.length === 1 ? normalised[0] : null;
}


function getCountryFilterLabel(selectedCountries, availableCountries, allLabel = "All Countries") {
  const normalised = normaliseCountryFilter(selectedCountries, availableCountries);
  if (!normalised.length) return allLabel;
  if (normalised.length === 1) return normalised[0];
  return `${normalised.length} Countries`;
}


const ISO_NUMERIC_TO_NAME = {
  "036": "Australia",
  "076": "Brazil",
  "124": "Canada",
  "156": "China",
  "250": "France",
  "276": "Germany",
  "356": "India",
  "578": "Norway",
  "826": "United Kingdom",
  "840": "United States"
};


const VEHICLE_CATEGORIES = {
  "cars": { label: "Cars", color: "#3b82f6" },
  "two_three_wheelers": { label: "2/3 Wheelers", color: "#06b6d4" },
  "vans": { label: "Vans", color: "#10b981" },
  "buses": { label: "Buses", color: "#f59e0b" },
  "trucks": { label: "Trucks", color: "#ef4444" }
};


const RADAR_DIMENSIONS = [
  { key: "ev_market_share", label: "EV Market Share", unit: "%" },
  { key: "charger_density", label: "Charger Density", unit: "/1K ppl" },
  { key: "govt_incentive_score", label: "Gov Incentive", unit: "score" },
  { key: "low_electricity_price", label: "Low Elec. Price", unit: "" },
  { key: "charger_adequacy", label: "Charger Adequacy", unit: "" },
  { key: "co2_reduction_pct", label: "CO₂ Reduction", unit: "%" }
];






async function loadData() {
  const raw = await d3.csv("data/ACTUAL_FULL_FINAL_DATASET.csv");


  const numericFields = [
    "year",
    "total_vehicles_registered",
    "total_sales_BEV",
    "total_sales_PHEV",
    "ev_sales_2_and_3_wheelers",
    "ev_sales_buses",
    "ev_sales_cars",
    "ev_sales_trucks",
    "ev_sales_vans",
    "sum_total_evs_phev_bev",
    "charging_stations_count",
    "avg_cost_ev",
    "avg_cost_gasoline_vehicle",
    "gov_incentive_amount",
    "co2_emissions_per_vehicle",
    "fuel_price_per_liter",
    "electricity_price_per_kWh"
  ];

  const data = raw
    .filter(row => row.country && row.country.trim() !== "")
    .map(row => {
      const d = { ...row };


      numericFields.forEach(f => {
        d[f] = +d[f] || 0;
      });


      d.cars = d.ev_sales_cars;
      d.two_three_wheelers = d.ev_sales_2_and_3_wheelers;
      d.vans = d.ev_sales_vans;
      d.buses = d.ev_sales_buses;
      d.trucks = d.ev_sales_trucks;


      d.population = d.total_vehicles_registered;


      d.ev_market_share = d.total_vehicles_registered > 0
        ? (d.sum_total_evs_phev_bev / d.total_vehicles_registered) * 100
        : 0;


      d.charger_density = d.total_vehicles_registered > 0
        ? (d.charging_stations_count / d.total_vehicles_registered) * 1000
        : 0;


      d.govt_incentive_score = Math.min(10, d.gov_incentive_amount / 1000);


      d.low_electricity_price = d.electricity_price_per_kWh > 0
        ? Math.max(0, 10 - d.electricity_price_per_kWh * 25)
        : 5;


      d.charger_adequacy = d.sum_total_evs_phev_bev > 0
        ? Math.min(10, (d.charging_stations_count / d.sum_total_evs_phev_bev) * 100)
        : 0;


      d.co2_emissions_mt = d.co2_emissions_per_vehicle;

      return d;
    });


  data.forEach(d => {
    const baseRow = data.find(r => r.country === d.country && r.year === 2015);
    if (!baseRow || baseRow.co2_emissions_mt === 0) {
      d.co2_reduction_pct = 0;
    } else {
      d.co2_reduction_pct = Math.max(0,
        ((baseRow.co2_emissions_mt - d.co2_emissions_mt) / baseRow.co2_emissions_mt) * 100
      );
    }
  });

  const countries = [...new Set(data.map(d => d.country))].sort();
  const years = [...new Set(data.map(d => d.year))].sort((a, b) => a - b);


  function formatNumber(n) {
    if (n >= 1e9) return (n / 1e9).toFixed(1) + "B";
    if (n >= 1e6) return (n / 1e6).toFixed(1) + "M";
    if (n >= 1e3) return (n / 1e3).toFixed(1) + "K";
    return n.toFixed(0);
  }

  console.log(`📊 Loaded ${data.length} rows across ${countries.length} countries and ${years.length} years.`);

  return { data, countries, years, formatNumber };
}
