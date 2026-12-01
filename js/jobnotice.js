/*
 * JobNoticeVis - Chapter 2, "Most young people say a job takes wasta or a bribe".
 *
 * An 8-bit job notice: وظيفة شاغرة / Job vacancy, with two separate application windows:
 *   و  واسطة  wāsta (connections): share of 18-29s who say wasta is needed to get a job "frequently" or "sometimes" (Q270_1)
 *   ر  رشوة   rashwa (a bribe):    share of 18-29s who say a bribe is needed "often" or "sometimes" (Q271_1)
 * Each window holds 100 small application slips; a slip carries the window's ink stamp for every 1% who say it is
 * needed, filled in right-to-left reading order. The two questions went to different halves of the sample, so the
 * windows never share slips, and the slips are survey answers (perceptions), not real job applications.
 *
 * Data: bribe = data/indicators.csv (bribe_job, 18-29). Wasta "frequently or sometimes" is computed in main.js from
 * data/respondents.csv (the 18-29 half-sample asked the wasta question), weighted, with the same 50-answer minimum.
 * Kuwait was not asked either question: its windows are shut.
 */
const JN_AR = {Iraq: "العراق", Jordan: "الأردن", Kuwait: "الكويت", Lebanon: "لبنان", Mauritania: "موريتانيا",
               Morocco: "المغرب", Palestine: "فلسطين", Tunisia: "تونس"};
// each window's units: contacts in a phone (wasta), banknotes in stacks (bribe)
const JN_MEASURES = [
    {key: "wasta", letter: "و", ar: "واسطة", latin: "wāsta", en: "connections",
     def: "say a job takes wasta <b>frequently or sometimes</b>", half: "Asked of one half of the sample"},
    {key: "bribe", letter: "ر", ar: "رشوة", latin: "rashwa", en: "a bribe",
     def: "say a job takes a bribe <b>often or sometimes</b>", half: "Asked of the other half"}
];

class JobNoticeVis {

    // data: {countries, get(country) -> {wasta: {value, n, status}, bribe: {value, n, status}}}
    constructor(ids, data, dispatcher) {
        this.ids = ids;
        this.data = data;
        this.dispatcher = dispatcher;
        this.country = null;
        this.reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        this.initVis();
    }

    initVis() {
        let vis = this;
        const root = d3.select("#" + vis.ids.root);

        // country tabs: pick one to fill the notice
        vis.tabs = root.append("div").attr("class", "jn-tabs").attr("role", "group").attr("aria-label", "Country")
            .selectAll("button").data(vis.data.countries).join("button").attr("type", "button").attr("class", "jn-tab")
            .html(c => `<span lang="ar" dir="rtl">${JN_AR[c] || ""}</span><span>${c}</span>`)
            .on("click", (e, c) => vis.dispatcher.call("focus", null, {country: c}));

        const board = root.append("div").attr("class", "jn-board");
        const notice = board.append("div").attr("class", "jn-notice");
        notice.append("p").attr("class", "jn-ar-title").attr("lang", "ar").attr("dir", "rtl").text("وظيفة شاغرة");
        notice.append("p").attr("class", "jn-en-title").text("Job vacancy");
        vis.countryEl = notice.append("p").attr("class", "jn-country").attr("aria-live", "polite");
        notice.append("p").attr("class", "jn-ask").text("What does it take to get it? Young people (18–29) answer:");

        vis.windows = board.append("div").attr("class", "jn-windows").selectAll(".jn-window").data(JN_MEASURES).join("section")
            .attr("class", d => `jn-window jn-${d.key}`)
            .attr("aria-labelledby", d => `jn-h-${d.key}`);
        vis.windows.each(function (d) {
            const w = d3.select(this);
            const head = w.append("div").attr("class", "jn-head");
            head.append("div").attr("class", "jn-stamp").attr("aria-hidden", true)
                .html(`<span lang="ar">${d.letter}</span>`);
            head.append("h3").attr("id", `jn-h-${d.key}`).attr("class", "jn-name")
                .html(`<span lang="ar" dir="rtl" class="jn-ar">${d.ar}</span><span class="jn-latin">${d.latin} · ${d.en}</span>`);
            w.append("div").attr("class", "jn-slips").attr("aria-hidden", true).html(vis.slipsSvg(d.key));
            const out = w.append("div").attr("class", "jn-out");
            out.append("p").attr("class", "jn-pct");
            out.append("p").attr("class", "jn-def").html(d.def);
            out.append("p").attr("class", "jn-half");
            w.append("p").attr("class", "sr-only jn-sr");
        });

        // every country at a glance: two tiny slip grids each, separate
        const all = root.append("div").attr("class", "jn-all");
        all.append("p").attr("class", "jn-all-title").html(`Every country <span class="jn-key"><i class="jn-k-wasta"></i><bdi lang="ar">و</bdi> wasta</span>
            <span class="jn-key"><i class="jn-k-bribe"></i><bdi lang="ar">ر</bdi> bribe</span>`);
        vis.minis = all.append("div").attr("class", "jn-minis").selectAll("button").data(vis.data.countries).join("button")
            .attr("type", "button").attr("class", "jn-mini")
            .on("click", (e, c) => vis.dispatcher.call("focus", null, {country: c}));
        vis.minis.each(function (c) {
            const v = vis.data.get(c), b = d3.select(this);
            const fmt = cell => cell.status === "ok" ? Math.round(cell.value) + "%" : cell.status === "na" ? "not asked" : "too few";
            b.attr("aria-label", `${c}: wasta ${fmt(v.wasta)}, bribe ${fmt(v.bribe)}`);
            b.html(`<span class="jn-mini-name">${c}</span>
                <span class="jn-mini-grids">${vis.miniGrid(v.wasta, "wasta")}${vis.miniGrid(v.bribe, "bribe")}</span>
                <span class="jn-mini-nums" dir="ltr">${v.wasta.status === "na" ? "not asked" : `<bdi lang="ar">و</bdi>&nbsp;${fmt(v.wasta)} · <bdi lang="ar">ر</bdi>&nbsp;${fmt(v.bribe)}`}</span>`);
        });

        // exact figures and method, out of the way
        const det = root.append("details").attr("class", "jn-method");
        det.append("summary").text("Exact figures and method");
        const tbl = det.append("table").attr("class", "jn-table");
        tbl.append("thead").html(`<tr><th scope="col">Country</th><th scope="col">Wasta, frequently or sometimes</th>
            <th scope="col">Bribe, often or sometimes</th></tr>`);
        const cell = x => x.status === "ok" ? `${x.value.toFixed(1)}% <span class="jn-n">n = ${x.n}</span>`
            : x.status === "na" ? "not asked" : `too few (n = ${x.n})`;
        tbl.append("tbody").selectAll("tr").data(vis.data.countries).join("tr")
            .html(c => { const v = vis.data.get(c); return `<th scope="row">${c}</th><td>${cell(v.wasta)}</td><td>${cell(v.bribe)}</td>`; });
        det.append("p").attr("class", "source").html(`Arab Barometer Wave VIII, ages 18–29, weighted. Q270_1 “How often do you think it is
            necessary for citizens to use wasta to get a job?” (frequently or sometimes) and Q271_1, the same about paying a bribe (often or
            sometimes). Each was asked of a different half of the sample, so no one answered both. These are perceptions of what it takes,
            not verified hiring practices; each slip is 1% of answers, not a job applicant. Wasta is computed from the half-sample file
            used for the cast (data/respondents.csv), whose counts differ slightly from the main tables. Kuwait was not asked either question.`);
    }

    // 8-bit units, 100 per window, each 1% of answers. Filled right-to-left, in Arabic reading order.
    //   wasta: a phone whose contact list holds 100 contacts; a highlighted contact = 1% who say wasta is needed
    //   bribe: ten stacks of ten banknotes; a bill of cash = 1% who say a bribe is needed
    slipsSvg(key) {
        return key === "wasta" ? this.phoneSvg() : this.moneySvg();
    }

    phoneSvg() {
        const R = (x, y, w, h, c) => `<rect class="${c}" x="${x}" y="${y}" width="${w}" height="${h}"/>`;
        // phone body: a stepped rounded rectangle with a speaker, a screen header and a home button
        let s = R(4, 0, 192, 4, "jn-ph-body") + R(0, 4, 200, 224, "jn-ph-body") + R(4, 228, 192, 4, "jn-ph-body") +
            R(84, 8, 32, 4, "jn-ph-speaker") + R(12, 20, 176, 188, "jn-ph-screen") +
            R(12, 20, 176, 16, "jn-ph-bar") + R(88, 214, 24, 8, "jn-ph-speaker");
        // header: a contacts glyph, "جهات الاتصال"
        s += R(18, 24, 4, 4, "jn-ph-icon") + R(16, 28, 8, 4, "jn-ph-icon") +
            `<text class="jn-ph-title" x="104" y="32" text-anchor="middle" lang="ar">جهات الاتصال</text>`;
        for (let i = 0; i < 100; i++) {
            const col = 9 - (i % 10), row = Math.floor(i / 10), x = 16 + col * 17, y = 40 + row * 16.6;
            const X = Math.round(x), Y = Math.round(y);
            // a contact: a head and shoulders; highlighted contacts get ink and a small star
            s += `<g class="jn-slip" data-i="${i}" transform="translate(${X},${Y})">
                <g class="jn-off">${R(5, 0, 4, 4, "jn-av-off")}${R(3, 5, 8, 6, "jn-av-off")}</g>
                <g class="jn-ink">${R(5, 0, 4, 4, "jn-av-on")}${R(3, 5, 8, 6, "jn-av-on")}${R(12, 0, 2, 2, "jn-av-star")}${R(11, 1, 4, 1, "jn-av-star")}</g></g>`;
        }
        return `<svg viewBox="0 0 200 232" shape-rendering="crispEdges">${s}</svg>`;
    }

    moneySvg() {
        const R = (x, y, w, h, c) => `<rect class="${c}" x="${x}" y="${y}" width="${w}" height="${h}"/>`;
        let s = R(0, 196, 200, 4, "jn-table-top") + R(0, 200, 200, 8, "jn-table") + R(0, 96, 200, 4, "jn-table-top") + R(0, 100, 200, 6, "jn-table");
        // ten stacks of ten bills, two rows of five stacks; stacks fill right-to-left, each from the bottom up
        for (let i = 0; i < 100; i++) {
            const stack = Math.floor(i / 10), level = i % 10;
            const col = 4 - (stack % 5), shelf = Math.floor(stack / 5);
            const x = 6 + col * 39, y = (shelf ? 188 : 88) - level * 8;
            s += `<g class="jn-slip" data-i="${i}" transform="translate(${x},${y})">
                <g class="jn-off">${R(0, 0, 32, 6, "jn-bill-off")}${R(2, 2, 28, 2, "jn-bill-off-in")}</g>
                <g class="jn-ink">${R(0, 0, 32, 6, "jn-bill")}${R(2, 1, 28, 1, "jn-bill-hi")}${R(13, 2, 6, 3, "jn-bill-seal")}${R(3, 4, 4, 1, "jn-bill-hi")}${R(25, 4, 4, 1, "jn-bill-hi")}</g></g>`;
        }
        return `<svg viewBox="0 0 200 208" shape-rendering="crispEdges">${s}</svg>`;
    }

    miniGrid(cell, key) {
        const k = cell.status === "ok" ? Math.round(cell.value) : 0;
        let s = "";
        for (let i = 0; i < 100; i++) {
            const col = 9 - (i % 10), row = Math.floor(i / 10);
            s += `<rect x="${col * 4}" y="${row * 4}" width="3" height="3" class="${i < k ? "on" : "off"}"/>`;
        }
        return `<svg class="jn-mini-grid jn-mg-${key}${cell.status === "na" ? " is-na" : ""}" viewBox="0 0 39 39" shape-rendering="crispEdges" aria-hidden="true">${s}</svg>`;
    }

    setFocus(state) {
        let vis = this;
        const c = state.country;
        if (c === vis.country) return;
        vis.country = c;
        const v = vis.data.get(c);
        vis.tabs.attr("aria-pressed", d => d === c);
        vis.minis.classed("is-focus", d => d === c).attr("aria-pressed", d => d === c);
        vis.countryEl.html(`<span lang="ar" dir="rtl">${JN_AR[c] || ""}</span> · ${c}`);
        vis.windows.each(function (m) {
            const w = d3.select(this), cell = v[m.key];
            const ok = cell.status === "ok", k = ok ? Math.round(cell.value) : 0;
            w.classed("is-shut", cell.status === "na").classed("is-few", cell.status === "few");
            w.select(".jn-pct").text(ok ? `${Math.round(cell.value)}%` : cell.status === "na" ? `Not asked in ${c}` : "Too few answers");
            w.select(".jn-half").text(ok ? `${m.half} · n = ${cell.n}` : cell.status === "na" ? "This window is shut" : `${m.half} · n = ${cell.n}`);
            w.select(".jn-sr").text(ok ? `${m.latin}, ${m.en}: ${Math.round(cell.value)} percent of young people in ${c} say it is needed.`
                : `${m.latin}: not asked in ${c}.`);
            w.selectAll(".jn-slip").each(function () {
                const i = +this.dataset.i;
                this.classList.toggle("is-stamped", i < k);
                this.style.transitionDelay = vis.reduce ? "0ms" : `${Math.floor(i / 10) * 40 + (i % 10) * 6}ms`;
            });
        });
    }
}
