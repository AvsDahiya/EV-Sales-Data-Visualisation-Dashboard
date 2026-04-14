

function initTreemap(containerSelector, dataset, eventBus) {
  const container = document.querySelector(containerSelector);
  if (!container) return;

  const panel = container.closest(".chart-panel");
  const subtitleEl = panel ? panel.querySelector(".panel-subtitle") : null;
  const initialSubtitle = subtitleEl ? subtitleEl.textContent : "Country and vehicle type hierarchy";
  const categoryKeys = Object.keys(VEHICLE_CATEGORIES);

  let currentYear = dataset.years[0];
  let selectedCountries = [];
  let activeCategories = new Set(categoryKeys);

  const margin = { top: 8, right: 8, bottom: 8, left: 8 };
  const width = container.clientWidth - margin.left - margin.right;
  const height = container.clientHeight - margin.top - margin.bottom;

  const svgRoot = d3.select(containerSelector)
    .append("svg")
    .attr("viewBox", `0 0 ${width + margin.left + margin.right} ${height + margin.top + margin.bottom}`)
    .attr("preserveAspectRatio", "xMidYMid meet");

  const chart = svgRoot.append("g")
    .attr("transform", `translate(${margin.left},${margin.top})`);

  const parentGroup = chart.append("g").attr("class", "treemap-parents");
  const leafGroup = chart.append("g").attr("class", "treemap-leaves");
  const labelGroup = chart.append("g").attr("class", "treemap-labels");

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

  categoryKeys.forEach(key => {
    const item = legendContainer.append("div")
      .attr("class", "legend-item");

    item.append("div")
      .attr("class", "legend-swatch")
      .style("background", VEHICLE_CATEGORIES[key].color);

    item.append("span")
      .text(VEHICLE_CATEGORIES[key].label);
  });

  function getActiveKeys() {
    const keys = categoryKeys.filter(key => activeCategories.has(key));
    return keys.length ? keys : [categoryKeys[0]];
  }

  function buildHierarchy() {
    const activeKeys = getActiveKeys();
    const countriesToShow = getCountriesForFilter(selectedCountries, dataset.countries);

    return {
      name: "EV Sales",
      children: countriesToShow
        .map(country => dataset.data.find(row => row.country === country && row.year === currentYear))
        .filter(Boolean)
        .map(row => ({
          name: row.country,
          color: COUNTRY_COLOURS[row.country],
          children: activeKeys
            .map(key => ({
              name: key,
              label: VEHICLE_CATEGORIES[key].label,
              color: VEHICLE_CATEGORIES[key].color,
              country: row.country,
              year: row.year,
              value: row[key] || 0
            }))
            .filter(child => child.value > 0)
        }))
        .filter(country => country.children.length > 0)
    };
  }

  function hideTreemapHover() {
    hoverLayer.style("display", "none");
    document.getElementById("tooltip").classList.remove("visible");
  }

  function showTreemapTooltip(event, d) {
    const tooltip = document.getElementById("tooltip");
    const share = d.parent && d.parent.value > 0 ? (d.value / d.parent.value) * 100 : 0;

    tooltip.innerHTML = `
      <div class="tooltip-title">
        <span class="tooltip-swatch" style="background:${d.data.color}"></span>
        ${d.data.country}
        <span class="tooltip-year-mono">${currentYear}</span>
      </div>
      <div class="tooltip-row"><span class="tooltip-label">Segment:</span><span class="tooltip-value">${d.data.label}</span></div>
      <div class="tooltip-row"><span class="tooltip-label">Value:</span><span class="tooltip-value">${dataset.formatNumber(d.value)}</span></div>
      <div class="tooltip-row"><span class="tooltip-label">Share of Country:</span><span class="tooltip-value">${share.toFixed(1)}%</span></div>
    `;
    tooltip.classList.add("visible");
    tooltip.style.left = `${event.clientX + 15}px`;
    tooltip.style.top = `${event.clientY - 10}px`;
  }

  function updateTreemapHover(event, d) {
    if (event.buttons) {
      hideTreemapHover();
      return;
    }

    const [mx, my] = d3.pointer(event, chart.node());
    const badgeText = `${COUNTRY_SHORT[d.data.country]} · ${d.data.label}`;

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
    const badgeX = Math.max(0, Math.min(width - badgeWidth, mx + 12));
    const badgeY = Math.max(18, Math.min(height - badgeHeight / 2, my - 12));

    hoverBadge.attr("transform", `translate(${badgeX},${badgeY})`);
    hoverBadgeRect
      .attr("x", badgeBox.x - 8)
      .attr("y", badgeBox.y - 5)
      .attr("width", badgeWidth)
      .attr("height", badgeHeight)
      .attr("fill", "var(--chart-overlay-bg)")
      .attr("stroke", d.data.color)
      .attr("stroke-width", 1);

    showTreemapTooltip(event, d);
  }

  function toggleCountry(country) {
    selectedCountries = toggleCountryInFilter(selectedCountries, country, dataset.countries);
    eventBus.emit("countryFilterChanged", { countries: [...selectedCountries] });
  }

  function render() {
    const root = d3.treemap()
      .size([width, height])
      .paddingOuter(6)
      .paddingTop(22)
      .paddingInner(3)(
        d3.hierarchy(buildHierarchy())
          .sum(d => d.value || 0)
          .sort((a, b) => b.value - a.value)
      );

    const parents = root.children || [];
    const leaves = root.leaves();
    const singleCountry = getSingleCountryFromFilter(selectedCountries, dataset.countries);
    const filterActive = selectedCountries.length > 0;

    function canShowParentLabel(d) {
      const cellWidth = d.x1 - d.x0;
      const cellHeight = d.y1 - d.y0;
      return cellWidth > 88 && cellHeight > 26;
    }

    function canShowLeafLabel(d) {
      const cellWidth = d.x1 - d.x0;
      const cellHeight = d.y1 - d.y0;
      return cellWidth > 64 && cellHeight > 30;
    }

    if (subtitleEl) {
      subtitleEl.textContent = singleCountry
        ? `${singleCountry} — country and vehicle type hierarchy`
        : filterActive
          ? `${selectedCountries.length} selected countries — country and vehicle type hierarchy`
          : initialSubtitle;
    }

    const parentRects = parentGroup.selectAll(".treemap-country")
      .data(parents, d => d.data.name);

    const parentEnter = parentRects.enter()
      .append("g")
      .attr("class", "treemap-country");

    parentEnter.append("rect")
      .attr("class", "treemap-country-frame")
      .attr("fill", "var(--chart-frame-fill)");

    parentEnter.append("text")
      .attr("class", "treemap-country-label")
      .attr("x", 8)
      .attr("y", 15);

    parentEnter.merge(parentRects).select("rect")
      .attr("x", d => d.x0)
      .attr("y", d => d.y0)
      .attr("width", d => Math.max(0, d.x1 - d.x0))
      .attr("height", d => Math.max(0, d.y1 - d.y0))
      .attr("stroke", d => COUNTRY_COLOURS[d.data.name])
      .attr("stroke-width", d => singleCountry === d.data.name ? 2 : 1.2)
      .attr("opacity", 1);

    parentEnter.merge(parentRects).select("text")
      .attr("fill", "var(--chart-label-primary)")
      .attr("x", d => d.x0 + 8)
      .attr("y", d => d.y0 + 15)
      .style("display", d => canShowParentLabel(d) ? null : "none")
      .text(d => `${COUNTRY_SHORT[d.data.name]} · ${dataset.formatNumber(d.value)}`)
      .each(function (d) {
        if (!canShowParentLabel(d)) return;
        const maxWidth = Math.max(0, (d.x1 - d.x0) - 16);
        if (this.getComputedTextLength() > maxWidth) {
          d3.select(this).style("display", "none");
        }
      });

    parentRects.exit().remove();

    const leafRects = leafGroup.selectAll(".treemap-leaf")
      .data(leaves, d => `${d.data.country}-${d.data.name}`);

    const leafEnter = leafRects.enter()
      .append("rect")
      .attr("class", "treemap-leaf")
      .style("cursor", "pointer")
      .on("click", (event, d) => toggleCountry(d.data.country))
      .on("mousemove", updateTreemapHover)
      .on("mouseleave", hideTreemapHover);

    leafEnter.merge(leafRects)
      .attr("x", d => d.x0)
      .attr("y", d => d.y0)
      .attr("width", d => Math.max(0, d.x1 - d.x0))
      .attr("height", d => Math.max(0, d.y1 - d.y0))
      .attr("fill", d => d.data.color)
      .attr("stroke", "var(--chart-node-stroke)")
      .attr("stroke-width", 1)
      .attr("opacity", 0.92);

    leafRects.exit().remove();

    const labels = labelGroup.selectAll(".treemap-leaf-label")
      .data(leaves, d => `${d.data.country}-${d.data.name}`);

    const labelsEnter = labels.enter()
      .append("text")
      .attr("class", "treemap-leaf-label")
      .attr("pointer-events", "none");

    labelsEnter.merge(labels)
      .attr("x", d => d.x0 + 6)
      .attr("y", d => d.y0 + 18)
      .attr("fill", "var(--chart-label-primary)")
      .text(d => `${COUNTRY_SHORT[d.data.country]} · ${d.data.label}`)
      .style("display", d => canShowLeafLabel(d) ? null : "none")
      .each(function (d) {
        if (!canShowLeafLabel(d)) return;
        const maxWidth = Math.max(0, (d.x1 - d.x0) - 12);
        if (this.getComputedTextLength() > maxWidth) {
          d3.select(this).style("display", "none");
        }
      });

    labels.exit().remove();

    hideTreemapHover();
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
