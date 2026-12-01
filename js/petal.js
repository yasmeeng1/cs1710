/*
 * PetalVis - novel view. Each country is a flower; each petal is one "most important
 * challenge" category, always at the same angle so flowers can be compared.
 * Petal LENGTH uses a square-root scale, so petal AREA (what the eye reads) is
 * proportional to the share of people naming that problem.
 *
 * One large flower for the focus country + a row of small multiples for all
 * countries. Hovering a petal or legend row highlights that problem everywhere.
 * Clicking a petal or legend row PINS that problem: it stays highlighted and the small flowers
 * re-rank by the share naming it, with a rank badge (as in Prototype B, Milestone 6).
 * Click it again to unpin. Clicking a small flower sets the focus country.
 * Data: data/top_problems.csv (Wave VIII rows)
 */
const PROBLEMS = [
    {key: "Economy", color: "var(--p-economy)"},
    {key: "Corruption", color: "var(--p-corruption)"},
    {key: "Public services", color: "var(--p-services)"},
    {key: "Instability & security", color: "var(--p-security)"},
    {key: "Foreign interference", color: "var(--p-foreign)"},
    {key: "Climate change", color: "var(--p-climate)"},
    {key: "Immigration", color: "var(--p-immigration)"},
    {key: "Other", color: "var(--p-other)"}
];

function petalPath(L) {
    if (L <= 0) return "";
    const w = L * 0.45;
    return `M0,0 C${w},${-L * 0.25} ${w},${-L * 0.78} 0,${-L} C${-w},${-L * 0.78} ${-w},${-L * 0.25} 0,0Z`;
}

class PetalVis {

    constructor(mainElement, legendElement, multiplesElement, data, dispatcher) {
        this.mainElement = mainElement;
        this.legendElement = legendElement;
        this.multiplesElement = multiplesElement;
        this.data = data;
        this.dispatcher = dispatcher;
        this.focus = null;
        this.hovered = null;
        this.pinned = null;
        this.initVis();
    }

    initVis() {
        let vis = this;
        vis.size = 340;
        vis.maxShare = 60;     // longest petal = 60%
        vis.angle = d3.scaleBand().domain(PROBLEMS.map(p => p.key)).range([0, 360]);

        vis.svg = d3.select("#" + vis.mainElement).append("svg")
            .attr("viewBox", `${-vis.size / 2} ${-vis.size / 2} ${vis.size} ${vis.size}`);
        vis.r = d3.scaleSqrt().domain([0, vis.maxShare]).range([0, vis.size / 2 - 22]);

        // reference rings so petal size can be read against a scale
        const rings = vis.svg.append("g");
        // ring labels sit between two petals (202.5deg) so they never collide with value labels
        const a = 202.5 * Math.PI / 180;
        [10, 25, 50].forEach(v => {
            rings.append("circle").attr("class", "petal-ring").attr("r", vis.r(v));
            rings.append("text").attr("class", "petal-ring-label").attr("text-anchor", "middle").attr("dy", "0.35em")
                .attr("x", Math.sin(a) * vis.r(v)).attr("y", -Math.cos(a) * vis.r(v)).text(v + "%");
        });
        vis.petalG = vis.svg.append("g");
        vis.labelG = vis.svg.append("g");
        vis.svg.append("circle").attr("r", 5).attr("fill", "var(--surface)").attr("stroke", "var(--ink-3)");

        // legend table doubles as the accessible table view
        vis.table = d3.select("#" + vis.legendElement).append("table");
        vis.multiples = d3.select("#" + vis.multiplesElement);
        vis.status = d3.select("#petal-status");

        vis.wrangleData();
    }

    wrangleData() {
        let vis = this;
        vis.byCountry = d3.rollup(vis.data, rows => {
            const m = new Map(rows.map(r => [r.problem, r.share]));
            return PROBLEMS.map(p => ({problem: p.key, color: p.color, share: m.get(p.key) ?? 0, n: rows[0].n}));
        }, d => d.country);
        vis.countries = Array.from(vis.byCountry.keys());
        vis.drawMultiples();
        if (vis.focus) vis.updateVis();
    }

    drawMultiples() {
        let vis = this;
        const s = 96, rMini = d3.scaleSqrt().domain([0, vis.maxShare]).range([0, s / 2 - 4]);
        const minis = vis.multiples.selectAll(".mini").data(vis.countries, d => d)
            .join(enter => {
                const m = enter.append("div").attr("class", "mini");
                m.append("svg");
                m.append("span").attr("class", "mini-name");
                m.append("span").attr("class", "mini-val");
                return m;
            })
            .on("click", (e, c) => vis.dispatcher.call("focus", null, {country: c}));
        minis.select("svg")
            .attr("viewBox", `${-s / 2} ${-s / 2} ${s} ${s}`)
            .selectAll(".petal").data(c => vis.byCountry.get(c))
            .join("path").attr("class", "petal")
            .attr("d", d => petalPath(rMini(d.share)))
            .attr("transform", d => `rotate(${vis.angle(d.problem)})`)
            .attr("fill", d => d.color).attr("stroke-width", 1);
        minis.select(".mini-name").text(d => d);
        vis.sortMultiples();
    }

    // Small flowers stay alphabetical until a problem is pinned, then rank by the share naming it.
    sortMultiples() {
        let vis = this;
        const p = vis.pinned;
        const share = c => vis.byCountry.get(c).find(d => d.problem === p).share;
        const order = p ? vis.countries.slice().sort((a, b) => d3.descending(share(a), share(b))) : vis.countries;
        vis.multiples.selectAll(".mini").data(order, d => d).order()
            .classed("is-ranked", !!p)
            .select(".mini-val").text(c => p ? `#${order.indexOf(c) + 1} · ${Math.round(share(c))}%` : "");
        vis.multiples.selectAll(".mini").classed("is-focus", c => c === vis.focus);
    }

    togglePin(problem) {
        let vis = this;
        vis.pinned = vis.pinned === problem ? null : problem;
        vis.sortMultiples();
        vis.applyHover();
        vis.status.text(vis.pinned
            ? `Pinned: ${vis.pinned}. The small flowers are ranked by the share naming it. Click it again to unpin.`
            : "Click a petal or a row in the table to pin a problem and rank the small flowers by it.");
    }

    updateVis() {
        let vis = this;
        const rows = vis.byCountry.get(vis.focus);
        if (!rows) return;
        const top = d3.greatest(rows, d => d.share);

        vis.petalG.selectAll(".petal").data(rows, d => d.problem)
            .join("path").attr("class", "petal")
            .attr("fill", d => d.color)
            .attr("transform", d => `rotate(${vis.angle(d.problem)})`)
            .on("mousemove", (event, d) => {
                vis.setHover(d.problem);
                showTooltip(event, `<b>${vis.focus}: ${d.problem}</b>
                    <div class="tt-row"><span>Named it the top challenge</span><span>${d.share.toFixed(1)}%</span></div>
                    <div class="note">n = ${d.n} respondents</div>`);
            })
            .on("mouseleave", () => { vis.setHover(null); hideTooltip(); })
            .on("click", (event, d) => vis.togglePin(d.problem))
            .transition().duration(500)
            .attr("d", d => petalPath(vis.r(d.share)));

        // selective direct labels: only petals >= 8%
        vis.labelG.selectAll("text").data(rows.filter(d => d.share >= 8), d => d.problem)
            .join("text").attr("class", "val-label").attr("text-anchor", "middle").attr("dy", "0.35em")
            .transition().duration(500)
            .attr("x", d => Math.sin(vis.angle(d.problem) * Math.PI / 180) * (vis.r(d.share) + 13))
            .attr("y", d => -Math.cos(vis.angle(d.problem) * Math.PI / 180) * (vis.r(d.share) + 13))
            .text(d => Math.round(d.share) + "%");

        // legend / table
        const tr = vis.table.selectAll("tr").data(rows, d => d.problem).join(enter => {
            const r = enter.append("tr");
            r.append("td").html(d => `<span class="swatch" style="background:${d.color};margin-right:8px"></span>${d.problem}`);
            r.append("td").attr("class", "num");
            return r;
        });
        tr.classed("is-top", d => d === top)
            .on("mouseenter", (e, d) => vis.setHover(d.problem))
            .on("mouseleave", () => vis.setHover(null))
            .on("click", (e, d) => vis.togglePin(d.problem));
        tr.select(".num").text(d => d.share.toFixed(1) + "%");

        vis.multiples.selectAll(".mini").classed("is-focus", c => c === vis.focus);
        vis.applyHover();
    }

    setFocus(state) {

        const country = state.country;   // V5: focus is {country, woman, man}
        this.focus = country;
        this.updateVis();
    }

    setHover(problem) {
        this.hovered = problem;
        this.applyHover();
    }

    applyHover() {
        let vis = this;
        const active = vis.hovered || vis.pinned;     // hovering previews; the pin stays when the mouse leaves
        const dim = d => active && d.problem !== active;
        d3.selectAll("#" + vis.mainElement + " .petal, #" + vis.multiplesElement + " .petal").classed("dim", dim);
        vis.table.selectAll("tr").classed("dim", dim).classed("is-pinned", d => d.problem === vis.pinned);
    }
}
