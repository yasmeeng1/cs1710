/*
 * planner.js - Chapter 6's generation ladder. (The earlier action planner here was replaced by js/help.js.)
 *
 * GenerationLadder: three pixel steps (their parents -> 18-29s -> their children) for the focus country, labelled with
 *   the weighted shares of 18-29s answering "better" to Q867A and Q867B. A prompt for reflection, not a forecast.
 *
 */
const PL_PERSON = ["...XX...", "..XXXX..", "...XX...", ".XXXXXX.", "X.XXXX.X", "..XXXX..", "..X..X..", "..X..X.."];

function plIcon(rows, cls = "pl-icon") {
    let r = "";
    rows.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === "X") r += `<rect x="${x}" y="${y}" width="1" height="1"/>`; }));
    return `<svg class="${cls}" viewBox="0 0 8 8" aria-hidden="true" shape-rendering="crispEdges">${r}</svg>`;
}

// ---------- Chapter 6: the generation ladder ----------
class GenerationLadder {
    constructor(id, store) {
        this.root = d3.select("#" + id).attr("class", "gl");
        this.store = store;
    }
    setFocus(state) {
        const c = state.country, a = this.store.get(c, "18-29", "life_better_parents"), b = this.store.get(c, "18-29", "children_better");
        const v = x => x.value == null ? shareText(x, c) : `${Math.round(x.value)}%`;
        const fig = (cls, label) => `<div class="gl-step ${cls}"><div class="gl-fig" aria-hidden="true">${plIcon(PL_PERSON, "gl-px")}</div><p>${label}</p></div>`;
        this.root.attr("role", "group").attr("aria-label", `Three generations in ${c}`).html(`
            ${fig("gl-1", "Their parents")}
            <p class="gl-link"><b>${v(a)}</b> of 18–29s say their life is <em>better</em> than their parents’</p>
            ${fig("gl-2", "18–29s today")}
            <p class="gl-link"><b>${v(b)}</b> expect their children’s lives to be <em>better</em> than theirs</p>
            ${fig("gl-3", "Their children")}`);
    }
}
