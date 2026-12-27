// Checks js/rules.js (the "Rules" tab) against js/verbs.js.
//
// Run with:  node tools/check-rules.mjs

import { readFileSync } from "node:fs";

globalThis.window = {};
for (const file of ["verbs", "irregular", "rules"]) {
  (0, eval)(readFileSync(new URL(`../js/${file}.js`, import.meta.url), "utf8"));
}
const { VERBS, RULES } = window;
const TENSES = ["present", "preterite", "future"];
const problems = [];
const known = new Set(VERBS.flatMap((v) => [v.inf, ...TENSES.flatMap((t) => v[t])]));
const plain = (s) => s.replace(/[[\]]/g, "");

let formCount = 0;
let tableCount = 0;
for (const [type, text] of Object.entries(RULES)) {
  // every *form* exists
  for (const [, form] of text.matchAll(/\*([^*]+)\*/g)) {
    formCount++;
    if (!known.has(plain(form))) problems.push(`${type}: unknown form "${plain(form)}"`);
  }
  // every table column holds the right person, tense and verb
  for (const [table] of text.matchAll(/<table>[\s\S]*?<\/table>/g)) {
    tableCount++;
    const tense = table.match(/<caption>(.*?)</)[1].toLowerCase();
    const heads = [...table.matchAll(/scope="col">(.*?)</g)].map((m) => m[1]);
    const cells = [...table.matchAll(/<td>\*(.*?)\*/g)].map((m) => plain(m[1]));
    heads.forEach((h, c) => {
      const inf = { "-ar": "hablar", "-er": "comer", "-ir": "vivir" }[h] || h;
      const column = cells.filter((_, i) => i % heads.length === c).join();
      const expected = VERBS.find((v) => v.inf === inf)[tense].join();
      if (column !== expected) problems.push(`${type}: ${inf} ${tense} is ${column}, expected ${expected}`);
    });
  }
  // the {verbs} are exactly the verbs of that type (regular ones are listed by app.js)
  if (type === "regular") continue;
  const listed = [...text.matchAll(/\{(.*?)\}/g)].map((m) => m[1]).sort().join();
  const expected = VERBS.filter((v) => v.types.includes(type)).map((v) => v.inf).sort().join();
  if (listed !== expected) problems.push(`${type}: lists ${listed}\n  expected ${expected}`);
}
// letters are marked as irregular in exactly the verbs that aren't regular
for (const v of VERBS) {
  const marked = TENSES.some((t) => v[t].some((_, i) => window.irregularPart(v, t, i)));
  if (marked === v.types.includes("regular")) problems.push(`${v.inf}: irregular letters don't match its types`);
}
for (const t of new Set(VERBS.flatMap((v) => v.types))) if (!RULES[t]) problems.push(`no rules for "${t}"`);

if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log(`Rules match the verb list (${formCount} forms, ${tableCount} tables).`);
