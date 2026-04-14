


function initDualAxis(containerSelector, dataset, eventBus) {
  const container = document.querySelector(containerSelector);
  if (!container) return;

  const panel = container.closest('.chart-panel');


  let selectedCountries = [];
  let yearRangeMin = 0;
  let yearRangeMax = dataset.years.length - 1;
  let brushRange = null;




  const sliderRow = d3.select(containerSelector)
    .insert("div", ":first-child")
    .attr("class", "trend-slider-row");

  const sliderHeader = sliderRow.append("div")
    .attr("class", "trend-slider-header");

  sliderHeader.append("span")
    .attr("class", "trend-slider-label")
    .text("Time Period");

  const sliderRange = sliderHeader.append("span")
    .attr("class", "trend-slider-range")
    .text(`${dataset.years[yearRangeMin]} – ${dataset.years[yearRangeMax]}`);


  const sliderContainer = sliderRow.append("div")
    .attr("class", "trend-slider-container");

  const sliderMin = sliderContainer.append("input")
    .attr("type", "range")
    .attr("class", "trend-range-input trend-range-min")
    .attr("min", 0)
    .attr("max", dataset.years.length - 1)
    .attr("value", yearRangeMin)
    .attr("step", 1);

  const sliderMax = sliderContainer.append("input")
    .attr("type", "range")
    .attr("class", "trend-range-input trend-range-max")
    .attr("min", 0)
    .attr("max", dataset.years.length - 1)
    .attr("value", yearRangeMax)
    .attr("step", 1);

  const sliderTicks = sliderRow.append("div")
    .attr("class", "trend-slider-ticks");

  sliderTicks.append("span").text(dataset.years[0]);
  sliderTicks.append("span").text(dataset.years[dataset.years.length - 1]);


  sliderMin.on("input", function () {
    yearRangeMin = Math.min(+this.value, yearRangeMax - 1);
    this.value = yearRangeMin;
    updateSliderUI();
    brushRange = null;
    render();
  });

  sliderMax.on("input", function () {
    yearRangeMax = Math.max(+this.value, yearRangeMin + 1);
    this.value = yearRangeMax;
    updateSliderUI();
    brushRange = null;
    render();
  });

  function updateSliderUI() {
    sliderRange.text(`${dataset.years[yearRangeMin]} – ${dataset.years[yearRangeMax]}`);
  }


  const statsPanel = d3.select(containerSelector)
    .insert("div", ":first-child")
    .attr("class", "trend-stats-panel")
    .style("display", "none");

  const statsHeader = statsPanel.append("div")
    .attr("class", "trend-stats-header");

  statsHeader.append("span")
    .attr("class", "trend-stats-title")
    .text("Selected Period Analysis:");

  const statsBadge = statsHeader.append("span")
    .attr("class", "trend-stats-badge");

  const statsGrid = statsPanel.append("div")
    .attr("class", "trend-stats-grid");

  const statEVGrowth = statsGrid.append("div").attr("class", "trend-stat-item");
  statEVGrowth.append("div").attr("class", "trend-stat-label").text("EV Sales Growth");
  const statEVValue = statEVGrowth.append("div").attr("class", "trend-stat-value ev-value");

  const statInfra = statsGrid.append("div").attr("class", "trend-stat-item");
  statInfra.append("div").attr("class", "trend-stat-label").text("Infrastructure Growth");
  const statInfraValue = statInfra.append("div").attr("class", "trend-stat-value infra-value");

  const statRatio = statsGrid.append("div").attr("class", "trend-stat-item");
  statRatio.append("div").attr("class", "trend-stat-label").text("Avg EVs per Station");
  const statRatioValue = statRatio.append("div").attr("class", "trend-stat-value ratio-value");


  const margin = { top: 32, right: 72, bottom: 78, left: 72 };
  const chartWidth = Math.max(260, container.clientWidth - margin.left - margin.right);
  const chartHeight = Math.max(300, Math.min(390, Math.round(chartWidth * 0.72)));


  const svgRoot = d3.select(containerSelector)
    .append("svg")
    .attr("viewBox", `0 0 ${chartWidth + margin.left + margin.right} ${chartHeight + margin.top + margin.bottom}`)
    .attr("preserveAspectRatio", "xMidYMid meet");

  const chart = svgRoot.append("g")
    .attr("transform", `translate(${margin.left},${margin.top})`);


  svgRoot.append("defs").append("clipPath")
    .attr("id", "trend-clip")
    .append("rect")
    .attr("x", -14)
    .attr("y", -14)
    .attr("width", chartWidth + 28)
    .attr("height", chartHeight + 28);


  const defs = svgRoot.select("defs");
  const salesGradient = defs.append("linearGradient")
    .attr("id", "salesAreaGradient")
    .attr("x1", "0").attr("y1", "0")
    .attr("x2", "0").attr("y2", "1");
  salesGradient.append("stop").attr("offset", "5%").attr("stop-color", "#3b82f6").attr("stop-opacity", 0.3);
  salesGradient.append("stop").attr("offset", "95%").attr("stop-color", "#3b82f6").attr("stop-opacity", 0);


  const x = d3.scaleLinear().range([0, chartWidth]);
  const yLeft = d3.scaleLinear().range([chartHeight, 0]);
  const yRight = d3.scaleLinear().range([chartHeight, 0]);


  let zx = x.copy();
  let zyLeft = yLeft.copy();
  let zyRight = yRight.copy();


  const xAxisG = chart.append("g")
    .attr("class", "axis x-axis")
    .attr("transform", `translate(0,${chartHeight})`);

  const yLeftAxisG = chart.append("g")
    .attr("class", "axis y-axis-left");

  const yRightAxisG = chart.append("g")
    .attr("class", "axis y-axis-right")
    .attr("transform", `translate(${chartWidth},0)`);


  chart.append("text")
    .attr("class", "axis-label")
    .attr("x", -chartHeight / 2)
    .attr("y", -50)
    .attr("transform", "rotate(-90)")
    .attr("text-anchor", "middle")
    .attr("fill", "#3b82f6")
    .text("↑ Total EV Sales");

  chart.append("text")
    .attr("class", "axis-label")
    .attr("x", -chartHeight / 2)
    .attr("y", chartWidth + 55)
    .attr("transform", "rotate(-90)")
    .attr("text-anchor", "middle")
    .attr("fill", "#10b981")
    .text("↑ Charging Stations");

  chart.append("text")
    .attr("class", "axis-label")
    .attr("x", chartWidth / 2)
    .attr("y", chartHeight + 40)
    .attr("text-anchor", "middle")
    .text("Year");


  const gridG = chart.append("g").attr("class", "grid");


  const chartClipped = chart.append("g")
    .attr("clip-path", "url(#trend-clip)");



  const salesArea = chartClipped.append("path")
    .attr("class", "trend-area-sales")
    .attr("fill", "url(#salesAreaGradient)");


  const chargersArea = chartClipped.append("path")
    .attr("class", "trend-area-chargers")
    .attr("fill", "#10b981")
    .attr("fill-opacity", 0.06);


  const gapArea = chartClipped.append("path")
    .attr("class", "gap-fill")
    .attr("fill", "rgba(239, 68, 68, 0.06)")
    .attr("stroke", "none");


  const salesLine = chartClipped.append("path")
    .attr("class", "trend-line-sales")
    .attr("fill", "none")
    .attr("stroke", "#3b82f6")
    .attr("stroke-width", 2.5)
    .attr("stroke-linecap", "round");

  const chargersLine = chartClipped.append("path")
    .attr("class", "trend-line-chargers")
    .attr("fill", "none")
    .attr("stroke", "#10b981")
    .attr("stroke-width", 3)
    .attr("stroke-linecap", "round");


  const salesDotsG = chartClipped.append("g").attr("class", "sales-dots");
  const chargersDotsG = chartClipped.append("g").attr("class", "chargers-dots");
  let renderedData = [];

  const hoverLayer = chart.append("g")
    .attr("class", "chart-crosshair")
    .style("display", "none")
    .style("pointer-events", "none");

  const hoverLineX = hoverLayer.append("line")
    .attr("class", "chart-crosshair-line")
    .attr("y1", 0)
    .attr("y2", chartHeight);

  const hoverLineY = hoverLayer.append("line")
    .attr("class", "chart-crosshair-line")
    .attr("x1", 0)
    .attr("x2", chartWidth);

  const hoverBadge = hoverLayer.append("g")
    .attr("class", "chart-hover-badge");

  const hoverBadgeRect = hoverBadge.append("rect")
    .attr("rx", 999)
    .attr("ry", 999);

  const hoverBadgeText = hoverBadge.append("text")
    .attr("class", "chart-hover-badge-text");


  const zoomBehavior = d3.zoom()
    .scaleExtent([1, 8])
    .translateExtent([[0, 0], [chartWidth, chartHeight]])
    .extent([[0, 0], [chartWidth, chartHeight]])
    .on("zoom", (event) => {
      zx = event.transform.rescaleX(x);
      zyLeft = event.transform.rescaleY(yLeft);
      zyRight = event.transform.rescaleY(yRight);
      renderZoomed();
    });

  svgRoot.call(zoomBehavior);


  const brush = d3.brushX()
    .extent([[0, 0], [chartWidth, chartHeight]])
    .on("end", brushed);

  const brushG = chart.append("g")
    .attr("class", "brush trend-brush")
    .call(brush);


  brushG.selectAll(".selection")
    .attr("fill", "rgba(139, 92, 246, 0.15)")
    .attr("stroke", "#8b5cf6")
    .attr("stroke-width", 1);

  function brushed(event) {
    if (!event.selection) {
      brushRange = null;
    } else {
      const [x0, x1] = event.selection;
      brushRange = [
        Math.max(dataset.years[yearRangeMin], Math.round(x.invert(x0))),
        Math.min(dataset.years[yearRangeMax], Math.round(x.invert(x1)))
      ];
    }
    updateStats();
    if (brushRange) {
      eventBus.emit("yearRangeChanged", { start: brushRange[0], end: brushRange[1] });
    }
  }


  const legendContainer = d3.select(containerSelector)
    .append("div")
    .attr("class", "chart-legend");

  [
    { label: "EV Sales", color: "#3b82f6" },
    { label: "Charging Stations", color: "#10b981" },
    { label: "Infrastructure Gap", color: "rgba(239, 68, 68, 0.3)" }
  ].forEach(item => {
    const leg = legendContainer.append("div").attr("class", "legend-item");
    leg.append("div").attr("class", "legend-swatch").style("background", item.color);
    leg.append("span").text(item.label);
  });



  function getChartData() {
    const filteredYears = dataset.years.slice(yearRangeMin, yearRangeMax + 1);
    let base;

    const countriesToShow = getCountriesForFilter(selectedCountries, dataset.countries);
    const byYear = d3.group(dataset.data, d => d.year);
    base = dataset.years.map(year => {
      const rows = (byYear.get(year) || []).filter(d => countriesToShow.includes(d.country));
      return {
        year,
        sum_total_evs_phev_bev: d3.sum(rows, d => d.sum_total_evs_phev_bev),
        charging_stations_count: d3.sum(rows, d => d.charging_stations_count)
      };
    });

    return base.filter(d => filteredYears.includes(d.year));
  }



  function updateStats() {
    const data = getChartData();
    const rangeData = brushRange
      ? data.filter(d => d.year >= brushRange[0] && d.year <= brushRange[1])
      : data;

    if (rangeData.length < 2) {
      statsPanel.style("display", "none");
      return;
    }

    statsPanel.style("display", "block");

    const first = rangeData[0];
    const last = rangeData[rangeData.length - 1];
    const evGrowth = last.sum_total_evs_phev_bev - first.sum_total_evs_phev_bev;
    const infraGrowth = last.charging_stations_count - first.charging_stations_count;
    const totalEVs = d3.sum(rangeData, d => d.sum_total_evs_phev_bev);
    const totalChargers = d3.sum(rangeData, d => d.charging_stations_count);
    const avgRatio = totalChargers > 0 ? (totalEVs / totalChargers).toFixed(1) : "—";

    const startY = brushRange ? brushRange[0] : dataset.years[yearRangeMin];
    const endY = brushRange ? brushRange[1] : dataset.years[yearRangeMax];

    statsBadge.text(`${startY} – ${endY}`);
    statEVValue.text(`+${dataset.formatNumber(evGrowth)}`);
    statInfraValue.text(`+${dataset.formatNumber(infraGrowth)}`);
    statRatioValue.text(avgRatio);
  }



  function render() {
    const data = getChartData();

    if (data.length === 0) return;


    x.domain([d3.min(data, d => d.year) - 0.15, d3.max(data, d => d.year) + 0.15]);
    yLeft.domain([0, d3.max(data, d => d.sum_total_evs_phev_bev) * 1.15 || 1]).nice();
    yRight.domain([0, d3.max(data, d => d.charging_stations_count) * 1.15 || 1]).nice();


    zx = x.copy();
    zyLeft = yLeft.copy();
    zyRight = yRight.copy();
    svgRoot.call(zoomBehavior.transform, d3.zoomIdentity);

    renderContent(data);
    updateStats();
  }


  function renderZoomed() {
    const data = getChartData();
    if (data.length === 0) return;
    renderContent(data);
  }


  function renderContent(data) {
    const yearTicks = data
      .map(d => d.year)
      .filter(year => year >= zx.domain()[0] - 0.01 && year <= zx.domain()[1] + 0.01);


    xAxisG.call(d3.axisBottom(zx).tickValues(yearTicks).tickFormat(d3.format("d")));
    yLeftAxisG.call(d3.axisLeft(zyLeft).ticks(6).tickFormat(d => dataset.formatNumber(d)));
    yRightAxisG.call(d3.axisRight(zyRight).ticks(6).tickFormat(d => dataset.formatNumber(d)));


    yRightAxisG.selectAll("text").attr("fill", "#10b981");
    yRightAxisG.selectAll("line, path").attr("stroke", "#10b981").attr("stroke-opacity", 0.3);
    yLeftAxisG.selectAll("text").attr("fill", "#3b82f6");
    yLeftAxisG.selectAll("line, path").attr("stroke", "#3b82f6").attr("stroke-opacity", 0.3);


    gridG.call(d3.axisLeft(zyLeft).ticks(6).tickSize(-chartWidth).tickFormat(""));


    const salesAreaGen = d3.area()
      .x(d => zx(d.year))
      .y0(chartHeight)
      .y1(d => zyLeft(d.sum_total_evs_phev_bev))
      .curve(d3.curveMonotoneX);

    salesArea.attr("d", salesAreaGen(data));


    const chargersAreaGen = d3.area()
      .x(d => zx(d.year))
      .y0(chartHeight)
      .y1(d => zyRight(d.charging_stations_count))
      .curve(d3.curveMonotoneX);

    chargersArea.attr("d", chargersAreaGen(data));


    const gapGen = d3.area()
      .x(d => zx(d.year))
      .y0(d => zyRight(d.charging_stations_count))
      .y1(d => zyLeft(d.sum_total_evs_phev_bev))
      .curve(d3.curveMonotoneX);

    gapArea.attr("d", gapGen(data));


    const salesLineGen = d3.line()
      .x(d => zx(d.year))
      .y(d => zyLeft(d.sum_total_evs_phev_bev))
      .curve(d3.curveMonotoneX);

    salesLine.attr("d", salesLineGen(data));


    const chargersLineGen = d3.line()
      .x(d => zx(d.year))
      .y(d => zyRight(d.charging_stations_count))
      .curve(d3.curveMonotoneX);

    chargersLine.attr("d", chargersLineGen(data));


    const sDots = salesDotsG.selectAll("circle").data(data, d => d.year);
    sDots.enter().append("circle")
      .attr("r", 4)
      .attr("fill", "#3b82f6")
      .attr("stroke", "var(--chart-node-stroke)")
      .attr("stroke-width", 1.5)
      .merge(sDots)
      .attr("cx", d => zx(d.year))
      .attr("cy", d => zyLeft(d.sum_total_evs_phev_bev));
    sDots.exit().remove();


    const cDots = chargersDotsG.selectAll("circle").data(data, d => d.year);
    cDots.enter().append("circle")
      .attr("r", 5)
      .attr("fill", "#10b981")
      .attr("stroke", "var(--chart-node-stroke)")
      .attr("stroke-width", 1.5)
      .merge(cDots)
      .attr("cx", d => zx(d.year))
      .attr("cy", d => zyRight(d.charging_stations_count));
    cDots.exit().remove();

    renderedData = data.slice();
    hideTrendHover();
  }



  function showTrendTooltip(event, d, type) {
    const tooltip = document.getElementById("tooltip");
    const ratio = d.charging_stations_count > 0
      ? (d.sum_total_evs_phev_bev / d.charging_stations_count).toFixed(1) : "—";
    tooltip.innerHTML = `
      <div class="tooltip-title">${getCountryFilterLabel(selectedCountries, dataset.countries)} (${d.year})</div>
      <div class="tooltip-row"><span class="tooltip-label">Focus:</span><span class="tooltip-value">${type === "sales" ? "EV Sales" : "Charging Stations"}</span></div>
      <div class="tooltip-row"><span class="tooltip-label">EV Sales:</span><span class="tooltip-value">${dataset.formatNumber(d.sum_total_evs_phev_bev)}</span></div>
      <div class="tooltip-row"><span class="tooltip-label">Chargers:</span><span class="tooltip-value">${dataset.formatNumber(d.charging_stations_count)}</span></div>
      <div class="tooltip-divider"></div>
      <div class="tooltip-row"><span class="tooltip-label">EVs/Station:</span><span class="tooltip-value">${ratio}</span></div>
    `;
    tooltip.classList.add("visible");
    moveTrendTooltip(event);
  }

  function moveTrendTooltip(event) {
    const tooltip = document.getElementById("tooltip");
    tooltip.style.left = (event.clientX + 15) + "px";
    tooltip.style.top = (event.clientY - 10) + "px";
  }

  function hideTrendTooltip() {
    document.getElementById("tooltip").classList.remove("visible");
  }

  function hideTrendHover() {
    hoverLayer.style("display", "none");
    hideTrendTooltip();
  }

  function resolveTrendHover(mx, my) {
    if (mx < 0 || mx > chartWidth || my < 0 || my > chartHeight || !renderedData.length) {
      return null;
    }

    const nearest = renderedData.reduce((closest, point) => {
      const px = zx(point.year);
      if (!closest) {
        return { point, px };
      }
      return Math.abs(px - mx) < Math.abs(closest.px - mx)
        ? { point, px }
        : closest;
    }, null);

    const salesY = zyLeft(nearest.point.sum_total_evs_phev_bev);
    const chargersY = zyRight(nearest.point.charging_stations_count);
    const activeMetric = Math.abs(my - salesY) <= Math.abs(my - chargersY) ? "sales" : "chargers";

    return {
      d: nearest.point,
      px: nearest.px,
      salesY,
      chargersY,
      activeMetric,
      activeY: activeMetric === "sales" ? salesY : chargersY,
      activeValue: activeMetric === "sales"
        ? nearest.point.sum_total_evs_phev_bev
        : nearest.point.charging_stations_count
    };
  }

  function updateTrendHover(event) {
    if (event.buttons) {
      hideTrendHover();
      return;
    }

    const [mx, my] = d3.pointer(event, chart.node());
    const hover = resolveTrendHover(mx, my);

    if (!hover) {
      hideTrendHover();
      return;
    }

    hoverLayer.style("display", null);

    hoverLineX
      .attr("x1", hover.px)
      .attr("x2", hover.px);

    hoverLineY
      .attr("y1", hover.activeY)
      .attr("y2", hover.activeY);

    hoverBadgeText
      .attr("x", 0)
      .attr("y", 0)
      .text(`${hover.activeMetric === "sales" ? "EV Sales" : "Chargers"} · ${dataset.formatNumber(hover.activeValue)}`);

    const badgeBox = hoverBadgeText.node().getBBox();
    const badgeWidth = badgeBox.width + 16;
    const badgeHeight = badgeBox.height + 10;
    const badgeX = Math.max(0, Math.min(chartWidth - badgeWidth, hover.px + 12));
    const badgeY = Math.max(18, Math.min(chartHeight - badgeHeight / 2, hover.activeY - 12));

    hoverBadge.attr("transform", `translate(${badgeX},${badgeY})`);
    hoverBadgeRect
      .attr("x", badgeBox.x - 8)
      .attr("y", badgeBox.y - 5)
      .attr("width", badgeWidth)
      .attr("height", badgeHeight)
      .attr("fill", "var(--chart-overlay-bg)")
      .attr("stroke", hover.activeMetric === "sales" ? "#3b82f6" : "#10b981")
      .attr("stroke-width", 1);

    showTrendTooltip(event, hover.d, hover.activeMetric);
  }

  svgRoot
    .on("mousemove.trend-hover", updateTrendHover)
    .on("mouseleave.trend-hover", hideTrendHover);


  eventBus.on("countryFilterChanged", ({ countries }) => {
    selectedCountries = normaliseCountryFilter(countries, dataset.countries);
    const singleCountry = getSingleCountryFromFilter(selectedCountries, dataset.countries);
    const subtitleEl = document.querySelector("#trend-panel .panel-subtitle");
    if (subtitleEl) {
      subtitleEl.textContent = singleCountry
        ? `${singleCountry} — EV sales vs charging stations`
        : selectedCountries.length > 1
          ? `${selectedCountries.length} selected countries — EV sales vs charging stations`
          : "All countries — EV sales vs charging stations";
    }
    render();
  });

  eventBus.on("yearChanged", ({ year }) => {

  });


  render();

  return { render };
}
