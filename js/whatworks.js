/*
 * WhatWorksVis - "No say", part 2. Q273C: "Which of the following is the most effective way to influence
 * the decisions of the government?" (asked of half the sample, split A).
 *   - Main chart: ranked bars, 18-29 (filled) vs 50+ (tick), as the plain average of the seven countries that
 *     were asked the common version. Kuwait was asked its own version (Q273C_KUW, with different options), so
 *     it is left out of the average and shown on its own in the small multiples.
 *   - Small multiples: one panel per country (all 8), same encoding, focus country outlined.
 * Missing values (n < 50 for 50+ in a few countries) are left out of that panel and said in words.
 * Data: data/what_works.csv
 */
const WW_SHORT = {
    "Contact gov officials on social media": "Contact officials on social media",
    "Use family connections with gov officials": "Use family connections (wasta)",
    "Contact the media": "Contact the media", "Form a group": "Form a group",
    "Work through a political party": "Work through a party", "Work through a political movement": "Work through a movement",
    "Participate in a protest": "Join a protest", "Virtual campaign": "Online campaign",
    "Work through the National Assembly": "Through the National Assembly",
    "Not applicable - nothing is effective": "Nothing works"
};
const wwLabel = l => WW_SHORT[l] || l;

class WhatWorksVis {

    constructor(ids, data, dispatcher) {
        this.ids = ids;                 // {main, multiples, note}
        this.data = data;
        this.dispatcher = dispatcher;
        this.focus = null;
        this.wrangleData();
        this.initVis();
    }

    wrangleData() {
        let vis = this;
        const get = (c, g, label) => vis.data.find(d => d.country === c && d.group === g && d.label === label)?.share ?? null;
        vis.countries = Array.from(new Set(vis.data.map(d => d.country))).sort();
        vis.common = vis.countries.filter(c => vis.data.some(d => d.country === c && d.variable === "Q273C"));
        const labels = Array.from(new Set(vis.data.filter(d => d.variable === "Q273C").map(d => d.label)));
        vis.avg = labels.map(label => {
            const y = vis.common.map(c => get(c, "18-29", label)).filter(v => v != null);
            const o = vis.common.map(c => get(c, "50+", label)).filter(v => v != null);
            return {label, young: d3.mean(y), old: d3.mean(o), nY: y.length, nO: o.length};
        }).sort((a, b) => d3.descending(a.young, b.young));
        vis.panels = vis.countries.map(c => {
            const own = vis.data.filter(d => d.country === c && d.group === "18-29");
            const rows = own.map(d => ({label: d.label, young: d.share, old: get(c, "50+", d.label), nY: d.n,
                nO: vis.data.find(x => x.country === c && x.group === "50+" && x.label === d.label)?.n ?? 0}))
                .sort((a, b) => d3.descending(a.young ?? -1, b.young ?? -1));
            return {country: c, rows, own: own[0]?.variable};
        });
        const nothing = "Not applicable - nothing is effective";
        vis.nothingLower = vis.countries.filter(c => {
            const y = get(c, "18-29", nothing), o = get(c, "50+", nothing);
            return y != null && o != null && y < o;
        });
        vis.nothingTested = vis.countries.filter(c => get(c, "18-29", nothing) != null && get(c, "50+", nothing) != null);
        vis.get = get;
    }

    initVis() {
        let vis = this;
        const W = 560, rowH = 30, m = {top: 8, right: 44, bottom: 24, left: 210};
        const H = vis.avg.length * rowH;
        const svg = d3.select("#" + vis.ids.main).append("svg").attr("viewBox", `0 0 ${W} ${H + m.top + m.bottom}`)
            .attr("role", "img").attr("aria-label", "Bar chart: most effective way to influence the government, ages 18–29 vs 50+, average of seven countries")
            .append("g").attr("transform", `translate(${m.left},${m.top})`);
        const x = d3.scaleLinear().domain([0, Math.max(30, d3.max(vis.avg, d => Math.max(d.young, d.old)) + 4)]).range([0, W - m.left - m.right]);
        const y = d3.scaleBand().domain(vis.avg.map(d => d.label)).range([0, H]).padding(0.28);
        svg.append("g").attr("class", "grid").attr("transform", `translate(0,${H})`)
            .call(d3.axisBottom(x).ticks(4).tickSize(-H).tickFormat(""));
        svg.append("g").attr("class", "axis").attr("transform", `translate(0,${H})`)
            .call(d3.axisBottom(x).ticks(4).tickFormat(d => d + "%").tickSizeOuter(0));
        const g = svg.selectAll(".ww").data(vis.avg).join("g").attr("class", d => "ww" + (d.label.startsWith("Not applicable") ? " is-nothing" : ""))
            .attr("transform", d => `translate(0,${y(d.label)})`)
            .on("mousemove", (e, d) => showTooltip(e, `<b>${wwLabel(d.label)}</b>
                <div class="tt-row"><span>Ages 18–29</span><span>${d.young.toFixed(1)}% (avg of ${d.nY})</span></div>
                <div class="tt-row"><span>Ages 50+</span><span>${d.old.toFixed(1)}% (avg of ${d.nO})</span></div>`))
            .on("mouseleave", hideTooltip);
        g.append("text").attr("class", "row-label").attr("x", -10).attr("y", y.bandwidth() / 2).attr("dy", "0.35em")
            .attr("text-anchor", "end").text(d => wwLabel(d.label));
        g.append("rect").attr("class", "ww-bar").attr("height", y.bandwidth()).attr("width", d => x(d.young));
        g.append("line").attr("class", "ww-old").attr("x1", d => x(d.old)).attr("x2", d => x(d.old))
            .attr("y1", -3).attr("y2", y.bandwidth() + 3);
        g.append("text").attr("class", "val-label").attr("x", d => Math.max(x(d.young), x(d.old)) + 6)
            .attr("y", y.bandwidth() / 2).attr("dy", "0.35em").text(d => Math.round(d.young) + "%");

        vis.multiples = d3.select("#" + vis.ids.multiples).attr("class", "ww-multiples");
        vis.drawMultiples();
        const n = vis.nothingLower.length, t = vis.nothingTested.length;
        const nothing = vis.avg.find(d => d.label.startsWith("Not applicable"));
        d3.select("#" + vis.ids.note).html(`“Nothing works” is a <strong>smaller</strong> answer among 18–29s than among people 50 and
            older in <strong>${n} of ${t}</strong> countries with enough respondents in both groups
            (on average ${Math.round(nothing.young)}% vs ${Math.round(nothing.old)}%). The young have not given up on having a say;
            they just don’t expect it to come through a party.`);
    }

    drawMultiples() {
        let vis = this;
        const W = 220, rowH = 15, m = {left: 118, right: 26};
        const panels = vis.multiples.selectAll(".ww-panel").data(vis.panels, d => d.country).join(enter => {
            const p = enter.append("button").attr("type", "button").attr("class", "ww-panel");
            p.append("p").attr("class", "ww-title");
            p.append("svg");
            p.append("p").attr("class", "ww-miss");
            return p;
        }).on("click", (e, d) => vis.dispatcher.call("focus", null, {country: d.country}));
        panels.select(".ww-title").html(d => `${d.country}${d.own === "Q273C_KUW" ? ` <span>(own version)</span>` : ""}`);
        panels.each(function (d) {
            const x = d3.scaleLinear().domain([0, 45]).range([0, W - m.left - m.right]);
            const svg = d3.select(this).select("svg").attr("viewBox", `0 0 ${W} ${d.rows.length * rowH + 4}`).attr("aria-hidden", true);
            const r = svg.selectAll("g").data(d.rows).join("g").attr("transform", (row, i) => `translate(0,${i * rowH + 2})`)
                .attr("class", row => row.label.startsWith("Not applicable") ? "is-nothing" : "");
            r.selectAll("*").remove();
            r.append("text").attr("class", "ww-mini-label").attr("x", m.left - 4).attr("y", rowH / 2).attr("dy", "0.35em")
                .attr("text-anchor", "end").text(row => wwLabel(row.label));
            r.append("rect").attr("class", "ww-bar").attr("x", m.left).attr("y", 2).attr("height", rowH - 5)
                .attr("width", row => row.young != null ? x(Math.min(45, row.young)) : 0);
            r.filter(row => row.old != null).append("line").attr("class", "ww-old")
                .attr("x1", row => m.left + x(Math.min(45, row.old))).attr("x2", row => m.left + x(Math.min(45, row.old)))
                .attr("y1", 0).attr("y2", rowH - 1);
            r.append("text").attr("class", "ww-mini-val").attr("x", row => m.left + (row.young != null ? x(Math.min(45, row.young)) : 0) + 3)
                .attr("y", rowH / 2).attr("dy", "0.35em").text(row => row.young != null ? Math.round(row.young) : "");
            const missOld = d.rows.every(row => row.old == null);
            d3.select(this).select(".ww-miss").text(missOld ? "Ages 50+: too few respondents" : "");
        });
        vis.highlight();
    }

    setFocus(state) { this.focus = state.country; this.highlight(); }

    highlight() {
        this.multiples.selectAll(".ww-panel").classed("is-focus", d => d.country === this.focus)
            .attr("aria-pressed", d => d.country === this.focus)
            .attr("aria-label", d => `${d.country}: make this the focus country`);
    }

    // the focus country's top answer among 18-29s, and its "nothing works" share
    summary(country) {
        const p = this.panels.find(d => d.country === country);
        if (!p) return null;
        const valid = p.rows.filter(r => r.young != null);
        const top = valid.filter(r => !r.label.startsWith("Not applicable"))[0];
        const nothing = valid.find(r => r.label.startsWith("Not applicable"));
        return {top, nothing};
    }
}
