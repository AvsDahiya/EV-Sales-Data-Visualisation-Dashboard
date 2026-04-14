


function initConnectedScatter(containerSelector, dataset, eventBus) {
  const container = document.querySelector(containerSelector);
  if (!container) return;

  const panel = container.closest('.chart-panel');
  const subtitleEl = panel ? panel.querySelector(".panel-subtitle") : null;
  const initialSubtitle = subtitleEl ? subtitleEl.textContent : "Demand-infrastructure trajectory over time";


  let currentYear = dataset.years[dataset.years.length - 1];
  let selectedCountries = [];


  const margin = { top: 26, right: 30, bottom: 58, left: 56 };
  const availableHeight = container.clientHeight || 540;
  const chartWidth = Math.max(300, container.clientWidth - margin.left - margin.right);
  const chartHeight = Math.max(
    390,
    Math.min(520, availableHeight - margin.top - margin.bottom - 56)
  );


  const svgRoot = d3.select(containerSelector)
    .append("svg")
    .attr("viewBox", `0 0 ${chartWidth + margin.left + margin.right} ${chartHeight + margin.top + margin.bottom}`)
    .attr("preserveAspectRatio", "xMidYMid meet");

  const chart = svgRoot.append("g")
    .attr("transform", `translate(${margin.left},${margin.top})`);


  svgRoot.append("defs").append("clipPath")
    .attr("id", "connected-clip")
    .append("rect")
    .attr("x", -16)
    .attr("y", -16)
    .attr("width", chartWidth + 32)
    .attr("height", chartHeight + 32);


  const chartPoints = dataset.data.filter(d =>
    d.charging_stations_count > 0 && d.sum_total_evs_phev_bev > 0
  );

  function getLogTicks(scale) {
    return scale.ticks().filter(value => {
      const power = Math.pow(10, Math.floor(Math.log10(value)));
      const normalized = value / power;
      return Math.abs(normalized - 1) < 1e-6
        || Math.abs(normalized - 2) < 1e-6
        || Math.abs(normalized - 5) < 1e-6;
    });
  }

  const x = d3.scaleLog()
    .domain([
      Math.max(10, d3.min(chartPoints, d => d.charging_stations_count) * 0.75),
      d3.max(chartPoints, d => d.charging_stations_count) * 1.35
    ])
    .range([0, chartWidth])
    .clamp(true)
    .nice();

  const y = d3.scaleLog()
    .domain([
      Math.max(10, d3.min(chartPoints, d => d.sum_total_evs_phev_bev) * 0.72),
      d3.max(chartPoints, d => d.sum_total_evs_phev_bev) * 1.35
    ])
    .range([chartHeight, 0])
    .clamp(true)
    .nice();


  let zx = x.copy();
  let zy = y.copy();
  let xTicks = getLogTicks(x);
  let yTicks = getLogTicks(y);


  const bubbleScale = d3.scaleSqrt()
    .domain([0, d3.max(dataset.data, d => d.total_vehicles_registered) || 1])
    .range([4, 22]);


  const xAxisG = chart.append("g")
    .attr("class", "axis x-axis")
    .attr("transform", `translate(0,${chartHeight})`)
    .call(d3.axisBottom(x)
      .tickValues(xTicks)
      .tickFormat(d => dataset.formatNumber(d)));

  const yAxisG = chart.append("g")
    .attr("class", "axis y-axis")
    .call(d3.axisLeft(y)
      .tickValues(yTicks)
      .tickFormat(d => dataset.formatNumber(d)));


  chart.append("text")
    .attr("class", "axis-label")
    .attr("x", chartWidth / 2)
    .attr("y", chartHeight + 38)
    .attr("text-anchor", "middle")
    .text("Charging Stations (Infrastructure) →");

  chart.append("text")
    .attr("class", "axis-label")
    .attr("transform", "rotate(-90)")
    .attr("x", -chartHeight / 2)
    .attr("y", -40)
    .attr("text-anchor", "middle")
    .text("↑ Annual EV Sales (Demand)");


  const xGridG = chart.append("g")
    .attr("class", "grid")
    .attr("transform", `translate(0,${chartHeight})`)
    .call(d3.axisBottom(x).tickSize(-chartHeight).tickFormat("")
      .tickValues(xTicks));

  const yGridG = chart.append("g")
    .attr("class", "grid")
    .call(d3.axisLeft(y).tickSize(-chartWidth).tickFormat("")
      .tickValues(yTicks));

  function renderConnectedAxes(scaleX, scaleY) {
    xTicks = getLogTicks(scaleX);
    yTicks = getLogTicks(scaleY);

    xAxisG.call(d3.axisBottom(scaleX)
      .tickValues(xTicks)
      .tickFormat(d => dataset.formatNumber(d)));
    yAxisG.call(d3.axisLeft(scaleY)
      .tickValues(yTicks)
      .tickFormat(d => dataset.formatNumber(d)));
    xGridG.call(d3.axisBottom(scaleX)
      .tickValues(xTicks)
      .tickSize(-chartHeight)
      .tickFormat(""));
    yGridG.call(d3.axisLeft(scaleY)
      .tickValues(yTicks)
      .tickSize(-chartWidth)
      .tickFormat(""));
  }


  const zoomBehavior = d3.zoom()
    .scaleExtent([1, 8])
    .translateExtent([[0, 0], [chartWidth, chartHeight]])
    .extent([[0, 0], [chartWidth, chartHeight]])
    .on("zoom", (event) => {
      zx = event.transform.rescaleX(x);
      zy = event.transform.rescaleY(y);
      renderConnectedAxes(zx, zy);
      render();
    });

  svgRoot.call(zoomBehavior);


  const chartClipped = chart.append("g")
    .attr("clip-path", "url(#connected-clip)");

  const diagStart = Math.max(x.domain()[0], y.domain()[0]);
  const diagEnd = Math.min(x.domain()[1], y.domain()[1]);
  const diagLabelValue = Math.sqrt(diagStart * diagEnd);


  chartClipped.append("line")
    .attr("class", "diag-ref-line")
    .attr("x1", x(diagStart)).attr("y1", y(diagStart))
    .attr("x2", x(diagEnd)).attr("y2", y(diagEnd))
    .attr("stroke", "rgba(0, 210, 255, 0.06)")
    .attr("stroke-width", 1)
    .attr("stroke-dasharray", "6,4");

  chartClipped.append("text")
    .attr("class", "diag-ref-label")
    .attr("x", x(diagLabelValue)).attr("y", y(diagLabelValue * 1.12))
    .attr("fill", "rgba(0, 210, 255, 0.15)")
    .attr("font-size", "0.6rem")
    .attr("transform", `rotate(-32, ${x(diagLabelValue)}, ${y(diagLabelValue * 1.12)})`)
    .text("Balanced growth →");


  const pathsGroup = chartClipped.append("g").attr("class", "trajectory-paths");
  const dotsGroup = chartClipped.append("g").attr("class", "trajectory-dots");
  const labelsGroup = chart.append("g").attr("class", "trajectory-labels");
  let renderedTrajectoryPoints = [];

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

  const hoverDot = hoverLayer.append("circle")
    .attr("class", "chart-hover-dot")
    .attr("r", 5.5);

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

  dataset.countries.forEach(country => {
    const item = legendContainer.append("div")
      .attr("class", "legend-item")
      .style("cursor", "pointer")
      .on("click", () => {
        selectedCountries = toggleCountryInFilter(selectedCountries, country, dataset.countries);
        eventBus.emit("countryFilterChanged", { countries: [...selectedCountries] });
      });

    item.append("div")
      .attr("class", "legend-swatch")
      .style("background", COUNTRY_COLOURS[country]);

    item.append("span")
      .text(COUNTRY_SHORT[country]);
  });


  chart.append("text")
    .attr("x", 10)
    .attr("y", 16)
    .attr("fill", "rgba(239, 68, 68, 0.35)")
    .attr("font-size", "0.65rem")
    .attr("font-weight", 600)
    .text("↑ STEEP = High range-anxiety risk");



  function render() {
    const visibleCountries = getCountriesForFilter(selectedCountries, dataset.countries);
    const singleCountry = getSingleCountryFromFilter(selectedCountries, dataset.countries);
    const filterActive = selectedCountries.length > 0;

    if (subtitleEl) {
      subtitleEl.textContent = singleCountry
        ? `${singleCountry} — demand-infrastructure trajectory`
        : filterActive
          ? `${selectedCountries.length} selected countries — demand-infrastructure trajectory`
          : initialSubtitle;
    }

    const line = d3.line()
      .x(d => zx(Math.max(1, d.charging_stations_count)))
      .y(d => zy(Math.max(1, d.sum_total_evs_phev_bev)))
      .curve(d3.curveMonotoneX);


    const trajectories = visibleCountries.map(country => {
      const points = dataset.data
        .filter(d => d.country === country && d.year <= currentYear &&
          d.charging_stations_count > 0 && d.sum_total_evs_phev_bev > 0)
        .sort((a, b) => a.year - b.year);
      return { country, points };
    }).filter(t => t.points.length >= 1);


    const paths = pathsGroup.selectAll(".trajectory-path")
      .data(trajectories, d => d.country);

    paths.enter()
      .append("path")
      .attr("class", "trajectory-path")
      .attr("fill", "none")
      .attr("stroke-linecap", "round")
      .attr("stroke-linejoin", "round")
      .merge(paths)
      .transition().duration(750).ease(d3.easeCubicInOut)
      .attr("d", d => d.points.length >= 2 ? line(d.points) : null)
      .attr("stroke", d => COUNTRY_COLOURS[d.country])
      .attr("stroke-width", singleCountry ? 3 : 2)
      .attr("stroke-opacity", filterActive ? 0.88 : 0.6);

    paths.exit().transition().duration(300).attr("opacity", 0).remove();


    const currentPoints = trajectories.flatMap(t => {
      const pt = t.points.find(p => p.year === currentYear);
      return pt ? [pt] : [t.points[t.points.length - 1]];
    }).filter(Boolean);

    const dots = dotsGroup.selectAll(".traj-dot")
      .data(currentPoints, d => d.country);

    const dotsEnter = dots.enter()
      .append("circle")
      .attr("class", "traj-dot")
      .attr("r", 0)
      .attr("stroke", "var(--chart-node-stroke)")
      .attr("stroke-width", 1.5)
      .style("cursor", "pointer")
      .on("click", (event, d) => {
        selectedCountries = toggleCountryInFilter(selectedCountries, d.country, dataset.countries);
        eventBus.emit("countryFilterChanged", { countries: [...selectedCountries] });
      });

    dotsEnter.merge(dots)
      .transition().duration(750).ease(d3.easeCubicInOut)
      .attr("cx", d => zx(d.charging_stations_count))
      .attr("cy", d => zy(d.sum_total_evs_phev_bev))
      .attr("r", d => {
        const baseR = bubbleScale(d.total_vehicles_registered || d.sum_total_evs_phev_bev);
        return singleCountry === d.country ? baseR * 1.2 : baseR;
      })
      .attr("fill", d => COUNTRY_COLOURS[d.country])
      .attr("fill-opacity", filterActive ? 0.95 : 0.9);

    dots.exit().transition().duration(300).attr("r", 0).remove();


    const allVisiblePts = trajectories.flatMap(t => t.points);
    const yearDots = dotsGroup.selectAll(".year-dot")
      .data(allVisiblePts, d => `${d.country}-${d.year}`);

    yearDots.enter()
      .append("circle")
      .attr("class", "year-dot")
      .attr("r", 2.5)
      .attr("stroke", "none")
      .attr("pointer-events", "none")
      .merge(yearDots)
      .transition().duration(750)
      .attr("cx", d => zx(d.charging_stations_count))
      .attr("cy", d => zy(d.sum_total_evs_phev_bev))
      .attr("fill", d => COUNTRY_COLOURS[d.country])
      .attr("fill-opacity", filterActive ? 0.45 : 0.3);

    yearDots.exit().remove();


    const labels = labelsGroup.selectAll(".traj-label")
      .data(currentPoints, d => d.country);

    labels.enter()
      .append("text")
      .attr("class", "traj-label")
      .attr("font-size", "0.6rem")
      .attr("font-weight", 600)
      .attr("text-anchor", "middle")
      .attr("pointer-events", "none")
      .merge(labels)
      .transition().duration(750)
      .attr("x", d => Math.max(18, Math.min(chartWidth - 18, zx(d.charging_stations_count))))
      .attr("y", d => Math.max(16, zy(d.sum_total_evs_phev_bev) - 16))
      .attr("fill", singleCountry ? "var(--chart-label-primary)" : "var(--chart-label-muted)")
      .text(d => COUNTRY_SHORT[d.country]);

    labels.exit().remove();

    legendContainer.selectAll(".legend-item")
      .classed("active", country => selectedCountries.includes(country))
      .classed("dimmed", country => filterActive && !selectedCountries.includes(country));

    renderedTrajectoryPoints = allVisiblePts.slice();
    hideTrajectoryHover();
  }



  function showTrajectoryTooltip(event, d) {
    const ratio = d.charging_stations_count > 0
      ? (d.sum_total_evs_phev_bev / d.charging_stations_count).toFixed(1) : "—";


    const numRatio = parseFloat(ratio);
    let riskLevel = "Low";
    let riskColor = "#10b981";
    if (numRatio > 100) { riskLevel = "High"; riskColor = "#ef4444"; }
    else if (numRatio > 30) { riskLevel = "Medium"; riskColor = "#f59e0b"; }

    const tooltip = document.getElementById("tooltip");
    tooltip.innerHTML = `
      <div class="tooltip-title">
        <span class="tooltip-swatch" style="background:${COUNTRY_COLOURS[d.country]}"></span>
        ${d.country}
        <span class="tooltip-year-mono">${d.year}</span>
      </div>
      <div class="tooltip-row"><span class="tooltip-label">EV Sales:</span><span class="tooltip-value">${dataset.formatNumber(d.sum_total_evs_phev_bev)}</span></div>
      <div class="tooltip-row"><span class="tooltip-label">Chargers:</span><span class="tooltip-value">${dataset.formatNumber(d.charging_stations_count)}</span></div>
      <div class="tooltip-row"><span class="tooltip-label">Total Registered:</span><span class="tooltip-value">${dataset.formatNumber(d.total_vehicles_registered)}</span></div>
      <div class="tooltip-divider"></div>
      <div class="tooltip-row"><span class="tooltip-label">Sales/Station:</span><span class="tooltip-value" style="color:${riskColor}">${ratio}x</span></div>
      <div class="tooltip-row"><span class="tooltip-label">Risk Level:</span><span class="tooltip-value" style="color:${riskColor}">${riskLevel}</span></div>
    `;
    tooltip.classList.add("visible");
    moveTrajectoryTooltip(event);
  }

  function moveTrajectoryTooltip(event) {
    const tooltip = document.getElementById("tooltip");
    tooltip.style.left = (event.clientX + 15) + "px";
    tooltip.style.top = (event.clientY - 10) + "px";
  }

  function hideTrajectoryTooltip() {
    document.getElementById("tooltip").classList.remove("visible");
  }

  function hideTrajectoryHover() {
    hoverLayer.style("display", "none");
    hideTrajectoryTooltip();
  }

  function resolveTrajectoryHover(mx, my) {
    if (mx < 0 || mx > chartWidth || my < 0 || my > chartHeight) return null;

    let closest = null;
    let minDistance = Infinity;

    renderedTrajectoryPoints.forEach(point => {
      const px = zx(Math.max(1, point.charging_stations_count));
      const py = zy(Math.max(1, point.sum_total_evs_phev_bev));
      const distance = Math.hypot(px - mx, py - my);

      if (distance <= 22 && distance < minDistance) {
        minDistance = distance;
        closest = { ...point, px, py };
      }
    });

    return closest;
  }

  function updateTrajectoryHover(event) {
    if (event.buttons) {
      hideTrajectoryHover();
      return;
    }

    const [mx, my] = d3.pointer(event, chart.node());
    const hover = resolveTrajectoryHover(mx, my);

    if (!hover) {
      hideTrajectoryHover();
      return;
    }

    hoverLayer.style("display", null);

    hoverLineX
      .attr("x1", hover.px)
      .attr("x2", hover.px);

    hoverLineY
      .attr("y1", hover.py)
      .attr("y2", hover.py);

    hoverDot
      .attr("cx", hover.px)
      .attr("cy", hover.py)
      .attr("fill", COUNTRY_COLOURS[hover.country]);

    hoverBadgeText
      .attr("x", 0)
      .attr("y", 0)
      .text(`${COUNTRY_SHORT[hover.country]} · ${hover.year}`);

    const badgeBox = hoverBadgeText.node().getBBox();
    const badgeWidth = badgeBox.width + 16;
    const badgeHeight = badgeBox.height + 10;
    const badgeX = Math.max(0, Math.min(chartWidth - badgeWidth, hover.px + 12));
    const badgeY = Math.max(18, Math.min(chartHeight - badgeHeight / 2, hover.py - 12));

    hoverBadge.attr("transform", `translate(${badgeX},${badgeY})`);
    hoverBadgeRect
      .attr("x", badgeBox.x - 8)
      .attr("y", badgeBox.y - 5)
      .attr("width", badgeWidth)
      .attr("height", badgeHeight)
      .attr("fill", "var(--chart-overlay-bg)")
      .attr("stroke", COUNTRY_COLOURS[hover.country])
      .attr("stroke-width", 1);

    showTrajectoryTooltip(event, hover);
  }

  svgRoot
    .on("mousemove.trajectory-hover", updateTrajectoryHover)
    .on("mouseleave.trajectory-hover", hideTrajectoryHover);


  eventBus.on("yearChanged", ({ year }) => {
    currentYear = year;
    render();
  });

  eventBus.on("countryFilterChanged", ({ countries }) => {
    selectedCountries = normaliseCountryFilter(countries, dataset.countries);
    render();
  });

  eventBus.on("yearRangeChanged", ({ start, end }) => {
    currentYear = end;
    render();
  });


  render();

  return { render };
}
