/*
 * DashboardVis - linked "explore one country" view.
 * Top: one strip per measure. Every country is a small dot, the focus country is a large
 * labelled dot, and the tick is the regional median, so you can see where it sits.
 * Bottom: all countries ranked by the measure picked in the strip list (click a row label).
 * Both parts set and follow the shared focus country.
 * Data: data/country_summary.csv (Wave VIII rows)
 */
const MEASURES = [
    {key: "youth_wants_leave", label: "Youth (18–29) who want to leave"},
    {key: "wants_leave", label: "All adults who want to leave"},
    {key: "econ_good", label: "Rate the economy good"},
    {key: "corruption_large", label: "See large-scale corruption"},
    {key: "trust_Government", label: "Trust the government"},
    {key: "trust_Army", label: "Trust the army"}
];

class DashboardVis {

    constructor(stripElement, rankElement, data, dispatcher) {
        this.stripElement = stripElement;
        this.rankElement = rankElement;
        this.data = data;
        this.dispatcher = dispatcher;
        this.focus = null;
        this.measure = MEASURES[0];
        this.initVis();
    }

    initVis() {
        let vis = this;
        vis.margin = {top: 8, right: 16, bottom: 26, left: 200};
        const box = document.getElementById(vis.stripElement).getBoundingClientRect().width || 620;
        vis.width = Math.max(200, box) - vis.margin.left - vis.margin.right;
        vis.rowH = 40;
        vis.x = d3.scaleLinear().domain([0, 100]).range([0, vis.width]);

        vis.height = MEASURES.length * vis.rowH;
        vis.svg = d3.select("#" + vis.stripElement).append("svg")
            .attr("width", vis.width + vis.margin.left + vis.margin.right)
            .attr("height", vis.height + vis.margin.top + vis.margin.bottom)
            .append("g").attr("transform", `translate(${vis.margin.left},${vis.margin.top})`);
        vis.y = d3.scaleBand().domain(MEASURES.map(m => m.key)).range([0, vis.height]).paddingInner(0.1);

        vis.svg.append("g").attr("class", "grid").attr("transform", `translate(0,${vis.height})`)
            .call(d3.axisBottom(vis.x).tickValues([0, 25, 50, 75, 100]).tickSize(-vis.height).tickFormat(""));
        vis.svg.append("g").attr("class", "axis").attr("transform", `translate(0,${vis.height})`)
            .call(d3.axisBottom(vis.x).tickValues([0, 25, 50, 75, 100]).tickFormat(d => d + "%").tickSizeOuter(0));

        vis.stripsG = vis.svg.append("g");
        vis.rankG = d3.select("#" + vis.rankElement);
        vis.wrangleData();
    }

    wrangleData() {
        let vis = this;
        vis.stripData = MEASURES.map(m => {
            const pts = vis.data.filter(d => d[m.key] != null).map(d => ({country: d.country, v: d[m.key]}));
            return {...m, pts, median: d3.median(pts, p => p.v)};
        });
        vis.updateVis();
    }

    updateVis() {
        let vis = this;
        const cy = vis.y.bandwidth() / 2;

        const rows = vis.stripsG.selectAll(".strip").data(vis.stripData, d => d.key)
            .join(enter => {
                const g = enter.append("g").attr("class", "strip");
                g.append("rect").attr("class", "row-bg");
                g.append("text").attr("class", "row-label measure-label");
                g.append("line").attr("class", "track");
                g.append("line").attr("class", "median");
                g.append("g").attr("class", "pts");
                g.append("text").attr("class", "val-label focus-val");
                return g;
            });

        rows.attr("transform", d => `translate(0,${vis.y(d.key)})`);
        rows.select(".row-bg").attr("x", -vis.margin.left).attr("width", vis.width + vis.margin.left + vis.margin.right)
            .attr("height", vis.y.bandwidth()).attr("rx", 6);
        rows.select(".measure-label").attr("x", -vis.margin.left + 8).attr("y", cy).attr("dy", "0.35em")
            .text(d => d.label)
            .on("click", (event, d) => { vis.measure = d; vis.updateRank(); vis.highlight(); });
        rows.select(".track").attr("x1", 0).attr("x2", vis.width).attr("y1", cy).attr("y2", cy);
        rows.select(".median").attr("x1", d => vis.x(d.median)).attr("x2", d => vis.x(d.median))
            .attr("y1", cy - 9).attr("y2", cy + 9);
        rows.select(".pts").selectAll("circle").data(d => d.pts.map(p => ({...p, measure: d})), p => p.country)
            .join("circle").attr("class", "strip-dot")
            .attr("cx", p => vis.x(p.v)).attr("cy", cy)
            .on("mousemove", (event, p) => showTooltip(event,
                `<b>${p.country}</b><div class="tt-row"><span>${p.measure.label}</span><span>${p.v.toFixed(1)}%</span></div>
                 <div class="tt-row"><span>Regional median</span><span>${p.measure.median.toFixed(1)}%</span></div>`))
            .on("mouseleave", hideTooltip)
            .on("click", (event, p) => vis.dispatcher.call("focus", null, {country: p.country}));

        vis.updateRank();
        vis.highlight();
    }

    updateRank() {
        let vis = this;
        const m = vis.measure;
        const ranked = vis.data.map(d => ({country: d.country, v: d[m.key]}))
            .sort((a, b) => (b.v != null) - (a.v != null) || d3.descending(a.v, b.v));

        vis.rankG.select(".rank-title").remove();
        vis.rankG.insert("p", ":first-child").attr("class", "rank-title")
            .html(`Ranked by <strong>${m.label.toLowerCase()}</strong>`);
        vis.rankG.selectAll(".rank-row").data(ranked, d => d.country)
            .join(enter => {
                const row = enter.append("div").attr("class", "rank-row");
                row.append("span").attr("class", "rank-name");
                row.append("span").attr("class", "rank-track").append("span").attr("class", "rank-bar");
                row.append("span").attr("class", "rank-val");
                return row;
            })
            .order()
            .on("click", (event, d) => vis.dispatcher.call("focus", null, {country: d.country}))
            .call(row => {
                row.select(".rank-name").text(d => d.country);
                row.select(".rank-bar").style("width", d => (d.v ?? 0) + "%");
                row.select(".rank-val").text(d => d.v != null ? Math.round(d.v) + "%" : "not measured");
            });
        vis.highlight();
    }

    setFocus(state) {

        const country = state.country;   // V5: focus is {country, woman, man}
        this.focus = country;
        this.highlight();
    }

    highlight() {
        let vis = this;
        const cy = vis.y.bandwidth() / 2;
        vis.stripsG.selectAll(".strip").each(function (d) {
            const g = d3.select(this);
            g.select(".row-bg").classed("is-focus", d.key === vis.measure.key);
            g.select(".measure-label").classed("is-focus", d.key === vis.measure.key);
            g.selectAll(".strip-dot").classed("is-focus", p => p.country === vis.focus)
                .attr("r", p => p.country === vis.focus ? 7 : 4.5)
                .filter(p => p.country === vis.focus).raise();
            const f = d.pts.find(p => p.country === vis.focus);
            g.select(".focus-val").attr("y", cy - 12)
                .attr("x", f ? Math.min(vis.x(f.v), vis.width - 14) : 0)
                .attr("text-anchor", "middle")
                .text(f ? Math.round(f.v) + "%" : "");
        });
        vis.rankG.selectAll(".rank-row").classed("is-focus", d => d.country === vis.focus);
    }
}
