/*
 * PixelMapVis - the map of the Arab world at the top of the page.
 *
 * Shapes come from js/pixelmap-data.js (built by data-pipeline/build_pixel_map.mjs): one outline per
 * country with subtly stepped ("8-bit") edges, plus a path of the borders shared between countries.
 * Only Arab League countries are drawn (Somalia is left out); the page background shows through
 * everywhere else.
 *   - surveyed in any of Arab Barometer Waves VI-IX   -> medium beige, labelled, clickable
 *   - Arab country without survey data                -> light beige
 *   - selected country                                -> dark beige; the others dim
 * select(country) zooms and pans so the country fills the map pane (capped for small countries so
 * some neighbours stay in view); select(null) returns to the full regional view.
 * Labels live outside the zoomed group so they keep the same size at every zoom level.
 * Data: data/country_summary.csv, all waves (which waves each country is in, latest youth figure)
 */

// Labels for small countries are drawn beside them with a leader line (offsets in screen pixels),
// whenever the country is too small on screen to hold its own name.
const MAP_CALLOUTS = {
    Lebanon:   {dx: -58, dy: -10, anchor: "end"},
    Palestine: {dx: -58, dy: 10,  anchor: "end"},
    Kuwait:    {dx: 36,  dy: -4,  anchor: "start"},
    Tunisia:   {dx: 40,  dy: -6,  anchor: "start"},
    Jordan:    {dx: 18,  dy: 34,  anchor: "start"}
};
const WAVE_YEARS = {"VI-3 (2021)": "2021", "VII (2021-22)": "2021–22", "VIII (2023-24)": "2023–24", "IX (2025-26)": "2025–26"};

class PixelMapVis {

    // include(country) -> false greys a country out and makes it unclickable (the homepage keeps only countries with a file)
    constructor(parentElement, buttonsElement, summaryAll, waveOrder, onSelect, include) {
        this.include = include;
        this.parentElement = parentElement;
        this.buttonsElement = buttonsElement;
        this.summaryAll = summaryAll;
        this.waveOrder = waveOrder;
        this.onSelect = onSelect;
        this.selected = null;
        this.initVis();
    }

    initVis() {
        let vis = this;
        const M = PIXEL_MAP;
        vis.waves = d3.group(vis.summaryAll, d => d.country);
        vis.names = Object.keys(M.countries);
        vis.isData = n => vis.waves.has(n) && (!vis.include || vis.include(n));
        vis.surveyed = vis.names.filter(n => vis.isData(n)).sort();

        vis.holder = document.getElementById(vis.parentElement);
        vis.svg = d3.select(vis.holder).append("svg")
            .attr("class", "atlas-svg")
            .attr("role", "img")
            .attr("aria-label", "Map of the Arab world. Countries with a Wave IX country file are coloured; the rest are grey. " +
                "Use the country buttons below the map to open one.");

        vis.land = vis.svg.append("g").attr("class", "atlas-land");
        // unsurveyed first, so surveyed countries (and their hover state) sit on top
        const order = vis.names.slice().sort((a, b) => vis.isData(a) - vis.isData(b));
        vis.shapes = vis.land.selectAll("path.atlas-country").data(order, d => d).join("path")
            .attr("class", d => "atlas-country " + (vis.isData(d) ? "is-data" : "is-nodata"))
            .attr("d", d => M.countries[d].d)
            .on("mousemove", (event, d) => showTooltip(event, vis.tooltipHtml(d)))
            .on("mouseleave", hideTooltip)
            .on("click", (event, d) => { if (vis.isData(d)) vis.onSelect(d); });
        vis.land.append("path").attr("class", "atlas-borders").attr("d", M.borders);

        vis.labelLayer = vis.svg.append("g").attr("class", "atlas-labels").attr("aria-hidden", true);
        // the story's pair, standing lightly under their country's name (see setPair)
        vis.pairEl = d3.select(vis.holder).append("div").attr("class", "atlas-pair").attr("aria-hidden", true);
        vis.labels = vis.labelLayer.selectAll("g").data(vis.surveyed, d => d).join("g").attr("class", "atlas-label");
        vis.labels.append("path").attr("class", "atlas-leader");
        vis.labels.append("text").text(d => d);

        // keyboard / touch friendly list of the surveyed countries
        d3.select("#" + vis.buttonsElement).selectAll("button").data(vis.surveyed).join("button")
            .attr("type", "button").attr("class", "atlas-btn")
            .html(d => `${d}<span class="atlas-btn-waves" aria-hidden="true">${vis.waveDots(d)}</span>`)
            .attr("aria-label", d => `Open ${d}: surveyed in ${vis.waves.get(d).length} waves`)
            .on("click", (e, d) => vis.onSelect(d));

        vis.view = null;
        vis.resize();
        new ResizeObserver(() => vis.resize()).observe(vis.holder);
    }

    // ---------- geometry ----------
    size() {
        const r = this.holder.getBoundingClientRect();
        return [Math.max(1, r.width), Math.max(1, r.height)];
    }

    // a view is [centre x, centre y, width] in grid units, as d3.interpolateZoom expects
    fitView([bx0, by0, bx1, by1], pad, minW = 0) {
        const [w, h] = this.size();
        const bw = (bx1 - bx0) * (1 + pad), bh = (by1 - by0) * (1 + pad);
        return [(bx0 + bx1) / 2, (by0 + by1) / 2, Math.max(bw, bh * w / h, minW)];
    }

    overviewView() {
        // fit the land itself, with a little breathing room
        const all = Object.values(PIXEL_MAP.countries).map(c => c.bbox);
        return this.fitView([d3.min(all, b => b[0]), d3.min(all, b => b[1]), d3.max(all, b => b[2]), d3.max(all, b => b[3])], 0.02);
    }

    countryView(name) {
        // padding around the country; never zoom in past ~44 cells (about 10 degrees) so neighbours stay visible
        return this.fitView(PIXEL_MAP.countries[name].bbox, 0.35, 44);
    }

    // Called when the pane changes size (window resize, or the layout opening/closing). Keeps the
    // current selection framed; a zoom that is already running carries on, reading the new size.
    resize() {
        let vis = this;
        const [w, h] = vis.size();
        if (vis.lastSize && vis.lastSize[0] === w && vis.lastSize[1] === h) return;
        vis.lastSize = [w, h];
        vis.svg.attr("viewBox", `0 0 ${w} ${h}`);
        vis.measureLabels();
        if (vis.animating) return;
        vis.apply(vis.selected ? vis.countryView(vis.selected) : vis.overviewView());
    }

    interrupt() { this.svg.interrupt("zoom"); }

    // real rendered width of each name (the label font size changes on phones), plus room for bold
    measureLabels() {
        let vis = this;
        vis.textW = new Map();
        vis.labels.each(function (name) {
            const t = d3.select(this).attr("display", null).select("text").text(name).node();
            vis.textW.set(name, (t.getComputedTextLength() || name.length * 7.4) * 1.08);
        });
    }

    apply(view) {
        let vis = this;
        vis.view = view;
        const [w, h] = vis.size();
        const k = w / view[2], tx = w / 2 - view[0] * k, ty = h / 2 - view[1] * k;
        vis.land.attr("transform", `translate(${tx},${ty}) scale(${k})`);

        // labels: inside the country when it is big enough on screen, otherwise a callout or nothing
        vis.labels.each(function (name) {
            const c = PIXEL_MAP.countries[name];
            const g = d3.select(this);
            const ax = c.c[0] * k + tx, ay = c.c[1] * k + ty;
            const textW = vis.textW.get(name);
            const boxW = (c.bbox[2] - c.bbox[0]) * k, boxH = (c.bbox[3] - c.bbox[1]) * k;
            // irregular shapes are narrower than their box, so ask for a margin
            const fitsInside = boxW * 0.8 > textW + 8 && boxH > 20;
            // on a narrow map the callouts collide, so only the selected country gets one
            const call = (w >= 640 || name === vis.selected) ? MAP_CALLOUTS[name] : null;
            // keep clear of the top edge, where the "Back to map" button sits
            const onScreen = ax > -40 && ax < w + 40 && ay > 30 && ay < h - 8;
            g.attr("display", onScreen && (fitsInside || call) ? null : "none")
                .classed("is-out", !fitsInside);
            if (fitsInside) {
                g.select("text").attr("x", ax).attr("y", ay).attr("dy", "0.35em").attr("text-anchor", "middle").text(name);
                g.select("path").attr("d", null);
            } else if (call) {
                const lx = ax + call.dx, ly = ay + call.dy;
                g.select("text").attr("x", lx).attr("y", ly).attr("dy", "0.35em").attr("text-anchor", call.anchor).text(name);
                const ex = lx + (call.anchor === "end" ? 4 : -4);
                g.select("path").attr("d", `M${ex},${ly}L${ax},${ay}`);
            }
        });
        vis.placePair(k, tx, ty);
    }

    // the pair we follow: two small portraits under their country's label; hidden when off-screen
    setPair(country, html, title) {
        this.pairCountry = country;
        this.pairEl.html(html).attr("title", title);
        if (this.view) this.apply(this.view);
    }

    placePair(k, tx, ty) {
        const c = this.pairCountry && PIXEL_MAP.countries[this.pairCountry];
        if (!c) { this.pairEl.style("display", "none"); return; }
        const [w, h] = this.size();
        const x = c.c[0] * k + tx, y = c.c[1] * k + ty + 11;
        const on = x > 10 && x < w - 10 && y > 10 && y < h - 30;
        this.pairEl.style("display", on ? null : "none").style("left", `${x}px`).style("top", `${y}px`);
    }

    zoomTo(view, duration) {
        let vis = this;
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        vis.interrupt();
        if (reduce || !vis.view || duration === 0) { vis.apply(view); return; }
        const interp = d3.interpolateZoom(vis.view, view);
        vis.animating = true;
        vis.svg.transition("zoom").duration(duration ?? Math.min(1400, Math.max(650, interp.duration * 0.9)))
            .ease(d3.easeCubicInOut)
            .tween("zoom", () => t => vis.apply(interp(t)))
            .on("end interrupt", () => { vis.animating = false; });
    }

    // ---------- selection ----------
    select(country, duration) {
        let vis = this;
        vis.resize();            // the caller may just have changed the layout; re-read the pane size first
        vis.selected = country;
        vis.shapes.classed("is-selected", d => d === country);
        vis.land.classed("has-selection", !!country);
        vis.labels.classed("is-selected", d => d === country);
        vis.labelLayer.classed("has-selection", !!country);
        d3.select("#" + vis.buttonsElement).selectAll("button").attr("aria-pressed", d => d === country);
        // the selected shape goes on top so its full outline shows over its neighbours' borders
        if (country) vis.shapes.filter(d => d === country).raise();
        vis.land.select(".atlas-borders").raise();
        vis.zoomTo(country ? vis.countryView(country) : vis.overviewView(), duration);
    }

    // ---------- text ----------
    waveDots(country) {
        const have = new Set(this.waves.get(country).map(d => d.wave));
        return this.waveOrder.map(w => have.has(w) ? "■" : "□").join("");
    }

    latest(country) {
        const rows = this.waves.get(country) || [];
        return rows.slice().sort((a, b) => this.waveOrder.indexOf(b.wave) - this.waveOrder.indexOf(a.wave))
            .find(d => d.youth_wants_leave != null);
    }

    tooltipHtml(country) {
        let vis = this;
        const label = country === "W. Sahara" ? "Western Sahara" : country;
        if (!vis.isData(country)) {
            return `<b>${label}</b><div class="tt-row"><span>${vis.waves.has(country)
                ? "Not in Wave IX (2025–26), so no country file" : "Not surveyed by Arab Barometer"}</span></div>`;
        }
        const have = new Set(vis.waves.get(country).map(d => d.wave));
        const l = vis.latest(country);
        return `<b>${label}</b>
            <div class="tt-row"><span>Surveyed</span><span>${vis.waveOrder.filter(w => have.has(w)).map(w => WAVE_YEARS[w]).join(", ")}</span></div>
            ${l ? `<div class="tt-row"><span>Ages 18–29 who have thought about leaving (${WAVE_YEARS[l.wave]})</span><span>${Math.round(l.youth_wants_leave)}%</span></div>` : ""}
            <div class="tt-row"><span>${vis.selected === country ? "Open in the country file" : "Click to open its country file"}</span></div>`;
    }
}
