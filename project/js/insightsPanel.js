

function initInsightsPanel(dataset, eventBus) {
  const panel = document.getElementById("insights-panel");
  if (!panel) return;

  const subtitleEl = panel.querySelector(".panel-subtitle");
  const insightsGrid = panel.querySelector(".insights-grid");
  const latestYear = d3.max(dataset.years);
  const genericSubtitle = "What the data tells us";
  const radarExtents = {};

  RADAR_DIMENSIONS.forEach(dim => {
    radarExtents[dim.key] = d3.extent(dataset.data, row => row[dim.key]);
  });

  let selectedCountries = [];

  const genericInsights = [
    {
      title: "Scale Isn’t Readiness",
      body: "The maps and hierarchy views show that the biggest EV markets are not automatically the most balanced ones. Scale, charger coverage, and readiness still diverge sharply across the 10-country sample."
    },
    {
      title: "Pressure Ranking Makes Strain Comparable",
      body: "The pressure-ranking bump and slope views turn EVs per charger into a direct leaderboard, making it easier to see which countries are carrying the heaviest charging strain and whether that rank is improving or worsening."
    },
    {
      title: "Vehicle Mix Changes What Countries Need",
      body: "The composition, sunburst, and treemap views show why charger strategy cannot be one-size-fits-all. Passenger-car-heavy markets, 2/3-wheel growth, and commercial segments all imply different network needs."
    },
    {
      title: "Readiness Is Multi-Dimensional",
      body: "The radar comparison ties together market share, charger density, incentives, electricity prices, adequacy, and CO2 reduction. Countries can lead on adoption yet still pull inward on one weak readiness dimension."
    }
  ];

  function renderCards(cards) {
    insightsGrid.innerHTML = cards.map(card => `
      <div class="insight-card">
        <h4>${card.title}</h4>
        <p>${card.body}</p>
      </div>
    `).join("");
  }

  function ordinal(value) {
    const mod10 = value % 10;
    const mod100 = value % 100;
    if (mod10 === 1 && mod100 !== 11) return `${value}st`;
    if (mod10 === 2 && mod100 !== 12) return `${value}nd`;
    if (mod10 === 3 && mod100 !== 13) return `${value}rd`;
    return `${value}th`;
  }

  function ratioForRow(row) {
    return row && row.charging_stations_count > 0
      ? row.sum_total_evs_phev_bev / row.charging_stations_count
      : null;
  }

  function compareRatioDesc(a, b) {
    if (!Number.isFinite(a.ratio) && !Number.isFinite(b.ratio)) return d3.ascending(a.country, b.country);
    if (!Number.isFinite(a.ratio)) return -1;
    if (!Number.isFinite(b.ratio)) return 1;

    return d3.descending(a.ratio, b.ratio)
      || d3.descending(a.sales, b.sales)
      || d3.ascending(a.country, b.country);
  }

  function compareRatioAsc(a, b) {
    if (!Number.isFinite(a.ratio) && !Number.isFinite(b.ratio)) return d3.ascending(a.country, b.country);
    if (!Number.isFinite(a.ratio)) return 1;
    if (!Number.isFinite(b.ratio)) return -1;

    return d3.ascending(a.ratio, b.ratio)
      || d3.ascending(a.sales, b.sales)
      || d3.ascending(a.country, b.country);
  }

  function buildRatioRankMaps(rows) {
    const enriched = rows
      .filter(Boolean)
      .map(row => ({
        country: row.country,
        ratio: ratioForRow(row),
        sales: row.sum_total_evs_phev_bev,
        chargers: row.charging_stations_count
      }));

    return {
      pressure: new Map(
        enriched
          .slice()
          .sort(compareRatioDesc)
          .map((row, index) => [row.country, index + 1])
      ),
      health: new Map(
        enriched
          .slice()
          .sort(compareRatioAsc)
          .map((row, index) => [row.country, index + 1])
      )
    };
  }

  function formatRatio(value) {
    return Number.isFinite(value) ? value.toFixed(value >= 100 ? 0 : 1) : "—";
  }

  function pressureDescriptor(value) {
    return Number.isFinite(value)
      ? `${formatRatio(value)} EV sales per station`
      : "no recorded public charger base";
  }

  function normaliseReadiness(value, dimKey) {
    const [min, max] = radarExtents[dimKey];
    if (!Number.isFinite(value)) return 0;
    if (max === min) return 0.5;
    return (value - min) / (max - min);
  }

  function growthSummary(current, start, singularLabel, pluralLabel) {
    if (current <= 0 && start <= 0) {
      return `${pluralLabel} stayed close to zero`;
    }

    if (start > 0) {
      const multiple = current / start;
      if (multiple >= 1.15) {
        const rounded = multiple >= 10 ? multiple.toFixed(0) : multiple.toFixed(1);
        return `${pluralLabel} grew ${rounded}x`;
      }
      if (multiple <= 0.85) {
        return `${pluralLabel} fell from ${dataset.formatNumber(start)} to ${dataset.formatNumber(current)}`;
      }
    }

    if (start === 0 && current > 0) {
      return `${pluralLabel} rose from near-zero to ${dataset.formatNumber(current)}`;
    }

    return `${pluralLabel} moved from ${dataset.formatNumber(start)} to ${dataset.formatNumber(current)}`;
  }

  function vehicleMixImplication(categoryKey) {
    if (categoryKey === "cars") {
      return "That keeps the biggest pressure on widespread public and home charging coverage.";
    }
    if (categoryKey === "two_three_wheelers") {
      return "That points to a lighter urban charging or swapping footprint than a car-led market would need.";
    }
    if (categoryKey === "vans" || categoryKey === "trucks") {
      return "That leans infrastructure demand toward depot access and corridor charging.";
    }
    if (categoryKey === "buses") {
      return "That makes high-capacity depot charging more important than broad public coverage.";
    }
    return "That mix changes the type of infrastructure the market needs next.";
  }

  function getEffectiveCountry() {
    return getSingleCountryFromFilter(selectedCountries, dataset.countries);
  }

  function pressureShiftSummary(currentRank, baselineRank, baselineYear) {
    if (!currentRank || !baselineRank) {
      return `no comparable ${baselineYear} pressure baseline`;
    }
    if (currentRank < baselineRank) {
      const moved = baselineRank - currentRank;
      return `moved ${moved} place${moved === 1 ? "" : "s"} closer to the highest-pressure position since ${baselineYear}`;
    }
    if (currentRank > baselineRank) {
      const moved = currentRank - baselineRank;
      return `eased ${moved} place${moved === 1 ? "" : "s"} lower in the pressure table since ${baselineYear}`;
    }
    return `held the same pressure rank as ${baselineYear}`;
  }

  function buildCountryInsights(country) {
    const countrySeries = dataset.data
      .filter(row => row.country === country)
      .sort((a, b) => a.year - b.year);

    if (!countrySeries.length) {
      return genericInsights;
    }

    const latest = countrySeries.find(row => row.year === latestYear) || countrySeries[countrySeries.length - 1];
    const baseline = countrySeries[0];
    const latestRows = dataset.countries
      .map(name => dataset.data.find(row => row.country === name && row.year === latest.year))
      .filter(Boolean);
    const baselineRows = dataset.countries
      .map(name => dataset.data.find(row => row.country === name && row.year === baseline.year))
      .filter(Boolean);
    const latestRatioRanks = buildRatioRankMaps(latestRows);
    const baselineRatioRanks = buildRatioRankMaps(baselineRows);

    const salesRank = latestRows
      .slice()
      .sort((a, b) => b.sum_total_evs_phev_bev - a.sum_total_evs_phev_bev)
      .findIndex(row => row.country === country) + 1;

    const shareRank = latestRows
      .slice()
      .sort((a, b) => b.ev_market_share - a.ev_market_share)
      .findIndex(row => row.country === country) + 1;

    const latestRatio = ratioForRow(latest);
    const ratioMedian = d3.median(
      latestRows
        .map(ratioForRow)
        .filter(value => Number.isFinite(value))
    ) || 0;
    const pressureRank = latestRatioRanks.pressure.get(country);
    const healthRank = latestRatioRanks.health.get(country);
    const pressureShiftText = pressureShiftSummary(
      pressureRank,
      baselineRatioRanks.pressure.get(country),
      baseline.year
    );

    const salesGrowthText = growthSummary(
      latest.sum_total_evs_phev_bev,
      baseline.sum_total_evs_phev_bev,
      "sale",
      "EV sales"
    );

    const chargersGrowthText = growthSummary(
      latest.charging_stations_count,
      baseline.charging_stations_count,
      "station",
      "charging infrastructure"
    );

    const salesGrowthMultiple = baseline.sum_total_evs_phev_bev > 0
      ? latest.sum_total_evs_phev_bev / baseline.sum_total_evs_phev_bev
      : null;
    const chargersGrowthMultiple = baseline.charging_stations_count > 0
      ? latest.charging_stations_count / baseline.charging_stations_count
      : null;

    let growthBalanceText = "Both demand and infrastructure are expanding at a similar pace.";
    if (Number.isFinite(salesGrowthMultiple) && Number.isFinite(chargersGrowthMultiple)) {
      if (salesGrowthMultiple > chargersGrowthMultiple * 1.35) {
        growthBalanceText = "Demand has grown faster than the public charging base, so pressure is building over time.";
      } else if (chargersGrowthMultiple > salesGrowthMultiple * 1.35) {
        growthBalanceText = "Infrastructure has scaled faster than demand, which supports future headroom.";
      }
    }

    const mixRows = Object.entries(VEHICLE_CATEGORIES).map(([key, meta]) => ({
      key,
      label: meta.label,
      value: latest[key] || 0
    })).sort((a, b) => b.value - a.value);

    const dominant = mixRows[0];
    const runnerUp = mixRows[1] || mixRows[0];
    const totalMix = d3.sum(mixRows, row => row.value) || 0;
    const dominantShare = totalMix > 0 ? (dominant.value / totalMix) * 100 : 0;
    const runnerUpShare = totalMix > 0 ? (runnerUp.value / totalMix) * 100 : 0;
    const readinessScores = RADAR_DIMENSIONS.map(dim => ({
      ...dim,
      score: normaliseReadiness(latest[dim.key], dim.key)
    })).sort((a, b) => b.score - a.score);
    const strongestReadiness = readinessScores[0];
    const weakestReadiness = readinessScores[readinessScores.length - 1];
    const readinessSpread = strongestReadiness.score - weakestReadiness.score;
    const readinessShape = readinessSpread >= 0.38
      ? "noticeably uneven"
      : readinessSpread <= 0.18
        ? "fairly balanced"
        : "mixed";

    return [
      {
        title: `${latest.year} Market Position`,
        body: `${country} ranks ${ordinal(salesRank)} on EV sales volume in ${latest.year} with ${dataset.formatNumber(latest.sum_total_evs_phev_bev)} sales, and ${ordinal(shareRank)} on EV market share at ${latest.ev_market_share.toFixed(1)}%.`
      },
      {
        title: "Pressure Ranking",
        body: `In ${latest.year}, ${country} sits ${ordinal(pressureRank)} in Pressure mode and ${ordinal(healthRank)} in Health mode at ${pressureDescriptor(latestRatio)}, against a cross-country median of ${formatRatio(ratioMedian)}. The bump and slope views show it has ${pressureShiftText}.`
      },
      {
        title: "Readiness Profile",
        body: `The radar profile is strongest on ${strongestReadiness.label} and weakest on ${weakestReadiness.label} in ${latest.year}. That gives ${country} a ${readinessShape} readiness shape rather than a uniformly strong one across all six dimensions.`
      },
      {
        title: `Growth And Vehicle Mix`,
        body: `From ${baseline.year} to ${latest.year}, ${salesGrowthText} while ${chargersGrowthText}. ${growthBalanceText} ${dominant.label} made up ${dominantShare.toFixed(1)}% of the tracked EV mix in ${latest.year}, ahead of ${runnerUp.label} at ${runnerUpShare.toFixed(1)}%. ${vehicleMixImplication(dominant.key)}`
      }
    ];
  }

  function render() {
    const effectiveCountry = getEffectiveCountry();

    if (effectiveCountry && dataset.countries.includes(effectiveCountry)) {
      subtitleEl.textContent = `${effectiveCountry} — country-specific insights`;
      renderCards(buildCountryInsights(effectiveCountry));
      return;
    }

    subtitleEl.textContent = selectedCountries.length > 1
      ? "Multiple countries selected — showing whole-application insights"
      : genericSubtitle;
    renderCards(genericInsights);
  }

  eventBus.on("countryFilterChanged", ({ countries }) => {
    selectedCountries = normaliseCountryFilter(countries, dataset.countries);
    render();
  });

  render();

  return { render };
}
