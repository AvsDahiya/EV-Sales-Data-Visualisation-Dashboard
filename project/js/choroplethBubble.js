


function initMap(containerSelector, dataset, eventBus) {
  const container = document.querySelector(containerSelector);
  if (!container) return;

  const width = container.clientWidth;
  const height = container.clientHeight;


  let currentYear = 2015;
  let selectedCountries = [];
  let hoveredCountry = null;
  let rotation = [0, -20, 0];
  let scale = Math.min(width, height) / 2.3;
  const baseScale = scale;
  let isAutoRotating = true;
  let autoRotateTimer = null;
  let isDragging = false;


  const svgRoot = d3.select(containerSelector)
    .append("svg")
    .attr("viewBox", `0 0 ${width} ${height}`)
    .attr("preserveAspectRatio", "xMidYMid meet")
    .style("overflow", "visible");


  const defs = svgRoot.append("defs");

  const oceanGradient = defs.append("radialGradient")
    .attr("id", "globe-ocean")
    .attr("cx", "50%").attr("cy", "40%")
    .attr("r", "55%");
  const oceanStopInner = oceanGradient.append("stop").attr("offset", "0%");
  const oceanStopOuter = oceanGradient.append("stop").attr("offset", "100%");

  const glowFilter = defs.append("filter")
    .attr("id", "bubble-glow")
    .attr("x", "-80%").attr("y", "-80%")
    .attr("width", "260%").attr("height", "260%");
  glowFilter.append("feGaussianBlur")
    .attr("in", "SourceGraphic")
    .attr("stdDeviation", "3")
    .attr("result", "blur");
  const merge = glowFilter.append("feMerge");
  merge.append("feMergeNode").attr("in", "blur");
  merge.append("feMergeNode").attr("in", "SourceGraphic");

  defs.append("clipPath")
    .attr("id", "globe-clip")
    .append("circle")
    .attr("cx", width / 2)
    .attr("cy", height / 2)
    .attr("r", scale);

  const oceanCircle = svgRoot.append("circle")
    .attr("class", "globe-ocean")
    .attr("cx", width / 2)
    .attr("cy", height / 2)
    .attr("r", scale)
    .attr("fill", "url(#globe-ocean)")
    .attr("stroke", "rgba(0, 210, 255, 0.12)")
    .attr("stroke-width", 1);

  const globeGroup = svgRoot.append("g")
    .attr("clip-path", "url(#globe-clip)");

  const projection = d3.geoOrthographic()
    .scale(scale)
    .translate([width / 2, height / 2])
    .rotate(rotation)
    .clipAngle(90);

  const path = d3.geoPath().projection(projection);

  const graticule = d3.geoGraticule().step([15, 15]);
  globeGroup.append("path")
    .datum(graticule())
    .attr("class", "graticule")
    .attr("d", path)
    .attr("fill", "none")
    .attr("stroke", "rgba(0, 210, 255, 0.04)")
    .attr("stroke-width", 0.5);

  const fillScale = d3.scaleSequential(d3.interpolatePurples)
    .domain([0, d3.max(dataset.data, d => d.ev_market_share) || 1]);

  const lightFillScale = d3.scaleSequential(t => d3.interpolateRgb("#bde8f5", "#62bfe9")(t))
    .domain([0, d3.max(dataset.data, d => d.ev_market_share) || 1]);

  const radiusScale = d3.scaleSqrt()
    .domain([0, d3.max(dataset.data, d => d.sum_total_evs_phev_bev)])
    .range([3, 28]);

  const bubblesGroup = svgRoot.append("g").attr("class", "bubbles-group");

  let dragStart = null;
  let rotateStart = null;

  const dragBehavior = d3.drag()
    .on("start", (event) => {
      isDragging = true;
      isAutoRotating = false;
      clearTimeout(autoRotateTimer);
      dragStart = [event.x, event.y];
      rotateStart = [...rotation];
    })
    .on("drag", (event) => {
      const dx = event.x - dragStart[0];
      const dy = event.y - dragStart[1];
      const sensitivity = 0.35;
      rotation = [
        rotateStart[0] + dx * sensitivity,
        Math.max(-85, Math.min(85, rotateStart[1] - dy * sensitivity)),
        rotateStart[2]
      ];
      projection.rotate(rotation);
      renderGlobe();
    })
    .on("end", () => {
      isDragging = false;
      autoRotateTimer = setTimeout(() => {
        isAutoRotating = true;
        autoRotate();
      }, 4000);
    });

  svgRoot.call(dragBehavior);

  svgRoot.on("wheel.zoom", (event) => {
    event.preventDefault();
    const factor = event.deltaY > 0 ? 0.92 : 1.08;
    scale = Math.max(baseScale * 0.6, Math.min(baseScale * 4, scale * factor));
    projection.scale(scale);
    updateGlobeGeometry();
    renderGlobe();
  });

  function autoRotate() {
    if (!isAutoRotating || isDragging) return;
    rotation[0] += 0.15;
    projection.rotate(rotation);
    renderGlobe();
    requestAnimationFrame(autoRotate);
  }

  function updateOceanTheme() {
    const isLight = document.body.dataset.theme === "light";
    oceanStopInner.attr("stop-color", isLight ? "#f3fbfd" : "#0f1d3a");
    oceanStopOuter.attr("stop-color", isLight ? "#d6ebf1" : "#070d1a");
    oceanCircle.attr("stroke", isLight ? "rgba(98, 191, 233, 0.22)" : "rgba(0, 210, 255, 0.12)");
  }

  function updateGlobeGeometry() {
    defs.select("#globe-clip circle")
      .attr("r", scale);

    oceanCircle.attr("r", scale);
  }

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

  legendItems.append("span").text(country => COUNTRY_SHORT[country]);

  const controlsOverlay = d3.select(containerSelector)
    .append("div")
    .attr("class", "globe-controls-overlay");

  const rotateBtn = controlsOverlay.append("button")
    .attr("class", "globe-ctrl-btn active")
    .attr("title", "Toggle auto-rotation")
    .html("🌍")
    .on("click", () => {
      isAutoRotating = !isAutoRotating;
      rotateBtn.classed("active", isAutoRotating);
      if (isAutoRotating) autoRotate();
    });

  controlsOverlay.append("button")
    .attr("class", "globe-ctrl-btn")
    .attr("title", "Reset view")
    .html("↺")
    .on("click", () => {
      rotation = [0, -20, 0];
      scale = baseScale;
      projection.rotate(rotation).scale(scale);
      updateGlobeGeometry();
      renderGlobe();
    });

  let landFeatures = null;

  d3.json("assets/world-110m.json").then(world => {
    landFeatures = topojson.feature(world, world.objects.countries);

    globeGroup.selectAll(".country")
      .data(landFeatures.features)
      .enter()
      .append("path")
      .attr("class", "country")
      .attr("d", path)
      .attr("fill", d => getCountryFill(d))
      .attr("stroke", "rgba(0, 210, 255, 0.08)")
      .attr("stroke-width", 0.4)
      .style("cursor", d => isSelectableCountry(ISO_NUMERIC_TO_NAME[d.id]) ? "pointer" : "default")
      .on("click", (event, d) => {
        const name = ISO_NUMERIC_TO_NAME[d.id];
        if (!isSelectableCountry(name)) return;
        selectedCountries = toggleCountryInFilter(selectedCountries, name, dataset.countries);
        eventBus.emit("countryFilterChanged", { countries: [...selectedCountries] });
      })
      .on("mouseenter", (event, d) => {
        const name = ISO_NUMERIC_TO_NAME[d.id];
        if (!isSelectableCountry(name)) return;
        hoveredCountry = name;
        updateHighlight();
        const row = dataset.data.find(r => r.country === name && r.year === currentYear);
        if (!row) return;
        showTooltip(event, row);
      })
      .on("mousemove", moveTooltip)
      .on("mouseleave", () => {
        hoveredCountry = null;
        updateHighlight();
        hideTooltip();
      });

    globeGroup.append("path")
      .attr("class", "globe-borders")
      .datum(topojson.mesh(world, world.objects.countries, (a, b) => a !== b))
      .attr("fill", "none")
      .attr("stroke", "rgba(0, 210, 255, 0.06)")
      .attr("stroke-width", 0.3)
      .attr("d", path);

    drawBubbles();

    eventBus.on("yearChanged", ({ year }) => {
      currentYear = year;
      updateFills();
      drawBubbles();
    });

    eventBus.on("countryFilterChanged", ({ countries }) => {
      selectedCountries = normaliseCountryFilter(countries, dataset.countries);
      updateHighlight();

      const singleCountry = getSingleCountryFromFilter(selectedCountries, dataset.countries);
      if (singleCountry) {
        const coords = getCountryCoords(singleCountry);
        if (coords) {
          isAutoRotating = false;
          rotateBtn.classed("active", false);
          const targetRotation = [-coords[0], -coords[1], 0];
          d3.transition()
            .duration(1200)
            .ease(d3.easeCubicInOut)
            .tween("rotate", () => {
              const r = d3.interpolate(rotation, targetRotation);
              return t => {
                rotation = r(t);
                projection.rotate(rotation);
                renderGlobe();
              };
            });
        }
      }
    });

    autoRotate();
  });

  function renderGlobe() {
    globeGroup.selectAll(".country").attr("d", path);
    globeGroup.select(".graticule").attr("d", path);
    globeGroup.select(".globe-borders").attr("d", path);
    drawBubbles();
  }

  function isLightTheme() {
    return document.body.dataset.theme === "light";
  }

  function isSelectableCountry(name) {
    return !!name && dataset.countries.includes(name);
  }

  function getCountryFill(d) {
    const name = ISO_NUMERIC_TO_NAME[d.id];
    if (!isSelectableCountry(name)) return "var(--globe-country-fallback)";
    const row = dataset.data.find(r => r.country === name && r.year === currentYear);
    if (!row) return "var(--globe-country-fallback)";
    return isLightTheme() ? lightFillScale(row.ev_market_share) : fillScale(row.ev_market_share);
  }

  function updateFills() {
    globeGroup.selectAll(".country")
      .transition().duration(300)
      .attr("fill", d => getCountryFill(d));
  }

  function drawBubbles() {
    const yearData = dataset.data.filter(d => d.year === currentYear);

    const bubblesData = yearData.map(d => {
      const coords = getCountryCoords(d.country);
      if (!coords) return null;

      const rotated = d3.geoRotation(rotation)(coords);
      const dist = d3.geoDistance(rotated, [0, 0]);
      if (dist > Math.PI / 2) return null;

      const projected = projection(coords);
      if (!projected) return null;
      return { ...d, cx: projected[0], cy: projected[1] };
    }).filter(d => d !== null);

    const bubbles = bubblesGroup.selectAll(".bubble")
      .data(bubblesData, d => d.country);

    const enter = bubbles.enter()
      .append("circle")
      .attr("class", "bubble")
      .attr("r", 0)
      .attr("filter", "url(#bubble-glow)")
      .style("cursor", "pointer")
      .on("click", (event, d) => {
        selectedCountries = toggleCountryInFilter(selectedCountries, d.country, dataset.countries);
        eventBus.emit("countryFilterChanged", { countries: [...selectedCountries] });
      })
      .on("mouseenter", (event, d) => showTooltip(event, d))
      .on("mousemove", moveTooltip)
      .on("mouseleave", hideTooltip);

    enter.merge(bubbles)
      .attr("cx", d => d.cx)
      .attr("cy", d => d.cy)
      .attr("r", d => radiusScale(d.sum_total_evs_phev_bev))
      .attr("fill", d => COUNTRY_COLOURS[d.country])
      .attr("fill-opacity", d => {
        if (!selectedCountries.length) return 0.6;
        return selectedCountries.includes(d.country) ? 0.85 : 0.15;
      })
      .attr("stroke", d => COUNTRY_COLOURS[d.country])
      .attr("stroke-width", 1.5)
      .attr("stroke-opacity", d => {
        if (!selectedCountries.length) return 0.8;
        return selectedCountries.includes(d.country) ? 1 : 0.2;
      });

    bubbles.exit().remove();
  }

  function getCountryCoords(country) {
    const coords = {
      "Australia": [134, -25],
      "Brazil": [-51, -14],
      "Canada": [-106, 56],
      "China": [104, 35],
      "France": [2, 46],
      "Germany": [10, 51],
      "India": [78, 21],
      "Norway": [8, 62],
      "United Kingdom": [-3, 54],
      "United States": [-97, 38]
    };
    return coords[country] || null;
  }

  function updateHighlight() {
    const filterActive = selectedCountries.length > 0;

    globeGroup.selectAll(".country")
      .transition().duration(200)
      .attr("stroke-width", d => {
        const name = ISO_NUMERIC_TO_NAME[d.id];
        if (selectedCountries.includes(name)) return 2;
        if (name === hoveredCountry) return 1.3;
        return 0.4;
      })
      .attr("stroke", d => {
        const name = ISO_NUMERIC_TO_NAME[d.id];
        return selectedCountries.includes(name) || name === hoveredCountry
          ? "#00d2ff"
          : "rgba(0, 210, 255, 0.08)";
      });

    bubblesGroup.selectAll(".bubble")
      .transition().duration(200)
      .attr("fill-opacity", d => {
        if (!filterActive) return 0.6;
        return selectedCountries.includes(d.country) ? 0.85 : 0.15;
      })
      .attr("stroke-opacity", d => {
        if (!filterActive) return 0.8;
        return selectedCountries.includes(d.country) ? 1 : 0.2;
      });

    legendItems
      .classed("active", country => selectedCountries.includes(country))
      .classed("dimmed", country => filterActive && !selectedCountries.includes(country));
  }

  eventBus.on("themeChanged", () => {
    updateOceanTheme();
    updateFills();
    updateHighlight();
  });

  function showTooltip(event, d) {
    const tooltip = document.getElementById("tooltip");
    const ratio = d.charging_stations_count > 0
      ? (d.sum_total_evs_phev_bev / d.charging_stations_count).toFixed(1)
      : "—";
    tooltip.innerHTML = `
      <div class="tooltip-title">
        <span class="tooltip-swatch" style="background:${COUNTRY_COLOURS[d.country]}"></span>
        ${d.country} (${d.year})
      </div>
      <div class="tooltip-row"><span class="tooltip-label">EV Sales:</span><span class="tooltip-value">${dataset.formatNumber(d.sum_total_evs_phev_bev)}</span></div>
      <div class="tooltip-row"><span class="tooltip-label">Market Share:</span><span class="tooltip-value">${d.ev_market_share.toFixed(1)}%</span></div>
      <div class="tooltip-row"><span class="tooltip-label">Chargers:</span><span class="tooltip-value">${dataset.formatNumber(d.charging_stations_count)}</span></div>
      <div class="tooltip-row"><span class="tooltip-label">EVs/Station:</span><span class="tooltip-value">${ratio}</span></div>
    `;
    tooltip.classList.add("visible");
    moveTooltip(event);
  }

  function moveTooltip(event) {
    const tooltip = document.getElementById("tooltip");
    tooltip.style.left = (event.clientX + 15) + "px";
    tooltip.style.top = (event.clientY - 10) + "px";
  }

  function hideTooltip() {
    document.getElementById("tooltip").classList.remove("visible");
  }

  updateOceanTheme();

  return { drawBubbles, updateFills };
}
