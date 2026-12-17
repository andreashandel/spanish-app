(() => {
  "use strict";

  const VERBS = window.VERBS;
  const TENSES = {
    present: { label: "Present", es: "presente" },
    preterite: { label: "Preterite", es: "pretérito" },
    future: { label: "Future", es: "futuro" },
  };
  const PERSONS = ["yo", "tú", "él / ella / usted", "nosotros", "ellos / ellas / ustedes"];
  const MASTERED = 3; // perfect rounds in a row
  const SETTINGS_KEY = "verbos.settings.v1";
  const PROGRESS_KEY = "verbos.progress.v1";

  // ---------------------------------------------------------------- storage
  function load(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? { ...fallback, ...JSON.parse(raw) } : { ...fallback };
    } catch {
      return { ...fallback };
    }
  }
  function save(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode */ }
  }

  let settings = load(SETTINGS_KEY, {
    tenses: ["present", "preterite", "future"],
    range: 25,
    order: "smart",
    accents: "lenient",
  });
  // progress[inf] = { seen, streak, last (0..1), perfect }
  let progress = load(PROGRESS_KEY, {});

  // ---------------------------------------------------------------- text helpers
  const PRONOUNS = /^(yo|t[uú]|[eé]l|ella|usted|ud\.?|nosotros|nosotras|ellos|ellas|ustedes|uds\.?)\s+/;

  function clean(s) {
    return s.normalize("NFC").trim().toLowerCase().replace(/\s+/g, " ").replace(PRONOUNS, "");
  }
  function stripAccents(s) {
    return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  }
  // "right" | "almost" (only accents differ) | "wrong"
  function grade(given, expected) {
    const g = clean(given);
    if (!g) return "wrong";
    if (g === expected) return "right";
    if (stripAccents(g) === stripAccents(expected)) return "almost";
    return "wrong";
  }
  function counts(result) {
    return result === "right" || (result === "almost" && settings.accents === "lenient");
  }

  // a' -> á, n~ -> ñ, u: -> ü (handy on keyboards without Spanish layout)
  const SHORTCUTS = [
    [/a'/g, "á"], [/e'/g, "é"], [/i'/g, "í"], [/o'/g, "ó"], [/u'/g, "ú"],
    [/A'/g, "Á"], [/E'/g, "É"], [/I'/g, "Í"], [/O'/g, "Ó"], [/U'/g, "Ú"],
    [/n~/g, "ñ"], [/N~/g, "Ñ"], [/u:/g, "ü"], [/U:/g, "Ü"],
  ];
  function applyShortcuts(input) {
    let v = input.value;
    const pos = input.selectionStart;
    for (const [re, ch] of SHORTCUTS) v = v.replace(re, ch);
    if (v !== input.value) {
      const shift = input.value.length - v.length;
      input.value = v;
      input.setSelectionRange(pos - shift, pos - shift);
    }
  }

  function escapeHtml(s) {
    return s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  }

  // ---------------------------------------------------------------- DOM
  const $ = (id) => document.getElementById(id);
  const el = {
    stats: $("stats"),
    english: $("english"),
    rank: $("rank"),
    stepInf: $("step-inf"),
    infInput: $("inf-input"),
    infCheck: $("inf-check"),
    infHint: $("inf-hint"),
    infGiveup: $("inf-giveup"),
    hintText: $("hint-text"),
    infFeedback: $("inf-feedback"),
    stepForms: $("step-forms"),
    grid: $("grid"),
    formsCheck: $("forms-check"),
    formsReveal: $("forms-reveal"),
    result: $("result"),
    score: $("score"),
    next: $("next"),
    filter: $("filter"),
    verbList: $("verb-list"),
    settings: $("settings"),
  };

  // ---------------------------------------------------------------- round state
  let round = null;
  const recent = [];
  const session = { verbs: 0, right: 0, total: 0 };

  function activeTenses() {
    return Object.keys(TENSES).filter((t) => settings.tenses.includes(t));
  }

  function pool() {
    return VERBS.slice(0, settings.range);
  }

  function pickVerb() {
    const list = pool();
    const avoid = new Set(recent.slice(-Math.min(4, list.length - 1)));
    const candidates = list.filter((v) => !avoid.has(v.inf));

    if (settings.order === "rank") {
      const last = recent.length ? VERBS.findIndex((v) => v.inf === recent[recent.length - 1]) : -1;
      return list[(last + 1) % list.length];
    }
    if (settings.order === "random") {
      return candidates[Math.floor(Math.random() * candidates.length)];
    }
    // smart: missed verbs most often, new verbs next, mastered ones rarely
    const weight = (v) => {
      const p = progress[v.inf];
      if (!p || !p.seen) return 2;
      if (p.streak === 0) return 5 + (1 - p.last) * 3;
      if (p.streak >= MASTERED) return 0.3;
      return 1.5 / p.streak;
    };
    const weights = candidates.map(weight);
    let r = Math.random() * weights.reduce((a, b) => a + b, 0);
    for (let i = 0; i < candidates.length; i++) {
      r -= weights[i];
      if (r <= 0) return candidates[i];
    }
    return candidates[candidates.length - 1];
  }

  function startRound(verb) {
    verb = verb || pickVerb();
    recent.push(verb.inf);
    if (recent.length > 20) recent.shift();

    round = {
      verb,
      tenses: activeTenses(),
      stage: "inf", // inf -> forms -> done
      infRight: false,
      hints: 0,
      inputs: [],
    };

    el.english.textContent = verb.en;
    el.rank.textContent = "#" + verb.rank;

    el.infInput.value = "";
    el.infInput.readOnly = false;
    el.infInput.className = "answer inf";
    el.infCheck.hidden = false;
    el.infHint.hidden = false;
    el.infGiveup.hidden = false;
    el.hintText.textContent = "";
    setFeedback("", "");

    el.stepForms.hidden = true;
    el.result.hidden = true;
    el.formsCheck.hidden = false;
    el.formsReveal.hidden = false;
    buildGrid();

    showView("practice");
    el.infInput.focus();
  }

  function buildGrid() {
    const { verb, tenses } = round;
    el.grid.innerHTML = "";
    round.inputs = [];
    for (const t of tenses) {
      const box = document.createElement("div");
      box.className = "tense";
      box.innerHTML = `<h3>${TENSES[t].label}<small>${TENSES[t].es}</small></h3>`;
      PERSONS.forEach((person, i) => {
        const row = document.createElement("div");
        row.className = "row";
        const id = `f-${t}-${i}`;
        row.innerHTML =
          `<label class="person" for="${id}">${person}</label>` +
          `<input id="${id}" class="answer" type="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false">`;
        const input = row.querySelector("input");
        input.dataset.expected = verb[t][i];
        round.inputs.push(input);
        box.appendChild(row);
      });
      el.grid.appendChild(box);
    }
  }

  function setFeedback(text, kind) {
    el.infFeedback.textContent = text;
    el.infFeedback.className = "feedback " + kind;
  }

  // ---------------------------------------------------------------- step 1: infinitive
  function checkInfinitive() {
    if (round.stage !== "inf") return;
    const { verb } = round;
    const given = clean(el.infInput.value);
    if (!given) { el.infInput.focus(); return; }

    const result = grade(given, verb.inf);
    if (counts(result)) {
      round.infRight = round.hints === 0;
      el.infInput.value = verb.inf;
      finishInfinitive(result === "almost" ? "almost" : "right",
        result === "almost" ? `Almost: it's spelled ${verb.inf}.` : "¡Correcto!");
      return;
    }
    const synonym = verb.also.find((a) => stripAccents(a) === stripAccents(given));
    if (synonym) {
      setFeedback(`“${synonym}” can also mean that, but here we're after a different verb. Try again.`, "info");
      el.infInput.select();
      return;
    }
    if (result === "almost") {
      // strict mode: accents matter
      round.infRight = false;
      finishInfinitive("wrong", `Check the accent: it's ${verb.inf}.`);
      el.infInput.value = verb.inf;
      return;
    }
    round.infRight = false;
    el.infInput.value = verb.inf;
    finishInfinitive("wrong", `The answer is ${verb.inf}.`);
  }

  function giveUpInfinitive() {
    if (round.stage !== "inf") return;
    round.infRight = false;
    el.infInput.value = round.verb.inf;
    finishInfinitive("wrong", `The answer is ${round.verb.inf}.`);
  }

  function hint() {
    if (round.stage !== "inf") return;
    const inf = round.verb.inf;
    round.hints = Math.min(round.hints + 1, inf.length - 1);
    el.hintText.textContent = inf.slice(0, round.hints) + " _".repeat(inf.length - round.hints).replace(/^ /, "");
    el.infInput.focus();
  }

  function finishInfinitive(kind, message) {
    round.stage = "forms";
    el.infInput.readOnly = true;
    el.infInput.className = "answer inf " + kind;
    el.infCheck.hidden = true;
    el.infHint.hidden = true;
    el.infGiveup.hidden = true;
    el.hintText.textContent = "";
    setFeedback(message + " Now conjugate it:", kind === "almost" ? "info" : kind);
    el.stepForms.hidden = false;
    round.inputs[0].focus();
  }

  // ---------------------------------------------------------------- step 2: forms
  function checkForms(reveal = false) {
    if (round.stage !== "forms") return;
    round.stage = "done";

    let right = round.infRight ? 1 : 0;
    const total = round.inputs.length + 1;

    for (const input of round.inputs) {
      const expected = input.dataset.expected;
      const result = reveal && !input.value.trim() ? "wrong" : grade(input.value, expected);
      input.readOnly = true;
      input.classList.add(result);
      if (counts(result)) right++;
      if (result !== "right") {
        const note = document.createElement("div");
        note.className = "correction " + result;
        note.textContent = (result === "almost" ? "accent: " : "→ ") + expected;
        input.closest(".row").appendChild(note);
      }
    }

    // progress
    const p = progress[round.verb.inf] || { seen: 0, streak: 0, last: 0, perfect: 0 };
    const frac = right / total;
    p.seen++;
    p.last = frac;
    if (frac === 1) { p.streak++; p.perfect++; } else { p.streak = 0; }
    progress[round.verb.inf] = p;
    save(PROGRESS_KEY, progress);

    session.verbs++;
    session.right += right;
    session.total += total;

    const msg = frac === 1 ? "¡Perfecto! " : frac >= 0.8 ? "¡Muy bien! " : frac >= 0.5 ? "Not bad. " : "Keep at it. ";
    el.score.innerHTML = `${msg}<b>${right}</b> / ${total} correct` +
      (p.streak >= MASTERED ? ` · <span title="${p.streak} perfect rounds in a row">mastered ★</span>` : "");
    el.formsCheck.hidden = true;
    el.formsReveal.hidden = true;
    el.result.hidden = false;
    el.next.focus();
    renderStats();
  }

  function focusNextEmpty(from) {
    const inputs = round.inputs;
    const start = inputs.indexOf(from);
    for (let k = 1; k <= inputs.length; k++) {
      const candidate = inputs[(start + k) % inputs.length];
      if (!candidate.value.trim()) { candidate.focus(); return true; }
    }
    return false;
  }

  // ---------------------------------------------------------------- stats
  function renderStats() {
    const list = pool();
    const mastered = list.filter((v) => (progress[v.inf]?.streak || 0) >= MASTERED).length;
    const pct = Math.round((mastered / list.length) * 100);
    const sessionPct = session.total ? Math.round((session.right / session.total) * 100) : null;
    const tenseNames = activeTenses().map((t) => TENSES[t].label.toLowerCase()).join(", ");
    el.stats.innerHTML =
      `<span>Mastered <b>${mastered}</b> of ${list.length}<span class="bar"><span style="width:${pct}%"></span></span></span>` +
      `<span>This session: <b>${session.verbs}</b> verb${session.verbs === 1 ? "" : "s"}` +
      (sessionPct === null ? "" : `, <b>${sessionPct}%</b> right`) + `</span>` +
      `<span>Tenses: ${tenseNames}</span>`;
  }

  // ---------------------------------------------------------------- verb list
  function status(v) {
    const p = progress[v.inf];
    if (!p || !p.seen) return "new";
    if (p.streak >= MASTERED) return "mastered";
    if (p.streak > 0) return "good";
    return "learning";
  }

  function renderList() {
    const q = stripAccents(el.filter.value.trim().toLowerCase());
    const items = VERBS.filter((v) =>
      !q || stripAccents(v.inf).includes(q) || v.en.toLowerCase().includes(q));
    if (!items.length) {
      el.verbList.innerHTML = `<p class="empty">No verbs match “${escapeHtml(el.filter.value)}”.</p>`;
      return;
    }
    el.verbList.innerHTML = items.map((v) => {
      const p = progress[v.inf];
      const tally = p && p.seen ? `${p.seen}× practiced · ${Math.round(p.last * 100)}% last time` : "";
      const rows = PERSONS.map((person, i) =>
        `<tr><td>${person}</td><td>${v.present[i]}</td><td>${v.preterite[i]}</td><td>${v.future[i]}</td></tr>`).join("");
      return `<details class="verb-item">
        <summary>
          <span class="num">${v.rank}</span>
          <span class="dot ${status(v)}" title="${status(v)}"></span>
          <span class="sp">${v.inf}</span>
          <span class="en">${escapeHtml(v.en)}</span>
          <span class="tally">${tally}</span>
        </summary>
        <div class="verb-detail">
          <table class="conj-table">
            <thead><tr><th></th><th>Present</th><th>Preterite</th><th>Future</th></tr></thead>
            <tbody>${rows}</tbody>
          </table>
          <button class="btn ghost" type="button" data-practice="${v.inf}">Practice this verb</button>
        </div>
      </details>`;
    }).join("");
  }

  // ---------------------------------------------------------------- views & settings
  function showView(name) {
    for (const v of ["practice", "verbs"]) $("view-" + v).hidden = v !== name;
    document.querySelectorAll(".tab[data-view]").forEach((t) =>
      t.classList.toggle("active", t.dataset.view === name));
    if (name === "verbs") renderList();
  }

  function openSettings() {
    const f = el.settings.querySelector("form");
    f.querySelectorAll("[name=tense]").forEach((c) => { c.checked = settings.tenses.includes(c.value); });
    f.range.value = String(settings.range);
    f.querySelector(`[name=order][value=${settings.order}]`).checked = true;
    f.querySelector(`[name=accents][value=${settings.accents}]`).checked = true;
    el.settings.showModal();
  }

  function readSettings() {
    const f = el.settings.querySelector("form");
    const tenses = [...f.querySelectorAll("[name=tense]:checked")].map((c) => c.value);
    const changedTenses = tenses.join() !== settings.tenses.join();
    const changedRange = Number(f.range.value) !== settings.range;
    settings = {
      tenses: tenses.length ? tenses : ["present"],
      range: Number(f.range.value),
      order: f.querySelector("[name=order]:checked").value,
      accents: f.querySelector("[name=accents]:checked").value,
    };
    save(SETTINGS_KEY, settings);
    renderStats();
    // a round that hasn't been answered yet is restarted with the new tenses / range
    if ((changedTenses || changedRange) && round && round.stage !== "done") {
      recent.pop();
      startRound(changedRange && round.verb.rank > settings.range ? null : round.verb);
    }
  }

  // ---------------------------------------------------------------- events
  el.infCheck.addEventListener("click", checkInfinitive);
  el.infHint.addEventListener("click", hint);
  el.infGiveup.addEventListener("click", giveUpInfinitive);
  el.formsCheck.addEventListener("click", () => checkForms(false));
  el.formsReveal.addEventListener("click", () => checkForms(true));
  el.next.addEventListener("click", () => startRound());

  document.addEventListener("input", (e) => {
    if (e.target.classList?.contains("answer")) applyShortcuts(e.target);
  });

  document.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" || el.settings.open || !round) return;
    if ($("view-practice").hidden) return;
    const t = e.target;
    if (round.stage === "inf" && t === el.infInput) {
      e.preventDefault();
      checkInfinitive();
    } else if (round.stage === "forms" && round.inputs.includes(t)) {
      e.preventDefault();
      if (!focusNextEmpty(t)) checkForms(false);
    } else if (round.stage === "done" && (t === document.body || t === el.next || t.classList?.contains("answer"))) {
      e.preventDefault();
      startRound();
    }
  });

  // accent buttons insert into the last focused answer box
  let lastFocused = null;
  document.addEventListener("focusin", (e) => {
    if (e.target.classList?.contains("answer") && !e.target.readOnly) lastFocused = e.target;
  });
  document.querySelectorAll(".accent").forEach((b) => {
    b.addEventListener("mousedown", (e) => e.preventDefault()); // keep focus in the input
    b.addEventListener("click", () => {
      const input = lastFocused;
      if (!input || input.readOnly) return;
      const { selectionStart: s, selectionEnd: end, value } = input;
      input.value = value.slice(0, s) + b.dataset.char + value.slice(end);
      input.setSelectionRange(s + 1, s + 1);
      input.focus();
    });
  });

  document.querySelectorAll(".tab[data-view]").forEach((t) =>
    t.addEventListener("click", () => {
      showView(t.dataset.view);
      if (t.dataset.view === "practice") (round?.stage === "inf" ? el.infInput : round?.stage === "done" ? el.next : round?.inputs[0])?.focus();
    }));
  $("open-settings").addEventListener("click", openSettings);
  el.settings.addEventListener("close", readSettings);
  $("reset").addEventListener("click", () => {
    if (!confirm("Erase all your progress? This can't be undone.")) return;
    progress = {};
    save(PROGRESS_KEY, progress);
    renderStats();
    renderList();
  });

  el.filter.addEventListener("input", renderList);
  el.verbList.addEventListener("click", (e) => {
    const b = e.target.closest("[data-practice]");
    if (!b) return;
    startRound(VERBS.find((v) => v.inf === b.dataset.practice));
  });

  // ---------------------------------------------------------------- go
  renderStats();
  startRound();
})();
