// Generates js/verbs.js: the 100 verbs with their full present, preterite
// and future conjugations (yo, tú, él/ella/usted, nosotros, ellos/ellas/ustedes).
//
// Run with:  node tools/generate-verbs.mjs
//
// Regular forms are built from rules; irregular verbs carry flags or explicit
// overrides below. The output file is plain data, so a typo can also be fixed
// there directly (but then re-running this script would overwrite the fix).

import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

// [infinitive, English meaning, other Spanish verbs that also fit the meaning, options]
// Options:
//   stem: "ie" | "ue" | "i" | "u>ue"  present-tense stem change (boot verbs)
//   zco: true                        yo form ends in -zco (conocer -> conozco)
//   pret: "tuv"                      strong preterite stem (tener -> tuve)
//   fut: "tendr"                     irregular future stem
//   yo: "tengo"                      irregular yo form in the present
//   present / preterite / future     full override (5 forms)
const LIST = [
  ["ser", "to be (identity, traits, time)", ["estar"], {
    present: ["soy", "eres", "es", "somos", "son"],
    preterite: ["fui", "fuiste", "fue", "fuimos", "fueron"],
  }],
  ["estar", "to be (location, condition)", ["ser"], {
    present: ["estoy", "estás", "está", "estamos", "están"],
    pret: "estuv",
  }],
  ["haber", "to have (auxiliary); there is / are", ["tener"], {
    present: ["he", "has", "ha", "hemos", "han"],
    pret: "hub", fut: "habr",
  }],
  ["tener", "to have, to possess", ["haber", "poseer"], { stem: "ie", yo: "tengo", pret: "tuv", fut: "tendr" }],
  ["hacer", "to do, to make", ["realizar", "crear"], {
    yo: "hago",
    preterite: ["hice", "hiciste", "hizo", "hicimos", "hicieron"],
    fut: "har",
  }],
  ["poder", "to be able to, can", [], { stem: "ue", pret: "pud", fut: "podr" }],
  ["decir", "to say, to tell", ["contar", "hablar"], {
    present: ["digo", "dices", "dice", "decimos", "dicen"],
    pret: "dij", fut: "dir",
  }],
  ["ir", "to go", ["irse"], {
    present: ["voy", "vas", "va", "vamos", "van"],
    preterite: ["fui", "fuiste", "fue", "fuimos", "fueron"],
  }],
  ["ver", "to see", ["mirar"], {
    present: ["veo", "ves", "ve", "vemos", "ven"],
    preterite: ["vi", "viste", "vio", "vimos", "vieron"],
  }],
  ["dar", "to give", ["regalar", "ofrecer"], {
    present: ["doy", "das", "da", "damos", "dan"],
    preterite: ["di", "diste", "dio", "dimos", "dieron"],
  }],
  ["saber", "to know (facts, how to)", ["conocer"], {
    yo: "sé", pret: "sup", fut: "sabr",
  }],
  ["querer", "to want, to love", ["desear", "amar"], { stem: "ie", pret: "quis", fut: "querr" }],
  ["llegar", "to arrive", [], {}],
  ["pasar", "to pass, to happen, to spend (time)", ["ocurrir", "suceder"], {}],
  ["deber", "to owe; should, must", [], {}],
  ["poner", "to put, to place", ["colocar"], { yo: "pongo", pret: "pus", fut: "pondr" }],
  ["parecer", "to seem, to look like", [], { zco: true }],
  ["quedar", "to remain, to be left", ["quedarse", "permanecer"], {}],
  ["creer", "to believe", ["pensar"], {}],
  ["hablar", "to speak, to talk", ["decir", "conversar"], {}],
  ["llevar", "to carry, to wear", ["traer", "tomar"], {}],
  ["dejar", "to leave (behind), to let", ["salir", "permitir", "irse"], {}],
  ["seguir", "to follow, to continue", ["continuar"], { stem: "i" }],
  ["encontrar", "to find", ["hallar", "descubrir"], { stem: "ue" }],
  ["llamar", "to call", [], {}],
  ["venir", "to come", [], {
    present: ["vengo", "vienes", "viene", "venimos", "vienen"],
    preterite: ["vine", "viniste", "vino", "vinimos", "vinieron"],
    fut: "vendr",
  }],
  ["pensar", "to think", ["creer"], { stem: "ie" }],
  ["salir", "to go out, to leave (a place)", ["dejar", "irse", "partir"], { yo: "salgo", fut: "saldr" }],
  ["volver", "to return, to come back", ["regresar"], { stem: "ue" }],
  ["tomar", "to take, to drink", ["llevar", "beber", "coger", "agarrar"], {}],
  ["conocer", "to know (be familiar with), to meet", ["saber"], { zco: true }],
  ["vivir", "to live", [], {}],
  ["sentir", "to feel, to be sorry", [], { stem: "ie" }],
  ["tratar", "to treat; to try (to)", ["intentar", "probar"], {}],
  ["mirar", "to look at, to watch", ["ver"], {}],
  ["contar", "to count, to tell (a story)", ["decir"], { stem: "ue" }],
  ["empezar", "to begin, to start", ["comenzar", "iniciar"], { stem: "ie" }],
  ["esperar", "to wait (for), to hope", [], {}],
  ["buscar", "to look for, to search", [], {}],
  ["existir", "to exist", [], {}],
  ["entrar", "to enter, to go in", [], {}],
  ["trabajar", "to work", [], {}],
  ["escribir", "to write", [], {}],
  ["perder", "to lose", [], { stem: "ie" }],
  ["producir", "to produce", [], { zco: true, pret: "produj" }],
  ["usar", "to use", ["utilizar", "emplear"], {}],
  ["entender", "to understand", ["comprender"], { stem: "ie" }],
  ["pedir", "to ask for, to request, to order", ["preguntar"], { stem: "i" }],
  ["recibir", "to receive", [], {}],
  ["recordar", "to remember, to remind", ["acordarse"], { stem: "ue" }],
  ["terminar", "to finish, to end", ["acabar", "finalizar"], {}],
  ["permitir", "to allow, to permit", ["dejar"], {}],
  ["aparecer", "to appear, to show up", [], { zco: true }],
  ["conseguir", "to get, to obtain", ["obtener", "lograr"], { stem: "i" }],
  ["comenzar", "to commence, to begin", ["empezar", "iniciar"], { stem: "ie" }],
  ["servir", "to serve", [], { stem: "i" }],
  ["sacar", "to take out, to get (a grade)", [], {}],
  ["necesitar", "to need", [], {}],
  ["mantener", "to maintain, to keep", ["guardar"], { stem: "ie", yo: "mantengo", pret: "mantuv", fut: "mantendr" }],
  ["conducir", "to drive", ["manejar"], { zco: true, pret: "conduj" }],
  ["leer", "to read", [], {}],
  ["caer", "to fall", [], { yo: "caigo" }],
  ["cambiar", "to change", ["convertir"], {}],
  ["presentar", "to present, to introduce", [], {}],
  ["crear", "to create", ["hacer"], {}],
  ["abrir", "to open", [], {}],
  ["considerar", "to consider", [], {}],
  ["oír", "to hear", ["escuchar"], {
    present: ["oigo", "oyes", "oye", "oímos", "oyen"],
    future: ["oiré", "oirás", "oirá", "oiremos", "oirán"],
  }],
  ["acabar", "to finish; to have just (done)", ["terminar"], {}],
  ["convertir", "to convert, to turn into", ["cambiar"], { stem: "ie" }],
  ["ganar", "to win, to earn", [], {}],
  ["comer", "to eat", [], {}],
  ["traer", "to bring", ["llevar"], { yo: "traigo", pret: "traj" }],
  ["beber", "to drink", ["tomar"], {}],
  ["morir", "to die", ["morirse"], { stem: "ue" }],
  ["aceptar", "to accept", [], {}],
  ["dormir", "to sleep", [], { stem: "ue" }],
  ["suponer", "to suppose, to assume", [], { yo: "supongo", pret: "supus", fut: "supondr" }],
  ["comprender", "to understand, to comprehend", ["entender"], {}],
  ["lograr", "to achieve, to manage to", ["conseguir", "alcanzar"], {}],
  ["explicar", "to explain", [], {}],
  ["preguntar", "to ask (a question)", ["pedir"], {}],
  ["tocar", "to touch, to play (an instrument)", ["jugar"], {}],
  ["reconocer", "to recognize, to admit", [], { zco: true }],
  ["estudiar", "to study", [], {}],
  ["alcanzar", "to reach, to catch up with", ["lograr", "llegar"], {}],
  ["nacer", "to be born", [], { zco: true }],
  ["dirigir", "to direct, to lead", ["conducir", "guiar"], {}],
  ["correr", "to run", [], {}],
  ["comprar", "to buy", [], {}],
  ["pagar", "to pay (for)", [], {}],
  ["ayudar", "to help", [], {}],
  ["gustar", "to please, to be pleasing (to like)", [], {}],
  ["jugar", "to play (a game or sport)", ["tocar"], { stem: "u>ue" }],
  ["escuchar", "to listen (to)", ["oír"], {}],
  ["cumplir", "to fulfill, to turn (an age)", [], {}],
  ["ofrecer", "to offer", ["dar"], { zco: true }],
  ["descubrir", "to discover", ["encontrar", "hallar"], {}],
  ["levantar", "to lift, to raise", ["alzar", "subir"], {}],
  ["intentar", "to try, to attempt", ["tratar", "probar"], {}],
];

function replaceLast(str, from, to) {
  const i = str.lastIndexOf(from);
  if (i < 0) throw new Error(`no "${from}" in "${str}"`);
  return str.slice(0, i) + to + str.slice(i + from.length);
}

function stemChange(stem, kind) {
  switch (kind) {
    case "ie": return replaceLast(stem, "e", "ie");
    case "ue": return replaceLast(stem, "o", "ue");
    case "i": return replaceLast(stem, "e", "i");
    case "u>ue": return replaceLast(stem, "u", "ue");
    default: return stem;
  }
}

function conjugate(inf, opts) {
  const type = inf.slice(-2).replace("í", "i"); // ar / er / ir
  const stem = inf.slice(0, -2);

  // ---------- present ----------
  let present;
  if (opts.present) {
    present = opts.present;
  } else {
    const end = {
      ar: ["o", "as", "a", "amos", "an"],
      er: ["o", "es", "e", "emos", "en"],
      ir: ["o", "es", "e", "imos", "en"],
    }[type];
    const changed = stemChange(stem, opts.stem);
    present = end.map((e, i) => (i === 3 ? stem : changed) + e);
    // yo spelling / irregularities
    if (opts.yo) present[0] = opts.yo;
    else if (opts.zco) present[0] = stem.slice(0, -1) + "zco";
    else if (/g$/.test(stem) && type !== "ar") present[0] = changed.slice(0, -1) + "jo"; // dirigir -> dirijo
    else if (/gu$/.test(stem) && type === "ir") present[0] = changed.slice(0, -1) + "o"; // seguir -> sigo
  }

  // ---------- preterite ----------
  let preterite;
  if (opts.preterite) {
    preterite = opts.preterite;
  } else if (opts.pret) {
    const s = opts.pret;
    const ellos = s.endsWith("j") ? "eron" : "ieron";
    preterite = [s + "e", s + "iste", s + "o", s + "imos", s + ellos];
  } else if (type === "ar") {
    let yo = stem;
    if (stem.endsWith("c")) yo = stem.slice(0, -1) + "qu";
    else if (stem.endsWith("g")) yo = stem + "u";
    else if (stem.endsWith("z")) yo = stem.slice(0, -1) + "c";
    preterite = [yo + "é", stem + "aste", stem + "ó", stem + "amos", stem + "aron"];
  } else if (/[aeo]$/.test(stem)) {
    // leer, creer, caer: y in 3rd person, accents on í
    preterite = [stem + "í", stem + "íste", stem + "yó", stem + "ímos", stem + "yeron"];
  } else {
    // -ir boot verbs change e>i / o>u in the 3rd person
    let s3 = stem;
    if (type === "ir" && opts.stem) {
      s3 = opts.stem === "ue" ? replaceLast(stem, "o", "u") : replaceLast(stem, "e", "i");
    }
    preterite = [stem + "í", stem + "iste", s3 + "ió", stem + "imos", s3 + "ieron"];
  }

  // ---------- future ----------
  let future;
  if (opts.future) {
    future = opts.future;
  } else {
    const s = opts.fut || inf;
    future = ["é", "ás", "á", "emos", "án"].map((e) => s + e);
  }

  for (const f of [present, preterite, future]) {
    if (f.length !== 5) throw new Error(`${inf}: expected 5 forms`);
  }
  return { present, preterite, future };
}

const verbs = LIST.map(([inf, en, also, opts], i) => ({
  rank: i + 1,
  inf,
  en,
  also,
  ...conjugate(inf, opts),
}));

if (verbs.length !== 100) throw new Error(`expected 100 verbs, got ${verbs.length}`);
const dupes = verbs.map((v) => v.inf).filter((v, i, a) => a.indexOf(v) !== i);
if (dupes.length) throw new Error(`duplicate verbs: ${dupes}`);

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, "..", "js", "verbs.js");
const body = verbs.map((v) => "  " + JSON.stringify(v)).join(",\n");
writeFileSync(
  out,
  "// Generated by tools/generate-verbs.mjs. Forms are listed as\n" +
    "// [yo, tú, él/ella/usted, nosotros, ellos/ellas/ustedes].\n" +
    "window.VERBS = [\n" + body + "\n];\n",
  "utf8"
);

if (process.argv.includes("--print")) {
  for (const v of verbs) {
    console.log(`${v.rank}. ${v.inf} (${v.en})`);
    console.log("   pres: " + v.present.join(", "));
    console.log("   pret: " + v.preterite.join(", "));
    console.log("   fut:  " + v.future.join(", "));
  }
}
console.log(`Wrote ${verbs.length} verbs to ${out}`);
