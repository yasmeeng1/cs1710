/*
 * Deck - the story as full-screen slides.
 *
 *   - One slide per story beat (index.html: <section class="slide" data-title="...">), in story order.
 *   - A fixed column of dots on the right, one per slide: the current one is highlighted; clicking a dot jumps
 *     straight to its slide. Each dot is a button labelled with its slide's title.
 *   - ↓ goes to the next slide, ↑ to the previous one. Nothing moves on its own: a slide stays until the reader
 *     chooses to move. Keys pressed inside text fields, sliders, selects or any control that handles arrows itself
 *     (it calls preventDefault, or has a role that uses arrows) are left alone.
 *   - A slide whose content is taller than the screen scrolls inside itself (mouse, touch, Space / Page Down).
 *   - Only the current slide is focusable / clickable (the others are inert), and the URL hash names it, so a
 *     link to #exit opens that slide.
 */
class Deck {

    constructor({deck, dots, status}) {
        this.deck = document.getElementById(deck);
        this.track = this.deck.querySelector(".deck-track");
        this.slides = Array.from(this.deck.querySelectorAll(".slide"));
        this.dotsNav = document.getElementById(dots);
        this.status = document.getElementById(status);
        this.index = -1;
        this.locked = () => document.body.classList.contains("intro-open");
        this.listeners = [];
        this.init();
    }

    init() {
        const n = this.slides.length;
        this.slides.forEach((s, i) => {
            s.setAttribute("tabindex", "-1");                 // so focus (and Space / Page Down) can land on the slide
            s.setAttribute("aria-label", `${s.dataset.title} (slide ${i + 1} of ${n})`);
        });
        const ol = this.dotsNav.querySelector("ol");
        this.dots = this.slides.map((s, i) => {
            const li = document.createElement("li");
            const b = document.createElement("button");
            b.type = "button";
            b.className = "deck-dot";
            b.setAttribute("aria-label", `${s.dataset.title} (slide ${i + 1} of ${n})`);
            b.innerHTML = `<span class="deck-dot-mark" aria-hidden="true"></span><span class="deck-dot-label" aria-hidden="true">${s.dataset.title}</span>`;
            b.addEventListener("click", () => this.go(i, {focus: false}));
            li.appendChild(b);
            ol.appendChild(li);
            return b;
        });

        document.addEventListener("keydown", e => this.onKey(e));
        // the deck itself never scrolls: only the track moves. Guard against focus() or scrollIntoView() nudging it.
        this.deck.addEventListener("scroll", () => { this.deck.scrollTop = 0; this.deck.scrollLeft = 0; });
        window.addEventListener("hashchange", () => {
            const i = this.indexOf(location.hash.slice(1));
            if (i >= 0 && i !== this.index) this.go(i);
        });
        const start = this.indexOf(location.hash.slice(1));
        this.go(start >= 0 ? start : 0, {instant: true, focus: false});
    }

    indexOf(id) { return id ? this.slides.findIndex(s => s.id === id) : -1; }

    onKey(e) {
        if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
        if (this.locked() || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
        const t = e.target instanceof Element ? e.target : null;
        if (t && t.closest('input, select, textarea, [contenteditable=""], [contenteditable="true"], ' +
            '[role="slider"], [role="spinbutton"], [role="listbox"], [role="combobox"], [role="menu"], [role="menubar"], ' +
            '[role="radiogroup"], [role="tablist"], [role="grid"], [role="tree"], [role="treegrid"], [data-own-arrows]')) return;
        e.preventDefault();
        this.go(this.index + (e.key === "ArrowDown" ? 1 : -1));
    }

    go(i, {instant = false, focus = true} = {}) {
        i = Math.max(0, Math.min(this.slides.length - 1, i));
        const changed = i !== this.index;
        this.index = i;
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        this.track.classList.toggle("no-anim", instant || reduce);
        this.track.style.setProperty("--slide", i);
        this.slides.forEach((s, k) => {
            s.toggleAttribute("inert", k !== i);
            s.classList.toggle("is-current", k === i);
        });
        this.dots.forEach((d, k) => {
            if (k === i) d.setAttribute("aria-current", "step"); else d.removeAttribute("aria-current");
        });
        const cur = this.slides[i];
        this.dotsNav.classList.toggle("on-dark", cur.classList.contains("stage-message"));
        if (!changed) return;
        if (location.hash.slice(1) !== cur.id) history.replaceState(null, "", "#" + cur.id);
        this.status.textContent = `${cur.dataset.title}. Slide ${i + 1} of ${this.slides.length}.`;
        if (focus) cur.focus({preventScroll: true});
        this.listeners.forEach(f => f(cur, i));
    }

    goTo(id, opts) { const i = this.indexOf(id); if (i >= 0) this.go(i, opts); }
    onChange(f) { this.listeners.push(f); }
    current() { return this.slides[this.index]; }
}
