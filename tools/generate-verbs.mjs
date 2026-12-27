// Generates js/verbs.js: the 140 verbs with their full present, preterite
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
  ["poner", "to put, to place", ["colocar", "meter"], { yo: "pongo", pret: "pus", fut: "pondr" }],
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
  ["aceptar", "to accept", ["asumir", "admitir"], {}],
  ["dormir", "to sleep", [], { stem: "ue" }],
  ["suponer", "to suppose, to assume", ["asumir"], { yo: "supongo", pret: "supus", fut: "supondr" }],
  ["comprender", "to understand, to comprehend", ["entender"], {}],
  ["lograr", "to achieve, to manage to", ["conseguir", "alcanzar"], {}],
  ["explicar", "to explain", [], {}],
  ["preguntar", "to ask (a question)", ["pedir"], {}],
  ["tocar", "to touch, to play (an instrument)", ["jugar"], {}],
  ["reconocer", "to recognize, to admit", ["admitir"], { zco: true }],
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

  // Most regular verbs above end in -ar, so here are 20 more regular -er and 20 more
  // regular -ir verbs. They follow the top 100, ordered by how often their forms
  // appear in Spanish film subtitles (hermitdave/FrequencyWords, 2018).
  ["aprender", "to learn", [], {}],
  ["romper", "to break, to tear", ["quebrar", "rasgar"], {}],
  ["vender", "to sell", [], {}],
  ["meter", "to put in, to insert", ["poner", "introducir", "insertar"], {}],
  ["decidir", "to decide", [], {}],
  ["subir", "to go up, to climb", ["ascender", "trepar", "escalar"], {}],
  ["prometer", "to promise", [], {}],
  ["responder", "to answer, to reply", ["contestar"], {}],
  ["sobrevivir", "to survive", [], {}],
  ["sufrir", "to suffer", ["padecer"], {}],
  ["discutir", "to argue, to discuss", ["pelear", "debatir"], {}],
  ["cometer", "to commit (an error, a crime)", [], {}],
  ["compartir", "to share", [], {}],
  ["esconder", "to hide", ["ocultar"], {}],
  ["cubrir", "to cover", ["tapar"], {}],
  ["admitir", "to admit, to let in", ["reconocer", "confesar", "aceptar"], {}],
  ["unir", "to unite, to join", ["juntar"], {}],
  ["temer", "to fear, to be afraid of", [], {}],
  ["sorprender", "to surprise", [], {}],
  ["asumir", "to take on, to accept (a responsibility)", ["aceptar"], {}],
  ["interrumpir", "to interrupt", [], {}],
  ["insistir", "to insist", [], {}],
  ["asistir", "to attend (an event, a class)", ["acudir"], {}],
  ["resistir", "to resist, to withstand", ["aguantar", "soportar"], {}],
  ["acceder", "to access, to agree (to)", [], {}],
  ["pretender", "to intend, to aim to", [], {}],
  ["describir", "to describe", [], {}],
  ["añadir", "to add", ["agregar", "sumar"], {}],
  ["ofender", "to offend", ["insultar"], {}],
  ["depender", "to depend (on)", [], {}],
  ["confundir", "to confuse, to mix up", [], {}],
  ["recorrer", "to travel around, to go through", ["atravesar"], {}],
  ["ceder", "to give in, to yield", [], {}],
  ["dividir", "to divide, to split", ["partir", "repartir"], {}],
  ["proceder", "to proceed, to come from", [], {}],
  ["coser", "to sew", [], {}],
  ["conceder", "to grant, to concede", ["otorgar"], {}],
  ["aburrir", "to bore", [], {}],
  ["barrer", "to sweep", [], {}],
  ["coincidir", "to coincide, to agree", [], {}],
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

// English translation of each form, written as "base/3rd-person/past rest".
//   "speak/speaks/spoke"          -> I speak, he/she speaks, I spoke, I will speak
//   "look/looks/looked for"       -> trailing words are added to every form
//   "be born"                     -> "be" conjugates as am/is/are, was/were
//   "can/can/could|be_able_to"    -> after "|": the base used in the future
// Use "_" for a space inside one of the forms.
const ENGLISH = {
  ser: "be", estar: "be", haber: "have/has/had (done)", tener: "have/has/had",
  hacer: "do/does/did", poder: "can/can/could|be_able_to", decir: "say/says/said",
  ir: "go/goes/went", ver: "see/sees/saw", dar: "give/gives/gave",
  saber: "know/knows/knew", querer: "want/wants/wanted", llegar: "arrive/arrives/arrived",
  pasar: "pass/passes/passed", deber: "must/must/had_to|have_to", poner: "put/puts/put",
  parecer: "seem/seems/seemed", quedar: "remain/remains/remained", creer: "believe/believes/believed",
  hablar: "speak/speaks/spoke", llevar: "carry/carries/carried", dejar: "leave/leaves/left",
  seguir: "follow/follows/followed", encontrar: "find/finds/found", llamar: "call/calls/called",
  venir: "come/comes/came", pensar: "think/thinks/thought", salir: "go/goes/went out",
  volver: "return/returns/returned", tomar: "take/takes/took", conocer: "know/knows/knew",
  vivir: "live/lives/lived", sentir: "feel/feels/felt", tratar: "treat/treats/treated",
  mirar: "look/looks/looked at", contar: "count/counts/counted", empezar: "start/starts/started",
  esperar: "wait/waits/waited", buscar: "look/looks/looked for", existir: "exist/exists/existed",
  entrar: "enter/enters/entered", trabajar: "work/works/worked", escribir: "write/writes/wrote",
  perder: "lose/loses/lost", producir: "produce/produces/produced", usar: "use/uses/used",
  entender: "understand/understands/understood", pedir: "ask/asks/asked for",
  recibir: "receive/receives/received", recordar: "remember/remembers/remembered",
  terminar: "finish/finishes/finished", permitir: "allow/allows/allowed",
  aparecer: "appear/appears/appeared", conseguir: "get/gets/got", comenzar: "begin/begins/began",
  servir: "serve/serves/served", sacar: "take/takes/took out", necesitar: "need/needs/needed",
  mantener: "keep/keeps/kept", conducir: "drive/drives/drove", leer: "read/reads/read",
  caer: "fall/falls/fell", cambiar: "change/changes/changed", presentar: "present/presents/presented",
  crear: "create/creates/created", abrir: "open/opens/opened", considerar: "consider/considers/considered",
  "oír": "hear/hears/heard", acabar: "finish/finishes/finished", convertir: "convert/converts/converted",
  ganar: "win/wins/won", comer: "eat/eats/ate", traer: "bring/brings/brought",
  beber: "drink/drinks/drank", morir: "die/dies/died", aceptar: "accept/accepts/accepted",
  dormir: "sleep/sleeps/slept", suponer: "suppose/supposes/supposed",
  comprender: "understand/understands/understood", lograr: "achieve/achieves/achieved",
  explicar: "explain/explains/explained", preguntar: "ask/asks/asked", tocar: "touch/touches/touched",
  reconocer: "recognize/recognizes/recognized", estudiar: "study/studies/studied",
  alcanzar: "reach/reaches/reached", nacer: "be born", dirigir: "direct/directs/directed",
  correr: "run/runs/ran", comprar: "buy/buys/bought", pagar: "pay/pays/paid",
  ayudar: "help/helps/helped", gustar: "please/pleases/pleased", jugar: "play/plays/played",
  escuchar: "listen/listens/listened", cumplir: "fulfill/fulfills/fulfilled",
  ofrecer: "offer/offers/offered", descubrir: "discover/discovers/discovered",
  levantar: "lift/lifts/lifted", intentar: "try/tries/tried",
  // the 40 extra regular verbs
  aprender: "learn/learns/learned",
  romper: "break/breaks/broke",
  vender: "sell/sells/sold",
  meter: "put/puts/put in",
  decidir: "decide/decides/decided",
  subir: "go/goes/went up",
  prometer: "promise/promises/promised",
  responder: "answer/answers/answered",
  sobrevivir: "survive/survives/survived",
  sufrir: "suffer/suffers/suffered",
  discutir: "argue/argues/argued",
  cometer: "commit/commits/committed",
  compartir: "share/shares/shared",
  esconder: "hide/hides/hid",
  cubrir: "cover/covers/covered",
  admitir: "admit/admits/admitted",
  unir: "unite/unites/united",
  temer: "fear/fears/feared",
  sorprender: "surprise/surprises/surprised",
  asumir: "take/takes/took on",
  interrumpir: "interrupt/interrupts/interrupted",
  insistir: "insist/insists/insisted",
  asistir: "attend/attends/attended",
  resistir: "resist/resists/resisted",
  acceder: "access/accesses/accessed",
  pretender: "intend/intends/intended",
  describir: "describe/describes/described",
  "añadir": "add/adds/added",
  ofender: "offend/offends/offended",
  depender: "depend/depends/depended",
  confundir: "confuse/confuses/confused",
  recorrer: "travel/travels/traveled around",
  ceder: "give/gives/gave in",
  dividir: "divide/divides/divided",
  proceder: "proceed/proceeds/proceeded",
  coser: "sew/sews/sewed",
  conceder: "grant/grants/granted",
  aburrir: "bore/bores/bored",
  barrer: "sweep/sweeps/swept",
  coincidir: "coincide/coincides/coincided",
};
const EN_PERSONS = ["I", "you", "he/she", "we", "they"];

function english(inf) {
  const spec = ENGLISH[inf];
  if (!spec) throw new Error(`no English for ${inf}`);
  const [main, futBase] = spec.split("|");
  const [forms, ...restWords] = main.split(" ");
  const rest = restWords.length ? " " + restWords.join(" ") : "";
  const sp = (s) => s.replace(/_/g, " ");
  let pres, past, base;
  if (forms === "be") {
    base = "be";
    pres = ["am", "are", "is", "are", "are"];
    past = ["was", "were", "was", "were", "were"];
  } else {
    const [b, third, p] = forms.split("/").map(sp);
    if (!p) throw new Error(`bad English spec for ${inf}: ${spec}`);
    base = b;
    pres = [b, b, third, b, b];
    past = [p, p, p, p, p];
  }
  const fut = "will " + (futBase ? sp(futBase) : base);
  const make = (verbs) => EN_PERSONS.map((who, i) => `${who} ${verbs[i]}${rest}`);
  return {
    present: make(pres),
    preterite: make(past),
    future: make(EN_PERSONS.map(() => fut)),
  };
}

// Verb types, used by the "Types of verbs" setting. A verb can have several
// (tener: stem change, irregular yo, preterite and future).
//   regular   every form follows the plain -ar / -er / -ir endings
//   spelling  only the spelling shifts to keep the sound (busqué, leyó, sigo)
//   stem      the stem vowel changes (pienso, vuelvo, pido)
//   yo        irregular yo form in the present (hago, conozco)
//   preterite irregular preterite (tuve, fui)
//   future    irregular future stem (tendré)
//   unique    the present follows no pattern (ser, estar, ir, haber)
const UNIQUE = ["ser", "estar", "ir", "haber"];
const STEM_IN_OVERRIDE = ["venir", "decir"]; // stem change written out in "present"

function verbTypes(inf, opts, forms) {
  const type = inf.slice(-2).replace("í", "i");
  const stem = inf.slice(0, -2);
  const types = [];
  const spelling = type === "ar"
    ? /[cgz]$/.test(stem)
    : (/[aeo]$/.test(stem) && !opts.pret && !opts.preterite) || /gu?$/.test(stem);
  if (spelling) types.push("spelling");
  if (opts.stem || STEM_IN_OVERRIDE.includes(inf)) types.push("stem");
  if (UNIQUE.includes(inf)) types.push("unique");
  else if (opts.yo || opts.zco || opts.present) types.push("yo");
  if (opts.pret || opts.preterite) types.push("preterite");
  if (opts.fut) types.push("future");

  // Cross-check against the plain endings, so a verb can't be mislabelled.
  const plain = {
    present: { ar: "o as a amos an", er: "o es e emos en", ir: "o es e imos en" }[type],
    preterite: type === "ar" ? "é aste ó amos aron" : "í iste ió imos ieron",
  };
  const isRegular =
    ["present", "preterite"].every((t) => plain[t].split(" ").every((e, i) => forms[t][i] === stem + e)) &&
    "é ás á emos án".split(" ").every((e, i) => forms.future[i] === inf + e);
  if (isRegular !== (types.length === 0)) throw new Error(`${inf}: types [${types}] don't match its forms`);
  return isRegular ? ["regular"] : types;
}

const verbs = LIST.map(([inf, en, also, opts], i) => {
  const forms = conjugate(inf, opts);
  return { rank: i + 1, inf, en, also, types: verbTypes(inf, opts, forms), ...forms, english: english(inf) };
});

if (verbs.length !== 140) throw new Error(`expected 140 verbs, got ${verbs.length}`);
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
    for (const t of ["present", "preterite", "future"]) {
      console.log("   en:   " + v.english[t].join(", "));
    }
  }
}
if (process.argv.includes("--types")) {
  for (const t of ["regular", "spelling", "stem", "yo", "preterite", "future", "unique"]) {
    const list = verbs.filter((v) => v.types.includes(t)).map((v) => v.inf);
    console.log(`${t} (${list.length}): ${list.join(", ")}`);
  }
}
console.log(`Wrote ${verbs.length} verbs to ${out}`);
