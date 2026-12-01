/*
 * DeparturesVis - "The exit". An airport departures screen with one flight per country (Wave IX only).
 *   - Big number: share of 18-29 year olds who have ever thought about emigrating (Q104).
 *   - "Without papers": of those 18-29s who have thought about it, the share who would go even without the
 *     required papers (Q104C).
 *   - "Cast": the names of that country's pair who said they have thought about emigrating (their own answers).
 *   - The passenger switch flips the board between all 18-29s, young women and young men.
 * Clicking a row makes it the focus country; a boarding pass prints below with the reasons for leaving
 * (Q104A_2) and the destinations named (Q104B) as small bars, for 18-29s who have thought about it.
 * Decoration (not survey data): departure times, flight numbers, airport codes, remark words.
 * Data: data/indicators.csv (via Store), data/emig_reasons.csv, data/emig_destinations.csv, the cast
 */
const AIRPORTS = {
    Tunisia: {iso: "TN", code: "TUN", city: "Tunis", ar: "تونس", airport: "Tunis–Carthage"},
    Lebanon: {iso: "LB", code: "BEY", city: "Beirut", ar: "بيروت", airport: "Beirut–Rafic Hariri"},
    Jordan: {iso: "JO", code: "AMM", city: "Amman", ar: "عمّان", airport: "Queen Alia, Amman"},
    Morocco: {iso: "MA", code: "CMN", city: "Casablanca", ar: "الدار البيضاء", airport: "Mohammed V, Casablanca"},
    Iraq: {iso: "IQ", code: "BGW", city: "Baghdad", ar: "بغداد", airport: "Baghdad International"},
    Mauritania: {iso: "MR", code: "NKC", city: "Nouakchott", ar: "نواكشوط", airport: "Nouakchott–Oumtounsy"},
    Kuwait: {iso: "KW", code: "KWI", city: "Kuwait City", ar: "الكويت", airport: "Kuwait International"},
    Egypt: {iso: "EG", code: "CAI", city: "Cairo", ar: "القاهرة", airport: "Cairo International"},
    Syria: {iso: "SY", code: "DAM", city: "Damascus", ar: "دمشق", airport: "Damascus International"},
    Palestine: {iso: "PS", code: "—", city: "Palestine", ar: "فلسطين", airport: null}
};
const statusOf = raw => { const v = raw == null ? null : Math.round(raw); return v == null ? ["NO DATA", "is-few"] : v >= 60 ? ["FINAL CALL", "is-final"] : v >= 45 ? ["BOARDING", "is-boarding"]
    : v >= 30 ? ["GATE OPEN", "is-gate"] : ["CHECK-IN", "is-checkin"]; };
const BOARD_GROUPS = {all: "18-29", women: "18-29 F", men: "18-29 M"};

// Swap a cell's text with a quick vertical flip, like a changing display
function flipText(sel, text, delay = 0, instant = false) {
    const node = sel.node();
    if (node.textContent === String(text)) return;
    if (instant) { sel.text(text); return; }
    setTimeout(() => {
        sel.classed("is-flip", false);
        void node.offsetWidth;
        sel.classed("is-flip", true);
        setTimeout(() => { sel.text(text); Clink.clack(0.5); }, 140);
    }, delay);
}

class DeparturesVis {

    constructor(ids, data, dispatcher) {
        this.ids = ids;                 // {board, filter, sort, play, readout, pass}
        this.store = data.store;
        this.cast = data.cast;
        this.reasons = data.reasons.filter(d => d.group === "18-29");
        this.dests = data.destinations.filter(d => d.group === "18-29");
        this.dispatcher = dispatcher;
        this.reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        this.filter = "all";
        this.sort = "leave";
        this.focus = null;
        this.rows = this.store.countries.filter(c => AIRPORTS[c]).map(c => {
            const cell = g => this.store.get(c, g, "thought_emigrating");
            return {country: c, ...AIRPORTS[c], all: cell("18-29"), women: cell("18-29 F"), men: cell("18-29 M"),
                    papers: this.store.get(c, "18-29", "would_go_no_papers")};
        });
        this.initVis();
    }

    initVis() {
        let vis = this;
        const board = d3.select("#" + vis.ids.board).attr("class", "fids");
        const head = board.append("div").attr("class", "fids-head");
        head.append("div").attr("class", "fids-title").html(`
            <span class="fids-icon"><svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true"><path fill="currentColor"
              d="M2.5 19h19v2h-19zM22.07 9.64c-.21-.8-1.04-1.280-1.84-1.06L14.92 10l-6.9-6.43-1.93.51 4.14 7.17-4.97 1.33-1.97-1.54-1.450.39 2.59 4.49L21 11.49c.81-.23 1.28-1.050 1.07-1.85z"/></svg></span>
            <b>DEPARTURES</b><span lang="ar" class="ar">المغادرة</span>`);
        vis.clock = head.append("div").attr("class", "fids-clock");
        vis.who = board.append("div").attr("class", "fids-who");

        const cols = board.append("div").attr("class", "fids-row fids-cols").attr("aria-hidden", true);
        [["Time", "c-time"], ["From", "c-from"], ["Flight", "c-flight"], ["Thought of leaving", "c-pct"],
         ["Without papers", "c-papers"], ["Our pair", "c-cast"], ["Remarks", "c-status"]]
            .forEach(([t, c]) => cols.append("span").attr("class", c).text(t));

        vis.rowH = 40;
        vis.body = board.append("div").attr("class", "fids-body").style("height", vis.rows.length * vis.rowH + "px")
            .attr("role", "list");
        vis.rowSel = vis.body.selectAll(".flight").data(vis.rows, d => d.country).join("button")
            .attr("type", "button").attr("class", "fids-row flight").attr("role", "listitem")
            .on("click", (e, d) => vis.pick(d.country))
            .on("mousemove", (e, d) => showTooltip(e, vis.tip(d)))
            .on("mouseleave", hideTooltip);

        vis.rowSel.each(function (d) {
            const r = d3.select(this);
            d.timeEl = r.append("span").attr("class", "c-time");
            r.append("span").attr("class", "c-from").html(`<b>${d.city}</b><span lang="ar" class="ar">${d.ar}</span>`);
            r.append("span").attr("class", "c-flight").text(`${d.iso} 104`);
            d.pctEl = r.append("span").attr("class", "c-pct").append("span").attr("class", "pct-val");
            r.append("span").attr("class", "c-papers").text(d.papers.value == null
                ? (d.papers.status === "na" ? "not asked" : "too few") : Math.round(d.papers.value) + "%")
                .classed("is-missing", d.papers.value == null);
            d.castEl = r.append("span").attr("class", "c-cast");
            d.statusEl = r.append("span").attr("class", "c-status").append("span").attr("class", "remark");
        });

        vis.filterCtl = chipGroup(vis.ids.filter, {
            options: [{key: "all", label: "All aged 18–29"}, {key: "women", label: "Young women"}, {key: "men", label: "Young men"}],
            value: "all", className: "chip board-chip",
            onChange: k => { vis.stopPlay(); vis.setFilter(k || "all"); }
        });
        vis.sortCtl = chipGroup(vis.ids.sort, {
            options: [{key: "leave", label: "Most have thought of leaving"}, {key: "papers", label: "Most would go without papers"}],
            value: "leave", className: "chip chip-sm board-chip",
            onChange: k => { vis.sort = k || "leave"; vis.sortCtl.set(vis.sort); vis.layout(true); }
        });
        vis.playBtn = d3.select("#" + vis.ids.play).on("click", () => vis.playing ? vis.stopPlay() : vis.startPlay());
        vis.readout = d3.select("#" + vis.ids.readout);
        vis.pass = d3.select("#" + vis.ids.pass);

        vis.layout(false);
        vis.updateValues(true);
        vis.tickClock();
        setInterval(() => vis.tickClock(), 20000);
    }

    value(d, f = this.filter) { return d[f].value; }

    tickClock() {
        const now = new Date();
        const hm = now.toLocaleTimeString("en-GB", {hour: "2-digit", minute: "2-digit"}).split(":");
        this.clock.html(`${hm[0]}<span class="colon">:</span>${hm[1]}`);
        const start = Math.ceil((now.getHours() * 60 + now.getMinutes() + 5) / 15) * 15;
        this.times = d3.range(this.rows.length).map(i => {
            const m = (start + i * 15) % 1440;
            return String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");
        });
        this.placeTimes();
    }

    placeTimes() {
        if (!this.times || !this.order) return;
        this.rowSel.each(d => d.timeEl.text(this.times[this.order.indexOf(d)]));
    }

    setFilter(k) {
        this.filter = k;
        this.filterCtl.set(k);
        this.updateValues(this.reduce);
    }

    layout(animate) {
        let vis = this;
        const key = vis.sort === "papers" ? d => -(d.papers.value ?? -1) : d => -(d.all.value ?? -1);
        vis.order = vis.rows.slice().sort((a, b) => d3.ascending(key(a), key(b)));
        vis.rowSel.style("transition", animate && !vis.reduce ? null : "none")
            .style("transform", d => `translateY(${vis.order.indexOf(d) * vis.rowH}px)`);
        vis.updateValues(true);
        vis.placeTimes();
    }

    // the pair members (from each country's current pair) who said they have thought about emigrating
    castNames(d) {
        const p = this.cast.pair(d.country);
        if (!p) return "–";                    // Egypt, Syria: on the Wave IX board, but no Wave VIII pair
        const yes = [p.woman, p.man].filter(r => personState(r, "thought_emigrating") === "yes");
        return yes.length ? "✈ " + yes.map(r => this.cast.name(r)).join(", ") : "–";
    }

    updateValues(instant) {
        let vis = this;
        vis.who.html({all: "PASSENGERS: <b>EVERYONE AGED 18–29</b>", women: "PASSENGERS: <b>WOMEN AGED 18–29</b>",
                      men: "PASSENGERS: <b>MEN AGED 18–29</b>"}[vis.filter]);
        vis.rowSel.each(function (d) {
            const v = vis.value(d), i = vis.order.indexOf(d);
            const [st, cls] = statusOf(v);
            flipText(d.pctEl, v == null ? "—" : Math.round(v) + "%", i * 70, instant);
            flipText(d.statusEl, st, i * 70 + 40, instant);
            d.castEl.text(vis.castNames(d));
            d3.select(this).attr("class", "fids-row flight " + cls)
                .classed("is-alt", i % 2 === 1).classed("is-focus", d.country === vis.focus)
                .attr("aria-label", `${d.country}: ${v == null ? "too few respondents" : Math.round(v) + "% have thought about emigrating"}; ` +
                    `without papers: ${d.papers.value == null ? missingText(d.papers, d.country) : Math.round(d.papers.value) + "%"}. ` +
                    `Our pair: ${vis.castNames(d).replace("✈ ", "")}.`);
        });
        vis.updateText();
    }

    tip(d) {
        const r = (lab, c) => `<div class="tt-row"><span>${lab}</span><span>${c.value == null ? missingText(c, d.country) : c.value.toFixed(1) + "% (n=" + c.n + ")"}</span></div>`;
        return `<b>${d.country}</b>${d.airport ? ` · ${d.airport}` : ""}` +
            r("All 18–29", d.all) + r("Women 18–29", d.women) + r("Men 18–29", d.men) + r("Would go without papers", d.papers) +
            (d.airport ? "" : `<div style="margin-top:4px">No working airport: see the note below the board.</div>`);
    }

    startPlay() {
        let vis = this;
        vis.playing = true;
        vis.playBtn.text("❚❚ Stop").attr("aria-pressed", true);
        let f = vis.filter === "women" ? "men" : "women";
        vis.setFilter(f);
        vis.playTimer = setInterval(() => { f = f === "women" ? "men" : "women"; vis.setFilter(f); }, 3200);
    }
    stopPlay() {
        this.playing = false;
        clearInterval(this.playTimer);
        this.playBtn.text("▶ Flip women ↔ men").attr("aria-pressed", false);
    }

    // a row picked on the board: Egypt and Syria (Wave IX only) have no pair, so they are shown here without moving the page's focus
    pick(country) {
        this.picked = this.cast.pair(country) ? null : country;
        if (this.picked) { this.focus = country; this.updateValues(true); }
        this.dispatcher.call("focus", null, {country});
    }

    setFocus(state) {
        if (this.state && state.country !== this.state.country) this.picked = null;
        this.focus = this.picked || state.country;
        this.state = state;
        this.updateValues(true);
    }

    updateText() {
        let vis = this;
        const d = vis.rows.find(r => r.country === vis.focus);
        if (!d && vis.state) {
            vis.readout.html(`<strong>${vis.focus}</strong> was not part of Wave IX, so it has no flight on this board. Press a row to print its boarding pass.`);
            return;
        }
        if (!d || !vis.state) return;
        const c = d.country;
        const w = vis.cast.person(vis.state.woman), m = vis.cast.person(vis.state.man);
        const said = r => `${vis.cast.name(r)} ${personState(r, "thought_emigrating") === "yes" ? "has" : "has not"}`;
        const pap = d.papers.value == null ? `The “without papers” question was ${d.papers.status === "na" ? `not asked in ${c}` : "answered by too few"}.`
            : `Of those, <strong>${Math.round(d.papers.value)}%</strong> would go even without the required papers.`;
        vis.readout.html(`In <strong>${c}</strong>, <strong>${shareText(d.all, c)}</strong> of 18–29 year olds have thought about
            emigrating (women ${shareText(d.women, c)}, men ${shareText(d.men, c)}). ${pap}
            ${c === vis.state.country ? `${said(w)} thought about it; ${said(m)} (their own Wave VIII answers).` : ""}`);
        vis.drawPass(d);
    }

    bars(rows, key) {
        const max = d3.max(rows, r => r.share) || 1;
        return rows.map(r => `<div class="pb-row"><span>${r[key]}</span><i style="--w:${(r.share / max * 100).toFixed(0)}%"></i><b>${Math.round(r.share)}%</b></div>`).join("");
    }

    drawPass(d) {
        let vis = this;
        const v = d.all.value;
        const seats = v == null ? null : Math.round(v / 10);
        const [stamp, stampCls] = statusOf(v);
        const isNew = vis.passCountry !== d.country;
        vis.passCountry = d.country;
        const active = document.activeElement?.closest?.("#" + vis.ids.pass) ? document.activeElement.dataset.ctl : null;
        const reasons = vis.reasons.filter(r => r.country === d.country && r.share != null).sort((a, b) => b.share - a.share).slice(0, 4);
        const dests = vis.dests.filter(r => r.country === d.country && r.share != null).sort((a, b) => b.share - a.share).slice(0, 4);
        const nR = reasons[0]?.n, nD = dests[0]?.n;

        const seed = d.country.split("").reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7);
        const rnd = d3.randomLcg((seed % 1000) / 1000);
        let x = 0;
        const bars = [];
        while (x < 120) { const w = 1 + Math.floor(rnd() * 3); if (rnd() > .35) bars.push(`<rect x="${x}" width="${w}" height="34"/>`); x += w + 1; }
        const seatSvg = (i) => `<svg viewBox="0 0 20 22" class="seat" data-i="${i}" aria-hidden="true">
            <path d="M5 2h8a2 2 0 0 1 2 2v9H3V4a2 2 0 0 1 2-2Z"/><path d="M2 13h16v4H2zM4 17v4M16 17v4"/></svg>`;
        const route = d.airport
            ? `<b>${d.code}</b><span>${d.airport}</span>`
            : `<b>AMM</b><span>No airport at home: over the Allenby Bridge, then from Amman</span>`;
        const options = vis.rows.map(r => r.country).sort()
            .map(c => `<option value="${c}" ${c === d.country ? "selected" : ""}>${c}</option>`).join("");
        const top = dests[0];
        const pair = vis.cast.pair(d.country);
        const own = r => personState(r, "thought_emigrating") === "yes"
            ? `<li><b>${vis.cast.name(r)}</b>: ${r.emig_reasons || "no reason given"} → ${r.destinations || "no destination given"}</li>`
            : `<li><b>${vis.cast.name(r)}</b> has not thought about emigrating</li>`;

        vis.pass.html(`
          <div class="pass ${isNew ? "is-new" : ""}" role="group" aria-label="Boarding pass for young people from ${d.country}">
            <div class="pass-main">
              <div class="pass-top"><span>Boarding pass · ages 18–29</span><span lang="ar" class="ar">بطاقة صعود</span></div>
              <div class="pass-route">
                <label class="pass-place"><small>From ▾</small>
                  <select data-ctl="country" aria-label="Passenger's country">${options}</select>
                  ${route}</label>
                <svg class="pass-plane" viewBox="0 0 64 24" aria-hidden="true"><path d="M2 12h44" stroke-dasharray="3 4"/>
                  <path class="plane" d="M50 12l-6-8h4l8 7h5a1.5 1.5 0 0 1 0 2h-5l-8 7h-4l6-8Z"/></svg>
                <div class="pass-place"><small>Most named destination</small><b>${top ? top.destination.toUpperCase().slice(0, 3) : "???"}</b>
                  <span>${top ? `${top.destination}: ${Math.round(top.share)}% of those who have thought about leaving` : "too few respondents"}</span></div>
              </div>
              <div class="pass-fields pass-bars">
                <div><small>Reasons for travel${nR ? ` (n=${nR})` : ""}</small>${reasons.length ? vis.bars(reasons, "reason") : "<p>too few respondents</p>"}</div>
                <div><small>Where to${nD ? ` (n=${nD})` : ""}</small>${dests.length ? vis.bars(dests, "destination") : "<p>too few respondents</p>"}</div>
              </div>
              <div class="pass-seats">
                <small>${seats == null ? "Too few respondents"
                    : `<b>${seats} of every 10</b> young people in ${d.country} have thought about leaving. Hover a seat.`}</small>
                <div class="seat-row">${d3.range(10).map(seatSvg).join("")}</div>
              </div>
              ${pair ? `<div class="pass-own"><small>Our pair, in their own answers (Wave VIII)</small><ul>${own(pair.woman)}${own(pair.man)}</ul></div>`
                : `<div class="pass-own"><small>Our pair</small><p>${d.country} was not in Wave VIII, so there is no pair from it.</p></div>`}
              <div class="pass-stamp ${stampCls}" aria-hidden="true">${stamp}</div>
            </div>
            <div class="pass-stub">
              <small>Seat</small><b class="pass-seat">${seats == null ? "–" : seats + "/10"}</b>
              <p>Reasons and destinations: more than one answer allowed, so shares add up to more than 100%.</p>
              <svg class="barcode" viewBox="0 0 120 34" preserveAspectRatio="none" aria-hidden="true">${bars.join("")}</svg>
            </div>
          </div>`);

        const root = vis.pass;
        root.select("select").on("change", function () { vis.pick(this.value); });
        const seatEls = root.selectAll(".seat")
            .on("mousemove", function (e) {
                const i = +this.dataset.i;
                showTooltip(e, seats == null ? "Too few respondents"
                    : i < seats ? `<b>Seat ${i + 1}</b><div>One of the ${seats} in 10 who have thought about leaving</div>`
                    : `<b>Seat ${i + 1}: empty</b><div>One of the ${10 - seats} in 10 who haven't thought about leaving</div>`);
            })
            .on("mouseleave", hideTooltip);
        requestAnimationFrame(() => seatEls.each(function () {
            const i = +this.dataset.i;
            this.style.transitionDelay = vis.reduce ? "0ms" : `${i * 60}ms`;
            this.classList.toggle("is-on", seats != null && i < seats);
        }));
        if (active) root.select(`[data-ctl="${active}"]`).node()?.focus();
    }
}

// one sound toggle per section; both stay in sync
function soundToggle(id) {
    const btn = d3.select("#" + id);
    const label = () => d3.selectAll(".sound-btn").text(Clink.on ? "🔊 Sound on" : "🔈 Sound off").attr("aria-pressed", Clink.on);
    btn.classed("sound-btn", true).on("click", () => {
        Clink.on = !Clink.on;
        if (Clink.on) { Clink.ensure().resume(); Clink.clack(); }
        label();
    });
    label();
}
