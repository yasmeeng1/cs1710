/*
 * crowd.js - "The average young person doesn't exist" (cast moment) and the zoom-out at the end.
 *
 * AverageCard: for the focus country, an ID card of the most common answer among 18-29s to seven questions
 * (data/modal_match.csv). "Check" reveals how many young people actually match all seven (weighted share);
 * "Break it up" dissolves the card into the CrowdVis below it.
 *
 * CrowdVis: one dot per 18-29 respondent the cast is drawn from (data/respondents.csv, split A), laid out in a
 * grid. The focus pair's two dots light up and are labelled with their invented names. Used twice: in the
 * cast moment and in "Better than their parents?" ("These were two of [n] young people in [country]").
 */
const MODAL_Q = {Q1005: "Work", Q104: "Thought about emigrating", Q301A: "Voted last election", Q421: "Breaking news from",
                 Q867A: "Life vs parents’", Q601_3: "Men better leaders", Q1016: "Household income"};

class CrowdVis {

    constructor(containerId, cast, opts = {}) {
        this.root = d3.select("#" + containerId).attr("class", "crowd");
        this.cast = cast;
        this.opts = opts;
        this.W = 640;
        this.reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        this.svg = this.root.append("svg").attr("viewBox", `0 0 ${this.W} 200`).attr("role", "img");
        this.dotsG = this.svg.append("g");
        this.labelG = this.svg.append("g");
        this.caption = this.root.append("p").attr("class", "crowd-caption").attr("aria-live", "polite");
        this.state = null;
    }

    people(country) { return this.cast.pool.get(country) ? [...(this.cast.pool.get(country).get("Woman") || []), ...(this.cast.pool.get(country).get("Man") || [])] : []; }

    // from: optional {x, y} point the dots fly out of (the card breaking up)
    draw(state, from = null) {
        let vis = this;
        vis.state = state;
        const list = vis.people(state.country).slice().sort((a, b) => d3.ascending(hashString(a.id), hashString(b.id)));
        const cols = 32, cell = vis.W / cols, rows = Math.ceil(list.length / cols);
        const H = rows * cell + 30;
        vis.svg.attr("viewBox", `0 0 ${vis.W} ${H}`)
            .attr("aria-label", `${list.length} dots, one per young respondent in ${state.country}; two are the pair in focus`);
        const pos = (d, i) => ({x: (i % cols + 0.5) * cell, y: Math.floor(i / cols) * cell + cell / 2 + 22});
        const lit = new Set([state.woman, state.man]);
        const dots = vis.dotsG.selectAll("circle").data(list, d => d.id).join(
            enter => enter.append("circle").attr("r", cell * 0.32)
                .attr("cx", (d, i) => from ? from.x : pos(d, i).x).attr("cy", (d, i) => from ? from.y : pos(d, i).y),
            update => update, exit => exit.remove());
        dots.attr("class", d => "crowd-dot" + (lit.has(d.id) ? " is-lit" : "") + (d.gender === "Woman" ? " is-w" : " is-m"))
            .on("mousemove", (e, d) => showTooltip(e, lit.has(d.id)
                ? `<b>${vis.cast.name(d)}</b> (name invented)<div>${d.gender}, 18–29, ${d.country}</div>`
                : `One young ${d.gender === "Woman" ? "woman" : "man"} in ${d.country}`))
            .on("mouseleave", hideTooltip);
        dots.transition().duration(vis.reduce ? 0 : 900).delay((d, i) => vis.reduce ? 0 : (i % 40) * 8)
            .attr("cx", (d, i) => pos(d, i).x).attr("cy", (d, i) => pos(d, i).y)
            .attr("r", d => lit.has(d.id) ? cell * 0.5 : cell * 0.32);
        dots.filter(d => lit.has(d.id)).raise();

        // name tags above the two lit dots
        const tags = list.map((d, i) => ({d, ...pos(d, i)})).filter(p => lit.has(p.d.id));
        vis.labelG.selectAll("g").data(tags, t => t.d.id).join(enter => {
            const g = enter.append("g").attr("class", "crowd-tag");
            g.append("line"); g.append("text");
            return g;
        }).each(function (t) {
            const g = d3.select(this);
            const tx = Math.max(40, Math.min(vis.W - 40, t.x));
            g.select("line").attr("x1", t.x).attr("x2", tx).attr("y1", t.y - cell * 0.5).attr("y2", 14);
            g.select("text").attr("x", tx).attr("y", 10).attr("text-anchor", "middle").text(vis.cast.name(t.d));
        }).attr("opacity", 0).transition().delay(vis.reduce ? 0 : 900).duration(vis.reduce ? 0 : 300).attr("opacity", 1);

        const [w, m] = [vis.cast.person(state.woman), vis.cast.person(state.man)];
        vis.caption.html(vis.opts.caption ? vis.opts.caption(state, list.length, w, m)
            : `<strong>${vis.cast.name(w)}</strong> and <strong>${vis.cast.name(m)}</strong> are two of these ${list.length} young people
               in ${state.country}. Every dot answered the same questions, and no two dots answered them all the same way.`);
    }

    setFocus(state) { this.draw(state); }
}

class AverageCard {

    constructor(ids, modal, crowd, dispatcher) {
        this.ids = ids;                 // {card, check, breakBtn, result}
        this.modal = new Map(modal.map(d => [d.country, d]));
        this.crowd = crowd;
        this.dispatcher = dispatcher;
        this.state = null;
        this.stage = 0;                 // 0 card, 1 revealed, 2 broken into the crowd
        this.card = d3.select("#" + ids.card);
        d3.select("#" + ids.check).on("click", () => { this.stage = Math.max(this.stage, 1); this.updateVis(); });
        d3.select("#" + ids.breakBtn).on("click", () => { this.stage = 2; this.updateVis(true); });
    }

    answers(country) {
        const row = this.modal.get(country);
        return row.modal_answers.split("; ").map(s => {
            const [q, a] = s.split("=");
            return {q, label: MODAL_Q[q] || q, a: a.replace("Income does not cover expenses", "Doesn’t cover expenses")
                .replace("Income covers expenses", "Covers expenses")};
        });
    }

    updateVis(breaking = false) {
        let vis = this;
        const c = vis.state.country, row = vis.modal.get(c);
        const list = vis.answers(c);
        vis.card.classed("is-broken", vis.stage === 2).html(`
            <div class="avg-top"><span>The average young person</span><span>${c}</span></div>
            <div class="avg-body">
              <div class="avg-face" aria-hidden="true">?</div>
              <dl>${list.map(d => `<dt>${d.label}</dt><dd>${d.a}</dd>`).join("")}</dl>
            </div>
            <p class="avg-foot">The most common answer of 18–29s in ${c} to each of ${row.questions} questions${row.questions < 7 ? " (Palestine was not asked about voting)" : ""}.</p>`);
        d3.select("#" + vis.ids.result).html(vis.stage >= 1
            ? `Only <strong class="big-num">${row.share.toFixed(1)}%</strong> of young people in ${c} give all ${row.questions} of these answers
               (weighted, n=${row.n}). The average young person is almost nobody. So instead of an average, meet two real ones.`
            : "");
        d3.select("#" + vis.ids.breakBtn).attr("hidden", vis.stage >= 1 ? null : true);
        d3.select("#" + vis.ids.check).attr("hidden", vis.stage >= 1 ? true : null);
        d3.select("#" + vis.ids.crowdWrap).classed("is-hidden", vis.stage < 2);
        if (vis.stage === 2) {
            const box = vis.card.node().getBoundingClientRect(), svgBox = vis.crowd.svg.node().getBoundingClientRect();
            const scale = vis.crowd.W / (svgBox.width || vis.crowd.W);
            const from = breaking && svgBox.width ? {x: (box.left + box.width / 2 - svgBox.left) * scale, y: 0} : null;
            vis.crowd.draw(vis.state, from);
        }
    }

    setFocus(state) {
        this.state = state;
        this.updateVis();
    }
}
