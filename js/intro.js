/*
 * HeadlinePopup - the opening, as a skippable full-screen popup over the page.
 *
 *   1. "We're in Cambridge." From here the Arab world reaches us as headlines.
 *   2. Real headlines (with photos) drop onto the screen, two per click, until the feed floods it.
 *   3. Crisis. Conflict. Collapse: read enough and it is easy to forget who the news is about.
 *   4. Every card flips over: behind each headline is a real young person from that country, one of the survey's
 *      respondents (portrait, invented name, two of their real answers). Nearly 500 million people live in the Arab world.
 *   5. We will follow two of them: the story's pair. "Start the story".
 *
 *   advance: click anywhere, or → / ↓ / Space / Enter        skip: "Skip intro" button or Esc
 *   ?intro=0 in the URL skips it; "Replay the opening" on the homepage reopens it.
 *
 * Headlines: FEED_HEADLINES (js/main.js). People: drawn from data/respondents.csv by main.js (see `people`).
 */
class HeadlinePopup {

    // people: {pick(country, k) -> respondent, pair() -> {country, woman, man}, name(r), card(r) -> html, pairHtml() -> html}
    constructor(id, headlines, total, onClose, people) {
        this.root = document.getElementById(id);
        this.wall = this.root.querySelector(".hl-wall");
        this.big = this.root.querySelector(".hl-msg-big");
        this.small = this.root.querySelector(".hl-msg-small");
        this.extra = this.root.querySelector(".hl-msg-extra");
        this.msg = this.root.querySelector(".hl-message");
        this.start = this.root.querySelector(".hl-start");
        this.skip = this.root.querySelector(".hl-skip");
        this.live = this.root.querySelector(".hl-live");
        this.progress = this.root.querySelector(".hl-progress");
        this.headlines = headlines;
        this.people = people;
        this.onClose = onClose;
        this.reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const n = headlines.length;
        this.headlineCount = n;
        // where the pair's answers come from (one line)
        this.context = `<strong>Data:</strong> Arab Barometer Wave VIII (2023–24), a survey of ${total.toLocaleString("en-US")} people in eight countries.`;

        this.steps = () => {
            const p = people.pair();
            return [
                {msg: ["We’re in Cambridge.", "From here, the Arab world reaches us as headlines."], hero: true},
                ...d3.range(0, n, 2).map(i => ({headlines: [i, i + 1].filter(k => k < n)})),
                {flood: true},
                {msg: ["Crisis. Conflict. Collapse.", "Read enough of them and it’s easy to forget who they’re about."], dim: true},
                {flip: true, panel: true, msg: ["Behind every headline are people.",
                    `Nearly 500 million people live in the Arab world. ${total.toLocaleString("en-US")} of them told the Arab Barometer
                     about their own lives. These are some of the young ones.`]},
                {pair: true, dim: true, last: true, msg: ["We’ll follow two of them.",
                    `${people.name(p.woman)} and ${people.name(p.man)}, both 18–29, from ${p.country}. Their answers are real; their names are invented.`]}
            ];
        };

        this.root.addEventListener("click", e => { if (!e.target.closest("button")) this.next(); });
        this.skip.addEventListener("click", () => this.close());
        this.start.addEventListener("click", () => this.close());
        this.keyHandler = e => this.onKey(e);
        this.layout();
        window.addEventListener("resize", () => this.layout());
    }

    // the screen is cut into a grid of slots; headlines land in a scattered order so they cover it evenly
    layout() {
        const w = window.innerWidth;
        this.cols = w >= 1100 ? 4 : w >= 700 ? 3 : 2;
        this.rows = w >= 700 ? 4 : 6;
        const rnd = d3.randomLcg(0.29);
        this.order = d3.shuffler(rnd)(d3.range(this.cols * this.rows));
        this.wall.querySelectorAll(".hl-card").forEach(card => this.place(card, +card.dataset.slot));
    }

    place(card, slot) {
        const c = slot % this.cols, r = Math.floor(slot / this.cols);
        const cw = 100 / this.cols, rh = 100 / this.rows;
        const j = d3.randomLcg((slot + 1) / 97);
        card.style.left = `${c * cw - 1.5 + j() * 3}%`;
        card.style.top = `${r * rh - 1.5 + j() * 3}%`;
        card.style.width = `${cw * 1.06}%`;
        card.style.height = `${rh * 1.08}%`;
        card.style.setProperty("--tilt", `${(j() - 0.5) * 4.5}deg`);
    }

    // a card has two faces: the headline (front) and a young person from the same country (back)
    addCard(slot, h, echo = false, delay = 0) {
        const card = document.createElement("article");
        card.className = "hl-card" + (echo ? " is-echo" : "");
        card.dataset.slot = slot;
        card.style.animationDelay = `${delay}ms`;
        const person = this.people.pick(h[0], this.used++);
        card.innerHTML = `<div class="hl-inner">
            <div class="hl-face hl-front">${h[4] ? `<figure class="hl-photo"><img src="${h[4]}" alt="" decoding="async">
                <figcaption>${h[5] || ""}</figcaption></figure>` : ""}
              <div class="hl-body"><span class="hl-tag">${h[0]}</span><p class="hl-text">${h[1]}</p><span class="hl-meta">${h[2] || ""}</span></div>
            </div>
            <div class="hl-face hl-back" aria-hidden="true">${person ? this.people.card(person) : ""}</div>
        </div>`;
        this.place(card, slot);
        this.wall.appendChild(card);
    }

    open() {
        this.step = -1;
        this.used = 0;
        this.list = this.steps();
        this.progress.innerHTML = this.list.map(() => "<i></i>").join("");
        this.wall.innerHTML = "";
        this.extra.innerHTML = "";
        this.root.classList.remove("is-closing", "is-dim", "is-message", "is-flipped", "is-panel");
        this.root.hidden = false;
        this.start.hidden = true;
        document.body.classList.add("intro-open");
        document.addEventListener("keydown", this.keyHandler, true);
        this.next();
        this.skip.focus({preventScroll: true});
    }

    onKey(e) {
        if (e.key === "Escape") { e.preventDefault(); this.close(); return; }
        if (e.key === "Tab") {                       // keep focus inside the popup
            const f = [this.skip, this.start].filter(b => !b.hidden);
            const i = f.indexOf(document.activeElement);
            e.preventDefault();
            f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
            return;
        }
        const onButton = e.target instanceof Element && e.target.closest("button");
        if (["ArrowRight", "ArrowDown"].includes(e.key) || ((e.key === " " || e.key === "Enter") && !onButton)) {
            e.preventDefault(); e.stopPropagation();
            this.next();
        }
    }

    next() {
        if (this.step >= this.list.length - 1) return;
        this.step++;
        const s = this.list[this.step];
        this.progress.querySelectorAll("i").forEach((d, i) => d.classList.toggle("is-on", i <= this.step));

        if (s.headlines) {
            s.headlines.forEach((k, j) => this.addCard(this.order[k], this.headlines[k], false, this.reduce ? 0 : j * 160));
            this.live.textContent = s.headlines.map(k => `${this.headlines[k][0]}: ${this.headlines[k][1]}. ${this.headlines[k][2]}.`).join(" ");
        }
        if (s.flood) {                                // fill every empty slot, then a second layer: the feed repeats
            const free = this.order.slice(this.headlineCount);
            free.forEach((slot, k) => this.addCard(slot, this.headlines[k % this.headlines.length], true, this.reduce ? 0 : k * 70));
            this.order.forEach((slot, k) => this.addCard(slot, this.headlines[(k + 3) % this.headlines.length], true,
                this.reduce ? 0 : 500 + k * 45));
            this.live.textContent = "The feed keeps scrolling: the same kind of headline, again and again.";
        }
        if (s.flip) {                                 // every headline turns over to show a person
            Array.from(this.wall.querySelectorAll(".hl-card")).forEach((c, i) =>
                c.style.setProperty("--flip-delay", this.reduce ? "0ms" : `${(i % 16) * 55}ms`));
            this.root.classList.add("is-flipped");
        }
        this.root.classList.toggle("is-dim", !!s.dim);
        this.root.classList.toggle("is-panel", !!s.panel);
        this.root.classList.toggle("is-message", !!s.msg);
        this.extra.innerHTML = s.pair ? this.people.pairHtml() + `<p class="hl-context">${this.context}</p>` : s.hero ? this.heroSvg() : "";
        if (s.msg) {
            this.big.textContent = s.msg[0];
            this.small.textContent = s.msg[1].replace(/\s+/g, " ");
            this.msg.classList.remove("is-in"); void this.msg.offsetWidth; this.msg.classList.add("is-in");
            this.live.textContent = s.msg.join(" ").replace(/\s+/g, " ");
        }
        if (s.last) {
            this.start.hidden = false;
            this.start.focus({preventScroll: true});
        }
    }

    // the hook's picture: Cambridge on the left, the Arab world (the project's pixel map) on the right,
    // and headlines travelling along a dotted arc toward a phone in Cambridge. Not to scale.
    heroSvg() {
        const W = 800, H = 254;
        let map = "";
        if (typeof PIXEL_MAP !== "undefined") {
            const cs = Object.values(PIXEL_MAP.countries);
            const x0 = d3.min(cs, c => c.bbox[0]), y0 = d3.min(cs, c => c.bbox[1]);
            const x1 = d3.max(cs, c => c.bbox[2]), y1 = d3.max(cs, c => c.bbox[3]);
            const k = Math.min(360 / (x1 - x0), 210 / (y1 - y0));
            map = `<g transform="translate(${430 - x0 * k},${22 - y0 * k}) scale(${k})">
                ${cs.map(c => `<path class="hh-land" d="${c.d}"/>`).join("")}<path class="hh-borders" d="${PIXEL_MAP.borders}"/></g>`;
        }
        // Cambridge, MA as a small pixel map: the city, the Charles River along its south edge, Mass Ave running
        // from Harvard Square to MIT. Simplified, not surveyed; the headlines land on a phone at Harvard Square.
        const g = 4, inPoly = (x, y, P) => {
            let inside = false;
            for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
                const [xi, yi] = P[i], [xj, yj] = P[j];
                if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
            }
            return inside;
        };
        const segDist = (x, y, L) => d3.min(d3.pairs(L), ([[ax, ay], [bx, by]]) => {
            const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)));
            return Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay));
        });
        const city = [[34, 92], [70, 58], [112, 40], [160, 46], [204, 62], [246, 92], [270, 132], [272, 168], [252, 192], [214, 198], [170, 188], [124, 176], [80, 164], [44, 140]];
        const river = [[16, 176], [64, 178], [104, 192], [150, 206], [200, 214], [246, 208], [276, 188], [292, 160]];
        const massAve = [[110, 106], [150, 130], [190, 156], [228, 176]];
        let land = "", water = "", street = "";
        for (let y = 28; y < 228; y += g) for (let x = 12; x < 296; x += g) {
            const cx = x + g / 2, cy = y + g / 2;
            if (segDist(cx, cy, river) < 9) water += `<rect x="${x}" y="${y}" width="${g}" height="${g}"/>`;
            else if (inPoly(cx, cy, city)) {
                if (segDist(cx, cy, massAve) < 2.5) street += `<rect x="${x}" y="${y}" width="${g}" height="${g}"/>`;
                else land += `<rect x="${x}" y="${y}" width="${g}" height="${g}" class="${(x / g + y / g) % 9 === 0 ? "hh-block" : ""}"/>`;
            }
        }
        const cambridge = `<g class="hh-cam"><g class="hh-cam-land">${land}</g><g class="hh-street">${street}</g><g class="hh-river">${water}</g>
            <g class="hh-mit"><rect x="220" y="168" width="20" height="12"/><rect x="224" y="160" width="12" height="8"/><rect x="228" y="156" width="4" height="4"/></g>
            <text class="hh-place" x="232" y="154" text-anchor="middle">MIT</text>
            <text class="hh-place hh-river-label" x="150" y="226" text-anchor="middle">Charles River</text>
            <text class="hh-place" x="94" y="132" text-anchor="middle">Harvard Sq.</text></g>`;
        const arc = "M560,92 C470,-12 250,-12 126,82";
        const cards = this.reduce ? "" : [0, 1, 2, 3].map(i => `<g class="hh-card"><rect x="-9" y="-6" width="18" height="12"/>
            <rect class="hh-card-line" x="-6" y="-3" width="12" height="2"/><rect class="hh-card-line2" x="-6" y="1" width="8" height="2"/>
            <animateMotion dur="3.6s" begin="${i * 0.9}s" repeatCount="indefinite" path="${arc}"/></g>`).join("");
        const pin = [[2, 0, 4], [1, 1, 6], [0, 2, 8], [0, 3, 8], [0, 4, 8], [1, 5, 6], [2, 6, 4], [3, 7, 2]]
            .map(([x, y, w]) => `<rect x="${x * 4}" y="${y * 4}" width="${w * 4}" height="4"/>`).join("");
        return `<svg class="hl-hero" viewBox="0 0 ${W} ${H}" aria-hidden="true" shape-rendering="crispEdges">
            ${map}
            ${cambridge}
            <path class="hh-arc" d="${arc}"/>
            ${cards}
            <g transform="translate(110,74)"><g class="hh-phone"><rect x="0" y="0" width="32" height="52"/><rect class="hh-screen" x="4" y="6" width="24" height="38"/>
              <rect class="hh-feed" x="6" y="10" width="20" height="6"/><rect class="hh-feed" x="6" y="20" width="20" height="6"/>
              <rect class="hh-feed" x="6" y="30" width="20" height="6"/></g>
              <g class="hh-pin" transform="translate(-36,8)">${pin}<rect class="hh-pin-dot" x="12" y="8" width="8" height="8"/></g></g>
            <text class="hh-label" x="150" y="246" text-anchor="middle">Cambridge, MA</text>
            <text class="hh-label" x="610" y="246" text-anchor="middle">The Arab world</text>
            <text class="hh-note" x="${W / 2}" y="246" text-anchor="middle">not to scale</text>
        </svg>`;
    }

    close() {
        document.removeEventListener("keydown", this.keyHandler, true);
        this.root.classList.add("is-closing");
        const done = () => {
            this.root.hidden = true;
            document.body.classList.remove("intro-open");
            this.onClose?.();
        };
        if (this.reduce) done(); else setTimeout(done, 450);
    }
}
