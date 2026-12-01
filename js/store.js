/*
 * store.js - one lookup for the chapter indicators (data/indicators.csv) and the not-asked list
 * (data/not_asked.csv), so every chart reads a share the same way and says the same thing when it is missing.
 *
 *   store.get(country, group, indicator) -> {value, n, status}
 *     status "ok"  : a weighted share (0-100)
 *     status "few" : fewer than 50 respondents (MIN_N in the pipeline): blank, never 0
 *     status "na"  : the question was not asked in that country: blank, never 0
 *   missingText(cell, country) -> the words shown in place of a missing number
 * Groups: all, 18-29, 30-49, 50+, 18-29 F, 18-29 M, 50+ F, 50+ M.
 */
class Store {

    constructor(indicators, notAsked) {
        this.rows = new Map(indicators.map(d => [`${d.country}|${d.group}|${d.indicator}`, d]));
        this.na = new Set(notAsked.map(d => `${d.country}|${d.indicator}`));
        this.countries = Array.from(new Set(indicators.map(d => d.country))).sort();
    }

    get(country, group, indicator) {
        if (this.na.has(`${country}|${indicator}`)) return {value: null, n: 0, status: "na"};
        const r = this.rows.get(`${country}|${group}|${indicator}`);
        if (!r || r.value == null) return {value: null, n: r?.n ?? 0, status: "few"};
        return {value: r.value, n: r.n, status: "ok"};
    }

    value(country, group, indicator) { return this.get(country, group, indicator).value; }

    asked(country, indicator) { return !this.na.has(`${country}|${indicator}`); }

    // countries where the indicator has a number for every listed group
    complete(indicator, groups) {
        return this.countries.filter(c => groups.every(g => this.value(c, g, indicator) != null));
    }
}

function missingText(cell, country) {
    return cell.status === "na" ? `not asked in ${country}` : "too few respondents";
}

// "41%" or the missing text; used in sentences so a gap never reads as 0
function shareText(cell, country) {
    return cell.value == null ? missingText(cell, country) : Math.round(cell.value) + "%";
}

// demonym-free country phrasing: "young people in Morocco"
const youngIn = c => `young people in ${c}`;
