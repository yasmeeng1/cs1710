/*
 * ScatterVis - main message. One dot per country: share rating the economy as good (x)
 * vs. share of 18-29 year olds who want to leave (y), with a least-squares line.
 * Data: data/country_summary.csv (Wave VIII rows)
 */
class ScatterVis {

    constructor(parentElement, data, dispatcher) {
        this.parentElement = parentElement;
        this.data = data;
        this.dispatcher = dispatcher;
        this.focus = null;
        this.initVis();
    }

    initVis() {
        let vis = this;
        vis.margin = {top: 16, right: 24, bottom: 44, left: 48};
        const box = document.getElementById(vis.parentElement).getBoundingClientRect().width || 560;
        vis.width = Math.max(240, box) - vis.margin.left - vis.margin.right;
        vis.height = Math.round(vis.width * 0.62);

        vis.svg = d3.select("#" + vis.parentElement).append("svg")
            .attr("width", vis.width + vis.margin.left + vis.margin.right)
            .attr("height", vis.height + vis.margin.top + vis.margin.bottom)
            .append("g").attr("transform", `translate(${vis.margin.left},${vis.margin.top})`);

        vis.x = d3.scaleLinear().domain([0, 70]).range([0, vis.width]);
        vis.y = d3.scaleLinear().domain([0, 80]).range([vis.height, 0]);

        vis.svg.append("g").attr("class", "grid").attr("transform", `translate(0,${vis.height})`)
            .call(d3.axisBottom(vis.x).ticks(7).tickSize(-vis.height).tickFormat(""));
        vis.svg.append("g").attr("class", "axis").attr("transform", `translate(0,${vis.height})`)
            .call(d3.axisBottom(vis.x).ticks(7).tickFormat(d => d + "%").tickSizeOuter(0));
        vis.svg.append("g").attr("class", "axis")
            .call(d3.axisLeft(vis.y).ticks(4).tickFormat(d => d + "%").tickSizeOuter(0));
        vis.svg.append("text").attr("class", "axis-title").attr("x", vis.width).attr("y", vis.height + 36)
            .attr("text-anchor", "end").text("Rate the economy as good →");
        vis.svg.append("text").attr("class", "axis-title").attr("x", 4).attr("y", 4)
            .text("↑ Ages 18–29 who want to leave");

        vis.fitLine = vis.svg.append("line").attr("class", "fit-line");
        vis.dotsG = vis.svg.append("g");
        vis.wrangleData();
    }

    wrangleData() {
        let vis = this;
        vis.displayData = vis.data.filter(d => d.econ_good != null && d.youth_wants_leave != null);
        const xs = vis.displayData.map(d => d.econ_good), ys = vis.displayData.map(d => d.youth_wants_leave);
        const mx = d3.mean(xs), my = d3.mean(ys);
        vis.slope = d3.sum(xs, (x, i) => (x - mx) * (ys[i] - my)) / d3.sum(xs, x => (x - mx) ** 2);
        vis.intercept = my - vis.slope * mx;
        vis.updateVis();
    }

    updateVis() {
        let vis = this;
        const [x0, x1] = vis.x.domain();
        vis.fitLine.attr("x1", vis.x(x0)).attr("y1", vis.y(vis.intercept + vis.slope * x0))
            .attr("x2", vis.x(x1)).attr("y2", vis.y(vis.intercept + vis.slope * x1));

        const pts = vis.dotsG.selectAll(".pt").data(vis.displayData, d => d.country)
            .join(enter => {
                const g = enter.append("g").attr("class", "pt");
                g.append("circle");
                g.append("text");
                return g;
            })
            .attr("transform", d => `translate(${vis.x(d.econ_good)},${vis.y(d.youth_wants_leave)})`)
            .on("mousemove", (event, d) => showTooltip(event, `<b>${d.country}</b>
                <div class="tt-row"><span>Rate economy good</span><span>${d.econ_good.toFixed(1)}%</span></div>
                <div class="tt-row"><span>Ages 18–29 want to leave</span><span>${d.youth_wants_leave.toFixed(1)}%</span></div>`))
            .on("mouseleave", hideTooltip)
            .on("click", (event, d) => vis.dispatcher.call("focus", null, {country: d.country}));
        pts.select("circle").attr("r", 7);
        // labels go left of dots near the right edge so they stay inside the plot
        pts.select("text").attr("dy", "0.35em")
            .attr("x", d => vis.x(d.econ_good) > vis.width - 80 ? -11 : 11)
            .attr("text-anchor", d => vis.x(d.econ_good) > vis.width - 80 ? "end" : "start")
            .text(d => d.country);
        vis.highlight();
    }

    setFocus(state) {

        const country = state.country;   // V5: focus is {country, woman, man}
        this.focus = country;
        this.highlight();
    }

    highlight() {
        let vis = this;
        vis.dotsG.selectAll(".pt").classed("is-focus", d => d.country === vis.focus)
            .filter(d => d.country === vis.focus).raise();
    }
}
