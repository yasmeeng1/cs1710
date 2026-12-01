/*
 * ActionVis - "What you can do".
 *
 * Scorecard (default view): rows = one finding per chapter, columns = the 8 countries.
 *   cell colour = share of 18-29s affected; small mark = gap vs people 50+ (▲ young more affected, ▼ less).
 *   Click a country heading to rank the findings by that country. Click a cell to open its action card.
 *   Audience chips dim the rows that audience cannot act on.
 * One-country view: x = youth-minus-50+ gap, y = youth share, one dot per finding; the other countries are
 *   faint ghost dots. Top right = "act here first" (affects many young people, and more of them than their parents).
 * Action card: a live "what the data says" sentence + a "what you can do" step (the team's suggestion; the survey
 *   did not test it).
 * Closing: the focus pair; rows where their own answer marks them as affected light up.
 * Data: data/indicators.csv via Store, what_works summary, the cast. No outside numbers.
 */
const AC_FINDINGS = [
    {ch: "hook", ind: "news_social", label: "Get the news mainly from social media"},
    {ch: "basics", ind: "cant_cover", label: "Household income doesn’t cover costs"},
    {ch: "jobs", ind: "unemployed", label: "Unemployed"},
    {ch: "voice", ind: "voted", flip: true, label: "Did not vote in the last election"},
    {ch: "gender", ind: "men_better_leaders", label: "Agree men are better political leaders"},
    {ch: "exit", ind: "thought_emigrating", label: "Have thought about emigrating"},
    {ch: "future", ind: "life_worse_parents", label: "Life is worse than their parents’"}
];
const AC_AUD = [
    {key: "policy", label: "Policymakers"},
    {key: "work", label: "Employers & universities"},
    {key: "media", label: "Journalists, teachers & researchers"},
    {key: "you", label: "Families & young people"}
];
// one action per chapter per audience; null = this audience can't act on it directly (row dims)
const AC_AUDIENCES = {
    hook: {
        policy: null,
        work: null,
        media: "Report the region from inside it: quote young people’s own answers next to the headline, and name the survey and the group size.",
        you: "Ask where a story about the region comes from before sharing it, and follow at least one source from inside the country."
    },
    basics: {
        policy: "Publish outage, food-insecurity and household-income numbers every year, by region, and set targets for the worst-hit areas.",
        work: null,
        media: "Treat power cuts, food and corruption as everyone’s story, not a youth story: the gap between generations is small here.",
        you: null
    },
    jobs: {
        policy: "Make public hiring rules and results public, so a job does not depend on who you know.",
        work: "Post every vacancy openly with clear criteria, and offer paid internships and first jobs to 18–29s.",
        media: "Report youth unemployment next to the share who think wasta is needed to get a job.",
        you: "Share open vacancies and apprenticeship routes widely, so first jobs reach people without connections."
    },
    voice: {
        policy: "Open channels young people already use (online consultation, petitions with a reply) and report what changed.",
        work: "Give students and young staff a real say: elected representatives, published answers to their proposals.",
        media: "Ask young people which ways of being heard they think work, and report the answers, not only turnout.",
        you: "Register, vote, and bring one friend: the gap with older voters is largest at the ballot box."
    },
    gender: {
        policy: "Back equal access to leadership and work with rules, not only campaigns, and publish who gets appointed.",
        work: "Publish gender shares at every level, from hiring to leadership, and set targets.",
        media: "Show how far apart young women and young men are, not just the average for ‘youth’.",
        you: "Talk about it at home: young women and young men in the same country often answer very differently."
    },
    exit: {
        policy: "Track the wish to leave alongside jobs and voice each survey round, and read a rise as a signal to investigate.",
        work: "Plan retention early: clear promotion paths and projects that use the skills you trained.",
        media: "Write ‘have thought about leaving’, not ‘will leave’; the survey measures thinking, not plans.",
        you: "Thinking about leaving is common. Talk about it openly, and get trustworthy information before any irregular route."
    },
    future: {
        policy: "Measure whether young people feel better off than their parents, and report it as an outcome next to growth.",
        work: "Show young staff and students a path that is better than the one their parents had: pay, progression, stability.",
        media: "Report where young people are optimistic, not only where they are not.",
        you: "Ask your parents how their lives compared with their parents’, and compare answers."
    }
};
const AC_EVIDENCE = [
    {level: "Strong", text: x => `Age gaps in jobs and voting: young people are more often unemployed in ${x.unempUp} of ${x.unempN} countries and less likely to have voted in ${x.voteDown} of ${x.voteN} countries.`},
    {level: "Strong", text: x => `The gender split among the young: young women reject “men are better leaders” more than young men in ${x.genderUp} of ${x.genderN} countries.`},
    {level: "Strong", text: x => `The basics are shared by all ages: in ${x.basicsSame} of ${x.basicsN} heat-grid cells, 18–29s and people 50+ are within 10 points.`},
    {level: "Moderate", text: () => `Correlations (for example between countries’ unemployment and the wish to leave) describe patterns across only 8 countries. They do not show causes.`}
];
const AC_LIMITS = [
    "Opinions, not behaviour: the survey asks whether people have thought about emigrating, not whether they left.",
    "A single snapshot: Wave VIII (2023–24) only, so it cannot show change over time.",
    "No causes: the survey shows who answers what, not why.",
    "Eight countries: Iraq, Jordan, Kuwait, Lebanon, Mauritania, Morocco, Palestine and Tunisia. It is not the whole Arab world.",
    "Split samples: some questions (wasta, what works, democracy, a man’s final say) were asked of half the sample, so their groups are smaller."
];

class ActionVis {

    constructor(ids, store, cast, extras, dispatcher) {
        this.ids = ids;                 // {audience, view, grid, scatter, card, evidence, limits, pair, recap}
        this.store = store;
        this.cast = cast;
        this.extras = extras;           // {whatWorks: WhatWorksVis}
        this.dispatcher = dispatcher;
        this.audience = null;
        this.view = "grid";
        this.sortBy = null;
        this.cell = null;
        this.state = null;
        this.countries = store.countries;
        this.initVis();
    }

    // share of 18-29 (or 50+) affected; "did not vote" is 100 - voted
    affected(f, c, g) {
        const cell = this.store.get(c, g, f.ind);
        return cell.value == null ? cell : {...cell, value: f.flip ? 100 - cell.value : cell.value};
    }

    initVis() {
        let vis = this;
        vis.audCtl = chipGroup(vis.ids.audience, {
            options: AC_AUD, allowNone: true, value: null,
            onChange: k => { vis.audience = k; vis.updateVis(); }
        });
        vis.viewCtl = chipGroup(vis.ids.view, {
            options: [{key: "grid", label: "All countries"}, {key: "one", label: "One country"}], value: "grid",
            onChange: k => { vis.view = k || "grid"; vis.viewCtl.set(vis.view); vis.updateVis(); }
        });
        vis.color = v => `color-mix(in srgb, var(--young) ${Math.round(8 + v * 0.92)}%, var(--surface))`;
        vis.writeEvidence();
        d3.select("#" + vis.ids.limits).selectAll("li").data(AC_LIMITS).join("li").text(d => d);
    }

    writeEvidence() {
        let vis = this, s = vis.store;
        const cmp = (ind, a, b, dir) => {
            const ok = vis.countries.filter(c => s.value(c, a, ind) != null && s.value(c, b, ind) != null);
            return [ok.filter(c => dir * (s.value(c, a, ind) - s.value(c, b, ind)) > 0).length, ok.length];
        };
        const [unempUp, unempN] = cmp("unemployed", "18-29", "50+", 1);
        const [voteDown, voteN] = cmp("voted", "18-29", "50+", -1);
        const [genderUp, genderN] = cmp("men_better_leaders", "18-29 F", "18-29 M", -1);
        let basicsSame = 0, basicsN = 0;
        BASICS.forEach(k => vis.countries.forEach(c => {
            const a = s.value(c, "18-29", k), b = s.value(c, "50+", k);
            if (a != null && b != null) { basicsN++; if (Math.abs(a - b) < 10) basicsSame++; }
        }));
        const x = {unempUp, unempN, voteDown, voteN, genderUp, genderN, basicsSame, basicsN};
        d3.select("#" + vis.ids.evidence).selectAll("li").data(AC_EVIDENCE).join("li")
            .html(d => `<span class="ev-level ev-${d.level.toLowerCase()}">${d.level}</span> ${d.text(x)}`);
    }

    canAct(f) { return !this.audience || AC_AUDIENCES[f.ch][this.audience] != null; }

    updateVis() {
        let vis = this;
        d3.select("#" + vis.ids.grid).attr("hidden", vis.view === "grid" ? null : true);
        d3.select("#" + vis.ids.scatter).attr("hidden", vis.view === "one" ? null : true);
        if (vis.view === "grid") vis.drawGrid(); else vis.drawScatter();
        vis.drawCard();
        vis.drawPair();
        vis.drawRecap();
    }

    drawGrid() {
        let vis = this;
        const root = d3.select("#" + vis.ids.grid);
        const rows = AC_FINDINGS.slice();
        if (vis.sortBy) rows.sort((a, b) => d3.descending(vis.affected(a, vis.sortBy, "18-29").value ?? -1, vis.affected(b, vis.sortBy, "18-29").value ?? -1));
        const own = vis.ownAffected();
        root.html("");
        const table = root.append("table").attr("class", "sc-table");
        const head = table.append("thead").append("tr");
        head.append("th").attr("class", "sc-corner").html("Finding <span>(share of 18–29s)</span>");
        head.selectAll("th.sc-c").data(vis.countries).join("th").attr("class", "sc-c").attr("scope", "col")
            .classed("is-focus", c => vis.state && c === vis.state.country)
            .attr("aria-sort", c => c === vis.sortBy ? "descending" : null)
            .append("button").attr("type", "button").text(c => c)
            .attr("title", c => `Rank the findings by ${c}`)
            .on("click", (e, c) => { vis.sortBy = vis.sortBy === c ? null : c; vis.drawGrid(); });
        const tr = table.append("tbody").selectAll("tr").data(rows).join("tr")
            .classed("is-dim", f => !vis.canAct(f))
            .classed("is-own", f => own.has(f.ind));
        tr.append("th").attr("scope", "row").html(f => `<a href="#${f.ch}">${CHAPTER_NAMES[f.ch]}</a><span>${f.label}</span>`);
        tr.selectAll("td").data(f => vis.countries.map(c => ({f, c, y: vis.affected(f, c, "18-29"), o: vis.affected(f, c, "50+")})))
            .join("td").append("button").attr("type", "button")
            .attr("class", d => "sc-cell" + (d.y.value == null ? " is-missing" : "") + (d.y.value >= 55 ? " is-dark" : "")
                + (vis.cell && vis.cell.f === d.f && vis.cell.c === d.c ? " is-open" : ""))
            .style("background", d => d.y.value == null ? null : vis.color(d.y.value))
            .attr("aria-label", d => `${d.c}, ${d.f.label}: ${d.y.value == null ? missingText(d.y, d.c) : Math.round(d.y.value) + "% of 18–29s"}${vis.gapText(d)}. Open the action card.`)
            .html(d => d.y.value == null ? `<span class="sc-miss">${d.y.status === "na" ? "not asked" : "too few"}</span>`
                : `<b>${Math.round(d.y.value)}</b>${vis.gapMark(d)}`)
            .on("click", (e, d) => { vis.cell = {f: d.f, c: d.c}; vis.dispatcher.call("focus", null, {country: d.c}); vis.drawCard(true); vis.drawGrid(); })
            .on("mousemove", (e, d) => showTooltip(e, `<b>${d.c}</b><div class="tt-muted">${d.f.label}</div>
                <div class="tt-row"><span>Ages 18–29</span><span>${d.y.value == null ? missingText(d.y, d.c) : d.y.value.toFixed(1) + "%"}</span></div>
                <div class="tt-row"><span>Ages 50+</span><span>${d.o.value == null ? missingText(d.o, d.c) : d.o.value.toFixed(1) + "%"}</span></div>`))
            .on("mouseleave", hideTooltip);
        root.append("p").attr("class", "note sc-key").html(`Darker = more 18–29s affected. <b>▲</b> young people more affected than people 50+
            (by 5+ points), <b>▼</b> less affected, no mark = within 5 points. ${vis.audience ? "Faded rows: this audience can’t act on them directly." : ""}`);
    }

    gapMark(d) {
        if (d.o.value == null) return "";
        const g = d.y.value - d.o.value;
        return Math.abs(g) < 5 ? "" : `<i class="sc-gap ${g > 0 ? "up" : "down"}">${g > 0 ? "▲" : "▼"}</i>`;
    }
    gapText(d) {
        if (d.y.value == null || d.o.value == null) return "";
        const g = Math.round(d.y.value - d.o.value);
        return `, ${Math.abs(g)} points ${g >= 0 ? "more" : "fewer"} than people 50+`;
    }

    drawScatter() {
        let vis = this;
        const c = vis.state.country;
        const W = 620, H = 380, m = {top: 20, right: 24, bottom: 42, left: 48};
        const pts = [];
        AC_FINDINGS.forEach(f => vis.countries.forEach(k => {
            const y = vis.affected(f, k, "18-29"), o = vis.affected(f, k, "50+");
            if (y.value != null && o.value != null) pts.push({f, k, y: y.value, gap: y.value - o.value});
        }));
        const x = d3.scaleLinear().domain(d3.extent([...pts.map(p => p.gap), -10, 10])).nice().range([m.left, W - m.right]);
        const y = d3.scaleLinear().domain([0, 100]).range([H - m.bottom, m.top]);
        const root = d3.select("#" + vis.ids.scatter).html("");
        root.append("p").attr("class", "note").html(`<strong>${c}</strong>: one dot per finding. Faint dots: the same findings in the other countries.`);
        const svg = root.append("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("role", "img")
            .attr("aria-label", `Scatter for ${c}: share of 18–29s affected against the gap with people 50+, one dot per finding`);
        svg.append("rect").attr("class", "sc-hot").attr("x", x(0)).attr("y", y(100)).attr("width", W - m.right - x(0)).attr("height", y(50) - y(100));
        svg.append("text").attr("class", "sc-hot-label").attr("x", W - m.right - 6).attr("y", m.top + 14).attr("text-anchor", "end").text("act here first");
        svg.append("g").attr("class", "axis").attr("transform", `translate(0,${H - m.bottom})`).call(d3.axisBottom(x).ticks(6).tickFormat(d => (d > 0 ? "+" : "") + d));
        svg.append("g").attr("class", "axis").attr("transform", `translate(${m.left},0)`).call(d3.axisLeft(y).ticks(5).tickFormat(d => d + "%"));
        svg.append("line").attr("class", "sc-zero").attr("x1", x(0)).attr("x2", x(0)).attr("y1", m.top).attr("y2", H - m.bottom);
        svg.append("text").attr("class", "axis-text").attr("x", (m.left + W - m.right) / 2).attr("y", H - 6).attr("text-anchor", "middle")
            .text("← young less affected · gap vs people 50+ (points) · young more affected →");
        svg.append("text").attr("class", "axis-text").attr("transform", `translate(12,${(H - m.bottom + m.top) / 2}) rotate(-90)`).attr("text-anchor", "middle").text("share of 18–29s affected");
        svg.selectAll(".sc-ghost").data(pts.filter(p => p.k !== c)).join("circle").attr("class", "sc-ghost")
            .attr("cx", p => x(p.gap)).attr("cy", p => y(p.y)).attr("r", 4);
        const mine = pts.filter(p => p.k === c);
        const g = svg.selectAll(".sc-pt").data(mine).join("g").attr("class", "sc-pt").classed("is-dim", p => !vis.canAct(p.f))
            .attr("transform", p => `translate(${x(p.gap)},${y(p.y)})`).attr("tabindex", 0).attr("role", "button")
            .attr("aria-label", p => `${p.f.label}: ${Math.round(p.y)}% of 18–29s, ${Math.round(p.gap)} points vs 50+. Open the action card.`)
            .on("click", (e, p) => { vis.cell = {f: p.f, c}; vis.drawCard(true); })
            .on("keydown", (e, p) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); vis.cell = {f: p.f, c}; vis.drawCard(true); } });
        g.append("circle").attr("r", 7);
        g.append("text").attr("x", p => x(p.gap) > W - 170 ? -11 : 11).attr("text-anchor", p => x(p.gap) > W - 170 ? "end" : "start")
            .attr("dy", "0.35em").text(p => CHAPTER_NAMES[p.f.ch]);
        const missing = AC_FINDINGS.filter(f => !mine.some(p => p.f === f));
        if (missing.length) root.append("p").attr("class", "note").text(`Not shown for ${c}: ${missing.map(f => `${f.label.toLowerCase()} (${missingText(vis.store.get(c, "18-29", f.ind).status === "na" ? {status: "na"} : vis.store.get(c, "50+", f.ind), c)})`).join("; ")}.`);
    }

    drawCard(scroll = false) {
        let vis = this;
        const box = d3.select("#" + vis.ids.card);
        if (!vis.cell) { box.html(`<p class="note">Click a cell (or a dot in the one-country view) to open its action card.</p>`); return; }
        const {f, c} = vis.cell;
        const y = vis.affected(f, c, "18-29"), o = vis.affected(f, c, "50+");
        const says = y.value == null ? `In ${c}, this was ${missingText(y, c)}.`
            : `${f.label}: <strong>${Math.round(y.value)}%</strong> of 18–29s in ${c}${o.value != null
                ? `, against ${Math.round(o.value)}% of people 50 and older` : ""}. ${vis.rankText(f, c)}`;
        const auds = vis.audience ? AC_AUD.filter(a => a.key === vis.audience) : AC_AUD;
        box.html(`<div class="ac-card">
            <p class="ac-kicker">${CHAPTER_NAMES[f.ch]} · ${c}</p>
            <h3>${f.label}</h3>
            <p class="ac-says"><span class="ac-tag">What the data says</span> ${says}</p>
            ${auds.map(a => `<p class="ac-step"><span class="ac-tag ac-tag-team">What you can do · ${a.label} · team suggestion</span>
                ${AC_AUDIENCES[f.ch][a.key] || "<em>Not something this audience can act on directly.</em>"}</p>`).join("")}
          </div>`);
        if (scroll) box.node().scrollIntoView({block: "nearest", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"});
    }

    rankText(f, c) {
        const vals = this.countries.map(k => ({k, v: this.affected(f, k, "18-29").value})).filter(d => d.v != null).sort((a, b) => b.v - a.v);
        const i = vals.findIndex(d => d.k === c);
        return i < 0 ? "" : `That ranks ${i + 1} of ${vals.length} countries.`;
    }

    // findings where the focus pair's own answer marks them as affected
    ownAffected() {
        const set = new Set();
        if (!this.state) return set;
        [this.cast.person(this.state.woman), this.cast.person(this.state.man)].forEach(r => AC_FINDINGS.forEach(f => {
            const s = personState(r, f.ind);
            if ((f.flip && s === "no") || (!f.flip && s === "yes")) set.add(f.ind);
        }));
        return set;
    }

    drawPair() {
        let vis = this;
        if (!vis.state) return;
        const people = [vis.cast.person(vis.state.woman), vis.cast.person(vis.state.man)];
        const affected = r => AC_FINDINGS.filter(f => {
            const s = personState(r, f.ind);
            return (f.flip && s === "no") || (!f.flip && s === "yes");
        });
        d3.select("#" + vis.ids.pair).html(`<p class="ac-pair-q">Which of these would have changed something for her? For him?</p>
            <div class="ac-pair">${people.map(r => `<div class="ac-person"><div class="pn-face">${portraitSVG(r, {size: 56})}</div>
              <div><p class="pn-name"><strong>${vis.cast.name(r)}</strong>, ${r.country}</p>
              <ul>${affected(r).map(f => `<li>${f.label}</li>`).join("") || "<li>None of these seven, by their own answers</li>"}</ul></div></div>`).join("")}</div>
            <p class="note">Their rows are outlined in the scorecard above.</p>`);
    }

    drawRecap() {
        let vis = this;
        if (!vis.state) return;
        const c = vis.state.country, s = vis.extras.whatWorks.summary(c);
        const people = [vis.cast.person(vis.state.woman), vis.cast.person(vis.state.man)];
        const own = people.map(r => `${vis.cast.name(r)}: “${wwLabel(r.what_works || "no answer")}”`).join(" · ");
        d3.select("#" + vis.ids.recap).html(s && s.top
            ? `First, their view. Asked what works best to influence the government, young people in <strong>${c}</strong> most often said
               <strong>${wwLabel(s.top.label).toLowerCase()}</strong> (${Math.round(s.top.young)}%)${s.nothing ? `; ${Math.round(s.nothing.young)}% said nothing works` : ""}.
               <span class="ac-own">${own}</span>`
            : "");
    }

    setFocus(state) {
        this.state = state;
        if (this.cell) this.cell.c = state.country;
        this.updateVis();
    }
}
