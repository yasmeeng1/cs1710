"""
CS 1710 Final Project - Prototype V5 data pipeline ("Same basics, three problems of their own")
Team: Yasmeen Galal, Khalid Alzamil, Soleei Guasp

Turns the raw Arab Barometer Wave IX microdata (fielded Aug 2025 - May 2026; 9 countries: Egypt, Iraq, Jordan,
Lebanon, Mauritania, Morocco, Palestine, Syria, Tunisia) into the small, weighted CSV files the website loads with D3.
Wave IX ONLY: no other wave is read. (Until Dec 2026 the chapters used Wave VIII; the W8 run is no longer used.)

Usage (from the project root):
    pip install pandas pyreadstat
    python data-pipeline/clean_arab_barometer.py --w9 data-pipeline/raw/ArabBarometer_WaveIX_English_Dataset_NOV_2026.sav --out data
    python data-pipeline/check_numbers.py          # asserts the reference values in the V5 spec
    python data-pipeline/embed_data.py             # copies data/*.csv into js/data-embedded.js for file://

The raw file is NOT included in the submission (it requires registration at arabbarometer.org).

Cleaning rules:
  * Every percentage is WEIGHTED with the survey weight WT, within country.
  * 98 (don't know), 99 (refused), 100 (does not wish to continue) and 99999 (refused age) are dropped from the
    denominator, so shares are "% of people who answered". 97 is a real answer in Q273C ("nothing is effective").
    In Q274A/B, 97 ("I don't have electricity / water") is NOT APPLICABLE: an outage question does not apply to a
    household without supply, so those respondents are left out of the outage shares (mostly in Mauritania).
  * Age: Q1001, valid 18-97. Age groups: 18-29, 30-49, 50+. Gender: Q1002 (1 = man, 2 = woman).
  * A cell is written only if at least MIN_N (50) unweighted respondents answered; otherwise it is left blank
    and the site shows "too few respondents". A question a country was not asked is also blank, and is listed
    in not_asked.csv so the site can say "not asked in [country]" instead.
  * Wave IX coverage (checked against the file, Nov 2026 release):
      - Palestine: the West Bank got the regional questionnaire; Gaza got a separate short instrument, so most
        Palestine shares are West Bank respondents only (Q867B, Q104 follow-ups and demographics cover both).
      - Syria: wasta (Q270_1, split A) and bribes (Q271_1, split B) were asked ONLY in Syria; Q273C only as Q273C_SYR
        (split A). Q2061A, Q274A/B, Q301A and Q210 were not asked in Syria.
      - Not in Wave IX at all: Q601_4 (university for males), Q630 (perceived agreement). Their files say so.
      - Q210 not asked in Egypt, Syria, Tunisia; Q201A_1 not asked in Egypt; Q301A not asked in Palestine, Syria.
    A question missing from the file, or empty for a whole country, is "not asked" (not_asked.csv), never 0.
  * Split samples: in Wave IX only Syria splits the sample (A asks Q270_1 and Q273C_SYR, B asks Q271_1).
  * Not used anywhere (V5 constraint): the QGAZA* module, Q700B, Q725, Q731, Q734C and the interview DATE.

V4 files kept for the current page (Wave VIII rows only): country_summary, emigration_by_age, emigration_by_education,
trust_by_institution, main_message_check, person_profiles, top_problems (now with an age `group` column).
V5 files: indicators, what_works, emig_reasons, emig_destinations, parents_future, gender_norms_perceived,
modal_match, not_asked, respondents (the anonymized cast).
"""

import argparse
import os

import pandas as pd
import pyreadstat

MIN_N = 50
INVALID = {98, 99, 100, 99999}

TRUST_VARS = {
    "Q201A_1": "Government",
    "Q201A_2": "Courts",
    "Q201A_3": "Parliament",
    "Q201B_4": "Police",
    "Q201B_6": "Army",
}

# Q2061A "most important challenge" -> petal categories used in the site.
# Grouped by answer CODE, not label: the label wording changes between waves
# ("Corruption" vs "Financial and administrative corruption"), the codes do not.
PROBLEM_CODES = {
    1: "Economy",
    2: "Corruption",
    12: "Public services",
    6: "Instability & security",      # instability
    64: "Instability & security",     # terrorism
    65: "Instability & security",     # settler terrorism (Palestine)
    19: "War in Gaza",                # new answer option in Wave IX
    7: "Foreign interference",
    17: "Climate change",
    18: "Immigration",
}  # anything else (COVID-19, Kuwait's laws / foreign investment / citizenship, other) -> "Other"
# Kuwait's country-specific version (Q2061A_KUW) reuses codes 1, 2, 12, 17; its 8/9/10 are Kuwait-only -> Other
KUW_ONLY = {8, 9, 10}
EDU_LEVELS = ["Basic or less", "Secondary", "University"]
PROBLEM_ORDER = ["Economy", "Corruption", "Public services", "Instability & security", "War in Gaza",
                 "Foreign interference", "Climate change", "Immigration", "Other"]

# Wave label -> short id. Labels are what the CSVs and the site use.
WAVES = {"w9": "IX (2025-26)"}       # Wave IX only

COLS = ["COUNTRY", "WT", "Q1001", "Q1002", "Q1003", "Q104", "Q101", "Q210",
        "Q2061A"] + list(TRUST_VARS)


def load(path, wave):
    meta_only = pyreadstat.read_sav(path, metadataonly=True)[1]
    cols = [c for c in COLS + ["Q2061A_KUW"] if c in meta_only.column_names]
    df, meta = pyreadstat.read_sav(path, usecols=cols)
    labels = meta.variable_value_labels
    for c in COLS:
        if c not in df:
            df[c] = float("nan")

    out = pd.DataFrame()
    out["country"] = df["COUNTRY"].map(labels["COUNTRY"])
    out["wave"] = wave
    out["wt"] = df["WT"]

    clean = lambda s: s.where(~s.isin(INVALID))

    age = clean(df["Q1001"])
    age = age.where(age.between(18, 97))
    out["age"] = age
    out["age_group"] = pd.cut(age, [17, 29, 49, 200], labels=["18-29", "30-49", "50+"])

    edu = clean(df["Q1003"])
    out["edu"] = edu.map({1: "Basic or less", 2: "Basic or less", 3: "Basic or less",
                          4: "Secondary", 5: "Secondary", 6: "University", 7: "University"})

    emig = clean(df["Q104"])
    out["wants_leave"] = emig.map({1: 1.0, 2: 0.0})

    econ = clean(df["Q101"])
    out["econ_good"] = econ.map({1: 1.0, 2: 1.0, 3: 0.0, 4: 0.0})

    corr = clean(df["Q210"])
    out["corruption_large"] = corr.map({1: 1.0, 2: 0.0, 3: 0.0, 4: 0.0})

    for var, name in TRUST_VARS.items():
        if var in df:
            t = clean(df[var])
            out["trust_" + name] = t.map({1: 1.0, 2: 1.0, 3: 0.0, 4: 0.0})
        else:
            out["trust_" + name] = float("nan")

    # Most important problem. Kuwait was asked a country-specific version.
    prob = clean(df["Q2061A"])
    if "Q2061A_KUW" in df and df["Q2061A_KUW"].notna().any():
        kuw = clean(df["Q2061A_KUW"]).where(lambda k: ~k.isin(KUW_ONLY), 90)
        prob = prob.fillna(kuw)
    out["problem"] = prob.map(lambda c: PROBLEM_CODES.get(int(c), "Other") if pd.notna(c) else None)
    return out


def wshare(d, col):
    """Weighted share of 1s among valid answers; None if too few answered."""
    v = d[[col, "wt"]].dropna()
    if len(v) < MIN_N:
        return None, len(v)
    return round(100 * (v[col] * v["wt"]).sum() / v["wt"].sum(), 1), len(v)


def build(df, out_dir):
    os.makedirs(out_dir, exist_ok=True)
    rows_country, rows_age, rows_edu, rows_trust, rows_prob, rows_check, rows_profile = [], [], [], [], [], [], []

    for (wave, country), d in df.groupby(["wave", "country"]):
        rec = {"wave": wave, "country": country, "n": len(d)}
        for col in ["wants_leave", "econ_good", "corruption_large"] + ["trust_" + t for t in TRUST_VARS.values()]:
            rec[col], _ = wshare(d, col)
        young = d[d.age_group == "18-29"]
        rec["youth_wants_leave"], _ = wshare(young, "wants_leave")
        rows_country.append(rec)

        for g, dg in d.groupby("age_group", observed=True):
            s, n = wshare(dg, "wants_leave")
            rows_age.append({"wave": wave, "country": country, "age_group": g, "wants_leave": s, "n": n})

        for g, dg in d.groupby("edu"):
            s, n = wshare(dg, "wants_leave")
            rows_edu.append({"wave": wave, "country": country, "education": g, "wants_leave": s, "n": n})

        for inst in TRUST_VARS.values():
            s, n = wshare(d, "trust_" + inst)
            rows_trust.append({"wave": wave, "country": country, "institution": inst, "trust": s, "n": n})

        p = d[["problem", "wt"]].dropna()
        if len(p) >= MIN_N:
            tot = p.wt.sum()
            for cat in PROBLEM_ORDER:
                rows_prob.append({"wave": wave, "country": country, "problem": cat,
                                  "share": round(100 * p.loc[p.problem == cat, "wt"].sum() / tot, 1),
                                  "n": len(p)})

        # Individual-level check for the main message, young people only:
        # does wanting to leave differ by economic rating / trust in government?
        for col, yes, no in [("econ_good", "Rates economy good", "Rates economy bad"),
                             ("trust_Government", "Trusts government", "Distrusts government")]:
            for val, label in [(1.0, yes), (0.0, no)]:
                s, n = wshare(young[young[col] == val], "wants_leave")
                rows_check.append({"wave": wave, "country": country, "group": label,
                                   "youth_wants_leave": s, "n": n})

        # Person-builder table: country x age x education x economy rating (education "All" = any level)
        for g, dg in d.groupby("age_group", observed=True):
            for edu_label in [None] + EDU_LEVELS:
                de = dg if edu_label is None else dg[dg.edu == edu_label]
                for econ_val, econ_label in [(1.0, "Good"), (0.0, "Bad")]:
                    s, n = wshare(de[de.econ_good == econ_val], "wants_leave")
                    rows_profile.append({"wave": wave, "country": country, "age_group": g,
                                         "education": edu_label or "All", "economy": econ_label,
                                         "wants_leave": s, "n": n})

    write = lambda rows, name: pd.DataFrame(rows).to_csv(os.path.join(out_dir, name), index=False)
    write(rows_country, "country_summary.csv")
    write(rows_age, "emigration_by_age.csv")
    write(rows_edu, "emigration_by_education.csv")
    write(rows_trust, "trust_by_institution.csv")
    write(rows_prob, "top_problems.csv")
    write(rows_check, "main_message_check.csv")
    write(rows_profile, "person_profiles.csv")


# =====================================================================================================
# V5 tables
# =====================================================================================================
GROUPS = ["all", "18-29", "30-49", "50+", "18-29 F", "18-29 M", "50+ F", "50+ M"]

# indicator -> (variable, codes counted as "yes", chapter, extra condition on the respondent or None)
INDICATORS = {
    "news_social":         ("Q421",    {6},    "hook",   None),
    "news_tv":             ("Q421",    {5},    "hook",   None),
    "social_5h":           ("Q424",    {4, 5}, "hook",   None),
    "corruption_large":    ("Q210",    {1},    "basics", None),
    "no_crackdown":        ("Q211_2",  {3, 4}, "basics", None),
    "cant_cover":          ("Q1016",   {3, 4}, "basics", None),
    "food_ran_out":        ("Q112_2",  {1, 2}, "basics", None),
    "power_cuts":          ("Q274A",   {1, 2}, "basics", None),
    "water_cuts":          ("Q274B",   {1, 2}, "basics", None),
    "climate_critical":    ("Q728_7",  {1},    "basics", None),
    "unemployed":          ("Q1005",   {6},    "jobs",   None),
    "wasta_job":           ("Q270_1",  {1},    "jobs",   None),
    "bribe_job":           ("Q271_1",  {1, 2}, "jobs",   None),
    "econ_bad":            ("Q101",    {3, 4}, "jobs",   None),
    "voted":               ("Q301A",   {1},    "voice",  None),
    "democracy_best":      ("Q516_4",  {1, 2}, "voice",  None),
    "expression_limited":  ("Q521_1",  {3, 4}, "voice",  None),
    "men_better_leaders":  ("Q601_3",  {1, 2}, "gender", None),
    "man_final_say":       ("Q601_18", {1, 2}, "gender", None),
    "equal_work":          ("Q601_5",  {1, 2}, "gender", None),
    "univ_men_first":      ("Q601_4",  {1, 2}, "gender", None),
    "thought_emigrating":  ("Q104",    {1},    "exit",   None),
    "would_go_no_papers":  ("Q104C",   {1},    "exit",   "Q104==1"),
    "life_better_parents": ("Q867A",   {1},    "future", None),
    "life_worse_parents":  ("Q867A",   {3},    "future", None),
    "children_better":     ("Q867B",   {1},    "future", None),
}
# answer codes that mean "this question does not apply to me": left out of the denominator
NOT_APPLICABLE = {"Q274A": {97}, "Q274B": {97}}
REASONS = {1: "Economic", 2: "Political", 3: "Religious", 4: "Security", 5: "Education", 6: "Family", 7: "Corruption"}
DEST_GROUPS = [("Gulf", range(1, 7)), ("Other Arab", range(7, 13)), ("Turkey", [13]), ("North America", [14, 15]),
               ("Europe", range(16, 23)), ("Other", [23, 24, 25, 90])]
Q630_MID = {1: 10, 2: 30, 3: 50, 4: 70, 5: 90}
FUTURE = {1: "Better", 2: "Same", 3: "Worse"}
# the seven questions of the "average young person" card; two are collapsed to the indicator's yes/no
MODAL_VARS = [("Q1005", None), ("Q104", None), ("Q301A", None), ("Q421", None), ("Q867A", None),
              ("Q601_3", {1, 2}), ("Q1016", {3, 4})]
NEVER_USED = ("QGAZA", "Q700B", "Q725", "Q731", "Q734C", "DATE")


def load_v5(path):
    meta = pyreadstat.read_sav(path, metadataonly=True)[1]
    want = {"COUNTRY", "WT", "Q1001", "Q1002", "Q1010D_1", "Q1003", "Q2061A", "Q2061A_KUW", "Q273C", "Q273C_KUW", "Q273C_SYR", "Q630", "Q104B_TUN"}
    want |= {v for v, *_ in INDICATORS.values()}
    want |= {f"Q104A_2_{k}" for k in list(REASONS) + [90, 98, 99]}
    want |= {f"Q104B_{k}" for k in list(range(1, 26)) + [90, 98, 99]}
    assert not [c for c in want if c.startswith(NEVER_USED)], "a V5-excluded variable was requested"
    df, meta = pyreadstat.read_sav(path, usecols=[c for c in want if c in meta.column_names])
    labels = meta.variable_value_labels
    missing = sorted(c for c in want if c not in df)
    if missing:
        print("Not in this file (treated as not asked):", ", ".join(missing))
    for c in missing:
        df[c] = float("nan")
    df["country"] = df["COUNTRY"].map(labels["COUNTRY"])
    age = df["Q1001"].where(df["Q1001"].between(18, 97))
    df["age_group"] = pd.cut(age, [17, 29, 49, 200], labels=["18-29", "30-49", "50+"]).astype(object)
    df["sex"] = df["Q1002"].map({1: "M", 2: "F"})
    # Wave IX splits the sample only in Syria: half B asks Q271_1 (bribes); everyone else counts as "A"
    df["split"] = "A"
    df.loc[df["Q271_1"].notna(), "split"] = "B"
    return df, labels


def groups_of(d):
    """yield (group name, rows) for the eight V5 groups"""
    yield "all", d
    for g in ["18-29", "30-49", "50+"]:
        yield g, d[d.age_group == g]
    for g in ["18-29", "50+"]:
        for sx in ["F", "M"]:
            yield f"{g} {sx}", d[(d.age_group == g) & (d.sex == sx)]


def valid(s):
    return s.notna() & ~s.isin(INVALID)


def share(d, var, yes, extra_valid=None):
    """weighted % of valid answers in `yes`; (None, n) below MIN_N"""
    ok = (valid(d[var]) & ~d[var].isin(NOT_APPLICABLE.get(var, set()))) if extra_valid is None else extra_valid
    v = d[ok]
    n = len(v)
    if n < MIN_N:
        return None, n
    return round(100 * v.loc[v[var].isin(yes), "WT"].sum() / v["WT"].sum(), 1), n


def build_v5(path, out_dir):
    df, labels = load_v5(path)
    rows = {k: [] for k in ["indicators", "what_works", "emig_reasons", "emig_destinations", "parents_future",
                            "gender_norms_perceived", "modal_match", "not_asked", "top_problems"]}
    asked = {}                                               # (country, var) -> was the question asked there?
    for c, d in df.groupby("country"):
        for var in {v for v, *_ in INDICATORS.values()} | {"Q273C", "Q273C_KUW", "Q273C_SYR", "Q2061A", "Q2061A_KUW", "Q630"}:
            asked[(c, var)] = bool(d[var].notna().any())

    for c, d in df.groupby("country"):
        for ind, (var, yes, chapter, cond) in INDICATORS.items():
            if not asked[(c, var)]:
                rows["not_asked"].append({"country": c, "indicator": ind, "variable": var})
            for g, dg in groups_of(d):
                sub = dg[dg["Q104"] == 1] if cond == "Q104==1" else dg
                v, n = share(sub, var, yes) if asked[(c, var)] else (None, 0)
                rows["indicators"].append({"country": c, "group": g, "indicator": ind, "chapter": chapter, "value": v, "n": n})

        # what works (Q273C); Wave IX asked it only in Syria (Q273C_SYR, split A)
        var = next((v for v in ["Q273C", "Q273C_KUW", "Q273C_SYR"] if asked[(c, v)]), None)
        opts = {k: lab for k, lab in labels[var].items() if k not in INVALID} if var else {}
        for g, dg in (groups_of(d) if var else []):
            ok = valid(dg[var])
            v = dg[ok]
            for k, lab in opts.items():
                sh = round(100 * v.loc[v[var] == k, "WT"].sum() / v["WT"].sum(), 1) if len(v) >= MIN_N else None
                rows["what_works"].append({"country": c, "group": g, "variable": var, "option": int(k), "label": lab,
                                           "share": sh, "n": len(v)})

        # reasons and destinations: among Q104 = 1, multi-select 0/1; "don't know"/"refused" ticked = no answer
        y = d[d["Q104"] == 1]
        for g, dg in groups_of(y):
            r_ok = dg[[f"Q104A_2_{k}" for k in REASONS]].notna().any(axis=1) & (dg["Q104A_2_98"] != 1) & (dg["Q104A_2_99"] != 1)
            for k, lab in REASONS.items():
                v, n = share(dg, f"Q104A_2_{k}", {1}, r_ok)
                rows["emig_reasons"].append({"country": c, "group": g, "reason": lab, "code": k, "share": v, "n": n})
            # a country is never offered as its own destination, so that column is empty there: not chosen, not missing
            dcols = [f"Q104B_{k}" for k in list(range(1, 26)) + [90]]
            d_ok = dg[dcols].notna().any(axis=1) & (dg["Q104B_98"] != 1) & (dg["Q104B_99"] != 1)
            dv = dg[d_ok].assign(**{k: dg.loc[d_ok, k].fillna(0) for k in dcols})
            for name, codes in DEST_GROUPS:
                hit = dv[[f"Q104B_{k}" for k in codes]].eq(1).any(axis=1)
                sh = round(100 * dv.loc[hit, "WT"].sum() / dv["WT"].sum(), 1) if len(dv) >= MIN_N else None
                rows["emig_destinations"].append({"country": c, "group": g, "destination": name, "share": sh, "n": len(dv)})

        # better / same / worse than parents (Q867A) and for children (Q867B)
        for g, dg in groups_of(d):
            for q in ["Q867A", "Q867B"]:
                for k, lab in FUTURE.items():
                    v, n = share(dg, q, {k})
                    rows["parents_future"].append({"country": c, "group": g, "question": q, "answer": lab, "share": v, "n": n})

        # Q630: what share of citizens do people THINK agree men are better leaders, vs the actual Q601_3 share
        for g, dg in groups_of(d):
            p = dg[dg["Q630"].isin(list(Q630_MID))]           # Q630 is not in Wave IX: perceived stays blank
            perceived = round((p["Q630"].map(Q630_MID) * p["WT"]).sum() / p["WT"].sum(), 1) if len(p) >= MIN_N else None
            actual, an = share(dg, "Q601_3", {1, 2})
            rows["gender_norms_perceived"].append({"country": c, "group": g, "perceived": perceived, "perceived_n": len(p),
                                                   "actual": actual, "actual_n": an})

        # top problems by age group (Kuwait: its own version of the question)
        pv = "Q2061A" if asked[(c, "Q2061A")] else "Q2061A_KUW"
        prob = d[pv].where(valid(d[pv]))
        if pv == "Q2061A_KUW":
            prob = prob.where(~prob.isin(KUW_ONLY), 90)
        cat = prob.map(lambda x: PROBLEM_CODES.get(int(x), "Other") if pd.notna(x) else None)
        dd = d.assign(problem=cat)
        for g, dg in groups_of(dd):
            p = dg[dg.problem.notna()]
            for name in PROBLEM_ORDER:
                sh = round(100 * p.loc[p.problem == name, "WT"].sum() / p["WT"].sum(), 1) if len(p) >= MIN_N else None
                rows["top_problems"].append({"wave": WAVES["w9"], "country": c, "group": g, "problem": name, "share": sh, "n": len(p)})

        # modal answers of 18-29s on seven questions, and the weighted share matching all seven
        young = d[d.age_group == "18-29"].copy()
        used = [(v, col) for v, col in MODAL_VARS if asked[(c, v)]]
        cols = []
        for v, collapse in used:
            col = young[v].where(valid(young[v]))
            if collapse is not None:
                col = col.map(lambda x, s=collapse: None if pd.isna(x) else (1 if x in s else 0))
            young["m_" + v] = col
            cols.append("m_" + v)
        full = young.dropna(subset=cols)
        if full.empty:
            continue
        modes = {cname: full.groupby(cname)["WT"].sum().idxmax() for cname in cols}
        match = full[cols].eq(pd.Series(modes)).all(axis=1)
        rows["modal_match"].append({"country": c, "share": round(100 * full.loc[match, "WT"].sum() / full["WT"].sum(), 1),
                                    "n": len(full), "questions": len(cols),
                                    "modal_answers": "; ".join(f"{cname[2:]}={modal_label(labels, cname[2:], mv)}"
                                                               for cname, mv in modes.items())})

    # headscarf: COUNTRY-LEVEL share of women who always wear the hijab in public (Q1010D_1 == 1). Q1010D_1 is asked
    # only of Muslim women, so the denominator is ALL women (others count as not wearing); not asked in Kuwait.
    # Used only to give some cast portraits a headscarf at random, never as a fact about any respondent,
    # and never exported per person.
    hs = []
    for c, d in df.groupby("country"):
        for g, dg in [("women", d[d.sex == "F"]), ("women 18-29", d[(d.sex == "F") & (d.age_group == "18-29")])]:
            v = dg if dg["Q1010D_1"].notna().any() else dg.iloc[0:0]
            sh = round(100 * v.loc[v["Q1010D_1"] == 1, "WT"].sum() / v["WT"].sum(), 1) if len(v) >= MIN_N else None
            hs.append({"country": c, "group": g, "share": sh, "n": len(v)})
    pd.DataFrame(hs).to_csv(os.path.join(out_dir, "headscarf.csv"), index=False)

    # thought about emigrating by education, all ages and 18-29 (for the jobs chapter)
    edu = df["Q1003"].where(valid(df["Q1003"])).map({1: "Basic or less", 2: "Basic or less", 3: "Basic or less",
                                                       4: "Secondary", 5: "Secondary", 6: "University", 7: "University"})
    de = df.assign(edu=edu)
    er = []
    for c, d in de.groupby("country"):
        for g, dg in [("all", d), ("18-29", d[d.age_group == "18-29"])]:
            for lev in EDU_LEVELS:
                v, n = share(dg[dg.edu == lev], "Q104", {1})
                er.append({"country": c, "group": g, "education": lev, "value": v, "n": n})
    pd.DataFrame(er).to_csv(os.path.join(out_dir, "emigration_by_education_age.csv"), index=False)

    write = lambda key, name: pd.DataFrame(rows[key]).to_csv(os.path.join(out_dir, name), index=False)
    for key in rows:
        write(key, key + ".csv")
    build_respondents(df, labels, asked, out_dir)


def modal_label(labels, var, code):
    """label for a modal answer; the two collapsed questions read as their yes / no"""
    if var == "Q601_3":
        return "Agree" if code == 1 else "Disagree"
    if var == "Q1016":
        return "Income does not cover expenses" if code == 1 else "Income covers expenses"
    return labels[var].get(code, str(int(code)))


def answer_label(labels, var, x):
    if pd.isna(x):
        return None
    if x in (98, 100):
        return "Don't know"
    if x == 99:
        return "Refused"
    return labels.get(var, {}).get(x, str(int(x)))


def build_respondents(df, labels, asked, out_dir):
    """The cast: split-A 18-29 year olds, anonymized. No region, exact age, income, religion, ethnicity, free text."""
    y = df[(df.age_group == "18-29") & (df.split == "A")].copy()
    need = ["Q104", "Q1005", "Q867A", "Q601_3"]
    elig = pd.concat([valid(y[v]) for v in need], axis=1).all(axis=1)
    # the split-A chapter questions must be answered wherever the country was asked them
    for v in ["Q270_1", "Q516_4", "Q601_18"]:            # (in Wave IX, Q270_1 only in Syria)
        was_asked = y["country"].map(lambda c, v=v: asked[(c, v)])
        elig &= ~was_asked | valid(y[v])
    q273 = y["Q273C"].where(y["Q273C"].notna(), y["Q273C_KUW"]).where(lambda s: s.notna(), y["Q273C_SYR"])
    q273_asked = y["country"].map(lambda c: any(asked[(c, v)] for v in ["Q273C", "Q273C_KUW", "Q273C_SYR"]))
    elig &= ~q273_asked | valid(q273)
    y = y[elig].copy()
    y["q273_var"] = [next((v for v in ["Q273C", "Q273C_KUW", "Q273C_SYR"] if pd.notna(r[v])), None) for _, r in y.iterrows()]
    y = y.sort_values(["country"], kind="stable").reset_index(drop=True)

    out = pd.DataFrame({"id": [f"R{i + 1:04d}" for i in range(len(y))], "country": y["country"],
                        "gender": y["sex"].map({"F": "Woman", "M": "Man"}), "age_group": "18-29",
                        "wt": y["WT"].round(4)})
    for ind, (var, yes, _, cond) in INDICATORS.items():
        col = []
        for _, r in y.iterrows():
            if not asked[(r.country, var)]:
                col.append("Not asked")
            elif cond == "Q104==1" and r["Q104"] != 1:
                col.append("Not asked (had not thought about emigrating)")
            elif var == "Q271_1" and pd.isna(r[var]):
                col.append("Not asked (other half of the sample)")
            else:
                col.append(answer_label(labels, var, r[var]) or "No answer")
        out[ind] = col
        out[ind + "_yes"] = [None if pd.isna(r[var]) or r[var] in INVALID or r[var] in NOT_APPLICABLE.get(var, set())
                             else int(r[var] in yes) for _, r in y.iterrows()]
    out["what_works"] = [answer_label(labels, v, r[v]) if isinstance(v, str) else None for v, (_, r) in zip(y["q273_var"], y.iterrows())]
    out["men_better_leaders_guess"] = [answer_label(labels, "Q630", x) or "Not asked" for x in y["Q630"]]
    reasons, dests = [], []
    for _, r in y.iterrows():
        if r["Q104"] != 1:
            reasons.append(None); dests.append(None); continue
        reasons.append("; ".join(lab for k, lab in REASONS.items() if r[f"Q104A_2_{k}"] == 1) or None)
        dests.append("; ".join(name for name, codes in DEST_GROUPS if any(r[f"Q104B_{k}"] == 1 for k in codes)) or None)
    out["emig_reasons"] = reasons
    out["destinations"] = dests
    out.to_csv(os.path.join(out_dir, "respondents.csv"), index=False)


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description="Wave IX (2025-26) only")
    ap.add_argument("--w9", required=True, help="path to ArabBarometer_WaveIX_English_Dataset_NOV_2026.sav")
    ap.add_argument("--out", default="data")
    a = ap.parse_args()
    df = load(a.w9, WAVES["w9"])
    build(df, a.out)                       # summary tables, Wave IX only
    build_v5(a.w9, a.out)                  # chapter tables
    print("Wrote cleaned files to", a.out)
    print(df.groupby("country").size().to_string(), "\ntotal", len(df))
