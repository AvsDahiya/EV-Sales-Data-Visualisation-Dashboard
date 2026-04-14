

function initSunburst(containerSelector, dataset, eventBus) {
  const container = document.querySelector(containerSelector);
  if (!container) return;

  const panel = container.closest(".chart-panel");
  const subtitleEl = panel ? panel.querySelector(".panel-subtitle") : null;
  const initialSubtitle = subtitleEl ? subtitleEl.textContent : "Country-to-vehicle sales hierarchy";
  const categoryKeys = Object.keys(VEHICLE_CATEGORIES);

  let currentYear = dataset.years[0];
  let selectedCountries = [];
  let activeCategories = new Set(categoryKeys);

  const width = container.clientWidth;
  const height = container.clientHeight;
  const radius = Math.min(width, height) / 2 - 24;
  const guideExtent = radius + 14;

  const svgRoot = d3.select(containerSelector)
    .append("svg")
    .attr("viewBox", `0 0 ${width} ${height}`)
    .attr("preserveAspectRatio", "xMidYMid meet");

  const chart = svgRoot.append("g")
    .attr("transform", `translate(${width / 2},${height / 2})`);

  const arcsGroup = chart.append("g").attr("class", "sunburst-arcs");
  const labelsGroup = chart.append("g").attr("class", "sunburst-labels");

  const centerGroup = chart.append("g").attr("class", "sunburst-center");
  const centerTitle = centerGroup.append("text")
    .attr("class", "sunburst-center-title")
    .attr("text-anchor", "middle")
    .attr("y", -6);
  const centerValue = centerGroup.append("text")
    .attr("class", "sunburst-center-value")
    .attr("text-anchor", "middle")
    .attr("y", 18);

  const hoverLayer = chart.append("g")
    .attr("class", "chart-crosshair")
    .style("display", "none")
    .style("pointer-events", "none");

  const hoverLineX = hoverLayer.append("line")
    .attr("class", "chart-crosshair-line")
    .attr("y1", -guideExtent)
    .attr("y2", guideExtent);

  const hoverLineY = hoverLayer.append("line")
    .attr("class", "chart-crosshair-line")
    .attr("x1", -guideExtent)
    .attr("x2", guideExtent);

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

  categoryKeys.forEach(key => {
    const item = legendContainer.append("div")
      .attr("class", "legend-item");

    item.append("div")
      .attr("class", "legend-swatch")
      .style("background", VEHICLE_CATEGORIES[key].color);

    item.append("span")
      .text(VEHICLE_CATEGORIES[key].label);
  });

  const arc = d3.arc()
    .startAngle(d => d.x0)
    .endAngle(d => d.x1)
    .innerRadius(d => d.y0)
    .outerRadius(d => d.y1 - 2)
    .padAngle(0.01)
    .padRadius(radius * 0.6);

  const labelArc = d3.arc()
    .startAngle(d => d.x0)
    .endAngle(d => d.x1)
    .innerRadius(d => (d.y0 + d.y1) / 2)
    .outerRadius(d => (d.y0 + d.y1) / 2);

  function getActiveKeys() {
    const keys = categoryKeys.filter(key => activeCategories.has(key));
    return keys.length ? keys : [categoryKeys[0]];
  }

  function getCountryRows() {
    return dataset.countries
      .map(country => dataset.data.find(row => row.country === country && row.year === currentYear))
      .filter(Boolean);
  }

  function buildHierarchy() {
    const activeKeys = getActiveKeys();
    const countriesToShow = getCountriesForFilter(selectedCountries, dataset.countries);

    return {
      name: "EV Sales",
      children: countriesToShow
        .map(country => dataset.data.find(row => row.country === country && row.year === currentYear))
        .filter(Boolean)
        .map(row => {
          const children = activeKeys
            .map(key => ({
              name: key,
              label: VEHICLE_CATEGORIES[key].label,
              color: VEHICLE_CATEGORIES[key].color,
              country: row.country,
              value: row[key] || 0
            }))
            .filter(child => child.value > 0);

          return {
            name: row.country,
            color: COUNTRY_COLOURS[row.country],
            year: row.year,
            children
          };
        }).filter(country => country.children.length > 0)
    };
  }

  function hideSunburstHover() {
    hoverLayer.style("display", "none");
    document.getElementById("tooltip").classList.remove("visible");
  }

  function showSunburstTooltip(event, d) {
    const country = d.depth === 1 ? d.data.name : d.data.country;
    const label = d.depth === 1 ? "Country Total" : d.data.label;
    const tooltip = document.getElementById("tooltip");
    const shareBase = d.parent && d.parent.value ? d.parent.value : d.value;
    const share = shareBase > 0 ? (d.value / shareBase) * 100 : 0;

    tooltip.innerHTML = `
      <div class="tooltip-title">
        <span class="tooltip-swatch" style="background:${d.depth === 1 ? COUNTRY_COLOURS[country] : d.data.color}"></span>
        ${country}
        <span class="tooltip-year-mono">${currentYear}</span>
      </div>
      <div class="tooltip-row"><span class="tooltip-label">Segment:</span><span class="tooltip-value">${label}</span></div>
      <div class="tooltip-row"><span class="tooltip-label">Value:</span><span class="tooltip-value">${dataset.formatNumber(d.value)}</span></div>
      <div class="tooltip-row"><span class="tooltip-label">Share:</span><span class="tooltip-value">${share.toFixed(1)}%</span></div>
    `;
    tooltip.classList.add("visible");
    tooltip.style.left = `${event.clientX + 15}px`;
    tooltip.style.top = `${event.clientY - 10}px`;
  }

  function updateSunburstHover(event, d) {
    if (event.buttons) {
      hideSunburstHover();
      return;
    }

    const [mx, my] = d3.pointer(event, chart.node());
    const badgeColor = d.depth === 1 ? COUNTRY_COLOURS[d.data.name] : d.data.color;
    const country = d.depth === 1 ? d.data.name : d.data.country;
    const badgeText = d.depth === 1
      ? `${COUNTRY_SHORT[country]} · ${dataset.formatNumber(d.value)}`
      : `${COUNTRY_SHORT[country]} · ${d.data.label}`;

    hoverLayer.style("display", null);

    hoverLineX
      .attr("x1", mx)
      .attr("x2", mx);

    hoverLineY
      .attr("y1", my)
      .attr("y2", my);

    hoverBadgeText
      .attr("x", 0)
      .attr("y", 0)
      .text(badgeText);

    const badgeBox = hoverBadgeText.node().getBBox();
    const badgeWidth = badgeBox.width + 16;
    const badgeHeight = badgeBox.height + 10;
    const badgeX = Math.max(-guideExtent, Math.min(guideExtent - badgeWidth, mx + 12));
    const badgeY = Math.max(-guideExtent + 20, Math.min(guideExtent - badgeHeight / 2, my - 12));

    hoverBadge.attr("transform", `translate(${badgeX},${badgeY})`);
    hoverBadgeRect
      .attr("x", badgeBox.x - 8)
      .attr("y", badgeBox.y - 5)
      .attr("width", badgeWidth)
      .attr("height", badgeHeight)
      .attr("fill", "var(--chart-overlay-bg)")
      .attr("stroke", badgeColor)
      .attr("stroke-width", 1);

    showSunburstTooltip(event, d);
  }

  function toggleCountry(country) {
    selectedCountries = toggleCountryInFilter(selectedCountries, country, dataset.countries);
    eventBus.emit("countryFilterChanged", { countries: [...selectedCountries] });
  }

  function render() {
    const root = d3.partition()
      .size([Math.PI * 2, radius])(
        d3.hierarchy(buildHierarchy())
          .sum(d => d.value || 0)
          .sort((a, b) => b.value - a.value)
      );

    const nodes = root.descendants().filter(d => d.depth > 0 && d.value > 0);
    const countryNodes = nodes.filter(d => d.depth === 1);
    const totalValue = d3.sum(countryNodes, d => d.value);
    const singleCountry = getSingleCountryFromFilter(selectedCountries, dataset.countries);
    const filterActive = selectedCountries.length > 0;
    const selectedNode = singleCountry
      ? countryNodes.find(d => d.data.name === singleCountry)
      : null;

    centerTitle.text(singleCountry || (filterActive ? `${selectedCountries.length} Countries` : currentYear));
    centerValue.text(dataset.formatNumber(selectedNode ? selectedNode.value : totalValue));

    if (subtitleEl) {
      subtitleEl.textContent = singleCountry
        ? `${singleCountry} — country-to-vehicle sales hierarchy`
        : filterActive
          ? `${selectedCountries.length} selected countries — country-to-vehicle sales hierarchy`
          : initialSubtitle;
    }

    const arcs = arcsGroup.selectAll(".sunburst-arc")
      .data(nodes, d => `${d.depth}-${d.data.name}-${d.parent ? d.parent.data.name : "root"}`);

    arcs.enter()
      .append("path")
      .attr("class", "sunburst-arc")
      .style("cursor", "pointer")
      .on("click", (event, d) => {
        const country = d.depth === 1 ? d.data.name : d.data.country;
        toggleCountry(country);
      })
      .on("mousemove", updateSunburstHover)
      .on("mouseleave", hideSunburstHover)
      .merge(arcs)
      .attr("d", arc)
      .attr("fill", d => d.depth === 1 ? COUNTRY_COLOURS[d.data.name] : d.data.color)
      .attr("stroke", "var(--chart-node-stroke)")
      .attr("stroke-width", singleCountry ? 2 : 1)
      .attr("opacity", d => d.depth === 1 ? 0.82 : 0.9);

    arcs.exit().remove();

    const labels = labelsGroup.selectAll(".sunburst-country-label")
      .data(countryNodes, d => d.data.name);

    labels.enter()
      .append("text")
      .attr("class", "sunburst-country-label")
      .attr("text-anchor", "middle")
      .attr("dominant-baseline", "middle")
      .merge(labels)
      .attr("transform", d => {
        const [x, y] = labelArc.centroid(d);
        return `translate(${x},${y})`;
      })
      .attr("fill", "var(--chart-label-primary)")
      .style("display", d => (d.x1 - d.x0) > 0.22 ? null : "none")
      .text(d => COUNTRY_SHORT[d.data.name]);

    labels.exit().remove();

    hideSunburstHover();
  }

  eventBus.on("yearChanged", ({ year }) => {
    currentYear = year;
    render();
  });

  eventBus.on("yearRangeChanged", ({ end }) => {
    currentYear = end;
    render();
  });

  eventBus.on("countryFilterChanged", ({ countries }) => {
    selectedCountries = normaliseCountryFilter(countries, dataset.countries);
    render();
  });

  eventBus.on("vehicleCategoriesChanged", ({ categories }) => {
    activeCategories = new Set(categories.filter(category => categoryKeys.includes(category)));
    render();
  });

  render();

  return { render };
}
