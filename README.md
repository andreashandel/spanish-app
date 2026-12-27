# Verbos: practice 140 common Spanish verbs

A small static web app for drilling Spanish verb conjugations. It shows the English
meaning of a verb; you type the Spanish infinitive, then every form in the
**present**, **preterite** and **future** for *yo, tú, él/ella/usted, nosotros,
ellos/ellas/ustedes* (vos and vosotros are skipped).

No build step, no dependencies: just HTML, CSS and JavaScript, so it runs on GitHub Pages as is.

## Features

- **Two steps per verb:** name the infinitive, then fill in all the conjugations.
  If you type a verb that also fits the meaning (say *comenzar* when the answer is
  *empezar*), the app tells you so and lets you try again instead of marking it wrong.
- **Instant feedback:** each box turns green (right), yellow (only an accent is off) or
  red (wrong) as soon as you leave it. Red boxes can be corrected; the right answer is
  only shown when you ask: *show* under a single box, or *Show answers* for all of them.
  After that the box stays editable, so you can retype it until it turns green.
  No scores or points.
- **English for every form:** each box has its English translation underneath
  (*I speak*, *you spoke*, *they will speak*), and so does the *All verbs* table.
- **Irregular letters in colour:** the part of a form that differs from the regular
  conjugation is orange (t**uv**iste, ten**g**o), in *All verbs*, in *Rules*, and in *Practice*
  once a box is right.
- **Accents made easy:** click the á é í ó ú ñ ü buttons, or type `a'` → á, `n~` → ñ, `u:` → ü.
  In *Settings* you can make a missing accent count as wrong (strict) or as yellow (lenient, the default).
- **Types of verbs:** practice everything, only regular verbs, or any mix of stem-changing,
  spelling-change, irregular *yo*, irregular preterite, irregular future and one-of-a-kind
  verbs (*ser, estar, ir, haber*). A verb can have several types.
- **Settings:** choose which tenses to practice, the types of verbs, how many of those
  (the 10 / 25 / 50 most common, or all), and the order (random or by frequency). Settings are saved in your browser.
- **All verbs** tab: browse all 140 verbs with their types and full conjugation tables.
- **Rules** tab: how each type of verb is conjugated, with example tables and the verbs that
  follow each pattern. What you typed in *Practice* is kept while you look something up.
- Keyboard flow: <kbd>Enter</kbd> grades the box and jumps to the next one that still needs
  an answer; once all boxes are done, <kbd>Enter</kbd> moves on to the next verb. Works on phones too.

## The verb list

The first 100 follow common Spanish verb-frequency lists. A few abstract verbs from those
lists (*formar, partir, realizar, utilizar, ocurrir, resultar*) were swapped for everyday
ones (*comer, beber, dormir, comprar, usar, conducir*).

Most regular verbs in that top 100 end in -ar, so 20 regular -er and 20 regular -ir verbs
follow as numbers 101 to 140. They are common ones, ordered by how often they appear in the
[FrequencyWords](https://github.com/hermitdave/FrequencyWords) list of Spanish film subtitles,
but they are not strictly the next 40 most common verbs.

## Files

| Path | What it is |
| --- | --- |
| `index.html` | The page |
| `css/style.css` | Styles (light and dark mode) |
| `js/app.js` | App logic: checking answers, progress, settings |
| `js/verbs.js` | The 140 verbs with all conjugations (generated) |
| `js/irregular.js` | Finds the irregular letters of a form by comparing it with the regular one |
| `js/rules.js` | Text of the *Rules* tab |
| `tools/check-rules.mjs` | Checks the forms and verbs in `js/rules.js` against `js/verbs.js` |
| `tools/generate-verbs.mjs` | Builds `js/verbs.js` from the verb list and conjugation rules |

To add or change verbs, edit the list in `tools/generate-verbs.mjs` and run
(needs [Node.js](https://nodejs.org/)):

```
node tools/generate-verbs.mjs          # writes js/verbs.js
node tools/generate-verbs.mjs --print  # also prints every conjugation for checking
node tools/generate-verbs.mjs --types  # also lists the verbs of each type
```

An irregular verb also needs a mention in `js/rules.js`; `node tools/check-rules.mjs` tells you
if one is missing.

## Run it locally

Open `index.html` in a browser, or serve the folder:

```
python -m http.server 8000
```

then go to <http://localhost:8000>.

## Publish on GitHub Pages

1. Push this repository to GitHub.
2. On GitHub, open the repository's **Settings → Pages**.
3. Under **Build and deployment**, set **Source** to *Deploy from a branch*,
   choose branch **main** and folder **/ (root)**, then **Save**.
4. After a minute or so the site is live at
   `https://<your-user-name>.github.io/spanish-app/`.

The empty `.nojekyll` file tells GitHub Pages to serve the files as they are.
