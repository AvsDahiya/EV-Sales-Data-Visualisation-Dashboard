


function initFeatureMap(containerSelector, dataset, eventBus) {
  const container = document.querySelector(containerSelector);
  if (!container) return;

  const width = container.clientWidth;
  const height = container.clientHeight;

  let currentYear = 2015;
  let selectedCountries = [];
  let landFeatures = null;
  const MULTI_COUNTRY_VALUE = "__feature_map_multi__";

  const labelOffsets = {
    "Canada": { dx: -30, dy: -40, anchor: "end" },
    "United States": { dx: -48, dy: 16, anchor: "end" },
    "Brazil": { dx: 44, dy: 18, anchor: "start" },
    "United Kingdom": { dx: -34, dy: -25, anchor: "end" },
    "France": { dx: -34, dy: 24, anchor: "end" },
    "Norway": { dx: 0, dy: -46, anchor: "middle" },
    "Germany": { dx: 30, dy: -34, anchor: "start" },
    "India": { dx: 0, dy: 45, anchor: "middle" },
    "China": { dx: 58, dy: -2, anchor: "start" },
    "Australia": { dx: 44, dy: 18, anchor: "start" }
  };

  const svgRoot = d3.select(containerSelector)
    .append("svg")
    .attr("viewBox", `0 0 ${width} ${height}`)
    .attr("preserveAspectRatio", "xMidYMid meet");

  const defs = svgRoot.append("defs");
  const mapGlow = defs.append("filter")
    .attr("id", "map-country-glow")
    .attr("x", "-40%")
    .attr("y", "-40%")
    .attr("width", "180%")
    .attr("height", "180%");

  mapGlow.append("feGaussianBlur")
    .attr("stdDeviation", "3")
    .attr("result", "blur");

  const mapGlowMerge = mapGlow.append("feMerge");
  mapGlowMerge.append("feMergeNode").attr("in", "blur");
  mapGlowMerge.append("feMergeNode").attr("in", "SourceGraphic");

  const mapGroup = svgRoot.append("g");
  const linesGroup = svgRoot.append("g").attr("class", "map-lines");
  const labelsGroup = svgRoot.append("g").attr("class", "map-labels");

  const projection = d3.geoNaturalEarth1()
    .scale(width / 5.5)
    .translate([width / 2, height / 1.82]);

  const path = d3.geoPath().projection(projection);

  const yearSelect = d3.select("#feature-map-year-select");
  const countrySelect = d3.select("#feature-map-country-select");

  yearSelect.selectAll("option")
    .data(dataset.years)
    .enter()
    .append("option")
    .attr("value", d => d)
    .text(d => d);

  countrySelect.append("option")
    .attr("value", "")
    .text("All Countries");

  countrySelect.selectAll(".feature-map-country-option")
    .data(dataset.countries)
    .enter()
    .append("option")
    .attr("class", "feature-map-country-option")
    .attr("value", d => d)
    .text(d => d === "United Kingdom" ? "UK" : d === "United States" ? "USA" : d);

  yearSelect.property("value", currentYear);
  countrySelect.property("value", "");

  yearSelect.on("change", function () {
    currentYear = +this.value;
    eventBus.emit("yearChanged", { year: currentYear, animated: false, source: "map-select" });
  });

  countrySelect.on("change", function () {
    if (this.value === MULTI_COUNTRY_VALUE) {
      syncCountrySelect();
      return;
    }
    selectedCountries = this.value ? [this.value] : [];
    eventBus.emit("countryFilterChanged", { countries: [...selectedCountries] });
  });

  function getCountryMenuLabel(country) {
    return country === "United Kingdom" ? "UK" : country === "United States" ? "USA" : country;
  }

  function syncCountrySelect() {
    const normalised = normaliseCountryFilter(selectedCountries, dataset.countries);
    const singleCountry = getSingleCountryFromFilter(normalised, dataset.countries);
    const allOption = countrySelect.select('option[value=""]');
    let summaryOption = countrySelect.select(`option[value="${MULTI_COUNTRY_VALUE}"]`);

    allOption.text(normalised.length ? "All Countries (Reset)" : "All Countries");

    if (!normalised.length) {
      if (!summaryOption.empty()) summaryOption.remove();
      countrySelect.property("value", "");
      countrySelect.attr("title", "All Countries");
      return;
    }

    if (singleCountry) {
      if (!summaryOption.empty()) summaryOption.remove();
      countrySelect.property("value", singleCountry);
      countrySelect.attr("title", singleCountry);
      return;
    }

    const selectedLabels = normalised.map(getCountryMenuLabel);
    const summaryText = selectedLabels.length <= 4
      ? `Selected: ${selectedLabels.join(", ")}`
      : `${normalised.length} Selected: ${selectedLabels.slice(0, 4).join(", ")}…`;

    if (summaryOption.empty()) {
      summaryOption = countrySelect.insert("option", ".feature-map-country-option")
        .attr("value", MULTI_COUNTRY_VALUE);
    }

    summaryOption.text(summaryText);
    countrySelect.property("value", MULTI_COUNTRY_VALUE);
    countrySelect.attr("title", normalised.join(", "));
  }

  function getFeatureName(feature) {
    const id = String(feature.id).padStart(3, "0");
    return ISO_NUMERIC_TO_NAME[id] || ISO_NUMERIC_TO_NAME[String(feature.id)] || null;
  }

  function getCountryRow(country) {
    return dataset.data.find(row => row.country === country && row.year === currentYear);
  }

  function showTooltip(event, row) {
    if (!row) return;

    const ratio = row.charging_stations_count > 0
      ? (row.sum_total_evs_phev_bev / row.charging_stations_count).toFixed(1)
      : "—";

    const tooltip = document.getElementById("tooltip");
    tooltip.innerHTML = `
      <div class="tooltip-title">
        <span class="tooltip-swatch" style="background:${COUNTRY_COLOURS[row.country]}"></span>
        ${row.country} (${row.year})
      </div>
      <div class="tooltip-row"><span class="tooltip-label">EV Sales:</span><span class="tooltip-value">${dataset.formatNumber(row.sum_total_evs_phev_bev)}</span></div>
      <div class="tooltip-row"><span class="tooltip-label">Chargers:</span><span class="tooltip-value">${dataset.formatNumber(row.charging_stations_count)}</span></div>
      <div class="tooltip-row"><span class="tooltip-label">Market Share:</span><span class="tooltip-value">${row.ev_market_share.toFixed(1)}%</span></div>
      <div class="tooltip-row"><span class="tooltip-label">EVs/Station:</span><span class="tooltip-value">${ratio}</span></div>
    `;
    tooltip.classList.add("visible");
    tooltip.style.left = `${event.clientX + 15}px`;
    tooltip.style.top = `${event.clientY - 10}px`;
  }

  function moveTooltip(event) {
    const tooltip = document.getElementById("tooltip");
    tooltip.style.left = `${event.clientX + 15}px`;
    tooltip.style.top = `${event.clientY - 10}px`;
  }

  function hideTooltip() {
    document.getElementById("tooltip").classList.remove("visible");
  }

  function updateHighlight() {
    const filterActive = selectedCountries.length > 0;

    mapGroup.selectAll(".map-country.target")
      .classed("active", feature => selectedCountries.includes(getFeatureName(feature)))
      .classed("dimmed", feature => filterActive && !selectedCountries.includes(getFeatureName(feature)));

    labelsGroup.selectAll(".label-group")
      .classed("active", feature => selectedCountries.includes(getFeatureName(feature)))
      .style("opacity", feature => {
        if (!filterActive) return 1;
        return selectedCountries.includes(getFeatureName(feature)) ? 1 : 0.28;
      });

    linesGroup.selectAll(".pointer-line")
      .classed("active", feature => selectedCountries.includes(getFeatureName(feature)))
      .style("opacity", feature => {
        if (!filterActive) return 1;
        return selectedCountries.includes(getFeatureName(feature)) ? 1 : 0.2;
      });
  }

  function renderLabels() {
    if (!landFeatures) return;

    const targetFeatures = landFeatures.filter(feature => {
      const name = getFeatureName(feature);
      return name && dataset.countries.includes(name);
    });

    const lines = linesGroup.selectAll(".pointer-line")
      .data(targetFeatures, feature => feature.id);

    lines.enter()
      .append("line")
      .attr("class", "pointer-line")
      .merge(lines)
      .attr("x1", feature => path.centroid(feature)[0])
      .attr("y1", feature => path.centroid(feature)[1])
      .attr("x2", feature => {
        const name = getFeatureName(feature);
        return path.centroid(feature)[0] + labelOffsets[name].dx;
      })
      .attr("y2", feature => {
        const name = getFeatureName(feature);
        return path.centroid(feature)[1] + labelOffsets[name].dy;
      });

    lines.exit().remove();

    const labels = labelsGroup.selectAll(".label-group")
      .data(targetFeatures, feature => feature.id);

    const labelsEnter = labels.enter()
      .append("g")
      .attr("class", "label-group")
      .style("cursor", "pointer")
      .on("click", (event, feature) => {
        const name = getFeatureName(feature);
        selectedCountries = toggleCountryInFilter(selectedCountries, name, dataset.countries);
        eventBus.emit("countryFilterChanged", { countries: [...selectedCountries] });
      })
      .on("mouseenter", (event, feature) => showTooltip(event, getCountryRow(getFeatureName(feature))))
      .on("mousemove", moveTooltip)
      .on("mouseleave", hideTooltip);

    labelsEnter.append("text").attr("class", "map-label-name").attr("dy", "-0.9em");
    labelsEnter.append("text").attr("class", "map-label-data row1").attr("dy", "0.45em");
    labelsEnter.append("text").attr("class", "map-label-data row2").attr("dy", "1.75em");

    const labelsMerge = labelsEnter.merge(labels)
      .attr("transform", feature => {
        const name = getFeatureName(feature);
        const x = path.centroid(feature)[0] + labelOffsets[name].dx;
        const y = path.centroid(feature)[1] + labelOffsets[name].dy;
        return `translate(${x}, ${y})`;
      });

    labelsMerge.select(".map-label-name")
      .text(feature => getFeatureName(feature))
      .attr("text-anchor", feature => labelOffsets[getFeatureName(feature)].anchor);

    labelsMerge.select(".map-label-data.row1")
      .text(feature => {
        const row = getCountryRow(getFeatureName(feature));
        return row ? `EVs: ${dataset.formatNumber(row.sum_total_evs_phev_bev)}` : "EVs: No Data";
      })
      .attr("text-anchor", feature => labelOffsets[getFeatureName(feature)].anchor);

    labelsMerge.select(".map-label-data.row2")
      .text(feature => {
        const row = getCountryRow(getFeatureName(feature));
        return row ? `Chg: ${dataset.formatNumber(row.charging_stations_count)}` : "Chg: No Data";
      })
      .attr("text-anchor", feature => labelOffsets[getFeatureName(feature)].anchor);

    labels.exit().remove();
    updateHighlight();
  }

  d3.json("assets/world-110m.json").then(world => {
    landFeatures = topojson.feature(world, world.objects.countries).features;

    mapGroup.selectAll(".map-country")
      .data(landFeatures)
      .enter()
      .append("path")
      .attr("class", feature => {
        const name = getFeatureName(feature);
        return dataset.countries.includes(name) ? "map-country target" : "map-country background";
      })
      .attr("d", path)
      .on("click", (event, feature) => {
        const name = getFeatureName(feature);
        if (!dataset.countries.includes(name)) return;
        selectedCountries = toggleCountryInFilter(selectedCountries, name, dataset.countries);
        eventBus.emit("countryFilterChanged", { countries: [...selectedCountries] });
      })
      .on("mouseenter", (event, feature) => {
        const name = getFeatureName(feature);
        if (!dataset.countries.includes(name)) return;
        showTooltip(event, getCountryRow(name));
      })
      .on("mousemove", moveTooltip)
      .on("mouseleave", hideTooltip);

    renderLabels();
    updateHighlight();
  });

  eventBus.on("yearChanged", ({ year }) => {
    currentYear = year;
    yearSelect.property("value", currentYear);
    renderLabels();
  });

  eventBus.on("countryFilterChanged", ({ countries }) => {
    selectedCountries = normaliseCountryFilter(countries, dataset.countries);
    syncCountrySelect();
    updateHighlight();
  });

  syncCountrySelect();

  return { renderLabels, updateHighlight };
}
