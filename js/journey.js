/*
 * Journey - the pair travels through the chapters.
 *
 * A slim bar fixed to the top of the page, shown once the reader has scrolled past the homepage map. It lists the
 * chapters; clicking one scrolls to it. The followed pair's two pixel portraits stand above the chapter being read
 * and walk to the next one as the reader scrolls. Normal scrolling still does everything; the bar is a shortcut.
 */
class Journey {

    constructor(navId, chapters, homeId) {
        this.nav = document.getElementById(navId);
        this.chapters = chapters.filter(c => document.getElementById(c.id));
        this.current = null;
        const reduce = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

        this.nav.innerHTML = `<div class="jr-track"><div class="jr-pair" aria-hidden="true"></div><ol class="jr-list"></ol></div>`;
        this.track = this.nav.querySelector(".jr-track");
        this.list = this.nav.querySelector(".jr-list");
        this.walker = this.nav.querySelector(".jr-pair");
        this.buttons = this.chapters.map(c => {
            const li = document.createElement("li");
            const b = document.createElement("button");
            b.type = "button";
            b.className = "jr-stop";
            b.innerHTML = `<span class="jr-dot" aria-hidden="true"></span><span class="jr-label">${c.label}</span>`;
            b.addEventListener("click", () => c.action ? c.action()
                : document.getElementById(c.id).scrollIntoView({behavior: reduce() ? "auto" : "smooth", block: "start"}));
            li.appendChild(b);
            this.list.appendChild(li);
            return b;
        });

        // hidden while the homepage map is on screen
        const home = document.getElementById(homeId);
        new IntersectionObserver(es => this.show(!es[0].isIntersecting), {threshold: 0.15}).observe(home);

        // the chapter crossing the upper-middle of the screen is the one being read
        const seen = new Map();
        const io = new IntersectionObserver(es => {
            es.forEach(e => seen.set(e.target.id, e.isIntersecting));
            const cur = this.chapters.find(c => seen.get(c.id));
            if (cur) this.setCurrent(cur.id);
        }, {rootMargin: "-38% 0px -58% 0px"});
        this.chapters.filter(c => !c.action).forEach(c => io.observe(document.getElementById(c.id)));
        window.addEventListener("resize", () => this.place());
        this.show(false);
    }

    show(on) {
        this.nav.classList.toggle("is-on", on);
        this.nav.toggleAttribute("inert", !on);
        this.nav.setAttribute("aria-hidden", on ? "false" : "true");
    }

    setCurrent(id) {
        if (id === this.current) return;
        this.current = id;
        this.buttons.forEach((b, i) => {
            if (this.chapters[i].id === id) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current");
        });
        this.place();
    }

    // the pair stands above the current stop; on narrow screens the list scrolls so the stop stays in view
    place() {
        const i = this.chapters.findIndex(c => c.id === this.current);
        if (i < 0) { this.walker.style.opacity = 0; return; }
        const b = this.buttons[i], dot = b.querySelector(".jr-dot");
        const x = dot.offsetLeft + b.offsetLeft + dot.offsetWidth / 2;
        this.walker.style.opacity = 1;
        this.walker.style.transform = `translateX(${x}px)`;
        const over = this.track.scrollWidth > this.track.clientWidth;
        if (over) this.track.scrollTo({left: Math.max(0, x - this.track.clientWidth / 2), behavior: "smooth"});
    }

    setPair(html, label) {
        this.walker.innerHTML = html;
        this.walker.title = label;
    }
}
