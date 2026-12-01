/*
 * Cast - two real (anonymized) young respondents per country: one woman and one man, aged 18-29.
 *
 * Drawn from data/respondents.csv (split-A 18-29 year olds; see the pipeline) with a SEEDED, WEIGHTED random draw:
 * each respondent's chance is proportional to their survey weight `wt`, so the cast is a fair draw from the
 * population, and the fixed seed means every reader meets the same first cast. "Meet someone else" redraws one
 * country's pair with the next seed for that country. The country order (and so the default focus country)
 * comes from the same seed, so the page does not open on any particular country by design.
 * First names are invented (respondents are anonymous) and labelled so on the page.
 */
const CAST_SEED = "v5-cast-2";   // any fixed label works; this one opens on Morocco
const NAMES = {
    Woman: ["Amal", "Rania", "Salma", "Nour", "Hiba", "Yasmin", "Dina", "Lina", "Maryam", "Huda", "Sara", "Rim", "Asma", "Lamia", "Imane", "Khadija"],
    Man: ["Omar", "Karim", "Youssef", "Ali", "Hamza", "Tarek", "Sami", "Bilal", "Adel", "Nabil", "Walid", "Anas", "Ziad", "Mehdi", "Hassan", "Rami"]
};

// small deterministic helpers: a string hash and the mulberry32 generator
function hashString(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
}
function mulberry32(a) {
    return function () {
        a |= 0; a = a + 0x6D2B79F5 | 0;
        let t = Math.imul(a ^ a >>> 15, 1 | a);
        t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
        return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
}

class Cast {

    constructor(respondents, seed = CAST_SEED) {
        this.seed = seed;
        this.byId = new Map(respondents.map(r => [r.id, r]));
        this.pool = d3.group(respondents, r => r.country, r => r.gender);
        this.countries = Array.from(this.pool.keys()).sort();
        // seeded country order: the first is the page's default focus
        const rng = mulberry32(hashString(seed + "|order"));
        this.order = this.countries.map(c => ({c, k: rng()})).sort((a, b) => a.k - b.k).map(d => d.c);
        this.round = new Map(this.countries.map(c => [c, 0]));
        this.pairs = new Map(this.countries.map(c => [c, this.draw(c, 0)]));
    }

    // one weighted pick per gender; probability proportional to the survey weight
    draw(country, round) {
        const pick = gender => {
            const list = this.pool.get(country)?.get(gender) || [];
            const rng = mulberry32(hashString(`${this.seed}|${country}|${gender}|${round}`));
            const total = d3.sum(list, r => r.wt);
            let x = rng() * total;
            for (const r of list) { x -= r.wt; if (x <= 0) return r; }
            return list[list.length - 1];
        };
        return {woman: pick("Woman"), man: pick("Man")};
    }

    pair(country) { return this.pairs.get(country); }

    // "Meet someone else": the next seed for this country (re-drawn until at least one person changes)
    redraw(country) {
        const old = this.pairs.get(country);
        let next, r = this.round.get(country);
        do { r++; next = this.draw(country, r); } while (next.woman.id === old.woman.id && next.man.id === old.man.id && r < this.round.get(country) + 20);
        this.round.set(country, r);
        this.pairs.set(country, next);
        return next;
    }

    // make a specific pair current (e.g. from the cast strip)
    setPair(country, womanId, manId) {
        const w = this.byId.get(womanId), m = this.byId.get(manId);
        if (w && m && w.country === country && m.country === country) this.pairs.set(country, {woman: w, man: m});
    }

    person(id) { return this.byId.get(id); }

    // invented first name, stable for each respondent
    name(r) {
        const list = NAMES[r.gender];
        return list[hashString(this.seed + "|name|" + r.id) % list.length];
    }

    all() { return this.order.flatMap(c => [this.pairs.get(c).woman, this.pairs.get(c).man]); }
}
