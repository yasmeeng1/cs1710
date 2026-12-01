/*
 * souq.js - Chapter 1, "The same basics", as a covered market lane at 4 pm (built on js/scene.js).
 *
 * One stall per country under a striped awning, generator cables strung overhead (Beirut's private-generator
 * subscriptions are the reference), a cat on a crate. Each stall's goods are DECORATION ONLY (they set the place and
 * never carry a number): Mauritania tea glasses for atay and melhfa cloth; Morocco a teapot with mint and yellow
 * babouches; Tunisia red chechia caps and harissa jars; Palestine olive-oil tins and stacked Nabulsi soap; Jordan
 * za'atar and sesame ka'ak; Lebanon a manakish oven; Iraq a book table (after Baghdad's Mutanabbi Street);
 * Kuwait a dallah coffee pot and dates.
 *
 * Each stall has 10 young customers (18-29) and, behind them, 10 people aged 50+ ("Show 50+"). "Change the question"
 * switches between six everyday problems; the affected customers react:
 *   power cuts  -> the stall lantern flickers off and they stand in its shadow
 *   water cuts  -> the stall tap runs dry, they hold an empty tap
 *   food ran out -> they hold an empty bag          income doesn't cover expenses -> they count coins
 *   corruption  -> they shrug at the shuttered office window      climate -> they fan themselves
 * People with NO electricity / water at all (code 97) are a separate, labelled count under the bubble.
 * Data: data/indicators.csv (Wave VIII): power_cuts, no_power, water_cuts, no_water, food_ran_out, cant_cover,
 *       corruption_large, climate_critical.
 */
const SOUQ_MEASURES = [
    {key: "power_cuts", label: "Power cuts", sign: "No light"},
    {key: "water_cuts", label: "Water cuts", sign: "Dry tap"},
    {key: "food_ran_out", label: "Food ran out", sign: "Empty bag"},
    {key: "cant_cover", label: "Can’t cover expenses", sign: "Counting coins"},
    {key: "corruption_large", label: "Corruption", sign: "Shrug"},
    {key: "climate_critical", label: "Climate critical", sign: "Fanning"}
];
// what each stall sells (decoration only; never a statistic)
const SOUQ_GOODS = {
    Mauritania: "glasses for atay (three-round mint tea) and bolts of melhfa cloth",
    Morocco: "a teapot with fresh mint and yellow babouche slippers",
    Tunisia: "red felt chechia caps and jars of harissa",
    Palestine: "olive oil tins and stacked Nabulsi soap",
    Jordan: "za’atar and sesame ka’ak",
    Lebanon: "a manakish oven",
    Iraq: "a book table, after Baghdad’s Mutanabbi Street",
    Kuwait: "a dallah coffee pot and dates"
};
// small props held over the people who are affected (rows of role letters, in sprite pixels)
const SOUQ_PROPS = {
    power_cuts:       null,     // no prop: the affected customers stand in shadow under a dark lantern (CSS)
    water_cuts:       {rows: ["GGG.", "...G", "...."], pal: {G: "#8a8f96"}, dx: 1, dy: -4},
    food_ran_out:     {rows: ["W.W", "W.W", "WWW"], pal: {W: "#f3efe6"}, dx: 3, dy: 3},
    cant_cover:       {rows: [".YY", "YYY", "YY."], pal: {Y: "#d9a33b"}, dx: 2, dy: -4},
    corruption_large: {rows: ["KK.", "..K", ".K.", "...", ".K."], pal: {K: "#2a1a1c"}, dx: 1, dy: -7},
    climate_critical: {rows: ["RRR", "RRR", ".K."], pal: {R: "#c2453f", K: "#2a2420"}, dx: 2, dy: -4}
};
const AWNINGS = [["#7b2636", "#efe3cf"], ["#3f6b5c", "#efe3cf"], ["#b5652a", "#f6e2c4"], ["#2f4f6f", "#efe3cf"]];

// set dressing for one stall, in grid cells (slot is SC_SLOT_W wide)
function souqDecor(i, country) {
    const W = SC_SLOT_W, out = [];
    const r = (x, y, w, h, fill, cls = "") => out.push(`<rect x="${x * PX}" y="${y * PX}" width="${w * PX}" height="${h * PX}" fill="${fill}"${cls ? ` class="${cls}"` : ""}/>`);
    const [a1, a2] = AWNINGS[i % AWNINGS.length];
    // generator cables overhead: two sagging wires across the lane
    for (let x = 0; x < W; x++) {
        const sag = Math.round(3 * Math.sin(Math.PI * x / W));
        r(x, 14 + sag, 1, 1, "#3b2f30");
        r(x, 17 + Math.round(2 * Math.sin(Math.PI * (x + 9) / W)), 1, 1, "#4a3c3d");
    }
    // back wall + shuttered office window (used by the corruption question)
    r(3, 31, W - 6, 45, "#e6d3b8");
    r(W - 13, 44, 8, 9, "#8c7c70", "souq-window");
    for (let y = 45; y < 53; y += 2) r(W - 12, y, 6, 1, "#6e6058", "souq-window");
    // striped awning
    for (let x = 2; x < W - 2; x++) r(x, 31, 1, 6, Math.floor((x - 2) / 3) % 2 ? a2 : a1);
    for (let x = 2; x < W - 2; x += 3) r(x, 37, 2, 1, a1);
    // posts
    r(2, 31, 1, 48, "#5a4146"); r(W - 3, 31, 1, 48, "#5a4146");
    // lantern + glow (goes dark for power cuts)
    r(9, 37, 1, 3, "#3b2f30");
    r(7, 40, 5, 4, "#d9a33b", "souq-lamp");
    r(8, 41, 3, 2, "#fff1b8", "souq-lamp-glow");
    // tap (runs dry for water cuts)
    r(W - 9, 58, 4, 1, "#8a8f96"); r(W - 6, 59, 1, 2, "#8a8f96");
    r(W - 6, 61, 1, 3, "#7fb7d9", "souq-water");
    // counter with goods
    r(4, 70, W - 8, 2, "#8a5a3c"); r(4, 72, W - 8, 4, "#a8714c");
    out.push(souqGoods(country, r));
    // a cat on a crate, in one stall only (Tunisia's)
    if (country === "Tunisia") { r(W - 12, 64, 6, 5, "#a8714c"); r(W - 11, 61, 4, 3, "#3b3b44"); r(W - 11, 60, 1, 1, "#3b3b44"); r(W - 8, 60, 1, 1, "#3b3b44"); r(W - 7, 62, 2, 1, "#3b3b44"); }
    return `<g class="souq-stall"><title>${country} stall: ${SOUQ_GOODS[country]} (decoration)</title>${out.join("")}</g>`;
}

function souqGoods(country, r) {
    const y = 66;   // goods sit on the counter (top at y 70)
    switch (country) {
        case "Mauritania":
            [6, 9, 12, 15].forEach(x => { r(x, y + 1, 2, 3, "#e9c46a"); r(x, y, 2, 1, "#a7c4a0"); });
            r(22, y - 1, 6, 5, "#3f6b9b"); r(28, y, 6, 4, "#c9673d"); r(34, y + 1, 5, 3, "#d9a33b"); break;
        case "Morocco":
            r(8, y, 7, 4, "#c9ccd1"); r(15, y + 1, 2, 1, "#c9ccd1"); r(10, y - 1, 3, 1, "#c9ccd1"); r(6, y - 2, 2, 2, "#5f9b4a");
            [22, 26, 30, 34].forEach(x => { r(x, y + 2, 3, 2, "#e8c547"); }); break;
        case "Tunisia":
            [6, 11, 16].forEach(x => { r(x, y + 1, 4, 3, "#b8262e"); r(x + 1, y, 2, 1, "#b8262e"); });
            [24, 28, 32].forEach(x => { r(x, y, 3, 4, "#c2453f"); r(x, y, 3, 1, "#e7dfd0"); }); break;
        case "Palestine":
            [6, 10, 14].forEach(x => { r(x, y - 1, 3, 5, "#5b7a3a"); r(x, y + 1, 3, 1, "#d9a33b"); });
            [24, 27, 30].forEach(x => { r(x, y + 2, 3, 2, "#efe3cf"); r(x + 1, y, 3, 2, "#e6d6b8"); }); break;
        case "Jordan":
            r(6, y + 2, 8, 2, "#6b7a3a"); r(8, y + 1, 4, 1, "#6b7a3a");
            [22, 28].forEach(x => { r(x, y, 5, 1, "#c9a46b"); r(x, y + 3, 5, 1, "#c9a46b"); r(x, y + 1, 1, 2, "#c9a46b"); r(x + 4, y + 1, 1, 2, "#c9a46b"); }); break;
        case "Lebanon":
            r(8, y - 5, 12, 9, "#8a5a3c"); r(10, y - 7, 8, 2, "#8a5a3c"); r(11, y - 1, 6, 4, "#2a1a1c"); r(12, y, 4, 2, "#e8823a");
            r(26, y + 2, 7, 2, "#d9b47a"); r(27, y + 1, 5, 1, "#5f7a3a"); break;
        case "Iraq":
            [["#7b2636", 4], ["#2f4f6f", 5], ["#3f6b5c", 3], ["#b5652a", 5], ["#5b5661", 4], ["#c9a24a", 3]].forEach(([c, h], k) => r(6 + k * 3, y + 4 - h, 2, h, c));
            r(26, y + 2, 10, 2, "#efe9dc"); r(26, y + 1, 10, 1, "#c9a24a"); break;
        case "Kuwait":
            r(8, y - 1, 5, 5, "#d9a33b"); r(13, y, 3, 1, "#d9a33b"); r(9, y - 3, 3, 2, "#d9a33b");
            r(24, y + 1, 10, 3, "#6b3f2a"); [25, 28, 31].forEach(x => r(x, y, 2, 1, "#8a4f30")); break;
    }
    return "";
}

function makeSouq(store, cast, dispatcher) {
    const pct = v => Math.round(v) + "%";
    return new Scene("souq-scene", {store, cast, dispatcher, time: "4pm", sign: {ar: "سوق", en: "Souq"},
        measures: SOUQ_MEASURES.map(m => ({key: m.key, label: m.label})), measure: "power_cuts",
        actionLabel: "Show who is affected", actionDone: "Show again",
        decor: souqDecor,
        prop: k => SOUQ_PROPS[k],
        // the no-electricity / no-water count, labelled separately (share of everyone who answered, incl. "I don't have …")
        tag: (c, k) => {
            const sep = {power_cuts: ["no_power", "no electricity"], water_cuts: ["no_water", "no water supply"]}[k];
            if (!sep) return null;
            const v = store.get(c, "18-29", sep[0]);
            if (v.value == null || v.value < 0.5) return null;
            return {text: `+${pct(v.value)} ${sep[1]} at all`, title: `${c}: ${v.value.toFixed(1)}% of 18–29s say they have ${sep[1]} at all (n=${v.n}). They are not in the cuts share above, which counts only people who have ${k === "power_cuts" ? "electricity" : "water"}.`};
        },
        caption: (k, rows) => {
            const both = rows.filter(r => r.f.value != null && r.b.value != null);
            const close = both.filter(r => Math.abs(r.f.value - r.b.value) < 10).length;
            const m = SOUQ_MEASURES.find(d => d.key === k);
            const base = k === "power_cuts" ? " Cuts are counted among people who have electricity; people with none at all are the extra count under the bubble."
                : k === "water_cuts" ? " Cuts are counted among people who have running water; people with none at all are the extra count under the bubble." : "";
            return `<strong>${m.label}:</strong> in <strong>${close} of ${both.length}</strong> stalls, young people and people 50+ answer within
                10 points of each other${close >= both.length - 1 ? ": this is everyone’s problem" : ""}.${base}`;
        }});
}
