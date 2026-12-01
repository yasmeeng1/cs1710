/*
 * HeatGridVis - "The same basics". Rows = the 8 countries, columns = seven everyday problems
 * (corruption, no crackdown, income does not cover expenses, food ran out, power cuts, water cuts, climate).
 * Cell shade = weighted share of the chosen age group (18-29 or 50+); the toggle swaps the age group so the
 * reader can see the grid barely changes. Not-asked cells are hatched with "not asked"; small groups "too few".
 * The focus country's row is outlined, and under the grid the focus pair's own answers sit in the same columns.
 * Click a row to set the focus country; click a column heading to rank the rows by it.
 * Data: data/indicators.csv via Store; data/respondents.csv via Cast (the pair strip)
 */
const BASICS = ["corruption_large", "no_crackdown", "cant_cover", "food_ran_out", "power_cuts", "water_cuts", "climate_critical"];
const BASICS_SHORT = {corruption_large: "Corruption is widespread", no_crackdown: "Gov’t does little about it",
    cant_cover: "Income doesn’t cover costs", food_ran_out: "Food ran out", power_cuts: "Power cuts daily/weekly",
    water_cuts: "Water cuts daily/weekly", climate_critical: "Climate change is critical"};

class HeatGridVis {

    constructor(ids, store, cast, dispatcher) {
        this.ids = ids;                 // {grid, toggle, pair, note}
        this.store = store;
        this.cast = cast;
        this.dispatcher = dispatcher;
        this.group = "18-29";
        this.sortCol = null;
        this.state = null;
        this.initVis();
    }

    initVis() {
        let vis = this;
        vis.root = d3.select("#" + vis.ids.grid).classed("heatgrid", true);
        vis.toggle = chipGroup(vis.ids.toggle, {
            options: [{key: "18-29", label: "Ages 18–29"}, {key: "50+", label: "Ages 50+"}],
            value: vis.group, onChange: g => { vis.group = g || "18-29"; vis.toggle.set(vis.group); vis.updateVis(); }
        });
        vis.table = vis.root.append("table").attr("class", "hg-table");
        const head = vis.table.append("thead").append("tr");
        head.append("th").attr("scope", "col").attr("class", "hg-corner").text("Share who say…");
        head.selectAll("th.hg-col").data(BASICS).join("th").attr("scope", "col").attr("class", "hg-col")
            .append("button").attr("type", "button").text(d => BASICS_SHORT[d])
            .attr("title", d => `${INDICATORS[d].q}: ${INDICATORS[d].text} Click to rank the countries by this column.`)
            .on("click", (e, d) => { vis.sortCol = vis.sortCol === d ? null : d; vis.updateVis(); });
        vis.body = vis.table.append("tbody");
        vis.pairBody = vis.table.append("tfoot");
        vis.updateVis();
    }

    updateVis() {
        let vis = this;
        const g = vis.group;
        let countries = vis.store.countries.slice();
        if (vis.sortCol) countries.sort((a, b) => d3.descending(vis.store.value(a, g, vis.sortCol) ?? -1, vis.store.value(b, g, vis.sortCol) ?? -1));
        vis.table.selectAll("th.hg-col").attr("aria-sort", d => d === vis.sortCol ? "descending" : null)
            .classed("is-sorted", d => d === vis.sortCol);

        const rows = vis.body.selectAll("tr").data(countries, d => d).join(enter => {
            const tr = enter.append("tr").attr("tabindex", 0)
                .on("click", (e, c) => vis.dispatcher.call("focus", null, {country: c}))
                .on("keydown", (e, c) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); vis.dispatcher.call("focus", null, {country: c}); } });
            tr.append("th").attr("scope", "row");
            return tr;
        }).order();
        rows.select("th").text(c => c);
        rows.classed("is-focus", c => vis.state && c === vis.state.country)
            .attr("aria-label", c => `${c}: make this the focus country`);
        rows.selectAll("td").data(c => BASICS.map(k => ({c, k, cell: vis.store.get(c, g, k)})))
            .join("td")
            .attr("class", d => "hg-cell " + (d.cell.status === "na" ? "is-na" : d.cell.value == null ? "is-few" : ""))
            .style("--v", d => d.cell.value == null ? 0 : (0.08 + 0.92 * d.cell.value / 100).toFixed(3))
            .classed("is-dark", d => d.cell.value != null && d.cell.value >= 55)
            .html(d => d.cell.value != null ? `<span>${Math.round(d.cell.value)}%</span>`
                : `<span class="hg-miss">${d.cell.status === "na" ? "not asked" : "too few"}</span>`)
            .on("mousemove", (e, d) => {
                const other = vis.store.get(d.c, g === "18-29" ? "50+" : "18-29", d.k);
                showTooltip(e, `<b>${d.c}</b><div class="tt-muted">${INDICATORS[d.k].label}</div>
                  <div class="tt-row"><span>Ages ${g}</span><span>${d.cell.value != null ? d.cell.value.toFixed(1) + "% (n=" + d.cell.n + ")" : missingText(d.cell, d.c)}</span></div>
                  <div class="tt-row"><span>Ages ${g === "18-29" ? "50+" : "18–29"}</span><span>${other.value != null ? other.value.toFixed(1) + "%" : missingText(other, d.c)}</span></div>`);
            })
            .on("mouseleave", hideTooltip);
        vis.drawPair();
        vis.writeNote();
    }

    drawPair() {
        let vis = this;
        vis.pairBody.html("");
        if (!vis.state) return;
        const people = [vis.cast.person(vis.state.woman), vis.cast.person(vis.state.man)];
        const tr = vis.pairBody.selectAll("tr").data(people).join("tr").attr("class", "hg-pair");
        tr.append("th").attr("scope", "row").html(r => `<span class="hg-face">${portraitSVG(r, {size: 20})}</span>${vis.cast.name(r)}`);
        tr.selectAll("td").data(r => BASICS.map(k => ({r, k, s: personState(r, k)}))).join("td")
            .attr("class", d => "hg-own pn-" + d.s)
            .attr("title", d => `${vis.cast.name(d.r)}: ${d.r[d.k] ?? "no answer"}`)
            .text(d => ({yes: "yes", no: "no", na: "not asked", none: "–"})[d.s]);
    }

    writeNote() {
        let vis = this;
        // how much do the two age groups differ, cell by cell?
        const diffs = [];
        vis.store.countries.forEach(c => BASICS.forEach(k => {
            const a = vis.store.value(c, "18-29", k), b = vis.store.value(c, "50+", k);
            if (a != null && b != null) diffs.push(Math.abs(a - b));
        }));
        const within10 = diffs.filter(d => d < 10).length;
        d3.select("#" + vis.ids.note).html(`Flip between the age groups: in <strong>${within10} of ${diffs.length}</strong> cells,
            18–29s and people 50 and older are within 10 points of each other (median difference
            ${Math.round(d3.median(diffs))} points). These are problems the whole household lives with.`);
    }

    setFocus(state) {
        this.state = state;
        this.updateVis();
    }
}
