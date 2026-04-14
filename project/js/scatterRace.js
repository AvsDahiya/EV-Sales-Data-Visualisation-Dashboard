


function initScatter(containerSelector, dataset, eventBus) {
  const container = document.querySelector(containerSelector);
  if (!container) return;
  const controlHost = document.getElementById("scatter-toggle-controls");

  const MIN_YEAR = dataset.years[0];
  const MAX_YEAR = dataset.years[dataset.years.length - 1];
  const COUNTRY_COUNT = dataset.countries.length;

  const margin = { top: 22, right: 56, bottom: 58, left: 50 };
  const availableHeight = container.clientHeight || 540;
  const width = Math.max(300, container.clientWidth - margin.left - margin.right);
  const height = Math.max(
    400,
    Math.min(520, availableHeight - margin.top - margin.bottom - 56)
  );

  let currentYear = MAX_YEAR;
  let selectedCountries = [];
  let viewMode = "bump";
  let rankMode = "pressure";
  let renderedPoints = [];

  const rowLookup = new Map(
    dataset.data.map(row => [`${row.country}::${row.year}`, row])
  );

  const seriesByCountry = new Map(dataset.countries.map(country => [country, []]));

  dataset.years.forEach(year => {
    const entries = dataset.countries.map(country => {
      const row = rowLookup.get(`${country}::${year}`) || null;
      const sales = row ? row.sum_total_evs_phev_bev : 0;
      const chargers = row ? row.charging_stations_count : 0;
      const pressureRatio = chargers > 0 ? sales / chargers : Infinity;

      return {
        country,
        year,
        row,
        sales,
        chargers,
        pressureRatio,
        pressureRank: null,
        healthRank: null,
        pressureBaselineRank: null,
        healthBaselineRank: null
      };
    });

    const pressureOrder = entries.slice().sort((a, b) => comparePressureDesc(a, b));
    pressureOrder.forEach((entry, index) => {
      entry.pressureRank = index + 1;
    });

    const healthOrder = entries.slice().sort((a, b) => comparePressureAsc(a, b));
    healthOrder.forEach((entry, index) => {
      entry.healthRank = index + 1;
    });

    entries.forEach(entry => {
      seriesByCountry.get(entry.country).push(entry);
    });
  });

  dataset.countries.forEach(country => {
    const series = seriesByCountry.get(country);
    const baseline = series.find(entry => entry.year === MIN_YEAR);
    if (!baseline) return;

    series.forEach(entry => {
      entry.pressureBaselineRank = baseline.pressureRank;
      entry.healthBaselineRank = baseline.healthRank;
    });
  });

  buildBodyControls();

  const totalWidth = width + margin.left + margin.right;
  const totalHeight = height + margin.top + margin.bottom;
  const clipId = `${(container.id || "scatter").replace(/[^a-zA-Z0-9_-]/g, "-")}-pressure-clip`;

  const svgRoot = d3.select(containerSelector)
    .append("svg")
    .attr("viewBox", `0 0 ${totalWidth} ${totalHeight}`)
    .attr("preserveAspectRatio", "xMidYMid meet");

  svgRoot.append("defs")
    .append("clipPath")
    .attr("id", clipId)
    .append("rect")
    .attr("x", -12)
    .attr("y", -12)
    .attr("width", width + 24)
    .attr("height", height + 24);

  const chart = svgRoot.append("g")
    .attr("transform", `translate(${margin.left},${margin.top})`);

  const xGridG = chart.append("g")
    .attr("class", "grid")
    .attr("transform", `translate(0,${height})`);

  const yGridG = chart.append("g")
    .attr("class", "grid");

  const plot = chart.append("g")
    .attr("clip-path", `url(#${clipId})`);

  const lineGroup = plot.append("g").attr("class", "pressure-line-group");
  const nodeGroup = plot.append("g").attr("class", "pressure-node-group");

  const xAxisG = chart.append("g")
    .attr("class", "axis x-axis")
    .attr("transform", `translate(0,${height})`);

  const yAxisG = chart.append("g")
    .attr("class", "axis y-axis");

  const columnLabelGroup = chart.append("g").attr("class", "pressure-column-labels");
  const endLabelGroup = chart.append("g").attr("class", "pressure-end-labels");
  const noteGroup = chart.append("g").attr("class", "pressure-notes");

  const xAxisLabel = chart.append("text")
    .attr("class", "axis-label")
    .attr("x", width / 2)
    .attr("y", height + 40)
    .attr("text-anchor", "middle");

  const yAxisLabel = chart.append("text")
    .attr("class", "axis-label")
    .attr("transform", "rotate(-90)")
    .attr("x", -height / 2)
    .attr("y", -36)
    .attr("text-anchor", "middle");

  const hoverLayer = chart.append("g")
    .attr("class", "chart-crosshair")
    .style("display", "none")
    .style("pointer-events", "none");

  const hoverLineX = hoverLayer.append("line")
    .attr("class", "chart-crosshair-line")
    .attr("y1", 0)
    .attr("y2", height);

  const hoverLineY = hoverLayer.append("line")
    .attr("class", "chart-crosshair-line")
    .attr("x1", 0)
    .attr("x2", width);

  const hoverBadge = hoverLayer.append("g")
    .attr("class", "chart-hover-badge");

  const hoverBadgeRect = hoverBadge.append("rect")
    .attr("rx", 999)
    .attr("ry", 999);

  const hoverBadgeText = hoverBadge.append("text")
    .attr("class", "chart-hover-badge-text");

  const legendContainer = d3.select(containerSelector)
    .append("div")
    .attr("class", "chart-legend");

  const legendItems = legendContainer.selectAll(".legend-item")
    .data(dataset.countries)
    .enter()
    .append("div")
    .attr("class", "legend-item")
    .style("cursor", "pointer")
    .on("click", (event, country) => {
      selectedCountries = toggleCountryInFilter(selectedCountries, country, dataset.countries);
      eventBus.emit("countryFilterChanged", { countries: [...selectedCountries] });
    });

  legendItems.append("div")
    .attr("class", "legend-swatch")
    .style("background", country => COUNTRY_COLOURS[country]);

  legendItems.append("span")
    .text(country => COUNTRY_SHORT[country]);

  svgRoot
    .on("mousemove.scatter-hover", updateHover)
    .on("mouseleave.scatter-hover", hideHover);

  eventBus.on("yearChanged", ({ year }) => {
    currentYear = +year;
    render();
  });

  eventBus.on("countryFilterChanged", ({ countries }) => {
    selectedCountries = normaliseCountryFilter(countries, dataset.countries);
    render();
  });

  render();

  return { render };

  function comparePressureDesc(a, b) {
    if (!Number.isFinite(a.pressureRatio) && !Number.isFinite(b.pressureRatio)) {
      return d3.ascending(a.country, b.country);
    }
    if (!Number.isFinite(a.pressureRatio)) return -1;
    if (!Number.isFinite(b.pressureRatio)) return 1;

    return d3.descending(a.pressureRatio, b.pressureRatio)
      || d3.descending(a.sales, b.sales)
      || d3.ascending(a.country, b.country);
  }

  function comparePressureAsc(a, b) {
    if (!Number.isFinite(a.pressureRatio) && !Number.isFinite(b.pressureRatio)) {
      return d3.ascending(a.country, b.country);
    }
    if (!Number.isFinite(a.pressureRatio)) return 1;
    if (!Number.isFinite(b.pressureRatio)) return -1;

    return d3.ascending(a.pressureRatio, b.pressureRatio)
      || d3.ascending(a.sales, b.sales)
      || d3.ascending(a.country, b.country);
  }

  function buildBodyControls() {
    if (!controlHost) return;

    controlHost.innerHTML = `
      <div class="panel-segmented-control" data-scatter-control="view">
        <button type="button" class="panel-segmented-btn" data-view="bump">Bump</button>
        <button type="button" class="panel-segmented-btn" data-view="slope">Slope</button>
      </div>
      <div class="panel-segmented-control" data-scatter-control="rank">
        <button type="button" class="panel-segmented-btn" data-rank="pressure">Pressure</button>
        <button type="button" class="panel-segmented-btn" data-rank="health">Health</button>
      </div>
    `;

    controlHost.querySelectorAll("[data-view]").forEach(button => {
      button.addEventListener("click", () => {
        viewMode = button.dataset.view;
        syncBodyControls();
        render();
      });
    });

    controlHost.querySelectorAll("[data-rank]").forEach(button => {
      button.addEventListener("click", () => {
        rankMode = button.dataset.rank;
        syncBodyControls();
        render();
      });
    });

    syncBodyControls();
  }

  function syncBodyControls() {
    if (!controlHost) return;

    controlHost.querySelectorAll("[data-view]").forEach(button => {
      button.classList.toggle("active", button.dataset.view === viewMode);
    });

    controlHost.querySelectorAll("[data-rank]").forEach(button => {
      button.classList.toggle("active", button.dataset.rank === rankMode);
    });
  }

  function getModeLabel() {
    return rankMode === "pressure" ? "Pressure" : "Health";
  }

  function getModeRank(entry) {
    return rankMode === "pressure" ? entry.pressureRank : entry.healthRank;
  }

  function getBaselineRank(entry) {
    return rankMode === "pressure" ? entry.pressureBaselineRank : entry.healthBaselineRank;
  }

  function getVisibleYears() {
    if (viewMode === "bump") {
      return dataset.years.filter(year => year <= currentYear);
    }
    if (currentYear === MIN_YEAR) {
      return [MIN_YEAR];
    }
    return [MIN_YEAR, currentYear];
  }

  function buildXScale(years) {
    if (viewMode === "slope") {
      if (years.length === 1) {
        return d3.scalePoint()
          .domain(years)
          .range([width / 2, width / 2]);
      }

      return d3.scalePoint()
        .domain(years)
        .range([width * 0.14, width * 0.86])
        .padding(0.12);
    }

    return d3.scalePoint()
      .domain(years)
      .range([0, width])
      .padding(0.12);
  }

  function buildVisibleSeries(years) {
    const countries = getCountriesForFilter(selectedCountries, dataset.countries);

    return countries.map(country => ({
      country,
      points: seriesByCountry.get(country).filter(entry => years.includes(entry.year))
    })).filter(series => series.points.length > 0);
  }

  function render() {
    const years = getVisibleYears();
    const xScale = buildXScale(years);
    const singleCountry = getSingleCountryFromFilter(selectedCountries, dataset.countries);
    const filterActive = selectedCountries.length > 0;
    const yScale = d3.scaleLinear()
      .domain([1, COUNTRY_COUNT])
      .range([0, height]);

    const visibleSeries = buildVisibleSeries(years);
    const lineSeries = visibleSeries.filter(series => series.points.length > 1);

    const xTicks = years.slice();
    const yTicks = d3.range(1, COUNTRY_COUNT + 1);

    xAxisG.call(
      d3.axisBottom(xScale)
        .tickValues(xTicks)
        .tickFormat(d3.format("d"))
    );

    yAxisG.call(
      d3.axisLeft(yScale)
        .tickValues(yTicks)
        .tickFormat(rank => `#${rank}`)
    );

    xGridG.call(
      d3.axisBottom(xScale)
        .tickValues(xTicks)
        .tickSize(-height)
        .tickFormat("")
    );

    yGridG.call(
      d3.axisLeft(yScale)
        .tickValues(yTicks)
        .tickSize(-width)
        .tickFormat("")
    );

    xAxisLabel.text(
      viewMode === "bump"
        ? "Year"
        : currentYear === MIN_YEAR
          ? `${MIN_YEAR} Snapshot`
          : `${MIN_YEAR} → ${currentYear} Comparison`
    );

    yAxisLabel.text(
      rankMode === "pressure"
        ? "Pressure Rank (#1 = highest EVs per station)"
        : "Health Rank (#1 = lowest EVs per station)"
    );

    const lineGenerator = d3.line()
      .x(point => xScale(point.year))
      .y(point => yScale(getModeRank(point)));

    const paths = lineGroup.selectAll(".pressure-line")
      .data(lineSeries, series => series.country);

    paths.enter()
      .append("path")
      .attr("class", "pressure-line")
      .attr("fill", "none")
      .merge(paths)
      .attr("stroke", series => COUNTRY_COLOURS[series.country])
      .attr("stroke-width", singleCountry ? 3.25 : filterActive ? 2.5 : 2.1)
      .attr("stroke-linecap", "round")
      .attr("stroke-linejoin", "round")
      .attr("stroke-opacity", filterActive ? 0.94 : 0.82)
      .attr("d", series => lineGenerator(series.points));

    paths.exit().remove();

    const flatPoints = visibleSeries.flatMap(series =>
      series.points.map(point => ({
        ...point,
        px: xScale(point.year),
        py: yScale(getModeRank(point)),
        rank: getModeRank(point)
      }))
    );

    const nodes = nodeGroup.selectAll(".pressure-node")
      .data(flatPoints, point => `${point.country}-${point.year}`);

    nodes.enter()
      .append("circle")
      .attr("class", "pressure-node")
      .merge(nodes)
      .attr("cx", point => point.px)
      .attr("cy", point => point.py)
      .attr("r", singleCountry ? 4.6 : filterActive ? 4 : 3.4)
      .attr("fill", point => COUNTRY_COLOURS[point.country])
      .attr("stroke", "var(--chart-node-stroke)")
      .attr("stroke-width", 1.5)
      .attr("fill-opacity", 0.95);

    nodes.exit().remove();

    const labelPoints = visibleSeries
      .map(series => series.points[series.points.length - 1])
      .filter(Boolean)
      .sort((a, b) => getModeRank(a) - getModeRank(b));

    const endLabels = endLabelGroup.selectAll(".scatter-rank-label")
      .data(labelPoints, point => point.country);

    endLabels.enter()
      .append("text")
      .attr("class", "scatter-rank-label")
      .merge(endLabels)
      .attr("x", point => Math.min(width - 4, xScale(point.year) + 10))
      .attr("y", point => yScale(getModeRank(point)) + 4)
      .attr("text-anchor", "start")
      .attr("fill", point => COUNTRY_COLOURS[point.country])
      .text(point => singleCountry ? `${COUNTRY_SHORT[point.country]} · #${getModeRank(point)}` : COUNTRY_SHORT[point.country]);

    endLabels.exit().remove();

    const columnLabels = viewMode === "slope"
      ? years.map(year => ({ year, x: xScale(year) }))
      : [];

    const columnTexts = columnLabelGroup.selectAll(".scatter-rank-column-label")
      .data(columnLabels, item => item.year);

    columnTexts.enter()
      .append("text")
      .attr("class", "scatter-rank-column-label")
      .merge(columnTexts)
      .attr("x", item => item.x)
      .attr("y", -12)
      .attr("text-anchor", "middle")
      .text(item => item.year);

    columnTexts.exit().remove();

    const notes = viewMode === "slope" && currentYear === MIN_YEAR
      ? [{ text: "Select a later year to compare change." }]
      : [];

    const noteText = noteGroup.selectAll(".scatter-rank-note")
      .data(notes);

    noteText.enter()
      .append("text")
      .attr("class", "scatter-rank-note")
      .merge(noteText)
      .attr("x", width / 2)
      .attr("y", 18)
      .attr("text-anchor", "middle")
      .text(note => note.text);

    noteText.exit().remove();

    legendItems
      .classed("active", country => selectedCountries.includes(country))
      .classed("dimmed", country => filterActive && !selectedCountries.includes(country));

    renderedPoints = flatPoints;
    hideHover();
  }

  function resolveHover(mx, my) {
    if (mx < 0 || mx > width || my < 0 || my > height || !renderedPoints.length) {
      return null;
    }

    let nearestYear = renderedPoints[0].year;
    let nearestXDistance = Infinity;

    renderedPoints.forEach(point => {
      const xDistance = Math.abs(point.px - mx);
      if (xDistance < nearestXDistance) {
        nearestXDistance = xDistance;
        nearestYear = point.year;
      }
    });

    const candidates = renderedPoints.filter(point => point.year === nearestYear);
    let closest = candidates[0];
    let minYDistance = Infinity;

    candidates.forEach(point => {
      const yDistance = Math.abs(point.py - my);
      if (yDistance < minYDistance) {
        minYDistance = yDistance;
        closest = point;
      }
    });

    return closest;
  }

  function formatPressureRatio(value) {
    if (!Number.isFinite(value)) return "No charger baseline";
    if (value >= 100) return `${value.toFixed(0)} EVs / station`;
    if (value >= 10) return `${value.toFixed(1)} EVs / station`;
    return `${value.toFixed(2)} EVs / station`;
  }

  function formatRankShift(entry) {
    const baselineRank = getBaselineRank(entry);
    const currentRankForMode = getModeRank(entry);

    if (!baselineRank) return "No 2015 baseline";
    if (baselineRank === currentRankForMode) return `No change from #${baselineRank}`;
    if (currentRankForMode < baselineRank) {
      const places = baselineRank - currentRankForMode;
      return `Up ${places} place${places === 1 ? "" : "s"} from #${baselineRank}`;
    }

    const places = currentRankForMode - baselineRank;
    return `Down ${places} place${places === 1 ? "" : "s"} from #${baselineRank}`;
  }

  function showTooltip(event, point) {
    const tooltip = document.getElementById("tooltip");
    if (!tooltip) return;

    tooltip.innerHTML = `
      <div class="tooltip-title">
        <span class="tooltip-swatch" style="background:${COUNTRY_COLOURS[point.country]}"></span>
        ${point.country}
        <span class="tooltip-year-mono">${point.year}</span>
      </div>
      <div class="tooltip-row"><span class="tooltip-label">Mode Rank:</span><span class="tooltip-value">${getModeLabel()} #${point.rank}</span></div>
      <div class="tooltip-row"><span class="tooltip-label">EV Sales:</span><span class="tooltip-value">${dataset.formatNumber(point.sales)}</span></div>
      <div class="tooltip-row"><span class="tooltip-label">Chargers:</span><span class="tooltip-value">${dataset.formatNumber(point.chargers)}</span></div>
      <div class="tooltip-row"><span class="tooltip-label">EVs per Station:</span><span class="tooltip-value">${formatPressureRatio(point.pressureRatio)}</span></div>
      <div class="tooltip-row"><span class="tooltip-label">Change vs ${MIN_YEAR}:</span><span class="tooltip-value">${formatRankShift(point)}</span></div>
    `;

    tooltip.classList.add("visible");
    moveTooltip(event);
  }

  function moveTooltip(event) {
    const tooltip = document.getElementById("tooltip");
    if (!tooltip) return;
    tooltip.style.left = `${event.clientX + 15}px`;
    tooltip.style.top = `${event.clientY - 10}px`;
  }

  function hideTooltip() {
    const tooltip = document.getElementById("tooltip");
    if (!tooltip) return;
    tooltip.classList.remove("visible");
  }

  function hideHover() {
    hoverLayer.style("display", "none");
    hideTooltip();
  }

  function updateHover(event) {
    if (event.buttons) {
      hideHover();
      return;
    }

    const [mx, my] = d3.pointer(event, chart.node());
    const point = resolveHover(mx, my);

    if (!point) {
      hideHover();
      return;
    }

    hoverLayer.style("display", null);

    hoverLineX
      .attr("x1", point.px)
      .attr("x2", point.px);

    hoverLineY
      .attr("y1", point.py)
      .attr("y2", point.py);

    hoverBadgeText
      .attr("x", 0)
      .attr("y", 0)
      .text(`${COUNTRY_SHORT[point.country]} · #${point.rank}`);

    const badgeBox = hoverBadgeText.node().getBBox();
    const badgeWidth = badgeBox.width + 16;
    const badgeHeight = badgeBox.height + 10;
    const badgeX = Math.max(0, Math.min(width - badgeWidth, point.px + 12));
    const badgeY = Math.max(18, Math.min(height - badgeHeight / 2, point.py - 12));

    hoverBadge.attr("transform", `translate(${badgeX},${badgeY})`);
    hoverBadgeRect
      .attr("x", badgeBox.x - 8)
      .attr("y", badgeBox.y - 5)
      .attr("width", badgeWidth)
      .attr("height", badgeHeight)
      .attr("fill", "var(--chart-overlay-bg)")
      .attr("stroke", COUNTRY_COLOURS[point.country])
      .attr("stroke-width", 1);

    showTooltip(event, point);
  }
}
