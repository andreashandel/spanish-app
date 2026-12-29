(() => {
  "use strict";

  const VERBS = window.VERBS;
  const RULES = window.RULES;
  const TENSES = {
    present: { label: "Present", es: "presente" },
    preterite: { label: "Preterite", es: "pretérito" },
    future: { label: "Future", es: "futuro" },
  };
  const PERSONS = ["yo", "tú", "él / ella / usted", "nosotros", "ellos / ellas / ustedes"];
  // types are assigned per verb in tools/generate-verbs.mjs; a verb can have several
  const TYPES = {
    regular: { label: "Regular", eg: "hablar, comer, vivir" },
    stem: { label: "Stem-changing", eg: "pensar → pienso, pedir → pido" },
    spelling: { label: "Spelling change", eg: "buscar → busqué, leer → leyó" },
    yo: { label: "Irregular yo form", eg: "hacer → hago, conocer → conozco" },
    preterite: { label: "Irregular preterite", eg: "tener → tuve, decir → dije" },
    future: { label: "Irregular future", eg: "poder → podré, salir → saldré" },
    unique: { label: "One of a kind", eg: "ser, estar, ir, haber" },
  };
  const ALL_TYPES = Object.keys(TYPES);
  const SETTINGS_KEY = "verbos.settings.v1";

  // ---------------------------------------------------------------- settings
  const DEFAULTS = {
    tenses: ["present", "preterite", "future"],
    types: ALL_TYPES,
    range: 25,
    order: "random",
    accents: "lenient",
  };
  let settings = { ...DEFAULTS };
  try {
    settings = { ...DEFAULTS, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}") };
  } catch { /* ignore */ }
  if (!["random", "rank"].includes(settings.order)) settings.order = "random";
  if (settings.range === 100) settings.range = 1000; // "All of them", saved when there were 100 verbs
  settings.types = ALL_TYPES.filter((t) => [].concat(settings.types).includes(t));
  if (!settings.types.length) settings.types = ALL_TYPES;

  function saveSettings() {
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch { /* private mode */ }
  }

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
    if (g === expected) return "right";
    if (stripAccents(g) === stripAccents(expected)) return settings.accents === "lenient" ? "almost" : "wrong";
    return "wrong";
  }
  const isDone = (result) => result === "right" || result === "almost";

  // a' -> á, n~ -> ñ, u: -> ü (handy on keyboards without a Spanish layout)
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

  // a form as HTML, with its irregular letters marked (see js/irregular.js)
  function markForm(verb, tense, person) {
    const form = verb[tense][person];
    const part = window.irregularPart(verb, tense, person);
    if (!part) return form;
    return form.slice(0, part[0]) + `<span class="irr">${form.slice(...part)}</span>` + form.slice(part[1]);
  }

  // ---------------------------------------------------------------- DOM
  const $ = (id) => document.getElementById(id);
  const el = {
    info: $("stats"),
    english: $("english"),
    rank: $("rank"),
    infInput: $("inf-input"),
    infCheck: $("inf-check"),
    infHint: $("inf-hint"),
    infGiveup: $("inf-giveup"),
    hintText: $("hint-text"),
    infFeedback: $("inf-feedback"),
    stepForms: $("step-forms"),
    grid: $("grid"),
    formsReveal: $("forms-reveal"),
    formsStatus: $("forms-status"),
    next: $("next"),
    filter: $("filter"),
    verbList: $("verb-list"),
    settings: $("settings"),
  };

  // ---------------------------------------------------------------- round state
  let round = null;
  const recent = [];

  function activeTenses() {
    return Object.keys(TENSES).filter((t) => settings.tenses.includes(t));
  }

  // The N most common verbs that have at least one of the chosen types.
  function pool(types = settings.types, range = settings.range) {
    return VERBS.filter((v) => v.types.some((t) => types.includes(t))).slice(0, range);
  }

  function pickVerb() {
    const list = pool();
    if (settings.order === "rank") {
      const last = VERBS.find((v) => v.inf === recent[recent.length - 1]);
      return list.find((v) => v.rank > (last ? last.rank : 0)) || list[0];
    }
    const avoid = new Set(recent.slice(-Math.min(5, list.length - 1)));
    const candidates = list.filter((v) => !avoid.has(v.inf));
    return candidates[Math.floor(Math.random() * candidates.length)];
  }

  function startRound(verb) {
    verb = verb || pickVerb();
    recent.push(verb.inf);
    if (recent.length > 20) recent.shift();

    round = {
      verb,
      tenses: activeTenses(),
      stage: "inf", // inf -> forms -> done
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
    el.formsReveal.hidden = false;
    setStatus("", "");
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
          `<label class="en-form" for="${id}">${escapeHtml(verb.english[t][i])}</label>` +
          `<input id="${id}" class="answer" type="text" aria-describedby="${id}-who" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false">` +
          `<div class="row-meta"><span class="person" id="${id}-who">${person}</span>` +
          `<button type="button" class="peek" tabindex="-1">show</button></div>`;
        const input = row.querySelector("input");
        input.dataset.expected = verb[t][i];
        input.dataset.marked = markForm(verb, t, i);
        input.addEventListener("blur", () => gradeBox(input));
        input.addEventListener("input", () => {
          input.classList.remove("right", "almost", "wrong");
          reopen(); // editing a yellow box after finishing: grade it again
        });
        const peek = row.querySelector(".peek");
        peek.title = "Show the answer for this box";
        peek.addEventListener("click", () => revealOne(input));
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
  function setStatus(text, kind) {
    el.formsStatus.textContent = text;
    el.formsStatus.className = "forms-status " + kind;
  }

  // ---------------------------------------------------------------- step 1: infinitive
  function checkInfinitive() {
    if (round.stage !== "inf") return;
    const { verb } = round;
    const given = clean(el.infInput.value);
    if (!given) { el.infInput.focus(); return; }

    const result = grade(given, verb.inf);
    if (isDone(result)) {
      el.infInput.value = verb.inf;
      finishInfinitive(result, result === "almost" ? "Right, just watch the accent." : "¡Correcto!");
      return;
    }
    const synonym = verb.also.find((a) => stripAccents(a) === stripAccents(given));
    if (synonym) {
      el.infInput.className = "answer inf almost";
      setFeedback(`“${synonym}” can also mean that, but here we're after a different verb. Try again.`, "info");
    } else {
      el.infInput.className = "answer inf wrong";
      setFeedback("Not quite. Try again, or use Hint or Show answer.", "wrong");
    }
    el.infInput.select();
  }

  function showInfinitive() {
    if (round.stage !== "inf") return;
    el.infInput.value = round.verb.inf;
    finishInfinitive("revealed", `It's ${round.verb.inf}.`);
  }

  function hint() {
    if (round.stage !== "inf") return;
    const inf = round.verb.inf;
    round.hints = Math.min(round.hints + 1, inf.length - 1);
    el.hintText.textContent = inf.slice(0, round.hints) + " _".repeat(inf.length - round.hints);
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
    setFeedback(message + " Now conjugate it:", kind === "revealed" ? "" : kind === "almost" ? "info" : "right");
    el.stepForms.hidden = false;
    round.inputs[0].focus();
  }

  // ---------------------------------------------------------------- step 2: forms
  function gradeBox(input) {
    if (!round || round.stage !== "forms" || input.readOnly) return;
    input.classList.remove("right", "almost", "wrong");
    if (!input.value.trim()) return;
    const result = grade(input.value, input.dataset.expected);
    input.classList.add(result);
    if (isDone(result)) input.value = clean(input.value); // drop a typed pronoun, tidy case
    if (result === "right") {
      // locked in; yellow and red stay editable
      input.readOnly = true;
      input.closest(".row").querySelector(".peek").hidden = true;
      input.closest(".row").querySelector(".correction")?.remove();
      showIrregular(input);
    }
    checkComplete();
  }

  // Text inside an input can't be partly coloured, so the coloured form is laid
  // over the box and the input's own text turns transparent.
  function showIrregular(input) {
    if (input.dataset.marked === input.dataset.expected) return; // a regular form
    const overlay = document.createElement("div");
    overlay.className = "answer marked";
    overlay.setAttribute("aria-hidden", "true");
    overlay.innerHTML = input.dataset.marked;
    input.classList.add("under-mark");
    input.after(overlay);
  }

  // A box is finished once it's green (or yellow, in lenient mode). A box whose
  // answer was shown stays editable, so it can be retyped until it's right.
  const settled = (i) => i.classList.contains("right") || i.classList.contains("almost");

  function showCorrection(input) {
    if (input.dataset.revealed === "1" || input.classList.contains("right")) return;
    input.classList.remove("right", "almost", "wrong");
    if (input.value.trim()) input.classList.add(grade(input.value, input.dataset.expected));
    input.dataset.revealed = "1";
    const row = input.closest(".row");
    row.querySelector(".peek").hidden = true;
    const note = document.createElement("div");
    note.className = "correction";
    note.innerHTML = "→ " + input.dataset.marked;
    row.querySelector(".row-meta").appendChild(note); // takes the place of "show"
  }

  function checkComplete() {
    if (round.inputs.every(settled)) {
      round.stage = "done";
      el.formsReveal.hidden = true;
      const peeked = round.inputs.some((i) => i.dataset.revealed === "1");
      setStatus(peeked ? "All done." : "¡Perfecto! All done.", "right");
      el.next.focus();
    }
  }

  function reopen() {
    if (round.stage !== "done") return;
    round.stage = "forms";
    setStatus("", "");
  }

  // "show" link next to one box
  function revealOne(input) {
    if (round.stage === "inf" || input.readOnly) return;
    showCorrection(input);
    input.focus(); // ready to retype it
    input.select();
  }

  function revealAnswers() {
    if (round.stage !== "forms") return;
    round.inputs.forEach(showCorrection); // skips boxes already right or shown
    el.formsReveal.hidden = true;
    setStatus("Retype any box to practice it, or go to the next verb.", "");
    const first = round.inputs.find((i) => !settled(i));
    if (first) { first.focus(); first.select(); }
  }

  // Enter: grade this box, then go to the next box that still needs work
  function advanceFrom(input) {
    gradeBox(input);
    if (round.stage === "forms") focusNextOpen(input);
  }

  function focusNextOpen(input) {
    const inputs = round.inputs;
    const start = inputs.indexOf(input);
    const open = (i) => !settled(i);
    for (let k = 1; k <= inputs.length; k++) {
      const c = inputs[(start + k) % inputs.length];
      if (open(c) && !c.value.trim()) { c.focus(); return; }
    }
    for (let k = 1; k <= inputs.length; k++) {
      const c = inputs[(start + k) % inputs.length];
      if (open(c)) { c.focus(); c.select(); return; }
    }
  }

  // ---------------------------------------------------------------- info line
  function renderInfo() {
    const tenseNames = activeTenses().map((t) => TENSES[t].label.toLowerCase()).join(", ");
    const n = pool().length;
    const typeNames = settings.types.length === ALL_TYPES.length ? "all"
      : settings.types.map((t) => TYPES[t].label.toLowerCase()).join(", ");
    el.info.innerHTML =
      `<span>${n === VERBS.length ? "All " + n : n} verbs</span>` +
      `<span>Types: ${typeNames}</span>` +
      `<span>Tenses: ${tenseNames}</span>`;
  }

  // ---------------------------------------------------------------- verb list
  const typeChips = (v) =>
    v.types.map((t) => `<span class="type type-${t}">${TYPES[t].label}</span>`).join("");

  function renderList() {
    const q = stripAccents(el.filter.value.trim().toLowerCase());
    const items = VERBS.filter((v) =>
      !q || stripAccents(v.inf).includes(q) || v.en.toLowerCase().includes(q));
    if (!items.length) {
      el.verbList.innerHTML = `<p class="empty">No verbs match “${escapeHtml(el.filter.value)}”.</p>`;
      return;
    }
    el.verbList.innerHTML = items.map((v) => {
      const cell = (t, i) => `<td>${markForm(v, t, i)}<small>${escapeHtml(v.english[t][i])}</small></td>`;
      const rows = PERSONS.map((person, i) =>
        `<tr><td>${person}</td>${cell("present", i)}${cell("preterite", i)}${cell("future", i)}</tr>`).join("");
      const rules = v.types.map((t) =>
        `<button class="link" type="button" data-rule="${t}">${TYPES[t].label}</button>`).join("");
      return `<details class="verb-item" data-inf="${v.inf}">
        <summary>
          <span class="num">${v.rank}</span>
          <span class="sp">${v.inf}</span>
          <span class="en">${escapeHtml(v.en)}</span>
          <span class="types">${typeChips(v)}</span>
        </summary>
        <div class="verb-detail">
          <table class="conj-table">
            <thead><tr><th></th><th>Present</th><th>Preterite</th><th>Future</th></tr></thead>
            <tbody>${rows}</tbody>
          </table>
          <p class="rule-links"><span>See the rules:</span>${rules}</p>
          <button class="btn ghost" type="button" data-practice="${v.inf}">Practice this verb</button>
        </div>
      </details>`;
    }).join("");
  }

  // opens one verb in "All verbs"
  function showVerb(inf) {
    el.filter.value = "";
    showView("verbs");
    const item = [...el.verbList.children].find((d) => d.dataset.inf === inf);
    item.open = true;
    item.scrollIntoView({ block: "center" });
    item.querySelector("summary").focus({ preventScroll: true });
  }

  // ---------------------------------------------------------------- rules
  // the markup is explained at the top of js/rules.js
  const markedForms = new Map(VERBS.flatMap((v) =>
    Object.keys(TENSES).flatMap((t) => v[t].map((form, i) => [form, markForm(v, t, i)]))));

  function ruleHtml(text) {
    return text
      .replace(/\{(.+?)\}/g, '<button class="verb-link" type="button" data-verb="$1" lang="es">$1</button>')
      .replace(/\*(.+?)\*/g, (_, form) => `<i lang="es">${markedForms.get(form) || form}</i>`)
      .replace(/\[(.+?)\]/g, "<b>$1</b>")
      .replace(/([\s>(])-(?=[a-záéí])/g, "$1\u2011"); // keep "-ar" on one line
  }

  function buildRules() {
    const ofType = (t) => VERBS.filter((v) => v.types.includes(t));
    // regular verbs need no explanation each, so just list them by ending
    const regularList = `<dl class="patterns">${["ar", "er", "ir"].map((end) =>
      `<div><dt>-${end} verbs</dt><dd class="rule-verbs">${
        ofType("regular").filter((v) => v.inf.endsWith(end)).map((v) => `{${v.inf}}`).join(" ")}</dd></div>`).join("")}</dl>`;

    $("view-rules").innerHTML =
      `<p class="rules-intro">How each type of verb is conjugated. A verb can belong to several types;
        click any verb to see all its forms. Irregular letters are <span class="irr">orange</span>.</p>
      <nav class="rules-nav" aria-label="Types of verbs">${ALL_TYPES.map((t) =>
        `<button type="button" data-rule="${t}">${TYPES[t].label}</button>`).join("")}</nav>` +
      ALL_TYPES.map((t) =>
        `<article class="card rule" id="rule-${t}" tabindex="-1">
          <h2>${TYPES[t].label} <small>${ofType(t).length} verbs</small></h2>
          ${ruleHtml(RULES[t] + (t === "regular" ? regularList : ""))}
        </article>`).join("");
  }

  function showRule(type) {
    showView("rules");
    const section = $("rule-" + type);
    section.scrollIntoView();
    section.focus({ preventScroll: true });
  }

  // ---------------------------------------------------------------- views & settings
  let currentView = "practice";
  function showView(name) {
    if (name !== currentView) window.scrollTo(0, 0);
    currentView = name;
    for (const v of ["practice", "verbs", "rules"]) $("view-" + v).hidden = v !== name;
    document.querySelectorAll(".tab[data-view]").forEach((t) =>
      t.classList.toggle("active", t.dataset.view === name));
    if (name === "verbs") renderList();
  }

  function openSettings() {
    const f = el.settings.querySelector("form");
    f.querySelectorAll("[name=tense]").forEach((c) => { c.checked = settings.tenses.includes(c.value); });
    f.querySelectorAll("[name=type]").forEach((c) => { c.checked = settings.types.includes(c.value); });
    f.range.value = String(settings.range);
    updateTypeSummary();
    f.querySelector(`[name=order][value=${settings.order}]`).checked = true;
    f.querySelector(`[name=accents][value=${settings.accents}]`).checked = true;
    el.settings.showModal();
  }

  const typeBoxes = () => [...el.settings.querySelectorAll("[name=type]")];

  function chosenTypes() {
    const types = typeBoxes().filter((c) => c.checked).map((c) => c.value);
    return types.length ? types : ALL_TYPES;
  }

  // keeps "All types" and the "N verbs" line in step with the ticked boxes
  function updateTypeSummary() {
    const ticked = typeBoxes().filter((c) => c.checked).length;
    const all = $("all-types");
    all.checked = ticked === ALL_TYPES.length;
    all.indeterminate = ticked > 0 && ticked < ALL_TYPES.length;
    const n = pool(chosenTypes(), Number(el.settings.querySelector("[name=range]").value)).length;
    $("type-summary").textContent = ticked
      ? `You'll practice ${n} verbs.`
      : `No type is ticked, so all types are used (${n} verbs).`;
  }

  function buildTypeBoxes() {
    $("type-boxes").innerHTML = ALL_TYPES.map((t) => {
      const n = VERBS.filter((v) => v.types.includes(t)).length;
      return `<label><input type="checkbox" name="type" value="${t}">` +
        `<span>${TYPES[t].label} (${n})<small>${TYPES[t].eg}</small></span></label>`;
    }).join("");
  }

  function readSettings() {
    const f = el.settings.querySelector("form");
    const tenses = [...f.querySelectorAll("[name=tense]:checked")].map((c) => c.value);
    const changedTenses = tenses.join() !== settings.tenses.join();
    const types = chosenTypes();
    const changedPool = Number(f.range.value) !== settings.range || types.join() !== settings.types.join();
    settings = {
      types,
      tenses: tenses.length ? tenses : ["present"],
      range: Number(f.range.value),
      order: f.querySelector("[name=order]:checked").value,
      accents: f.querySelector("[name=accents]:checked").value,
    };
    saveSettings();
    renderInfo();
    // a round still in progress restarts if its tenses changed or its verb is no longer included
    const dropped = changedPool && !pool().includes(round.verb);
    if ((changedTenses || dropped) && round.stage !== "done") {
      recent.pop();
      startRound(dropped ? null : round.verb);
    }
  }

  // ---------------------------------------------------------------- events
  el.infCheck.addEventListener("click", checkInfinitive);
  el.infHint.addEventListener("click", hint);
  el.infGiveup.addEventListener("click", showInfinitive);
  el.formsReveal.addEventListener("click", revealAnswers);

  // Clicking "Next verb" straight from a box you just typed in: the first click
  // only grades it, so you get to see its colour; the second one moves on.
  let gradeOnly = false;
  el.next.addEventListener("pointerdown", () => {
    const a = document.activeElement;
    gradeOnly = round.stage === "forms" && round.inputs.includes(a) &&
      a.value.trim() !== "" && !/\b(right|almost|wrong)\b/.test(a.className);
  });
  el.next.addEventListener("click", () => {
    if (gradeOnly) { gradeOnly = false; return; }
    startRound();
  });

  document.addEventListener("input", (e) => {
    if (e.target.classList?.contains("answer")) applyShortcuts(e.target);
  });
  el.infInput.addEventListener("input", () => {
    if (round?.stage === "inf") el.infInput.className = "answer inf";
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
      advanceFrom(t);
    } else if (round.stage === "done" && (t === document.body || t === el.next || t.classList?.contains("answer"))) {
      e.preventDefault();
      if (!e.repeat) startRound(); // holding Enter in the last box shouldn't skip past it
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
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.focus();
    });
  });

  document.querySelectorAll(".tab[data-view]").forEach((t) =>
    t.addEventListener("click", () => {
      showView(t.dataset.view);
      if (t.dataset.view !== "practice" || !round) return;
      const target = round.stage === "inf" ? el.infInput
        : round.stage === "done" ? el.next
        : round.inputs.find((i) => !settled(i));
      target?.focus();
    }));
  $("open-settings").addEventListener("click", openSettings);
  $("all-types").addEventListener("change", (e) => {
    typeBoxes().forEach((c) => { c.checked = e.target.checked; });
  });
  el.settings.addEventListener("change", updateTypeSummary);
  el.settings.addEventListener("close", readSettings);

  el.filter.addEventListener("input", renderList);
  el.verbList.addEventListener("click", (e) => {
    const b = e.target.closest("[data-practice]");
    if (!b) return;
    startRound(VERBS.find((v) => v.inf === b.dataset.practice));
  });
  document.querySelector("main").addEventListener("click", (e) => {
    const b = e.target.closest("[data-rule], [data-verb]");
    if (!b) return;
    if (b.dataset.rule) showRule(b.dataset.rule);
    else showVerb(b.dataset.verb);
  });

  // ---------------------------------------------------------------- go
  try { localStorage.removeItem("verbos.progress.v1"); } catch { /* old scoring data */ }
  buildTypeBoxes();
  buildRules();
  renderInfo();
  startRound();
})();
