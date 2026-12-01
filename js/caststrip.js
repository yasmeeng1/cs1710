/*
 * CastStrip - "Meet two of them", laid out as a small exhibit.
 *
 *   1. Country row: every country's two respondents as small portraits. Choosing a country makes its pair the focus
 *      for the whole page (shared dispatcher). With a trait chosen, each portrait's frame shows that person's OWN
 *      answer (yes / no / not asked / no answer), never a country average.
 *   2. Trait tabs: Work, Emigration, Voting, Life vs parents, plus "More traits" (every indicator on the site).
 *   3. The pair: two profile cards on a shared plinth. The chosen trait is lifted out on both cards; the other
 *      featured answers stay visible but quieter.
 *   4. A takeaway written from the data: their two answers, then the weighted share of ALL 18-29s in that country
 *      (and by gender), so two people are never read as "the country".
 *   "Meet someone else" redraws the pair (a new weighted random draw from the same country).
 * The pair are real Wave VIII respondents (data/respondents.csv) drawn at random with the survey weights. They were not
 * matched to each other and do not represent their country; names are invented and portraits are illustration.
 */
const CS_STATES = {
    yes: {label: "Yes", cls: "is-yes"}, no: {label: "No", cls: "is-no"},
    na: {label: "Not asked", cls: "is-na"}, none: {label: "No answer", cls: "is-none"}
};
// the four featured traits: a short tab name, how the answer is introduced on a card, and the takeaway's wording
const CS_TRAITS = [
    {ind: "unemployed", tab: "Work", row: "Work", share: "are unemployed and looking for work"},
    {ind: "thought_emigrating", tab: "Emigration", row: "Thought about emigrating", share: "have thought about emigrating"},
    {ind: "voted", tab: "Voting", row: "Voted in the last parliamentary election", share: "say they voted in the last parliamentary election"},
    {ind: "life_better_parents", tab: "Life vs parents", row: "Life compared with their parents’", share: "say their life is better than their parents’"}
];
const CS_AR = {Kuwait: "الكويت", Egypt: "مصر", Syria: "سوريا", Iraq: "العراق", Jordan: "الأردن", Lebanon: "لبنان", Mauritania: "موريتانيا",
               Morocco: "المغرب", Palestine: "فلسطين", Tunisia: "تونس"};

class CastStrip {

    constructor(ids, cast, dispatcher, store) {
        this.ids = ids;                 // {strip, pair, colorBy, legend, tabs, take, live}
        this.cast = cast;
        this.store = store;
        this.dispatcher = dispatcher;
        this.state = null;
        this.colorBy = "thought_emigrating";
        this.reduce = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        this.initVis();
    }

    initVis() {
        let vis = this;
        // featured trait tabs (radio-like buttons) + every other indicator in a select
        vis.tabs = d3.select("#" + vis.ids.tabs).attr("role", "radiogroup").attr("aria-label", "Trait to compare");
        vis.tabs.selectAll("button").data(CS_TRAITS).join("button").attr("type", "button").attr("role", "radio")
            .attr("class", "cs-tab").text(t => t.tab)
            .on("click", (e, t) => vis.setTrait(t.ind))
            .on("keydown", function (e, t) {
                const i = CS_TRAITS.indexOf(t), d = {ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1}[e.key];
                if (!d) return;
                e.preventDefault();
                const n = CS_TRAITS[(i + d + CS_TRAITS.length) % CS_TRAITS.length];
                vis.setTrait(n.ind);
                vis.tabs.selectAll("button").filter(x => x === n).node().focus();
            });
        const sel = d3.select("#" + vis.ids.colorBy).on("change", e => vis.setTrait(e.target.value || null));
        sel.append("option").attr("value", "").text("Nothing (plain frames)");
        Object.entries(CHAPTER_NAMES).forEach(([ch, name]) => {
            const g = sel.append("optgroup").attr("label", name);
            Object.entries(INDICATORS).filter(([, d]) => d.chapter === ch && !d.notInWave)
                .forEach(([k, d]) => g.append("option").attr("value", k).text(d.label));
        });
        vis.select = sel;
        vis.strip = d3.select("#" + vis.ids.strip).attr("role", "radiogroup").attr("aria-label", "Country");
        vis.pairBox = d3.select("#" + vis.ids.pair);
        vis.legend = d3.select("#" + vis.ids.legend);
        vis.take = d3.select("#" + vis.ids.take);
        vis.live = d3.select("#" + vis.ids.live);
    }

    setTrait(ind) {
        this.colorBy = ind;
        this.updateVis();
        const t = ind ? INDICATORS[ind].label : "nothing";
        this.live.text(`Comparing: ${t}. ${this.takeText(true)}`);
    }

    // a person's own answer to an indicator
    answerState(r, ind) { return personState(r, ind); }

    answerText(r, ind) {
        const s = personState(r, ind), lab = r[ind];
        if (s === "na") return String(lab).startsWith("Not asked (") ? lab : `Not asked in ${r.country}`;
        if (s === "none") return "No answer";
        return lab;
    }

    describe(r) {
        const ind = this.colorBy;
        const base = `${this.cast.name(r)} (invented name), ${r.gender.toLowerCase()}, 18–29, ${r.country}`;
        return ind ? `${base}. ${INDICATORS[ind].label}: ${this.answerText(r, ind)}` : base;
    }

    updateVis() {
        let vis = this;
        const ind = vis.colorBy;
        vis.tabs.selectAll("button").attr("aria-checked", t => t.ind === ind ? "true" : "false")
            .attr("tabindex", t => t.ind === ind || (!CS_TRAITS.some(x => x.ind === ind) && t === CS_TRAITS[0]) ? 0 : -1);
        vis.select.property("value", ind || "");

        // country row
        const groups = vis.strip.selectAll(".cs-country").data(vis.cast.countries, d => d)
            .join(enter => {
                const g = enter.append("button").attr("type", "button").attr("role", "radio").attr("class", "cs-country");
                g.append("span").attr("class", "cs-pair");
                g.append("span").attr("class", "cs-name");
                return g;
            })
            .classed("is-focus", d => vis.state && d === vis.state.country)
            .attr("aria-checked", d => vis.state && d === vis.state.country ? "true" : "false")
            .attr("tabindex", d => vis.state && d === vis.state.country ? 0 : -1)
            .attr("aria-label", d => {
                const p = vis.cast.pair(d);
                return `${d}: ${vis.describe(p.woman)}; ${vis.describe(p.man)}`;
            })
            .on("click", (e, c) => vis.go(c))
            .on("keydown", function (e, c) {
                const list = vis.cast.countries, i = list.indexOf(c);
                const j = {ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: list.length - 1}[e.key];
                if (j == null) return;
                e.preventDefault();
                const n = list[(j + list.length) % list.length];
                vis.go(n);
                vis.strip.selectAll(".cs-country").filter(x => x === n).node().focus();
            });
        groups.select(".cs-name").html(d => `${d} <span lang="ar" dir="rtl">${CS_AR[d] || ""}</span>`);
        groups.select(".cs-pair").selectAll("span").data(c => [vis.cast.pair(c).woman, vis.cast.pair(c).man], r => r.id)
            .join("span")
            .attr("class", r => "cs-person " + (ind ? CS_STATES[vis.answerState(r, ind)].cls : ""))
            .html(r => portraitSVG(r, {size: 30, title: `${vis.cast.name(r)}, portrait (illustration)`}));

        vis.legend.html(ind
            ? `<span class="cs-key is-yes"></span>${ind === "life_better_parents" ? "Better" : "Yes"}
               <span class="cs-key is-no"></span>${ind === "life_better_parents" ? "Same or worse" : "No"}
               <span class="cs-key is-na"></span>Not asked <span class="cs-key is-none"></span>No answer`
            : "Frames are plain: choose a trait to compare answers.");
        vis.drawPair();
    }

    go(country) {
        const p = this.cast.pair(country);
        this.dispatcher.call("focus", null, {country, woman: p.woman.id, man: p.man.id});
    }

    // the rows on each card: the four featured traits, plus the chosen trait if it is another one
    rows() {
        const rows = CS_TRAITS.map(t => ({ind: t.ind, label: t.row}));
        if (this.colorBy && !rows.some(r => r.ind === this.colorBy)) rows.push({ind: this.colorBy, label: INDICATORS[this.colorBy].label});
        return rows;
    }

    drawPair() {
        let vis = this;
        if (!vis.state) return;
        const c = vis.state.country, people = [vis.cast.person(vis.state.woman), vis.cast.person(vis.state.man)];
        const ind = vis.colorBy, rows = vis.rows();
        const key = `${c}|${people[0].id}|${people[1].id}`;
        const fresh = key !== vis.lastKey;
        vis.lastKey = key;

        vis.pairBox.html("");
        const head = vis.pairBox.append("div").attr("class", "cs-exhibit-head");
        head.append("p").attr("class", "cs-place").html(`<span class="cs-place-ar" lang="ar" dir="rtl">${CS_AR[c] || ""}</span> ${c}`);
        head.append("p").attr("class", "cs-place-sub").text("Two respondents aged 18–29, drawn at random with the survey weights");

        const cards = vis.pairBox.append("div").attr("class", "cs-cards" + (fresh && !vis.reduce() ? " is-entering" : ""))
            .selectAll(".cs-card").data(people).join("article").attr("class", "cs-card")
            .attr("aria-label", r => `${vis.cast.name(r)}, ${r.gender.toLowerCase()}, 18–29, ${c}`);
        cards.append("div").attr("class", "cs-stand").html(r => `<div class="cs-big ${ind ? CS_STATES[vis.answerState(r, ind)].cls : ""}">
            ${portraitSVG(r, {size: 88, title: `${vis.cast.name(r)}, portrait (illustration)`})}</div><div class="cs-plinth" aria-hidden="true"></div>`);
        const txt = cards.append("div").attr("class", "cs-card-text");
        txt.append("h3").attr("class", "cs-who").html(r => `${vis.cast.name(r)} <span class="cs-invented">invented name</span>`);
        txt.append("p").attr("class", "cs-meta").text(r => `${r.gender}, 18–29 · ${r.country}`);
        txt.append("dl").attr("class", "cs-facts").html(r => rows.map(f => {
            const s = personState(r, f.ind);
            return `<div class="cs-fact${f.ind === ind ? " is-on" : ""} cs-s-${s}"><dt>${f.label}</dt><dd>${vis.answerText(r, f.ind)}</dd></div>`;
        }).join(""));

        const foot = vis.pairBox.append("div").attr("class", "cs-foot");
        foot.append("button").attr("type", "button").attr("class", "cta cs-redraw").html(`<span aria-hidden="true">↻</span> Meet someone else from ${c}`)
            .on("click", () => {
                const p = vis.cast.redraw(c);
                vis.dispatcher.call("focus", null, {country: c, woman: p.woman.id, man: p.man.id});
                vis.live.text(`New pair from ${c}: ${vis.cast.name(p.woman)} and ${vis.cast.name(p.man)}. ${vis.takeText(true)}`);
            });
        foot.append("p").attr("class", "note").text("Real, anonymized survey respondents. They were drawn separately, not matched, and two people cannot speak for a country.");

        vis.take.html(vis.takeText(false));
        const q = ind ? INDICATORS[ind] : null;
        d3.select("#" + vis.ids.source).html(q
            ? `<strong>${q.q}</strong> “${q.text}” Arab Barometer Wave VIII (2023–24); shares weighted, 18–29s.`
            : "Arab Barometer Wave VIII (2023–24). Choose a trait to see its question.");
    }

    // their answers, then everyone of their age in the country: two people are a doorway, the share is the room
    takeText(plain) {
        if (!this.state) return "";
        const ind = this.colorBy;
        const c = this.state.country, w = this.cast.person(this.state.woman), m = this.cast.person(this.state.man);
        const b = s => plain ? s : `<strong>${s}</strong>`;
        if (!ind) return `Choose a trait to compare ${this.cast.name(w)} and ${this.cast.name(m)}.`;
        const trait = CS_TRAITS.find(t => t.ind === ind);
        const all = this.store.get(c, "18-29", ind), f = this.store.get(c, "18-29 F", ind), mm = this.store.get(c, "18-29 M", ind);
        const theirs = `${this.cast.name(w)}: ${b(this.answerText(w, ind))}. ${this.cast.name(m)}: ${b(this.answerText(m, ind))}.`;
        if (all.status === "na") return `${theirs} This question was not asked in ${c}, so there is no country figure to set beside them.`;
        if (all.value == null) return `${theirs} Too few 18–29s in ${c} answered for a country figure.`;
        const what = trait ? trait.share : `answer “${INDICATORS[ind].label.toLowerCase()}”`;
        const split = f.value != null && mm.value != null ? ` (young women ${b(Math.round(f.value) + "%")}, young men ${b(Math.round(mm.value) + "%")})` : "";
        return `${theirs} Across all 18–29s in ${c}, ${b(Math.round(all.value) + "%")} ${what}${split}. Their two answers are just two of ${all.n.toLocaleString("en-US")}.`;
    }

    setFocus(state) {
        const moved = this.state && state.country !== this.state.country;
        this.state = state;
        this.updateVis();
        if (moved) this.live.text(`${state.country}: ${this.cast.name(this.cast.person(state.woman))} and ${this.cast.name(this.cast.person(state.man))}. ${this.takeText(true)}`);
    }
}
