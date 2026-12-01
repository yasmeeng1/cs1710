/*
 * EducationVis - "brain drain" view (was Design Draft A). One line per country across three
 * education levels (basic or less -> secondary -> university). Lines that climb mean graduates
 * have thought about emigrating more than the least educated. The focus country is drawn in
 * orange with all three values; hover any line for the numbers and group sizes; click to focus.
 * V5: ages 18-29 where every education group has 50+ respondents; otherwise that country's line uses all ages
 * and is dashed (rows carry allAges: true). dodge() keeps end labels from overlapping.
 * Data: data/emigration_by_education_age.csv (reshaped in main.js to {country, education, wants_leave, n, allAges})
 */
const EDU_LEVELS = ["Basic or less", "Secondary", "University"];

class EducationVis {

    constructor(parentElement, data, dispatcher) {
        this.parentElement = parentElement;
        this.data = data;
        this.dispatcher = dispatcher;
        this.focus = null;
        this.initVis();
    }

    initVis() {
        let vis = this;
        vis.W = 600; vis.H = 340;
        vis.margin = {top: 34, right: 118, bottom: 8, left: 36};
        vis.width = vis.W - vis.margin.left - vis.margin.right;
        vis.height = vis.H - vis.margin.top - vis.margin.bottom;

        vis.svg = d3.select("#" + vis.parentElement).append("svg")
            .attr("viewBox", `0 0 ${vis.W} ${vis.H}`)
            .attr("role", "img").attr("aria-label", "Line chart: desire to emigrate by education level, one line per country")
            .append("g").attr("transform", `translate(${vis.margin.left},${vis.margin.top})`);

        vis.x = d3.scalePoint().domain(EDU_LEVELS).range([0, vis.width]);
        vis.y = d3.scaleLinear().domain([0, 70]).range([vis.height, 0]);

        // light horizontal guides so a reader can still read the level of a line
        vis.svg.append("g").attr("class", "grid").selectAll("line").data([0, 20, 40, 60]).join("line")
            .attr("x1", 0).attr("x2", vis.width).attr("y1", d => vis.y(d)).attr("y2", d => vis.y(d));

        EDU_LEVELS.forEach(l => {
            vis.svg.append("line").attr("class", "slope-axis").attr("x1", vis.x(l)).attr("x2", vis.x(l))
                .attr("y1", 0).attr("y2", vis.height);
            vis.svg.append("text").attr("class", "col-head").attr("x", vis.x(l)).attr("y", -14)
                .attr("text-anchor", l === EDU_LEVELS[0] ? "start" : l === EDU_LEVELS[2] ? "end" : "middle").text(l);
        });
        vis.linesG = vis.svg.append("g");
        vis.wrangleData();
    }

    wrangleData() {
        let vis = this;
        vis.displayData = Array.from(d3.group(vis.data, d => d.country), ([country, rows]) => {
            const pts = EDU_LEVELS.map(level => {
                const r = rows.find(d => d.education === level);
                return {level, v: r ? r.wants_leave : null, n: r ? r.n : 0};
            });
            return {country, pts, allAges: rows[0].allAges, gain: (pts[2].v ?? 0) - (pts[0].v ?? 0)};
        });
        // say out loud which groups are small, so a surprising value (e.g. 0%) is read with care
        const small = vis.data.filter(d => d.n < 100 && d.wants_leave != null)
            .map(d => `${d.country}, ${d.education.toLowerCase()} (n = ${d.n}, ${Math.round(d.wants_leave)}%)`);
        d3.select("#education-note").text(small.length ? `Small groups (fewer than 100 respondents): ${small.join("; ")}. Read with care.` : "");
        // spread end labels so close values (e.g. Palestine / Kuwait) don't overlap
        vis.labelY = idx => dodge(vis.displayData.map(d => ({country: d.country, y: vis.y(d.pts[idx].v ?? 0)})), 13);
        vis.updateVis();
    }

    updateVis() {
        let vis = this;
        const left = vis.labelY(0), right = vis.labelY(2);
        const line = d3.line().defined(p => p.v != null).x(p => vis.x(p.level)).y(p => vis.y(p.v));

        const g = vis.linesG.selectAll(".edu").data(vis.displayData, d => d.country)
            .join(enter => {
                const e = enter.append("g").attr("class", "edu");
                e.append("path").attr("class", "edu-line");
                e.append("g").attr("class", "edu-dots");
                e.append("text").attr("class", "val-label lab-left");
                e.append("text").attr("class", "val-label lab-right");
                e.append("path").attr("class", "edu-hit");
                return e;
            })
            .on("mousemove", (event, d) => showTooltip(event, `<b>${d.country}</b>${d.allAges ? " · all ages" : " · ages 18–29"}` + d.pts.map(p =>
                `<div class="tt-row"><span>${p.level}</span><span>${p.v != null ? p.v.toFixed(1) + "%" : "not measured"} (n=${p.n})</span></div>`).join("") +
                `<div class="tt-row"><span>University − basic</span><span>${d.gain >= 0 ? "+" : "−"}${Math.abs(Math.round(d.gain))} pts</span></div>` +
                (d.pts.some(p => p.n < 100) ? `<div class="note">Small group (n &lt; 100): read with care.</div>` : "")))
            .on("mouseleave", hideTooltip)
            .on("click", (event, d) => vis.dispatcher.call("focus", null, {country: d.country}));

        g.selectAll(".edu-line, .edu-hit").attr("d", d => line(d.pts));
        g.select(".edu-line").classed("is-all-ages", d => d.allAges);
        g.select(".edu-dots").selectAll("circle").data(d => d.pts.filter(p => p.v != null))
            .join("circle").attr("class", "edu-dot").attr("r", 3.5)
            .attr("cx", p => vis.x(p.level)).attr("cy", p => vis.y(p.v));
        g.select(".lab-left").attr("x", -8).attr("y", d => left.get(d.country)).attr("dy", "0.35em")
            .attr("text-anchor", "end").text(d => d.pts[0].v != null ? Math.round(d.pts[0].v) + "%" : "");
        g.select(".lab-right").attr("x", vis.width + 8).attr("y", d => right.get(d.country)).attr("dy", "0.35em")
            .text(d => `${d.pts[2].v != null ? Math.round(d.pts[2].v) + "%" : "–"} ${d.country}${d.allAges ? "*" : ""}`);
        vis.highlight();
    }

    setFocus(state) {

        const country = state.country;   // V5: focus is {country, woman, man}
        this.focus = country;
        this.highlight();
    }

    highlight() {
        let vis = this;
        vis.linesG.selectAll(".edu").classed("is-focus", d => d.country === vis.focus)
            .filter(d => d.country === vis.focus).raise();
        // the focus line also labels its middle and left points
        vis.linesG.selectAll(".edu-mid").remove();
        const f = vis.displayData.find(d => d.country === vis.focus);
        if (f) {
            vis.linesG.selectAll(".edu").filter(d => d.country === vis.focus).append("text")
                .attr("class", "val-label edu-mid").attr("text-anchor", "middle")
                .attr("x", vis.x("Secondary")).attr("y", vis.y(f.pts[1].v ?? 0) - 11)
                .text(f.pts[1].v != null ? Math.round(f.pts[1].v) + "%" : "");
        }
    }
}

// spread labels vertically so close values don't overlap (was in slope.js)
function dodge(items, gap) {
    items.sort((a, b) => a.y - b.y);
    for (let pass = 0; pass < 20; pass++) {
        for (let i = 1; i < items.length; i++) {
            const overlap = gap - (items[i].y - items[i - 1].y);
            if (overlap > 0) { items[i - 1].y -= overlap / 2; items[i].y += overlap / 2; }
        }
    }
    return new Map(items.map(d => [d.country, d.y]));
}
