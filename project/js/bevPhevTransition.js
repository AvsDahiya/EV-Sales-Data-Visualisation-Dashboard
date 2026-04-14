function initBevPhevTransition(containerSelector, dataset, eventBus) {
  const container = document.querySelector(containerSelector);
  if (!container) return;

  const panel = container.closest(".chart-panel");
  const subtitleEl = panel ? panel.querySelector(".panel-subtitle") : null;
  const initialSubtitle = subtitleEl ? subtitleEl.textContent : "BEV-share transition line chart over time";

  const margin = { top: 26, right: 78, bottom: 62, left: 72 };
  const width = Math.max(320, container.clientWidth - margin.left - margin.right);
  const height = Math.max(280, Math.min(360, Math.round(width * 0.34)));

  let selectedCountries = [];
  let currentYear = dataset.years[0];
  let renderedPoints = [];

  const svgRoot = d3.select(containerSelector)
    .append("svg")
    .attr("viewBox", `0 0 ${width + margin.left + margin.right} ${height + margin.top + margin.bottom}`)
    .attr("preserveAspectRatio", "xMidYMid meet");

  const chart = svgRoot.append("g")
    .attr("transform", `translate(${margin.left},${margin.top})`);

  const x = d3.scaleLinear()
    .domain(d3.extent(dataset.years))
    .range([0, width]);

  const y = d3.scaleLinear()
    .domain([0, 100])
    .range([height, 0]);

  const gridG = chart.append("g").attr("class", "grid");
  const currentBand = chart.append("rect")
    .attr("class", "bev-phev-band");
  const currentGuide = chart.append("line")
    .attr("class", "bev-phev-current-guide");
  const linesG = chart.append("g").attr("class", "bev-phev-lines");
  const currentDotsG = chart.append("g").attr("class", "bev-phev-current-dots");
  const endLabelsG = chart.append("g").attr("class", "bev-phev-end-labels");

  const xAxisG = chart.append("g")
    .attr("class", "axis x-axis")
    .attr("transform", `translate(0,${height})`);

  const yAxisG = chart.append("g")
    .attr("class", "axis y-axis");

  chart.append("text")
    .attr("class", "axis-label")
    .attr("transform", "rotate(-90)")
    .attr("x", -height / 2)
    .attr("y", -50)
    .attr("text-anchor", "middle")
    .text("↑ BEV Share of Plug-in Sales");

  chart.append("text")
    .attr("class", "axis-label")
    .attr("x", width / 2)
    .attr("y", height + 42)
    .attr("text-anchor", "middle")
    .text("Year");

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

  const hoverDot = hoverLayer.append("circle")
    .attr("class", "chart-hover-dot")
    .attr("r", 5);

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

  const lineGenerator = d3.line()
    .x(d => x(d.year))
    .y(d => y(d.bevShare))
    .curve(d3.curveMonotoneX);

  function getVisibleCountries() {
    return getCountriesForFilter(selectedCountries, dataset.countries);
  }

  function buildSeries() {
    return getVisibleCountries().map(country => {
      const values = dataset.years.map(year => {
        const row = dataset.data.find(entry => entry.country === country && entry.year === year);
        const bev = row ? row.total_sales_BEV : 0;
        const phev = row ? row.total_sales_PHEV : 0;
        const total = row ? row.sum_total_evs_phev_bev : 0;
        const bevShare = total > 0 ? (bev / total) * 100 : 0;
        const phevShare = total > 0 ? (phev / total) * 100 : 0;

        return {
          country,
          year,
          bev,
          phev,
          total,
          bevShare,
          phevShare
        };
      });

      return {
        country,
        short: COUNTRY_SHORT[country],
        color: COUNTRY_COLOURS[country],
        values
      };
    });
  }

  function updateSubtitle(visibleCountries) {
    if (!subtitleEl) return;
    const singleCountry = getSingleCountryFromFilter(selectedCountries, dataset.countries);
    subtitleEl.textContent = singleCountry
      ? `${singleCountry} — BEV-share transition line chart over time`
      : selectedCountries.length > 0
        ? `${visibleCountries.length} selected countries — BEV-share transition line chart over time`
        : initialSubtitle;
  }

  function renderLegend(series) {
    const items = legendContainer.selectAll(".legend-item")
      .data(series, d => d.country);

    const enter = items.enter()
      .append("div")
      .attr("class", "legend-item")
      .style("cursor", "pointer")
      .on("click", (event, d) => {
        const next = toggleCountryInFilter(selectedCountries, d.country, dataset.countries);
        eventBus.emit("countryFilterChanged", { countries: next });
      });

    enter.append("div")
      .attr("class", "legend-swatch");

    enter.append("span");

    enter.merge(items)
      .classed("active", d => selectedCountries.length === 1 && selectedCountries[0] === d.country)
      .classed("dimmed", d => selectedCountries.length > 0 && !selectedCountries.includes(d.country));

    enter.merge(items).select(".legend-swatch")
      .style("background", d => d.color);

    enter.merge(items).select("span")
      .text(d => d.short);

    items.exit().remove();
  }

  function hideHover() {
    hoverLayer.style("display", "none");
    document.getElementById("tooltip").classList.remove("visible");
  }

  function showTooltip(event, point) {
    const tooltip = document.getElementById("tooltip");
    tooltip.innerHTML = `
      <div class="tooltip-title">
        <span class="tooltip-swatch" style="background:${point.color}"></span>
        ${point.country}
        <span class="tooltip-year-mono">${point.year}</span>
      </div>
      <div class="tooltip-row"><span class="tooltip-label">BEV Share:</span><span class="tooltip-value">${point.bevShare.toFixed(1)}%</span></div>
      <div class="tooltip-row"><span class="tooltip-label">PHEV Share:</span><span class="tooltip-value">${point.phevShare.toFixed(1)}%</span></div>
      <div class="tooltip-row"><span class="tooltip-label">BEV Sales:</span><span class="tooltip-value">${dataset.formatNumber(point.bev)}</span></div>
      <div class="tooltip-row"><span class="tooltip-label">PHEV Sales:</span><span class="tooltip-value">${dataset.formatNumber(point.phev)}</span></div>
    `;
    tooltip.classList.add("visible");
    tooltip.style.left = `${event.clientX + 15}px`;
    tooltip.style.top = `${event.clientY - 10}px`;
  }

  function updateHover(event) {
    if (!renderedPoints.length) {
      hideHover();
      return;
    }

    const [mx, my] = d3.pointer(event, chart.node());
    const nearest = renderedPoints.reduce((best, point) => {
      const dx = point.x - mx;
      const dy = point.y - my;
      const distance = dx * dx + dy * dy;
      if (!best || distance < best.distance) {
        return { point, distance };
      }
      return best;
    }, null);

    if (!nearest || nearest.distance > 1800) {
      hideHover();
      return;
    }

    const point = nearest.point;

    hoverLayer.style("display", null);

    hoverLineX
      .attr("x1", point.x)
      .attr("x2", point.x);

    hoverLineY
      .attr("y1", point.y)
      .attr("y2", point.y);

    hoverDot
      .attr("cx", point.x)
      .attr("cy", point.y)
      .attr("fill", point.color);

    hoverBadgeText
      .attr("x", 0)
      .attr("y", 0)
      .text(`${point.short} · ${point.bevShare.toFixed(1)}% BEV`);

    const badgeBox = hoverBadgeText.node().getBBox();
    const badgeWidth = badgeBox.width + 16;
    const badgeHeight = badgeBox.height + 10;
    const badgeX = Math.max(0, Math.min(width - badgeWidth, point.x + 12));
    const badgeY = Math.max(18, Math.min(height - badgeHeight / 2, point.y - 12));

    hoverBadge.attr("transform", `translate(${badgeX},${badgeY})`);
    hoverBadgeRect
      .attr("x", badgeBox.x - 8)
      .attr("y", badgeBox.y - 5)
      .attr("width", badgeWidth)
      .attr("height", badgeHeight)
      .attr("fill", "var(--chart-overlay-bg)")
      .attr("stroke", point.color)
      .attr("stroke-width", 1);

    showTooltip(event, point);
  }

  function getDisplayedSeries(series) {
    return series.map(entry => ({
      ...entry,
      values: entry.values.filter(value => value.year <= currentYear)
    }));
  }

  function renderCurrentYear(series, shouldAnimate) {
    const yearBandWidth = Math.max(10, width / Math.max(6, dataset.years.length * 2.8));
    const guideX = x(currentYear);

    currentBand
      .attr("x", guideX - yearBandWidth / 2)
      .attr("y", 0)
      .attr("width", yearBandWidth)
      .attr("height", height);

    currentGuide
      .attr("x1", guideX)
      .attr("x2", guideX)
      .attr("y1", 0)
      .attr("y2", height);

    const currentPoints = series.map(entry => {
      const point = entry.values[entry.values.length - 1];
      return point ? { ...point, color: entry.color, short: entry.short } : null;
    }).filter(Boolean);

    const dots = currentDotsG.selectAll(".bev-phev-current-dot")
      .data(currentPoints, d => d.country);

    dots.enter()
      .append("circle")
      .attr("class", "bev-phev-current-dot")
      .attr("r", 5)
      .attr("cx", d => x(d.year))
      .attr("cy", d => y(d.bevShare))
      .attr("fill", d => d.color)
      .merge(dots)
      .transition()
      .duration(shouldAnimate ? 320 : 0)
      .attr("cx", d => x(d.year))
      .attr("cy", d => y(d.bevShare))
      .attr("fill", d => d.color);

    dots.exit().remove();
  }

  function render(shouldAnimate = false) {
    const series = buildSeries();
    const displayedSeries = getDisplayedSeries(series);
    updateSubtitle(getVisibleCountries());

    xAxisG.call(d3.axisBottom(x).tickFormat(d3.format("d")).tickValues(dataset.years));
    yAxisG.call(d3.axisLeft(y).ticks(5).tickFormat(value => `${value}%`));

    gridG.call(
      d3.axisLeft(y)
        .ticks(5)
        .tickSize(-width)
        .tickFormat("")
    );
    gridG.select(".domain").remove();

    const lines = linesG.selectAll(".bev-phev-line")
      .data(displayedSeries, d => d.country);

    lines.enter()
      .append("path")
      .attr("class", "bev-phev-line")
      .style("cursor", "pointer")
      .on("click", (event, d) => {
        const next = toggleCountryInFilter(selectedCountries, d.country, dataset.countries);
        eventBus.emit("countryFilterChanged", { countries: next });
      })
      .attr("stroke", d => d.color)
      .classed("active", d => selectedCountries.length === 1 && selectedCountries[0] === d.country)
      .classed("dimmed", d => selectedCountries.length > 0 && !selectedCountries.includes(d.country))
      .attr("d", d => lineGenerator(d.values))
      .merge(lines)
      .attr("stroke", d => d.color)
      .classed("active", d => selectedCountries.length === 1 && selectedCountries[0] === d.country)
      .classed("dimmed", d => selectedCountries.length > 0 && !selectedCountries.includes(d.country))
      .transition()
      .duration(shouldAnimate ? 340 : 0)
      .ease(d3.easeCubicOut)
      .attr("d", d => lineGenerator(d.values));

    lines.exit().remove();

    const endPoints = displayedSeries.map(entry => {
      const point = entry.values[entry.values.length - 1];
      return {
        ...point,
        color: entry.color,
        short: entry.short
      };
    }).filter(Boolean);

    const labels = endLabelsG.selectAll(".bev-phev-end-label")
      .data(endPoints, d => d.country);

    labels.enter()
      .append("text")
      .attr("class", "bev-phev-end-label")
      .merge(labels)
      .transition()
      .duration(shouldAnimate ? 340 : 0)
      .ease(d3.easeCubicOut)
      .attr("x", d => Math.min(width - 4, x(d.year) + 10))
      .attr("y", d => y(d.bevShare))
      .text(d => d.short)
      .style("display", d => series.length > 6 && selectedCountries.length === 0 ? "none" : null);

    labels.exit().remove();

    renderedPoints = displayedSeries.flatMap(entry =>
      entry.values.map(point => ({
        ...point,
        x: x(point.year),
        y: y(point.bevShare),
        color: entry.color,
        short: entry.short
      }))
    );

    renderCurrentYear(displayedSeries, shouldAnimate);
    renderLegend(series);
    hideHover();
  }

  svgRoot.on("mousemove", updateHover)
    .on("mouseleave", hideHover);

  eventBus.on("yearChanged", ({ year, animated }) => {
    currentYear = year;
    render(animated === true);
  });

  eventBus.on("countryFilterChanged", ({ countries }) => {
    selectedCountries = normaliseCountryFilter(countries, dataset.countries);
    render();
  });

  render();

  return { render };
}
