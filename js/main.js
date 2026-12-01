/*
 * main.js - loads the cleaned tables, builds the cast and every chapter's charts, wires up the shared
 * focus state {country, woman, man}, and writes the chapter text from the data so every number on the page is live.
 * Chapters: Wave VIII (2023-24). Exceptions: the departures board (Wave IX, data/w9/: more countries, and every one was
 * asked "without papers") and the homepage map's country files (Wave IX). Missing values are blank: "too few
 * respondents" (n < 50) or "not asked in [country]".
 */
const W8 = "VIII (2023-24)";
const tooltip = d3.select("#tooltip");

function showTooltip(event, html) {
    tooltip.attr("hidden", null).html(html);
    const node = tooltip.node(), pad = 14;
    let x = event.clientX + pad, y = event.clientY + pad;
    if (x + node.offsetWidth > window.innerWidth - 8) x = event.clientX - node.offsetWidth - pad;
    if (y + node.offsetHeight > window.innerHeight - 8) y = event.clientY - node.offsetHeight - pad;
    tooltip.style("left", x + "px").style("top", y + "px");
}
function hideTooltip() { tooltip.attr("hidden", true); }

const pct = v => Math.round(v) + "%";
// numbers become numbers, blanks become null ("too few respondents" / "not asked", never 0), text stays text
const NUMERIC = /^-?\d+(\.\d+)?$/;
const num = d => {
    for (const k in d) {
        const v = d[k];
        if (v === "") d[k] = null;
        else if (v != null && NUMERIC.test(v.trim())) d[k] = +v;
    }
    return d;
};

// Over file:// browsers block d3.csv, so fall back to the copy in js/data-embedded.js
const loadCsv = path => location.protocol === "file:" && typeof EMBEDDED_CSV !== "undefined"
    ? Promise.resolve(d3.csvParse(EMBEDDED_CSV[path], num))
    : d3.csv(path, num);

// Headlines for the opening popup: real headlines (exact titles) about the story's countries, with outlet and date.
// [country, headline, "Outlet · date", article link, photo, photo caption + credit, photo page]. The photos are freely
// licensed Wikimedia Commons images of the place or subject, not the articles' own photos; credits on the About section.
const FEED_HEADLINES = [
    ["Lebanon", "Cash is king in Lebanon as banks atrophy", "Reuters · Jan 31, 2023",
     "https://www.kitco.com/news/off-the-wire/2023-01-31/cash-king-lebanon-banks-atrophy",
     "img/headlines/h01.jpg", "A 1,000-pound note. Photo: Grachifan, CC BY-SA 4.0, Wikimedia Commons", "https://commons.wikimedia.org/wiki/File:1000_Lebanese_pounds_banknote.jpg"],
    ["Tunisia", "More boats sink off Tunisia’s coast, killing 29 asylum seekers", "Al Jazeera · Mar 26, 2023",
     "https://www.aljazeera.com/news/2023/3/26/another-boat-sinks-off-tunisia-killing-19-african-asylum-seekers",
     "img/headlines/h02.jpg", "Arrivals at Lampedusa’s reception centre, 2008. Photo: European Commission, CC BY 4.0, Wikimedia Commons", "https://commons.wikimedia.org/wiki/File:P0146700005H.jpg"],
    ["Iraq", "Iraq’s electric grid hit by fire, explosions amid scorching heat", "Al Jazeera · Jul 30, 2023",
     "https://www.aljazeera.com/news/2023/7/30/iraqs-electric-grid-hit-by-fire-explosions-amid-scorching-heat",
     "img/headlines/h03.jpg", "Dora power plant, Baghdad, 2007. Photo: Jonathan Doti, U.S. Air Force, Public domain, Wikimedia Commons", "https://commons.wikimedia.org/wiki/File:Power_plant_in_Dora.jpg"],
    ["Kuwait", "Political turmoil in Kuwait as emir dissolves parliament", "Al Jazeera · May 11, 2024",
     "https://www.aljazeera.com/news/2024/5/11/political-turmoil-in-kuwait-as-emir-dissolves-parliament",
     "img/headlines/h04.jpg", "Kuwait’s National Assembly chamber, 2021. Photo: U.S. Department of State, Public domain, Wikimedia Commons", "https://commons.wikimedia.org/wiki/File:Secretary_Blinken_Tours_the_Kuwaiti_National_Assembly_and_Meets_with_Speaker_of_the_Kuwaiti_National_Assembly_Marzouq_Ali_Mohammed_Al-Ghanim_(51345871621).jpg"],
    ["Jordan", "Jordanians continue fuel protests day after ‘rioting’", "Al Jazeera · Dec 16, 2022",
     "https://www.aljazeera.com/news/2022/12/16/jordan-protests-spread-over-rising-fuel-price",
     "img/headlines/h05.jpg", "A fuel station in Amman, 2021. Photo: Fallaner, CC BY-SA 4.0, Wikimedia Commons", "https://commons.wikimedia.org/wiki/File:Jordan_2021_P039_Amman_JoPetrol_station.jpg"],
    ["Palestine", "High risk of famine amid Israel’s war on Gaza and aid restrictions", "Al Jazeera · Jun 26, 2024",
     "https://www.aljazeera.com/gallery/2024/6/26/high-risk-of-famine-amid-israels-war-on-gaza-and-aid-restrictions",
     "img/headlines/h06.jpg", "Jordanian aid loaded for an airdrop over Gaza, March 2024. Photo: U.S. Air Force, Staff Sgt. Caleb Roland, Public domain, Wikimedia Commons", "https://commons.wikimedia.org/wiki/File:AFCENT_delivers_Jordanian_humanitarian_aid_to_Gaza_(8292260).jpg"],
    ["Morocco", "Gen Z protesters rally across Morocco demanding health, education reforms", "Al Jazeera · Sep 29, 2025",
     "https://www.aljazeera.com/news/2025/9/29/gen-z-protesters-rally-across-morocco-demanding-health-education-reforms",
     "img/headlines/h07.jpg", "GenZ 212 protest outside parliament, Rabat, 2025. Photo: Mounir Neddi, CC BY-SA 4.0, Wikimedia Commons", "https://commons.wikimedia.org/wiki/File:GenZ_212_demonstrations_in_Rabat_01.jpg"],
    ["Mauritania", "EU signs agreement to help Mauritania stop Europe-bound migrants", "Africanews · Mar 8, 2024",
     "https://www.africanews.com/2024/03/08/eu-signs-agreement-to-help-mauritania-stop-europe-bound-migrants/",
     "img/headlines/h08.jpg", "A fishing pirogue, Nouakchott, 2019. Photo: Ben Kawam, CC BY-SA 4.0, Wikimedia Commons", "https://commons.wikimedia.org/wiki/File:Pirogue_de_Nouakchott.jpg"],
    ["Lebanon", "Year in review: Lebanon ends crisis-filled 2023 on the precipice of war", "Arab News · Dec 2023",
     "https://www.arabnews.com/node/2433246",
     "img/headlines/h09.jpg", "Beirut port silos after the 2020 explosion. Photo: Camille Ammoun, CC BY-SA 4.0, Wikimedia Commons", "https://commons.wikimedia.org/wiki/File:CAMILLE_AMMOUN_-_SUBSIDENCE_-_SILO_3.jpg"],
    ["Tunisia", "Tunisia recovers bodies of 13 migrants after boat sinks off coast", "Al Jazeera · Jul 13, 2023",
     "https://www.aljazeera.com/news/2023/7/13/tunisia-recovers-bodies-of-13-migrants-after-boat-sinks-off-coast",
     "img/headlines/h10.jpg", "Coast guard boat, Lampedusa, 2008. Photo: European Commission, CC BY 4.0, Wikimedia Commons", "https://commons.wikimedia.org/wiki/File:P0146700008H.jpg"],
    ["Jordan", "Jordan’s truckers struggle to get by, sparking protests, violence", "Al Jazeera · Dec 22, 2022",
     "https://www.aljazeera.com/news/2022/12/22/jordans-truckers-struggle-to-get-by-sparking-protests-violence",
     "img/headlines/h11.jpg", "A service station on Jordan’s Desert Highway, 2009. Photo: Daniel Case, CC BY-SA 3.0, Wikimedia Commons", "https://commons.wikimedia.org/wiki/File:Manaseer_station_along_Desert_Highway_in_Jordan_near_Wadi_Rum.jpg"],
    ["Mauritania", "More than 10,000 migrants died in 2024 trying to reach Spain by sea, aid group says", "NPR · Dec 27, 2024",
     "https://www.npr.org/2024/12/27/nx-s1-5240838/migrants-deaths-report-africa-spain-canary-islands",
     "img/headlines/h12.jpg", "The fishing port of Nouakchott, on the Atlantic, 2007. Photo: Hugues, CC BY-SA 2.0, Wikimedia Commons", "https://commons.wikimedia.org/wiki/File:Port_de_peche_Nouakchott.jpg"]
];


Promise.all([
    loadCsv("data/indicators.csv"),
    loadCsv("data/not_asked.csv"),
    loadCsv("data/respondents.csv"),
    loadCsv("data/headscarf.csv"),
    loadCsv("data/top_problems.csv"),
    loadCsv("data/country_summary.csv"),
    loadCsv("data/modal_match.csv"),
    loadCsv("data/what_works.csv"),
    loadCsv("data/gender_norms_perceived.csv"),
    loadCsv("data/emig_reasons.csv"),
    loadCsv("data/emig_destinations.csv"),
    loadCsv("data/parents_future.csv"),
    loadCsv("data/emigration_by_education_age.csv"),
    loadCsv("data/emigration_by_age.csv"),
    loadCsv("data/emigration_by_education.csv"),
    loadCsv("data/main_message_check.csv"),
    loadCsv("data/person_profiles.csv"),
    loadCsv("data/map_country_summary.csv"),     // all waves: which countries the map's files cover (Waves VI-3 to IX)
    loadCsv("data/pressures_w9.csv"),            // Wave IX pressures for the country files
    loadCsv("data/w9/indicators.csv"),           // Wave IX, departures board only
    loadCsv("data/w9/not_asked.csv"),
    loadCsv("data/w9/emig_reasons.csv"),
    loadCsv("data/w9/emig_destinations.csv")
]).then(([indicators, notAsked, respondents, headscarf, problems, summary, modal, whatWorks, norms, reasons, dests,
          future, eduAge, age, education, check, profiles, mapSummary, pressures, ind9, na9, reasons9, dests9]) => {

    // headscarf shares must be set before the first portrait is drawn
    setHeadscarfShares(headscarf);
    const store = new Store(indicators, notAsked);
    const store9 = new Store(ind9, na9);            // Wave IX: the departures board (Chapter 5) only
    const cast = new Cast(respondents);
    window.__cast = cast;   // read-only handle for checks in the browser console
    const dispatcher = d3.dispatch("focus");
    const countries = store.countries;
    const sum8 = new Map(summary.filter(d => d.wave === W8).map(d => [d.country, d]));
    const rows8 = countries.map(c => sum8.get(c));
    const total = d3.sum(rows8, d => d.n);
    d3.selectAll("#hook-total, #methods-total").text(total.toLocaleString("en-US"));

    const AGE2 = [{group: "18-29", label: "Ages 18–29", color: "var(--young)"}, {group: "50+", label: "Ages 50+", color: "var(--old)"}];

    // ---------- HOME: map + Wave IX country file ----------
    const MAP_WAVES = ["VI-3 (2021)", "VII (2021-22)", "VIII (2023-24)", "IX (2025-26)"];
    const countryFile = new CountryFile("country-file", {summary: mapSummary, pressures});
    // the whole file is scaled to fit beside the map on desktop, so its four scenes never need scrolling
    const cfRoot = document.getElementById("country-file");
    const cfFit = document.createElement("div");
    cfFit.className = "cf-fit";
    while (cfRoot.firstChild) cfFit.appendChild(cfRoot.firstChild);
    cfRoot.appendChild(cfFit);
    const fitFile = () => {
        cfFit.style.zoom = 1;
        if (cfRoot.hidden || window.innerWidth < 900) return;
        const need = cfFit.scrollHeight, have = cfRoot.clientHeight;
        if (need > have && have > 0) cfFit.style.zoom = Math.max(0.6, (have - 4) / need).toFixed(3);
    };
    window.addEventListener("resize", fitFile);
    const layout = d3.select("#atlas-layout");
    const isOpen = () => layout.classed("is-open");
    const selectCountry = (country, fromFocus) => {
        layout.classed("is-open", true);
        d3.select("#home").classed("is-open", true);
        d3.select("#country-file").attr("hidden", null);
        d3.select("#atlas-back").attr("hidden", null);
        countryFile.setCountry(country);
        requestAnimationFrame(fitFile);
        pixelMap.select(country);
        // the chapters follow the chosen country (all nine Wave IX countries)
        if (!fromFocus && sum8.has(country)) dispatcher.call("focus", null, {country});
    };
    const backToMap = () => {
        layout.classed("is-open", false);
        d3.select("#home").classed("is-open", false);
        d3.select("#country-file").attr("hidden", true);
        d3.select("#atlas-back").attr("hidden", true);
        pixelMap.select(null);
    };
    // only the Wave IX countries have a country file; every other country is greyed out
    const inW9 = new Set(mapSummary.filter(d => d.wave === "IX (2025-26)").map(d => d.country));
    const pixelMap = new PixelMapVis("pixel-map", "pixel-buttons", mapSummary, MAP_WAVES, c => selectCountry(c, false), c => inW9.has(c));
    d3.select("#atlas-back").on("click", backToMap);
    const smooth = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
    d3.select("#home-scroll").on("click", e => { e.preventDefault(); document.getElementById("cast").scrollIntoView({behavior: smooth(), block: "start"}); });

    // About the data: a dialog, opened from the footer or "Data" in the chapter bar (Esc or ✕ closes it)
    const aboutDlg = document.getElementById("about-dialog");
    let aboutReturn = null;
    const openAbout = () => {
        aboutReturn = document.activeElement;
        if (typeof aboutDlg.showModal === "function") aboutDlg.showModal(); else aboutDlg.setAttribute("open", "");
        aboutDlg.querySelector("[data-about-close]").focus();
    };
    const closeAbout = () => { if (aboutDlg.open) aboutDlg.close(); };
    aboutDlg.addEventListener("close", () => aboutReturn?.focus?.());
    aboutDlg.addEventListener("click", e => { if (e.target === aboutDlg) closeAbout(); });   // click on the backdrop
    document.querySelectorAll("[data-about-open]").forEach(b => b.addEventListener("click", openAbout));
    document.querySelectorAll("[data-about-close]").forEach(b => b.addEventListener("click", closeAbout));

    // the chapter bar: the pair walks along it as the reader scrolls; click a chapter to jump
    const journey = new Journey("journey", [
        {id: "cast", label: "The pair"}, {id: "basics", label: "Basics"}, {id: "home-problems", label: "At home"},
        {id: "trust", label: "Trust"}, {id: "jobs", label: "Jobs"}, {id: "voice", label: "Voice"}, {id: "square", label: "Square"}, {id: "gender", label: "Gender"},
        {id: "exit", label: "Exit"}, {id: "build", label: "Would they leave?"}, {id: "future", label: "Future"}, {id: "act", label: "Act"}, {id: "methods", label: "Data", action: () => openAbout()}
    ], "home");

    // ---------- THE PAIR ----------
    const strip = new CastStrip({strip: "cast-strip", pair: "cast-pair", colorBy: "cast-color", legend: "cast-legend",
        tabs: "cast-tabs", take: "cast-take", source: "cast-source", live: "cast-live"}, cast, dispatcher, store);

    // ---------- 1 BASICS ----------
    // the souq, 4 pm (js/souq.js on js/scene.js)
    const souq = makeSouq(store, cast, dispatcher);

    // what they see at home: the most important problem, as petals (ages 18-29)
    const prob18 = problems.filter(d => d.wave === W8 && d.group === "18-29");
    const petals = new PetalVis("petal-main", "petal-legend", "petal-multiples", prob18, dispatcher);
    // who they trust: coin jars (all ages)
    const jars = new CoinJarVis({chart: "jar-chart", picker: "jar-picker", coin: "jar-coin", result: "jar-result", shelf: "jar-shelf"},
        rows8, dispatcher);

    // ---------- 2 JOBS ----------
    const jobsPair = new PairNote("jobs-pair", cast, {indicators: ["unemployed", "wasta_job"]});
    // job notice: wasta and bribe on the SAME footing (top two answers each). Bribe = the pipeline's bribe_job (often or
    // sometimes). Wasta "frequently or sometimes" comes from respondents.csv: the 18-29 half-sample asked Q270_1, weighted.
    const WASTA_VALID = new Set(["Frequently", "Sometimes", "Rarely", "Never"]), WASTA_YES = new Set(["Frequently", "Sometimes"]);
    const wastaFS = new Map(countries.map(c => {
        if (!store.asked(c, "wasta_job")) return [c, {value: null, n: 0, status: "na"}];
        const rows = respondents.filter(r => r.country === c && WASTA_VALID.has(r.wasta_job));
        const W = d3.sum(rows, r => r.wt);
        if (rows.length < 50) return [c, {value: null, n: rows.length, status: "few"}];
        return [c, {value: 100 * d3.sum(rows.filter(r => WASTA_YES.has(r.wasta_job)), r => r.wt) / W, n: rows.length, status: "ok"}];
    }));
    const jobCells = c => ({wasta: wastaFS.get(c), bribe: store.get(c, "18-29", "bribe_job")});
    const wastaChart = new JobNoticeVis({root: "job-notice"}, {countries, get: jobCells}, dispatcher);

    // ---------- 3 VOICE ----------
    // the polling station, the ballot boxes up close, then the square (js/polls.js)
    const polls = makePolls(store, cast, dispatcher);
    const boxes = new BallotBoxes({root: "bb-booths", compare: "bb-compare", action: "bb-open", note: "bb-note"}, store, dispatcher);
    const square = makeSquare(store, cast, dispatcher);

    // ---------- 4 GENDER ----------
    // the House of Authority: four rooms, three crowds of 100 figures (1% of a weighted share each)
    const house = new HouseVis({root: "house"}, store, dispatcher);
    const genderPair = new PairNote("gender-pair", cast, {indicators: [house.room]});

    // ---------- 5 EXIT ----------
    const board = new DeparturesVis({board: "departures", filter: "board-filter", sort: "board-sort", play: "board-play",
        readout: "board-readout", pass: "boarding-pass"}, {store: store9, cast, reasons: reasons9, destinations: dests9}, dispatcher);   // Wave IX
    soundToggle("board-sound");

    // would they leave? build a person (pixel street)
    const age8 = age.filter(d => d.wave === W8), edu8 = education.filter(d => d.wave === W8);
    const builder = new PersonVis("builder", {summary: sum8, age: age8, education: edu8,
        check: check.filter(d => d.wave === W8), profiles: profiles.filter(d => d.wave === W8)}, dispatcher);

    // ---------- 6 FUTURE ----------
    const futureChart = new FutureVis({chart: "future-chart", toggle: "future-toggle", pair: "future-pair"}, future, cast, dispatcher);
    const ladder = new GenerationLadder("future-ladder", store);

    // ---------- WHAT TO DO NOW? how to help (charities) ----------
    const help = new HelpVis("help");

    // ---------- headline sources (About the data) ----------
    d3.select("#headline-sources").selectAll("li").data(FEED_HEADLINES).join("li")
        .html(([tag, text, src, url, img, credit, photoPage]) => `<span class="hs-tag">${tag}</span> “${text}” <span class="hs-src">${src}</span>
            <a href="${url}" target="_blank" rel="noopener">article</a><br><span class="hs-photo">${credit}
            (<a href="${photoPage}" target="_blank" rel="noopener">photo</a>)</span>`);

    // ---------- chapter text (region-wide) ----------
    const count = (ind, a, b, dir = 1) => {
        const ok = countries.filter(c => store.value(c, a, ind) != null && store.value(c, b, ind) != null);
        return {k: ok.filter(c => dir * (store.value(c, a, ind) - store.value(c, b, ind)) > 0).length, n: ok.length};
    };
    const range = (ind, g) => d3.extent(countries.map(c => store.value(c, g, ind)).filter(v => v != null));
    const [cMin, cMax] = range("corruption_large", "18-29"), [ccMin, ccMax] = range("cant_cover", "18-29");
    d3.select("#basics-text").html(`Before jobs, votes or leaving: money that runs out, power that cuts, corruption. Between
        <strong>${pct(ccMin)}</strong> and <strong>${pct(ccMax)}</strong> of 18–29s say their household income doesn’t cover its costs, and
        <strong>${pct(cMin)}–${pct(cMax)}</strong> say corruption is widespread. Walk the lane: on these, young people and their parents mostly agree.`);

    // ---------- focus updates ----------
    // shared state {country, woman, man}. A vis may dispatch just {country}; the pair comes from the cast.
    // A dispatch that names a woman and a man makes that pair current.
    let focusState = null;
    const resolveFocus = raw => {
        const p = typeof raw === "string" ? {country: raw} : (raw || {});
        // the board also lists Egypt and Syria (Wave IX); they have no pair (the cast is Wave VIII), so focus stays put
        const country = p.country && cast.pair(p.country) ? p.country : focusState.country;
        if (p.woman && p.man) cast.setPair(country, p.woman, p.man);
        const pair = cast.pair(country);
        return {country, woman: pair.woman.id, man: pair.man.id};
    };
    const CHAPTER_IDS = ["basics", "home-problems", "trust", "jobs", "voice", "square", "gender", "exit", "build", "future"];
    const views = [strip, souq, petals, jars, jobsPair, wastaChart, polls, boxes, square, house, genderPair, board, builder, futureChart, ladder];

    dispatcher.on("focus", raw => {
        const state = focusState = resolveFocus(raw);
        const c = state.country;
        const w = cast.person(state.woman), m = cast.person(state.man);
        views.forEach(v => v.setFocus(state));
        // the pair, lightly, on the homepage map and in its legend
        const pairFaces = `${portraitSVG(w, {size: 20})}${portraitSVG(m, {size: 20})}`;
        pixelMap.setPair(c, pairFaces, `${cast.name(w)} and ${cast.name(m)}, the pair we follow (${c})`);
        journey.setPair(`${portraitSVG(w, {size: 22})}${portraitSVG(m, {size: 22})}`, `${cast.name(w)} and ${cast.name(m)}`);
        // a small tag with the pair on every chapter heading
        d3.selectAll(CHAPTER_IDS.map(id => `#${id} > .slide-inner > .stage-label`).join(", ")).each(function () {
            let tag = d3.select(this).select(".pair-tag");
            if (tag.empty()) tag = d3.select(this).append("span").attr("class", "pair-tag");
            tag.html(`${pairFaces}<span>with ${cast.name(w)} &amp; ${cast.name(m)}</span>`);
        });
        d3.select("#atlas-pair-key").html(`<span class="apk-faces">${pairFaces}</span>${cast.name(w)} and ${cast.name(m)}, the pair we follow`);
        if (isOpen() && pixelMap.selected !== c) selectCountry(c, true);
        writeText(state, w, m);
    });

    // one short line per chapter, about the followed country
    function writeText(state, w, m) {
        const c = state.country, g = (k, grp) => store.get(c, grp, k);
        const top = prob18.filter(d => d.country === c).sort((a, b) => b.share - a.share)[0];
        d3.select("#petal-text").html(top ? `In <strong>${c}</strong>, young people most often name <strong>${top.problem.toLowerCase()}</strong>
            (${pct(top.share)}). Across the region it is the economy or corruption almost everywhere.` : "");
        const s = sum8.get(c);
        d3.select("#trust-text").html(s.trust_Army == null
            ? `<strong>${c}</strong> was not asked the trust questions, so its jars are sealed, not empty.`
            : `In <strong>${c}</strong>, <strong>${pct(s.trust_Army)}</strong> trust the army; only <strong>${pct(s.trust_Government)}</strong> trust the government.`);
        const jc = jobCells(c);
        d3.select("#wasta-text").html(jc.wasta.status === "na"
            ? `<strong>${c}</strong> was not asked about wasta or bribes.`
            : `In <strong>${c}</strong>, <strong>${shareText(jc.wasta, c)}</strong> of 18–29s say a job takes wasta at least sometimes,
               and <strong>${shareText(jc.bribe, c)}</strong> say it takes a bribe. Two questions, two different halves of the sample.`);
        const yv = g("voted", "18-29"), ov = g("voted", "50+");
        d3.select("#voice-text").html(yv.status === "na"
            ? `<strong>${c}</strong> was not asked about voting: its classroom door stays closed. Elsewhere, the young vote far less than their parents.`
            : `In <strong>${c}</strong>, <strong>${shareText(yv, c)}</strong> of 18–29s say they voted in the last parliamentary election;
               <strong>${shareText(ov, c)}</strong> of people 50+ did. ${cast.name(w)}: “${w.voted}”. ${cast.name(m)}: “${m.voted}”.`);
        const vo = g("volunteer", "18-29"), dm = g("democracy_best", "18-29"), ex2 = g("expression_limited", "18-29");
        d3.select("#square-text").html(`Voting is one way to have a say. In <strong>${c}</strong>, ${shareText(vo, c)} of 18–29s volunteer in a
            typical month, ${shareText(ex2, c)} say free speech is limited or not guaranteed, and ${shareText(dm, c)} still say democracy is better
            than other systems.`);
        d3.select("#gender-text").html(house.takeaway(c));
        const ok9 = store9.countries.filter(k => store9.value(k, "18-29 M", "thought_emigrating") != null && store9.value(k, "18-29 F", "thought_emigrating") != null);
        const ex = ok9.filter(k => store9.value(k, "18-29 M", "thought_emigrating") > store9.value(k, "18-29 F", "thought_emigrating")).length;
        d3.select("#exit-text").html(`Young men have thought about leaving more than young women in <strong>${ex} of ${ok9.length}</strong> countries
            (Wave IX, 2025–26). Thinking about it is not the same as going.`);
        const fb = g("life_better_parents", "18-29"), ch = g("children_better", "18-29");
        d3.select("#future-text").html(`Three generations in <strong>${c}</strong>, as its 18–29s see them:`);
    }

    // a new room: new takeaway, and the pair's own answer to that room's statement
    house.onChange = () => {
        genderPair.opts.indicators = [house.room];
        genderPair.setFocus(focusState);
        writeText(focusState, cast.person(focusState.woman), cast.person(focusState.man));
    };

    dispatcher.call("focus", null, {country: cast.order[0]});

    // ---------- opening popup: headlines you click through; skippable (?intro=0 skips it) ----------
    // the people behind the headlines: real 18-29 respondents from each headline's country, in a fixed shuffled order,
    // never the followed pair (they are revealed at the end)
    const byCountry = d3.group(respondents, r => r.country);
    const shuffled = new Map(Array.from(byCountry, ([c, list]) => [c, d3.shuffler(d3.randomLcg(hashString(c) / 4294967296))(list.slice())]));
    const WORK = {"A student": "Student", "A housewife": "Homemaker", "Unemployed": "Looking for work", "Employed": "Employed",
                  "Self-Employed": "Self-employed", "Retired": "Retired", "Other": null};
    const LIFE = {Better: "better than", Same: "about the same as", Worse: "worse than"};
    const people = {
        pair: () => ({country: focusState.country, ...cast.pair(focusState.country)}),
        name: r => cast.name(r),
        pick: (country, k) => {
            const p = cast.pair(focusState.country), skip = new Set([p.woman.id, p.man.id]);
            const list = (shuffled.get(country) || []).filter(r => !skip.has(r.id));
            return list.length ? list[k % list.length] : null;
        },
        card: r => {
            const facts = [WORK[r.unemployed], LIFE[r.life_better_parents] && `Life ${LIFE[r.life_better_parents]} ${r.gender === "Woman" ? "her" : "his"} parents’`,
                r.thought_emigrating === "Yes" ? "Has thought about leaving" : r.thought_emigrating === "No" ? "Has not thought about leaving" : null]
                .filter(Boolean).slice(0, 2);
            return `<div class="hp-face">${portraitSVG(r, {size: 64})}</div>
                <div class="hp-text"><p class="hp-name">${cast.name(r)}</p><p class="hp-who">${r.gender === "Woman" ? "Woman" : "Man"}, 18–29 · ${r.country}</p>
                <ul class="hp-facts">${facts.map(f => `<li>${f}</li>`).join("")}</ul></div>`;
        },
        pairHtml: () => {
            const p = cast.pair(focusState.country);
            return `<div class="hp-pair">${[p.woman, p.man].map(r => `<div class="hp-pair-one">${portraitSVG(r, {size: 88})}
                <span>${cast.name(r)}</span></div>`).join("")}</div>`;
        }
    };

    // after the popup, the reader is on the homepage map
    const popup = new HeadlinePopup("intro", FEED_HEADLINES, total, () => {
        window.scrollTo(0, 0);
        document.querySelector(".home-title").setAttribute("tabindex", "-1");
        document.querySelector(".home-title").focus({preventScroll: true});
    }, people);
    d3.select("#intro-replay").on("click", () => popup.open());
    if (new URLSearchParams(location.search).get("intro") !== "0") popup.open();
}).catch(err => {
    console.error(err);
    d3.select("main").insert("p", ":first-child").attr("class", "wrap note")
        .text("Could not load data. Open this site through a local server (see README), or regenerate js/data-embedded.js.");
});
