// Finds the irregular letters of a verb form, by comparing it with the form the
// verb would have if it were regular (tuviste / teniste -> "uv" is irregular).
//
// irregularPart(verb, tense, person) returns [start, end] in the form, or null
// if the form is regular.
(() => {
  "use strict";

  const ENDINGS = {
    present: { ar: "o as a amos an", er: "o es e emos en", ir: "o es e imos en" },
    preterite: { ar: "é aste ó amos aron", er: "í iste ió imos ieron", ir: "í iste ió imos ieron" },
    future: "é ás á emos án",
  };
  // the present of these follows no pattern at all, so all of it is irregular
  const WHOLE_PRESENT = ["ser", "ir", "haber"];

  function regularForm(inf, tense, person) {
    if (tense === "future") return inf + ENDINGS.future.split(" ")[person];
    const type = inf.slice(-2).replace("í", "i");
    return inf.slice(0, -2) + ENDINGS[tense][type].split(" ")[person];
  }

  window.irregularPart = (verb, tense, person) => {
    const form = verb[tense][person];
    const regular = regularForm(verb.inf, tense, person);
    if (form === regular) return null;
    if (tense === "present" && WHOLE_PRESENT.includes(verb.inf)) return [0, form.length];

    // what's left between the shared beginning and the shared end
    const shortest = Math.min(form.length, regular.length);
    let start = 0;
    while (start < shortest && form[start] === regular[start]) start++;
    let tail = 0;
    while (tail < shortest - start && form.at(-1 - tail) === regular.at(-1 - tail)) tail++;
    let end = form.length - tail;

    if (start === end) {
      // letters are missing: mark the shortened stem (haré, diré), or the two
      // letters that now meet (podré)
      if (regular.length - form.length > 1) return [0, form.length - ENDINGS.future.split(" ")[person].length];
      return [start - 1, end + 1];
    }
    if (regular.length - tail === start) {
      // letters were added: show the whole ie / ue / gu, not just the new letter
      const added = form.slice(start, end);
      if (added === "i" && form[end] === "e") end++;
      else if (added === "e" && form[start - 1] === "u") start--;
      else if (added === "u" && form[start - 1] === "g") start--;
    }
    return [start, end];
  };
})();
