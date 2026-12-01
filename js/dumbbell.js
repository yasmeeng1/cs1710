/*
 * DumbbellVis - one row per country, one dot per series, for ANY indicator in data/indicators.csv.
 * Used for: news from social media (hook), unemployment (jobs), wasta vs bribe (jobs), voting (voice),
 * and the gender split (three dots: young women / young men / men 50+, with an indicator toggle).
 *
 *   new DumbbellVis(ids, store, config, dispatcher)
 *     ids    : {chart, legend?, sort?, toggle?, status?}   element ids for this instance
 *     config : {indicator, toggle?: [indicator keys], series: [{group, indicator?, label, color}],
 *               max?: number (x-axis top, default from data), unit?: "of 18–29s"}
 *   A series with its own `indicator` ignores the toggle (e.g. wasta vs bribe for 18-29s).
 *
 * Every country always gets a row: a missing dot reads "too few respondents" or "not asked in [country]".
 * Interactions: hover a row for the numbers and group sizes, click a row to set the focus country,
 * sort chips (first series / gap between first and last / A-Z), optional indicator chips.
 * The focus country's row is outlined: the pair is an annotation, never a filter.
 */
class DumbbellVis {

    constructor(ids, store, config, dispatcher) {
        this.ids = ids;
        this.store = store;
        this.config = config;
        this.indicator = config.indicator;
        this.series = config.series;
        this.dispatcher = dispatcher;
        this.sortKey = "first";
        this.focus = null;
        this.drawn = false;
        this.initVis();
    }

    initVis() {
        let vis = this;
        vis.margin = {top: 22, right: 46, bottom: 28, left: 88};
        const box = document.getElementById(vis.ids.chart).getBoundingClientRect().width || 620;
        vis.width = Math.max(220, box) - vis.margin.left - vis.margin.right;
        vis.rowH = 32;

        vis.svgRoot = d3.select("#" + vis.ids.chart).append("svg").attr("role", "img");
        vis.svg = vis.svgRoot.append("g").attr("transform", `translate(${vis.margin.left},${vis.margin.top})`);
        vis.x = d3.scaleLinear().range([0, vis.width]);
        vis.y = d3.scaleBand().paddingInner(0.1);
        vis.gridG = vis.svg.append("g").attr("class", "grid");
        vis.xAxisG = vis.svg.append("g").attr("class", "axis x-axis");
        vis.rowsG = vis.svg.append("g");

        if (vis.ids.legend) {
            const items = d3.select("#" + vis.ids.legend).selectAll(".legend-item").data(vis.series).join("span")
                .attr("class", "legend-item");
            items.append("span").attr("class", "swatch").style("background", d => d.color);
            items.append("span").text(d => d.label);
        }
        if (vis.ids.toggle && vis.config.toggle) {
            vis.toggleCtl = chipGroup(vis.ids.toggle, {
                options: vis.config.toggle.map(k => ({key: k, label: vis.config.toggleLabels?.[k] || INDICATORS[k].label})),
                value: vis.indicator, onChange: k => { if (k) vis.setIndicator(k); }
            });
        }
        if (vis.ids.sort) {
            const first = vis.series[0].label, last = vis.series[vis.series.length - 1].label;
            vis.sortCtl = chipGroup(vis.ids.sort, {
                options: [{key: "first", label: `Rank by ${first.toLowerCase()}`},
                          {key: "gap", label: `Rank by gap (${first.toLowerCase()} − ${last.toLowerCase()})`},
                          {key: "az", label: "A–Z"}],
                value: "first", onChange: k => { vis.sortKey = k || "first"; vis.sortCtl.set(vis.sortKey); vis.wrangleData(); }
            });
        }
        vis.wrangleData();
    }

    setIndicator(k) {
        this.indicator = k;
        this.toggleCtl?.set(k);
        this.wrangleData();
        this.onChange?.(k);
    }

    wrangleData() {
        let vis = this;
        vis.displayData = vis.store.countries.map(country => {
            const cells = vis.series.map(s => ({...s, cell: vis.store.get(country, s.group, s.indicator || vis.indicator)}));
            const vals = cells.map(c => c.cell.value).filter(v => v != null);
            const first = cells[0].cell.value, last = cells[cells.length - 1].cell.value;
            return {country, cells, min: d3.min(vals), max: d3.max(vals),
                    first, gap: first != null && last != null ? first - last : null};
        });
        const key = {first: d => d.first, gap: d => d.gap}[vis.sortKey];
        vis.displayData.sort((a, b) => key
            ? d3.descending(key(a) ?? -999, key(b) ?? -999) || d3.ascending(a.country, b.country)
            : d3.ascending(a.country, b.country));
        const top = vis.config.max ?? Math.min(100, Math.max(20, Math.ceil((d3.max(vis.displayData, d => d.max) || 0) / 10) * 10 + 10));
        vis.x.domain([0, top]);
        if (vis.ids.status) {
            const s = vis.series[0].label.toLowerCase();
            d3.select("#" + vis.ids.status).text(vis.sortKey === "gap" ? `Ranked by the gap, widest first.`
                : vis.sortKey === "az" ? "Alphabetical." : `Ranked by ${s}, highest first.`);
        }
        vis.svgRoot.attr("aria-label", `Dot chart: ${INDICATORS[vis.indicator].label}, ${vis.series.map(s => s.label).join(" vs ")}, one row per country`);
        vis.updateVis();
    }

    updateVis() {
        let vis = this;
        vis.height = vis.displayData.length * vis.rowH;
        vis.svgRoot.attr("viewBox", `0 0 ${vis.width + vis.margin.left + vis.margin.right} ${vis.height + vis.margin.top + vis.margin.bottom}`);
        vis.y.domain(vis.displayData.map(d => d.country)).range([0, vis.height]);
        const ticks = vis.x.ticks(5);
        vis.gridG.attr("transform", `translate(0,${vis.height})`)
            .call(d3.axisBottom(vis.x).tickValues(ticks).tickSize(-vis.height).tickFormat(""));
        vis.xAxisG.attr("transform", `translate(0,${vis.height})`)
            .call(d3.axisBottom(vis.x).tickValues(ticks).tickFormat(d => d + "%").tickSizeOuter(0));

        const cy = vis.y.bandwidth() / 2;
        const rows = vis.rowsG.selectAll(".row").data(vis.displayData, d => d.country)
            .join(enter => {
                const g = enter.append("g").attr("class", "row");
                g.append("rect").attr("class", "row-bg");
                g.append("text").attr("class", "row-label");
                g.append("line").attr("class", "stem");
                g.append("g").attr("class", "dots");
                g.append("text").attr("class", "val-label val-max");
                g.append("text").attr("class", "val-label val-min");
                g.append("text").attr("class", "not-measured");
                g.append("rect").attr("class", "row-hit");
                return g;
            });
        const move = vis.drawn && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        (move ? rows.transition().duration(500) : rows).attr("transform", d => `translate(0,${vis.y(d.country)})`);
        vis.drawn = true;

        const full = vis.width + vis.margin.left + vis.margin.right;
        rows.select(".row-bg").attr("x", -vis.margin.left + 2).attr("width", full - 4).attr("height", vis.y.bandwidth()).attr("rx", 6);
        rows.select(".row-label").attr("x", -12).attr("y", cy).attr("dy", "0.35em").attr("text-anchor", "end").text(d => d.country);
        rows.select(".stem").attr("x1", d => d.min != null ? vis.x(d.min) : 0).attr("x2", d => d.max != null ? vis.x(d.max) : 0)
            .attr("y1", cy).attr("y2", cy).attr("opacity", d => d.min != null ? 1 : 0);
        rows.select(".dots").selectAll("circle").data(d => d.cells.filter(c => c.cell.value != null), c => c.label)
            .join("circle").attr("r", 6).attr("cy", cy).attr("fill", c => c.color)
            .attr("stroke", "var(--surface)").attr("stroke-width", 2)
            .transition().duration(move ? 450 : 0).attr("cx", c => vis.x(c.cell.value));
        rows.select(".val-max").attr("x", d => d.max != null ? vis.x(d.max) + 11 : 0).attr("y", cy).attr("dy", "0.35em")
            .text(d => d.max != null ? Math.round(d.max) + "%" : "");
        rows.select(".val-min").attr("x", d => d.min != null ? vis.x(d.min) - 11 : 0).attr("y", cy).attr("dy", "0.35em")
            .attr("text-anchor", "end")
            .text(d => d.min != null && d.max - d.min >= 4 && vis.x(d.min) > 30 ? Math.round(d.min) + "%" : "");
        // missing dots are said in words, never drawn at 0
        rows.select(".not-measured").attr("x", d => d.max != null ? Math.min(vis.x(d.max) + 46, vis.width - 4) : 4)
            .attr("text-anchor", d => d.max != null && vis.x(d.max) + 46 > vis.width - 120 ? "end" : "start")
            .attr("y", d => d.max != null && vis.x(d.max) + 46 > vis.width - 120 ? cy - 11 : cy).attr("dy", "0.35em")
            .text(d => {
                const miss = d.cells.filter(c => c.cell.value == null);
                if (!miss.length) return "";
                const what = missingText(miss[0].cell, d.country);
                return miss.length === d.cells.length ? what : `${miss.map(m => m.label.toLowerCase()).join(", ")}: ${what}`;
            });

        rows.select(".row-hit").attr("x", -vis.margin.left).attr("width", full).attr("height", vis.y.bandwidth())
            .on("mousemove", (event, d) => showTooltip(event, `<b>${d.country}</b><div class="tt-muted">${INDICATORS[vis.indicator].label}</div>` +
                d.cells.map(c => `<div class="tt-row"><span>${c.label}</span><span>${c.cell.value != null
                    ? `${c.cell.value.toFixed(1)}% (n=${c.cell.n})` : missingText(c.cell, d.country)}</span></div>`).join("") +
                (d.gap != null && d.cells.length > 1 ? `<div class="tt-row"><span>Gap</span><span>${d.gap > 0 ? "+" : ""}${Math.round(d.gap)} pts</span></div>` : "")))
            .on("mouseleave", hideTooltip)
            .on("click", (event, d) => vis.dispatcher.call("focus", null, {country: d.country}));
        vis.highlight();
    }

    setFocus(state) {
        this.focus = state.country;
        this.highlight();
    }

    highlight() {
        let vis = this;
        vis.rowsG.selectAll(".row").each(function (d) {
            const on = d.country === vis.focus;
            d3.select(this).classed("is-focus", on);
            d3.select(this).select(".row-bg").classed("is-focus", on);
            d3.select(this).select(".row-label").classed("is-focus", on);
        });
    }

    // the focus country's numbers, for chapter text
    row(country) { return this.displayData.find(d => d.country === country); }
}
