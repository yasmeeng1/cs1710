/*
 * PersonVis - "Would they leave? Build a person".
 *
 * The reader picks a country, an age group, an education level and how the person sees the economy.
 * Ten people stand on a street in front of that country's skyline. The ones who have thought about emigrating
 * pick up a suitcase and walk to the departure gate; the rest stay. Change any choice and people walk back or
 * walk off. The economy choice also changes the weather over the city (sun or storm, as on the departures board).
 * Drawn in calm 8-bit pixel art (js/pixelart.js): each country's people wear its traditional dress, and the
 * backdrop shows its landmarks in muted colours (illustration, not survey data).
 *
 * Where the number comes from (the badge under the scene always says which):
 *   1. EXACT, full table   - data/person_profiles.csv, written by the pipeline (country x age x education x economy).
 *   2. EXACT, one cut      - ages 18-29, any education, from main_message_check.csv (already in the project).
 *   3. ESTIMATE            - any other combination, when person_profiles.csv has no rows yet: the separate
 *                            age, education and economy tables are combined on the log-odds scale.
 * A group with fewer than 50 respondents shows "not enough people" instead of a number.
 *
 * Data: emigration_by_age.csv, emigration_by_education.csv, main_message_check.csv, country_summary.csv,
 *       person_profiles.csv (all Wave VIII rows)
 */
const PB_AGES = [
    {key: "18-29", label: "18–29", who: "people aged 18–29"},
    {key: "30-49", label: "30–49", who: "people aged 30–49"},
    {key: "50+", label: "50+", who: "people aged 50 and older"}
];
const PB_EDU = [
    {key: "All", label: "Any", phrase: ""},
    {key: "Basic or less", label: "Basic or less", phrase: " with basic education or less"},
    {key: "Secondary", label: "Secondary", phrase: " with secondary education"},
    {key: "University", label: "University", phrase: " with a university degree"}
];
const PB_MIN_N = 50;

// ---------- scene geometry, in pixel-grid cells (1 cell = PX viewBox units; see js/pixelart.js) ----------
const SC = {cols: GRID_W, rows: GRID_H, figTop: 62, figW: 12, gap: 15, signCol: 112};
const SKINS = ["#c68b63", "#8d5a3b", "#e0b08a", "#b07a52", "#9c6844", "#d49d75", "#a8724c", "#7a4a2e", "#deac85", "#b98257"];
const HAIRS = ["#2b211c", "#1c1714", "#4a3424", "#2b211c", "#5a3c26"];
const GREYS = ["#b9b3aa", "#d6d1c9", "#8f8a83"];
const LEAVE_ORDER = [3, 7, 0, 5, 9, 1, 6, 2, 8, 4];

class PersonVis {

    constructor(parentElement, data, dispatcher) {
        this.parentElement = parentElement;
        this.summary = data.summary;        // Map country -> country_summary row
        this.age = data.age;
        this.education = data.education;
        this.check = data.check;
        this.profiles = data.profiles || [];
        this.countries = Array.from(this.summary.keys()).sort();
        this.dispatcher = dispatcher;
        this.sel = {country: "Tunisia", age: "18-29", edu: "All", econ: "Bad"};
        this.drawnCountry = null;
        this.reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        this.initVis();
    }

    initVis() {
        let vis = this;
        const root = d3.select("#" + vis.parentElement).attr("class", "street-builder");

        // ---- controls: four rows of chips ----
        const controls = root.append("div").attr("class", "sb-controls");
        const row = label => {
            const r = controls.append("div").attr("class", "sb-row");
            r.append("span").attr("class", "sb-label").text(label);
            return r.append("div").attr("class", "chips").attr("role", "group").attr("aria-label", label).node();
        };
        vis.countryCtl = chipGroup(row("Country"), {options: vis.countries.map(c => ({key: c, label: c})), value: vis.sel.country,
            onChange: c => vis.dispatcher.call("focus", null, {country: c})});
        vis.ageCtl = chipGroup(row("Age"), {options: PB_AGES.map(a => ({key: a.key, label: a.label})), value: vis.sel.age,
            onChange: k => { vis.sel.age = k; vis.updateVis(); }});
        vis.eduCtl = chipGroup(row("Education"), {options: PB_EDU.map(e => ({key: e.key, label: e.label})), value: vis.sel.edu,
            onChange: k => { vis.sel.edu = k; vis.updateVis(); }});
        vis.econCtl = chipGroup(row("Sees the economy as"), {options: [{key: "Good", label: "☀ Good"}, {key: "Bad", label: "⛈ Bad"}],
            value: vis.sel.econ, onChange: k => { vis.sel.econ = k; vis.updateVis(); }});

        // ---- the 8-bit street scene ----
        const W = SC.cols * PX, H = SC.rows * PX;
        vis.svg = root.append("div").attr("class", "sb-scene").append("svg")
            .attr("viewBox", `0 0 ${W} ${H}`).attr("role", "img").attr("shape-rendering", "crispEdges");
        const sky = vis.svg.append("g").attr("class", "sb-sky").on("click", () => {
            vis.sel.econ = vis.sel.econ === "Good" ? "Bad" : "Good";
            vis.updateVis();
        });
        sky.append("title").text("Change the weather: how this person sees the economy");
        [0, 18, 36, 54].forEach((y, i) => sky.append("rect").attr("class", "sky" + (i + 1))
            .attr("y", y * PX).attr("width", W).attr("height", 18 * PX + (i === 3 ? 0 : 0)));
        sky.append("g").attr("class", "wx-good").html(weatherRects("good"));
        sky.append("g").attr("class", "wx-bad").html(weatherRects("bad"));
        vis.landmarks = vis.svg.append("g").attr("class", "sb-landmarks").style("pointer-events", "none");
        vis.svg.append("g").html(streetRects());
        vis.svg.append("g").html(signRects(SC.signCol));
        vis.signStay = vis.svg.append("text").attr("class", "sign-text is-stay").attr("text-anchor", "middle")
            .attr("x", (SC.signCol - 10) * PX).attr("y", 48.3 * PX);
        vis.signLeave = vis.svg.append("text").attr("class", "sign-text").attr("text-anchor", "middle")
            .attr("x", (SC.signCol + 14) * PX).attr("y", 48.3 * PX);

        // ten people
        vis.people = vis.svg.append("g").selectAll(".person")
            .data(d3.range(10).map(i => ({i, rank: LEAVE_ORDER.indexOf(i), skin: SKINS[i], hair: HAIRS[i % HAIRS.length],
                grey: GREYS[i % GREYS.length], outfit: (i * 3) % 5, variant: i < 5 ? 0 : 1})))
            .join("g").attr("class", "person")
            .on("mousemove", (e, d) => showTooltip(e, vis.personTip(d)))
            .on("mouseleave", hideTooltip);
        const inner = vis.people.append("g").attr("class", "person-body");
        inner.append("rect").attr("class", "shadow").attr("x", PX).attr("y", 22 * PX - 2).attr("width", 10 * PX).attr("height", PX);
        inner.append("g").attr("class", "sprite");
        inner.append("g").attr("class", "suitcase").html(suitcaseRects(9, 13));
        vis.people.attr("transform", (d, i) => `translate(${(4 + i * SC.gap) * PX},${SC.figTop * PX})`);

        // ---- the numbers ----
        const result = root.append("div").attr("class", "sb-result");
        const left = result.append("div").attr("aria-live", "polite");
        vis.big = left.append("p").attr("class", "pb-big");
        vis.caption = left.append("p").attr("class", "pb-caption");
        vis.detail = left.append("p").attr("class", "pb-detail");
        const right = result.append("div");
        vis.compare = right.append("div").attr("class", "pb-compare");
        vis.mode = right.append("p").attr("class", "pb-mode");
        vis.patternNote = right.append("p").attr("class", "pb-pattern");

        vis.updateVis();
    }

    lookup(country, age, edu, econ) {
        let vis = this;
        const none = n => ({p: null, n, mode: "none"});

        // 1. full crossed table from the pipeline, if it has been generated
        if (vis.profiles.length) {
            const r = vis.profiles.find(d => d.country === country && d.age_group === age && d.education === edu && d.economy === econ);
            if (!r || r.wants_leave == null) return none(r ? r.n : 0);
            return {p: r.wants_leave, n: r.n, mode: "exact"};
        }
        // 2. the one cut that is already exact: ages 18-29, any education
        if (age === "18-29" && edu === "All") {
            const r = vis.check.find(d => d.country === country && d.group === `Rates economy ${econ.toLowerCase()}`);
            if (!r || r.youth_wants_leave == null) return none(r ? r.n : 0);
            return {p: r.youth_wants_leave, n: r.n, mode: "exact"};
        }
        // 3. estimate: combine the separate tables on the log-odds scale
        const s = vis.summary.get(country);
        const a = vis.age.find(d => d.country === country && d.age_group === age);
        const e = edu === "All" ? null : vis.education.find(d => d.country === country && d.education === edu);
        const g = vis.check.find(d => d.country === country && d.group === `Rates economy ${econ.toLowerCase()}`);
        const parts = [a && {v: a.wants_leave, n: a.n}, g && {v: g.youth_wants_leave, n: g.n}];
        if (edu !== "All") parts.push(e && {v: e.wants_leave, n: e.n});
        if (!s || s.wants_leave == null || s.youth_wants_leave == null || parts.some(x => !x || x.v == null || x.n < PB_MIN_N)) {
            return none(d3.min(parts.filter(Boolean), x => x.n) ?? 0);
        }
        const lg = p => { const q = Math.min(99.5, Math.max(0.5, p)) / 100; return Math.log(q / (1 - q)); };
        let z = lg(a.wants_leave);                                   // start from this age group in this country
        if (e) z += lg(e.wants_leave) - lg(s.wants_leave);           // shift for education vs the country average
        z += lg(g.youth_wants_leave) - lg(s.youth_wants_leave);      // shift for economy rating vs all young people
        return {p: 100 / (1 + Math.exp(-z)), n: d3.min(parts, x => x.n), mode: "estimate"};
    }


    describe() {
        const {age, edu, econ, country} = this.sel;
        const who = PB_AGES.find(a => a.key === age).who;
        const phrase = PB_EDU.find(e => e.key === edu).phrase;
        return `${who}${phrase} in ${country} who see the economy as ${econ.toLowerCase()}`;
    }

    personTip(d) {
        const leaving = this.k != null && d.rank < this.k;
        return `<b>Person ${d.i + 1} of 10</b><div>${this.k == null ? "Not enough people like this in the survey"
            : leaving ? "Has thought about leaving" : "Has not thought about leaving"}</div>`;
    }

    // -------- drawing --------
    updateVis() {
        let vis = this;
        const {country, age, edu, econ} = vis.sel;
        vis.countryCtl.set(country); vis.ageCtl.set(age); vis.eduCtl.set(edu); vis.econCtl.set(econ);

        const r = vis.lookup(country, age, edu, econ);
        const otherEcon = econ === "Good" ? "Bad" : "Good";
        const alt = vis.lookup(country, age, edu, otherEcon);
        const k = r.p == null ? null : Math.round(r.p / 10);
        vis.k = k;
        const desc = vis.describe();

        // scene: weather, landmarks and clothes
        vis.svg.classed("is-good", econ === "Good").classed("is-bad", econ === "Bad")
            .attr("aria-label", `A street in ${country} with ${LANDMARKS[country].label}. ` +
                (k == null ? "Not enough people like this in the survey." : `${k} of 10 people walk to the departure gate with a suitcase.`));
        if (vis.drawnCountry !== country) {
            vis.landmarks.html(backgroundRects(country));
        }
        const spriteKey = country + "|" + (age === "50+");
        if (vis.drawnSprites !== spriteKey) {
            vis.drawnSprites = spriteKey;
            const outfits = OUTFITS[country].list;
            vis.people.select(".sprite").html(d => personRects(outfits[d.outfit], d.variant, d.skin, age === "50+" ? d.grey : d.hair));
        }
        vis.drawnCountry = country;

        // people walk: stayers fill from the left, leavers queue back from the gate
        const dur = vis.reduce ? 0 : 1100;
        const nStay = k == null ? 10 : 10 - k, nGo = k == null ? 0 : k;
        const room = SC.signCol - 5 - SC.figW;                        // columns available on each side
        const gapStay = nStay > 1 ? Math.min(SC.gap, Math.floor(room / (nStay - 1))) : 0;
        const gapGo = nGo > 1 ? Math.min(SC.gap, Math.floor(room / (nGo - 1))) : 0;
        let stay = 0, go = 0;
        const slots = vis.people.data().map(d => {
            const leave = k != null && d.rank < k;
            return leave ? {x: SC.signCol + 6 + (go++) * gapGo, leave}
                         : {x: SC.signCol - 4 - SC.figW - (stay++) * gapStay, leave};
        });
        vis.people.each(function (d, i) {
            const g = d3.select(this), s = slots[i];
            const moving = d.x != null && d.x !== s.x;
            d.x = s.x;
            g.classed("is-leaving", s.leave).classed("is-unknown", k == null).classed("is-walking", moving && dur > 0);
            g.transition().duration(moving ? dur : 0).delay(moving ? (s.leave ? d.rank : 10 - d.rank) * 50 : 0)
                .ease(d3.easeCubicInOut)
                .attr("transform", `translate(${s.x * PX},${SC.figTop * PX})`)
                .on("end", () => g.classed("is-walking", false));
        });

        // the two pennants carry the count
        vis.signStay.text(`◀ STAY ${k == null ? "–" : 10 - k}`);
        vis.signLeave.text(`LEAVE ${k == null ? "–" : k} ▶`);

        // text
        vis.big.text(k == null ? "Not enough people" : `${k} in 10`).classed("is-empty", k == null);
        vis.patternNote.html(`<strong>${country}:</strong> ${OUTFITS[country].label}; behind them, ${LANDMARKS[country].label}.
            The scene is illustration; only the number of people at the gate comes from the survey.`);
        if (k == null) {
            vis.caption.text("");
            vis.detail.text(`Fewer than ${PB_MIN_N} survey respondents match ${desc}` + (r.n ? ` (n = ${r.n})` : "") + `, so we don't show a number.`);
            vis.compare.html(alt.p == null ? "" : `<button type="button" class="pb-flip">Try ${otherEcon === "Good" ? "☀ good" : "⛈ bad"} weather instead →</button>`);
            vis.mode.text("").attr("class", "pb-mode");
        } else {
            vis.caption.text("people like this have thought about emigrating");
            vis.detail.text(r.mode === "exact" ? `${Math.round(r.p)}% of ${desc} (weighted, n = ${r.n}).` : `About ${Math.round(r.p)}% of ${desc}.`);
            if (alt.p == null) {
                vis.compare.text(`No “${otherEcon.toLowerCase()} economy” comparison: too few respondents in that group.`);
            } else {
                const diff = Math.round(alt.p - r.p), ak = Math.round(alt.p / 10);
                const moved = Math.abs(ak - k);
                vis.compare.html(`Same person, but seeing the economy as <strong>${otherEcon.toLowerCase()}</strong>:
                    <strong>${ak} in 10</strong> (${diff >= 0 ? "+" : "−"}${Math.abs(diff)} points).
                    <button type="button" class="pb-flip">${otherEcon === "Good" ? "☀ Clear the sky" : "⛈ Bring the storm"} and watch
                    ${moved === 0 ? "the street" : moved === 1 ? "1 person" : moved + " people"} ${ak > k ? "leave" : ak < k ? "come back" : "stay put"} →</button>`);
            }
            vis.mode.attr("class", "pb-mode " + (r.mode === "exact" ? "is-exact" : "is-estimate"))
                .html(r.mode === "exact"
                    ? `<strong>Survey figure.</strong> Read directly from the Arab Barometer data.`
                    : `<strong>Estimate.</strong> The survey tables do not yet cross age, education and economy together, so this combines
                       the separate tables. Choose ages “18–29” and “Any” education for an exact survey figure.`);
        }
        vis.compare.select(".pb-flip").on("click", () => { vis.sel.econ = otherEcon; vis.updateVis(); });
    }

    setFocus(state) {

        const country = state.country;   // V5: focus is {country, woman, man}
        if (!this.summary.has(country)) return;
        this.sel.country = country;
        this.updateVis();
    }
}
