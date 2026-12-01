/*
 * FutureVis - "Better than their parents?" One stacked bar per country (ages 18-29): better / same / worse.
 * The toggle switches between Q867A (your life vs your parents') and Q867B (your children's lives vs yours).
 * Bars are ranked by "better"; the focus country's bar is outlined and the pair's own two answers sit beside the
 * chart in large type (from data/respondents.csv).
 * Data: data/parents_future.csv
 */
const FUTURE_ANS = [{k: "Better", color: "var(--f-better)"}, {k: "Same", color: "var(--f-same)"}, {k: "Worse", color: "var(--f-worse)"}];
const FUTURE_Q = {
    Q867A: {label: "Their life vs their parents’", ind: "life_better_parents"},
    Q867B: {label: "Their children’s lives vs theirs", ind: "children_better"}
};

class FutureVis {

    constructor(ids, data, cast, dispatcher) {
        this.ids = ids;                 // {chart, toggle, pair}
        this.data = data;
        this.cast = cast;
        this.dispatcher = dispatcher;
        this.q = "Q867A";
        this.state = null;
        this.initVis();
    }

    initVis() {
        let vis = this;
        vis.toggle = chipGroup(vis.ids.toggle, {
            options: Object.entries(FUTURE_Q).map(([k, d]) => ({key: k, label: d.label})), value: vis.q,
            onChange: k => { vis.q = k || "Q867A"; vis.toggle.set(vis.q); vis.updateVis(); }
        });
        vis.W = 600; vis.rowH = 30;
        vis.m = {top: 26, right: 12, bottom: 8, left: 92};
        vis.svg = d3.select("#" + vis.ids.chart).append("svg").attr("role", "img");
        vis.g = vis.svg.append("g").attr("transform", `translate(${vis.m.left},${vis.m.top})`);
        vis.x = d3.scaleLinear().domain([0, 100]).range([0, vis.W - vis.m.left - vis.m.right]);
        vis.legend = vis.svg.append("g").attr("transform", `translate(${vis.m.left},8)`);
        FUTURE_ANS.forEach((a, i) => {
            const g = vis.legend.append("g").attr("transform", `translate(${i * 90},0)`);
            g.append("rect").attr("width", 10).attr("height", 10).attr("rx", 2).attr("fill", a.color);
            g.append("text").attr("class", "axis-text").attr("x", 15).attr("y", 9).text(a.k);
        });
        vis.updateVis();
    }

    updateVis() {
        let vis = this;
        const rows = Array.from(d3.group(vis.data.filter(d => d.group === "18-29" && d.question === vis.q), d => d.country),
            ([country, r]) => {
                let x0 = 0;
                const parts = FUTURE_ANS.map(a => {
                    const row = r.find(d => d.answer === a.k);
                    const v = row?.share ?? 0;
                    const p = {...a, x0, v, n: row?.n};
                    x0 += v;
                    return p;
                });
                return {country, parts, better: parts[0].v, n: parts[0].n};
            }).sort((a, b) => b.better - a.better);
        const H = rows.length * vis.rowH;
        vis.svg.attr("viewBox", `0 0 ${vis.W} ${H + vis.m.top + vis.m.bottom}`)
            .attr("aria-label", `Stacked bars, ages 18–29: ${FUTURE_Q[vis.q].label}, better / same / worse, one bar per country`);
        const y = d3.scaleBand().domain(rows.map(d => d.country)).range([0, H]).padding(0.22);
        const g = vis.g.selectAll(".fu-row").data(rows, d => d.country).join(enter => {
            const e = enter.append("g").attr("class", "fu-row").attr("tabindex", 0).attr("role", "button");
            e.append("text").attr("class", "row-label");
            e.append("g").attr("class", "fu-parts");
            e.append("rect").attr("class", "fu-outline");
            return e;
        }).on("click", (e, d) => vis.dispatcher.call("focus", null, {country: d.country}))
          .on("keydown", (e, d) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); vis.dispatcher.call("focus", null, {country: d.country}); } })
          .on("mousemove", (e, d) => showTooltip(e, `<b>${d.country}</b> · ages 18–29 (n=${d.n})` +
              d.parts.map(p => `<div class="tt-row"><span>${p.k}</span><span>${p.v.toFixed(1)}%</span></div>`).join("")))
          .on("mouseleave", hideTooltip);
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        g.transition().duration(reduce ? 0 : 450).attr("transform", d => `translate(0,${y(d.country)})`);
        g.attr("aria-label", d => `${d.country}: ${d.parts.map(p => `${p.k} ${Math.round(p.v)}%`).join(", ")}. Make this the focus country.`);
        g.select(".row-label").attr("x", -10).attr("y", y.bandwidth() / 2).attr("dy", "0.35em").attr("text-anchor", "end").text(d => d.country);
        g.select(".fu-parts").selectAll("g").data(d => d.parts).join(enter => {
            const e = enter.append("g");
            e.append("rect"); e.append("text").attr("class", "fu-val");
            return e;
        }).each(function (p) {
            const s = d3.select(this);
            s.select("rect").attr("x", vis.x(p.x0)).attr("width", Math.max(0, vis.x(p.v) - 1)).attr("height", y.bandwidth()).attr("fill", p.color);
            s.select("text").attr("x", vis.x(p.x0) + 5).attr("y", y.bandwidth() / 2).attr("dy", "0.35em")
                .attr("class", "fu-val" + (p.k === "Same" ? " is-dark-text" : "")).text(p.v >= 8 ? Math.round(p.v) + "%" : "");
        });
        g.select(".fu-outline").attr("x", -2).attr("y", -2).attr("width", vis.x(100) + 4).attr("height", y.bandwidth() + 4).attr("rx", 3);
        vis.rows = rows;
        vis.highlight();
        vis.drawPair();
    }

    drawPair() {
        let vis = this;
        if (!vis.state) return;
        const ind = FUTURE_Q[vis.q].ind;
        const people = [vis.cast.person(vis.state.woman), vis.cast.person(vis.state.man)];
        const q = vis.q === "Q867A" ? "Compared with my parents, my life is…" : "My children’s lives will be…";
        d3.select("#" + vis.ids.pair).html(`<p class="fu-q">${q}</p>` + people.map(r => {
            const s = personState(r, ind);
            const lab = s === "na" ? "not asked" : s === "none" ? "no answer" : r[ind];
            return `<div class="fu-person"><div class="pn-face">${portraitSVG(r, {size: 52})}</div>
              <div><p class="pn-name"><strong>${vis.cast.name(r)}</strong></p><p class="fu-answer fu-${String(lab).toLowerCase().split(" ")[0]}">${lab}</p></div></div>`;
        }).join(""));
    }

    highlight() {
        this.g.selectAll(".fu-row").classed("is-focus", d => this.state && d.country === this.state.country);
    }

    setFocus(state) {
        this.state = state;
        this.highlight();
        this.drawPair();
    }
}
