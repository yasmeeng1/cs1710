/*
 * CountryFile - opens beside the 8-bit map when a country is pressed.
 *
 * Four pressures young people (ages 18-29) report in Arab Barometer Wave IX (2025-26), each drawn as its own
 * small pixel-art scene. Every scene uses ten units (about one per 10% of young respondents), one short label
 * and one prominent percentage. The four measures stay separate: different questions, different denominators,
 * no combined score.
 *
 *   1. A pantry that empties     Q131_1 worried about not having enough food   (half-empty jars)
 *                                Q131_6 household ran out of food              (empty jars)
 *   2. A budget that won't balance  Q1016 income does not cover expenses (codes 3-4)   (ledger lines that don't balance)
 *   3. Two doors to a future     Q204_2 government doing badly at creating jobs (codes 3-4)   (planks boarding a door)
 *                                Q204A_10 dissatisfied with affordable housing (codes 3-4)
 *   4. Thought about it / preparing  Q104 ever thought about emigrating; Q104B_ALL preparing to emigrate,
 *                                asked only of those who said yes to Q104 (so its base is that group)
 *
 * Data: data/pressures_w9.csv (data-pipeline/pressures_w9.py; header-only until the pipeline is run on the
 * Wave IX respondent file) and data/country_summary.csv (which countries Wave IX covered; its Wave IX
 * youth_wants_leave is the same Q104 measure and is used for "thought about it" until pressures_w9.csv exists).
 * Nothing is filled in from another wave: missing values show as "not surveyed", "not asked", "too few
 * respondents" or "not generated yet".
 */
const CF_W9 = "IX (2025-26)";
const CF_WAVE_YEARS = {"VI-3 (2021)": "2021", "VII (2021-22)": "2021–22", "VIII (2023-24)": "2023–24", "IX (2025-26)": "2025–26"};
const CF_PX = 4;   // one art pixel = 4 SVG units

// ---------- tiny pixel renderer: grid of role keys -> SVG rects (one per horizontal run) ----------
class CfGrid {
    constructor(w, h) { this.w = w; this.h = h; this.g = Array.from({length: h}, () => new Array(w).fill(null)); }
    set(x, y, r) { if (x >= 0 && x < this.w && y >= 0 && y < this.h) this.g[y][x] = r; return this; }
    rect(x, y, w, h, r) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, r); return this; }
    sprite(x, y, rows, map) {
        rows.forEach((row, j) => [...row].forEach((ch, i) => { if (map[ch]) this.set(x + i, y + j, map[ch]); }));
        return this;
    }
    rects() {
        let s = "";
        this.g.forEach((row, y) => {
            for (let x = 0; x < row.length;) {
                const r = row[x];
                if (!r) { x++; continue; }
                let w = 1;
                while (x + w < row.length && row[x + w] === r) w++;
                s += `<rect class="cfp-${r}" x="${x * CF_PX}" y="${y * CF_PX}" width="${w * CF_PX}" height="${CF_PX}"/>`;
                x += w;
            }
        });
        return s;
    }
}
// one of the ten units: an "off" look and an "on" look, crossfaded by CSS
const cfUnit = (i, off, on) => `<g class="cf-unit" style="--i:${i}"><g class="cf-off">${off.rects()}</g><g class="cf-on">${on.rects()}</g></g>`;
const cfSvg = (w, h, inner, cls = "") => `<svg class="cf-art ${cls}" viewBox="0 0 ${w * CF_PX} ${h * CF_PX}" aria-hidden="true" shape-rendering="crispEdges">${inner}</svg>`;

// ---------- the four scenes ----------
const JAR = [".LLLL.", ".GGGG.", "G....G", "G....G", "G....G", "G....G", "G....G", ".GGGG."];
const SHELF_W = 37, SHELF_H = 21;       // two boards of five jars
function jarGrid(i, kind) {             // kind: full | half | empty
    const x = 2 + (i % 5) * 7, y = i < 5 ? 0 : 10;
    const g = new CfGrid(SHELF_W, SHELF_H);
    g.sprite(x, y, JAR, {L: "lid", G: kind === "full" ? "glass" : "glass-on"});
    if (kind === "full") g.rect(x + 1, y + 2, 4, 5, "food");
    if (kind === "half") g.rect(x + 1, y + 5, 4, 2, "on");
    return g;
}
function shelfSvg(kindOn) {
    const base = new CfGrid(SHELF_W, SHELF_H).rect(0, 8, SHELF_W, 1, "wood").rect(0, 9, SHELF_W, 1, "wood-dark")
        .rect(0, 18, SHELF_W, 2, "wood").rect(0, 20, SHELF_W, 1, "wood-dark");
    let units = "";
    for (let i = 0; i < 10; i++) units += cfUnit(i, jarGrid(i, "full"), jarGrid(i, kindOn));
    return cfSvg(SHELF_W, SHELF_H, base.rects() + units, "cf-shelf-art");
}

function ledgerSvg() {
    // ten ledger lines = ten young respondents; a line that doesn't balance is underlined with a minus at the end
    const W = 46, H = 45;
    const page = new CfGrid(W, H)
        .rect(0, 0, W, H, "paper").rect(0, 0, 3, H, "wood").rect(3, 0, 1, H, "wood-dark")
        .rect(W - 1, 0, 1, H, "rule").rect(0, H - 1, W, 1, "rule")
        .rect(33, 2, 1, H - 4, "margin");                        // the balance column
    const rnd = d3.randomLcg(0.37);
    let units = "";
    for (let i = 0; i < 10; i++) {
        const y = 2 + i * 4;
        page.rect(6, y + 1, 6 + Math.floor(rnd() * 16), 1, "ink");   // a handwritten entry
        const off = new CfGrid(W, H).rect(6, y + 3, 26, 1, "rule").rect(37, y + 1, 4, 1, "ink-soft");
        const on = new CfGrid(W, H).rect(6, y + 3, 26, 1, "on").rect(36, y + 1, 7, 2, "on");
        units += cfUnit(i, off, on);
    }
    return cfSvg(W, H, page.rects() + units, "cf-ledger-art");
}

function doorSvg(kind) {             // kind: jobs (briefcase plaque) | housing (roof)
    const W = 24, H = 46, top = 12;
    const g = new CfGrid(W, H);
    if (kind === "housing") {
        for (let i = 0; i < 9; i++) g.rect(11 - i - 1, 2 + i, 2 * i + 4, 1, i === 0 ? "wood-dark" : "roof");
        g.rect(1, 11, 22, 1, "wood-dark");
    } else {
        g.rect(6, 3, 12, 7, "wood").rect(7, 4, 10, 5, "paper");
        g.sprite(9, 5, [".XXXX.", "XXXXXX", "XXXXXX"], {X: "ink"});      // briefcase on the plaque
        g.rect(11, 10, 2, 2, "wood-dark");
    }
    g.rect(1, top, 22, 34, "wood-dark").rect(3, top + 2, 18, 32, "door");    // frame and door
    g.rect(17, top + 18, 2, 2, "lid");                                        // handle
    let units = "";
    for (let i = 0; i < 10; i++) {
        const y = top + 3 + i * 3;
        g.rect(3, y + 2, 18, 1, "door-line");
        const off = new CfGrid(W, H);
        const on = new CfGrid(W, H).rect(1, y, 22, 2, "on").set(3, y, "nail").set(20, y, "nail");
        units += cfUnit(i, off, on);
    }
    return cfSvg(W, H, g.rects() + units, "cf-door-art");
}

function ticketSvg() {
    const W = 100, H = 26, perf = 64;
    const g = new CfGrid(W, H).rect(0, 0, W, H, "paper").rect(0, 0, W, 1, "rule").rect(0, H - 1, W, 1, "rule");
    for (let y = 2; y < H - 2; y += 2) g.set(perf, y, "rule");                       // perforation
    [[0, 0], [W - 1, 0]].forEach(([x]) => { g.set(x, 0, null); g.set(x, H - 1, null); });
    g.set(perf - 1, 0, null).set(perf, 0, null).set(perf + 1, 0, null).set(perf - 1, H - 1, null).set(perf, H - 1, null).set(perf + 1, H - 1, null);
    // arrow from the first stage into the stub: the stub's base is the people who said yes
    g.rect(57, 13, 9, 1, "on").sprite(66, 11, ["X..", "XX.", "XXX", "XX.", "X.."], {X: "on"});
    const PERSON = [".XXX.", ".XXX.", "..X..", "XXXXX", ".XXX.", ".X.X.", ".X.X."];
    const CASE_OFF = [".XXX.", "XXXXX", "X...X", "XXXXX"], CASE_ON = [".XXX.", "XXXXX", "XXXXX", "XXXXX"];
    let units = "";
    for (let i = 0; i < 10; i++) {                                                 // stage 1: ten young people
        const x = 5 + (i % 5) * 10, y = i < 5 ? 3 : 14;
        units += cfUnit(i, new CfGrid(W, H).sprite(x, y, PERSON, {X: "ink-soft"}), new CfGrid(W, H).sprite(x, y, PERSON, {X: "on"}));
    }
    let units2 = "";
    for (let i = 0; i < 10; i++) {                                                 // stage 2: ten of those who said yes
        const x = 71 + (i % 5) * 6 - 1, y = i < 5 ? 6 : 15;
        units2 += cfUnit(i, new CfGrid(W, H).sprite(x, y, CASE_OFF, {X: "on-soft"}), new CfGrid(W, H).sprite(x, y, CASE_ON, {X: "on"}));
    }
    return cfSvg(W, H, g.rects() + `<g class="cf-stage cf-stage1">${units}</g><g class="cf-stage cf-stage2">${units2}</g>`, "cf-ticket-art");
}

class CountryFile {

    constructor(parentElement, data) {
        this.parentElement = parentElement;
        this.summary = data.summary;                 // country_summary.csv, all waves
        this.pressures = data.pressures || [];       // pressures_w9.csv
        this.generated = this.pressures.some(d => d.wave === CF_W9);
        this.country = null;
        this.initVis();
    }

    initVis() {
        let vis = this;
        const root = d3.select("#" + vis.parentElement).attr("aria-labelledby", "cf-title");
        root.selectAll("*").remove();

        const head = root.append("header").attr("class", "cf-head");
        head.append("p").attr("class", "cf-kicker").text("Country file");
        vis.titleEl = head.append("h2").attr("class", "cf-title").attr("id", "cf-title").attr("tabindex", -1);
        vis.badgeEl = head.append("p").attr("class", "cf-badge");
        vis.takeEl = head.append("p").attr("class", "cf-take");
        vis.live = root.append("p").attr("class", "sr-only").attr("role", "status");

        vis.grid = root.append("div").attr("class", "cf-scenes");
        const scene = (cls, title) => {
            const f = vis.grid.append("section").attr("class", "cf-scene " + cls).attr("aria-label", title);
            f.append("h3").attr("class", "cf-scene-title").text(title);
            return f;
        };
        const measure = (parent, key, label, sub) => {
            const m = parent.append("div").attr("class", "cf-measure").attr("data-measure", key);
            m.append("p").attr("class", "cf-pct");
            m.append("p").attr("class", "cf-label").text(label);
            if (sub) m.append("p").attr("class", "cf-base").text(sub);
            m.append("p").attr("class", "sr-only cf-sr");
            return m;
        };

        // 1. pantry: two shelves, two questions
        const pantry = scene("cf-pantry", "A pantry that empties");
        const cupboard = pantry.append("div").attr("class", "cf-cupboard");
        [["food_worry", "half", "Worried about not having enough food"],
         ["food_ranout", "empty", "Household ran out of food"]].forEach(([key, kind, label]) => {
            const row = cupboard.append("div").attr("class", "cf-shelf-row").attr("data-art", key);
            row.append("div").attr("class", "cf-art-wrap").html(shelfSvg(kind));
            measure(row, key, label);
        });

        // 2. ledger
        const budget = scene("cf-budget", "A budget that won’t balance");
        const lrow = budget.append("div").attr("class", "cf-row").attr("data-art", "budget");
        lrow.append("div").attr("class", "cf-art-wrap").html(ledgerSvg());
        measure(lrow, "budget", "Household income does not cover expenses");

        // 3. doors
        const doors = scene("cf-doors", "Two doors to a future");
        const drow = doors.append("div").attr("class", "cf-door-row");
        [["jobs", "Rate the government’s job creation bad", "One question…"],
         ["housing", "Dissatisfied with affordable housing", "…and a different one"]].forEach(([key, label, sub]) => {
            const d = drow.append("div").attr("class", "cf-door").attr("data-art", key);
            d.append("div").attr("class", "cf-art-wrap").html(doorSvg(key));
            measure(d, key, label, sub);
        });

        // 4. ticket
        const ticket = scene("cf-ticket", "Thought about it / preparing");
        const trow = ticket.append("div").attr("class", "cf-ticket-wrap").attr("data-art", "ticket");
        trow.append("div").attr("class", "cf-art-wrap").html(ticketSvg());
        const stubs = trow.append("div").attr("class", "cf-ticket-labels");
        measure(stubs, "thought", "Have thought about emigrating", "Of all young respondents");
        measure(stubs, "preparing", "Are preparing to emigrate", "Of those who have thought about it");

        vis.noteEl = root.append("p").attr("class", "cf-note");
        vis.srcEl = root.append("p").attr("class", "source cf-source");
    }

    // ---------- data ----------
    inW9(c) { return this.summary.some(d => d.wave === CF_W9 && d.country === c); }

    lastWave(c) {
        const order = Object.keys(CF_WAVE_YEARS);
        return this.summary.filter(d => d.country === c).map(d => d.wave).sort((a, b) => order.indexOf(b) - order.indexOf(a))[0];
    }

    // {share, n, state}: state = ok | not_surveyed | not_asked | too_few | pending
    value(c, key) {
        if (!this.inW9(c)) return {state: "not_surveyed"};
        const row = this.pressures.find(d => d.wave === CF_W9 && d.country === c && d.measure === key);
        if (row) return {share: row.share, n: row.n, state: row.status === "ok" && row.share != null ? "ok" : row.status};
        if (this.generated) return {state: "not_asked"};
        // pipeline not run yet: Q104 ("thought about it") already exists for Wave IX, same definition
        if (key === "thought") {
            const s = this.summary.find(d => d.wave === CF_W9 && d.country === c);
            if (s && s.youth_wants_leave != null) return {share: s.youth_wants_leave, state: "ok"};
        }
        return {state: "pending"};
    }

    setCountry(country) {
        this.country = country;
        this.updateVis();
    }

    // ---------- drawing ----------
    updateVis() {
        let vis = this;
        const c = vis.country;
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const vals = {};
        ["food_worry", "food_ranout", "budget", "jobs", "housing", "thought", "preparing"].forEach(k => vals[k] = vis.value(c, k));
        const surveyed = vis.inW9(c);

        vis.titleEl.text(c);
        vis.badgeEl.html(`<span>Arab Barometer Wave IX</span><span>2025–26</span><span>Ages 18–29</span>`);
        vis.takeEl.html(vis.takeaway(c, vals, surveyed));

        const STATE_TEXT = {
            not_surveyed: "Not surveyed in Wave IX",
            not_asked: "Not asked in Wave IX",
            too_few: "Too few young respondents",
            pending: "Wave IX figure not generated yet"
        };
        vis.root().selectAll(".cf-measure").each(function () {
            const el = d3.select(this), key = this.dataset.measure, v = vals[key];
            const ok = v.state === "ok";
            el.classed("is-missing", !ok);
            el.select(".cf-pct").text(ok ? Math.round(v.share) + "%" : STATE_TEXT[v.state])
                .attr("title", v.state === "too_few" && v.n ? `${v.n} valid answers, below the minimum of 50` : null);
            const label = el.select(".cf-label").text();
            el.select(".cf-sr").text(ok ? `${label}: ${Math.round(v.share)} percent, about ${Math.round(v.share / 10)} in 10.` : `${label}: ${STATE_TEXT[v.state]}.`);
        });

        // the units: k of 10 turn "on"
        const fill = (sel, v) => {
            const k = v.state === "ok" ? Math.round(v.share / 10) : 0;
            sel.classed("is-missing", v.state !== "ok").selectAll(".cf-unit")
                .classed("is-on", (d, i) => i < k)
                .style("transition-delay", (d, i) => reduce ? "0ms" : `${i * 45}ms`);
        };
        const art = key => vis.root().select(`[data-art="${key}"]`);
        ["food_worry", "food_ranout", "budget", "jobs", "housing"].forEach(k => fill(art(k), vals[k]));
        const t = art("ticket");
        t.classed("is-missing", vals.thought.state !== "ok" && vals.preparing.state !== "ok");
        fill(t.select(".cf-stage1"), vals.thought);
        fill(t.select(".cf-stage2"), vals.preparing);
        t.select(".cf-ticket-art").classed("stub-missing", vals.preparing.state !== "ok");

        vis.noteEl.html(surveyed
            ? `These are pressures young respondents report. The survey does not show that any of them caused someone to consider leaving.`
            : `${c} was not part of Wave IX (2025–26)${vis.lastWave(c) ? `; it was last surveyed in ${CF_WAVE_YEARS[vis.lastWave(c)]}` : ""}.
               Its results from earlier waves are in the story below.`);
        vis.srcEl.html(`Arab Barometer Wave IX (2025–26), respondents aged 18–29, weighted (WT). Each figure is a share of the young
            people who answered that question; don’t know, refused and not-applicable answers are excluded. Figures with fewer than
            50 answers are not shown. Q131_1, Q131_6, Q1016 (codes 3–4), Q204_2 (codes 3–4), Q204A_10 (codes 3–4), Q104; Q104B_ALL
            was asked only of those who said yes to Q104.${!vis.generated && surveyed
                ? ` <strong>Not generated yet:</strong> run the pipeline on the Wave IX respondent file to fill these in (see README).` : ""}`);

        vis.live.text(surveyed ? `${c}, Wave IX country file.` : `${c}: not surveyed in Wave IX.`);
    }

    root() { return d3.select("#" + this.parentElement); }

    // at most one short, data-led sentence
    takeaway(c, v, surveyed) {
        if (!surveyed) return `Not surveyed in Wave IX.`;
        const th = v.thought, pr = v.preparing;
        if (th.state === "ok" && pr.state === "ok")
            return `${Math.round(th.share)}% of young people here have thought about emigrating; ${Math.round(pr.share)}% of them say they are preparing to.`;
        if (th.state === "ok") return `${Math.round(th.share)}% of young people here have thought about emigrating.`;
        return "";
    }

    focusTitle() { this.titleEl.node().focus({preventScroll: true}); }
}
