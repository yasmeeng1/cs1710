/*
 * HelpVis - "What to do now?": a few ways to help, each opening its own pop-up with a pixel scene and links.
 *
 *   Give        a jar filling with coins        -> charities working in the region (food, health, refugees, children, local)
 *   Give time   a laptop with chat bubbles      -> remote and local volunteering
 *   Learn       two speech bubbles (ع / A)      -> learn Arabic from displaced tutors; read young people's own answers
 *   Welcome     an open door with a lamp        -> help refugees resettling near you
 *
 * Links go to each organization's own site. We list them as starting points, not endorsements, and say nothing about
 * how effective any of them is. Pop-ups are native <dialog> elements (Esc closes, focus returns to the tile).
 */
const HELP_ACTIONS = [
    {key: "give", title: "Give", line: "Donate to groups already working on the ground.", scene: "jar",
     groups: [
        {label: "Food", links: [["World Food Programme", "https://www.wfp.org/", "food aid in Syria, Lebanon, Palestine and more"]]},
        {label: "Health", links: [["Médecins Sans Frontières", "https://www.msf.org/", "medical care in crises"],
                                  ["International Committee of the Red Cross", "https://www.icrc.org/", "care and protection in conflict"]]},
        {label: "Refugees", links: [["UNHCR", "https://www.unhcr.org/", "the UN refugee agency"],
                                    ["UNRWA", "https://www.unrwa.org/", "services for Palestine refugees"]]},
        {label: "Children", links: [["UNICEF Middle East & North Africa", "https://www.unicef.org/mena/", "children’s health and schooling"],
                                    ["Save the Children", "https://www.savethechildren.net/", "children in crises"]]},
        {label: "Local groups", links: [["Lebanese Red Cross", "https://www.redcross.org.lb/", "ambulances and blood services in Lebanon"],
                                        ["Palestine Red Crescent Society", "https://www.palestinercs.org/", "emergency care in Palestine"],
                                        ["Anera", "https://www.anera.org/", "relief and jobs in Palestine, Lebanon and Jordan"]]}
     ]},
    {key: "time", title: "Give your time", line: "Volunteer your skills, even from far away.", scene: "laptop",
     groups: [
        {label: "Online", links: [["UN Volunteers (online)", "https://app.unv.org/", "remote projects with UN partners"],
                                  ["Translators without Borders", "https://translatorswithoutborders.org/", "translate for humanitarian work"]]},
        {label: "Near you", links: [["International Rescue Committee", "https://www.rescue.org/volunteer", "volunteer with resettled families"]]}
     ]},
    {key: "learn", title: "Learn and connect", line: "Learn from people in the region, and pay them for it.", scene: "talk",
     groups: [
        {label: "Lessons", links: [["NaTakallam", "https://natakallam.com/", "Arabic lessons from refugee and displaced tutors"]]},
        {label: "In their words", links: [["Arab Barometer", "https://www.arabbarometer.org/", "the survey behind this story"]]}
     ]},
    {key: "welcome", title: "Welcome someone", line: "Help a family settling in your city.", scene: "door",
     groups: [
        {label: "Resettlement", links: [["International Rescue Committee", "https://www.rescue.org/volunteer", "mentoring, tutoring, rides"],
                                        ["HIAS", "https://hias.org/", "refugee resettlement and legal help"],
                                        ["UNHCR", "https://www.unhcr.org/", "ways to support refugees"]]}
     ]}
];

// 16 x 12 pixel scenes, one per action (X = accent, o = light, # = dark)
const HELP_SCENES = {
    jar: ["................", "......####......", ".....#....#.....", "....#..oo..#....", "...#........#...", "...#...XX...#...",
          "...#..XXXX..#...", "...#.XXXXXX.#...", "...#XXXXXXXX#...", "...#XXXXXXXX#...", "....########....", "................"],
    laptop: ["................", "..############..", "..#oooooooooo#..", "..#oXXo...oo.#..", "..#oooo..XXXo#..", "..#oo...oooo.#..",
             "..#ooXXXo....#..", "..############..", ".##############.", "################", "................", "................"],
    talk: ["................", ".XXXXXXX........", ".XoooooX........", ".Xo#o#oX........", ".XoooooX..oooooo", ".XXXXXXX..o#o#oo",
           "...XX.....oooooo", "..X.......oooooo", "...........oo...", "............o...", "................", "................"],
    door: ["................", ".......oo.......", "......oooo......", ".....######.....", ".....#XXXX#.....", ".....#X..X#.....",
           ".....#XXXX#.....", ".....#XX.X#.....", ".....#XXXX#.....", ".....#XXXX#.....", "...##########...", "................"]
};

function helpScene(name, cls) {
    const fill = {X: "hp-x", o: "hp-o", "#": "hp-d"};
    let r = "";
    HELP_SCENES[name].forEach((row, y) => [...row].forEach((ch, x) => { if (fill[ch]) r += `<rect class="${fill[ch]}" x="${x}" y="${y}" width="1" height="1"/>`; }));
    return `<svg class="${cls}" viewBox="0 0 16 12" aria-hidden="true" shape-rendering="crispEdges">${r}</svg>`;
}

class HelpVis {

    constructor(id) {
        this.root = d3.select("#" + id).attr("class", "help");
        this.initVis();
    }

    initVis() {
        const vis = this;
        vis.root.html(`<ul class="help-tiles">${HELP_ACTIONS.map((a, i) => `
            <li><button type="button" class="help-tile help-${a.key}" data-help="${a.key}" aria-haspopup="dialog">
              ${helpScene(a.scene, "help-art")}
              <span class="help-num" aria-hidden="true">${i + 1}</span>
              <span class="help-title">${a.title}</span>
              <span class="help-line">${a.line}</span>
            </button></li>`).join("")}</ul>`);
        // one dialog per action, each with its own scene
        HELP_ACTIONS.forEach(a => {
            const dlg = document.createElement("dialog");
            dlg.className = `help-dialog help-${a.key}`;
            dlg.setAttribute("aria-labelledby", `help-h-${a.key}`);
            dlg.innerHTML = `<div class="help-dlg-body">
                <button type="button" class="help-close" aria-label="Close">✕</button>
                <div class="help-dlg-art">${helpScene(a.scene, "help-art-big")}</div>
                <h3 id="help-h-${a.key}">${a.title}</h3>
                <p class="help-dlg-line">${a.line}</p>
                ${a.groups.map(g => `<div class="help-group"><p class="help-group-label">${g.label}</p><ul>${g.links.map(([name, url, what]) =>
                    `<li><a href="${url}" target="_blank" rel="noopener">${name} <span aria-hidden="true">↗</span></a><span>${what}</span></li>`).join("")}</ul></div>`).join("")}
                <p class="help-foot">Starting points, not endorsements: check a charity before you give.</p>
              </div>`;
            document.body.appendChild(dlg);
            let back = null;
            const tile = vis.root.select(`[data-help="${a.key}"]`).node();
            tile.addEventListener("click", () => {
                back = tile;
                if (typeof dlg.showModal === "function") dlg.showModal(); else dlg.setAttribute("open", "");
                dlg.querySelector(".help-close").focus();
            });
            dlg.querySelector(".help-close").addEventListener("click", () => dlg.close());
            dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); });
            dlg.addEventListener("close", () => back?.focus());
        });
    }

    setFocus() {}
}
