/*
 * pixelart.js - 8-bit sprites and backgrounds for the "Would they leave?" street scene (js/builder.js).
 *
 * Everything is drawn on a coarse grid and rendered as SVG rects (one rect per horizontal run of one colour),
 * with shape-rendering: crispEdges. Backgrounds use colour ROLES (far, mid, detail, accent, tree...) rather than
 * colours, so CSS can repaint the whole scene for sunny or stormy weather. Muted on purpose: the people and the
 * count are the data; the backdrop is just a sense of place.
 *
 * Illustration only - none of this comes from the survey.
 */
const PX = 4;                    // one pixel = 4 viewBox units
const GRID_W = 225, GRID_H = 85, GROUND_ROW = 72;

// ---------- run-length render: grid of role/colour keys -> SVG rects ----------
function gridToRects(grid, attr, dx = 0, dy = 0) {
    let out = "";
    grid.forEach((row, y) => {
        let x = 0;
        while (x < row.length) {
            const v = row[x];
            if (v == null || v === ".") { x++; continue; }
            let w = 1;
            while (x + w < row.length && row[x + w] === v) w++;
            out += `<rect x="${(x + dx) * PX}" y="${(y + dy) * PX}" width="${w * PX}" height="${PX}" ${attr(v)}/>`;
            x += w;
        }
    });
    return out;
}

// =====================================================================
// People: 12 x 22 sprites = an 8-row head + a 14-row body
// =====================================================================
const HEADS = {
    bare: ["............", "....HHHH....", "...HHHHHH...", "...HSSSSH...", "...SKSSKS...", "...SSSSSS...", "....SSSS....", ".....SS....."],
    beard: ["............", "....HHHH....", "...HHHHHH...", "...HSSSSH...", "...SKSSKS...", "...HSSSSH...", "....HHHH....", ".....SS....."],
    long: ["....HHHH....", "...HHHHHH...", "..HHSSSSHH..", "..HSKSSKSH..", "..HSSSSSSH..", "..HHSSSSHH..", "..HH.SS.HH..", "..HH....HH.."],
    cap: ["............", "....DDDD....", "...DDDDDD...", "...HSSSSH...", "...SKSSKS...", "...SSSSSS...", "....SSSS....", ".....SS....."],
    fez: ["....DDDD....", "....DDDDK...", "...DDDDDDK..", "...SSSSSS...", "...SKSSKS...", "...SSSSSS...", "....SSSS....", ".....SS....."],
    ghutra: ["....KKKK....", "...KCCCCK...", "..CCCCCCCC..", "..CSSSSSSC..", "..CSKSSKSC..", "..CSSSSSSC..", "..CCSSSSCC..", "..CCC..CCC.."],
    scarf: ["....CCCC....", "...CCCCCC...", "..CCSSSSCC..", "..CSKSSKSC..", "..CSSSSSSC..", "..CCSSSSCC..", "..CCCCCCCC..", "...CCCCCC..."],
    looseScarf: ["....CCCC....", "...CCCCCC...", "..CCHHHHCC..", "..CSKSSKSC..", "..CSSSSSSC..", "..CCSSSSCC..", "..CC.SS.CC..", "..CC....CC.."],
    hood: [".....AA.....", "....AAAA....", "...AAAAAA...", "..AASSSSAA..", "..ASKSSKSA..", "..ASSSSSSA..", "..AASSSSAA..", "...AAAAAA..."],
    bob: ["....HHHH....", "...HHHHHH...", "..HHSSSSHH..", "..HSKSSKSH..", "..HSSSSSSH..", "..HHSSSSHH..", "...H.SS.H...", "............"],
    turban: ["....CCCC....", "...CCCCCC...", "...CCCCCC...", "...SKSSKS...", "...CCCCCC...", "...CCCCCC...", "....CCCC....", ".....SS....."]
};
const BODIES = {
    robe: ["...AAAAAA...", "..AAAAAAAA..", "..AAAAAAAA..", ".AAAAAAAAAA.", ".AAAAAAAAAA.", ".AAAAAAAAAA.", ".SAAAAAAAAS.",
           "..AAAAAAAA..", "..AAAAAAAA..", "..AAAAAAAA..", "..AAAAAAAA..", "..AAAAAAAA..", "..AAAAAAAA..", "..KK....KK.."],
    cloak: ["...BAAAAB...", "..BBAAAABB..", "..BBAAAABB..", ".BBBAAAABBB.", ".BBBAAAABBB.", ".BBBAAAABBB.", ".SBBAAAABBS.",
            "..BBAAAABB..", "..BBAAAABB..", "..BBAAAABB..", "..BBAAAABB..", "..BBAAAABB..", "..BBAAAABB..", "..KK....KK.."],
    daraa: ["...AAAAAA...", "..AAAAAAAA..", ".AAAABBAAAA.", "AAAAABBAAAAA", "AAAAABBAAAAA", "AAAAAAAAAAAA", "SAAAAAAAAAAS",
            ".AAAAAAAAAA.", ".AAAAAAAAAA.", ".AAAAAAAAAA.", "..AAAAAAAA..", "..AAAAAAAA..", "..AAAAAAAA..", "...KK..KK..."],
    embroidered: ["...AAAAAA...", "..AAEAAEAA..", "..AEAEEAEA..", ".AAAEAAEAAA.", ".EAAAEEAAAE.", ".AAAAAAAAAA.", ".SAAAAAAAAS.",
                  "..AAAAAAAA..", "..AAAAAAAA..", "..AAAAAAAA..", "..AEAEEAEA..", "..EAEAAEAE..", "..EEEEEEEE..", "..KK....KK.."],
    sherwal: ["...WWWWWW...", "..WBBWWBBW..", "..WBBWWBBW..", ".WWBBWWBBWW.", ".WWBBWWBBWW.", ".WWDDDDDDWW.", ".SAAAAAAAAS.",
              "..AAAAAAAA..", "..AAAAAAAA..", "..AAAAAAAA..", "..AAA..AAA..", "..AAA..AAA..", "...AA..AA...", "...KK..KK..."],
    kaftan: ["...AAAAAA...", "..AAEAAEAA..", "..AAAEEAAA..", ".AAAAAAAAAA.", ".AAAAAAAAAA.", ".DDDDDDDDDD.", ".SAAAAAAAAS.",
             "..AAAAAAAA..", "..AEAAAAEA..", "..AEAAAAEA..", "..AEAAAAEA..", "..AEAAAAEA..", "..EEEEEEEE..", "..KK....KK.."],
    melhfa: ["...AAAAAA...", "..AAAAAAAB..", ".AAAAAAABBA.", ".AAAAAABBAA.", ".AAAAABBAAA.", ".AAAABBAAAA.", ".SAABBAAAAS.",
             "..ABBAAAAA..", "..BBAAAAAA..", "..AAAAAAAA..", "..AAAAAAAA..", "..AAAAAAAA..", "..AAAAAAAA..", "...KK..KK..."]
};
// V5: everyday clothes for the cast and the builder (no national or religious dress)
Object.assign(BODIES, {
    tee: ["....SSSS....", "..AAAAAAAA..", ".AAAAAAAAAA.", ".AAAAAAAAAA.", ".SAAAAAAAAS.", ".SAAAAAAAAS.", ".S.AAAAAA.S.",
          "...AAAAAA...", "...DDDDDD...", "...DDDDDD...", "...DDD.DDD..", "...DDD.DDD..", "...DD...DD..", "...KK...KK.."],
    jacket: ["....SSSS....", "..BBAAAABB..", ".BBBAAAABBB.", ".BBBAAAABBB.", ".BBBAAAABBB.", ".SBBAAAABBS.", ".S.BAAAAB.S.",
             "...BBBBBB...", "...DDDDDD...", "...DDDDDD...", "...DDD.DDD..", "...DDD.DDD..", "...DD...DD..", "...KK...KK.."],
    sweater: ["....SSSS....", "..AAEAAEAA..", ".AAAAAAAAAA.", ".AAAAAAAAAA.", ".AAAAAAAAAA.", ".SAAAAAAAAS.", ".SAAAAAAAAS.",
              "...EEEEEE...", "...DDDDDD...", "...DDDDDD...", "...DDD.DDD..", "...DDD.DDD..", "...DD...DD..", "...KK...KK.."],
    dress: ["....SSSS....", "..AAAAAAAA..", ".AAAAAAAAAA.", ".AAAAAAAAAA.", ".SAAAAAAAAS.", ".SAAAAAAAAS.", ".S.AAAAAA.S.",
            "...AAAAAA...", "..AAAAAAAA..", "..AAAAAAAA..", "..AAAAAAAA..", "..AAAAAAAA..", "...SS..SS...", "...KK..KK..."]
});
const SUITCASE = ["..KKK.", "..K.K.", "KKKKKK", "KMMMMK", "KMNNMK", "KMMMMK", "KMMMMK", "KKKKKK"];

// Five traditional outfits per country, each in two colour variants, so ten people look different.
// Women wear a hijab, a looser scarf, or no head covering; men's dress and headwear vary too.
// Colours come from one muted palette so every crowd still reads as one scene.
const GOLD = "#d4b062", RED = "#b3403a", CREAM = "#efe9dc";
const OUTFITS = {
    Tunisia: {label: "the jebba with a red chechia cap, the white sefsari wrap, and embroidered dresses", list: [
        {head: "cap", body: "robe", A: ["#e9dcc3", "#cdbfa3"], D: RED},
        {head: "beard", body: "cloak", A: ["#e9dcc3", "#ddd2bd"], B: ["#5f6f80", "#7b5c49"]},
        {head: "scarf", body: "robe", A: [CREAM, "#e3dccd"], C: [CREAM, "#e3dccd"]},
        {head: "long", body: "embroidered", A: ["#a8463e", "#3f6079"], E: GOLD},
        {head: "looseScarf", body: "kaftan", A: ["#4f7b8c", "#8a5c7b"], E: GOLD, D: GOLD, C: ["#d9c9a9", "#e7d8c1"]}]},
    Morocco: {label: "hooded djellabas with yellow babouches, the red tarboush, and kaftans", list: [
        {head: "hood", body: "robe", A: ["#8b6b4c", "#6f7d5c"], shoe: "#d9b24a"},
        {head: "hood", body: "robe", A: ["#d6c8ad", "#7c6b8f"], shoe: "#d9b24a"},
        {head: "scarf", body: "kaftan", A: ["#3e7a6b", "#9b4150"], E: GOLD, D: GOLD, C: ["#e8d6b0", "#cbbad6"]},
        {head: "long", body: "kaftan", A: ["#6b4b8a", "#2f6a8a"], E: GOLD, D: GOLD},
        {head: "fez", body: "robe", A: [CREAM, "#ddd3c1"], D: RED}]},
    Lebanon: {label: "sherwal trousers with a vest and tarboush, and long embroidered dresses with or without a veil", list: [
        {head: "fez", body: "sherwal", A: ["#2c2c35", "#3b3328"], B: ["#3d3550", "#5b3b2f"], D: RED},
        {head: "beard", body: "sherwal", A: ["#3b3328", "#2c2c35"], B: ["#5b4a3a", "#2f4a5a"], D: "#7d6a40"},
        {head: "scarf", body: "embroidered", A: ["#5c3b5f", "#2f4f6f"], E: GOLD, C: CREAM},
        {head: "long", body: "embroidered", A: ["#8a3b3b", "#3b5a4b"], E: GOLD},
        {head: "long", body: "kaftan", A: ["#c8a36b", "#5a6f8f"], E: "#8a3b3b", D: "#8a3b3b"}]},
    Jordan: {label: "white thobes with the red shemagh and a bisht cloak, and embroidered thobes", list: [
        {head: "ghutra", body: "robe", A: ["#ece6da", "#dcd5c7"], C: "#f3efe6", D: RED, checked: true},
        {head: "ghutra", body: "cloak", A: ["#ece6da", "#e3ddd0"], B: ["#3b2f27", "#6b5541"], C: "#f3efe6", D: RED, checked: true},
        {head: "scarf", body: "embroidered", A: ["#24212a", "#2f3b5a"], E: RED, C: [CREAM, "#b8463f"]},
        {head: "looseScarf", body: "embroidered", A: ["#2f3b5a", "#24212a"], E: GOLD, C: ["#8a4a5a", CREAM]},
        {head: "long", body: "embroidered", A: ["#5a2e3a", "#24212a"], E: RED}]},
    Iraq: {label: "dishdashas with the black-and-white yashmagh, abayas, and embroidered dresses", list: [
        {head: "ghutra", body: "robe", A: ["#aaa49a", "#8c8677"], C: "#eee8dc", D: "#2b2b2b", checked: true},
        {head: "beard", body: "robe", A: ["#c9bfae", "#7e7b8b"]},
        {head: "scarf", body: "robe", A: ["#26242a", "#2f2a33"], C: ["#26242a", "#2f2a33"]},
        {head: "looseScarf", body: "kaftan", A: ["#3f5f6f", "#6b3f5b"], E: GOLD, D: GOLD, C: ["#5b5661", "#a08b6b"]},
        {head: "long", body: "embroidered", A: ["#3b4b6b", "#6b3b3b"], E: GOLD}]},
    Mauritania: {label: "the daraa robe with a turban, and colourful melhfa wraps", list: [
        {head: "turban", body: "daraa", A: ["#86abd3", "#e9e4da"], B: [CREAM, GOLD], C: ["#30488a", CREAM]},
        {head: "beard", body: "daraa", A: ["#40609b", "#d9d2c4"], B: CREAM},
        {head: "scarf", body: "melhfa", A: ["#c9673d", "#3f8a7b"], B: ["#7b3f6c", "#e0b04a"], C: ["#c9673d", "#3f8a7b"]},
        {head: "scarf", body: "melhfa", A: ["#d9a33b", "#8a4b8a"], B: ["#3f6b9b", "#c9673d"], C: ["#d9a33b", "#8a4b8a"]},
        {head: "looseScarf", body: "melhfa", A: ["#4b7bb0", "#b0513b"], B: [GOLD, "#3f8a7b"], C: ["#4b7bb0", "#b0513b"]}]},
    Kuwait: {label: "the white dishdasha with ghutra or shemagh and a bisht cloak, abayas, and the colourful daraa", list: [
        {head: "ghutra", body: "robe", A: ["#f4f1ea", "#e9e4da"], C: "#f7f4ee", shoe: "#6b5040"},
        {head: "ghutra", body: "cloak", A: ["#f4f1ea", "#ece7dd"], B: ["#5a4330", "#2a2622"], C: "#f3efe6", D: RED, checked: true},
        {head: "scarf", body: "kaftan", A: ["#232127", "#2c2830"], E: GOLD, D: ["#232127", "#2c2830"], C: ["#232127", "#2c2830"]},
        {head: "looseScarf", body: "kaftan", A: ["#5b3b5b", "#2f5b5b"], E: GOLD, D: GOLD, C: ["#232127", "#3b3540"]},
        {head: "long", body: "kaftan", A: ["#8b6b9b", "#c98b6b"], E: GOLD, D: GOLD}]},
    Egypt: {label: "the galabeya with an emma turban, galabeyas and abayas, and embroidered Siwa-style dresses", list: [
        {head: "turban", body: "robe", A: ["#e8e1d2", "#9a8a6e"], C: [CREAM, "#e8e1d2"]},
        {head: "beard", body: "robe", A: ["#6f6a86", "#5f7a8c"]},
        {head: "scarf", body: "robe", A: ["#2a2730", "#4a3b5a"], C: ["#2a2730", "#7b4a5a"]},
        {head: "looseScarf", body: "kaftan", A: ["#3f6b7b", "#9b5b3b"], E: GOLD, D: GOLD, C: ["#c9a36b", "#e0d4bf"]},
        {head: "long", body: "embroidered", A: ["#1d2a4a", "#2a2a2a"], E: "#c9673d"}]},
    Syria: {label: "sherwal and vest with a tarboush, the red-checked shemagh with a cloak, and embroidered dresses", list: [
        {head: "fez", body: "sherwal", A: ["#2c2c35", "#3b3328"], B: ["#5b3b2f", "#3d3550"], D: RED},
        {head: "ghutra", body: "cloak", A: ["#ece6da", "#e3ddd0"], B: ["#3b2f27", "#6b5541"], C: "#f3efe6", D: RED, checked: true},
        {head: "scarf", body: "embroidered", A: ["#1d1b18", "#3b2a4a"], E: "#b8463f", C: CREAM},
        {head: "looseScarf", body: "embroidered", A: ["#5a2e3a", "#2f3b5a"], E: GOLD, C: ["#8a4a5a", CREAM]},
        {head: "long", body: "kaftan", A: ["#3b5a4b", "#8a3b3b"], E: GOLD, D: GOLD}]},
    Palestine: {label: "thobes with the black-and-white keffiyeh, and thobes with red tatreez embroidery", list: [
        {head: "ghutra", body: "robe", A: ["#e3dccd", "#c9bfa8"], C: "#f1ece2", D: "#1e1e1e", checked: true},
        {head: "beard", body: "cloak", A: ["#e3dccd", "#d6cdb9"], B: ["#5b4b3b", "#3b4b5b"]},
        {head: "scarf", body: "embroidered", A: ["#1d1b18", "#2a2f4a"], E: "#b8262e", C: CREAM},
        {head: "scarf", body: "embroidered", A: [CREAM, "#e6dfd0"], E: "#b8262e", C: [CREAM, "#b8262e"]},
        {head: "long", body: "embroidered", A: ["#2a2f4a", "#1d1b18"], E: "#b8262e"}]}
};

// V5: one shared set of everyday outfits, used for every country (replaces the per-country dress in the cast and builder)
const NEUTRAL_OUTFITS = {label: "everyday clothes (illustration, the same for every country)", list: [
    {head: "bare", body: "tee", A: ["#5f7a8c", "#a0644f"], D: ["#3d4450", "#5a4a3c"]},
    {head: "long", body: "sweater", A: ["#8a6a8c", "#6b8a6a"], E: CREAM, D: ["#3d4450", "#4a3c34"]},
    {head: "beard", body: "jacket", A: ["#d8d0c0", "#c9b48f"], B: ["#3e4a5c", "#5b4636"], D: ["#2f3540", "#4a4038"]},
    {head: "bob", body: "dress", A: ["#4f7b8c", "#a8574a"]},
    {head: "cap", body: "tee", A: ["#c9a24a", "#7d8f9c"], D: ["#3d4450", "#2f3540"]}]};
// the cast: traditional dress from OUTFITS, split by gender from the head shape
const WOMEN_HEADS = new Set(["scarf", "looseScarf", "long", "bob"]);
const SCARF_HEADS = new Set(["scarf", "looseScarf"]);
const SCARF_COLOURS = ["#e7dfd0", "#3f5f6f", "#6b3f5b", "#2f3b5a", "#8a4a5a", "#5b5661", "#c9b48f"];
function castOutfit(country, gender, scarf, h) {
    const list = (OUTFITS[country] || NEUTRAL_OUTFITS).list;
    const mine = list.filter(o => (gender === "Woman") === WOMEN_HEADS.has(o.head));
    const base = mine.length ? mine[h % mine.length] : list[h % list.length];
    const o = {...base};
    if (gender === "Woman") {
        if (scarf && !SCARF_HEADS.has(o.head)) { o.head = "scarf"; o.C = o.C || SCARF_COLOURS[h % SCARF_COLOURS.length]; }
        if (!scarf && SCARF_HEADS.has(o.head)) o.head = (h % 2) ? "long" : "bob";
    }
    return o;
}
const PORTRAIT_SKINS = ["#e8c4a0", "#d9a77f", "#c68b62", "#a8714c", "#8a5a3c", "#6b4430"];
const PORTRAIT_HAIRS = ["#2a1f1a", "#3b2a20", "#4a3526", "#1c1815", "#5e4630"];
const PORTRAIT_CLOTHES = ["#5f7a8c", "#a0644f", "#6b8a6a", "#8a6a8c", "#c9a24a", "#7d8f9c", "#9c6b7d", "#4f7b8c"];

// ---- colour helpers for shading ----
function shadeHex(hex, f) {   // f < 0 darkens, f > 0 lightens
    const n = parseInt(hex.slice(1), 16);
    const ch = [n >> 16, (n >> 8) & 255, n & 255].map(c => Math.round(f < 0 ? c * (1 + f) : c + (255 - c) * f));
    return "#" + ch.map(c => Math.max(0, Math.min(255, c)).toString(16).padStart(2, "0")).join("");
}

// person: pick the outfit's colour variant, then shade - light from the upper left.
// V5 shading: a lit edge, a two-step shadow on the right, fabric darkening toward the hem, a shaded neck
// under the chin, a highlight on the hair; opts.outline adds a dark 8-bit outline around the silhouette.
function personRects(outfit, variant, skin, hair, opts = {}) {
    const rows = HEADS[outfit.head].concat(BODIES[outfit.body]);
    const pick = v => Array.isArray(v) ? v[variant % v.length] : v;
    const pal = {S: skin, H: hair, K: "#2a2420", A: pick(outfit.A), B: pick(outfit.B || outfit.A), C: pick(outfit.C || outfit.A),
        D: pick(outfit.D || "#2a2420"), E: pick(outfit.E || outfit.A), W: pick(outfit.W || CREAM)};
    const H = rows.length;
    const role = (x, y) => (rows[y] && rows[y][x] && rows[y][x] !== ".") ? rows[y][x] : null;
    const firstRow = ch => rows.findIndex(r => r.includes(ch));
    const hairTop = firstRow("H");
    let grid = rows.map((row, y) => row.split("").map((ch, x) => {
        if (ch === ".") return null;
        let c = pal[ch];
        if (ch === "C" && outfit.checked && (x + y) % 2 === 0) c = pal.D;
        if (ch === "K") return (y === H - 1 && outfit.shoe) ? outfit.shoe : c;
        if (ch === "E" || (ch === "C" && outfit.checked)) return c;   // keep patterns crisp
        const r = role(x + 1, y), l = role(x - 1, y), u = role(x, y - 1), d = role(x, y + 1);
        if (r === null) c = shadeHex(c, -0.32);                                   // right edge in deep shadow
        else if (role(x + 2, y) === null) c = shadeHex(c, -0.16);                 // second column: half shadow
        else if (l === null || u === null) c = shadeHex(c, 0.18);                 // lit upper-left edge
        if (ch !== "S" && ch !== "H" && y >= 8) c = shadeHex(c, -0.12 * (y - 8) / (H - 8));   // fabric darkens to the hem
        if (d === null && ch !== "S") c = shadeHex(c, -0.14);                     // hem
        if (ch === "S" && u !== null && u !== "S" && y >= 6) c = shadeHex(c, -0.2); // neck under the chin
        if (ch === "H" && y === hairTop && l !== null && r !== null) c = shadeHex(c, 0.22);  // hair highlight
        return c;
    }));
    let dx = 0;
    if (opts.outline) {
        const w = grid[0].length + 2;
        const pad = [Array(w).fill(null)];
        const g2 = pad.concat(grid.map(r => [null, ...r, null]), pad);
        grid = g2.map((row, y) => row.map((c, x) => {
            if (c) return c;
            const n = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => g2[y + b] && g2[y + b][x + a]).find(Boolean);
            return n ? shadeHex(n, -0.55) : null;
        }));
        dx = -1;
    }
    return gridToRects(grid, c => `fill="${c}"`, dx, dx);
}

function suitcaseRects(dx, dy) {
    const pal = {K: "#4e2f33", M: "#8e5157", N: "#d2b07a"};
    return gridToRects(SUITCASE.map(r => r.split("").map(c => c === "." ? null : pal[c])), c => `fill="${c}"`, dx, dy);
}

// =====================================================================
// Backgrounds: role grids. Roles: f far, m landmark, n detail, w light, a accent, t tree, T trunk, s sea, S sea light
// =====================================================================
class PixelCanvas {
    constructor() { this.g = Array.from({length: GRID_H}, () => new Array(GRID_W).fill(null)); }
    set(x, y, r) { x = Math.round(x); y = Math.round(y); if (x >= 0 && x < GRID_W && y >= 0 && y < GRID_H) this.g[y][x] = r; }
    rect(x, y, w, h, r) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, r); return this; }
    circ(cx, cy, rad, r, maxY = GRID_H) {
        for (let y = -rad; y <= rad; y++) for (let x = -rad; x <= rad; x++)
            if (x * x + y * y <= rad * rad + rad * .6 && cy + y < maxY) this.set(cx + x, cy + y, r);
        return this;
    }
    stepped(cx, base, halfW, h, r) {   // pyramid-like stepped triangle
        for (let i = 0; i < h; i++) { const w = Math.round(halfW * (1 - i / h)); this.rect(cx - w, base - 1 - i, 2 * w + 1, 1, r); }
        return this;
    }
    wave(x0, x1, base, amp, period, phase, r) {
        for (let x = x0; x < x1; x++) {
            const top = Math.round(base - amp * (0.5 + 0.5 * Math.sin(x / period + phase)));
            this.rect(x, top, 1, GROUND_ROW - top, r);
        }
        return this;
    }
    palm(x, base, h) {
        this.rect(x, base - h, 1, h, "T");
        if (h > 14) this.rect(x - 1, base - Math.round(h / 2), 1, Math.round(h / 2), "T");
        const top = base - h;
        [[-1, 0], [-2, 0], [-3, 1], [-4, 1], [-5, 2], [-6, 3], [1, 0], [2, 0], [3, 1], [4, 1], [5, 2], [6, 3],
         [-1, -1], [-2, -2], [-3, -2], [1, -1], [2, -2], [3, -2], [0, -1]].forEach(([dx, dy]) => this.set(x + dx, top + dy, "t"));
        return this;
    }
    olive(x, base) {
        this.rect(x, base - 4, 1, 4, "T");
        this.circ(x - 2, base - 6, 2, "t").circ(x + 2, base - 6, 2, "t").circ(x, base - 8, 2, "t");
        return this;
    }
    cedar(x, base, h) {
        this.rect(x, base - 3, 1, 3, "T");
        for (let i = 0; i < 4; i++) {
            const y = base - 4 - i * Math.round(h / 4), w = Math.round((4 - i) * h / 8);
            this.rect(x - w, y, 2 * w + 1, 2, "t");
            this.rect(x - w + 1, y - 1, 2 * w - 1, 1, "t");
        }
        return this;
    }
}

const LANDMARKS = {
    Tunisia: {label: "El Jem amphitheatre and the white-and-blue houses of Sidi Bou Said", draw: c => {
        c.wave(0, 225, 62, 6, 18, 1, "f");
        // El Jem: three tiers of arches, the left end broken down
        c.rect(14, 44, 78, 28, "m");
        for (let x = 14; x < 34; x++) c.rect(x, 44, 1, Math.round((34 - x) * .7), null);
        [48, 57, 66].forEach(y => { for (let x = 17; x < 90; x += 6) if (c.g[y - 1][x]) c.rect(x, y - 1, 2, 4, "n"); });
        c.rect(14, 53, 78, 1, "n"); c.rect(14, 62, 78, 1, "n");
        // Sidi Bou Said: white cubes, blue doors and a blue dome
        [[118, 58, 14, 14], [134, 54, 16, 18], [152, 60, 12, 12], [166, 56, 16, 16], [184, 61, 12, 11]].forEach(([x, y, w, h]) => {
            c.rect(x, y, w, h, "w"); c.rect(x + Math.round(w / 2) - 1, y + h - 5, 3, 5, "a"); c.rect(x + 2, y + 3, 2, 2, "a");
        });
        c.circ(142, 54, 5, "a", 54); c.rect(141, 47, 1, 3, "n");
    }},
    Morocco: {label: "the minaret of the Hassan II Mosque, the Atlantic and the Atlas mountains", draw: c => {
        c.wave(0, 225, 50, 16, 14, 2, "f");
        for (let x = 0; x < 225; x++) for (let y = 0; y < GROUND_ROW; y++) if (c.g[y][x] === "f" && (!c.g[y - 1] || !c.g[y - 1][x])) { c.set(x, y, "w"); c.set(x, y + 1, "w"); }
        c.rect(0, 64, 90, 8, "s"); [[6, 66], [20, 68], [38, 65], [55, 67], [72, 66]].forEach(([x, y]) => c.rect(x, y, 5, 1, "S"));
        c.rect(96, 62, 80, 10, "m"); c.rect(98, 62, 76, 1, "n");
        c.rect(132, 20, 10, 42, "m"); c.rect(132, 30, 10, 2, "a"); c.rect(132, 44, 10, 2, "a");
        c.rect(134, 22, 2, 5, "n"); c.rect(138, 22, 2, 5, "n"); c.rect(134, 12, 6, 8, "m"); c.rect(136, 8, 2, 4, "n");
        c.palm(110, 62, 14); c.palm(186, 72, 18); c.rect(178, 64, 20, 8, "m");
    }},
    Lebanon: {label: "the columns of Baalbek, cedar trees and Mount Lebanon", draw: c => {
        c.wave(0, 225, 46, 18, 20, .5, "f");
        for (let x = 0; x < 225; x++) for (let y = 0; y < 60; y++) if (c.g[y][x] === "f" && !c.g[y - 1]?.[x]) { c.set(x, y, "w"); c.set(x, y + 1, "w"); }
        c.rect(22, 66, 64, 6, "m"); c.rect(22, 66, 64, 1, "n");
        for (let i = 0; i < 6; i++) { c.rect(26 + i * 11, 40, 4, 26, "m"); c.rect(27 + i * 11, 40, 1, 26, "n"); }
        c.rect(24, 36, 64, 4, "m"); c.rect(24, 38, 64, 1, "n");
        c.cedar(112, 72, 22); c.cedar(132, 72, 28); c.cedar(152, 72, 20);
        c.rect(170, 60, 14, 12, "m"); c.rect(186, 64, 12, 8, "m"); c.rect(173, 63, 2, 2, "n"); c.rect(190, 66, 2, 2, "n");
    }},
    Jordan: {label: "the Treasury at Petra and the mesas of Wadi Rum", draw: c => {
        [[110, 40, 30], [150, 48, 24], [182, 44, 22]].forEach(([x, y, w]) => c.rect(x, y, w, GROUND_ROW - y, "f"));
        // rose-rock cliff with the Treasury carved into it
        c.rect(0, 10, 100, 62, "m");
        for (let x = 80; x < 100; x++) c.rect(x, 10, 1, Math.round((x - 80) * 1.6), null);
        c.rect(24, 22, 48, 50, "w");
        c.rect(24, 22, 48, 1, "n"); c.rect(24, 46, 48, 2, "n");
        for (let i = 0; i < 6; i++) c.rect(27 + i * 8, 49, 2, 23, "n");
        c.rect(44, 58, 8, 14, "n");
        c.stepped(48, 48, 22, 6, "n"); c.stepped(48, 47, 19, 4, "w");
        c.rect(42, 26, 12, 16, "m"); c.rect(44, 28, 2, 14, "n"); c.rect(50, 28, 2, 14, "n"); c.stepped(48, 26, 7, 4, "m");
        c.rect(26, 26, 10, 16, "m"); c.rect(60, 26, 10, 16, "m");
    }},
    Iraq: {label: "the Ziggurat of Ur, the spiral minaret of Samarra and date palms", draw: c => {
        c.rect(0, 66, 225, 6, "f");
        c.rect(20, 60, 76, 12, "m"); c.rect(30, 52, 56, 8, "m"); c.rect(40, 45, 36, 7, "m");
        c.rect(20, 60, 76, 1, "n"); c.rect(30, 52, 56, 1, "n"); c.rect(56, 45, 4, 27, "n");
        // Malwiya: a cone with a spiral ramp
        for (let i = 0; i < 44; i++) { const w = Math.round(12 - i * .22); c.rect(140 - w, 71 - i, 2 * w + 1, 1, "m"); }
        for (let i = 0; i < 44; i++) { const w = Math.round(12 - i * .22); const t = (i % 11) / 11; c.set(140 - w + Math.round(t * 2 * w), 71 - i, "n"); }
        c.rect(139, 22, 3, 6, "m");
        c.palm(110, 72, 22); c.palm(172, 72, 26); c.palm(190, 72, 18); c.palm(8, 72, 20);
    }},
    Mauritania: {label: "the old mosque of Chinguetti, Sahara dunes and a camel", draw: c => {
        c.wave(0, 225, 62, 10, 16, 0, "f");
        c.rect(40, 58, 56, 14, "m");
        for (let x = 40; x < 96; x += 4) c.rect(x, 57, 2, 1, "m");
        c.rect(44, 62, 4, 6, "n"); c.rect(70, 64, 6, 8, "n");
        c.rect(80, 30, 10, 28, "m"); c.rect(78, 28, 14, 2, "m");
        [[78, 27], [82, 26], [85, 25], [88, 26], [91, 27]].forEach(([x, y]) => c.set(x, y, "w"));
        c.rect(83, 36, 4, 4, "n"); c.rect(83, 46, 4, 4, "n");
        c.wave(110, 205, 68, 8, 12, 2, "m");
        // camel
        c.rect(150, 52, 14, 5, "n"); c.rect(153, 50, 6, 2, "n"); c.rect(164, 48, 2, 6, "n"); c.rect(164, 47, 4, 2, "n");
        [151, 154, 159, 162].forEach(x => c.rect(x, 57, 1, 6, "n"));
        c.palm(20, 72, 20);
    }},
    Kuwait: {label: "the Kuwait Towers and a dhow on the Gulf", draw: c => {
        c.rect(0, 62, 225, 10, "s"); [[10, 65], [40, 68], [95, 64], [130, 69], [180, 66], [200, 69]].forEach(([x, y]) => c.rect(x, y, 6, 1, "S"));
        c.rect(70, 8, 2, 54, "m"); c.circ(71, 34, 9, "m"); c.circ(71, 16, 5, "m");
        for (let y = 26; y < 43; y += 3) for (let x = 63; x < 80; x += 3) if (c.g[y][x] === "m") c.set(x, y, "a");
        c.rect(94, 20, 2, 42, "m"); c.circ(95, 38, 7, "m");
        for (let y = 32; y < 45; y += 3) for (let x = 89; x < 102; x += 3) if (c.g[y][x] === "m") c.set(x, y, "a");
        c.rect(52, 26, 1, 36, "m");
        // dhow
        c.rect(140, 58, 30, 4, "n"); c.rect(142, 62, 26, 1, "n"); c.rect(154, 36, 1, 22, "T");
        for (let i = 0; i < 20; i++) c.rect(155, 37 + i, Math.round(i * .7), 1, "w");
        [[180, 44, 8], [190, 38, 7], [199, 46, 6]].forEach(([x, y, w]) => c.rect(x, y, w, 62 - y, "f"));
    }},
    Egypt: {label: "the pyramids of Giza, the Nile and a felucca", draw: c => {
        c.rect(0, 64, 225, 8, "s"); [[12, 66], [60, 69], [118, 67], [150, 70], [204, 66]].forEach(([x, y]) => c.rect(x, y, 6, 1, "S"));
        [[52, 63, 34], [100, 63, 24], [134, 63, 13]].forEach(([x, base, h]) => {
            for (let i = 0; i < h; i++) { const w = Math.round(i * 1.1); c.rect(x - w, base - h + i, 2 * w + 1, 1, "m"); c.rect(x + 1, base - h + i, w, 1, "n"); }
        });
        c.rect(0, 62, 225, 2, "f");
        c.rect(164, 62, 24, 3, "n"); c.rect(166, 65, 20, 1, "n"); c.rect(175, 32, 1, 30, "T");
        for (let i = 0; i < 26; i++) c.rect(176, 34 + i, Math.round(i * .55), 1, "w");
        c.palm(206, 64, 18); c.palm(14, 64, 14);
    }},
    Syria: {label: "the colonnade and arch of Palmyra and a Damascus minaret", draw: c => {
        c.wave(0, 225, 54, 10, 26, 1, "f");
        c.rect(10, 66, 110, 6, "m"); c.rect(10, 66, 110, 1, "n");
        for (let i = 0; i < 9; i++) { c.rect(14 + i * 12, 46, 4, 20, "m"); c.rect(15 + i * 12, 46, 1, 20, "n"); c.rect(13 + i * 12, 44, 6, 2, "m"); }
        c.rect(126, 36, 46, 36, "m"); c.rect(126, 36, 46, 2, "n");
        c.rect(141, 50, 16, 22, null); c.circ(149, 50, 8, null, 50); c.rect(130, 56, 7, 16, null); c.rect(161, 56, 7, 16, null);
        c.rect(190, 22, 8, 50, "m"); c.rect(188, 30, 12, 2, "n"); c.rect(188, 46, 12, 2, "n"); c.rect(191, 16, 6, 6, "m"); c.rect(193, 10, 2, 6, "n");
        c.olive(210, 72); c.olive(178, 72);
    }},
    Palestine: {label: "old stone city walls, terraced hills and olive trees", draw: c => {
        c.wave(0, 225, 50, 12, 22, 1, "f");
        for (let y = 52; y < 72; y += 4) for (let x = 0; x < 225; x++) if (c.g[y][x] === "f") c.set(x, y, "n");
        [[60, 40, 12, 14], [76, 44, 10, 10], [92, 38, 14, 16], [110, 42, 10, 12]].forEach(([x, y, w, h]) => {
            c.rect(x, y, w, h, "w"); c.rect(x + 3, y + 3, 2, 3, "n");
        });
        c.circ(99, 38, 4, "w", 38);
        c.rect(30, 54, 120, 18, "m");
        for (let x = 30; x < 150; x += 4) c.rect(x, 52, 2, 2, "m");
        c.rect(28, 48, 10, 24, "m"); c.rect(142, 48, 10, 24, "m");
        for (let x = 28; x < 38; x += 3) c.rect(x, 46, 2, 2, "m");
        for (let x = 142; x < 152; x += 3) c.rect(x, 46, 2, 2, "m");
        c.rect(84, 60, 12, 12, "n"); c.circ(90, 60, 6, "n", 60);
        for (let y = 58; y < 72; y += 4) c.rect(30, y, 120, 1, "n");
        c.olive(12, 72); c.olive(165, 72); c.olive(180, 70); c.olive(196, 72); c.olive(20, 66);
    }}
};

function backgroundRects(country) {
    const c = new PixelCanvas();
    LANDMARKS[country].draw(c);
    // shading pass: sunlit tops, shaded right-hand sides (light from the upper left)
    const g = c.g, at = (x, y) => (g[y] && g[y][x] !== undefined) ? g[y][x] : null;
    const fam = {m: ["m", "n", "h", "d"], f: ["f", "F"], w: ["w", "v", "n", "a"], t: ["t", "q"]};
    const out = g.map(row => row.slice());
    for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) {
        const v = g[y][x];
        if (!fam[v]) continue;
        const same = r => fam[v].includes(r);
        const shadow = {m: "d", f: "F", w: "v", t: "q"}[v];
        if (!same(at(x + 1, y)) || !same(at(x + 2, y))) out[y][x] = shadow;
        else if (v === "m" && !same(at(x, y - 1))) out[y][x] = "h";
    }
    return gridToRects(out, r => `class="px-${r === "S" ? "S2" : r === "T" ? "T2" : r}"`);
}

// weather layers, drawn once
function weatherRects(kind) {
    const c = new PixelCanvas();
    const cloud = (x, y, s) => { c.rect(x + s, y, 4 * s, s, "c"); c.rect(x, y + s, 7 * s, s, "c"); c.rect(x + s, y + 2 * s, 7 * s, s, "c"); };
    if (kind === "good") {
        c.circ(186, 14, 6, "u");
        cloud(30, 10, 2); cloud(120, 18, 1);
    } else {
        cloud(10, 6, 3); cloud(70, 12, 2); cloud(118, 4, 3); cloud(168, 10, 2);
        const rnd = d3.randomLcg(.42);
        for (let i = 0; i < 70; i++) { const x = Math.floor(rnd() * GRID_W), y = 18 + Math.floor(rnd() * 50); c.set(x, y, "r"); c.set(x - 1, y + 1, "r"); }
    }
    return gridToRects(c.g, r => `class="px-${r}"`);
}

function streetRects() {
    const c = new PixelCanvas();
    c.rect(0, GROUND_ROW, GRID_W, GRID_H - GROUND_ROW, "g");
    c.rect(0, GROUND_ROW, GRID_W, 1, "G");
    for (let y = GROUND_ROW + 4; y < GRID_H; y += 4) for (let x = (y / 4) % 2 ? 0 : 6; x < GRID_W; x += 12) c.rect(x, y, 4, 1, "G");
    return gridToRects(c.g, r => `class="px-${r}"`);
}

function signRects(col) {
    // a small signpost with two pennants: STAY points left, LEAVE points right
    const c = new PixelCanvas();
    c.rect(col, 38, 2, 34, "P"); c.rect(col + 2, 38, 1, 34, "p"); c.rect(col - 2, 70, 7, 2, "P");
    const board = (x0, y, w, dir, [main, light, dark]) => {
        c.rect(x0, y, w, 7, main); c.rect(x0, y, w, 1, light); c.rect(x0, y + 6, w, 1, dark);
        for (let i = 1; i <= 3; i++) {               // arrow tip
            const x = dir > 0 ? x0 + w - 1 + i : x0 - i;
            c.rect(x, y + i, 1, 7 - 2 * i, main);
        }
    };
    board(col - 20, 43, 20, -1, ["Z", "z", "Y"]);   // STAY: lighter, pointing left
    board(col + 3, 43, 22, 1, ["E", "e", "D"]);     // LEAVE: deeper, pointing right
    return gridToRects(c.g, r => `class="px-${r}"`);
}
