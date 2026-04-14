


function initRadar(containerSelector, dataset, eventBus) {
  const container = document.querySelector(containerSelector);
  if (!container) return;


  const size = Math.min(container.clientWidth, container.clientHeight) - 20;
  const radius = size / 2 - 50;
  const cx = container.clientWidth / 2;
  const cy = container.clientHeight / 2;


  let selectedCountries = [];
  let currentYear = 2023;

  function syncChipStates() {
    const filterActive = selectedCountries.length > 0;
    selectorContainer.selectAll(".country-chip")
      .classed("active", function () {
        const text = d3.select(this).text();
        const fullName = Object.entries(COUNTRY_SHORT).find(([, value]) => value === text)?.[0];
        return !filterActive || selectedCountries.includes(fullName);
      });
  }


  const svgRoot = d3.select(containerSelector)
    .append("svg")
    .attr("viewBox", `0 0 ${container.clientWidth} ${container.clientHeight}`)
    .attr("preserveAspectRatio", "xMidYMid meet")
    .style("cursor", "default");

  const g = svgRoot.append("g")
    .attr("transform", `translate(${cx},${cy})`);


  const dimExtents = {};
  RADAR_DIMENSIONS.forEach(dim => {
    dimExtents[dim.key] = d3.extent(dataset.data, d => d[dim.key]);
  });


  function normalise(val, dim) {
    const [min, max] = dimExtents[dim.key];
    if (max === min) return 0.5;
    return (val - min) / (max - min);
  }


  const numRings = 5;
  for (let i = 1; i <= numRings; i++) {
    const r = (radius / numRings) * i;

    g.append("circle")
      .attr("cx", 0).attr("cy", 0).attr("r", r)
      .attr("fill", "none")
      .attr("stroke", "var(--grid-stroke)")
      .attr("stroke-width", 0.5);

    if (i < numRings) {
      g.append("text")
        .attr("x", 4).attr("y", -r - 2)
        .attr("fill", "var(--text-faint)")
        .attr("font-size", "0.55rem")
        .text(`${(i / numRings * 100).toFixed(0)}%`);
    }
  }


  const angleSlice = (Math.PI * 2) / RADAR_DIMENSIONS.length;

  RADAR_DIMENSIONS.forEach((dim, i) => {
    const angle = angleSlice * i - Math.PI / 2;
    const x2 = Math.cos(angle) * radius;
    const y2 = Math.sin(angle) * radius;

    g.append("line")
      .attr("x1", 0).attr("y1", 0)
      .attr("x2", x2).attr("y2", y2)
      .attr("stroke", "var(--axis-stroke)")
      .attr("stroke-width", 0.5);

    const labelR = radius + 25;
    const lx = Math.cos(angle) * labelR;
    const ly = Math.sin(angle) * labelR;

    g.append("text")
      .attr("x", lx).attr("y", ly)
      .attr("text-anchor", "middle")
      .attr("dominant-baseline", "middle")
      .attr("fill", "var(--chart-label-muted)")
      .attr("font-size", "0.72rem")
      .attr("font-weight", 500)
      .text(dim.label);
  });


  const selectorContainer = d3.select("#radar-country-selector");

  dataset.countries.forEach(country => {
    const chip = selectorContainer.append("span")
      .attr("class", "country-chip active")
      .style("color", COUNTRY_COLOURS[country])
      .text(COUNTRY_SHORT[country])
      .on("click", () => {
        selectedCountries = toggleCountryInFilter(selectedCountries, country, dataset.countries);
        eventBus.emit("countryFilterChanged", { countries: [...selectedCountries] });
      });
  });


  function render() {

    g.selectAll(".radar-area, .radar-line, .radar-dot").remove();

    getCountriesForFilter(selectedCountries, dataset.countries).forEach(country => {
      const row = dataset.data.find(d => d.country === country && d.year === currentYear);
      if (!row) return;

      const colour = COUNTRY_COLOURS[country];


      const points = RADAR_DIMENSIONS.map((dim, i) => {
        const angle = angleSlice * i - Math.PI / 2;
        const val = normalise(row[dim.key], dim);
        const r = val * radius;
        return [Math.cos(angle) * r, Math.sin(angle) * r];
      });


      const closed = [...points, points[0]];


      g.append("path")
        .attr("class", "radar-area")
        .datum(closed)
        .attr("d", d3.line().x(d => d[0]).y(d => d[1]).curve(d3.curveLinearClosed))
        .attr("fill", colour)
        .attr("fill-opacity", 0.12)
        .attr("stroke", colour)
        .attr("stroke-width", 1.5)
        .attr("stroke-opacity", 0.6);


      points.forEach((pt, i) => {
        g.append("circle")
          .attr("class", "radar-dot")
          .attr("cx", pt[0]).attr("cy", pt[1])
          .attr("r", 4)
          .attr("fill", colour)
          .attr("stroke", "var(--chart-node-stroke)")
          .attr("stroke-width", 1.5)
          .style("cursor", "pointer")
          .on("mouseenter", (event) => {
            const dim = RADAR_DIMENSIONS[i];
            const tooltip = document.getElementById("tooltip");
            tooltip.innerHTML = `
              <div class="tooltip-title">${country} (${currentYear})</div>
              <div class="tooltip-row"><span class="tooltip-label">${dim.label}:</span><span class="tooltip-value">${row[dim.key].toFixed(2)} ${dim.unit}</span></div>
            `;
            tooltip.classList.add("visible");
            tooltip.style.left = (event.clientX + 15) + "px";
            tooltip.style.top = (event.clientY - 10) + "px";
          })
          .on("mouseleave", () => {
            document.getElementById("tooltip").classList.remove("visible");
          });
      });
    });
  }


  eventBus.on("yearChanged", ({ year }) => {
    currentYear = year;
    render();
  });

  eventBus.on("countryFilterChanged", ({ countries }) => {
    selectedCountries = normaliseCountryFilter(countries, dataset.countries);
    syncChipStates();
    render();
  });


  syncChipStates();
  render();

  return { render };
}
