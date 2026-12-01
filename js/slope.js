/*
 * SlopeVis - youth (18-29) desire to emigrate in Wave VII (2021-22) vs Wave VIII (2023-24),
 * one line per country. Line colour shows how the economy rating moved between the waves,
 * so you can see whether the two move together.
 * Data: data/country_summary.csv (Wave VII and VIII rows)
 */
const ECON_CHANGE = [
    {key: "up", label: "Economy rating improved", color: "var(--old)"},
    {key: "flat", label: "About the same (±2.5 pts)", color: "var(--mid)"},
    {key: "down", label: "Economy rating worsened", color: "var(--young)"}
];

class SlopeVis {

    constructor(parentElement, legendElement, data7, data8, dispatcher) {
        this.parentElement = parentElement;
        this.legendElement = legendElement;
        this.data7 = data7;
        this.data8 = data8;
        this.dispatcher = dispatcher;
        this.focus = null;
        this.initVis();
    }

    initVis() {
        let vis = this;
        vis.margin = {top: 28, right: 112, bottom: 12, left: 48};
        const box = document.getElementById(vis.parentElement).getBoundingClientRect().width || 480;
        vis.width = Math.max(180, box) - vis.margin.left - vis.margin.right;
        vis.height = 300;

        vis.svg = d3.select("#" + vis.parentElement).append("svg")
            .attr("width", vis.width + vis.margin.left + vis.margin.right)
            .attr("height", vis.height + vis.margin.top + vis.margin.bottom)
            .append("g").attr("transform", `translate(${vis.margin.left},${vis.margin.top})`);

        vis.y = d3.scaleLinear().domain([15, 75]).range([vis.height, 0]);
        [["2021–22", 0, "end"], ["2023–24", vis.width, "start"]].forEach(([t, x, anchor]) => {
            vis.svg.append("line").attr("class", "slope-axis").attr("x1", x).attr("x2", x).attr("y1", 0).attr("y2", vis.height);
            vis.svg.append("text").attr("class", "col-head").attr("x", x).attr("y", -12)
                .attr("text-anchor", anchor === "end" ? "end" : "start").text(t);
        });
        vis.linesG = vis.svg.append("g");

        const legend = d3.select("#" + vis.legendElement);
        ECON_CHANGE.forEach(c => {
            const item = legend.append("span").attr("class", "legend-item");
            item.append("span").attr("class", "swatch line-swatch").style("background", c.color);
            item.append("span").text(c.label);
        });

        vis.wrangleData();
    }

    wrangleData() {
        let vis = this;
        const w7 = new Map(vis.data7.map(d => [d.country, d]));
        vis.displayData = vis.data8.filter(d => w7.has(d.country) && w7.get(d.country).youth_wants_leave != null)
            .map(d => {
                const old = w7.get(d.country);
                const de = d.econ_good - old.econ_good;
                return {country: d.country, y7: old.youth_wants_leave, y8: d.youth_wants_leave,
                        e7: old.econ_good, e8: d.econ_good,
                        change: ECON_CHANGE.find(c => c.key === (de > 2.5 ? "up" : de < -2.5 ? "down" : "flat"))};
            });
        // spread labels on each side so close values don't overlap
        vis.labelY = side => dodge(vis.displayData.map(d => ({country: d.country, y: vis.y(d[side])})), 14);
        vis.updateVis();
    }

    updateVis() {
        let vis = this;
        const left = vis.labelY("y7"), right = vis.labelY("y8");

        const lines = vis.linesG.selectAll(".slope").data(vis.displayData, d => d.country)
            .join(enter => {
                const g = enter.append("g").attr("class", "slope");
                g.append("line").attr("class", "slope-line");
                g.append("circle").attr("class", "end-7");
                g.append("circle").attr("class", "end-8");
                g.append("text").attr("class", "val-label lab-7");
                g.append("text").attr("class", "val-label lab-8");
                g.append("line").attr("class", "slope-hit");
                return g;
            })
            .on("mousemove", (event, d) => showTooltip(event, `<b>${d.country}</b>
                <div class="tt-row"><span>Youth want to leave</span><span>${Math.round(d.y7)}% → ${Math.round(d.y8)}%</span></div>
                <div class="tt-row"><span>Rate economy good</span><span>${Math.round(d.e7)}% → ${Math.round(d.e8)}%</span></div>`))
            .on("mouseleave", hideTooltip)
            .on("click", (event, d) => vis.dispatcher.call("focus", null, {country: d.country}));

        lines.selectAll(".slope-line, .slope-hit").attr("x1", 0).attr("x2", vis.width)
            .attr("y1", d => vis.y(d.y7)).attr("y2", d => vis.y(d.y8));
        lines.select(".slope-line").attr("stroke", d => d.change.color);
        lines.select(".end-7").attr("cx", 0).attr("cy", d => vis.y(d.y7)).attr("r", 4).attr("fill", d => d.change.color);
        lines.select(".end-8").attr("cx", vis.width).attr("cy", d => vis.y(d.y8)).attr("r", 4).attr("fill", d => d.change.color);
        lines.select(".lab-7").attr("x", -8).attr("y", d => left.get(d.country)).attr("dy", "0.35em")
            .attr("text-anchor", "end").text(d => Math.round(d.y7) + "%");
        lines.select(".lab-8").attr("x", vis.width + 8).attr("y", d => right.get(d.country)).attr("dy", "0.35em")
            .text(d => `${Math.round(d.y8)}% ${d.country}`);
        vis.highlight();
    }

    setFocus(state) {

        const country = state.country;   // V5: focus is {country, woman, man}
        this.focus = country;
        this.highlight();
    }

    highlight() {
        let vis = this;
        vis.linesG.selectAll(".slope").classed("is-focus", d => d.country === vis.focus)
            .filter(d => d.country === vis.focus).raise();
    }
}

// Push label positions apart until neighbours are at least `gap` px apart; returns country -> y.
function dodge(items, gap) {
    items.sort((a, b) => a.y - b.y);
    for (let pass = 0; pass < 20; pass++) {
        for (let i = 1; i < items.length; i++) {
            const overlap = gap - (items[i].y - items[i - 1].y);
            if (overlap > 0) { items[i - 1].y -= overlap / 2; items[i].y += overlap / 2; }
        }
    }
    return new Map(items.map(d => [d.country, d.y]));
}
