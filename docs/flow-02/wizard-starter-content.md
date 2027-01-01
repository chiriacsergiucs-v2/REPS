# Setup wizard: starter content (DRAFT)

**Status: DRAFT. Not approved. Not reviewed by a qualified professional (dietitian, doctor or coach).** Adults only.
Sources were opened on 2027-01-01. **[U]** marks a value or choice that no opened source supports: it is a proposal for
the owner. Programs and meal templates are original; nothing is copied from a published or branded plan.

## Sources

| Key | Source                                                                                                                                    |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| S1  | [Mifflin et al. 1990, abstract](https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=EXT_ID:2305711&resultType=core&format=json) |
| S2  | [FAO/WHO/UNU energy requirements, ch. 5](https://www.fao.org/4/y5686e/y5686e07.htm)                                                       |
| S3  | [NICE NG246, diet and physical activity](https://www.nice.org.uk/guidance/ng246/chapter/Physical-activity-and-diet)                       |
| S4  | [NICE NG246, identifying overweight and obesity](https://www.nice.org.uk/guidance/ng246/chapter/Identifying-and-assessing-overweight-obesity-and-central-adiposity) |
| S5  | [NICE NG247, maternal and child nutrition](https://www.nice.org.uk/guidance/ng247/chapter/Recommendations)                                |
| S6  | [NICE NG69, eating disorders](https://www.nice.org.uk/guidance/ng69/chapter/Recommendations)                                              |
| S7  | [WHO obesity and overweight](https://www.who.int/news-room/fact-sheets/detail/obesity-and-overweight)                                     |
| S8  | [WHO healthy diet](https://www.who.int/news-room/fact-sheets/detail/healthy-diet)                                                         |
| S9  | [EFSA DRV summary report](https://www.efsa.europa.eu/sites/default/files/2017_09_DRVs_summary_report.pdf)                                 |
| S10 | [ISSN position stand, protein](https://pmc.ncbi.nlm.nih.gov/articles/PMC5477153/)                                                         |
| S11 | [Iraki et al. 2019, off-season nutrition](https://pmc.ncbi.nlm.nih.gov/articles/PMC6680710/)                                              |
| S12 | [Helms et al. 2014, dieting phase](https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=EXT_ID:24864135&resultType=core&format=json) |
| S13 | [ACSM 2009 resistance training, abstract](https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=EXT_ID:19204579&resultType=core&format=json) |
| S14 | [ACSM 2026 resistance training](https://pmc.ncbi.nlm.nih.gov/articles/PMC12965823/) (first 100k characters read)                          |
| S15 | [Schoenfeld et al. 2016, rest intervals, abstract](https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=EXT_ID:26605807&resultType=core&format=json) |

S11 and S12 studied bodybuilders; using them for general users is an extrapolation **[U]**.

## 1. Energy, macros, water

**Resting energy (S1)**, kg, cm, years; derived on healthy adults aged 19-78 (use at 18 is **[U]**):

- male: `10 × weight + 6.25 × height − 5 × age + 5`
- female: `10 × weight + 6.25 × height − 5 × age − 161`

**Maintenance** = resting energy × activity factor. Bands are from S2; the value picked inside a band is **[U]**.

| Wizard answer (work and training together) | Factor | S2 band   |
| ------------------------------------------ | ------ | --------- |
| Mostly sitting, little exercise            | 1.40   | 1.40-1.69 |
| Mostly sitting, 2-3 workouts a week        | 1.55   | 1.40-1.69 |
| Active job or 4-5 workouts a week          | 1.75   | 1.70-1.99 |
| Physical job and hard training             | 2.00   | 2.00-2.40 |

| Goal     | Calories                   | Basis                                                                                | Expected weekly change       |
| -------- | -------------------------- | ------------------------------------------------------------------------------------ | ---------------------------- |
| Lose     | maintenance − 500 kcal     | S3: studies often used 500-800; NICE sets no figure. Cap of 20% of maintenance **[U]** | loss of 0.5-1% or less (S12) |
| Maintain | maintenance                | definition                                                                           | stable                       |
| Gain     | maintenance + 10%          | S11: 10-20%; advanced 5-10%                                                          | gain of 0.25-0.5% (S11)      |

Round to the nearest 50 kcal **[U]**. Adjust by 100-200 kcal if the 2-3 week weight trend misses the expected change **[U]**.

**Safety floor.** Never set a target below **1200 kcal (female) or 1500 kcal (male)**, and never below resting energy
**[U]**, all three. Support: S3 keeps diets of 800-1200 kcal for specialist services, and under 800 for stricter
specialist use. If a floor applies, show the smaller deficit and say so.

**Macros**, in this order:

| Goal                       | Protein (g/kg/day) | Fat (% energy) | Carbohydrate |
| -------------------------- | ------------------ | -------------- | ------------ |
| Lose, with strength work   | 1.8                | 30             | remainder    |
| Maintain, with training    | 1.4                | 30             | remainder    |
| Gain                       | 1.8                | 30             | remainder    |
| Any goal, diet focus only  | 1.2 **[U]**        | 30             | remainder    |

- Protein: 1.4-2.0 for exercising people (S10); 1.6-2.2 when gaining (S11); population reference 0.83 (S9). S10 says
  2.3-3.1 may help trained people in a deficit; not a default.
- Fat: 20-35% (S9); WHO advises 30% or less and at least 15% (S8). The flat 30% is **[U]**.
- Carbohydrate: S9 reference 45-60%. If the remainder is under 45%, lower fat to 25% **[U]**.
- At BMI 30 or more, compute protein from the weight at BMI 25 **[U]**.
- Also show: fibre at least 25 g, fruit and vegetables at least 400 g, free sugars under 10%, saturated fat at most 10% (S8).

**Water.** Total water, including water in food (S9): female 2.0 L, male 2.5 L, at moderate temperature and activity;
more for heat and exercise. If the app counts only drinks, set 1.6 L and 2.0 L (80% share **[U]**).

### Exclusions: when the wizard must not set a deficit, surplus or program

| Case                                    | Behaviour (the behaviour itself is **[U]**)                          | Reason                                                  |
| --------------------------------------- | -------------------------------------------------------------------- | ------------------------------------------------------- |
| Under 18                                | No targets, no programs                                              | Formula population starts at 19 (S1)                    |
| Pregnancy                               | No calorie targets, no program; advise a doctor or midwife           | S5: intentional weight loss not recommended             |
| Breastfeeding                           | No deficit; no automatic target                                      | Extra protein and water needs (S9)                      |
| Eating disorder, now or in the past     | Hide calorie and weight targets; advise specialist help              | S6: no dieting during binge-eating treatment            |
| Medical condition (diabetes, kidney, heart, other), medication, injury | No automatic targets; ask to confirm with a doctor | S3: comorbidities need an individual approach           |
| BMI under 18.5                          | No deficit; suggest medical advice                                   | 18.5 is the lower bound of healthy weight (S4)          |
| BMI 40 or more                          | No automatic deficit; suggest a specialist service                   | Threshold **[U]**; S3 places restrictive diets in specialist services |
| BMI 25 or more with "gain"              | Show a warning, suggest "maintain"                                   | Overweight is BMI 25+, obesity 30+ (S7)                 |
| Age 65 or more                          | Advise medical check before a program                                | **[U]**                                                 |

## 2. Training programs

### Principles

| Principle                                                                                          | Source   |
| -------------------------------------------------------------------------------------------------- | -------- |
| All major muscle groups at least twice a week; at least 2 sets per exercise                        | S14      |
| Strength: load 80% 1RM or more, 2-3 sets, early in the session                                     | S14      |
| Muscle size: 10 or more sets per muscle per week                                                   | S14      |
| Power: 30-70% 1RM, fast, low to moderate volume                                                    | S14      |
| Stop about 2-3 repetitions before failure (RIR); exact targets not established                     | S14      |
| Novice 8-12RM and 2-3 days; intermediate 3-4 days; advanced 4-5 days and heavier 1-6RM phases      | S13      |
| Order: large muscles first, multi-joint before single-joint                                        | S13      |
| Add 2-10% load once 1-2 repetitions above the target are possible                                  | S13      |

### Session templates

Names are Romanian names in the repo import data (`scripts/ops/data/exercise-names-ro.json`, `exercises-extra.json`).
The two catalog migrations create the table and hold no names; presence in the live database was not checked.
Slot 1-2 are main lifts. Home assumes body weight, one band, optional dumbbells.

| Template | Gym                                                                                                                                                          | Home                                                                                                                                        |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------- |
| FB-A     | Genuflexiuni cu bara pe spate; Împins cu bara la piept din culcat; Ramat la cablu din șezut; Îndreptări românești cu gantere; Planșă pe antebrațe              | Genuflexiuni goblet; Flotări; Ramat cu gantera cu o mână; Îndreptări românești cu gantere; Planșă pe antebrațe                                |
| FB-B     | Îndreptări cu bara hexagonală; Presă de umeri cu gantere; Tracțiuni la helcometru; Fandări înapoi cu gantere; Dead bug                                        | Fandări înapoi; Flotări în V; Tracțiuni în jos cu banda elastică din genunchi; Punte fesieră pe un picior; Dead bug                          |
| FB-C     | Presă de picioare; Împins cu gantere din înclinat; Ramat cu gantere cu pieptul sprijinit; Hip thrust cu bara; Mersul fermierului                              | Genuflexiuni bulgărești; Împins cu gantere de pe podea; Ramat cu banda elastică; Hip thrust cu gantera; Planșă laterală                       |
| UP-A     | Împins cu bara la piept din culcat; Ramat Pendlay; Presă de umeri cu gantere; Tracțiuni la helcometru; Extensii pentru triceps la cablu                       | Flotări; Ramat cu gantere din aplecat; Presă de umeri cu gantere; Tracțiuni în jos cu banda elastică din șezut; Depărtări cu banda elastică   |
| UP-B     | Presă de umeri din picioare; Tracțiuni asistate; Împins cu gantere din înclinat; Ramat la cablu din șezut; Flexii pentru biceps cu gantere                    | Flotări în V; Ramat cu gantera cu o mână; Împins cu gantere de pe podea; Ramat cu banda elastică; Flexii pentru biceps cu gantere             |
| LO-A     | Genuflexiuni cu bara pe spate; Îndreptări românești cu bara; Fandări din mers; Flexii de picioare din șezut; Ridicări pe vârfuri din picioare                  | Genuflexiuni goblet; Îndreptări românești cu gantere; Fandări din mers; Flexii de picioare cu banda din picioare; Ridicări pe vârfuri din picioare |
| LO-B     | Îndreptări cu bara hexagonală; Genuflexiuni frontale; Hip thrust cu bara; Urcări pe bancă cu gantere; Pallof press                                            | Genuflexiuni bulgărești; Genuflexiuni fără greutate; Punte fesieră pe un picior; Urcări pe bancă cu gantere; Planșă laterală                  |

Athletic style adds a block **PW** before slot 1: Sărituri pe cutie or Săritură în lungime de pe loc, then Trântire de
minge medicinală (home: Sărituri din genuflexiune). Beginners: pull-up and barbell slots may use Tracțiuni asistate and
Genuflexiuni goblet.

### Days to templates

| Days | Sessions in order            | Beginner          | Intermediate | Advanced          |
| ---- | ---------------------------- | ----------------- | ------------ | ----------------- |
| 2    | FB-A, FB-B                   | yes (default)     | yes          | below S13 advice  |
| 3    | FB-A, FB-B, FB-C             | yes               | yes (default) | below S13 advice |
| 4    | UP-A, LO-A, UP-B, LO-B       | offer 3 instead   | yes          | yes (default)     |
| 5    | UP-A, LO-A, UP-B, LO-B, FB-C | offer 3 instead   | offer 4 instead | yes            |

Gym or home picks the column. Splits are **[U]** design choices. Two-day plans give fewer than 10 weekly sets per muscle.

### Style and level to sets, reps, rest

Format: sets × reps, rest in seconds; "main" is slots 1-2, "other" the rest. Values within source ranges are **[U]**.

| Style    | Level        | Main                  | Other          | PW block      |
| -------- | ------------ | --------------------- | -------------- | ------------- |
| General  | Beginner     | 2 × 8-12, 120         | 2 × 8-12, 90   | none          |
| General  | Intermediate | 3 × 8-12, 120         | 2 × 10-12, 90  | none          |
| General  | Advanced     | 3 × 6-10, 150         | 3 × 8-12, 90   | none          |
| Strength | Beginner     | 3 × 8, 150            | 2 × 8-12, 90   | none          |
| Strength | Intermediate | 3 × 4-6, 180          | 3 × 8-10, 120  | none          |
| Strength | Advanced     | 4 × 3-6, 240          | 3 × 6-10, 120  | none          |
| Athletic | Beginner     | 2 × 8-10, 120         | 2 × 10, 90     | 2 × 3, 120    |
| Athletic | Intermediate | 3 × 5-8, 150          | 2 × 8-10, 90   | 3 × 3-5, 180  |
| Athletic | Advanced     | 3 × 3-6, 180          | 3 × 8, 90      | 4 × 3, 180    |

Planks: 20-40 s holds **[U]**. Dead bug and Pallof press: 8-10 per side **[U]**.

**Progression.** Work at 2-3 RIR. When every set reaches the top of the range with 1-2 repetitions to spare, add 2-10%
load (S13) and return to the bottom of the range. Body weight or band: add repetitions, then a harder variant **[U]**.
Lighter week (about one third fewer sets) after 6-8 weeks **[U]**.

## 3. Starter diet plans

Meal splits are **[U]**. Guidance: 3-6 meals (S11), with about 0.25 g/kg or 20-40 g protein each, every 3-4 h (S10).
Percent of daily energy:

| Meals | Mic dejun | Gustare 1 | Prânz | Gustare 2 | Cină |
| ----- | --------- | --------- | ----- | --------- | ---- |
| 3     | 30        | none      | 40    | none      | 30   |
| 4     | 25        | none      | 35    | 15        | 25   |
| 5     | 25        | 10        | 30    | 10        | 25   |

Food groups as percent of daily energy (**[U]**; check against the macro targets with real catalog foods):

| Group (example foods)                                                  | Lose | Maintain | Gain |
| ---------------------------------------------------------------------- | ---- | -------- | ---- |
| Cereals and starches (ovăz, pâine integrală, orez, paste, cartofi)     | 30   | 35       | 40   |
| Protein foods (pui, pește, ouă, carne slabă, linte, fasole, tofu)      | 25   | 20       | 18   |
| Dairy or fortified alternatives (iaurt, lapte, brânză de vaci)         | 12   | 12       | 12   |
| Fruit (mere, banane, fructe de pădure)                                 | 10   | 10       | 10   |
| Vegetables (salată, roșii, broccoli, morcovi, ardei)                   | 10   | 8        | 5    |
| Fats (ulei de măsline, nuci, semințe, avocado)                         | 13   | 15       | 15   |

Each column totals 100. The 400 g fruit and vegetable minimum (S8) applies whatever the percentage gives.

Meal structure, the same for all goals (the goal changes the energy total and the table above):

| Slot      | Build from                                | Example (3, 4 or 5 meals)                    |
| --------- | ----------------------------------------- | -------------------------------------------- |
| Mic dejun | cereal + dairy or eggs + fruit + nuts     | ovăz cu iaurt, banană, nuci                  |
| Prânz     | protein + starch + vegetables + oil       | pui, orez, salată cu ulei de măsline         |
| Cină      | protein or pulses + starch + vegetables   | pește, cartofi, broccoli                     |
| Gustare 1 | fruit + dairy                             | măr și iaurt                                 |
| Gustare 2 | dairy or protein + cereal or fruit        | brânză de vaci, pâine integrală, fructe      |

Vegetarian variant: swap meat and fish for eggs, dairy, pulses, tofu **[U]**. Ask about allergies before showing foods.

## 4. Rest-timer preset

One default per style, overridden by the table in section 2 when the timer can be set per exercise.

| Style    | Main lifts | Other | Basis                                              |
| -------- | ---------- | ----- | -------------------------------------------------- |
| General  | 120 s      | 90 s  | S13: 1-2 min for muscle size                       |
| Strength | 180 s      | 120 s | S13: 3-5 min heavy loads; S15: 3 min beat 1 min    |
| Athletic | 180 s      | 90 s  | S13: 3-5 min power                                 |

S14 found no strength difference between rests under 1 minute and over 1 minute, so shorter rests are acceptable when
time is limited. Single-value presets inside each range are **[U]**.

## 5. Open questions for the owner

1. Who reviews this content (dietitian, coach) before release? Recommendation: both, before any user sees it.
2. Floors 1200 and 1500 kcal and the 500 kcal deficit: accept, or stricter?
3. The wizard asks "man or woman" for the formula: what happens for someone who skips or does not want to answer?
   Recommendation: no automatic calorie target, manual entry.
4. Screening answers (pregnancy, eating disorder, medical condition) are health data: ask them as one yes/no question
   without storing the reason? Recommendation: yes. Needs the legal item already proposed for health data.
5. Minimum age: block under 18 at the wizard or at sign-up?
6. Beginners asking for 4-5 days: cap at 3, or warn and allow?
7. May the wizard create these as editable copies in the user's own programs and goals? Recommendation: yes.
