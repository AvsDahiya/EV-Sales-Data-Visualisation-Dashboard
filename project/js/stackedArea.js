


function initStackedArea(containerSelector, dataset, eventBus, options = {}) {
  const container = document.querySelector(containerSelector);
  if (!container) return;
  const panel = container.closest(".chart-panel");
  const subtitleEl = panel ? panel.querySelector(".panel-subtitle") : null;
  const initialSubtitle = subtitleEl ? subtitleEl.textContent : "Breakdown by vehicle type over time";
  const fixedMode = options.mode === "bar" ? "bar" : "area";
  const clipId = `${container.id || "area-container"}-clip`;

  const margin = { top: 20, right: 30, bottom: 78, left: 60 };
  const width = container.clientWidth - margin.left - margin.right;
  const height = container.clientHeight - margin.top - margin.bottom;


  let isBarMode = fixedMode === "bar";
  let selectedCountries = [];
  let activeCategories = new Set();
  let currentYear = dataset.years[0];


  const svgRoot = d3.select(containerSelector)
    .append("svg")
    .attr("viewBox", `0 0 ${width + margin.left + margin.right} ${height + margin.top + margin.bottom}`)
    .attr("preserveAspectRatio", "xMidYMid meet");

  const chart = svgRoot.append("g")
    .attr("transform", `translate(${margin.left},${margin.top})`);


  svgRoot.append("defs").append("clipPath")
    .attr("id", clipId)
    .append("rect")
    .attr("width", width)
    .attr("height", height);

  const chartClipped = chart.append("g")
    .attr("clip-path", `url(#${clipId})`);


  const x = d3.scaleLinear()
    .domain([2015, 2023])
    .range([0, width]);

  const y = d3.scaleLinear()
    .range([height, 0]);


  let zx = x.copy();
  let zy = y.copy();

  const categoryKeys = Object.keys(VEHICLE_CATEGORIES);
  activeCategories = new Set(categoryKeys);


  const xAxisG = chart.append("g")
    .attr("class", "axis x-axis")
    .attr("transform", `translate(0,${height})`);

  const yAxisG = chart.append("g")
    .attr("class", "axis y-axis");

  chart.append("text")
    .attr("class", "axis-label")
    .attr("transform", "rotate(-90)")
    .attr("x", -height / 2)
    .attr("y", -45)
    .attr("text-anchor", "middle")
    .text("↑ EV Sales Volume");

  chart.append("text")
    .attr("class", "axis-label")
    .attr("x", width / 2)
    .attr("y", height + 40)
    .attr("text-anchor", "middle")
    .text("Year");


  const gridG = chart.append("g").attr("class", "grid");

  const legendWrap = d3.select(containerSelector)
    .append("div")
    .attr("class", "chart-legend composition-legend");

  const hoverLayer = chart.append("g")
    .attr("class", "area-crosshair")
    .style("display", "none")
    .style("pointer-events", "none");

  const hoverLineX = hoverLayer.append("line")
    .attr("class", "area-crosshair-line area-crosshair-line-x")
    .attr("y1", 0)
    .attr("y2", height);

  const hoverLineY = hoverLayer.append("line")
    .attr("class", "area-crosshair-line area-crosshair-line-y")
    .attr("x1", 0)
    .attr("x2", width);

  const hoverDot = hoverLayer.append("circle")
    .attr("class", "area-hover-dot")
    .attr("r", 4.5);

  const hoverBadge = hoverLayer.append("g")
    .attr("class", "area-hover-badge");

  const hoverBadgeRect = hoverBadge.append("rect")
    .attr("rx", 999)
    .attr("ry", 999);

  const hoverBadgeText = hoverBadge.append("text")
    .attr("class", "area-hover-badge-text");


  const zoomBehavior = d3.zoom()
    .scaleExtent([1, 8])
    .translateExtent([[0, 0], [width, height]])
    .extent([[0, 0], [width, height]])
    .on("zoom", (event) => {
      zx = event.transform.rescaleX(x);
      zy = event.transform.rescaleY(y);
      renderZoomed();
    });

  svgRoot.call(zoomBehavior);


  const brush = d3.brushX()
    .extent([[0, 0], [width, height]])
    .on("end", (event) => {
      if (!event.selection) return;
      const [x0, x1] = event.selection;
      const start = Math.max(2015, Math.round(x.invert(x0)));
      const end = Math.min(2023, Math.round(x.invert(x1)));
      eventBus.emit("yearRangeChanged", { start, end });

      chart.select(".brush").call(brush.move, null);
    });

  chart.append("g")
    .attr("class", "brush")
    .call(brush);

  function getActiveKeys() {
    const keys = categoryKeys.filter(key => activeCategories.has(key));
    return keys.length ? keys : [categoryKeys[0]];
  }

  function getBarWidth(dataLength) {
    return Math.max(2, (width / Math.max(1, dataLength)) * 0.6);
  }

  function renderLegend(activeKeys) {
    const legendData = activeKeys.map(key => {
      return {
        key,
        label: VEHICLE_CATEGORIES[key].label,
        color: VEHICLE_CATEGORIES[key].color
      };
    });

    const items = legendWrap.selectAll(".legend-item")
      .data(legendData, d => d.key);

    const itemsEnter = items.enter()
      .append("div")
      .attr("class", "legend-item composition-legend-item");

    itemsEnter.append("span")
      .attr("class", "legend-swatch composition-legend-swatch");

    itemsEnter.append("span")
      .attr("class", "area-legend-label");

    itemsEnter.merge(items).select(".composition-legend-swatch")
      .style("background-color", d => d.color);

    itemsEnter.merge(items).select(".area-legend-label")
      .text(d => d.label);

    items.exit().remove();
  }

  function resetSeriesHighlight() {
    chartClipped.selectAll(".area-layer").attr("fill-opacity", 0.7);
    chartClipped.selectAll(".bar-group").attr("opacity", 1);
  }

  function hideHoverState() {
    hoverLayer.style("display", "none");
    resetSeriesHighlight();
    document.getElementById("tooltip").classList.remove("visible");
  }

  function resolveHoveredStack(mx, my, data, activeKeys) {
    if (mx < 0 || mx > width || my < 0 || my > height) return null;

    const hoveredYear = Math.round(zx.invert(mx));
    const year = dataset.years.reduce((closest, candidate) =>
      Math.abs(candidate - hoveredYear) < Math.abs(closest - hoveredYear) ? candidate : closest,
      dataset.years[0]);

    const row = data.find(d => d.year === year);
    if (!row) return null;

    const total = activeKeys.reduce((sum, key) => sum + (row[key] || 0), 0);
    if (total <= 0) return null;

    if (isBarMode) {
      const distanceFromBar = Math.abs(mx - zx(year));
      if (distanceFromBar > getBarWidth(data.length) / 2) return null;
    }

    const cursorValue = zy.invert(my);
    if (cursorValue < 0 || cursorValue > total) return null;

    let lower = 0;
    for (const key of activeKeys) {
      const upper = lower + (row[key] || 0);
      if (cursorValue >= lower && cursorValue <= upper) {
        return {
          key,
          year,
          row,
          total,
          value: row[key] || 0,
          share: total > 0 ? ((row[key] || 0) / total) * 100 : 0
        };
      }
      lower = upper;
    }

    return null;
  }

  function updateHoverState(event) {
    const [mx, my] = d3.pointer(event, chart.node());
    const data = getChartData();
    const activeKeys = getActiveKeys();
    const hover = resolveHoveredStack(mx, my, data, activeKeys);

    if (!hover) {
      hideHoverState();
      return;
    }

    const color = VEHICLE_CATEGORIES[hover.key].color;
    const tooltip = document.getElementById("tooltip");

    hoverLayer.style("display", null);

    hoverLineX
      .attr("x1", mx)
      .attr("x2", mx);

    hoverLineY
      .attr("y1", my)
      .attr("y2", my);

    hoverDot
      .attr("cx", mx)
      .attr("cy", my)
      .attr("fill", color);

    hoverBadgeText
      .attr("x", 0)
      .attr("y", 0)
      .text(`${VEHICLE_CATEGORIES[hover.key].label} · ${dataset.formatNumber(hover.value)}`);

    const badgeBox = hoverBadgeText.node().getBBox();
    const badgeWidth = badgeBox.width + 16;
    const badgeHeight = badgeBox.height + 10;
    const badgeX = Math.max(0, Math.min(width - badgeWidth, mx + 12));
    const badgeY = Math.max(18, Math.min(height - badgeHeight / 2, my - 12));

    hoverBadge
      .attr("transform", `translate(${badgeX},${badgeY})`);

    hoverBadgeRect
      .attr("x", badgeBox.x - 8)
      .attr("y", badgeBox.y - 5)
      .attr("width", badgeWidth)
      .attr("height", badgeHeight)
      .attr("fill", "var(--chart-overlay-bg)")
      .attr("stroke", color)
      .attr("stroke-width", 1);

    chartClipped.selectAll(".area-layer")
      .attr("fill-opacity", d => d.key === hover.key ? 0.86 : 0.24);

    chartClipped.selectAll(".bar-group")
      .attr("opacity", d => d.key === hover.key ? 1 : 0.28);

    tooltip.innerHTML = `
      <div class="tooltip-title">${getCountryFilterLabel(selectedCountries, dataset.countries)} (${hover.year})</div>
      <div class="tooltip-row"><span class="tooltip-label">Stack:</span><span class="tooltip-value">${VEHICLE_CATEGORIES[hover.key].label}</span></div>
      <div class="tooltip-row"><span class="tooltip-label">Value:</span><span class="tooltip-value">${dataset.formatNumber(hover.value)}</span></div>
      <div class="tooltip-row"><span class="tooltip-label">Share:</span><span class="tooltip-value">${hover.share.toFixed(1)}%</span></div>
      <div class="tooltip-row" style="border-top:1px solid var(--border-color);padding-top:4px;margin-top:4px"><span class="tooltip-label">Visible Total:</span><span class="tooltip-value">${dataset.formatNumber(hover.total)}</span></div>
    `;
    tooltip.classList.add("visible");
    tooltip.style.left = (event.clientX + 15) + "px";
    tooltip.style.top = (event.clientY - 10) + "px";
  }


  function getChartData() {
    const countriesToShow = getCountriesForFilter(selectedCountries, dataset.countries);
    const byYear = d3.group(dataset.data, d => d.year);
    return dataset.years
      .filter(year => year <= currentYear)
      .map(year => {
        const rows = (byYear.get(year) || []).filter(d => countriesToShow.includes(d.country));
        const agg = { year };
        categoryKeys.forEach(key => {
          agg[key] = d3.sum(rows, d => d[key]);
        });
        return agg;
      });
  }


  function render(shouldAnimate = false) {
    const data = getChartData();
    const activeKeys = getActiveKeys();


    const stack = d3.stack().keys(activeKeys);
    const series = stack(data);


    const maxY = d3.max(series, s => d3.max(s, d => d[1])) || 1;
    y.domain([0, maxY * 1.05]);


    zx = x.copy();
    zy = y.copy();
    svgRoot.call(zoomBehavior.transform, d3.zoomIdentity);


    const visibleYears = data.map(d => d.year);
    const xTicks = visibleYears.length ? visibleYears : [dataset.years[0]];

    xAxisG.transition().duration(shouldAnimate ? 320 : 0)
      .call(d3.axisBottom(zx).tickValues(xTicks).tickFormat(d3.format("d")));
    yAxisG.transition().duration(shouldAnimate ? 320 : 0)
      .call(d3.axisLeft(zy).ticks(6).tickFormat(d => dataset.formatNumber(d)));
    gridG.call(d3.axisLeft(zy).ticks(6).tickSize(-width).tickFormat(""));
    renderLegend(activeKeys);
    hideHoverState();

    if (fixedMode === "bar") {
      renderBars(data, activeKeys, shouldAnimate);
    } else {
      renderArea(series, shouldAnimate);
    }
  }


  function renderZoomed() {
    xAxisG.call(d3.axisBottom(zx).ticks(9).tickFormat(d3.format("d")));
    yAxisG.call(d3.axisLeft(zy).ticks(6).tickFormat(d => dataset.formatNumber(d)));
    gridG.call(d3.axisLeft(zy).ticks(6).tickSize(-width).tickFormat(""));

    const data = getChartData();
    const activeKeys = getActiveKeys();
    const stack = d3.stack().keys(activeKeys);
    const series = stack(data);
    renderLegend(activeKeys);
    hideHoverState();

    if (isBarMode) {
      renderBars(data, activeKeys, false);
    } else {
      renderArea(series, false);
    }
  }

  function renderArea(series, shouldAnimate) {

    chartClipped.selectAll(".bar-group").remove();

    const area = d3.area()
      .x(d => zx(d.data.year))
      .y0(d => zy(d[0]))
      .y1(d => zy(d[1]))
      .curve(d3.curveMonotoneX);

    const paths = chartClipped.selectAll(".area-layer")
      .data(series, d => d.key);

    paths.enter()
      .append("path")
      .attr("class", "area-layer")
      .attr("fill-opacity", 0.7)
      .attr("fill", d => VEHICLE_CATEGORIES[d.key].color)
      .attr("d", d => area(d))
      .merge(paths)
      .transition()
      .duration(shouldAnimate ? 340 : 0)
      .ease(d3.easeCubicOut)
      .attr("d", area)
      .attr("fill", d => VEHICLE_CATEGORIES[d.key].color);

    paths.exit().transition().duration(300).attr("opacity", 0).remove();
  }

  function renderBars(data, activeKeys, shouldAnimate) {

    chartClipped.selectAll(".area-layer").remove();

    const stack = d3.stack().keys(activeKeys);
    const series = stack(data);

    const xBand = d3.scaleBand()
      .domain(data.map(d => d.year))
      .range([0, width])
      .paddingInner(0.18)
      .paddingOuter(0.08);

    const barWidth = xBand.bandwidth();

    const groups = chartClipped.selectAll(".bar-group")
      .data(series, d => d.key);

    const groupsEnter = groups.enter()
      .append("g")
      .attr("class", "bar-group")
      .attr("fill", d => VEHICLE_CATEGORIES[d.key].color);

    const rects = groupsEnter.merge(groups)
      .selectAll("rect")
      .data(d => d, d => d.data.year);

    rects.enter()
      .append("rect")
      .attr("rx", 2)
      .attr("x", d => xBand(d.data.year))
      .attr("y", height)
      .attr("width", barWidth)
      .attr("height", 0)
      .merge(rects)
      .transition()
      .duration(shouldAnimate ? 340 : 0)
      .ease(d3.easeCubicOut)
      .attr("x", d => xBand(d.data.year))
      .attr("y", d => zy(d[1]))
      .attr("width", barWidth)
      .attr("height", d => zy(d[0]) - zy(d[1]))
      .attr("fill-opacity", 0.8);

    rects.exit().remove();
    groups.exit().remove();
  }


  svgRoot.on("mousemove", updateHoverState);

  svgRoot.on("mouseleave", hideHoverState);


  eventBus.on("countryFilterChanged", ({ countries }) => {
    selectedCountries = normaliseCountryFilter(countries, dataset.countries);
    const singleCountry = getSingleCountryFromFilter(selectedCountries, dataset.countries);
    if (subtitleEl) {
      subtitleEl.textContent = singleCountry
        ? `${singleCountry} — vehicle type breakdown`
        : selectedCountries.length > 1
          ? `${selectedCountries.length} selected countries — aggregated vehicle type breakdown`
          : initialSubtitle;
    }
    render();
  });

  eventBus.on("yearChanged", ({ year, animated }) => {
    currentYear = year;
    render(animated === true);
  });

  eventBus.on("vehicleCategoriesChanged", ({ categories }) => {
    activeCategories = new Set(categories.filter(category => categoryKeys.includes(category)));
    render();
  });


  render();

  return { render };
}
