/*
 * scene.js - the one visual grammar every chapter scene uses (V6).
 *
 * A side-on 8-bit street with one fixed slot per country, always in the same order, west to east. This prototype uses
 * Arab Barometer Wave VIII (2023-24): Mauritania, Morocco, Tunisia, Palestine, Jordan, Lebanon, Iraq, Kuwait.
 * In every slot, two rows of 10 tiny figures: 18-29 in front, 50+ behind ("Show 50+" fades the back row in).
 * 10 figures = 100 people in that group; the share is shown by how many figures ACT (light up and raise an arm),
 * rounded to whole figures, ALWAYS with the exact % printed above in a speech bubble.
 * Missing data has its own look: "not asked in [country]" = a shuttered slot; fewer than 50 respondents = a dim
 * slot reading "too few respondents". Never a zero.
 * One primary action per scene (a big pixel button, also Enter / Space while the scene is on screen) makes the
 * comparison happen. The focus pair (one young woman, one young man) walk to their country's slot and show their own
 * answer in a speech bubble. Clicking a slot changes the focus country everywhere (shared dispatcher).
 * Each scene has a time of day (sky gradient + warm light pools only), an Arabic sign with English beside it
 * (Arabic is decorative: aria-hidden), and a "Show the numbers" table.
 * Decor never carries a statistic; every number here comes from data/indicators.csv through Store.
 * Hooks used by the chapter scenes: prop(measure) -> a small pixel prop (rows of role letters) drawn over every figure
 * that acts; tag(country, measure) -> an extra labelled line under a slot's bubble (e.g. "no electricity at all");
 * decor(i, country) -> set dressing per slot; acting slots get the class .is-hit (e.g. their lantern goes dark).
 *
 *   new Scene(rootId, {store, cast, dispatcher, time, sign: {ar, en}, measures: [{key, label}], measure,
 *                      front: "18-29", back: "50+", backLabel, actionLabel, actionDone, pairLabel(r, key),
 *                      decor(slotIndex, country) -> rects in grid cells (optional), caption(key, rows) -> html})
 */
const SLOTS = ["Mauritania", "Morocco", "Tunisia", "Palestine", "Jordan", "Lebanon", "Iraq", "Kuwait"];
const SCENE_TIMES = {
    "4pm":    {label: "4 pm",      sky: ["#f2d9b5", "#f6e2c4", "#f9ebd5", "#fbf1e2"], pool: "#ffe3a8", poolA: .18, ink: "#2a1a1c"},
    "5pm":    {label: "5 pm",      sky: ["#efc9a0", "#f3d4ae", "#f6dfc0", "#f9e9d3"], pool: "#ffd590", poolA: .22, ink: "#2a1a1c"},
    "530pm":  {label: "5:30 pm",   sky: ["#e7b48d", "#edc29c", "#f2d1af", "#f6dfc4"], pool: "#ffc978", poolA: .26, ink: "#2a1a1c"},
    "6pm":    {label: "6 pm",      sky: ["#c98a7a", "#dba088", "#e8b898", "#f0caa8"], pool: "#ffbe6a", poolA: .3, ink: "#2a1a1c"},
    "630pm":  {label: "6:30 pm",   sky: ["#8c5f78", "#ad7184", "#cd8a8c", "#e3a594"], pool: "#ffb35c", poolA: .34, ink: "#fbf1e2"},
    "sunset": {label: "Sunset",    sky: ["#3f3157", "#6f4a6e", "#b0647a", "#e58f6f"], pool: "#ffa64d", poolA: .4, ink: "#fbf1e2"}
};
const SC_SLOT_W = 46, SC_W = SLOTS.length * SC_SLOT_W + 8, SC_H = 132;
const SC_FIG_S = 1.5;                                 // crowd sprites at 1.5x: 6 x 13.5 cells, with gaps between them
const SC_LINES = {back: [85, 91], front: [98, 104]};  // baselines of the two lines of five in each group
const SC_FRONT_BASE = 104, SC_PAIR_BASE = 128;
// which figures act first: a fixed, scattered order so lit figures never bunch up on one side
const SC_ORDER = [3, 7, 0, 5, 9, 1, 6, 2, 8, 4];
// tiny crowd sprite, 4 x 9 cells; roles: H head, S face, A top, D legs, K shoes, R raised arm (act only)
const MINI_IDLE = [".HH.", ".SS.", ".SS.", "AAAA", "AAAA", "AAAA", ".DD.", ".DD.", ".K.K"];
const MINI_ACT  = [".HHR", ".SSR", ".SSA", "AAAA", "AAAA", "AAAA", ".DD.", ".DD.", ".K.K"];
const MINI_TOPS = ["#7d8f9c", "#a0644f", "#6b8a6a", "#8a6a8c", "#c9a24a", "#5f7a8c", "#9c6b7d", "#4f7b8c", "#d8d0c0", "#6b6b6b"];
const MINI_HEADS = ["#2a1f1a", "#3b2a20", "#24212a", "#4a3526", "#1c1815", "#5b5661", "#2f3b5a"];
const MINI_SKIN = ["#e8c4a0", "#d9a77f", "#c68b62", "#a8714c", "#8a5a3c"];

function miniRects(rows, pal) {
    return gridToRects(rows.map(r => r.split("").map(ch => ch === "." ? null : pal[ch])), c => c === "ACT" ? `class="sc-lit"` : `fill="${c}"`);
}

class Scene {

    constructor(rootId, o) {
        this.root = d3.select("#" + rootId).classed("scene", true);
        this.o = o;
        this.store = o.store; this.cast = o.cast; this.dispatcher = o.dispatcher;
        this.measure = o.measure || o.measures[0].key;
        this.showBack = false;
        this.acted = false;
        this.state = null;
        this.reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        this.initVis();
    }

    // ---------- layout ----------
    initVis() {
        let vis = this;
        const o = vis.o, t = SCENE_TIMES[o.time];
        vis.root.style("--sc-pool", t.pool).style("--sc-ink", t.ink);

        // header: sign + time + controls
        const head = vis.root.append("div").attr("class", "sc-head");
        head.append("div").attr("class", "sc-sign").html(`<span class="sc-sign-ar" lang="ar" dir="rtl" aria-hidden="true">${o.sign.ar}</span>
            <span class="sc-sign-en">${o.sign.en}</span>`);
        head.append("span").attr("class", "sc-time").html(`<i aria-hidden="true"></i>${t.label}`);
        const ctl = head.append("div").attr("class", "sc-controls");
        if (o.measures.length > 1) {
            vis.measureCtl = chipGroup(ctl.append("div").attr("class", "chips sc-measures").attr("role", "group")
                .attr("aria-label", "Change the question").node(), {
                options: o.measures.map(m => ({key: m.key, label: m.label})), value: vis.measure,
                onChange: k => { if (k) vis.setMeasure(k); }
            });
        }
        vis.backBtn = ctl.append("button").attr("type", "button").attr("class", "chip sc-toggle")
            .attr("aria-pressed", false).text(o.backLabel || "Show 50+")
            .on("click", () => vis.setBack(!vis.showBack));

        // the street (scrolls sideways on phones, with the focus slot centred)
        vis.scroller = vis.root.append("div").attr("class", "sc-scroller");
        vis.svg = vis.scroller.append("svg").attr("class", "sc-svg")
            .attr("viewBox", `0 0 ${SC_W * PX} ${SC_H * PX}`).attr("shape-rendering", "crispEdges")
            .attr("role", "img");
        const defs = vis.svg.append("defs");
        const grad = defs.append("linearGradient").attr("id", rootIdSafe(vis.root.attr("id")) + "-pool").attr("x1", 0).attr("x2", 0).attr("y1", 0).attr("y2", 1);
        grad.append("stop").attr("offset", "0%").attr("stop-color", t.pool).attr("stop-opacity", t.poolA);
        grad.append("stop").attr("offset", "100%").attr("stop-color", t.pool).attr("stop-opacity", 0);
        vis.poolId = rootIdSafe(vis.root.attr("id")) + "-pool";

        // sky: four stepped bands (8-bit gradient)
        const sky = vis.svg.append("g").attr("class", "sc-sky");
        t.sky.forEach((c, i) => sky.append("rect").attr("x", 0).attr("y", i * 9 * PX).attr("width", SC_W * PX).attr("height", (i === 3 ? 60 : 9) * PX).attr("fill", c));
        vis.decorG = vis.svg.append("g").attr("class", "sc-decor");
        vis.groundG = vis.svg.append("g").attr("class", "sc-ground");
        vis.groundG.append("rect").attr("x", 0).attr("y", SC_FRONT_BASE * PX).attr("width", SC_W * PX).attr("height", (SC_H - SC_FRONT_BASE) * PX).attr("class", "sc-floor");
        vis.groundG.append("rect").attr("x", 0).attr("y", SC_FRONT_BASE * PX).attr("width", SC_W * PX).attr("height", PX).attr("class", "sc-floor-edge");
        for (let y = SC_FRONT_BASE + 5; y < SC_H; y += 5)
            for (let x = (y % 2 ? 0 : 7); x < SC_W; x += 14) vis.groundG.append("rect").attr("x", x * PX).attr("y", y * PX).attr("width", 5 * PX).attr("height", PX).attr("class", "sc-floor-line");

        vis.slotG = vis.svg.append("g");
        vis.slots = vis.slotG.selectAll(".sc-slot").data(SLOTS).join("g").attr("class", "sc-slot")
            .attr("transform", (d, i) => `translate(${(4 + i * SC_SLOT_W) * PX},0)`);
        // warm light pool over each slot
        vis.slots.append("rect").attr("class", "sc-pool").attr("x", 2 * PX).attr("y", 30 * PX).attr("width", (SC_SLOT_W - 4) * PX)
            .attr("height", 76 * PX).attr("fill", `url(#${vis.poolId})`);
        vis.slots.append("g").attr("class", "sc-slot-decor").html((c, i) => o.decor ? o.decor(i, c) : "");
        vis.slots.append("g").attr("class", "sc-row sc-back");
        vis.slots.append("g").attr("class", "sc-row sc-front");
        vis.slots.append("g").attr("class", "sc-shutter");
        const plate = vis.slots.append("g").attr("class", "sc-plate");
        plate.append("rect").attr("x", (SC_SLOT_W / 2 - 1) * PX).attr("y", 0).attr("width", 2 * PX).attr("height", 22 * PX).attr("class", "sc-plate-rope");
        plate.append("rect").attr("x", 3 * PX).attr("y", 21 * PX).attr("width", (SC_SLOT_W - 6) * PX).attr("height", 9 * PX).attr("class", "sc-plate-board");
        plate.append("text").attr("class", "sc-country").attr("x", SC_SLOT_W / 2 * PX).attr("y", 27.4 * PX)
            .attr("text-anchor", "middle").text(c => c);
        vis.slots.append("g").attr("class", "sc-bubbles");
        vis.pairG = vis.svg.append("g").attr("class", "sc-pair");

        // clickable / focusable slot buttons over the street
        vis.hits = vis.scroller.append("div").attr("class", "sc-hits").selectAll("button").data(SLOTS).join("button")
            .attr("type", "button").attr("class", "sc-hit")
            .style("left", (d, i) => `${100 * (4 + i * SC_SLOT_W) / SC_W}%`).style("width", `${100 * SC_SLOT_W / SC_W}%`)
            .on("click", (e, c) => vis.dispatcher.call("focus", null, {country: c}));

        // primary action + caption
        const foot = vis.root.append("div").attr("class", "sc-foot");
        vis.actBtn = foot.append("button").attr("type", "button").attr("class", "sc-action")
            .on("click", () => vis.act());
        vis.caption = foot.append("p").attr("class", "sc-caption").attr("aria-live", "polite");
        vis.tableBox = vis.root.append("details").attr("class", "sc-table");
        vis.tableBox.append("summary").text("Show the numbers");
        vis.table = vis.tableBox.append("div");

        // Enter / Space trigger the action while this scene's slide is on screen and nothing else has focus
        vis.onScreen = false;
        new IntersectionObserver(es => { vis.onScreen = es[0].intersectionRatio >= 0.5; }, {threshold: [0, .5, 1]}).observe(vis.svg.node());
        document.addEventListener("keydown", e => {
            if (e.key !== "Enter" && e.key !== " ") return;
            if (!vis.onScreen) return;
            const a = document.activeElement;
            if (a && a !== document.body && a.closest("button, a, input, select, textarea, summary, [tabindex]")) return;
            e.preventDefault();
            vis.act();
        });
        vis.drawMinis();
        vis.update(true);
    }

    // the 10 + 10 figures per slot, drawn once with both poses; CSS shows one
    drawMinis() {
        let vis = this;
        const fig = (slotIdx, row, k) => {
            const h = hashString(`${slotIdx}|${row}|${k}`);
            const pal = {H: MINI_HEADS[h % MINI_HEADS.length], S: MINI_SKIN[(h >>> 4) % MINI_SKIN.length],
                A: MINI_TOPS[(h >>> 7) % MINI_TOPS.length], D: "#3b3b44", K: "#2a2420", R: MINI_SKIN[(h >>> 4) % MINI_SKIN.length]};
            if (row === "back") { pal.H = shadeHex(pal.H, .25); pal.A = shadeHex(pal.A, -.12); }
            return `<g class="sc-idle">${miniRects(MINI_IDLE, pal)}</g><g class="sc-act">${miniRects(MINI_ACT, {...pal, A: "ACT"})}<g class="sc-prop"></g></g>`;
        };
        ["back", "front"].forEach(row => {
            vis.slots.select(".sc-" + row).selectAll("g.sc-fig").data((c, i) => d3.range(10).map(k => ({c, i, k}))).join("g")
                .attr("class", "sc-fig")
                .attr("transform", d => {
                    const line = d.k < 5 ? 1 : 0, j = d.k % 5;            // line 0 is further back
                    const x = 3 + j * 8 + (line === 0 ? 4 : 0), base = SC_LINES[row][line];
                    return `translate(${x * PX},${(base - 9 * SC_FIG_S) * PX}) scale(${SC_FIG_S})`;
                })
                .html(d => fig(d.i, row, d.k));
        });
    }

    cell(country, group) { return this.store.get(country, group, this.measure); }

    // ---------- state ----------
    setMeasure(k) {
        this.measure = k;
        this.measureCtl?.set(k);
        this.acted = false;
        this.update(false);
        if (this.o.autoAct !== false) this.act();
    }

    setBack(on) {
        this.showBack = on;
        this.backBtn.attr("aria-pressed", on).text(on ? (this.o.backLabelOn || "Hide 50+") : (this.o.backLabel || "Show 50+"));
        this.root.classed("show-back", on);
        this.update(false);
    }

    act() {
        this.acted = true;
        this.update(false);
        this.o.onAct?.(this);
    }

    update(first) {
        let vis = this;
        const o = vis.o, m = o.measures.find(d => d.key === vis.measure);
        vis.actBtn.html(`<span class="sc-action-key" aria-hidden="true">⏎</span> ${vis.acted ? (o.actionDone || "Again") : o.actionLabel}`);
        vis.svg.attr("aria-label", `${o.sign.en} scene: ${m.label}, ten figures per country stand for 100 people.`);

        const rows = SLOTS.map(c => ({c, f: vis.cell(c, o.front || "18-29"), b: vis.cell(c, o.back || "50+")}));
        const prop = o.prop ? o.prop(vis.measure) : null;
        vis.slots.selectAll(".sc-prop").html(prop ? miniRects(prop.rows, prop.pal).replace(/<rect /g, `<rect transform="translate(${(prop.dx || 0) * PX},${(prop.dy || -5) * PX})" `) : "");
        vis.rows = rows;
        vis.slots.each(function (c, i) {
            const g = d3.select(this), r = rows[i];
            const na = r.f.status === "na";
            g.classed("is-na", na).classed("is-few", !na && r.f.value == null)
             .classed("is-hit", vis.acted && r.f.value != null && Math.round(r.f.value / 10) > 0)
             .classed("is-focus", vis.state && c === vis.state.country);
            // how many figures act, per row
            ["front", "back"].forEach(row => {
                const cell = row === "front" ? r.f : r.b;
                const n = cell.value == null ? 0 : Math.round(cell.value / 10);
                g.select(".sc-" + row).selectAll(".sc-fig").each(function (d) {
                    const on = vis.acted && SC_ORDER.indexOf(d.k) < n;
                    const el = d3.select(this);
                    el.style("animation-delay", vis.reduce || first ? "0ms" : `${(SC_ORDER.indexOf(d.k) * 70) + (row === "back" ? 120 : 0)}ms`)
                      .classed("is-on", on);
                });
            });
            // shutter / dim
            g.select(".sc-shutter").html(na ? (o.shutter ? o.shutter(c) : shutterRects()) : "");
            // bubbles: young %, and 50+ % when shown
            const bub = g.select(".sc-bubbles");
            bub.selectAll("*").remove();
            const bubble = (y, cell, cls, label) => {
                const txt = cell.status === "na" ? `not asked in ${c}` : cell.value == null ? "too few respondents" : `${Math.round(cell.value)}%`;
                const small = cell.value == null;
                const w = small ? 38 : 18;
                const x = SC_SLOT_W / 2 - w / 2 + (cls === "is-back" ? 0 : 0);
                const b = bub.append("g").attr("class", "sc-bubble " + cls + (small ? " is-text" : ""));
                b.append("rect").attr("x", x * PX).attr("y", y * PX).attr("width", w * PX).attr("height", 9 * PX).attr("rx", PX);
                b.append("path").attr("d", `M${(SC_SLOT_W / 2 - 2) * PX},${(y + 9) * PX}h${4 * PX}l${-2 * PX},${3 * PX}z`);
                b.append("text").attr("x", SC_SLOT_W / 2 * PX).attr("y", (y + 6.6) * PX).attr("text-anchor", "middle").text(txt);
                b.append("title").text(`${c}, ${label}: ${cell.value == null ? txt : cell.value.toFixed(1) + "% (n=" + cell.n + ")"}`);
            };
            const tag = o.tag && !na ? o.tag(c, vis.measure) : null;
            if (tag) {
                const t = bub.append("g").attr("class", "sc-tag");
                t.append("text").attr("x", SC_SLOT_W / 2 * PX).attr("y", (vis.showBack ? 66 : 64) * PX).attr("text-anchor", "middle").text(tag.text);
                t.append("title").text(tag.title || tag.text);
            }
            if (na) bubble(44, r.f, "is-front", "ages 18–29");
            else {
                bubble(vis.showBack ? 36 : 50, r.f, "is-front", "ages 18–29");
                if (vis.showBack) bubble(50, r.b, "is-back", "ages 50+");
            }
        });
        vis.hits.attr("aria-label", (c, i) => {
            const r = rows[i], f = r.f, b = r.b;
            const s = x => x.status === "na" ? `not asked in ${c}` : x.value == null ? "too few respondents" : `${x.value.toFixed(1)}%`;
            return `${c}: ages 18–29 ${s(f)}; ages 50+ ${s(b)}. Make ${c} the focus country.`;
        }).attr("aria-pressed", c => !!vis.state && c === vis.state.country);
        vis.caption.html(o.caption ? o.caption(vis.measure, rows, vis) : "");
        vis.root.attr("data-measure", vis.measure).classed("is-acted", vis.acted);
        vis.drawTable(m);
        vis.drawPair(false);
    }

    drawTable(m) {
        let vis = this;
        const fmt = x => x.status === "na" ? "not asked" : x.value == null ? `too few (n=${x.n})` : `${x.value.toFixed(1)}% (n=${x.n})`;
        vis.table.html(`<table><caption>${m.label}. Weighted shares, Arab Barometer Wave IX.</caption>
            <thead><tr><th scope="col">Country</th><th scope="col">Ages 18–29</th><th scope="col">Ages 50+</th></tr></thead>
            <tbody>${vis.rows.map(r => `<tr${vis.state && r.c === vis.state.country ? ' class="is-focus"' : ""}><th scope="row">${r.c}</th><td>${fmt(r.f)}</td><td>${fmt(r.b)}</td></tr>`).join("")}</tbody></table>`);
    }

    // ---------- the pair ----------
    drawPair(walk) {
        let vis = this;
        if (!vis.state) return;
        const i = SLOTS.indexOf(vis.state.country);
        const people = [vis.cast.person(vis.state.woman), vis.cast.person(vis.state.man)];
        const x0 = 4 + i * SC_SLOT_W + SC_SLOT_W / 2 - 14;
        const key = vis.state.woman + vis.state.man;
        const g = vis.pairG;
        if (g.attr("data-key") !== key) {
            g.attr("data-key", key).selectAll("*").remove();
            people.forEach((r, k) => {
                const p = g.append("g").attr("class", "sc-person").attr("data-k", k);
                p.append("g").attr("class", "sc-person-body").html(figureRects(r, 0, 0));
                p.append("g").attr("class", "sc-say");
            });
            walk = true;
        }
        g.selectAll(".sc-person").each(function () {
            const k = +this.dataset.k, r = people[k];
            const tx = (x0 + k * 16) * PX, ty = (SC_PAIR_BASE - 22) * PX;
            const el = d3.select(this);
            const from = el.attr("data-x");
            el.attr("data-x", tx);
            if (walk && !vis.reduce) {
                const start = from != null ? from : -20 * PX;
                el.attr("transform", `translate(${start},${ty})`).classed("is-walking", true)
                  .transition().duration(1100 + k * 180).ease(d3.easeLinear).attr("transform", `translate(${tx},${ty})`)
                  .on("end", function () { d3.select(this).classed("is-walking", false); });
            } else el.attr("transform", `translate(${tx},${ty})`);
            // speech bubble with their own answer
            const say = el.select(".sc-say");
            say.selectAll("*").remove();
            const txt = vis.o.pairLabel ? vis.o.pairLabel(r, vis.measure) : pairAnswer(r, vis.measure);
            const name = vis.cast.name(r);
            const t = say.append("text").attr("y", 9 * PX).html(`<tspan class="sc-say-name">${name}:</tspan> ${txt}`);
            const tw = t.node().getComputedTextLength() / PX + 4;
            const bx = k === 0 ? -tw - 1 : 13;
            t.attr("x", (bx + 2) * PX);
            say.insert("rect", "text").attr("x", bx * PX).attr("y", 3 * PX).attr("width", tw * PX).attr("height", 8.5 * PX).attr("rx", PX);
            say.insert("path", "text").attr("d", k === 0 ? `M${-1 * PX},${6 * PX}l${2 * PX},${1.5 * PX}l${-2 * PX},${1.5 * PX}z`
                                                         : `M${13 * PX},${6 * PX}l${-2 * PX},${1.5 * PX}l${2 * PX},${1.5 * PX}z`);
            say.append("title").text(`${name} (name invented), ${r.gender.toLowerCase()}, 18–29, ${r.country}. Own answer: ${r[vis.measure] ?? "no answer"}. ${coveringNote(r)}`);
        });
    }

    setFocus(state) {
        const moved = !this.state || this.state.country !== state.country;
        this.state = state;
        this.update(false);
        this.drawPair(moved);
        // phones: keep the focus slot centred in the sideways scroller
        const i = SLOTS.indexOf(state.country), sc = this.scroller.node();
        if (sc.scrollWidth > sc.clientWidth + 2) {
            const x = sc.scrollWidth * (4 + (i + .5) * SC_SLOT_W) / SC_W - sc.clientWidth / 2;
            sc.scrollTo({left: x, behavior: this.reduce ? "auto" : "smooth"});
        }
    }
}

// a person's own answer, in a few words, for the speech bubble
function pairAnswer(r, key) {
    const s = personState(r, key), lab = r[key];
    if (s === "na") return String(lab).startsWith("Not asked in") ? "not asked here" : "not asked";
    if (s === "none") return "no answer";
    return String(lab).length > 26 ? (s === "yes" ? "yes" : "no") : lab;
}

function shutterRects() {
    const c = [];
    for (let y = 31; y < SC_FRONT_BASE; y += 2) c.push(`<rect x="${3 * PX}" y="${y * PX}" width="${(SC_SLOT_W - 6) * PX}" height="${PX}" class="sc-shut-line"/>`);
    return `<rect x="${3 * PX}" y="${31 * PX}" width="${(SC_SLOT_W - 6) * PX}" height="${(SC_FRONT_BASE - 31) * PX}" class="sc-shut"/>${c.join("")}`;
}
const rootIdSafe = s => String(s || "scene").replace(/[^a-z0-9-]/gi, "");
