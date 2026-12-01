/*
 * guess.js - two guess-then-reveal moments.
 *
 * GuessProblemVis (hook): the reader picks what they think young people in the focus country name as the
 * country's most important challenge (the Q2061A answer groups), then the flower for 18-29s is revealed
 * (PetalVis, fed with the 18-29 rows of data/top_problems.csv) with a sentence comparing the guess.
 *
 * GuessNormsVis (gender): Q630 asked people what share of their fellow citizens they THINK agree that
 * "men are better at political leadership". The reader makes the same guess for the focus country with a
 * slider; the reveal puts three marks on one line: the reader's guess, what respondents guessed (weighted mean
 * of the answer-band midpoints), and the actual share who agree (Q601_3). Then every country, guessed vs actual.
 * Data: data/top_problems.csv, data/gender_norms_perceived.csv
 */
class GuessProblemVis {

    constructor(ids, problems, petals, dispatcher) {
        this.ids = ids;                 // {choices, result, reveal}
        this.problems = problems;       // 18-29 rows of top_problems.csv
        this.petals = petals;
        this.dispatcher = dispatcher;
        this.country = null;
        this.pick = null;
        this.initVis();
    }

    initVis() {
        let vis = this;
        vis.choices = d3.select("#" + vis.ids.choices).selectAll("button").data(PROBLEMS.filter(p => p.key !== "Other"))
            .join("button").attr("type", "button").attr("class", "chip guess-chip")
            .html(p => `<span class="swatch" style="background:${p.color}"></span>${p.key}`)
            .on("click", (e, p) => { vis.pick = p.key; vis.reveal(); });
        vis.result = d3.select("#" + vis.ids.result);
        vis.revealBox = d3.select("#" + vis.ids.reveal);
    }

    reveal() {
        let vis = this;
        vis.choices.attr("aria-pressed", p => p.key === vis.pick);
        vis.revealBox.classed("is-hidden", false).attr("aria-hidden", null);
        const rows = vis.problems.filter(d => d.country === vis.country && d.share != null).sort((a, b) => b.share - a.share);
        const mine = rows.find(d => d.problem === vis.pick);
        const top = rows[0];
        const topIn = Array.from(d3.group(vis.problems.filter(d => d.share != null), d => d.country),
            ([c, r]) => d3.greatest(r, d => d.share).problem).filter(p => p === vis.pick).length;
        const n = new Set(vis.problems.map(d => d.country)).size;
        vis.result.html(mine && mine.problem === top.problem
            ? `Right. <strong>${top.share.toFixed(0)}%</strong> of 18–29s in ${vis.country} name ${top.problem.toLowerCase()} first.
               It is the top answer among young people in ${topIn} of ${n} countries.`
            : `You picked ${vis.pick.toLowerCase()}: ${mine ? `<strong>${Math.round(mine.share)}%</strong>` : "few"} of 18–29s in ${vis.country}
               name it. Their top answer is <strong>${top.problem.toLowerCase()}</strong> (${Math.round(top.share)}%).
               ${vis.pick} is the top answer for young people in ${topIn} of ${n} countries.`);
        vis.petals.setFocus({country: vis.country});
    }

    setFocus(state) {
        this.country = state.country;
        d3.select("#" + this.ids.country).text(state.country);
        if (this.pick) this.reveal();
    }
}

class GuessNormsVis {

    constructor(ids, data, dispatcher) {
        this.ids = ids;                 // {slider, value, button, line, all, text, country}
        this.data = data;
        this.dispatcher = dispatcher;
        this.country = null;
        this.guesses = new Map();       // the reader's guess per country
        this.initVis();
    }

    initVis() {
        let vis = this;
        vis.slider = d3.select("#" + vis.ids.slider).on("input", function () {
            d3.select("#" + vis.ids.value).text(this.value + "%");
        });
        d3.select("#" + vis.ids.button).on("click", () => {
            vis.guesses.set(vis.country, +vis.slider.property("value"));
            vis.updateVis();
        });
        const W = 560, H = 112;
        vis.W = W;
        vis.line = d3.select("#" + vis.ids.line).append("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("role", "img");
        vis.x = d3.scaleLinear().domain([0, 100]).range([20, W - 20]);
        vis.line.append("line").attr("class", "gn-axis").attr("x1", vis.x(0)).attr("x2", vis.x(100)).attr("y1", 52).attr("y2", 52);
        vis.line.selectAll(".gn-tick").data([0, 25, 50, 75, 100]).join("text").attr("class", "axis-text")
            .attr("x", d => vis.x(d)).attr("y", 106).attr("text-anchor", "middle").text(d => d + "%");
        vis.marks = vis.line.append("g");
        vis.all = d3.select("#" + vis.ids.all);
    }

    row(c, g = "all") { return this.data.find(d => d.country === c && d.group === g); }

    updateVis() {
        let vis = this;
        const c = vis.country, mine = vis.guesses.get(c), r = vis.row(c), ry = vis.row(c, "18-29");
        d3.select("#" + vis.ids.reveal).classed("is-hidden", mine == null);
        if (mine == null) { vis.marks.selectAll("*").remove(); return; }
        const marks = [
            {k: "you", label: "Your guess", v: mine},
            {k: "guess", label: `What people in ${c} guessed`, v: r.perceived},
            {k: "actual", label: "Actual share who agree", v: r.actual}
        ].filter(m => m.v != null);
        vis.line.attr("aria-label", marks.map(m => `${m.label}: ${Math.round(m.v)}%`).join("; "));
        const g = vis.marks.selectAll(".gn-mark").data(marks, d => d.k).join(enter => {
            const e = enter.append("g").attr("class", d => "gn-mark gn-" + d.k);
            e.append("line").attr("y1", 40).attr("y2", 64);
            e.append("circle").attr("cy", 52).attr("r", 8);
            e.append("text").attr("class", "gn-label").attr("text-anchor", "middle");
            return e;
        });
        g.transition().duration(window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 500)
            .attr("transform", d => `translate(${vis.x(d.v)},0)`);
        // each mark has its own label row (two above the line, one below) so close marks stay readable
        const rowY = {you: 14, guess: 31, actual: 84};
        g.select("line").attr("y1", d => d.k === "actual" ? 52 : rowY[d.k] + 4).attr("y2", d => d.k === "actual" ? 72 : 52);
        g.select("text").attr("y", d => rowY[d.k])
            .attr("text-anchor", d => vis.x(d.v) < 90 ? "start" : vis.x(d.v) > vis.W - 90 ? "end" : "middle")
            .text(d => `${d.label}: ${Math.round(d.v)}%`);

        const diff = r.perceived - r.actual;
        d3.select("#" + vis.ids.text).html(`In <strong>${c}</strong>, ${Math.round(r.actual)}% agree that men are better political
            leaders (${Math.round(ry.actual)}% of 18–29s). Asked to guess, people in ${c} said ${Math.round(r.perceived)}% on average:
            they <strong>${diff > 0 ? "over" : "under"}estimate</strong> it by ${Math.abs(Math.round(diff))} point${Math.abs(Math.round(diff)) === 1 ? "" : "s"}.
            ${Math.abs(mine - r.actual) <= 5 ? "Your guess was within 5 points." : `You were ${Math.abs(Math.round(mine - r.actual))} points ${mine > r.actual ? "over" : "under"}.`}`);
        vis.drawAll();
    }

    drawAll() {
        let vis = this;
        const rows = Array.from(new Set(vis.data.map(d => d.country))).map(c => vis.row(c)).sort((a, b) => b.actual - a.actual);
        const W = 560, rowH = 24, m = {left: 92, right: 20, top: 6};
        const x = d3.scaleLinear().domain([30, 90]).range([m.left, W - m.right]);
        vis.all.selectAll("*").remove();
        const svg = vis.all.append("svg").attr("viewBox", `0 0 ${W} ${rows.length * rowH + 30}`)
            .attr("role", "img").attr("aria-label", "Every country: guessed share vs actual share who agree men are better leaders");
        svg.append("g").attr("class", "axis").attr("transform", `translate(0,${rows.length * rowH + m.top})`)
            .call(d3.axisBottom(x).ticks(6).tickFormat(d => d + "%").tickSizeOuter(0));
        const g = svg.selectAll(".gn-row").data(rows).join("g").attr("class", "gn-row")
            .classed("is-focus", d => d.country === vis.country)
            .attr("transform", (d, i) => `translate(0,${i * rowH + m.top})`)
            .on("click", (e, d) => vis.dispatcher.call("focus", null, {country: d.country}))
            .on("mousemove", (e, d) => showTooltip(e, `<b>${d.country}</b>
                <div class="tt-row"><span>Guessed</span><span>${d.perceived.toFixed(1)}% (n=${d.perceived_n})</span></div>
                <div class="tt-row"><span>Actually agree</span><span>${d.actual.toFixed(1)}% (n=${d.actual_n})</span></div>`))
            .on("mouseleave", hideTooltip);
        g.append("rect").attr("class", "row-bg").attr("width", W).attr("height", rowH - 2).classed("is-focus", d => d.country === vis.country);
        g.append("text").attr("class", "row-label").attr("x", m.left - 10).attr("y", rowH / 2).attr("dy", "0.35em").attr("text-anchor", "end").text(d => d.country);
        g.append("line").attr("class", "stem").attr("x1", d => x(d.perceived)).attr("x2", d => x(d.actual)).attr("y1", rowH / 2).attr("y2", rowH / 2);
        g.append("circle").attr("class", "gn-dot-guess").attr("cx", d => x(d.perceived)).attr("cy", rowH / 2).attr("r", 5);
        g.append("circle").attr("class", "gn-dot-actual").attr("cx", d => x(d.actual)).attr("cy", rowH / 2).attr("r", 5);
    }

    setFocus(state) {
        this.country = state.country;
        d3.selectAll("." + this.ids.country).text(state.country);
        this.updateVis();
    }
}
