# Same Basics, Different Problems: CS 1710 Final Project, Prototype V5

**Team:** Yasmeen Galal · Khalid Alzamil · Soleei Guasp

A scrolling data story, built with D3, about young people (ages 18–29) in the Arab world: the everyday basics they share with
their parents, the problems that are their own (jobs, voice, gender norms), and whether they want to leave.
Two real, anonymized respondents per country (a woman and a man) go with the reader through every chapter.

**Data:** Arab Barometer.
- **Story chapters:** Wave VIII (2023–24). 8 countries: Iraq, Jordan, Kuwait, Lebanon, Mauritania, Morocco, Palestine, Tunisia.
  For each chapter we checked which wave has more data; Wave VIII wins or ties everywhere except the departures board.
- **Departures board (Chapter 5):** Wave IX (2025–26, `data/w9/`): 9 countries, all asked "without papers" (Wave VIII: 8, Kuwait not asked).
  The pair are Wave VIII respondents, so Egypt and Syria have no pair there, and Kuwait has no flight.
- **Homepage map and country files:** Wave IX (2025–26), ages 18–29. 9 countries: the Wave VIII set plus Egypt and Syria, minus Kuwait.
  The map also marks every country surveyed in Waves VI-3, VII, VIII or IX.

---

## Run the site

**Option 1: open the file.** Double-click `index.html`. Browsers block `d3.csv` over `file://`, so the page reads the same
data from `js/data-embedded.js`.

**Option 2: serve the folder** (loads the CSVs directly):

```bash
python3 -m http.server
```

Then open http://localhost:8000.

No internet connection is needed. D3 v7.9.0 is bundled in `js/lib/`, the map outlines are pre-built in `js/pixelmap-data.js`,
and the headline photos are stored locally in `img/headlines/`.

**URL options and accessibility**
- `?intro=0` skips the opening popup. You can also press **Esc** to close it, or replay it from the homepage button.
- Light and dark themes follow the system setting (`prefers-color-scheme`). You can force one with `data-theme="light"` or `"dark"` on `<html>`.
- `prefers-reduced-motion` turns off smooth scrolling and the coin and crowd animations.
- The departures board has a sound toggle, off until the reader turns it on.

---

## The story

| # | Section (`index.html` id) | What the reader sees | Component |
|---|---|---|---|
| — | Opening popup (`#intro`) | Real news headlines with photos fill the screen. The cards then flip to show real young respondents from each country. Skippable. | `HeadlinePopup` (`intro.js`) |
| — | The map (`#home`) | 8-bit map of the Arab world. Pressing a country zooms to it and opens its **country file**: four Wave IX pressures for 18–29s, each drawn as a pixel scene. | `PixelMapVis`, `CountryFile` |
| — | Meet two of them (`#cast`) | An exhibit: pick a country (16 portraits, 8 countries × one woman and one man), pick a trait (Work, Emigration, Voting, Life vs parents, or any indicator). Two profile cards highlight the trait; a takeaway sets their answers beside the weighted share of all 18–29s. The chosen pair is followed through the page. | `CastStrip` |
| 1 | The same basics (`#basics`) | The souq at 4 pm: one market stall per country, 10 young customers (and 10 people 50+ behind them). Pick an everyday problem (power, water, food, money, corruption, climate) and the affected customers react; exact % in each bubble. | `makeSouq` (`souq.js` on `scene.js`) |
| — | What they see at home (`#home-problems`) | The most important problem for 18–29s, drawn as flowers (petal area ∝ share). | `PetalVis` |
| — | They trust the army (`#trust`) | 100 coins drop into five institution jars. The government jar is cracked and leaks at the corruption rate. | `CoinJarVis` |
| 2 | Jobs (`#jobs`) | Job notice (وظيفة شاغرة) with two windows: wasta (و) and bribe (ر), 100 slips each. | `JobNoticeVis` |
| 3 | No say (`#voice`) | The polling station at 5:30 pm: one classroom per country; the young people (and 50+) who voted step up with a slip and an inked finger. Then the ballot boxes up close: 100 slips per age group, two countries side by side. | `makePolls`, `BallotBoxes` (`polls.js`) |
| 3 | Between elections (`#square`) | The square at 6 pm: volunteering (Q501D), free speech limited (Q521_1), democracy is best (Q516_4). | `makeSquare` (`polls.js`) |
| 4 | A split generation (`#gender`) | 8-bit "House of Authority": four rooms, one gender-norm statement each. In each room, three crowds of 100 figures (young women, young men, men 50+). | `HouseVis` |
| 5 | The exit (`#exit`) | Airport departures board (**Wave IX**; a dark screen on the page's beige): share of 18–29s who have thought about emigrating, and "without papers". Filters for women and men. Clicking a row prints a boarding pass with reasons and destinations. | `DeparturesVis` |
| 5 | Would they leave? (`#build`) | Build a person (country, age, education, economy view). Ten people on a pixel street; the ones who have thought about leaving walk to the sign. The weather follows the economy. | `PersonVis` |
| 6 | Better than their parents? (`#future`) | A three-generation ladder (Q867A / Q867B "better" shares) and stacked bars (better / same / worse). The pair's own answers sit beside the chart. | `GenerationLadder`, `FutureVis` |
| — | What to do now? (`#act`) | "How you can help": four pixel tiles (Give, Give your time, Learn and connect, Welcome someone). Each opens its own pop-up with links to charities and organizations. | `HelpVis` (`help.js`) |
| — | About the data (`#about-dialog`) | Opens as a dialog from the footer button or "Data" in the chapter bar: methods, what is not from the survey, and headline and photo credits. | (static + `main.js`) |

**Shared state.** A single focus `{country, woman, man}` is shared through `d3.dispatch` in `main.js`. Clicking a country in
any chart moves every chart and the pair notes to it. The pair is an *annotation*, never a filter: every chart still
shows all 8 countries. The chapter bar at the top (`journey.js`) shows the pair walking from chapter to chapter as you
scroll. Click a chapter name to jump there.

**Live text.** Chapter sentences are written from the data in `main.js`, so every number on the page comes from the CSVs.

---

## Project structure

```
index.html                  page structure, in story order (see table above)
css/style.css               layout and theme tokens (light + dark)
img/headlines/              12 freely licensed Wikimedia Commons photos (640px) for the opening; credits.json has author, licence, page

js/lib/d3.min.js            D3 v7.9.0
js/data-embedded.js         copy of data/*.csv for file:// (generated by embed_data.py, do not edit)
js/main.js                  loads all CSVs, builds the cast and every chart, shared focus state, data-driven chapter text,
                            FEED_HEADLINES (the opening's headlines and photo credits)

Shared helpers
js/ui.js                    chipGroup(): toggle-chip helper
js/indicators.js            the 26 chapter indicators: label, chapter, Wave VIII question wording
js/store.js                 Store: store.get(country, group, indicator) -> {value, n, status: ok | few | na}
js/cast.js                  Cast: seeded, weight-proportional draw of one woman + one man (18-29) per country;
                            "Meet someone else" redraws with the next seed
js/portrait.js              pixel-art bust per cast member (dress by country; headscarf assigned at random by country share)
js/pairnote.js              PairNote: the pair's own answers beside a chapter chart
js/pixelart.js              8-bit sprites, outfits and landmark backdrops (illustration only)

Opening, map, navigation
js/intro.js                 HeadlinePopup
js/pixelmap.js              PixelMapVis: Arab League countries (Somalia left out); surveyed / unsurveyed / selected shades
js/pixelmap-data.js         stepped country outlines + shared borders (generated by build_pixel_map.mjs)
js/countryfile.js           CountryFile: Wave IX pressures as pixel scenes (ten units ≈ 10% each)
js/journey.js               fixed chapter bar with the walking pair

Chapter visualizations (wired up in V5)
js/caststrip.js             CastStrip (the "Meet two of them" exhibit)
js/scene.js                 Scene: the shared 8-bit street (one slot per country) used by the souq, polling station and square
js/souq.js                  makeSouq (Chapter 1)
js/polls.js                 makePolls, BallotBoxes, makeSquare (Chapter 3)
js/petal.js                 PetalVis
js/coinjars.js              CoinJarVis
js/jobnotice.js             JobNoticeVis
js/dumbbell.js              DumbbellVis (generic; loaded, no longer drawn)
js/heatgrid.js              HeatGridVis (earlier Chapter 1; loaded, no longer drawn)
js/house.js                 HouseVis
js/departures.js            DeparturesVis + boarding pass + soundToggle()
js/builder.js               PersonVis
js/future.js                FutureVis
js/planner.js               GenerationLadder (Chapter 6)
js/help.js                  HelpVis: "How you can help" tiles and charity pop-ups

Loaded by index.html but not currently drawn (kept for upcoming phases)
js/guess.js                 GuessProblemVis, GuessNormsVis: guess-then-reveal (top problem; perceived vs actual norms)
js/crowd.js                 AverageCard ("the average young person doesn't exist") + CrowdVis
js/education.js             EducationVis: brain drain by education level
js/whatworks.js             WhatWorksVis: Q273C, most effective way to influence government
js/explore.js               CountryCards: closing explore grid

Not loaded (earlier prototypes, kept for reference)
js/action.js                ActionVis: "What you can do" scorecard (replaced by help.js)
js/deck.js                  full-screen slide navigation
js/dashboard.js, js/scatter.js, js/slope.js, js/tilemap.js, js/trust.js

data/                       cleaned, weighted CSVs (see below)
data-pipeline/              scripts that build data/ and js/pixelmap-data.js
```

---

## Data files

All shares are **weighted percentages (0–100)**. `n` is the unweighted number of respondents behind the value.
`group` takes the values `all`, `18-29`, `30-49`, `50+`, `18-29 F`, `18-29 M`, `50+ F`, `50+ M`.

**V5 files (Wave VIII), tidy: one row per country × group × item**

| File | Contents |
|---|---|
| `indicators.csv` | `country, group, indicator, chapter, value, n`, covering the chapter indicators (plus `no_power`, `no_water` (code 97, share of everyone), `will_vote` (Q301B, Iraq and Mauritania only) and `volunteer` (Q501D) for the souq and polling scenes) |
| `not_asked.csv` | country × indicator pairs not asked. Kuwait: power cuts, water cuts, wasta, bribe, "without papers". Palestine: voting. Shown as "not asked", never 0. |
| `respondents.csv` | The cast pool: 2,277 split-A respondents aged 18–29, anonymized, with answer labels and weights |
| `headscarf.csv` | Country share of women who always wear the hijab in public (Q1010D_1), used only for portrait illustration |
| `top_problems.csv` | Q2061A (Kuwait: Q2061A_KUW), most important challenge, by group |
| `emig_reasons.csv` | Q104A_2_1..7, reasons for emigrating (multi-select), among those who have thought about it |
| `emig_destinations.csv` | Q104B grouped: Gulf, Other Arab, Turkey, North America, Europe, Other (multi-select) |
| `parents_future.csv` | Q867A / Q867B: better, same, worse |
| `what_works.csv` | Q273C (Kuwait: Q273C_KUW, its own options), including 97 "nothing is effective" |
| `gender_norms_perceived.csv` | Q630 mean perceived share (band midpoints) next to the actual Q601_3 share |
| `modal_match.csv` | Share of 18–29s matching the most common answer on seven questions, with those answers |
| `emigration_by_education_age.csv` | Q104 by education, 18–29 where every education group has 50+ respondents |

**V4-format files (Wave VIII rows only), still used by the current page**

`country_summary.csv`, `trust_by_institution.csv`, `emigration_by_age.csv`, `emigration_by_education.csv`,
`main_message_check.csv`, `person_profiles.csv`

**Map and country files (multi-wave)**

| File | Contents |
|---|---|
| `map_country_summary.csv` | All-wave country summary (Waves VI-3 to IX), used only to shade and label the homepage map |
| `w9/indicators.csv`, `w9/not_asked.csv`, `w9/emig_reasons.csv`, `w9/emig_destinations.csv` | Wave IX copies of those tables, used only by the departures board (built by `clean_arab_barometer_w9.py`) |
| `pressures_w9.csv` | Wave IX, ages 18–29: food worry (Q131_1), ran out of food (Q131_6), budget (Q1016), jobs (Q204_2), housing (Q204A_10), thought of emigrating (Q104), preparing (Q104B_ALL, among those who have thought about it), with a `status` column |

### Cleaning rules

- Weighted with `WT`, within country.
- Codes 98 (don't know), 99 (refused), 100 (does not wish to continue) and 99999 (refused age) are dropped from the
  denominator. 97 counts as a real answer in Q273C. In Q274A/B, 97 ("no electricity / water") means the question
  does not apply, so those respondents are left out of the outage shares.
- Age from Q1001 (valid range 18–97). Gender from Q1002.
- **Split samples:** Q270_1, Q273C, Q516_4 and Q601_18 were asked of split A; Q271_1 was asked of split B. Each share uses only the half that was asked.
- **Minimum cell size:** cells with fewer than 50 respondents are left blank and shown as "too few respondents". Questions a
  country was not asked are also blank and shown as "not asked in [country]". Neither is ever drawn as 0.
- **Never used:** the QGAZA* module, Q700B, Q725, Q731, Q734C, and the interview date.

---

## Rebuild the data

**The raw data we used is included**, as the original Arab Barometer downloads, in `data-pipeline/raw/`:
`ArabBarometer_WaveVIII_English_v2.zip` (contains `ArabBarometer_WaveVIII_English_v3.sav/.csv/.dta`) and
`ArabBarometer_WaveIX_English_Datasets_NOV_2026.zip`. The questionnaires are in `docs/` (Wave VIII, Nov 2024; Wave IX, Nov 2026).
Arab Barometer data requires registration at [arabbarometer.org](https://www.arabbarometer.org); please don't redistribute it
beyond the course. Unzip both into `data-pipeline/raw/` (the Wave IX zip unpacks into its own folder), then run from the project root:

```bash
pip install pandas pyreadstat

# Wave VIII: story chapters
python data-pipeline/clean_arab_barometer.py --w8 data-pipeline/raw/ArabBarometer_WaveVIII_English_v3.sav --out data

# Wave IX: the departures board (copy indicators, not_asked, emig_reasons, emig_destinations into data/w9/)
python data-pipeline/clean_arab_barometer_w9.py --w9 data-pipeline/raw/ArabBarometer_WaveIX_English_Datasets_NOV_2026/ArabBarometer_WaveIX_English_Dataset_NOV_2026.sav --out /tmp/w9

# Wave IX: country files on the map
python data-pipeline/pressures_w9.py --w9 data-pipeline/raw/ArabBarometer_WaveIX_English_Datasets_NOV_2026/ArabBarometer_WaveIX_English_Dataset_NOV_2026.sav --out data

# check reference values, then refresh the file:// copy (embeds data/ and data/w9/)
python data-pipeline/check_numbers.py
python data-pipeline/embed_data.py
```

`check_numbers.py` asserts the reference values from the V5 spec and exits non-zero if any value is outside its
tolerance. With the CSVs in this version, it reports **0 failures**. It also prints one note: the spec gives a range of
0.5–2.7% for the modal-answer match, but Kuwait comes out at 4.2% under the method that exactly reproduces Iraq,
Jordan and Mauritania.

`pressures_w9.py` checks each yes/no code against the file's value labels before computing anything. If a label set
does not look like yes/no, it stops and prints the labels instead of guessing.

**Map outlines.** This only needs to run again if the map changes:

```bash
cd data-pipeline
npm install world-atlas@2.0.2 topojson-client@3.1.0 d3-geo@3.1.1
node build_pixel_map.mjs        # writes ../js/pixelmap-data.js
```

---

## What is not survey data

- **The pair's names** are invented. Respondents are anonymous.
- **Portraits, clothing, headscarves, landmarks, weather, coin designs, the jar leak, and the airport codes, times and flight
  numbers** are illustration.
- **"Nearly 500 million people"** in the opening is the World Bank's 2024 Arab World population (492.6 million).
- **Opening headlines** are real news headlines. Their sources and the photo credits are listed on the page under
  *About the data* and in `img/headlines/credits.json`.
- **The map** is traced from Natural Earth (1:50m). It shows Arab League countries, with Somalia left out. Western Sahara is
  drawn as part of Morocco (one shape).
