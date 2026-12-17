# Verbos: practice 100 common Spanish verbs

A small static web app for drilling Spanish verb conjugations. It shows the English
meaning of a verb; you type the Spanish infinitive, then every form in the
**present**, **preterite** and **future** for *yo, tú, él/ella/usted, nosotros,
ellos/ellas/ustedes* (vos and vosotros are skipped).

No build step, no dependencies: just HTML, CSS and JavaScript, so it runs on GitHub Pages as is.

## Features

- **Two steps per verb:** name the infinitive, then fill in all the conjugations.
  If you type a verb that also fits the meaning (say *comenzar* when the answer is
  *empezar*), the app tells you so and lets you try again instead of marking it wrong.
- **Feedback per box:** green is right, amber means only an accent is off, red is wrong,
  with the correct form shown underneath.
- **Accents made easy:** click the á é í ó ú ñ ü buttons, or type `a'` → á, `n~` → ñ, `u:` → ü.
  In *Settings* you can make missing accents count as wrong (strict) or as right (lenient, the default).
- **Smart order:** verbs you miss come back more often; a verb is *mastered* after three
  perfect rounds in a row. Progress is saved in your browser (localStorage).
- **Settings:** choose which tenses to practice, how many verbs (top 10 / 25 / 50 / 100),
  and the order (smart, random, by frequency).
- **All verbs** tab: browse all 100 verbs with their full conjugation tables and your progress.
- Keyboard flow: <kbd>Enter</kbd> jumps to the next empty box, then checks; after checking,
  <kbd>Enter</kbd> moves on to the next verb. Works on phones too.

## The verb list

The list follows common Spanish verb-frequency lists. A few abstract verbs from those
lists (*formar, partir, realizar, utilizar, ocurrir, resultar*) were swapped for everyday
ones (*comer, beber, dormir, comprar, usar, conducir*).

## Files

| Path | What it is |
| --- | --- |
| `index.html` | The page |
| `css/style.css` | Styles (light and dark mode) |
| `js/app.js` | App logic: checking answers, progress, settings |
| `js/verbs.js` | The 100 verbs with all conjugations (generated) |
| `tools/generate-verbs.mjs` | Builds `js/verbs.js` from the verb list and conjugation rules |

To add or change verbs, edit the list in `tools/generate-verbs.mjs` and run
(needs [Node.js](https://nodejs.org/)):

```
node tools/generate-verbs.mjs          # writes js/verbs.js
node tools/generate-verbs.mjs --print  # also prints every conjugation for checking
```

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
