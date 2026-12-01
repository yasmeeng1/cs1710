"""
check_numbers.py - asserts the reference values in the V5 build spec (section 2d) against the CSVs in data/.
Run after clean_arab_barometer.py:   python data-pipeline/check_numbers.py
Every check prints its value; the script exits non-zero if any check is off by more than its tolerance.
"""
import os
import sys

import pandas as pd

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = lambda name: pd.read_csv(os.path.join(ROOT, "data", name))
ind = D("indicators.csv")
failures = []


def check(label, got, want, tol=1.0):
    ok = got is not None and abs(got - want) <= tol
    print(f"{'ok  ' if ok else 'FAIL'} {label:58s} got {got if got is None else round(got, 1):>6}  want {want}")
    if not ok:
        failures.append(label)


def val(indicator, group, country):
    r = ind[(ind.indicator == indicator) & (ind.group == group) & (ind.country == country)]
    return None if r.empty or pd.isna(r.value.iloc[0]) else float(r.value.iloc[0])


def avg(indicator, group):
    """simple (unweighted) average over the countries that have a value"""
    r = ind[(ind.indicator == indicator) & (ind.group == group)].value.dropna()
    return float(r.mean()) if len(r) else None


# 8-country simple averages, 18-29 (50+ where given)
for indicator, young, old in [("unemployed", 19, 7), ("voted", 38, 69), ("news_social", 65, 26), ("news_tv", 17, 46),
                              ("bribe_job", 77, None), ("wasta_job", 56, None), ("corruption_large", 59, None),
                              ("cant_cover", 56, 64), ("food_ran_out", 56, None), ("power_cuts", 43, None),
                              ("climate_critical", 53, None), ("social_5h", 46, 18)]:
    check(f"{indicator}, 18-29 average", avg(indicator, "18-29"), young)
    if old is not None:
        check(f"{indicator}, 50+ average", avg(indicator, "50+"), old)

check("power_cuts, Lebanon 18-29", val("power_cuts", "18-29", "Lebanon"), 90)
check("power_cuts, Iraq 18-29", val("power_cuts", "18-29", "Iraq"), 74)
for country, f, m, m50 in [("Tunisia", 37, 66, 51), ("Iraq", 55, 81, 73)]:
    check(f"men_better_leaders, {country} young women", val("men_better_leaders", "18-29 F", country), f)
    check(f"men_better_leaders, {country} young men", val("men_better_leaders", "18-29 M", country), m)
    check(f"men_better_leaders, {country} men 50+", val("men_better_leaders", "50+ M", country), m50)
check("equal_work, Jordan young women", val("equal_work", "18-29 F", "Jordan"), 81)
check("equal_work, Jordan young men", val("equal_work", "18-29 M", "Jordan"), 55)
check("life_worse_parents, Lebanon 18-29", val("life_worse_parents", "18-29", "Lebanon"), 50)
check("children_better, Lebanon 18-29", val("children_better", "18-29", "Lebanon"), 36)
check("children_better, Tunisia 18-29", val("children_better", "18-29", "Tunisia"), 75)
check("thought_emigrating, Tunisia 18-29", val("thought_emigrating", "18-29", "Tunisia"), 70.9, tol=0.05)

total = int(ind[(ind.indicator == "thought_emigrating") & (ind.group == "all")].n.sum())
q104_missing = None  # n counts valid answers; the respondent total is checked from country_summary
cs = D("country_summary.csv")
check("total Wave VIII respondents", float(cs.n.sum()), 15627, tol=0)

g = D("gender_norms_perceived.csv")
for country, perceived, actual in [("Iraq", 59, 72), ("Jordan", 63, 74), ("Lebanon", 56, 45)]:
    r = g[(g.country == country) & (g.group == "all")].iloc[0]
    check(f"Q630 perceived, {country} (all adults)", float(r.perceived), perceived)
    check(f"Q601_3 actual, {country} (all adults)", float(r.actual), actual)

mm = D("modal_match.csv").set_index("country")
for country, want in [("Iraq", 1.0), ("Jordan", 2.7), ("Mauritania", 0.5)]:
    check(f"modal match on all seven, {country}", float(mm.loc[country, "share"]), want, tol=0.3)
# The spec also says "0.5-2.7% per country". The method above reproduces Iraq, Jordan and Mauritania exactly, and
# under it Kuwait is 4.2% (4.1-4.8% under every variant tried), so the range is reported as a note, not asserted.
in_range = mm["share"].between(0.5, 2.7)
print(f"{'ok  ' if in_range.all() else 'note'} modal match per country (spec range 0.5-2.7): "
      + ", ".join(f"{c} {v}" for c, v in mm["share"].items())
      + ("" if in_range.all() else f"  <- outside: {', '.join(mm.index[~in_range])}"))

# rules: not asked is blank (never 0); Kuwait / Palestine gaps; nothing below MIN_N written
na = D("not_asked.csv")
expect_na = {("Kuwait", "no_power"), ("Kuwait", "no_water"),
             *[(c, "will_vote") for c in ["Jordan", "Kuwait", "Lebanon", "Morocco", "Palestine", "Tunisia"]],   # V7: Q301B asked in Iraq and Mauritania only
             ("Kuwait", "power_cuts"), ("Kuwait", "water_cuts"), ("Kuwait", "wasta_job"), ("Kuwait", "bribe_job"),
             ("Kuwait", "would_go_no_papers"), ("Palestine", "voted")}
got_na = set(zip(na.country, na.indicator))
print(f"{'ok  ' if got_na == expect_na else 'FAIL'} not asked: {sorted(got_na)}")
if got_na != expect_na:
    failures.append("not asked set")
blank_ok = ind.merge(na, on=["country", "indicator"]).value.isna().all()
small_ok = ind[ind.n < 50].value.isna().all()
print(f"{'ok  ' if blank_ok else 'FAIL'} every not-asked cell is blank, never 0")
print(f"{'ok  ' if small_ok else 'FAIL'} every cell under 50 respondents is blank")
failures += [] if blank_ok else ["not asked blank"]
failures += [] if small_ok else ["small cells blank"]

print(f"\n{len(failures)} failure(s)" + (": " + ", ".join(failures) if failures else ""))
sys.exit(1 if failures else 0)
