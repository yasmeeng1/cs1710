/*
 * indicators.js - one place for the 26 chapter indicators: a short label, the chapter, and the survey question
 * (wording from the Arab Barometer Wave VIII questionnaire). The keys match data/indicators.csv and the
 * `<indicator>` / `<indicator>_yes` columns of data/respondents.csv.
 */
const INDICATORS = {
    news_social:         {chapter: "hook",   label: "Gets breaking news mainly from social media", q: "Q421", text: "What is your primary source of information to follow the breaking news as events unfold?"},
    news_tv:             {chapter: "hook",   label: "Gets breaking news mainly from TV", q: "Q421", text: "What is your primary source of information to follow the breaking news as events unfold?"},
    social_5h:           {chapter: "hook",   label: "Spends more than 5 hours a day on social media", q: "Q424", text: "How many hours on a typical day do you spend on social media platforms?"},
    corruption_large:    {chapter: "basics", label: "Sees corruption in state institutions to a large extent", q: "Q210", text: "To what extent do you think that there is corruption within the national state agencies and institutions?"},
    no_crackdown:        {chapter: "basics", label: "Says the government does little or nothing about corruption", q: "Q211_2", text: "To what extent is the national government working to crack down on corruption?"},
    cant_cover:          {chapter: "basics", label: "Household income does not cover expenses", q: "Q1016", text: "Which of these statements comes closest to describing your net household income?"},
    food_ran_out:        {chapter: "basics", label: "Food ran out before there was money for more", q: "Q112_2", text: "“The food that we bought did not last and we did not have money to get more.”"},
    power_cuts:          {chapter: "basics", label: "Power cuts daily or weekly", q: "Q274A", text: "In the past 12 months, have you experienced any electricity outages?"},
    water_cuts:          {chapter: "basics", label: "Water cuts daily or weekly", q: "Q274B", text: "In the past 12 months, have you experienced water outages?"},
    climate_critical:    {chapter: "basics", label: "Calls climate change a critical issue", q: "Q728_7", text: "How important is climate change?"},
    unemployed:          {chapter: "jobs",   label: "Unemployed", q: "Q1005", text: "Are you employed, self-employed, retired, a housewife, a student, unemployed?"},
    wasta_job:           {chapter: "jobs",   label: "How often a job needs wasta", q: "Q270_1", text: "How often do you think it is necessary for citizens to use wasta to get a job?"},
    bribe_job:           {chapter: "jobs",   label: "Says a bribe is often or sometimes needed to get a job", q: "Q271_1", text: "How often do you think it is necessary for citizens to pay a bribe to get a job?"},
    econ_bad:            {chapter: "jobs",   label: "Rates the economy bad", q: "Q101", text: "How would you evaluate the current economic situation in your country?"},
    voted:               {chapter: "voice",  label: "Voted in the last parliamentary election", q: "Q301A", text: "Did you vote in the last parliamentary elections?"},
    democracy_best:      {chapter: "voice",  label: "Agrees democracy is better than other systems", q: "Q516_4", text: "Democratic systems may have problems, yet they are better than other systems."},
    expression_limited:  {chapter: "voice",  label: "Says freedom of expression is limited or not guaranteed", q: "Q521_1", text: "To what extent is freedom to express opinions guaranteed?"},
    men_better_leaders:  {chapter: "gender", label: "Agrees men are better political leaders", q: "Q601_3", text: "In general, men are better at political leadership than women."},
    man_final_say:       {chapter: "gender", label: "Agrees a man should have the final say in the family", q: "Q601_18", text: "A man should have final say in all decisions concerning the family."},
    equal_work:          {chapter: "gender", label: "Agrees men and women should have equal work opportunities", q: "Q601_5", text: "Men and women should have equal work opportunities."},
    univ_men_first:      {chapter: "gender", label: "Agrees university matters more for men", q: "Q601_4", text: "University education for males is more important than university education for females."},
    thought_emigrating:  {chapter: "exit",   label: "Has thought about emigrating", q: "Q104", text: "Some people decide to leave their countries to live somewhere else. Have you ever thought about emigrating?"},
    would_go_no_papers:  {chapter: "exit",   label: "Would leave even without the required papers", q: "Q104C", text: "Would you consider leaving even if you didn’t have the required papers?"},
    life_better_parents: {chapter: "future", label: "Life is better than their parents’", q: "Q867A", text: "Is the quality of your life better, the same as, or worse than the quality of your parents’ lives?"},
    life_worse_parents:  {chapter: "future", label: "Life is worse than their parents’", q: "Q867A", text: "Is the quality of your life better, the same as, or worse than the quality of your parents’ lives?"},
    children_better:     {chapter: "future", label: "Expects their children’s lives to be better", q: "Q867B", text: "Will the quality of your children’s lives be better, the same as, or worse than yours?"}
};
const CHAPTER_NAMES = {hook: "The feed", basics: "The same basics", jobs: "A job takes wasta or a bribe", voice: "No say",
                       gender: "A split generation", exit: "The exit", future: "Better than their parents?"};
