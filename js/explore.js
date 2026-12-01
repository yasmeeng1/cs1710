/*
 * CountryCards - the closing "explore" grid. One card per country with a sentence written from the data and
 * four mini bars (one indicator from each of four chapters): ages 18-29 as the bar, ages 50+ as a tick.
 * Clicking a card makes it the focus country and opens its country file on the map above.
 * Data: data/indicators.csv via Store
 */
const CARD_INDS = ["unemployed", "voted", "thought_emigrating", "life_better_parents"];
const CARD_SHORT = {unemployed: "Unemployed", voted: "Voted", thought_emigrating: "Thought of leaving", life_better_parents: "Better off than parents"};

class CountryCards {

    constructor(parentElement, store, dispatcher, onOpen) {
        this.root = d3.select("#" + parentElement);
        this.store = store;
        this.dispatcher = dispatcher;
        this.onOpen = onOpen;
        this.focus = null;
        this.updateVis();
    }

    sentence(c) {
        const s = this.store, v = k => s.get(c, "18-29", k);
        const parts = [];
        const leave = v("thought_emigrating"), unemp = v("unemployed"), better = v("life_better_parents");
        if (leave.value != null) parts.push(`<strong>${Math.round(leave.value)}%</strong> of 18–29s have thought about emigrating`);
        if (unemp.value != null) parts.push(`${Math.round(unemp.value)}% say they are unemployed`);
        if (better.value != null) parts.push(`${Math.round(better.value)}% say life is better than their parents’`);
        return `In <strong>${c}</strong>, ` + parts.join(", ").replace(/, ([^,]*)$/, " and $1") + ".";
    }

    updateVis() {
        let vis = this;
        const x = d3.scaleLinear().domain([0, 100]).range([0, 120]);
        const cards = vis.root.selectAll(".country-card").data(vis.store.countries, d => d).join(enter => {
            const c = enter.append("div").attr("class", "country-card").attr("role", "button").attr("tabindex", 0);
            c.append("p").attr("class", "cc-sentence");
            c.append("div").attr("class", "cc-bars");
            return c;
        }).on("click", (e, c) => { vis.dispatcher.call("focus", null, {country: c}); vis.onOpen?.(c); })
          .on("keydown", (e, c) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); vis.dispatcher.call("focus", null, {country: c}); vis.onOpen?.(c); } })
          .attr("aria-label", c => `${c}: open its country file`);
        cards.select(".cc-sentence").html(c => vis.sentence(c));
        cards.select(".cc-bars").html(c => CARD_INDS.map(k => {
            const y = vis.store.get(c, "18-29", k), o = vis.store.get(c, "50+", k);
            return `<div class="cc-bar"><span>${CARD_SHORT[k]}</span>
              <svg viewBox="0 0 150 12" aria-hidden="true"><rect class="cc-track" width="120" height="8" y="2" rx="2"/>
              ${y.value != null ? `<rect class="cc-young" width="${x(y.value)}" height="8" y="2" rx="2"/>` : ""}
              ${o.value != null ? `<line class="cc-old" x1="${x(o.value)}" x2="${x(o.value)}" y1="0" y2="12"/>` : ""}
              <text x="126" y="9.5">${y.value != null ? Math.round(y.value) + "%" : (y.status === "na" ? "n/a" : "–")}</text></svg></div>`;
        }).join(""));
        vis.highlight();
    }

    setFocus(state) { this.focus = state.country; this.highlight(); }

    highlight() { this.root.selectAll(".country-card").classed("is-focus", c => c === this.focus); }
}
