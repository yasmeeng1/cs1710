/*
 * PairNote - the focus pair as an annotation beside a chapter's main chart: two small portraits, invented first
 * names, and each person's OWN answer to the chapter's questions (from data/respondents.csv). The chart next to it
 * still shows all 8 countries; the note never filters it.
 *
 *   new PairNote(containerId, cast, {indicators: [...], title: (country) => "...", extra: (r) => "html"})
 *   personState(r, indicator) -> "yes" | "no" | "na" | "none"   (shared with the scorecard and the board)
 */
function personState(r, ind) {
    const label = r[ind];
    if (label == null || label === "No answer" || label === "Don't know" || label === "Refused") return "none";
    if (String(label).startsWith("Not asked")) return "na";
    const yes = r[ind + "_yes"];
    return yes === 1 ? "yes" : yes === 0 ? "no" : "none";
}

class PairNote {

    constructor(containerId, cast, opts) {
        this.root = d3.select("#" + containerId).attr("class", "pair-note").attr("aria-live", "polite");
        this.cast = cast;
        this.opts = opts;
    }

    setFocus(state) {
        const c = this.cast, o = this.opts;
        const people = [c.person(state.woman), c.person(state.man)];
        const answer = (r, ind) => {
            const s = personState(r, ind), lab = r[ind];
            const text = s === "na" ? "not asked" : s === "none" ? "no answer" : lab;
            return `<li class="pn-${s}"><span>${INDICATORS[ind].label}</span><b>${text}</b></li>`;
        };
        this.root.html(`
            <p class="pn-title">${o.title ? o.title(state.country) : `Your pair in ${state.country}`}</p>
            <div class="pn-people">${people.map(r => `
              <div class="pn-person">
                <div class="pn-face">${portraitSVG(r, {size: 40, title: `${c.name(r)}, portrait (illustration)`})}</div>
                <div><p class="pn-name"><strong>${c.name(r)}</strong> <span>${r.gender === "Woman" ? "she" : "he"}, 18–29</span></p>
                  <ul class="pn-answers">${o.indicators.map(ind => answer(r, ind)).join("")}</ul>
                  ${o.extra ? o.extra(r) : ""}</div>
              </div>`).join("")}</div>
            <p class="pn-foot">Their own answers. The chart shows everyone.</p>`);
    }
}
