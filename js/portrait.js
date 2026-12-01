/*
 * portrait.js - a pixel-art bust for a cast member, built from the sprites in js/pixelart.js.
 * Clothes: the traditional dress of the respondent's country (the V4 outfit sets), chosen by gender.
 * Headscarves: given AT RANDOM (stable per person) to women in the four countries where the most women aged 18-29
 * always wear the hijab in public (data/headscarf.csv, a country-level share from Q1010D_1), with that country's
 * share as the probability. The portrait says nothing about the real respondent: it is illustration, and
 * nothing in it comes from their answers except their gender and country.
 */
let SCARF_SHARE = new Map();          // country -> probability (0-1), set from data/headscarf.csv by setHeadscarfShares
function setHeadscarfShares(rows) {
    const youth = rows.filter(d => d.group === "women 18-29" && d.share != null).sort((a, b) => b.share - a.share);
    SCARF_SHARE = new Map(youth.slice(0, 4).map(d => [d.country, d.share / 100]));
}

function portraitSVG(r, {size = 48, title = null} = {}) {
    const h = k => hashString(r.id + "|" + k);
    const scarf = r.gender === "Woman" && (h("scarf") % 1000) / 1000 < (SCARF_SHARE.get(r.country) || 0);
    const outfit = castOutfit(r.country, r.gender, scarf, h("outfit"));
    const skin = PORTRAIT_SKINS[h("skin") % PORTRAIT_SKINS.length], hair = PORTRAIT_HAIRS[h("hair") % PORTRAIT_HAIRS.length];
    // a bust: the 8 head rows and the top 7 body rows of the 12 x 22 sprite, with a dark outline
    const rects = personRects(outfit, h("variant") % 2, skin, hair, {outline: true});
    const w = 12 * PX, hgt = 15 * PX;
    return `<svg class="portrait" viewBox="${-PX} ${-PX} ${w + 2 * PX} ${hgt + PX}" width="${size}" height="${size * (hgt + PX) / (w + 2 * PX)}" role="img"
        aria-label="${title || "Portrait (illustration)"}" shape-rendering="crispEdges"><g>${rects}</g></svg>`;
}

// V7: the full 12 x 22 figure (same look as portraitSVG) for the chapter scenes (js/scene.js); x, y in grid cells
function figureRects(r, x = 0, y = 0) {
    const h = k => hashString(r.id + "|" + k);
    const scarf = r.gender === "Woman" && (h("scarf") % 1000) / 1000 < (SCARF_SHARE.get(r.country) || 0);
    const outfit = castOutfit(r.country, r.gender, scarf, h("outfit"));
    const skin = PORTRAIT_SKINS[h("skin") % PORTRAIT_SKINS.length], hair = PORTRAIT_HAIRS[h("hair") % PORTRAIT_HAIRS.length];
    return `<g transform="translate(${x * PX},${y * PX})">${personRects(outfit, h("variant") % 2, skin, hair, {outline: true})}</g>`;
}
// the portraits are illustration (see the note above); nothing extra to say per person
function coveringNote() { return "Portrait is illustration."; }
