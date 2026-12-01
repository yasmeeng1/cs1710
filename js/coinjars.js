/*
 * CoinJarVis - Insight 3, "They trust the army, not the people who run the economy".
 *
 * One coin = one person. When the jars scroll into view, 100 coins from the focus country drop into five glass jars
 * (army, police, courts, parliament, government), as many as trust each one. The army and government jars are
 * emphasised; the government jar is cracked and leaks coins at a rate set by the share who say corruption in state
 * institutions is widespread. Tap a coin (or a jar on the small shelf) to switch country and refill the jars.
 *
 * Coin counts are real Wave VIII figures (country_summary.csv). Coin designs, currency notes and the leak are illustration.
 */
const JAR_ORDER = [
    {key: "Army", label: "Army", side: "security", color: "var(--t-army)", icon: "star"},
    {key: "Police", label: "Police", side: "security", color: "var(--t-police)", icon: "badge"},
    {key: "Courts", label: "Courts", side: "middle", color: "var(--t-courts)", icon: "scales"},
    {key: "Parliament", label: "Parliament", side: "economy", color: "var(--t-parl)", icon: "columns"},
    {key: "Government", label: "Government", side: "economy", color: "var(--t-gov)", icon: "dome"}
];

// Coin designs and one true sentence about each currency (decoration, not survey data)
const COINS = {
    Tunisia: {currency: "Tunisian dinar", plural: "dinar coins", motif: "jasmine", metal: "gold",
        fact: "One dinar is 1,000 millimes. Jasmine, on this coin, is Tunisia's best-loved flower."},
    Morocco: {currency: "Moroccan dirham", plural: "dirham coins", motif: "khatam", metal: "gold",
        fact: "One dirham is 100 centimes. The eight-pointed star is the classic motif of Moroccan zellige tiles."},
    Lebanon: {currency: "Lebanese lira", plural: "lira coins", motif: "cedar", metal: "tarnished",
        fact: "The lira lost more than 95% of its value after the 2019 crisis, so these coins are tarnished: they are worth almost nothing."},
    Jordan: {currency: "Jordanian dinar", plural: "dinar coins", motif: "star7", metal: "gold",
        fact: "One dinar is 1,000 fils. The seven-pointed star comes from the Jordanian flag."},
    Iraq: {currency: "Iraqi dinar", plural: "dinar coins", motif: "palm", metal: "gold",
        fact: "Iraqi dinar coins are rarely used; people pay in notes. The date palm is one of Iraq's national symbols."},
    Mauritania: {currency: "Mauritanian ouguiya", plural: "ouguiya coins", motif: "crescent", metal: "gold",
        fact: "The ouguiya is one of only two currencies in the world not divided by 100: one ouguiya is five khoums."},
    Palestine: {currency: "token", plural: "olive tokens", motif: "olive", metal: "copper",
        fact: "Palestine has no currency of its own; people pay in Israeli shekels, Jordanian dinars and US dollars. So this is a token with an olive branch."},
    Egypt: {currency: "Egyptian pound", plural: "pound coins", motif: "pyramid", metal: "gold",
        fact: "One Egyptian pound is 100 piastres. The pyramid on this coin is our decoration."},
    Syria: {currency: "Syrian pound", plural: "pound coins", motif: "rose", metal: "tarnished",
        fact: "The Syrian pound lost most of its value during the war years, so these coins are tarnished. The rose is the Damask rose, named after Damascus."},
    Kuwait: {currency: "Kuwaiti dinar", plural: "dinar coins", motif: "dhow", metal: "gold",
        fact: "The Kuwaiti dinar is the highest-valued currency unit in the world, and the dhow is on its coins."}
};

const METALS = {
    gold: ["#f6dc8a", "#d9a93b", "#9c7322"],
    tarnished: ["#cfc8b6", "#9b9381", "#655f52"],
    copper: ["#f0b98d", "#c47a46", "#86502b"]
};

// Coin face motifs drawn in a 24x24 box centred on 0,0
const MOTIFS = {
    jasmine: "M0-9C3-9 3-3 0-1.5C-3-3-3-9 0-9ZM8.6-2.8C9.5 0 4.4 2.4 1.4-.5C2.6-3.8 7.6-5.6 8.6-2.8ZM5.3 7.3C2.9 9 -.4 4.4 .9 1.2C4.3 1 7.7 5.6 5.3 7.3ZM-5.3 7.3C-7.7 5.6-4.3 1-.9 1.2C.4 4.4-2.9 9-5.3 7.3ZM-8.6-2.8C-7.6-5.6-2.6-3.8-1.4-.5C-4.4 2.4-9.5 0-8.6-2.8Z",
    khatam: "M-6-6H6V6H-6ZM0-8.5L8.5 0L0 8.5L-8.5 0Z",
    cedar: "M0-10L5-4H2.5L7 1H3.5L9 6H1.5V10H-1.5V6H-9L-3.5 1H-7L-2.5-4H-5Z",
    star7: "M0-9L2.2-4.4L7-5.6L4.3-1.3L8.1 2L3.2 2.4L3.9 7.4L0 4.4L-3.9 7.4L-3.2 2.4L-8.1 2L-4.3-1.3L-7-5.6L-2.2-4.4Z",
    palm: "M-1 10L0-1L1 10ZM0-1C-2-6-6-7-9-5C-5-6-3-4 0-1ZM0-1C2-6 6-7 9-5C5-6 3-4 0-1ZM0-1C-1-6-.5-9 2-10C.5-8 .5-5 0-1ZM0-1C-4-3-8-1-9 2C-6-1-3-1 0-1ZM0-1C4-3 8-1 9 2C6-1 3-1 0-1Z",
    crescent: "M3-8A8.5 8.5 0 1 0 3 8A7 7 0 1 1 3-8ZM5-3L6 0L9 0L6.6 1.8L7.5 4.8L5 3L2.5 4.8L3.4 1.8L1 0L4 0Z",
    olive: "M-8 8C-3 3 2-2 8-8M-4 4C-7 2-8-1-6-3C-4-1-3 2-4 4ZM-1 1C1-2 4-3 6-2C4 0 1 1-1 1ZM2-2C0-5 0-8 2-9C3-7 3-4 2-2ZM-6 6C-3 7 0 6 1 4C-1 3-4 4-6 6Z",
    dhow: "M-9 4H9L6 8H-6ZM-1 4V-9L7 3ZM-2 4V-6L-8 3Z",
    pyramid: "M0-9L10 7H-10ZM0-9L3 7H-1Z",
    rose: "M0-7C4-7 6-3 4 0C2 3-2 3-4 0C-6-3-4-7 0-7ZM0-4C2-4 2-1 0 0C-2-1-2-4 0-4ZM0 2V10M0 6C3 4 5 5 6 7C4 8 2 7 0 6Z"
};

const JAR_ICONS = {
    star: "M0-6L1.8-1.9L6-1.9L2.6.8L3.8 5L0 2.6L-3.8 5L-2.6.8L-6-1.9L-1.8-1.9Z",
    badge: "M0-6L5-4V0C5 3 2.5 5 0 6C-2.5 5-5 3-5 0V-4Z",
    scales: "M0-6V5M-4 5H4M-6-3H6M-6-3L-8 1H-4ZM6-3L4 1H8Z",
    columns: "M-6-3L0-6L6-3ZM-5-2V4M-1.7-2V4M1.7-2V4M5-2V4M-6 5H6",
    dome: "M-5 0A5 5 0 0 1 5 0ZM0-5V-7M-6 0H6V5H-6ZM-3 1V4M0 1V4M3 1V4"
};

// 7x7 pixel icons for the jar labels
const PIXEL_ICONS = {
    star:    ["...X...", "..XXX..", "XXXXXXX", ".XXXXX.", "..XXX..", ".XX.XX.", "XX...XX"],
    badge:   ["XXXXXXX", "X.....X", "X..X..X", "X.XXX.X", "X..X..X", ".X...X.", "..XXX.."],
    scales:  ["...X...", "XXXXXXX", "X..X..X", "X..X..X", "XX.X.XX", "...X...", ".XXXXX."],
    columns: ["..XXX..", ".XXXXX.", "XXXXXXX", ".X.X.X.", ".X.X.X.", ".X.X.X.", "XXXXXXX"],
    dome:    ["...X...", "..XXX..", ".XXXXX.", "XXXXXXX", "X.X.X.X", "X.X.X.X", "XXXXXXX"]
};
function pixelIcon(name, color) {
    return (PIXEL_ICONS[name] || []).map((row, y) => [...row].map((ch, x) => ch === "X"
        ? `<rect x="${(x - 3.5) * 4}" y="${y * 4}" width="4" height="4" fill="${color}"/>` : "").join("")).join("");
}

class CoinJarVis {

    constructor(ids, data, dispatcher) {
        this.ids = ids;
        this.data = new Map(data.map(d => [d.country, d]));
        this.countries = data.map(d => d.country);
        this.dispatcher = dispatcher;
        this.country = null;
        this.filled = null;          // country whose coins are currently in the jars
        this.visible = false;
        this.reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        this.initVis();
    }

    initVis() {
        let vis = this;
        // 8-bit: everything sits on a 4px grid (crisp rects, no curves or gradients)
        vis.W = 660; vis.H = 410;
        vis.VW = 712;                         // a little room on the right for coins leaking onto the shelf
        vis.slot = vis.W / JAR_ORDER.length;
        vis.jarTop = 84; vis.jarBottom = 320; vis.shelfY = 320;
        vis.coinW = 20; vis.coinH = 8; vis.stacks = 4;
        vis.coinBottom = 316;
        vis.levelY = v => vis.coinBottom - (v / 100) * (100 / vis.stacks) * vis.coinH;

        vis.svg = d3.select("#" + vis.ids.chart).append("svg").attr("viewBox", `0 0 ${vis.VW} ${vis.H}`)
            .attr("role", "img").attr("shape-rendering", "crispEdges").attr("class", "jar-pixel");
        const R = (x, y, w, h, cls) => `<rect class="${cls}" x="${x}" y="${y}" width="${w}" height="${h}"/>`;

        // the shelf: one plank with a lit top edge and a shadow
        vis.svg.append("g").html(R(4, vis.shelfY, vis.VW - 8, 4, "px-shelf-hi") + R(4, vis.shelfY + 4, vis.VW - 8, 8, "px-shelf") +
            R(4, vis.shelfY + 12, vis.VW - 8, 4, "px-shelf-lo") + R(12, vis.shelfY + 16, vis.VW - 24, 4, "px-shelf-shadow"));
        vis.leakG = vis.svg.append("g");

        // a jar, in rows: lid, neck, stepped shoulders, body, stepped bottom
        const band = (x0, x1, y0, y1) => R(x0, y0, x1 - x0, y1 - y0, "px-jar-edge") + R(x0 + 4, y0, x1 - x0 - 8, y1 - y0, "px-jar-glass");
        const jarRects = R(-36, 44, 72, 4, "px-lid-hi") + R(-36, 48, 72, 12, "px-lid") +
            R(-32, 60, 64, 4, "px-jar-edge") + band(-32, 32, 64, 72) +
            band(-36, 36, 72, 76) + band(-40, 40, 76, 80) + band(-44, 44, 80, 84) +
            R(-48, 84, 96, 232, "px-jar-edge") + R(-44, 84, 88, 232, "px-jar-glass") +
            R(-44, 316, 88, 4, "px-jar-edge") +
            R(-40, 92, 4, 200, "px-jar-shine") + R(-36, 92, 4, 24, "px-jar-shine");

        vis.jars = vis.svg.selectAll(".jar").data(JAR_ORDER, d => d.key).join("g")
            .attr("class", d => "jar jar-" + d.key.toLowerCase()).attr("transform", (d, i) => `translate(${vis.slot * i + vis.slot / 2},0)`);
        vis.jars.append("g").attr("class", "jar-body").html(jarRects);
        vis.jars.append("g").attr("class", "coins");
        vis.jars.append("g").attr("class", "jar-crack");
        vis.jars.append("text").attr("class", "real-label").attr("text-anchor", "middle").attr("y", 32);
        vis.jars.append("text").attr("class", "not-asked").attr("text-anchor", "middle").attr("y", 210);
        vis.jars.append("g").attr("class", "seal");
        // label under the shelf: a pixel icon and the name
        const tag = vis.jars.append("g").attr("class", "jar-tag").attr("transform", `translate(0,${vis.shelfY + 28})`);
        tag.append("g").attr("class", "tag-icon").html(d => pixelIcon(d.icon, d.color));
        tag.append("text").attr("y", 50).attr("text-anchor", "middle").attr("class", "tag-text").attr("fill", d => d.color)
            .text(d => d.label);

        // country coins = the only control
        vis.picker = d3.select("#" + vis.ids.picker).selectAll("button").data(vis.countries).join("button")
            .attr("type", "button").attr("class", "coin-chip")
            .on("click", (e, c) => vis.dispatcher.call("focus", null, {country: c}));
        vis.picker.append("span").attr("class", "mini-coin").html(c => vis.coinSvg(c, 26));
        vis.picker.append("span").text(c => c);

        vis.coinBox = d3.select("#" + vis.ids.coin);
        vis.result = d3.select("#" + vis.ids.result);
        vis.shelf = d3.select("#" + vis.ids.shelf);
        vis.drawShelf();

        // coins drop the first time the jars scroll into view (and on every country change after that)
        new IntersectionObserver(es => {
            vis.visible = es[0].isIntersecting;
            if (vis.visible && vis.filled !== vis.country) vis.fill(true);
            vis.updateLeak();
        }, {threshold: 0.35}).observe(vis.svg.node());
    }

    // a pixel coin: a stepped disc with a rim, the country's motif on top
    coinSvg(country, size) {
        const c = COINS[country] || COINS.Tunisia, [hi, mid, dark] = METALS[c.metal], olive = c.motif === "olive";
        let rects = "";
        for (let y = -6; y <= 6; y++) {
            const half = Math.floor(Math.sqrt(42.25 - y * y));
            rects += `<rect x="${-half}" y="${y}" width="${2 * half + 1}" height="1" fill="${dark}"/>`;
            if (Math.abs(y) <= 5) {
                const h2 = Math.floor(Math.sqrt(30.25 - y * y));
                rects += `<rect x="${-h2}" y="${y}" width="${2 * h2 + 1}" height="1" fill="${y < -1 ? hi : mid}"/>`;
            }
        }
        return `<svg viewBox="-7 -7 15 15" width="${size}" height="${size}" aria-hidden="true" shape-rendering="crispEdges">${rects}
            <path d="${MOTIFS[c.motif]}" transform="translate(.5 .5) scale(.3)" fill="${olive ? "none" : dark}" stroke="${dark}"
                  stroke-width="${olive ? 2 : 0.4}" fill-rule="evenodd" opacity=".9"/></svg>`;
    }

    value(key, country = this.country) { return this.data.get(country)?.["trust_" + key] ?? null; }
    measured(country = this.country) { return this.value("Army", country) != null; }

    setFocus(state) {

        const country = state.country;   // V5: focus is {country, woman, man}
        if (country === this.country) return;
        this.country = country;
        const coin = COINS[country];
        this.picker.attr("aria-pressed", d => d === country);
        this.coinBox.html(`<div class="purse-coin">${this.coinSvg(country, 52)}</div>
            <p class="purse-text"><strong>1 coin = 1 person.</strong> 100 ${coin.plural} for 100 people in ${country}.
            <span class="purse-fact">${coin.fact}</span></p>`);
        this.shelf.selectAll(".mini-jar").classed("is-focus", d => d.c === country);
        this.svg.attr("aria-label", this.measured()
            ? `${country}: ` + JAR_ORDER.map(j => `${j.label} ${this.value(j.key) == null ? "not asked" : Math.round(this.value(j.key)) + " of 100"}`).join(", ")
            : `${country}: trust not asked`);
        if (this.visible || this.filled != null) this.fill(this.visible && !this.reduce);
        this.updateResult();
    }

    fill(animate) {
        let vis = this;
        vis.filled = vis.country;
        const metal = COINS[vis.country].metal;
        const rng = d3.randomLcg(42);
        vis.jars.each(function (d, jarIdx) {
            const g = d3.select(this), v = vis.value(d.key);
            const sealed = v == null;
            g.classed("is-sealed", sealed);
            g.select(".not-asked").text(sealed ? "not asked" : "");
            // sealed: pixel tape crossing the lid
            g.select(".seal").html(sealed ? d3.range(12).map(k =>
                `<rect class="seal-tape" x="${-44 + k * 8}" y="${40 + k * 2}" width="8" height="6"/>` +
                `<rect class="seal-tape" x="${36 - k * 8}" y="${40 + k * 2}" width="8" height="6"/>`).join("") : "");
            const n = sealed ? 0 : Math.round(v);
            const coins = d3.range(n).map(i => ({i, stack: i % vis.stacks, level: Math.floor(i / vis.stacks), kick: rng()}));
            const sx = st => -40 + st * 20;      // four stacks, edge to edge inside the glass
            const old = g.select(".coins").selectAll(".coin").interrupt();
            old.remove();
            const sel = g.select(".coins").selectAll(".coin").data(coins).join(enter => {
                // a coin seen side-on: dark ends, a lit top row, a darker bottom row
                const [hi, mid, dark] = METALS[metal];
                return enter.append("g").attr("class", "coin").html(
                    `<rect x="0" y="0" width="20" height="8" fill="${dark}"/><rect x="4" y="0" width="12" height="4" fill="${hi}"/>` +
                    `<rect x="4" y="4" width="12" height="4" fill="${mid}"/>`);
            });
            const target = c => `translate(${sx(c.stack)},${vis.coinBottom - (c.level + 1) * vis.coinH})`;
            const lab = g.select(".real-label").interrupt();
            const labelHtml = sealed ? "" : `${n}<tspan class="real-of" dx="3">of 100</tspan>`;
            if (animate) {
                const delay0 = jarIdx * 300;
                sel.attr("transform", c => `translate(${sx(c.stack)},${-12 - Math.round(c.kick * 6) * 4})`)
                    .attr("opacity", 0)
                    .transition().delay(c => delay0 + c.i * 9).duration(480).ease(d3.easeBounceOut)
                    .attrTween("transform", c => {   // fall in whole pixels, 8-bit style
                        const y0 = -12 - Math.round(c.kick * 6) * 4, y1 = vis.coinBottom - (c.level + 1) * vis.coinH;
                        return t => `translate(${sx(c.stack)},${Math.round((y0 + (y1 - y0) * t) / 4) * 4})`;
                    })
                    .attr("opacity", 1)
                    .on("start", c => { if (c.i % 6 === 0) Clink.play(0.4 + rng() * 0.6); });
                // count up as the coins land
                lab.text("").transition().delay(delay0).duration(n * 9 + 480).ease(d3.easeLinear)
                    .tween("count", function () {
                        const node = d3.select(this);
                        return t => { if (!sealed) node.html(`${Math.round(n * t)}<tspan class="real-of" dx="3">of 100</tspan>`); };
                    });
            } else {
                sel.attr("opacity", 1).attr("transform", target);
                lab.html(labelHtml);
            }
        });
        vis.updateLeak(animate ? 1900 : 0);
    }

    updateLeak(wait = 0) {
        let vis = this;
        if (vis.leakTimer) { vis.leakTimer.stop(); vis.leakTimer = null; }
        clearTimeout(vis.leakWait);
        vis.leakG.html("");
        const gov = vis.jars.filter(d => d.key === "Government");
        gov.select(".jar-crack").html("");
        const corr = vis.data.get(vis.filled)?.corruption_large;
        if (vis.filled == null || corr == null || vis.value("Government", vis.filled) == null) return;
        vis.leakWait = setTimeout(() => {
            const govIdx = JAR_ORDER.findIndex(j => j.key === "Government");
            const cx = vis.slot * govIdx + vis.slot / 2, metal = COINS[vis.filled].metal, [hi, mid, dark] = METALS[metal];
            // a stair-step crack low on the right side of the glass
            gov.select(".jar-crack").html([[44, 260], [40, 264], [40, 268], [44, 272], [40, 276], [36, 280], [40, 284], [44, 288]]
                .map(([x, y]) => `<rect class="px-crack" x="${x}" y="${y}" width="4" height="4"/>`).join(""));
            const x0 = cx + 48;
            // coins that already leaked, piled on the shelf
            vis.leakG.html(d3.range(Math.round(corr / 12)).map(i =>
                `<rect x="${x0 + 4 + (i % 4) * 12 + (Math.floor(i / 4) % 2) * 4}" y="${vis.shelfY - 4 - Math.floor(i / 4) * 4}" width="12" height="4" fill="${mid}"/>`).join(""));
            if (vis.reduce || !vis.visible) return;
            vis.leakTimer = d3.interval(() => {
                const xEnd = x0 + 4 + Math.round(Math.random() * 6) * 4;
                vis.leakG.append("rect").attr("width", 8).attr("height", 4).attr("fill", hi).attr("x", x0).attr("y", 288)
                    .transition().duration(700).ease(d3.easeQuadIn)
                    .attrTween("y", () => t => Math.round((288 + (vis.shelfY - 4 - 288) * t) / 4) * 4)
                    .attrTween("x", () => t => Math.round((x0 + (xEnd - x0) * t) / 4) * 4)
                    .transition().duration(500).attr("opacity", 0).remove();
            }, Math.max(220, 26000 / corr));
        }, wait);
    }

    updateResult() {
        let vis = this;
        const c = vis.country, d = vis.data.get(c);
        if (!vis.measured()) {
            vis.result.html(`<p class="jar-big">${c} wasn't asked.</p>
                <p>The trust questions were not included in ${c}'s survey, so its jars stay sealed. Pick another coin above.</p>`);
            return;
        }
        const army = d.trust_Army, gov = d.trust_Government, ratio = army / gov;
        vis.result.html(`
            <p class="jar-big"><span class="k-army">${Math.round(army)}</span> of 100 trust the army.<br>
               Only <span class="k-gov">${Math.round(gov)}</span> trust the government.</p>
            <p class="jar-ratio">That's <strong>${ratio.toFixed(1)}×</strong> more coins in the army's jar.</p>
            ${d.corruption_large != null ? `<p class="jar-leak"><span class="leak-dot"></span>The government jar is cracked:
               <strong>${pct(d.corruption_large)}</strong> say corruption in state institutions is widespread.</p>` : ""}`);
    }

    drawShelf() {
        let vis = this;
        const rows = vis.countries.map(c => ({c, army: vis.value("Army", c), gov: vis.value("Government", c)}))
            .sort((a, b) => ((b.army != null) - (a.army != null)) || ((b.army / b.gov) - (a.army / a.gov)));
        const h = 54, w = 22;
        vis.shelf.selectAll(".mini-jar").data(rows, d => d.c).join("button")
            .attr("type", "button").attr("class", "mini-jar")
            .on("click", (e, d) => vis.dispatcher.call("focus", null, {country: d.c}))
            .attr("aria-label", d => d.army == null ? `${d.c}: trust not asked`
                : `${d.c}: army ${Math.round(d.army)}, government ${Math.round(d.gov)} of 100`)
            .html(d => {
                const jar = (v, cls, x) => {
                    const fy = v == null ? h : h - (v / 100) * (h - 6);
                    const top = Math.round(fy / 2) * 2;
                    return `<rect x="${x}" y="2" width="${w}" height="${h}" class="mj-glass"/>` +
                        (v == null ? "" : `<rect x="${x + 2}" y="${top}" width="${w - 4}" height="${h - top}" class="${cls}"/>`);
                };
                return `<svg viewBox="0 0 54 60" width="54" height="60" aria-hidden="true" shape-rendering="crispEdges">${jar(d.army, "mj-army", 2)}${jar(d.gov, "mj-gov", 30)}</svg>
                    <span class="mj-name">${d.c}</span><span class="mj-ratio">${d.army == null ? "not asked" : (d.army / d.gov).toFixed(1) + "×"}</span>`;
            });
    }
}

/* Tiny synthesized "clink" and "clack" sounds (Web Audio, no files). Off until the reader turns sound on. */
const Clink = {
    on: false, ctx: null,
    ensure() {
        if (!this.ctx) this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        return this.ctx;
    },
    play(vol = 1, freq = 2600) {
        if (!this.on) return;
        const ctx = this.ensure(), t = ctx.currentTime;
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = "triangle"; o.frequency.setValueAtTime(freq * (0.9 + Math.random() * 0.2), t);
        g.gain.setValueAtTime(0.05 * vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
        o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.13);
    },
    clack(vol = 1) {
        if (!this.on) return;
        const ctx = this.ensure(), t = ctx.currentTime;
        const len = 0.025, buf = ctx.createBuffer(1, ctx.sampleRate * len, ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 3;
        const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
        src.buffer = buf; f.type = "bandpass"; f.frequency.value = 1800 + Math.random() * 600; g.gain.value = 0.25 * vol;
        src.connect(f).connect(g).connect(ctx.destination); src.start(t);
    }
};
