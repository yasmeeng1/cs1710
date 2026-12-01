/*
 * HouseVis - "A split generation" as an 8-bit House of Authority.
 *
 * Four rooms, one survey statement each (wording from INDICATORS[...].text):
 *   Council podium  - men_better_leaders  (Q601_3)      Family table - man_final_say  (Q601_18)
 *   Workplace       - equal_work          (Q601_5)      University   - univ_men_first (Q601_4)
 *
 * In the chosen room stand three crowds: young women 18-29, young men 18-29, men 50+. Each crowd is 100 pixel figures
 * and every figure is 1% of that group's weighted answers (not one respondent): round(weighted % agreeing) figures are
 * coloured, filled from the front row. Below the room, two strips of tiles count the gaps between young men and each of
 * the other groups, so a 22-point gap and a 5-point gap look different at a glance.
 *
 * Country: a discrete scrubber (drag, arrow keys, or the names under it) and a small locator map; both dispatch the
 * shared focus, so the rest of the page (and the homepage map) follows. "Pin" keeps one country beside the current one
 * to compare the same room. Missing data is drawn as an empty frame saying "Not asked" or "Too few answers", never 0.
 */
const HOUSE_ROOMS = [
    {key: "men_better_leaders", name: "Council podium", ar: "السياسة", domain: "politics"},
    {key: "man_final_say",      name: "Family table",   ar: "الأسرة",  domain: "family"},
    {key: "equal_work",         name: "Workplace",      ar: "العمل",   domain: "work"},
    {key: "univ_men_first",     name: "University",     ar: "الجامعة", domain: "education"}
];
const HOUSE_GROUPS = [
    {group: "18-29 F", label: "Young women", sub: "18–29", cls: "hg-w"},
    {group: "18-29 M", label: "Young men",   sub: "18–29", cls: "hg-m"},
    {group: "50+ M",   label: "Men",         sub: "50+",   cls: "hg-o"}
];
const HOUSE_AR = {Iraq: "العراق", Jordan: "الأردن", Kuwait: "الكويت", Lebanon: "لبنان", Mauritania: "موريتانيا",
                  Morocco: "المغرب", Palestine: "فلسطين", Tunisia: "تونس"};

class HouseVis {

    constructor(ids, store, dispatcher) {
        this.store = store;
        this.dispatcher = dispatcher;
        this.room = HOUSE_ROOMS[0].key;
        this.country = null;
        this.pinned = null;
        this.onChange = null;
        this.countries = store.countries.filter(c => HOUSE_ROOMS.some(r => store.asked(c, r.key)));
        this.reduce = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        this.root = d3.select("#" + ids.root).attr("class", "house");
        this.initVis();
    }

    initVis() {
        const vis = this, root = this.root;

        // the house: a pixel roof over four rooms you can enter
        const top = root.append("div").attr("class", "hs-top");
        top.append("div").attr("class", "hs-roof").attr("aria-hidden", "true").html(this.roofSvg());
        this.tabs = top.append("div").attr("class", "hs-rooms").attr("role", "tablist").attr("aria-label", "Rooms of the house");
        this.tabs.selectAll("button").data(HOUSE_ROOMS).join("button")
            .attr("type", "button").attr("role", "tab").attr("class", "hs-room").attr("id", r => `hs-tab-${r.key}`)
            .attr("aria-controls", "hs-stage")
            .html(r => `<span class="hs-room-name">${r.name}</span>
                <span class="hs-room-domain"><span lang="ar" dir="rtl">${r.ar}</span> · ${r.domain}</span>`)
            .on("click", (e, r) => vis.setRoom(r.key))
            .on("keydown", function (e, r) {
                const i = HOUSE_ROOMS.indexOf(r);
                const j = {ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: HOUSE_ROOMS.length - 1}[e.key];
                if (j == null) return;
                e.preventDefault();
                const k = (j + HOUSE_ROOMS.length) % HOUSE_ROOMS.length;
                vis.setRoom(HOUSE_ROOMS[k].key);
                vis.tabs.select(`#hs-tab-${HOUSE_ROOMS[k].key}`).node().focus();
            });

        this.question = root.append("p").attr("class", "hs-question");

        // the room (or two rooms side by side when a country is pinned)
        this.stage = root.append("div").attr("class", "hs-stage").attr("id", "hs-stage").attr("role", "tabpanel");

        // country controls: scrubber + locator map + pin
        const ctl = root.append("div").attr("class", "hs-controls");
        const scrub = ctl.append("div").attr("class", "hs-scrub");
        scrub.append("label").attr("for", "hs-range").attr("class", "hs-scrub-label").text("Country");
        this.range = scrub.append("input").attr("type", "range").attr("id", "hs-range").attr("class", "hs-range")
            .attr("min", 0).attr("max", this.countries.length - 1).attr("step", 1)
            .on("input", function () { vis.go(vis.countries[+this.value]); });
        this.ticks = scrub.append("div").attr("class", "hs-ticks");
        this.ticks.selectAll("button").data(this.countries).join("button")
            .attr("type", "button").attr("class", "hs-tick").attr("tabindex", -1).text(c => c)
            .on("click", (e, c) => vis.go(c));
        this.locator = ctl.append("div").attr("class", "hs-locator");
        this.drawLocator();
        const pinBox = ctl.append("div").attr("class", "hs-pinbox");
        this.pinBtn = pinBox.append("button").attr("type", "button").attr("class", "hs-pin")
            .on("click", () => vis.togglePin());
        this.pinHint = pinBox.append("p").attr("class", "hs-pin-hint");

        this.key = root.append("p").attr("class", "hs-key");
        this.details = root.append("details").attr("class", "hs-details");
        this.details.append("summary").text("Sample sizes and source");
        this.detailsBody = this.details.append("div");
        this.live = root.append("p").attr("class", "sr-only").attr("aria-live", "polite");
    }

    go(country) {
        if (country && country !== this.country) this.dispatcher.call("focus", null, {country});
    }

    setFocus(state) {
        const changed = state.country !== this.country;
        this.country = state.country;
        if (changed) this.update(true);
    }

    setRoom(key) {
        if (key === this.room) return;
        this.room = key;
        this.update(true);
        this.onChange?.();
    }

    togglePin() {
        this.pinned = this.pinned ? null : this.country;
        this.update(false);
        this.live.text(this.pinned ? `${this.pinned} pinned. Move the country scrubber to compare another country in the same room.`
            : "Comparison closed.");
    }

    cell(country, group) { return this.store.get(country, group, this.room); }

    update(announce) {
        const vis = this, c = this.country, room = HOUSE_ROOMS.find(r => r.key === this.room);
        if (!c) return;
        const ind = INDICATORS[this.room];

        this.tabs.selectAll("button")
            .attr("aria-selected", r => r.key === this.room ? "true" : "false")
            .attr("tabindex", r => r.key === this.room ? 0 : -1);
        this.stage.attr("aria-labelledby", `hs-tab-${this.room}`);
        this.question.html(`<span class="hs-q-room">${room.name}</span> Agree: “${ind.text}” <span class="hs-q-code">${ind.q}</span>`);

        // scrubber, ticks, locator
        const i = this.countries.indexOf(c);
        if (i >= 0) this.range.property("value", i).attr("aria-valuetext", c);
        this.ticks.selectAll("button").classed("is-on", d => d === c).classed("is-pinned", d => d === this.pinned);
        this.locator.selectAll(".hs-loc-c").classed("is-on", d => d === c).classed("is-pinned", d => d === this.pinned);

        // pin
        const pinned = this.pinned && this.pinned !== c ? this.pinned : null;
        this.pinBtn.text(this.pinned ? `Unpin ${this.pinned}` : `Pin ${c} to compare`).attr("aria-pressed", this.pinned ? "true" : "false");
        this.pinHint.text(this.pinned && !pinned ? "Now move the scrubber to another country." : "");

        // the room(s)
        const panels = pinned ? [pinned, c] : [c];
        this.stage.classed("is-compare", !!pinned);
        this.stage.selectAll(".hs-panel").data(panels, d => d).join(
            enter => enter.append("div").attr("class", "hs-panel"),
            upd => upd,
            exit => exit.remove())
            .each(function (country) { vis.drawPanel(d3.select(this), country, country === pinned); });
        this.stage.selectAll(".hs-panel").sort((a, b) => panels.indexOf(a) - panels.indexOf(b));

        this.key.html(`Each crowd is <strong>100 figures</strong>; each figure stands for <strong>1% of that group’s weighted answers</strong>,
            not one person. Coloured figures agree with the statement. Hover or focus a crowd for its exact share and sample size.`);
        this.drawDetails(c, pinned);
        if (announce) {
            const parts = HOUSE_GROUPS.map(g => `${g.label} ${g.sub}: ${shareText(this.cell(c, g.group), c)}`);
            this.live.text(`${c}, ${room.name}. Agree: ${ind.text} ${parts.join("; ")}.`);
        }
    }

    // ---------- one room for one country ----------
    drawPanel(panel, country, isPinned) {
        const W = 720, H = 366;
        panel.classed("is-pinned", isPinned);
        panel.html("");
        panel.append("p").attr("class", "hs-panel-title")
            .html(`<span>${country}</span> <span lang="ar" dir="rtl">${HOUSE_AR[country] || ""}</span>${isPinned ? ` <em>pinned</em>` : ""}`);
        const svg = panel.append("svg").attr("class", "hs-scene").attr("viewBox", `0 0 ${W} ${H}`)
            .attr("shape-rendering", "crispEdges").attr("role", "group")
            .attr("aria-label", `${HOUSE_ROOMS.find(r => r.key === this.room).name}, ${country}`);
        svg.append("g").attr("aria-hidden", "true").html(this.roomSvg(this.room, W));

        const cw = 16, ch = 18, gx = [40, 280, 520];
        HOUSE_GROUPS.forEach((g, gi) => {
            const cell = this.cell(country, g.group);
            const x0 = gx[gi], y0 = 170;
            const label = cell.value == null
                ? `${g.label} ${g.sub}: ${cell.status === "na" ? "not asked" : "too few answers"}`
                : `${g.label} ${g.sub}: ${Math.round(cell.value)}% agree (weighted share; ${cell.n} respondents)`;
            const crowd = svg.append("g").attr("class", `hs-crowd ${g.cls}`).attr("tabindex", 0).attr("role", "img")
                .attr("aria-label", label);
            crowd.append("title").text(label);
            crowd.append("rect").attr("class", "hs-crowd-hit").attr("x", x0 - 8).attr("y", y0 - 8)
                .attr("width", cw * 10 + 16).attr("height", ch * 10 + 16);
            if (cell.value == null) {
                crowd.append("rect").attr("class", "hs-empty").attr("x", x0).attr("y", y0).attr("width", cw * 10).attr("height", ch * 10);
                crowd.append("text").attr("class", "hs-empty-text").attr("x", x0 + cw * 5).attr("y", y0 + ch * 5)
                    .attr("text-anchor", "middle").text(cell.status === "na" ? "Not asked" : "Too few answers");
            } else {
                const k = Math.round(cell.value);
                // front row first: figure i stands in row 9 - floor(i / 10)
                const figs = crowd.selectAll(".hs-fig").data(d3.range(100)).join("g")
                    .attr("class", i => "hs-fig" + (i < k ? " is-yes" : ""))
                    .attr("transform", i => `translate(${x0 + (i % 10) * cw},${y0 + (9 - Math.floor(i / 10)) * ch})`);
                figs.append("rect").attr("x", 5).attr("y", 1).attr("width", 6).attr("height", 6);
                figs.append("rect").attr("x", 3).attr("y", 8).attr("width", 10).attr("height", 8);
                if (!this.reduce()) figs.style("transition-delay", i => `${(i % 10) * 12 + Math.floor(i / 10) * 8}ms`);
            }
        });
        svg.selectAll(".hs-crowd")
            .on("mouseenter focus", function () { svg.classed("has-focus", true); d3.select(this).classed("is-focus", true); })
            .on("mouseleave blur", function () { svg.classed("has-focus", false); d3.select(this).classed("is-focus", false); });
        // under each crowd: group name and exact share (HTML, so it stays readable on a phone)
        panel.append("div").attr("class", "hs-glabels").attr("aria-hidden", "true").html(HOUSE_GROUPS.map(g => {
            const x = this.cell(country, g.group);
            return `<p class="hs-glabel ${g.cls}"><span>${g.label} <span style="white-space:nowrap">${g.sub}</span></span>
                <b>${x.value == null ? (x.status === "na" ? "not asked" : "too few") : Math.round(x.value) + "%"}</b></p>`;
        }).join(""));
        panel.append("div").attr("class", "hs-gaps").html(this.gapsHtml(country));
    }

    // ---------- the two gaps, as rows of tiles ----------
    gapsFor(c) {
        const v = g => { const x = this.cell(c, g); return x.value == null ? null : Math.round(x.value); };
        const w = v("18-29 F"), m = v("18-29 M"), o = v("50+ M");
        return {w, m, o, dW: m != null && w != null ? m - w : null, dO: m != null && o != null ? m - o : null};
    }

    gapsHtml(c) {
        const g = this.gapsFor(c);
        const row = (d, other, cls) => {
            if (d == null) return `<div class="hs-gap is-missing"><p class="hs-gap-label">Young men vs ${other}</p>
                <p class="hs-gap-none">Can’t compare: one group has no data here.</p></div>`;
            const a = Math.abs(d);
            const words = a === 0 ? "the same share" : `${a} point${a === 1 ? "" : "s"} ${d > 0 ? "more" : "fewer"} young men agree`;
            return `<div class="hs-gap ${cls}"><p class="hs-gap-label">Young men vs ${other}: <strong>${words}</strong></p>
                <div class="hs-gap-tiles" aria-hidden="true">${"<i></i>".repeat(a)}</div></div>`;
        };
        return `<p class="hs-gaps-title">The gaps in ${c}, one tile per point</p>
            ${row(g.dW, "young women", "gap-w")}${row(g.dO, "men 50+", "gap-o")}`;
    }

    // one sentence, only as strong as the numbers in this country and room allow
    takeaway(c) {
        const g = this.gapsFor(c), ind = INDICATORS[this.room];
        const missing = HOUSE_GROUPS.filter(x => this.cell(c, x.group).value == null);
        const nums = HOUSE_GROUPS.map(x => `${x.label.toLowerCase()} ${x.sub} <strong>${shareText(this.cell(c, x.group), c)}</strong>`).join(", ");
        const head = `In <strong>${c}</strong>, agreeing that “${ind.text.replace(/\.$/, "")}”: ${nums}.`;
        if (missing.length) return `${head} With ${missing.map(x => `${x.label.toLowerCase()} ${x.sub}`).join(" and ")} missing, the three groups can’t be compared here.`;
        const aW = Math.abs(g.dW), aO = Math.abs(g.dO);
        let s;
        if (aW >= 10 && aW >= 2 * aO) s = `Here young men stand closer to men over 50 (${aO} points apart) than to young women (${aW} points apart).`;
        else if (aO >= 10 && aO >= 2 * aW) s = `Here young men stand closer to young women (${aW} points apart) than to men over 50 (${aO} points apart).`;
        else if (aW >= 10 || aO >= 10) s = `Young men are ${aW} points from young women and ${aO} points from men over 50.`;
        else s = `The three groups are within ${Math.max(aW, aO, Math.abs(g.w - g.o))} points of each other on this question.`;
        return `${head} ${s} Other rooms and countries can split differently.`;
    }

    drawDetails(c, pinned) {
        const ind = INDICATORS[this.room];
        const cs = pinned ? [pinned, c] : [c];
        const td = (country, g) => { const x = this.cell(country, g.group);
            return x.status === "na" ? "not asked" : x.value == null ? `${x.n || "<50"} (too few)` : `${x.n}`; };
        this.detailsBody.html(`<table class="hs-n"><caption>Respondents behind each crowd</caption>
            <thead><tr><th scope="col">Group</th>${cs.map(x => `<th scope="col">${x}</th>`).join("")}</tr></thead>
            <tbody>${HOUSE_GROUPS.map(g => `<tr><th scope="row">${g.label} ${g.sub}</th>${cs.map(x => `<td>${td(x, g)}</td>`).join("")}</tr>`).join("")}</tbody></table>
            <p class="source">Arab Barometer Wave VIII (2023–24), ${ind.q}: “${ind.text}” Share answering agree or strongly agree, weighted.
            Groups with fewer than 50 respondents are not drawn. Rooms are an illustration; each figure is 1% of a weighted share, not a respondent.</p>`);
    }

    // ---------- small locator map ----------
    drawLocator() {
        if (typeof PIXEL_MAP === "undefined") return;
        const vis = this, names = Object.keys(PIXEL_MAP.countries);
        const cs = names.map(n => PIXEL_MAP.countries[n]);
        const x0 = d3.min(cs, c => c.bbox[0]), y0 = d3.min(cs, c => c.bbox[1]);
        const x1 = d3.max(cs, c => c.bbox[2]), y1 = d3.max(cs, c => c.bbox[3]);
        const svg = this.locator.append("svg").attr("viewBox", `${x0 - 1} ${y0 - 1} ${x1 - x0 + 2} ${y1 - y0 + 2}`)
            .attr("class", "hs-loc").attr("aria-hidden", "true");
        svg.selectAll("path").data(names).join("path")
            .attr("d", n => PIXEL_MAP.countries[n].d)
            .attr("class", n => this.countries.includes(n) ? "hs-loc-c is-data" : "hs-loc-c")
            .on("click", (e, n) => { if (vis.countries.includes(n)) vis.go(n); })
            .append("title").text(n => this.countries.includes(n) ? n : `${n} (not in this chapter)`);
        svg.append("path").attr("class", "hs-loc-b").attr("d", PIXEL_MAP.borders);
    }

    roofSvg() {
        let r = "";
        for (let i = 0; i < 9; i++) r += `<rect x="${180 - (i + 1) * 20}" y="${i * 8}" width="${(i + 1) * 40}" height="8"/>`;
        return `<svg viewBox="0 0 360 72" preserveAspectRatio="none" shape-rendering="crispEdges">${r}
            <rect class="hs-roof-win" x="168" y="28" width="24" height="20"/></svg>`;
    }

    // ---------- the four rooms (back wall only; the crowds stand on the floor) ----------
    roomSvg(room, W) {
        const R = (cls, x, y, w, h) => `<rect class="${cls}" x="${x}" y="${y}" width="${w}" height="${h}"/>`;
        let s = R("hr-wall", 0, 0, W, 150) + R("hr-skirt", 0, 146, W, 6) + R("hr-floor", 0, 152, W, 214);
        for (let y = 172; y < 366; y += 28) s += R("hr-board", 0, y, W, 2);
        if (room === "men_better_leaders") {          // council: curtains, a podium with a microphone, a row of seats
            [[0, 72], [648, 72]].forEach(([x, w]) => { s += R("hr-accent", x, 0, w, 146);
                for (let k = 8; k < w; k += 16) s += R("hr-accent-d", x + k, 0, 4, 146); });
            s += R("hr-paper", 270, 20, 180, 18) + R("hr-wood-d", 322, 82, 76, 8) + R("hr-wood", 330, 90, 60, 60)
              + R("hr-wood-d", 346, 104, 28, 4) + R("hr-dark", 358, 64, 4, 18) + R("hr-dark", 352, 56, 16, 10);
            for (let x = 120; x < 300; x += 36) s += R("hr-seat", x, 118, 24, 20) + R("hr-seat-d", x, 112, 24, 6);
            for (let x = 430; x < 610; x += 36) s += R("hr-seat", x, 118, 24, 20) + R("hr-seat-d", x, 112, 24, 6);
        } else if (room === "man_final_say") {        // family: a window, a hanging lamp, a low table with tea
            s += R("hr-wood-d", 96, 26, 96, 80) + R("hr-sky", 104, 34, 36, 30) + R("hr-sky", 148, 34, 36, 30)
              + R("hr-sky", 104, 70, 36, 28) + R("hr-sky", 148, 70, 36, 28);
            s += R("hr-dark", 358, 0, 4, 34) + R("hr-accent", 340, 34, 40, 12) + R("hr-lamp", 348, 46, 24, 6);
            s += R("hr-wood-d", 240, 116, 240, 8) + R("hr-wood", 252, 124, 12, 24) + R("hr-wood", 456, 124, 12, 24);
            s += R("hr-paper", 340, 100, 24, 16) + R("hr-paper", 364, 106, 8, 4) + R("hr-wood-d", 346, 96, 12, 4);
            [290, 310, 400, 420].forEach(x => { s += R("hr-glass", x, 106, 8, 10); });
            s += R("hr-accent", 520, 104, 120, 36) + R("hr-accent-d", 520, 96, 120, 10);
        } else if (room === "equal_work") {           // workplace: two desks with screens, a clock, a cabinet
            [[150, 300], [420, 570]].forEach(([a, b]) => {
                s += R("hr-wood-d", a, 114, b - a, 8) + R("hr-wood", a + 6, 122, 8, 26) + R("hr-wood", b - 14, 122, 8, 26)
                  + R("hr-dark", a + 44, 74, 56, 36) + R("hr-sky", a + 48, 78, 48, 26) + R("hr-dark", a + 68, 110, 8, 4)
                  + R("hr-paper", a + 108, 104, 24, 10);
            });
            s += R("hr-paper", 348, 24, 24, 24) + R("hr-dark", 358, 28, 4, 12) + R("hr-dark", 358, 36, 10, 4);
            s += R("hr-wood-d", 620, 58, 60, 92);
            [66, 96, 126].forEach(y => { s += R("hr-wood", 626, y, 48, 24) + R("hr-paper", 644, y + 10, 12, 4); });
            s += R("hr-green", 40, 104, 24, 40) + R("hr-green", 32, 90, 40, 20) + R("hr-wood", 44, 140, 16, 10);
        } else {                                      // university: a chalkboard, bookshelves, a lectern
            s += R("hr-wood-d", 214, 18, 292, 92) + R("hr-board-g", 222, 26, 276, 76);
            [[238, 40, 120], [238, 56, 180], [238, 72, 90], [380, 40, 96]].forEach(([x, y, w]) => { s += R("hr-chalk", x, y, w, 4); });
            [[30, 150], [570, 690]].forEach(([a, b]) => {
                s += R("hr-wood-d", a, 30, b - a, 120);
                [38, 74, 110].forEach(y => { let x = a + 8, k = 0;
                    while (x < b - 14) { const w = 8 + (k * 7 % 3) * 4; s += R(["hr-accent", "hr-green", "hr-sky", "hr-paper"][k % 4], x, y, w, 30); x += w + 2; k++; } });
            });
            s += R("hr-wood", 344, 112, 32, 36) + R("hr-wood-d", 336, 106, 48, 8);
        }
        return s;
    }
}
