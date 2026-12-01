/*
 * ui.js - one tiny shared helper: a group of toggle chips, styled like the focus-country chips.
 *   chipGroup(container, {options: [{key, label}], value, onChange, allowNone})
 * Clicking the pressed chip again clears it when allowNone is true. Returns {set(value), get()}.
 */
function chipGroup(container, {options, value = null, onChange = () => {}, allowNone = false, className = "chip chip-sm"}) {
    const root = typeof container === "string" ? d3.select("#" + container) : d3.select(container);
    let state = value;
    const buttons = root.selectAll("button").data(options, d => d.key).join("button")
        .attr("type", "button").attr("class", className).text(d => d.label)
        .on("click", (event, d) => {
            const next = allowNone && state === d.key ? null : d.key;
            set(next);
            onChange(next);
        });
    function set(v) {
        state = v;
        buttons.attr("aria-pressed", d => d.key === state);
    }
    set(value);
    return {set, get: () => state};
}
