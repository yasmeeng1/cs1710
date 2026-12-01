/*
 * build_pixel_map.mjs - turns Natural Earth country outlines (world-atlas, 1:50m) into the
 * stepped ("8-bit") country shapes drawn at the top of the page (js/pixelmap.js).
 * Run once; the output is js/pixelmap-data.js, so the page needs no map file and works offline.
 *
 *   cd data-pipeline && npm install world-atlas@2.0.2 topojson-client@3.1.0 d3-geo@3.1.1
 *   node build_pixel_map.mjs            (writes ../js/pixelmap-data.js)
 *
 * How it works:
 *   - Only Arab League countries in view are kept, minus Somalia (and Somaliland, which Natural
 *     Earth draws separately). Every other country is left out, so the page shows through.
 *   - The region is laid on a fine grid (Mercator). Each cell is sampled at 3x3 points and takes
 *     the country most points fall in. Tiny countries get a minimum number of cells.
 *   - Western Sahara's cells are counted as Morocco, so the two are one shape with no border.
 *   - Each country's cells are traced into ONE outline path, so it is a single flat shape whose
 *     edge is subtly stepped. Edges shared by two countries become a separate thin-border path.
 * Coordinates in the output are grid units (1 = one cell).
 */
import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';
import * as topo from 'topojson-client';
import {geoMercator, geoContains, geoBounds} from 'd3-geo';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const world = JSON.parse(fs.readFileSync(path.join(HERE, 'node_modules/world-atlas/countries-50m.json')));
const fc = topo.feature(world, world.objects.countries);

const ARAB = ["Morocco", "W. Sahara", "Mauritania", "Algeria", "Tunisia", "Libya", "Egypt", "Sudan", "Lebanon", "Syria",
    "Jordan", "Palestine", "Iraq", "Kuwait", "Saudi Arabia", "Bahrain", "Qatar", "United Arab Emirates", "Oman", "Yemen",
    "Djibouti"];   // Somalia / Somaliland deliberately omitted; Comoros is outside the view
const MIN = {Palestine: 8, Lebanon: 10, Kuwait: 12, Bahrain: 2, Qatar: 6};
const COLS = 320, SS = 3, PAD = 0.4;   // PAD in degrees around the land

const feats = ARAB.map(n => fc.features.find(f => f.properties.name === n));
feats.forEach((f, i) => { if (!f) throw new Error('missing ' + ARAB[i]); });
const bb = feats.map(f => geoBounds(f));
const [W, E, S, N] = [Math.min(...bb.map(b => b[0][0])) - PAD, Math.max(...bb.map(b => b[1][0])) + PAD,
                      Math.min(...bb.map(b => b[0][1])) - PAD, Math.max(...bb.map(b => b[1][1])) + PAD];

const proj = geoMercator().scale(1).translate([0, 0]);
const x0 = proj([W, 0])[0], x1 = proj([E, 0])[0], yN = proj([0, N])[1], yS = proj([0, S])[1];
const k = COLS / (x1 - x0);
const ROWS = Math.ceil((yS - yN) * k);

const grid = [], hits = [];
for (let r = 0; r < ROWS; r++) {
    grid.push([]); hits.push([]);
    for (let c = 0; c < COLS; c++) {
        const h = {};
        for (let i = 0; i < SS; i++) for (let j = 0; j < SS; j++) {
            const ll = proj.invert([x0 + (c + (j + 0.5) / SS) / k, yN + (r + (i + 0.5) / SS) / k]);
            const f = feats.find(f => geoContains(f, ll));
            const n = f ? f.properties.name : '~';
            h[n] = (h[n] || 0) + 1;
        }
        hits[r].push(h);
        const best = Object.entries(h).sort((a, b) => b[1] - a[1] || (a[0] === '~') - (b[0] === '~'))[0][0];
        grid[r].push(best === '~' ? null : best);
    }
}
for (const [name, m] of Object.entries(MIN)) {
    const have = grid.flat().filter(n => n === name).length;
    if (have >= m) continue;
    const cand = [];
    hits.forEach((row, r) => row.forEach((h, c) => { if (h[name] && grid[r][c] !== name) cand.push([h[name], r, c]); }));
    cand.sort((a, b) => b[0] - a[0]).slice(0, m - have).forEach(([, r, c]) => { grid[r][c] = name; });
}
// Western Sahara is drawn as part of Morocco (one shape, no border between them)
grid.forEach(row => row.forEach((n, c) => { if (n === 'W. Sahara') row[c] = 'Morocco'; }));
const at = (c, r) => (r >= 0 && r < ROWS && c >= 0 && c < COLS) ? grid[r][c] : null;

// ---- trace each country's cells into closed outline loops (clockwise, cell corners as vertices) ----
function outline(name) {
    const edges = new Map();   // "x,y" start -> list of [x2,y2]
    const add = (ax, ay, bx, by) => {
        const key = ax + ',' + ay;
        if (!edges.has(key)) edges.set(key, []);
        edges.get(key).push([bx, by]);
    };
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
        if (grid[r][c] !== name) continue;
        if (at(c, r - 1) !== name) add(c, r, c + 1, r);             // top, left->right
        if (at(c + 1, r) !== name) add(c + 1, r, c + 1, r + 1);     // right, down
        if (at(c, r + 1) !== name) add(c + 1, r + 1, c, r + 1);     // bottom, right->left
        if (at(c - 1, r) !== name) add(c, r + 1, c, r);             // left, up
    }
    const loops = [];
    while (edges.size) {
        const startKey = edges.keys().next().value;
        let [x, y] = startKey.split(',').map(Number);
        const pts = [[x, y]];
        for (;;) {
            const key = x + ',' + y, list = edges.get(key);
            if (!list) break;
            const [nx, ny] = list.pop();
            if (!list.length) edges.delete(key);
            x = nx; y = ny;
            if (x + ',' + y === startKey && !edges.has(startKey)) break;
            pts.push([x, y]);
        }
        // drop collinear points
        const simp = pts.filter((p, i) => {
            const a = pts[(i - 1 + pts.length) % pts.length], b = pts[(i + 1) % pts.length];
            return !((a[0] === p[0] && p[0] === b[0]) || (a[1] === p[1] && p[1] === b[1]));
        });
        loops.push('M' + simp.map(p => p.join(',')).join('L') + 'Z');
    }
    return loops.join('');
}

// ---- borders: unit edges shared by two different countries, merged into straight runs ----
const hRuns = [], vRuns = [];
for (let r = 1; r < ROWS; r++) {           // horizontal edges between row r-1 and r
    let start = null;
    for (let c = 0; c <= COLS; c++) {
        const a = at(c, r - 1), b = at(c, r);
        const isB = c < COLS && a && b && a !== b;
        if (isB && start === null) start = c;
        if (!isB && start !== null) { hRuns.push(`M${start},${r}H${c}`); start = null; }
    }
}
for (let c = 1; c < COLS; c++) {           // vertical edges between col c-1 and c
    let start = null;
    for (let r = 0; r <= ROWS; r++) {
        const a = at(c - 1, r), b = at(c, r);
        const isB = r < ROWS && a && b && a !== b;
        if (isB && start === null) start = r;
        if (!isB && start !== null) { vRuns.push(`M${c},${start}V${r}`); start = null; }
    }
}

const countries = {};
for (const name of ARAB.filter(n => n !== 'W. Sahara')) {
    const cells = [];
    grid.forEach((row, r) => row.forEach((n, c) => { if (n === name) cells.push([c, r]); }));
    if (!cells.length) { console.error('no cells for', name); continue; }
    const xs = cells.map(p => p[0]), ys = cells.map(p => p[1]);
    countries[name] = {
        d: outline(name),
        bbox: [Math.min(...xs), Math.min(...ys), Math.max(...xs) + 1, Math.max(...ys) + 1],
        c: [+(xs.reduce((s, v) => s + v, 0) / cells.length + 0.5).toFixed(1),
            +(ys.reduce((s, v) => s + v, 0) / cells.length + 0.5).toFixed(1)],
        n: cells.length
    };
}
console.error(`grid ${COLS}x${ROWS}, bounds ${W.toFixed(1)}..${E.toFixed(1)}E ${S.toFixed(1)}..${N.toFixed(1)}N`);
console.error(Object.entries(countries).map(([n, v]) => n + ':' + v.n).join(' '));

const out = path.join(HERE, '..', 'js', 'pixelmap-data.js');
const payload = {cols: COLS, rows: ROWS, countries, borders: hRuns.concat(vRuns).join('')};
fs.writeFileSync(out, '// Generated by data-pipeline/build_pixel_map.mjs - do not edit by hand.\n' +
    '// Country outlines and shared borders in grid units (one unit = one map cell).\n' +
    'const PIXEL_MAP = ' + JSON.stringify(payload) + ';\n');
console.log('wrote', out, fs.statSync(out).size, 'bytes');
