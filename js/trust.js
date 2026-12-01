/*
 * TrustVis - one row per country, one dot per institution on a shared 0-100% axis.
 * Warm dots = the people who run the state (government, parliament), cool dots = security
 * forces (police, army). A stem joins government and army so the gap reads at a glance,
 * and the right column shows how many see large-scale corruption.
 *
 * Interaction (as in Prototype A, Milestone 6): click a legend colour to show one institution
 * across countries, ranked high to low; click it again to go back to the army-vs-government view.
 * Countries that were not asked drop to the bottom and say "not measured" (never a low rank).
 * Data: data/country_summary.csv (Wave VIII rows, trust_* and corruption_large)
 */
const INSTITUTIONS = [
    {key: "Government", color: "var(--t-gov)"},
    {key: "Parliament", color: "var(--t-parl)"},
    {key: "Courts", color: "var(--t-courts)"},
    {key: "Police", color: "var(--t-police)"},
    {key: "Army", color: "var(--t-army)"}
];

class TrustVis {

    constructor(parentElement, legendElement, data, dispatcher) {
        this.parentElement = parentElement;
        this.legendElement = legendElement;
        this.data = data;
        this.dispatcher = dispatcher;
        this.focus = null;
        this.inst = null;       // selected institution (null = default view)
        this.drawn = false;
        this.initVis();
    }

    initVis() {
        let vis = this;
        vis.margin = {top: 30, right: 84, bottom: 30, left: 84};
        const box = document.getElementById(vis.parentElement).getBoundingClientRect().width || 620;
        vis.width = Math.max(240, box) - vis.margin.left - vis.margin.right;
        vis.rowH = 34;

        vis.svgRoot = d3.select("#" + vis.parentElement).append("svg");
        vis.svg = vis.svgRoot.append("g")
            .attr("transform", `translate(${vis.margin.left},${vis.margin.top})`);

        vis.x = d3.scaleLinear().domain([0, 100]).range([0, vis.width]);
        vis.y = d3.scaleBand().paddingInner(0.1);

        vis.gridG = vis.svg.append("g").attr("class", "grid");
        vis.xAxisG = vis.svg.append("g").attr("class", "axis x-axis");
        vis.rowsG = vis.svg.append("g");
        vis.svg.append("text").attr("class", "col-head").attr("x", vis.width + vis.margin.right - 4).attr("y", -12)
            .attr("text-anchor", "end").text("Corruption*");

        vis.legendBtns = d3.select("#" + vis.legendElement).selectAll("button").data(INSTITUTIONS).join("button")
            .attr("type", "button").attr("class", "legend-item legend-btn")
            .attr("title", "Click to show only this institution and rank countries by it")
            .on("click", (event, d) => vis.setInstitution(vis.inst === d.key ? null : d.key));
        vis.legendBtns.append("span").attr("class", "swatch").style("background", d => d.color);
        vis.legendBtns.append("span").text(d => d.key);
        vis.status = d3.select("#trust-status");

        vis.wrangleData();
    }

    wrangleData() {
        let vis = this;
        const k = vis.inst;
        const valueOf = d => k ? d.values.find(v => v.key === k).v : null;
        vis.displayData = vis.data.map(d => ({
            country: d.country,
            values: INSTITUTIONS.map(inst => ({key: inst.key, color: inst.color, v: d["trust_" + inst.key]})),
            gov: d.trust_Government, army: d.trust_Army, corruption: d.corruption_large,
            measured: d.trust_Army != null
        })).sort((a, b) => {
            if (k) {
                const av = valueOf(a), bv = valueOf(b);
                return ((bv != null) - (av != null)) || (d3.descending(av, bv) || 0);
            }
            return (b.measured - a.measured) || (d3.descending(a.army - a.gov, b.army - b.gov) || 0);
        });

        vis.status.text(k
            ? `Showing trust in the ${k.toLowerCase()} only, highest first. Click the legend colour again to reset.`
            : "Rows are ranked by the gap between trust in the army and in the government. Click a legend colour to look at one institution.");
        vis.updateVis();
    }

    updateVis() {
        let vis = this;
        const k = vis.inst;
        vis.height = vis.displayData.length * vis.rowH;
        vis.svgRoot.attr("width", vis.width + vis.margin.left + vis.margin.right)
            .attr("height", vis.height + vis.margin.top + vis.margin.bottom);
        vis.y.domain(vis.displayData.map(d => d.country)).range([0, vis.height]);

        const ticks = [0, 25, 50, 75, 100];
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
                g.append("text").attr("class", "val-label val-inst");
                g.append("text").attr("class", "val-label val-corruption");
                g.append("text").attr("class", "not-measured");
                g.append("rect").attr("class", "row-hit");
                return g;
            });

        if (vis.drawn) rows.transition().duration(550).attr("transform", d => `translate(0,${vis.y(d.country)})`);
        else rows.attr("transform", d => `translate(0,${vis.y(d.country)})`);
        vis.drawn = true;

        rows.select(".row-bg").attr("x", -vis.margin.left).attr("width", vis.width + vis.margin.left + vis.margin.right)
            .attr("height", vis.y.bandwidth()).attr("rx", 6);
        rows.select(".row-label").attr("x", -12).attr("y", cy).attr("dy", "0.35em").attr("text-anchor", "end")
            .text(d => d.country);
        rows.select(".stem")
            .attr("display", d => d.measured && !k ? null : "none")
            .attr("x1", d => vis.x(d.gov ?? 0)).attr("x2", d => vis.x(d.army ?? 0))
            .attr("y1", cy).attr("y2", cy).attr("stroke", "var(--rule)").attr("stroke-width", 3)
            .attr("stroke-linecap", "round");
        rows.select(".dots").selectAll("circle").data(d => d.values.filter(v => v.v != null), v => v.key)
            .join("circle")
            .attr("cx", v => vis.x(v.v)).attr("cy", cy)
            .attr("r", v => k ? (v.key === k ? 7 : 4.5) : (v.key === "Government" || v.key === "Army" ? 6 : 4.5))
            .attr("opacity", v => !k || v.key === k ? 1 : 0.12)
            .attr("fill", v => v.color).attr("stroke", "var(--surface)").attr("stroke-width", 1.5);
        rows.select(".val-inst").attr("y", cy).attr("dy", "0.35em")
            .attr("x", d => { const v = k && d.values.find(i => i.key === k).v; return v != null ? vis.x(v) + 13 : 0; })
            .text(d => { const v = k && d.values.find(i => i.key === k).v; return v != null ? Math.round(v) + "%" : ""; });
        rows.select(".val-corruption").attr("x", vis.width + vis.margin.right - 4).attr("y", cy).attr("dy", "0.35em")
            .attr("text-anchor", "end").text(d => d.corruption != null ? Math.round(d.corruption) + "%" : "–");
        rows.select(".not-measured").attr("x", 0).attr("y", cy).attr("dy", "0.35em")
            .text(d => {
                if (!d.measured) return "not measured: trust questions not asked in Wave VIII";
                if (k && d.values.find(i => i.key === k).v == null) return `not measured: ${k.toLowerCase()} not asked in ${d.country}`;
                return "";
            });

        rows.select(".row-hit").attr("x", -vis.margin.left).attr("width", vis.width + vis.margin.left + vis.margin.right)
            .attr("height", vis.y.bandwidth())
            .on("mousemove", (event, d) => showTooltip(event, `<b>${d.country}</b>` + (d.measured
                ? d.values.map(v => `<div class="tt-row"><span>${v.key}</span><span>${v.v != null ? v.v.toFixed(1) + "%" : "not measured"}</span></div>`).join("") +
                  `<div class="tt-row"><span>Army − government</span><span>${Math.round(d.army - d.gov)} pts</span></div>`
                : `<div>Trust not measured</div>`) +
                `<div class="tt-row"><span>Large-scale corruption</span><span>${d.corruption != null ? d.corruption.toFixed(1) + "%" : "–"}</span></div>`))
            .on("mouseleave", hideTooltip)
            .on("click", (event, d) => vis.dispatcher.call("focus", null, {country: d.country}));

        vis.highlight();
    }

    setInstitution(key) {
        this.inst = key;
        this.wrangleData();
    }

    setFocus(state) {

        const country = state.country;   // V5: focus is {country, woman, man}
        this.focus = country;
        this.highlight();
    }

    highlight() {
        let vis = this;
        vis.rowsG.selectAll(".row").each(function (d) {
            const on = d.country === vis.focus;
            d3.select(this).select(".row-bg").classed("is-focus", on);
            d3.select(this).select(".row-label").classed("is-focus", on);
        });
        vis.legendBtns.attr("aria-pressed", d => d.key === vis.inst).classed("is-dim", d => !!vis.inst && d.key !== vis.inst);
    }
}
