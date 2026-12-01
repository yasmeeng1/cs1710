/*
 * polls.js - Chapter 3, "No say": a polling station at 5:30 pm, then the square (built on js/scene.js).
 *
 * 1. The polling station (مركز اقتراع). Each country's slot is a school classroom used for voting: a blackboard, desks
 *    pushed aside, a voting screen and a transparent ballot box (صندوق الاقتراع) with a pad of indelible ink. "Open the
 *    polls": the young people (and, with "Show 50+", the people 50+) who said they voted in the last parliamentary
 *    election (Q301A) step up with a slip and an inked finger. Countries where the question was not asked show a
 *    closed classroom door. A second question, "Will you vote in the next parliamentary election?" (Q301B, asked in
 *    Iraq and Mauritania only in Wave VIII), is labelled as a different question.
 *
 * 2. The ballot box up close (BallotBoxes): for the focus country, and one more country added with one click, a tray of
 *    100 slips for each age group (= 100 people). "Open the polls" sends exactly round(%) slips into each transparent
 *    box, so 18-29 and 50+ are compared on the same scale, to the nearest percent.
 *
 * 3. The square, between elections: a volunteers' table (Q501D), a microphone on an empty stand (Q521_1 freedom to
 *    express opinions guaranteed only to a limited extent or not at all) and a wall where people chalk "democracy is
 *    better than other systems" (Q516_4). (Wave VIII has no club-membership question, so that spot is left out.)
 * Data: data/indicators.csv (Wave VIII): voted, will_vote, volunteer, expression_limited, democracy_best.
 */
const POLL_PROPS = {
    // a ballot slip held up, with an inked (violet) fingertip
    voted:     {rows: [".WW", ".WW", "V.."], pal: {W: "#f3efe6", V: "#5b2a86"}, dx: 2, dy: -4},
    will_vote: {rows: [".WW", ".WW", "..."], pal: {W: "#f3efe6"}, dx: 2, dy: -4}
};
const SQUARE_PROPS = {
    volunteer:          {rows: ["BBB", "BKB", "BBB"], pal: {B: "#b5652a", K: "#7b4a2a"}, dx: 2, dy: -4},          // a crate for the clean-up
    expression_limited: {rows: ["KK.", "KK.", ".K.", "RRR"], pal: {K: "#2a2420", R: "#c2453f"}, dx: 2, dy: -5},  // a muted microphone
    democracy_best:     {rows: ["W..", ".W.", "..W"], pal: {W: "#f3efe6"}, dx: 2, dy: -4}                         // a stick of chalk
};

function classroomDecor(i, country) {
    const W = SC_SLOT_W, out = [];
    const r = (x, y, w, h, fill, cls = "") => out.push(`<rect x="${x * PX}" y="${y * PX}" width="${w * PX}" height="${h * PX}" fill="${fill}"${cls ? ` class="${cls}"` : ""}/>`);
    r(3, 31, W - 6, 45, "#e9dccb");                       // classroom wall
    r(3, 31, W - 6, 2, "#cdb79c");
    r(6, 36, 20, 12, "#2f4a3c"); r(6, 36, 20, 1, "#5a4146"); r(6, 47, 20, 1, "#5a4146");   // blackboard
    r(9, 39, 8, 1, "#d8d8cc"); r(9, 42, 12, 1, "#d8d8cc");                                  // chalk lines
    r(W - 16, 52, 11, 14, "#c9b48f"); r(W - 16, 52, 11, 1, "#a8946f"); r(W - 11, 52, 1, 14, "#a8946f");   // voting screen
    // transparent ballot box on a desk, ink pad beside it
    r(29, 68, 14, 2, "#8a5a3c"); r(30, 70, 1, 6, "#8a5a3c"); r(41, 70, 1, 6, "#8a5a3c");
    r(31, 59, 10, 9, "#cfe3ec", "poll-box"); r(31, 59, 10, 1, "#7d8f9c"); r(34, 59, 4, 1, "#2a2420");
    r(31, 59, 1, 9, "#9fb7c4"); r(40, 59, 1, 9, "#9fb7c4");
    r(33, 64, 2, 3, "#f3efe6"); r(36, 65, 2, 2, "#f3efe6");
    r(42, 66, 2, 2, "#5b2a86");                                                               // indelible ink pad
    r(7, 66, 9, 2, "#a8714c"); r(8, 68, 1, 6, "#a8714c"); r(14, 68, 1, 6, "#a8714c");          // a desk pushed aside
    return `<g class="poll-room"><title>Polling station in a school classroom (decoration)</title>${out.join("")}</g>`;
}

// not asked: a closed classroom door
function closedDoor(country) {
    const W = SC_SLOT_W, out = [];
    const r = (x, y, w, h, fill) => out.push(`<rect x="${x * PX}" y="${y * PX}" width="${w * PX}" height="${h * PX}" fill="${fill}"/>`);
    r(3, 31, W - 6, 73, "#e9dccb");
    r(W / 2 - 9, 44, 18, 60, "#7b4a2a"); r(W / 2 - 9, 44, 18, 2, "#5a3320"); r(W / 2 - 7, 48, 14, 22, "#8a5a3c"); r(W / 2 - 7, 74, 14, 26, "#8a5a3c");
    r(W / 2 + 5, 74, 2, 2, "#d9a33b");
    return out.join("");
}

function squareDecor(i, country) {
    const W = SC_SLOT_W, out = [];
    const r = (x, y, w, h, fill) => out.push(`<rect x="${x * PX}" y="${y * PX}" width="${w * PX}" height="${h * PX}" fill="${fill}"/>`);
    r(3, 40, W - 6, 36, "#d9c7ae");                                      // the wall around the square
    for (let y = 44; y < 76; y += 6) for (let x = 3 + (y % 12 ? 0 : 4); x < W - 3; x += 9) r(x, y, 8, 1, "#cbb79a");
    r(6, 50, 12, 9, "#2f4a3c"); r(8, 53, 8, 1, "#d8d8cc");                // the chalk wall
    r(W - 12, 52, 1, 20, "#3b3b44"); r(W - 13, 50, 3, 3, "#2a2420");      // a microphone on an empty stand
    r(20, 66, 14, 2, "#8a5a3c"); r(21, 68, 1, 6, "#8a5a3c"); r(32, 68, 1, 6, "#8a5a3c");   // volunteers' table
    r(23, 62, 4, 4, "#b5652a"); r(28, 63, 4, 3, "#b5652a");               // crates
    return `<g><title>The square (decoration)</title>${out.join("")}</g>`;
}

function makePolls(store, cast, dispatcher) {
    return new Scene("polls-scene", {store, cast, dispatcher, time: "530pm",
        sign: {ar: "مركز اقتراع", en: "Polling station"},
        measures: [{key: "voted", label: "Voted in the last parliamentary election"},
                   {key: "will_vote", label: "Will vote in the next one (a different question)"}],
        measure: "voted", actionLabel: "Open the polls", actionDone: "Open them again",
        decor: classroomDecor, shutter: closedDoor, prop: k => POLL_PROPS[k],
        caption: (k, rows) => {
            const both = rows.filter(r => r.f.value != null && r.b.value != null);
            if (k === "will_vote") return `<strong>A different question:</strong> “Will you vote in the next parliamentary election?” Asked in
                ${rows.filter(r => r.f.status !== "na").map(r => r.c).join(" and ")} only; elsewhere the door is closed.`;
            const lower = both.filter(r => r.f.value < r.b.value);
            const gap = d3.greatest(both, r => r.b.value - r.f.value);
            return `In <strong>${lower.length} of ${both.length}</strong> countries asked, fewer young people than people 50+ say they voted.
                The widest gap is in <strong>${gap.c}</strong>: ${Math.round(gap.f.value)}% of 18–29s against ${Math.round(gap.b.value)}% of people 50+.`;
        }});
}

function makeSquare(store, cast, dispatcher) {
    return new Scene("square-scene", {store, cast, dispatcher, time: "6pm",
        sign: {ar: "الساحة", en: "The square"},
        measures: [{key: "volunteer", label: "Volunteers in a typical month"},
                   {key: "expression_limited", label: "Free speech limited or not guaranteed"},
                   {key: "democracy_best", label: "Democracy is better than other systems"}],
        measure: "volunteer", actionLabel: "Step into the square", actionDone: "Again",
        decor: squareDecor, prop: k => SQUARE_PROPS[k],
        caption: (k, rows) => {
            const ok = rows.filter(r => r.f.value != null);
            const top = d3.greatest(ok, r => r.f.value), low = d3.least(ok, r => r.f.value);
            const what = {volunteer: "volunteer in a typical month", expression_limited: "say freedom to express opinions is guaranteed only to a limited extent or not at all",
                          democracy_best: "agree democracy, whatever its problems, is better than other systems"}[k];
            return `Between elections: ${Math.round(low.f.value)}% (${low.c}) to ${Math.round(top.f.value)}% (${top.c}) of 18–29s ${what}.`;
        }});
}

// ---------- the ballot boxes up close: 100 slips per age group, exact to the percent ----------
class BallotBoxes {

    constructor(ids, store, dispatcher) {
        this.ids = ids;                 // {root, compare, action, note}
        this.store = store;
        this.dispatcher = dispatcher;
        this.focus = null;
        this.second = null;
        this.opened = false;
        this.measure = "voted";
        this.reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        this.root = d3.select("#" + ids.root);
        this.compareCtl = chipGroup(ids.compare, {
            options: SLOTS.map(c => ({key: c, label: c})), allowNone: true,
            onChange: c => { this.second = c; this.opened = false; this.draw(); }
        });
        d3.select("#" + ids.action).on("click", () => { this.opened = true; this.draw(true); });
    }

    countries() { return [this.focus, this.second].filter((c, i, a) => c && a.indexOf(c) === i); }

    draw(animate = false) {
        let vis = this;
        const cs = vis.countries();
        vis.compareCtl.set(vis.second);
        d3.select("#" + vis.ids.compare).selectAll("button").attr("disabled", c => c === vis.focus ? true : null);
        const booths = vis.root.selectAll(".bb-booth").data(cs, d => d).join(enter => {
            const b = enter.append("div").attr("class", "bb-booth");
            b.append("p").attr("class", "bb-title");
            b.append("div").attr("class", "bb-pair");
            return b;
        });
        booths.select(".bb-title").html(c => `${c}${c === vis.focus ? ' <span>(focus)</span>' : ""}`);
        booths.each(function (c) {
            const pair = d3.select(this).select(".bb-pair");
            pair.selectAll("*").remove();
            ["18-29", "50+"].forEach(g => {
                const cell = vis.store.get(c, g, vis.measure);
                const box = pair.append("figure").attr("class", "bb-one");
                box.append("figcaption").html(`<b>${g === "18-29" ? "Ages 18–29" : "Ages 50+"}</b> <span class="bb-pct">${
                    cell.status === "na" ? `not asked in ${c}` : cell.value == null ? "too few respondents" : (vis.opened ? cell.value.toFixed(1) + "%" : "?")}</span>`);
                if (cell.value == null) { box.append("div").attr("class", "bb-closed").text(cell.status === "na" ? "Door closed: not asked" : "Too few respondents"); return; }
                const n = Math.round(cell.value), S = 7, gap = 1;
                const svg = box.append("svg").attr("viewBox", "0 0 96 150").attr("class", "bb-svg").attr("role", "img")
                    .attr("aria-label", `${c}, ${g}: ${cell.value.toFixed(1)}% said they voted, so ${n} of 100 slips go into the box (n=${cell.n}).`);
                // the tray (top) and the transparent box (bottom)
                svg.append("rect").attr("x", 4).attr("y", 2).attr("width", 88).attr("height", 84).attr("class", "bb-tray");
                svg.append("rect").attr("x", 10).attr("y", 96).attr("width", 76).attr("height", 50).attr("class", "bb-glass");
                svg.append("rect").attr("x", 38).attr("y", 94).attr("width", 20).attr("height", 3).attr("class", "bb-slot");
                const slips = d3.range(100).map(k => ({k, tx: 8 + (k % 10) * (S + gap), ty: 6 + Math.floor(k / 10) * (S + gap),
                    // inside the box, slips pile up from the bottom in rows of 9
                    bx: 14 + (k % 9) * (S + gap), by: 138 - Math.floor(k / 9) * 4.2}));
                svg.selectAll(".bb-slip").data(slips).join("rect").attr("class", "bb-slip").attr("width", S).attr("height", S - 2)
                    .attr("x", d => d.tx).attr("y", d => d.ty)
                    .filter(d => vis.opened && d.k < n)
                    .classed("is-in", true)
                    .transition().duration(animate && !vis.reduce ? 700 : 0).delay(d => animate && !vis.reduce ? d.k * 18 : 0)
                    .attr("x", d => d.bx).attr("y", d => d.by).attr("height", 3);
            });
        });
        const note = cs.map(c => {
            const y = vis.store.get(c, "18-29", vis.measure), o = vis.store.get(c, "50+", vis.measure);
            return y.value == null ? `${c}: ${missingText(y, c)}.` : !vis.opened ? "" :
                `${c}: ${Math.round(y.value)} of 100 young people’s slips in the box; ${o.value == null ? missingText(o, c) : Math.round(o.value) + " of 100 for people 50+"}.`;
        }).filter(Boolean).join(" ");
        d3.select("#" + vis.ids.note).text(note || "Press “Open the polls” to send the voters’ slips into the boxes.");
    }

    setFocus(state) {
        if (this.focus !== state.country) { this.opened = false; if (this.second === state.country) this.second = null; }
        this.focus = state.country;
        this.draw();
    }
}
