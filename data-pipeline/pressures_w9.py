"""
Wave IX "pressures" for the country file (js/countryfile.js).

Reads ONLY the Wave IX respondent file and writes one small country-level table,
data/pressures_w9.csv, with weighted shares for young respondents (ages 18-29):

    measure      variable    share = weighted % of valid answers that are ...
    food_worry   Q131_1      "yes": worried about not having enough food
    food_ranout  Q131_6      "yes": household ran out of food
    budget       Q1016       codes 3 or 4: household income does not cover expenses
    jobs         Q204_2      codes 3 or 4: government performance creating employment is bad / very bad
    housing      Q204A_10    codes 3 or 4: dissatisfied with affordable housing
    thought      Q104        code 1: has ever thought about emigrating
    preparing    Q104B_ALL   "yes": preparing to emigrate. Asked ONLY of people who said yes to Q104,
                             so its denominator is 18-29s who have thought about emigrating, not all 18-29s.

Rules
  * Weighted with WT, within country. Only respondents aged 18-29 (Q1001) are used.
  * Missing: the documented special codes 96, 97, 98, 99, 100 (and 99999 for age), plus any code whose value
    label says don't know / refused / declined / not applicable / missing. Each measure also keeps only its
    listed valid codes, so anything unexpected is dropped rather than counted.
  * Codes are checked against the file's value labels before anything is computed. For the yes/no items
    (Q131_1, Q131_6, Q104B_ALL) the "yes" and "no" codes are read from the labels; if a label set does not
    look like yes/no the script stops and prints the labels instead of guessing.
  * status per country and measure:
        ok         share written (at least MIN_N valid answers)
        too_few    fewer than MIN_N valid answers; share left blank
        not_asked  the variable is absent from the file, or no young respondent in that country has a
                   substantive answer (for example everyone is coded 97, not applicable)
  * Countries that are not in the Wave IX file get no rows; the site shows them as "not surveyed in Wave IX".

Usage (also run automatically by clean_arab_barometer.py when --w9 is given):
    python data-pipeline/pressures_w9.py --w9 raw/ArabBarometer_WaveIX_English_Dataset_NOV_2026.sav --out data
"""

import argparse
import os
import re

import pandas as pd
import pyreadstat

WAVE = "IX (2025-26)"
MIN_N = 50
SPECIAL_CODES = {96, 97, 98, 99, 100}
SPECIAL_LABEL = re.compile(r"don.?t know|refus|declin|not applicable|not asked|missing|does not wish|no answer|\bn/?a\b", re.I)
NOT_APPLICABLE_LABEL = re.compile(r"not applicable|not asked|skip", re.I)

# yes=None -> read the "yes"/"no" codes from the value labels
MEASURES = [
    {"measure": "food_worry",  "var": "Q131_1",    "yes": None,   "valid": None},
    {"measure": "food_ranout", "var": "Q131_6",    "yes": None,   "valid": None},
    {"measure": "budget",      "var": "Q1016",     "yes": {3, 4}, "valid": {1, 2, 3, 4}},
    {"measure": "jobs",        "var": "Q204_2",    "yes": {3, 4}, "valid": {1, 2, 3, 4}},
    {"measure": "housing",     "var": "Q204A_10",  "yes": {3, 4}, "valid": {1, 2, 3, 4}},
    {"measure": "thought",     "var": "Q104",      "yes": {1},    "valid": {1, 2}},
    {"measure": "preparing",   "var": "Q104B_ALL", "yes": None,   "valid": None, "among": "thought"},
]


def yes_no_codes(var, labels):
    """Return ({yes codes}, {valid codes}) from a yes/no label set, or stop with the labels printed."""
    lab = {int(k): str(v) for k, v in labels.items()}
    yes = {k for k, v in lab.items() if re.match(r"\s*yes\b", v, re.I)}
    no = {k for k, v in lab.items() if re.match(r"\s*no\b", v, re.I)}
    if len(yes) != 1 or len(no) != 1:
        raise SystemExit(f"{var}: value labels do not look like a single yes / no pair, so the script will not "
                         f"guess which answers count. Labels: {lab}. Set 'yes' and 'valid' for {var} in MEASURES.")
    return yes, yes | no


def check_codes(var, labels, yes, valid):
    """Make sure the codes we count exist and are not special codes; print them so a person can audit."""
    lab = {int(k): str(v) for k, v in labels.items()}
    missing = [c for c in valid if c not in lab]
    if lab and missing:
        raise SystemExit(f"{var}: expected codes {sorted(missing)} have no value label. Labels: {lab}")
    bad = [c for c in valid if c in lab and SPECIAL_LABEL.search(lab[c])]
    if bad:
        raise SystemExit(f"{var}: codes {bad} are labelled as missing-type answers. Labels: {lab}")
    print(f"  {var}: counting {sorted(yes)} {[lab.get(c) for c in sorted(yes)]} out of valid {sorted(valid)}")


def special_codes(labels):
    lab = {int(k): str(v) for k, v in (labels or {}).items()}
    return SPECIAL_CODES | {k for k, v in lab.items() if SPECIAL_LABEL.search(v)}


def not_applicable_codes(labels):
    lab = {int(k): str(v) for k, v in (labels or {}).items()}
    return {97} | {k for k, v in lab.items() if NOT_APPLICABLE_LABEL.search(v)}


def compute(df, value_labels, country_labels):
    """df: raw Wave IX columns; returns the rows of pressures_w9.csv."""
    out = pd.DataFrame({"country": df["COUNTRY"].map(country_labels), "wt": pd.to_numeric(df["WT"], errors="coerce")})
    age = df["Q1001"].where(~df["Q1001"].isin(SPECIAL_CODES | {99999}))
    out = out[(age >= 18) & (age <= 29) & (out.wt > 0)].copy()
    rows_idx = out.index

    specs = []
    for m in MEASURES:
        var = m["var"]
        if var not in df:
            print(f"  {var}: not in the file -> not_asked everywhere")
            specs.append((m, None, None))
            continue
        labels = value_labels.get(var, {})
        yes, valid = (m["yes"], m["valid"]) if m["yes"] is not None else yes_no_codes(var, labels)
        check_codes(var, labels, yes, valid)
        raw = df.loc[rows_idx, var]
        na_codes = not_applicable_codes(labels)
        clean = raw.where(~raw.isin(special_codes(labels))).where(raw.isin(valid))
        out[m["measure"]] = clean.isin(yes).astype(float).where(clean.notna())
        out[m["measure"] + "__answered"] = raw.notna() & ~raw.isin(na_codes)
        specs.append((m, yes, valid))

    rows = []
    for country, d in out.groupby("country"):
        for m, yes, valid in specs:
            rec = {"wave": WAVE, "country": country, "measure": m["measure"], "variable": m["var"],
                   "share": None, "n": 0, "status": "not_asked"}
            if yes is not None:
                base = d
                if m.get("among"):
                    base = d[d[m["among"]] == 1.0]          # Q104B: only those who have thought about emigrating
                v = base[[m["measure"], "wt"]].dropna()
                rec["n"] = len(v)
                if not base[m["measure"] + "__answered"].any():
                    rec["status"] = "not_asked"
                elif len(v) < MIN_N:
                    rec["status"] = "too_few"
                else:
                    rec["share"] = round(100 * (v[m["measure"]] * v["wt"]).sum() / v["wt"].sum(), 1)
                    rec["status"] = "ok"
            rows.append(rec)
    return rows


def build(path, out_dir):
    print("Wave IX pressures from", path)
    meta = pyreadstat.read_sav(path, metadataonly=True)[1]
    cols = ["COUNTRY", "WT", "Q1001"] + [m["var"] for m in MEASURES]
    present = [c for c in cols if c in meta.column_names]
    for need in ["COUNTRY", "WT", "Q1001", "Q104"]:
        if need not in present:
            raise SystemExit(f"{need} is not in {path}; is this the Wave IX file?")
    df, meta = pyreadstat.read_sav(path, usecols=present)
    rows = compute(df, meta.variable_value_labels, meta.variable_value_labels["COUNTRY"])
    os.makedirs(out_dir, exist_ok=True)
    out = pd.DataFrame(rows, columns=["wave", "country", "measure", "variable", "share", "n", "status"])
    out.to_csv(os.path.join(out_dir, "pressures_w9.csv"), index=False)
    print(out.pivot(index="country", columns="measure", values="share").to_string())


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--w9", required=True, help="path to the Wave IX .sav file")
    ap.add_argument("--out", default="data")
    a = ap.parse_args()
    build(a.w9, a.out)
