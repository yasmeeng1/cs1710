/*
 * TileMapVis - one square per Wave VIII country, placed roughly where it sits on the map
 * (Maghreb on the left, Levant and Gulf on the right). Shade = share of 18-29 year olds
 * who have thought about emigrating. A tile map keeps small countries (Lebanon, Palestine,
 * Kuwait) as visible as large ones and needs no map file, so it works offline.
 * Click a tile to set the focus country.
 * Data: data/country_summary.csv (Wave VIII rows, youth_wants_leave)
 */
const TILES = [
    {country: "Mauritania", code: "MRT", col: 0, row: 1},
    {country: "Morocco", code: "MAR", col: 1, row: 0},
    {country: "Tunisia", code: "TUN", col: 3, row: 0},
    {country: "Lebanon", code: "LBN", col: 5, row: 0},
    {country: "Palestine", code: "PSE", col: 5, row: 1},
    {country: "Jordan", code: "JOR", col: 6, row: 1},
    {country: "Iraq", code: "IRQ", col: 7, row: 0},
    {country: "Kuwait", code: "KWT", col: 8, row: 1}
];

class TileMapVis {

    constructor(parentElement, legendElement, data, dispatcher) {
        this.parentElement = parentElement;
        this.legendElement = legendElement;
        this.data = data;
        this.dispatcher = dispatcher;
        this.focus = null;
        this.initVis();
    }

    initVis() {
        let vis = this;
        vis.cols = 9;
        vis.gap = 4;
        const box = document.getElementById(vis.parentElement).getBoundingClientRect().width || 480;
        vis.tile = Math.min(64, (box - vis.gap * (vis.cols - 1)) / vis.cols);
        vis.width = vis.cols * vis.tile + (vis.cols - 1) * vis.gap;
        vis.height = 2 * vis.tile + vis.gap + 18;

        vis.svg = d3.select("#" + vis.parentElement).append("svg")
            .attr("viewBox", `0 0 ${vis.width} ${vis.height}`);
        vis.svg.append("text").attr("class", "region-label").attr("x", 0).attr("y", vis.height - 2).text("Maghreb");
        vis.svg.append("text").attr("class", "region-label").attr("x", vis.width).attr("y", vis.height - 2)
            .attr("text-anchor", "end").text("Levant & Gulf");

        // shade with the opacity of one hue, so it stays readable in light and dark themes
        vis.opacity = d3.scaleLinear().domain([20, 75]).range([0.15, 1]).clamp(true);

        const legend = d3.select("#" + vis.legendElement);
        legend.append("span").text("20%");
        legend.append("span").attr("class", "ramp");
        legend.append("span").text("75% of 18–29s want to leave");

        vis.wrangleData();
    }

    wrangleData() {
        let vis = this;
        const byCountry = new Map(vis.data.map(d => [d.country, d]));
        vis.displayData = TILES.map(t => ({...t, v: byCountry.get(t.country)?.youth_wants_leave ?? null,
                                          n: byCountry.get(t.country)?.n}));
        vis.updateVis();
    }

    updateVis() {
        let vis = this;
        const step = vis.tile + vis.gap;
        const tiles = vis.svg.selectAll(".tile").data(vis.displayData, d => d.country)
            .join(enter => {
                const g = enter.append("g").attr("class", "tile");
                g.append("rect").attr("class", "tile-base");
                g.append("rect").attr("class", "tile-fill");
                g.append("text").attr("class", "tile-code");
                g.append("text").attr("class", "tile-val");
                return g;
            })
            .attr("transform", d => `translate(${d.col * step},${d.row * step})`)
            .on("mousemove", (event, d) => showTooltip(event,
                `<b>${d.country}</b><div class="tt-row"><span>Ages 18–29 who want to leave</span><span>${d.v.toFixed(1)}%</span></div>`))
            .on("mouseleave", hideTooltip)
            .on("click", (event, d) => vis.dispatcher.call("focus", null, {country: d.country}));

        tiles.select(".tile-base").attr("width", vis.tile).attr("height", vis.tile).attr("rx", 6);
        tiles.select(".tile-fill").attr("width", vis.tile).attr("height", vis.tile).attr("rx", 6)
            .attr("fill-opacity", d => vis.opacity(d.v));
        const dark = d => vis.opacity(d.v) > 0.55;
        tiles.select(".tile-code").attr("x", vis.tile / 2).attr("y", vis.tile * 0.38).attr("text-anchor", "middle")
            .classed("on-dark", dark).text(d => d.code);
        tiles.select(".tile-val").attr("x", vis.tile / 2).attr("y", vis.tile * 0.72).attr("text-anchor", "middle")
            .classed("on-dark", dark).text(d => Math.round(d.v) + "%");
        vis.highlight();
    }

    setFocus(state) {

        const country = state.country;   // V5: focus is {country, woman, man}
        this.focus = country;
        this.highlight();
    }

    highlight() {
        let vis = this;
        vis.svg.selectAll(".tile").classed("is-focus", d => d.country === vis.focus);
    }
}
